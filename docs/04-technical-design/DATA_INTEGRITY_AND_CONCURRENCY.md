# TeleCart — Data Integrity and Concurrency

| Attribute | Value |
|---|---|
| Document ID | TD-013 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Specify transaction boundaries, locking, idempotency and race handling for every commercial operation. |
| Related documents | [Business Invariants](../02-workflows/BUSINESS_INVARIANTS.md), [State Machines](../02-workflows/STATE_MACHINES.md), [Database Schema Specification](DATABASE_SCHEMA_SPECIFICATION.md), [Payment Integration Architecture](PAYMENT_INTEGRATION_ARCHITECTURE.md), [ADR-016 to ADR-018](ARCHITECTURE_DECISION_RECORDS.md) |
| Source references | PROMPT-005 §21; INV-001 to INV-048; RD-G01, RD-G02, RD-G07, RD-G09, RD-G10 |

---

## 1. Principles

1. **One local transaction per commercial command** (NFR-REL-001). No network call inside it.
2. **Lock the aggregate root first**: the order row for anything touching an order (`SELECT … FROM customer_order WHERE store_id=? AND id=? FOR UPDATE`), the store row for lifecycle and product-quota changes, the seller account row for store-quota changes.
3. **Conditional updates** for counters (inventory) and **state-conditional transitions** (`UPDATE … WHERE status = :expected`) so retries and races have at most one effect.
4. **Database constraints are the last line of defense** (CHECK, UNIQUE, partial UNIQUE, composite FK).
5. **Idempotency keys** for client commands; natural uniqueness for system commands.
6. **Deadlines use the database clock** and never act early.
7. **Bounded retry** (3 attempts, jitter) on `40P01` deadlock and `40001` serialization failures, outside the transaction.

## 2. Transaction isolation

READ COMMITTED for commands (with explicit locks), READ COMMITTED read-only for queries, REPEATABLE READ read-only for exports and integrity checks. SERIALIZABLE is not used: explicit locks give predictable behavior and lower abort rates at the expected contention.

## 3. Global lock order

Every transaction acquires locks in this order (skipping what it does not need). This prevents deadlocks between commands.

1. `seller_account` (quota or restriction changes)
2. `store`
3. `product` (variant/image limits)
4. `customer_order` (one order per transaction; checkout has no order row yet)
5. `inventory_balance` rows in ascending `variant_id`
6. Child rows (reservations, requests, cases, refunds) of the locked order
7. `idempotency_record` insert happens **first** but on a unique key, not a lock on shared rows
8. `outbox_event`, `audit_event` inserts last (audit hash chain uses `pg_advisory_xact_lock(<audit chain key>)` at the end, held for microseconds)

Jobs that process many orders take one order per transaction.

## 4. Inventory correctness (INV-001 to INV-009)

| Operation | Statement pattern | Effect | Guard |
|---|---|---|---|
| Reserve (checkout) | `UPDATE inventory_balance SET reserved = reserved + :q, version = version + 1 WHERE store_id=:s AND variant_id=:v AND on_hand - reserved >= :q RETURNING on_hand, reserved` | reserved += q | 0 rows → `INSUFFICIENT_STOCK` and rollback of the whole checkout |
| Hold (payment deadline) | `UPDATE inventory_reservation SET status='RECONCILIATION_HOLD' WHERE order_id=:o AND status='ACTIVE'` | none on balance | state-conditional |
| Reactivate (verified in window) | `… SET status='ACTIVE' WHERE … status='RECONCILIATION_HOLD'` | none | state-conditional |
| Release | `UPDATE inventory_reservation SET status='RELEASED', ended_at=now() WHERE id=:r AND status IN ('ACTIVE','RECONCILIATION_HOLD') RETURNING quantity` then `UPDATE inventory_balance SET reserved = reserved - :q` + movement | reserved −= q | 0 rows → already ended → no balance change (no double release) |
| Consume (dispatch/collection) | `… SET status='CONSUMED' WHERE id=:r AND status='ACTIVE' RETURNING quantity` then `UPDATE inventory_balance SET on_hand = on_hand - :q, reserved = reserved - :q` + movement | on_hand −= q, reserved −= q | Hold state cannot be consumed (fulfillment blocked during reconciliation) |
| Manual adjustment | `UPDATE inventory_balance SET on_hand = on_hand + :delta WHERE … AND version = :expected AND on_hand + :delta >= reserved` | on_hand ± | 0 rows → `ADJUSTMENT_BELOW_RESERVED` or `VERSION_CONFLICT` (RD-A06) |
| Missing-stock correction | Inside the cancellation transaction: release reservations first, then adjust on_hand with reason | — | RD-A04 |
| Sellable return | Inspection transaction: `on_hand += q` with movement linked to return item; inspection recorded once (unique) | on_hand + | INV-009 |
| TEST orders | `ReservationService` refuses balances for `order_mode='TEST'`; reservations are recorded with status changes only; `inventory_movement` CHECK forbids TEST references | none | ADR-022 |

