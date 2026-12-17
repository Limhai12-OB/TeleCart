# TeleCart — Database Architecture

| Attribute | Value |
|---|---|
| Document ID | TD-009 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Define the PostgreSQL multi-tenant design, keys, constraints, locking, history, retention and migration approach. |
| Related documents | [Entity Relationship Diagram](ENTITY_RELATIONSHIP_DIAGRAM.md), [Database Schema Specification](DATABASE_SCHEMA_SPECIFICATION.md), [Data Integrity and Concurrency](DATA_INTEGRITY_AND_CONCURRENCY.md), [Authorization and Tenant Isolation](AUTHORIZATION_AND_TENANT_ISOLATION.md) |
| Source references | PROMPT-005 §17, §19; RD-D04, DR-031 to DR-033, NFR-SEC-017 |

---

## 1. Tenant ownership model

| Category | Tables | Rule |
|---|---|---|
| Tenant root | `store` (1) | `store.id` is the tenant key; owner is `owner_seller_id` (single owner, FR-STORE-017) |
| Tenant-scoped | 41 tables (catalog, inventory, cart, orders, payments, fulfillment, aftersales, store configuration, exports, KPI events, bot action tokens, moderation) | `store_id NOT NULL`; parent references are composite `(store_id, parent_id) → parent(store_id, id)`; RLS enabled |
| Global identity and reference | 13 tables (`seller_account`, `administrator`, `auth_session`, `customer_identity`, `customer_session`, `seller_verification`, …, `attribute_template`, `limit_override`, `bot_link`) | Owned by TeleCart; access by actor identity, never by store |
| Platform operations | 17 tables (`outbox_event`, `notification`, `audit_event`, `support_case`, `platform_setting`, `idempotency_record`, `stored_object`, `job_run`, …) | Optional `store_id` for scoping and filtering; accessed by platform services and administrators |

A seller account may own several stores; a customer identity may have records in several stores (`store_customer`), but no query path joins customer data across stores for a seller (INV-026).

## 2. Keys and identifiers

| Identifier | Form | Purpose | Enumeration protection |
|---|---|---|---|
| Internal primary keys | UUIDv7 (`uuid`), generated in the application | Rows, API path ids | Not guessable in practice; authorization never depends on secrecy |
| Composite tenant keys | `UNIQUE (store_id, id)` on referenced tenant tables | Cross-store references impossible | — |
| Public order reference | `TC-` + 8 random Crockford base32 chars, `UNIQUE (store_id, reference)` | Human support reference, customer URLs | Lookups always also filter by authenticated customer/store |
| Store slug | lower-case, 3–32 chars, `UNIQUE`; history table prevents reuse | Store links (RD-C02) | Public by design |
| External identifiers | `telegram_user_id bigint`, `update_id bigint`, provider message ids | Integration | Unique constraints where identity-bearing |
| Idempotency keys | Client UUID, scoped by `(scope, actor_id, key)` | Duplicate prevention | — |
| Bot action tokens | 128-bit random base64url (22 chars) | `callback_data` ≤ 64 bytes | Single use, expiring, bound to seller/store/order/action |

## 3. Constraints strategy

- **Primary keys** on every table; **foreign keys** on every reference (ON DELETE RESTRICT by default; CASCADE only for owned children such as cart items and attempts).
- **Unique** constraints for natural uniqueness (usernames, slugs, SKU codes per store, policy version numbers) and **partial unique indexes** for "at most one open X" rules (open cancellation request per order, open reconciliation case per order, one VERIFIED decision per order, one CASH_COLLECTED per order, one verified use of a transaction reference per store, one active bot link per seller).
- **CHECK** constraints for value domains (states), non-negative stock and money, currency scale (KHR whole), cross-column rules (totals arithmetic, completion and fulfillment guards on `customer_order`, TEST ⇔ SIMULATED, no customer notification for TEST).
- **Generated columns** for quota counting (`counts_toward_quota`).
- **Immutability** by privileges: insert-only tables (ledger, history, audit, policy versions, snapshots) have no `UPDATE`/`DELETE` grant for the application role; immutable columns (for example `customer_order.mode`, snapshot fields) are excluded from column-level `UPDATE` grants.
- **Nullability**: NOT NULL by default; nullable only where a value is genuinely optional or set later in the lifecycle (deadlines, decisions).
- Totals: 72 tables, 730 columns, 96 foreign keys, 45 unique constraints, 109 check constraints, 84 additional indexes (counted from the schema specification model).

