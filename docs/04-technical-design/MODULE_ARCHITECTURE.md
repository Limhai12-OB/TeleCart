# TeleCart — Module Architecture

| Attribute | Value |
|---|---|
| Document ID | TD-006 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Define backend module boundaries, ownership, interfaces, events and dependency rules. |
| Related documents | [Domain Model](DOMAIN_MODEL.md), [Backend Architecture](BACKEND_ARCHITECTURE.md), [Database Schema Specification](DATABASE_SCHEMA_SPECIFICATION.md), [ADR-001, ADR-002](ARCHITECTURE_DECISION_RECORDS.md) |
| Source references | PROMPT-005 §14; NFR-MAINT-001 |

---

## 1. Final module set

Sixteen modules were retained from the candidate list. Merged or dropped candidates: **integration** split into `telegram` (bot and Mini App identity crypto) and adapters inside owning modules (email in `notification`, storage in `platform`); **analytics** renamed `reporting` (analytics + exports + KPI events); **support** folded into `administration` (cases) because the MVP has no separate support role (owner-only MVP, AGENTS.md §4). No employee, staff or permission-management module exists (P2).

```mermaid
flowchart BT
    platform
    audit --> platform
    identity --> audit
    seller --> identity
    store --> seller
    catalog --> store
    inventory --> catalog
    cart --> inventory
    ordering --> cart
    ordering --> inventory
    ordering --> store
    payment --> ordering
    fulfillment --> payment
    aftersales --> fulfillment
    notification --> identity
    telegram --> ordering
    telegram --> fulfillment
    reporting --> aftersales
    administration --> aftersales
    administration --> notification
```

Arrows point from a module to modules it may call. Dependencies are transitive downward only; **upward and sideways calls are forbidden** (for example `inventory` never calls `ordering`; `payment` never calls `fulfillment`). Reactions in the reverse direction use outbox events consumed asynchronously, never synchronous callbacks.

## 2. Module inventory