Each balance change writes exactly one `inventory_movement` with `on_hand_after`/`reserved_after`; `UNIQUE (reservation_id, type)` on movements prevents a second release or consumption movement for the same reservation. Daily integrity check compares balances to the movement sums (FR-INV-022) and alerts on mismatch (NFR-OBS-007).

### 4.1 Worked scenario — 50 concurrent checkouts for 10 units (NFR-PERF-007)

Each transaction executes the conditional UPDATE on the same balance row. PostgreSQL serializes the row updates; each waiting transaction re-evaluates `on_hand - reserved >= q` against the newest committed row version (READ COMMITTED re-check). The first 10 (q = 1) succeed; the remaining 40 see `available = 0`, update 0 rows and roll back with `INSUFFICIENT_STOCK`. Final: reserved = 10, available = 0, 10 orders. No negative availability is representable (CHECK `reserved <= on_hand`).

### 4.2 Worked scenario — multi-SKU checkout deadlock avoidance

Cart A {SKU 2, SKU 1}, cart B {SKU 1, SKU 2}. Both sort by `variant_id` → both lock SKU 1 first. B waits on A; no cycle. If any external path violated the order, PostgreSQL detects the deadlock, aborts one, and the bounded retry with the same idempotency key re-runs it.

## 5. Checkout and order creation

Transaction (`submitCheckout`):

1. Insert `idempotency_record(scope=CUSTOMER, actor, key, op, request_hash)`; on conflict: same hash → return stored response (201 with the same order); different hash → `422 IDEMPOTENCY_KEY_REUSED`; in-flight (no response yet) → `409` retry later.
2. `SELECT store … FOR SHARE`; require `PUBLISHED` (INV-031), seller not Restricted/locked (RD-B06).
3. Re-read cart lines, current prices, discounts, product status (INV-014), zone fee, current policy version; compare with `expectedTotal` → mismatch `409 PRICE_CHANGED` with the new quote.
4. Reserve each SKU (§4) in ascending order.
5. Insert `customer_order` (state dimensions, snapshots, deadlines from settings), `order_line`s, `inventory_reservation`s, movements, `store_customer` upsert, `order_status_history`, set `product.ever_ordered`.
6. Delete cart items; insert outbox `ordering.order.submitted`; audit.
7. Store response in the idempotency record; commit.

## 6. Order transitions and their transaction boundaries

| Command | Locks | Preconditions checked under lock | Effects in the same transaction |
|---|---|---|---|
| Accept (`acceptOrder`) | order | status `PENDING_CONFIRMATION`; deadline not passed (`now() < confirmation_deadline`); seller `ACTIVE` (not Restricted, not lockdown — RD-G06); store not Suspended | status `CONFIRMED`; payment → `AWAITING_PAYMENT` with snapshot + payment deadline (online) or `CASH_DUE`; history; outbox |
| Reject | order | status `PENDING_CONFIRMATION`; seller `ACTIVE` or `RESTRICTED` (RD-G06) | `REJECTED`; payment `VOID`; fulfillment `CANCELLED`; release all reservations |
| Confirmation expiry (job) | order | status `PENDING_CONFIRMATION` and deadline ≤ now() | `EXPIRED`; `VOID`; release; notify |
| Customer cancel before confirmation | order | status `PENDING_CONFIRMATION`, customer owns order | `CANCELLED`; release |
| Missing-stock cancellation | order → balances | `CONFIRMED`; fulfillment not Dispatched/Collected | `CANCELLED`; release; correction movement; refund obligation if received > 0 |
| Completion (internal) | order (already locked by the triggering command) | fulfillment Delivered/Collected and payment Verified/Cash collected (INV-016) | `COMPLETED`; `kpi` event via outbox (LIVE only) |