## 4. Indexing

Every tenant index starts with `store_id` (tenant locality, RLS-friendly). Deadline scanners use partial indexes on open states. Search uses `pg_trgm` GIN indexes on product names and full-text vectors, always filtered by `store_id`; Khmer tokenization by PostgreSQL text search is limited, so trigram similarity is the primary search mechanism (to validate with Khmer test data at IM4).

## 5. Transaction isolation and locking

READ COMMITTED with explicit locks (ADR-016): `SELECT … FOR UPDATE` on the aggregate root (store, order, product), conditional `UPDATE … WHERE` for balances, `FOR UPDATE SKIP LOCKED` for queue claiming, optimistic `version` columns with `If-Match` for editable configuration and catalog. Exports and reports use `REPEATABLE READ` read-only snapshots. Detailed strategies are in [Data Integrity and Concurrency](DATA_INTEGRITY_AND_CONCURRENCY.md).

## 6. PostgreSQL Row-Level Security (NFR-SEC-017)

**Recommendation: enable RLS as defense in depth on all tenant-scoped tables (ADR-007), never as the only control.**

| Concern | Design |
|---|---|
| Policy | `USING (store_id = current_setting('app.store_id', true)::uuid OR current_setting('app.scope', true) = 'platform')` plus `WITH CHECK` identical; `store` table also allows `owner_seller_id = current_setting('app.seller_id', true)::uuid` for listing own stores |
| Fail-closed | Missing settings return NULL → predicate false → zero rows; writes fail `WITH CHECK` |
| Connection pooling | Settings are **transaction-local** (`set_config(name, value, true)`), applied as the first statement of each transaction by a transaction-synchronization hook; nothing leaks to the next borrower of the pooled connection |
| Background jobs | Selection queries run with `app.scope='platform'` in a dedicated read transaction; each item is then processed in its own transaction with `app.store_id` of that item |
| Administrative access | Admin services set `app.scope='platform'` only inside services that already enforced MFA, purpose and grants; every such read is audited |
| Customer requests | `app.store_id` = store resolved from the slug; repository queries additionally filter `customer_id` |
| Migration roles | `telecart_owner` owns tables and runs Flyway (bypasses RLS as owner, used only by the migration job); `telecart_app` is not owner, has no `BYPASSRLS`, and tables use `ALTER TABLE … FORCE ROW LEVEL SECURITY` |
| Table-owner bypass | Mitigated by never connecting the application as owner; CI checks role attributes |
| Privileges | `telecart_app`: DML on business tables except revoked UPDATE/DELETE on insert-only tables; `telecart_readonly` for reporting replica later; `telecart_retention` for retention deletes on audit/logs |
| Testing | Integration tests run with RLS enabled: (a) query without context returns 0 rows; (b) context of store A cannot read/write store B; (c) platform scope only in allowed services; (d) performance comparison with RLS off (proposed threshold < 10% p95 overhead) |
| Fallback | If the IM1 spike fails its criteria, RLS remains on the most sensitive tables only (orders, payments, customers, evidence references) and the decision is recorded |

## 7. Soft deletion, archival and history

- **No soft delete flag for commercial records**: orders, payments, refunds, movements and audit are never deleted by users; their lifecycle states express termination (Archived product, Closed store).
- Physical deletion only for: never-ordered draft products, carts, expired tokens/sessions/receipts, processed outbox rows, and data subject to an approved retention job.
- Archival: closed stores and archived products stay in place (counts exclude them, RD-G07). Partitioning of `customer_order`, `order_status_history`, `inventory_movement`, `audit_event` by month is a future option once measurements justify it (NFR-SCAL-004).
- Immutable historical snapshots: order lines, `store_policy_version` (referenced by orders), `payment_instruction_snapshot`, `delivery_zone_snapshot` JSON on the order.

