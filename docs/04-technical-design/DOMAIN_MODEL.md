# TeleCart — Domain Model

| Attribute | Value |
|---|---|
| Document ID | TD-005 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Identify bounded contexts, aggregates, invariants, services and domain events. |
| Related documents | [State Machines](../02-workflows/STATE_MACHINES.md), [Business Invariants](../02-workflows/BUSINESS_INVARIANTS.md), [Module Architecture](MODULE_ARCHITECTURE.md), [Database Schema Specification](DATABASE_SCHEMA_SPECIFICATION.md) |
| Source references | PROMPT-005 §13 |

---

Canonical state names come from the [State Machines](../02-workflows/STATE_MACHINES.md); this document does not rename them. Code and API use the upper-snake form of the same names (for example *Mismatch reconciliation* → `MISMATCH_RECONCILIATION`). DDD vocabulary is used only where it clarifies ownership and consistency; there are no repositories per entity, no generic base aggregates and no event sourcing.

## 1. Bounded contexts

```mermaid
flowchart LR
    IA[Identity and access] --> SO[Seller onboarding]
    SO --> ST[Store management]
    ST --> CA[Catalog]
    CA --> IN[Inventory]
    CA --> CT[Cart]
    IN --> OR[Ordering: checkout and orders]
    CT --> OR
    ST --> OR
    OR --> PA[Payments]
    OR --> FU[Fulfillment]
    PA --> FU
    PA --> AF[Aftersales: cancellation, returns, refunds]
    FU --> AF
    OR -. events .-> NO[Notifications]
    AF -. events .-> NO
    OR -. events .-> RE[Reporting and exports]
    AD[Administration and support] --> ST
    AD --> SO
    AU[Audit] --- ALL((all contexts))
```

| Context | Module | Core concepts | Consistency |
|---|---|---|---|
| Identity and access | identity | Seller account, administrator, sessions, customer identity, Telegram init data | Strong per account/session |
| Seller onboarding | seller | Verification (Telegram, phone, review) | Strong per seller |
| Store management | store | Store (tenant root), lifecycle, slug history, policy versions, payment configuration, fulfillment configuration, quotas | Strong per store; quota per owner |
| Catalog | catalog | Category, product, variant (SKU), media, attribute template, import | Strong per product |
| Inventory | inventory | Balance, reservation, movement | Strong per SKU; reservations in order transaction |
| Cart | cart | Cart, cart item | Per customer and store; no reservation |
| Ordering | ordering | Order (aggregate root of commercial state), order line, status history, store customer, checkout quote | Strong per order |
| Payments | payment | Instruction snapshot, submission, decision, reconciliation case | Inside the order transaction |
| Fulfillment | fulfillment | Delivery attempt, pickup deadline | Inside the order transaction |
| Aftersales | aftersales | Cancellation request, return request, refund obligation, refund allocation | Inside the order transaction |
| Notifications | notification, telegram | Outbox event, notification, delivery attempt, bot link, bot action token | Eventual (outbox) |
| Reporting | reporting | Analytics queries, exports, KPI events | Eventual / snapshot reads |
| Administration and support | administration | Cases, grants, settings, moderation, legal holds, data requests, release gates | Strong per record |
| Audit | audit | Audit event | Same transaction as the audited change |

## 2. Aggregates

| Aggregate (root) | Contains | Key invariants enforced | Lock used |
|---|---|---|---|
| SellerAccount | credentials, restriction status | Unique normalized username; Security lockdown refuses sign-in; restriction changes revoke sessions (SM-01b) | Row lock on account |
| Session | — | Idle and absolute expiry; lock never bypassed by remembered device (INV-046) | Row lock on unlock |
| SellerVerification | decisions history | Pending review only with Telegram and phone verified (SM-01) | Row lock |
| Store | slug history, lifecycle events, fulfillment config, policy versions (immutable), payment method configs | Only Published accepts orders (INV-031); Closed has no obligations (INV-032); closure security (INV-047); quota per owner (INV-045) | `SELECT store FOR UPDATE`; owner row lock for quota |
| Product | variants, media | Status SM-03; never-ordered draft deletion; variant and image limits; product quota (INV-045) | Store row lock for product quota; product row lock for variants/images |
| InventoryBalance (per SKU) | — | on_hand ≥ 0, reserved ≥ 0, reserved ≤ on_hand (INV-001 to INV-004) | Conditional UPDATE per SKU |
| Order | lines (immutable), reservations, payment state, fulfillment state, cancellation/return/refund links, status history | Compatibility matrix (SM §13); completion guard (INV-016); no reactivation (INV-017); no dispatch with pending cancellation (INV-041); pickup deadline fixed (INV-042); test isolation (INV-038) | `SELECT customer_order FOR UPDATE` for every command |
| ReconciliationCase | — | One open case per order; never expired by ordinary deadline when MISMATCH (INV-043) | Order row lock |
| Refund | allocations | Σ refunds ≤ received (INV-022); allocations within snapshot (INV-044); completion ≠ dispute closure (INV-040) | Order row lock |
| Cart | items | One cart per customer and store; no cross-store items | Cart row |
| OutboxEvent / Notification | attempts | At most one accepted send per event, recipient and channel | SKIP LOCKED claim |

**Order is the consistency boundary for commerce.** Payment, fulfillment and aftersales records are separate tables owned by their modules, but every command that changes any of them first locks the order row and validates the cross-dimension rules through the ordering module's `OrderStateMachine`. This keeps cross-dimension invariants (for example *online orders are dispatched only after verification* and *no dispatch while a cancellation request is Submitted*) in one place and one transaction.