The `OrderStateMachine` validates every combination against the compatibility matrix (State Machines §13) before writing; the CHECK constraints on `customer_order` reject the forbidden combinations that are expressible as row predicates.

## 7. Dispatch versus cancellation request (RD-G02)

Both operations lock the **same order row**, so they serialize.

- `submitCancellationRequest`: lock order → require `CONFIRMED` and fulfillment not in {Dispatched, Out for delivery, Delivered, Collected, Returned to seller} → insert request `SUBMITTED` (partial unique index: one open request per order) → set `customer_order.open_cancellation_request_id`.
- `dispatchOrder` / `recordCollection`: lock order → if `open_cancellation_request_id IS NOT NULL` → `409 CANCELLATION_REQUEST_PENDING` (applying the guard to pickup collection, the handover equivalent of dispatch, is a proposed extension of RD-G02 — finding F-14) with `currentState` → otherwise payment gate (Verified or COD), consume reservations, deduct stock, attempt #1.
- `approveCancellationRequest`: lock order → request `SUBMITTED` → `APPROVED` → `EXECUTED` in one step → order `CANCELLED`, release reservations, refund obligation if received > 0, clear the flag.
- `declineCancellationRequest`: lock order → `DECLINED` with reason → clear the flag → dispatch is possible again.

```mermaid
sequenceDiagram
    autonumber
    participant C as Customer (Mini App)
    participant S as Seller (bot or dashboard)
    participant API as Application
    participant DB as PostgreSQL
    par Concurrent requests
        C->>API: submitCancellationRequest
        S->>API: dispatchOrder
    end
    API->>DB: T1: SELECT order FOR UPDATE (cancellation)
    API->>DB: T2: SELECT order FOR UPDATE (dispatch) — waits
    API->>DB: T1: INSERT request SUBMITTED; SET open_cancellation_request_id; COMMIT
    DB-->>API: T2 acquires lock, sees open_cancellation_request_id
    API-->>S: 409 CANCELLATION_REQUEST_PENDING (no stock deducted)
    API-->>C: 201 request Submitted
    Note over API,DB: If T2 had locked first: dispatch commits, then T1 sees Dispatched and returns 409 INVALID_STATE_TRANSITION (cancellation no longer possible, RD-A08)
```

Histories of order, cancellation and fulfillment are preserved in `order_status_history` for both outcomes.

## 8. Payment correctness (RD-A02, RD-F01, RD-G09)