## 8. Retention and anonymization

Retention is configuration per category (`platform_setting` key `retention.*`) using the provisional values of RD-E07: abandoned carts 90 days; application logs 30 days; notification delivery logs 90 days; security and audit records 12 months; backups 30 days; payment evidence and order/financial records per legal review (OI-008). **Destructive retention jobs for legally sensitive categories stay disabled until OI-008 is approved**; non-sensitive technical purges (expired tokens, carts, processed outbox rows) run from IM0. Anonymization replaces personal fields (names, phones, addresses, map pins, Telegram ids) with irreversible markers while keeping financial facts; legal holds (`legal_hold`) block both deletion and anonymization.

## 9. Monetary representation (DR-031)

| Topic | Rule |
|---|---|
| Storage | `numeric(14,2)` + `char(3)` currency; KHR values constrained to whole numbers by CHECK |
| Evaluation | Integer minor units (bigint) vs fixed decimal: both exact. **Decimal chosen** (ADR-009) because DR-031 specifies exact decimal values, SQL reports stay readable, and KHR/USD scale is enforced by checks |
| Code | `Money(BigDecimal amount, Currency currency)`; scale normalized to the currency (USD 2, KHR 0); operations across currencies throw; no floating point anywhere (lint rule) |
| API | Amount as a decimal **string** with currency (`{"amount":"12.50","currency":"USD"}`) |
| Rounding | Percentage discounts: per line, `HALF_UP` to the currency scale (proposed, pending FR-PRICE-007 confirmation of the rounding rule); totals are sums of stored line values (DR-031); no rounding of stored amounts afterwards |
| Discounts | P1; discount amount stored per line; line total = unit price × quantity − discount (CHECK) |
| Delivery fees | Snapshot on the order; refundable portion governed by the policy snapshot (RD-G03) |
| Verified payments | `payment_decision.amount_received` and `customer_order.received_total`; currency must equal the order currency for verification (mismatch otherwise, RD-F01) |
| Refunds | Allocations by component; Σ ≤ received (CHECK on order + application check) |
| Conversion | Never silent; converted display (P1 conditional) is presentation only and never stored as a transaction amount |
| Historical prices | Immutable in `order_line` |

## 10. Time representation (DR-033)

| Topic | Rule |
|---|---|
| Storage | `timestamptz` (UTC instants, microsecond precision ≥ DR-033 millisecond proposal) |
| Presentation | Asia/Phnom_Penh in UIs, bot messages and exports (FR-LOC-006) |
| Deadlines | Stored as absolute instants computed at the triggering event: confirmation deadline at submission (default 24 h, RD-A01), payment deadline at acceptance (default 30 min, RD-A02), reconciliation window end = payment deadline + 24 h, collection deadline at Ready for pickup (store period, RD-G01). Settings changes never recompute stored deadlines |
| Clock | Database `now()` is authoritative for deadline checks and transaction timestamps; servers run NTP; audit uses `clock_timestamp()` for ordering within transactions |
| Business days | Refund initiation target "3 business days" (RD-A10) computed in Asia/Phnom_Penh calendar; public-holiday calendar is an open configuration item (not approved) |
| Scheduled processing | Jobs select `deadline <= now()`; late processing is acceptable, early processing is impossible by construction |

## 11. Migration strategy

Flyway versioned SQL under `backend/src/main/resources/db/migration` (naming `V<yyyymmddhhmm>__<module>_<summary>.sql`), applied by a one-off migration container using `telecart_owner` before the new application version starts. Expand–migrate–contract for breaking changes; `CREATE INDEX CONCURRENTLY` for large tables; `lock_timeout` set in each migration. Executable migrations are **not** created in this task; the schema specification is the input for PROMPT-006. See [Release and Migration Strategy](../05-implementation-planning/RELEASE_AND_MIGRATION_STRATEGY.md).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