| Module | Purpose | Owned tables | Public interfaces | Internal implementation | Published events | Consumed events | Allowed dependencies | Authorization responsibilities | Transaction boundaries | Testing responsibilities | Release |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `platform` | Shared kernel: identifiers, Money, time, problem mapping, tenant context, idempotency, object storage, outbox writer, configuration, job infrastructure | `outbox_event`, `idempotency_record`, `stored_object`, `job_run`, `shedlock` | `TenantContext`, `Money`, `IdempotencyGuard`, `ObjectStore`, `OutboxWriter`, `Clock`, `PlatformSettings` (read) | Outbox relay, storage adapter, ShedLock config | — | — | none (lowest layer) | None itself; provides `TenantContext` set by the security layer | Utility transactions only | Unit tests for Money/time; storage adapter integration tests | P0 |
| `audit` | Append-only audit log | `audit_event` | `AuditRecorder.record(...)` (same transaction), `AuditQuery` (admin) | Hash chain, redaction | — | — | platform | Admin-only query; store owners read own store events (proposed) | Joins caller's transaction (MANDATORY propagation) | Hash-chain and immutability tests | P0 |
| `identity` | Seller and administrator credentials, sessions, MFA, customer identity, Telegram init-data sessions, one-time tokens | `seller_account`, `administrator`, `auth_session`, `customer_identity`, `customer_session`, `telegram_init_data_receipt`, `one_time_token` | `SellerAuthApi`, `AdminAuthApi`, `CustomerSessionApi`, `CurrentActor`, `ReauthenticationGuard`, `SessionRevoker` | Password hashing, TOTP, token hashing, init-data validator (uses telegram adapter for crypto only) | `identity.security.event` | `seller.restriction.changed` (revoke sessions) | platform, audit | Authenticates; enforces lockdown and idle lock; never authorizes store resources | Per command | Session fixation, idle lock, replay, brute-force tests | P0 |
| `seller` | Seller verification (Telegram, phone, review) | `seller_verification`, `verification_decision`, `phone_verification_challenge` | `SellerVerificationApi`, `SellerStatusQuery` | Phone challenge adapter (method pending OI-004) | `seller.verification.decided` | — | platform, audit, identity | Seller own record; admin decisions with MFA | Per command | Verification state machine tests | P0 |
| `store` | Store lifecycle, slug history, policy versions, payment and fulfillment configuration, quotas, ownership transfer (P1) | `store`, `store_slug_history`, `store_lifecycle_event`, `store_policy_version`, `payment_method_config`, `payment_method_config_history`, `payment_config_review`, `fulfillment_config`, `delivery_zone`, `limit_override`, `ownership_transfer` | `StoreQuery` (ownership check `requireOwnedStore`), `StoreLifecycleApi`, `StorePolicyApi`, `PaymentConfigApi`, `FulfillmentConfigApi`, `QuotaService` | Suspicious-change rules, slug redirects | `store.lifecycle.changed`, `store.payment_config.changed` | `seller.restriction.changed`, order counts for closure obligations (query) | platform, audit, identity, seller | Owner of store; restricted sellers cannot publish or change payment configuration (RD-B06) | Store row lock; quota under owner row lock | Lifecycle, closure security, quota concurrency tests | P0 |
| `catalog` | Categories, products, variants (SKUs), media, attribute templates, imports (P1) | `category`, `attribute_template`, `product`, `product_variant`, `product_media`, `product_media_variant`, `catalog_import`, `catalog_import_error` | `CatalogQuery` (purchasable SKU lookup with price), `CatalogCommandApi`, `ImportApi` | Image processing, import parsing | `catalog.product.changed` | — | platform, audit, store | Owner of store; admin moderation | Product row lock; import apply in one transaction | Quota, SKU uniqueness, import atomicity tests | P0 (imports P1) |
| `inventory` | Balances, reservations, movement ledger, integrity check | `inventory_balance`, `inventory_reservation`, `inventory_movement`, `inventory_integrity_result` | `ReservationService`, `StockAdjustmentApi`, `InventoryQuery` | Conditional SQL updates | `inventory.low_stock.reached`, `inventory.integrity.mismatch` | — | platform, audit, catalog | Owner of store; system for reservations | Joins ordering transaction for reserve/release/consume; own transaction for adjustments | Concurrency (oversell), ledger equality, TEST refusal tests | P0 |
| `cart` | Persistent per-store carts | `cart`, `cart_item` | `CartApi`, `CartSnapshot` | Revalidation | — | — | platform, catalog, inventory (availability read) | Customer own cart | Per command | Cross-store mixing and isolation tests | P0 |
| `ordering` | Checkout, order aggregate and state machine, lines, history, store customers, test orders | `store_customer`, `checkout_quote`, `customer_order`, `order_line`, `order_status_history` | `CheckoutService`, `OrderStateMachine`, `OrderQuery`, `OrderLock.lockForUpdate(storeId, orderId)`, `OrderCommandService`, `TestOrderService` | Reference generator, quote store | `ordering.order.*` | — | platform, audit, identity, store, catalog, inventory, cart | Customer own orders; owner of store; restricted reject-only (RD-G06) | Order row lock; checkout single transaction | Checkout idempotency, compatibility matrix, test isolation tests | P0 |
| `payment` | Instruction snapshots, evidence, decisions, reconciliation, cash | `payment_instruction_snapshot`, `payment_submission`, `payment_decision`, `reconciliation_case` | `PaymentCommandService`, `PaymentQuery`, `ReconciliationJobs` | Evidence storage, reference normalization | `payment.*` | — | platform, audit, store (config read), ordering, inventory | Customer own evidence; owner verifies; admin escalation view | Order row lock | Verification uniqueness, mismatch window, cash duplication tests | P0 |
| `fulfillment` | Delivery attempts, dispatch/collection with deduction, pickup deadlines | `delivery_attempt` | `FulfillmentCommandService` | — | `fulfillment.*` | — | platform, audit, ordering, payment (status read), inventory | Owner; restricted sellers may resolve existing orders | Order row lock | Dispatch vs cancellation race, double deduction tests | P0 |
| `aftersales` | Cancellation requests, returns, inspections, refunds, disputes | `cancellation_request`, `return_request`, `return_item`, `refund`, `refund_allocation` | `AftersalesCommandService`, `RefundQuery`, `WithdrawalRuleRegistry` (disabled) | Refund limit checks | `aftersales.*` | `ordering.order.cancelled|expired` (withdrawal rules, disabled) | platform, audit, ordering, payment, fulfillment, inventory, store (policy snapshot) | Customer own requests; owner decisions | Order row lock | Refund limit, allocation, withdrawal-disabled tests | P0 |
| `notification` | Notification creation, routing, delivery, retries, dashboard feed, email | `notification`, `notification_attempt` | `NotificationQuery` (dashboard feed) | Template rendering (km/en), email adapter | — | all customer/seller-facing events | platform, audit, identity (recipients), telegram (sender) | Recipient-scoped feed; TEST events never reach customers | Consumer transactions per event | Idempotent delivery, suppression, retry tests | P0 |
| `telegram` | Bot webhook, update de-duplication, bot linking, callback authorization, Bot API client, init-data crypto | `bot_link`, `bot_action_token`, `telegram_update_receipt` | `TelegramBotClient`, `BotLinkApi`, `CallbackDispatcher` | HTTP client with rate limiting | `telegram.bot.linked|unlinked` | — | platform, audit, identity, seller, ordering, fulfillment (commands via their APIs) | Callback acts only for the linked owner of the order's store | Command transaction of the invoked module | Webhook secret, duplicate update, forged callback tests | P0 |
| `reporting` | Analytics queries, exports, KPI events | `export_job`, `kpi_event` | `AnalyticsQuery`, `ExportApi`, `KpiRecorder` | Streaming CSV/XLSX writers with formula escaping | — | `ordering.order.completed`, `aftersales.refund.*` (KPI) | platform, audit, ordering, payment, aftersales, catalog, inventory (read-only queries) | Owner of store; live mode only | REPEATABLE READ read-only transactions | Correctness, currency separation, TEST exclusion, formula injection tests | P1 (KPI capture P0) |
| `administration` | Verification review, seller/store oversight, moderation, cases, support grants, settings, legal holds, data requests, release gates | `support_case`, `support_case_event`, `support_access_grant`, `platform_setting`, `platform_setting_history`, `moderation_action`, `legal_hold`, `data_request`, `release_gate_evidence` | `AdminCommandApi` per area | — | `administration.*` | `payment.reconciliation.escalated`, case triggers | platform, audit, identity, seller, store, catalog, ordering, payment, aftersales, notification | Administrator with MFA; step-up for sensitive actions; case-bound data access | Per command | MFA step-up and grant-scope tests | P0 |

