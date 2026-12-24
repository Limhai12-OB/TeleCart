# TeleCart — Business Invariants

| Attribute | Value |
|---|---|
| Document ID | WF-INV |
| Version | 1.5.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-24 |
| Purpose | Define the canonical rules that must always hold. |
| Scope | INV-001 to INV-037. Extends the cross-domain invariants XI-01 to XI-23 in FRD-001, which remain valid. |
| Related documents | [State Machines](STATE_MACHINES.md), [Functional Requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md#2-cross-domain-invariants) |
| Source references | PROMPT-003 §13 |

---

| ID | Group | Invariant | Source requirements | Enforcement expectation | Verification |
|---|---|---|---|---|---|
| INV-001 | Inventory | On-hand quantity is never negative. | FR-INV-001, FR-INV-002 | Guarded updates; constraint in the data store; corrections refused below zero. | PAC-INV-004, E2E-012 |
| INV-002 | Inventory | Reserved quantity is never negative. | FR-INV-006 | Release is conditional on the reservation being Active or on hold. | PAC-INV-002, E2E-015 |
| INV-003 | Inventory | Reserved quantity never exceeds on-hand quantity. | FR-INV-011, FR-INV-023 | Reservation and adjustment checks in the same transaction as the update. | PAC-INV-005, E2E-012 |
| INV-004 | Inventory | Available = on-hand − reserved, and available ≥ 0. | FR-INV-001, FR-INV-002 | Available is derived, never stored independently. | PAC-INV-001 |
| INV-005 | Inventory | Reservation is atomic; concurrent checkouts never oversell. | FR-INV-003, FR-INV-004, FR-CHK-011 | Row-level locking or equivalent atomic conditional update (architecture). | PAC-INV-001, E2E-010 |
| INV-006 | Inventory | A reservation is consumed at most once. | FR-INV-005, FR-INV-008 | State-conditional transition Active → Consumed. | PAC-INV-003, E2E-016 |
| INV-007 | Inventory | A reservation is released at most once. | FR-INV-005, FR-INV-006 | State-conditional transition to Released. | PAC-INV-002, E2E-015 |
| INV-008 | Inventory | Inventory balances equal the sum of movements. | FR-INV-009, FR-INV-022 | Every change writes a movement in the same transaction; daily integrity check. | PAC-OPS-002 |
| INV-009 | Inventory | Returned or undelivered goods are not sellable until inspection records them sellable. | FR-INV-021, FR-INV-024, FR-FUL-018 | No restock path except inspection. | PAC-INV-007, E2E-017, E2E-018 |
| INV-010 | Order | Each order belongs to exactly one store. | FR-ORDER-001, FR-CART-011 | Store reference immutable; carts per store. | PAC-SEC-001 |
| INV-011 | Order | Each order belongs to a customer with validated Telegram identity. | FR-CHK-001, FR-AUTH-005 | Checkout refused without validated identity. | PAC-SHOP-002 |
| INV-012 | Order | Order snapshots (items, prices, fees, payment instructions) are immutable. | FR-ORDER-003, FR-PRICE-010, FR-PAY-029 | No update path for snapshot fields. | PAC-PRICE-004, E2E-073 |
| INV-013 | Order | Duplicate checkout retries never create duplicate orders. | FR-CHK-012 | Idempotency key per checkout attempt. | PAC-SHOP-005, E2E-011 |
| INV-014 | Order | Archived and hidden products cannot be newly purchased. | FR-CAT-015, FR-CAT-019, FR-SHOP-015 | Checkout revalidation. | PAC-CAT-006 |
| INV-015 | Order | Existing orders and reservations survive product archival. | FR-CAT-015, BR-C018 | Archival does not touch orders or reservations. | PAC-CAT-006, E2E-014 |
| INV-016 | Order | An order is Completed only with fulfillment Delivered/Collected and payment Verified/Cash collected. | FR-ORDER-015, FR-PAY-018 | Completion guard. | PAC-PAY-014, E2E-004 |
| INV-017 | Order | Rejected, Expired and Cancelled orders are never reactivated. | FR-ORDER-018, FR-PAY-028 | No outgoing transitions from terminal states. | PAC-PAY-011, E2E-026 |
| INV-018 | Payment | TeleCart never receives, holds, pools, escrows or settles customer funds. | FR-PAY-022, FR-PAY-023 | No payment-processing function exists; manual workflows only. | PAC-PAY-019 |
| INV-019 | Payment | A transaction reference is never accepted as two independent payments. | FR-PAY-013, FR-PAY-014 | Duplicate reference detection per store. | PAC-PAY-006, E2E-024 |
| INV-020 | Payment | Payment evidence alone never sets payment to Verified. | FR-PAY-010, FR-PAY-011 | Only a seller decision verifies. | PAC-PAY-005, E2E-023 |
| INV-021 | Payment | A Verified payment matches the order amount, currency and the store's recipient account. | FR-PAY-011, FR-PAY-030 | Verification checklist; mismatch recording. | PAC-PAY-007, E2E-020 to E2E-022 |
| INV-022 | Payment | Refund totals never exceed the amount received. | FR-RET-013 | Limit check when recording. | PAC-RET-008, E2E-033 |
| INV-023 | Payment | Payment instruction snapshots are never silently replaced. | FR-PAY-029, FR-PAY-005 | Snapshot captured at confirmation. | PAC-PAY-017, E2E-031 |
| INV-024 | Payment | Online-payment orders are dispatched or collected only after payment is Verified. | FR-FUL-007, FR-FUL-009, FR-NOTIF-012 | Fulfillment guard in dashboard and bot. | PAC-FUL-002, E2E-002 |
| INV-025 | Tenant | Store owners access only stores they own. | FR-AUTH-012, NFR-SEC-003 | Server-side tenant-aware authorization. | PAC-SEC-001, E2E-035 |
| INV-026 | Tenant | Customer records are store-isolated; no seller sees another store's customers or platform-wide history. | FR-CUST-004, NFR-PRIV-002 | Store-scoped queries and exports. | PAC-SEC-002, E2E-036 |
| INV-027 | Tenant | Customers access only their own carts, orders and requests. | FR-AUTH-012, FR-ORDER-013 | Server-side ownership check. | PAC-SEC-003, E2E-037 |
| INV-028 | Tenant | Bot callbacks act only for the authorized seller and store. | FR-NOTIF-013, NFR-SEC-009 | Callback authentication and authorization. | PAC-NOTIF-004, E2E-041 |
| INV-029 | Tenant | Administrative access is individual, MFA-protected and audited. | FR-ADMIN-013, FR-ADMIN-015, FR-ADMIN-016 | MFA and audit on every action. | PAC-ADMIN-001, E2E-048 |
| INV-030 | Tenant | Cache, storage, exports, notifications and background jobs preserve tenant boundaries. | NFR-SEC-016, FR-DATA-013 | Tenant key in every cache key, path and job. | PAC-SEC-004, E2E-049 |
| INV-031 | Store | Only Published stores accept new orders. | FR-STORE-019, FR-CHK-013 | Checkout guard. | PAC-STORE-004, E2E-059 |
| INV-032 | Store | A Closed store has no unresolved orders, payments, returns, disputes or refund obligations. | FR-STORE-014 | Closure guard. | PAC-STORE-005, E2E-061 |
| INV-033 | Reliability | Notification failure never rolls back or erases a committed order. | FR-NOTIF-019, FR-NOTIF-023 | Outbox; business commit independent of delivery. | PAC-NOTIF-003, E2E-052 |
| INV-034 | Reliability | Retried events and callbacks never duplicate business effects. | FR-NOTIF-014, NFR-REL-002 | Idempotency keys and state-conditional transitions. | PAC-NOTIF-005, E2E-042 |
| INV-035 | Reliability | Recovery never silently corrupts inventory or financial records. | NFR-BDR-004, NFR-BDR-006 | Integrity checks and reconciliation before resuming. | PAC-OPS-003, E2E-057 |
| INV-036 | Security | Sellers authenticate only with username and password; customers only with validated Telegram identity. | FR-AUTH-003, FR-AUTH-004, FR-AUTH-005 | No other login paths exist. | PAC-AUTH-002 |
| INV-037 | Security | Passwords, tokens and payment evidence never appear in logs. | NFR-OBS-001, FR-AUTH-014 | Redaction and review. | PAC-OPS-002 |
| INV-038 | Order | Test orders never affect real sales, KPIs, real inventory, real payment collection or customer notifications, and are created only in the owner's own store. | FR-GOV-005, FR-ORDER-019 | Isolation mechanism proposed in TEST_ORDER_ARCHITECTURE (ADR-022, OI-048). | PAC-GOV-006, E2E-081 |
| INV-039 | Payment | A mismatched payment is never verified automatically; fulfillment waits for resolution. | FR-PAY-030 | Mismatch reconciliation state blocks verification and fulfillment. | PAC-PAY-020, E2E-020 |
| INV-040 | Payment | Refund completion never closes a dispute by itself. | FR-RET-022 | Separate dispute closure record. | PAC-RET-012, E2E-084 |
| INV-041 | Order | No order is dispatched while a cancellation request on it is Submitted. | FR-FUL-007, FR-RET-002 | Guard evaluated under the order row lock in the dispatch transaction; cancellation submission takes the same lock. | PAC-FUL-010, E2E-086 |
| INV-042 | Order | A pickup order's collection deadline is fixed when it becomes Ready for pickup and never changes when settings change; uncollected cancellation is possible only after that deadline and never after collection. | FR-FUL-008, FR-FUL-019 | Deadline column written once; state-conditional cancellation. | PAC-FUL-008, PAC-FUL-009, E2E-085 |
| INV-043 | Payment | A payment in Mismatch reconciliation is never expired by the ordinary payment deadline or a scheduled job; it is escalated at the end of the approved window with reservations held. | FR-PAY-030, FR-PAY-027 | Expiry jobs select only eligible states; escalation flag. | PAC-PAY-022, E2E-090 |
| INV-044 | Payment | Refunds follow the order's refund policy snapshot; a delivery-fee refund never exceeds the fee charged and the total never exceeds the received amount. | FR-RET-009, FR-RET-013 | Allocation checks in the refund transaction. | PAC-RET-013, E2E-087 |
| INV-045 | Store | Active quota counts exclude Closed stores and Archived products, and concurrent creations or reactivations never exceed a limit. | FR-STORE-002, FR-CAT-007 | Count under a per-seller or per-store lock. | PAC-STORE-011, PAC-CAT-007, E2E-092 |
| INV-046 | Security | A remembered-device credential never unlocks an idle-locked seller session without password re-entry. | FR-AUTH-007 | Server-side idle check on every request. | PAC-AUTH-013, E2E-089 |
| INV-047 | Store | Store closure happens only with recent re-authentication, explicit confirmation and an audit event; closure never deletes data. | FR-STORE-014, FR-AUTH-017 | Service-layer checks. | PAC-STORE-010, E2E-091 |
| INV-048 | Seller | A Restricted seller may reject but never accept a pending order; a seller in security lockdown can do neither. | FR-ORDER-005, FR-AUTH-010 | Service-layer authorization. | PAC-ORD-003, E2E-088 |
| INV-049 | Store | A store can be published only with at least one usable fulfillment method (pickup needs a location) and acceptance of the TeleCart policy versions in force; synthetic platform policies never satisfy legal approval. | FR-FUL-020, FR-POL-001, FR-POL-002, FR-STORE-009 | Server checklist (`StoreLifecycleService`); database check `ck_fulfillment_config__delivery`. Implemented PROMPT-014B.1. | SimplifiedFulfillmentAndPoliciesIntegrationTest, DisclosureAndPublicationIntegrationTest |
| INV-050 | Store | Sellers can never modify platform policy content; acceptance is recorded once per store and version. | FR-POL-001, FR-POL-002 | `telecart_app` has SELECT only on `platform_policy_version`; unique (store, version). Implemented PROMPT-014B.1. | SimplifiedFulfillmentAndPoliciesIntegrationTest |
| INV-051 | Order | No payment is requested against an unconfirmed or unaccepted amount, and an accepted total never changes. | FR-CHK-021, FR-ORDER-021, FR-ORDER-022 | Design: state guards (SM-04 §5a). Ordering milestone. | To be defined with the ordering milestone |
| INV-052 | Order | A quoted order holds reservations no longer than the seller deadline plus the 2-hour acceptance window plus the payment deadline (and reconciliation); expiry releases them once. | FR-ORDER-021, FR-INV-003 | Design: conditional state transitions. Ordering milestone. | To be defined with the ordering milestone |
| INV-053 | Order | An order has at most three quote versions; only the latest unaccepted version can be accepted; versions are immutable. | FR-ORDER-023 | Design: version number on acceptance, row lock on the order, unique (order, version). Ordering milestone. | To be defined with the ordering milestone |
| INV-054 | Order | Quote acceptance and expiry are decided on server time; an order is accepted or expired, never both; no one can extend the deadline. | FR-ORDER-024 | Design: single transition under lock; no extension operation exists. Ordering milestone. | To be defined with the ordering milestone |
| INV-055 | Notification | No Telegram callback changes an order (MVP). | FR-NOTIF-021 | Design: the bot exposes View order only; order commands exist only behind the Seller Mini App session. Ordering milestone. | To be defined with the ordering milestone |
| INV-056 | Platform policy | A platform policy version becomes active only after approval by an administrator other than its author; published versions never change. | FR-POL-005 | Design: approver ≠ author check, immutable rows. Administration milestone. | To be defined with the administration milestone |

## PROMPT-014B.3 note

INV-053 to INV-056 added for Checkpoint P (RD-P02, RD-P05, RD-P03, RD-P01); approved, not implemented. INV-052 now also covers revisions: if OI-087 lets a revision restart the 2-hour window, the hold is at most the seller deadline plus three acceptance windows plus the payment deadline (and reconciliation).

## PROMPT-016A note: invariants enforced

Enforced and tested ([IMP-025](../05-implementation-planning/PROMPT_016A_IMPLEMENTATION_RECORD.md), `OrderRequestIntegrationTest` scenarios A to G): available = on hand − reserved, never negative, reserved never above on hand (row locks and database checks); a reservation is created and released at most once (unique ledger movement per reservation and type); an order belongs to one store and one customer (row-level security, tenant keys); client totals are never trusted (server recalculation, review comparison); one Idempotency-Key gives one order; a failed submission commits nothing and sends nothing.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial invariant catalog. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
| 1.2.0 | 2026-12-17 | TASK-005 | INV-041 to INV-048 for Checkpoint G (48 invariants). |
| 1.3.0 | 2026-12-22 | TASK-014B.1 | INV-049 and INV-050 (implemented) and INV-051, INV-052 (design) for Checkpoint O. |
| 1.4.0 | 2026-12-23 | TASK-014B.3 | INV-053 to INV-056 (Checkpoint P). |
| 1.5.0 | 2026-12-24 | PROMPT-016A | Order and reservation invariants enforced in PROMPT-016A listed with evidence. |