| Rule | Mechanism |
|---|---|
| Evidence identity | `payment_submission` rows are insert-only with SHA-256 of the file; multiple submissions allowed while not Verified |
| Verification uniqueness | Partial unique index: one `VERIFIED` decision per order; transition `→ VERIFIED` is state-conditional |
| Amount and currency | Verification requires `amount_received == order_total` and currency equal; otherwise the seller must record a mismatch (no tolerance, RD-F01) |
| Recipient | Seller confirms receipt in the configured account shown in the snapshot (`recipient_confirmed = true`) |
| Duplicate reference | Partial unique index `(store_id, reference_normalized)` for VERIFIED/BALANCE_VERIFIED; matches against unverified submissions on other orders return a warning requiring explicit acknowledgment (FR-PAY-013) |
| Ordinary payment deadline | Job moves `AWAITING_PAYMENT`, `PENDING_VERIFICATION`, `VERIFICATION_FAILED` past `payment_deadline` to `RECONCILIATION_REQUIRED`, reservations → hold, opens DEADLINE case with `window_ends_at = payment_deadline + 24 h` |
| Mismatch | `recordPaymentMismatch` from `PENDING_VERIFICATION`, `RECONCILIATION_REQUIRED` or `RECONCILIATION_ESCALATED` → `MISMATCH_RECONCILIATION`; opens or converts the case to MISMATCH with the same window end; verification and fulfillment refused (`PAYMENT_MISMATCH_UNRESOLVED`) |
| Mismatch at ordinary deadline | The deadline job's selection **excludes** `MISMATCH_RECONCILIATION`; a separate marker moves Active reservations to hold and leaves payment state unchanged (INV-043) |
| Reconciliation window end | DEADLINE case without evidence → order `EXPIRED`, payment `EXPIRED`, release reservations; with unresolved evidence → `RECONCILIATION_ESCALATED`; MISMATCH case → set `escalated_at`, alert seller and administrators, **no expiry, no release** |
| Indefinite holds | Escalated cases appear in seller queue and admin escalation list; backlog alert after 24 h escalated (proposed); resolution authority for neglected cases is OI-051 |
| Late payment | After an order ended without payment: `recordReconciliationOutcome(LATE_PAYMENT_AFTER_END)` → payment `REFUND_PENDING`, refund obligation; order stays `EXPIRED`/`CANCELLED`; **no re-reservation, no reactivation** (INV-017) |
| Refund allocation | `recordRefundCompletion` locks order; Σ allocations ≤ `received_total − refunded_total`; delivery-fee allocation ≤ delivery fee and only if the policy snapshot allows (RD-G03) |
| Duplicate cash collection | Partial unique `(order_id) WHERE decision_type='CASH_COLLECTED'`; state-conditional `CASH_DUE → CASH_COLLECTED` |

```mermaid
sequenceDiagram
    autonumber
    participant J as Payment deadline job
    participant S as Seller
    participant DB as PostgreSQL
    S->>DB: lock order; record mismatch (PENDING_VERIFICATION → MISMATCH_RECONCILIATION)
    J->>DB: SELECT due orders WHERE payment_status IN (AWAITING_PAYMENT, PENDING_VERIFICATION, VERIFICATION_FAILED) … SKIP LOCKED
    Note over J,DB: Order is no longer selected (state changed) or, if selected before the change, the conditional UPDATE … WHERE payment_status = 'PENDING_VERIFICATION' affects 0 rows
    J->>DB: Mismatch marker: reservations ACTIVE → RECONCILIATION_HOLD (payment unchanged)
    J->>DB: At window end: case.escalated_at = now(); outbox alert (no expiry)
```

## 9. Cancellation-request withdrawal (RD-G04)

`WithdrawalRuleRegistry` evaluates configured conditions when an order ends through another path. The configured set is **empty** by default (`cancellation.system-withdrawal.enabled-conditions = []`). With an empty set, nothing is withdrawn; the request stays `SUBMITTED`, the order view shows "order ended" and the seller declines it with a reason. When the owner approves conditions, enabling them is a configuration change with audit; each withdrawal records `withdrawal_condition`, reason, audit event and customer notification in the same transaction that ended the order.

## 10. Store closure and lifecycle (RD-G10, RD-F06)

`requestStoreClosure`: lock store → require state in {Draft, Published, Paused} → require `auth_session.last_password_at ≥ now() − reauth window` (else `403 REAUTHENTICATION_REQUIRED`, refusal audited) → require explicit confirmation (`confirmStoreSlug` equals slug and `acknowledged = true`, else `422 CONFIRMATION_REQUIRED`) → status `CLOSING` (Draft continues to `CLOSED` immediately because no obligations can exist) → lifecycle event with `reauthenticated_at` and `confirmation_captured` (CHECK) → audit with actor and outcome.

`finalizeStoreClosure`: lock store → same re-authentication and confirmation → `ClosureObligationQuery` counts open orders, unresolved payments/reconciliation cases, open returns, refunds not Closed, open disputes → any > 0 → `409 CLOSURE_OBLIGATIONS_OUTSTANDING` with the list → else `CLOSED`, slug history retired. New orders are already impossible in `CLOSING` because checkout requires `PUBLISHED` under `FOR SHARE` on the store row, which conflicts with the `FOR UPDATE` taken by closure. No data is deleted.

Publication: lock store → checklist (RD-B08) evaluated under the lock → `PUBLISHED`. Pause/resume similar. Suspension by administrators locks the same store row.