## 3. Dependency rules

1. A module may call only the **public API package** (`com.telecart.<module>.api`) of modules below it in §1. Everything else is internal and verified by Spring Modulith (`ApplicationModules.verify()`) and ArchUnit.
2. **No cross-module repository access.** A module reads another module's data only through its query interfaces. Reporting is the exception that proves the rule: it owns read-only SQL views over other modules' tables, documented in TD-011, and never writes them.
3. **No circular dependencies.** The order of §1 is total for synchronous calls.
4. **Orchestration** of a strongly consistent business operation happens in the application service of the highest module involved (for example dispatch lives in `fulfillment`, which calls `ordering.OrderLock`, `payment` status queries and `inventory.ReservationService` inside one transaction). Cross-module **side effects** that need not complete in the same transaction (notifications, KPI, low-stock alerts, admin escalation views) are outbox events.
5. Shared kernel (`platform`) contains no business rules beyond value objects and infrastructure.
6. `audit.AuditRecorder` participates in the caller's transaction (propagation `MANDATORY`) so that an audited change and its audit event commit together.

## 4. When orchestration across modules is required

| Operation | Orchestrating module | Participants (same transaction) |
|---|---|---|
| Checkout | ordering | store (status, policy version), catalog (prices), inventory (reserve), cart (clear), platform (idempotency, outbox), audit |
| Accept order | ordering | payment (instruction snapshot), store (payment config), identity (restriction check) |
| Verify payment / record mismatch / reconciliation outcome | payment | ordering (lock, state), inventory (hold/activate/release), refund obligation through `ordering.api.RefundObligationPort` (implemented by aftersales, see rule below) |
| Dispatch / collection | fulfillment | ordering (lock, cancellation flag), payment (status), inventory (consume) |
| Uncollected pickup cancellation | fulfillment | ordering, inventory (release), `RefundObligationPort` when payment was received |
| Cancellation request approval | aftersales | ordering, inventory, payment |
| Refund recording | aftersales | ordering (received total, lock), payment (status update) |
| Store closure | store | `store.api.ClosureObligationQuery` implemented by ordering and aftersales (rule below) |

**Refund-obligation rule.** Several lower modules (payment, fulfillment) must create refund obligations, which aftersales owns. To keep the dependency direction, `ordering.api` defines an SPI interface `RefundObligationPort`; `aftersales` implements it; Spring wires the implementation at runtime. The interface lives in the lower module, the implementation in the higher module (dependency inversion), so no upward compile-time dependency exists. The same pattern is used for `ClosureObligationQuery` (defined in `store.api`, implemented by `ordering` and `aftersales`).

## 5. Release priority of modules

| Milestone | Modules first needed |
|---|---|
| IM0 | platform, audit |
| IM1 | identity, telegram (init-data validation), administration (accounts, MFA) |
| IM2 | seller, store |
| IM3 | catalog, inventory |
| IM4 | cart |
| IM5 | ordering (incl. test orders), notification (outbox relay) |
| IM6 | payment |
| IM7 | fulfillment, aftersales |
| IM8 | administration (operations), notification (full) |
| IM9 | reporting |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