## 3. Value objects

| Value object | Representation | Rules |
|---|---|---|
| Money | `BigDecimal` + `Currency` (USD, KHR) | Scale ≤ 2 for USD, 0 for KHR; arithmetic only between equal currencies; no implicit conversion (RD-C05) |
| LocalizedText | `{km, en}` | Fallback per FR-LOC-004 |
| Slug | `^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$` (proposed) | Unique forever (FR-STORE-020) |
| OrderReference | `TC-` + 8 Crockford base32 characters (proposed) | Unique per store; not an authorization token |
| PhoneNumber | E.164 | Accepted countries per OI-004 |
| TimeWindow / Deadline | `Instant` (UTC) | Computed from DB `now()`; displayed in Asia/Phnom_Penh |
| PolicySnapshot | reference to immutable `store_policy_version` | Fixed at checkout |
| PaymentInstructionSnapshot | immutable row | Fixed at acceptance (INV-023) |
| IdempotencyKey | UUID | Scoped by actor and operation |

## 4. Domain services and application services

| Service | Type | Responsibility |
|---|---|---|
| `OrderStateMachine` (ordering) | Domain service | Validates transitions of SM-04, SM-05, SM-06, SM-08 dimensions on the order and the compatibility matrix; computes allowed actions; completion check |
| `ReservationService` (inventory) | Domain service | Reserve, hold, release, consume with conditional updates and ledger writes; refuses TEST mode |
| `PriceCalculator` (catalog/ordering) | Domain service | Line totals, discounts, rounding per currency |
| `QuotaService` (store) | Domain service | Authoritative counts (Closed and Archived excluded) under locks; overrides |
| `SessionPolicy` (identity) | Domain service | Idle lock, absolute expiry, recent authentication |
| `TelegramInitDataValidator` (telegram/identity) | Domain service | HMAC validation, freshness, replay |
| `CheckoutService` | Application service | Orchestrates quote revalidation, reservation, order creation, idempotency |
| `OrderCommandService` | Application service | Accept, reject, missing stock |
| `PaymentCommandService` | Application service | Evidence, verification, mismatch, reconciliation outcomes, cash |
| `FulfillmentCommandService` | Application service | Prepare, dispatch, delivery, failure, redelivery, pickup, collection, uncollected cancellation |
| `AftersalesCommandService` | Application service | Cancellation requests, returns, inspection, refunds |
| `DeadlineJobs` | Application service | Confirmation expiry, payment deadline, reconciliation window, escalation |
| `StoreLifecycleService` | Application service | Publish, pause, resume, closure flow (RD-G10) |

## 5. Domain events

Events are facts written to the outbox in the same transaction (TD-022). Naming: `<context>.<aggregate>.<past-tense>`; version 1.

| Event | Emitted when | Ordering requirement | Main consumers |
|---|---|---|---|
| `ordering.order.submitted` | Checkout committed | Per order | Seller notification, KPI |
| `ordering.order.confirmed` / `rejected` / `expired` / `cancelled` / `completed` | Order state change | Per order | Customer and seller notifications, KPI, reporting |
| `payment.instructions.issued` | Acceptance of online order | Per order | Customer notification |
| `payment.evidence.submitted` | Evidence uploaded | Per order | Seller notification |
| `payment.verified` / `evidence.rejected` / `mismatch.recorded` / `reconciliation.required` / `reconciliation.escalated` / `cash.collected` | Payment decisions and deadlines | Per order | Notifications, admin monitoring |
| `fulfillment.dispatched` / `out_for_delivery` / `delivered` / `delivery_failed` / `ready_for_pickup` / `collected` | Fulfillment steps | Per order | Customer notification |
| `aftersales.cancellation.submitted` / `decided` / `withdrawn` | SM-08 | Per order | Notifications |
| `aftersales.return.*`, `aftersales.refund.*` | SM-09, SM-10 | Per order | Notifications, admin escalation |
| `inventory.low_stock.reached` | Available ≤ threshold (P1) | Per SKU (coalesced) | Seller notification |
| `store.lifecycle.changed`, `store.payment_config.changed` | Store changes | Per store | Notifications, admin review |
| `identity.security.event` | Password change, reset, all-session logout, lockdown | Per account | Security email |
| `seller.verification.decided` | Review decision | Per seller | Notification (P1 email copy) |

Per-order ordering is needed only for customer-visible notifications (avoid "delivered" before "dispatched"); the relay processes events of one aggregate in `occurred_at` order (TD-022 §5).

## 6. Lifecycle rules (summary)

| Concept | States | Source |
|---|---|---|
| Seller verification | Not submitted → Pending review → Approved / Rejected → Revoked | SM-01 |
| Seller restriction | Active, Restricted, Security lockdown, Deactivated | SM-01b, RD-G06 |
| Store | Draft, Published, Paused, Suspended, Closing, Closed | SM-02, RD-G10 |
| Product | Draft, Active, Hidden, Archived | SM-03 |
| Order / Payment / Fulfillment / Reservation | SM-04 / SM-05 / SM-06 / SM-07 | incl. RD-G01, RD-G02, RD-G09 |
| Cancellation request / Return / Refund | SM-08 / SM-09 / SM-10 | incl. RD-G04 (disabled withdrawal), RD-G03 |
| Notification | SM-11 | — |
| Order mode | LIVE or TEST, fixed at creation | RD-F04, ADR-022 |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