## 11. Quota enforcement (RD-G07)

| Quota | Lock | Count query | Notes |
|---|---|---|---|
| Stores per seller | `SELECT … FROM seller_account WHERE id=:seller FOR UPDATE` | `count(*) FROM store WHERE owner_seller_id=:seller AND counts_toward_quota` | Closed stores excluded; overrides from `limit_override` |
| Products per store | `store` row `FOR UPDATE` | `count(*) FROM product WHERE store_id=:s AND counts_toward_quota` | Archived excluded |
| Variants per product | `product` row `FOR UPDATE` | count variants | — |
| Images per product | `product` row `FOR UPDATE` | count media not FAILED | — |
| Restoration/reactivation | Same lock as creation | Count before the transition | Current state machines have no transition from Closed or Archived to a counted state; the check is implemented in `QuotaService.requireCapacity` and used by any future restoration path (RD-G07) |
| Limit reduction | — | Existing items preserved; only new creations refused | Non-destructive (RD-E02) |
| Imports (P1) | `store` row lock for the apply transaction | count + rows to create | Over-limit import refused as a whole (FR-DATA-015) |

Worked scenario: seller with 2 counted stores and limit 3 sends two `createStore` requests concurrently. Both lock the seller row; the first counts 2 and inserts; the second waits, then counts 3 and is refused `QUOTA_EXCEEDED`.

## 12. Other operations

| Operation | Strategy |
|---|---|
| Reservation expiry | No independent reservation timer: reservations end with the order (rejection, expiry, cancellation) or are held during reconciliation (SM-07) |
| Payment evidence submission | Lock order; allowed in `AWAITING_PAYMENT`, `VERIFICATION_FAILED`, and while reconciliation is open (before or after the deadline while the order has not ended, SM-05); idempotency key; file stored before the transaction |
| Pickup collection | Lock order; payment gate; no open cancellation request; consume reservations; cash recorded in the same transaction for cash on pickup |
| Uncollected pickup cancellation (RD-G01) | Lock order; require fulfillment `READY_FOR_PICKUP`, `collection_deadline <= now()`, not collected; order `CANCELLED`, fulfillment `CANCELLED`, release reservations once, refund obligation if `received_total > 0`; idempotency key; repeated call → `409 INVALID_STATE_TRANSITION` (state already Cancelled) or replay of the stored result |
| Collection deadline recording | `markReadyForPickup` writes `ready_for_pickup_at = now()` and `collection_deadline = now() + collection_period_hours` read under the order lock; settings updates never touch existing orders |
| Returns | Lock order; Σ returned per line ≤ delivered quantity; inspection recorded once per item; sellable restock movement in the same transaction |
| Refunds | Lock order; obligations unique per `(order_id, source_type, source_id)`; completion within limits; dispute separate (INV-040) |
| Redelivery | Lock order; new `delivery_attempt` with agreement; no stock movement; cash decision unique per order |
| Product archival | Lock product; `ARCHIVED` blocks new cart/checkout use (checkout revalidates); reservations and open orders untouched (INV-015) |
| Product restoration | Not an approved transition (Archived is terminal, SM-03) |
| Test-order creation | Lock store (owner check); create order `mode = TEST`, `payment_method = SIMULATED`, test customer identity; simulated reservations with no balance change; outbox events flagged test |

## 13. Duplicate operation prevention summary

| Duplicate risk | Prevention |
|---|---|
| Duplicate order from retries | Idempotency record (INV-013) |
| Double accept/reject (double tap, bot + dashboard) | Order row lock + state-conditional transition (NFR-REL-007) |
| Double reservation | Unique reservation per order line |
| Double deduction | Reservation `ACTIVE → CONSUMED` once; unique (reservation_id, type) movement |
| Double release | Conditional release; unique movement |
| Double verification | Unique VERIFIED decision per order |
| Double cash | Unique CASH_COLLECTED per order |
| Double refund obligation | Unique (order, source_type, source_id) |
| Duplicate webhook update | `telegram_update_receipt` primary key |
| Replayed bot callback | `bot_action_token` single use |
| Duplicate notification | Unique (event, recipient, channel) and no resend after `PROVIDER_ACCEPTED` |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
