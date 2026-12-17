# TeleCart — Test Order Architecture

| Attribute | Value |
|---|---|
| Document ID | TD-024 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Evaluate test-order isolation options (OI-048) and specify the recommended design. |
| Related documents | [ADR-022](ARCHITECTURE_DECISION_RECORDS.md), [Data Integrity and Concurrency](DATA_INTEGRITY_AND_CONCURRENCY.md), [Seller Dashboard UX SCR-SEL-036](../03-product-design/SELLER_DASHBOARD_UX_SPECIFICATION.md), [Admin Dashboard UX SCR-ADM-014](../03-product-design/ADMIN_DASHBOARD_UX_SPECIFICATION.md) |
| Source references | PROMPT-005 §9.2, §33; RD-F04, FR-GOV-005, FR-ORDER-019, INV-038 |

---

## 1. Requirements recap (RD-F04)

Sellers may create isolated test orders for their own stores; administrators may audit them; test orders are excluded from real sales and KPIs, clearly distinguished, cannot be created across stores, never trigger real payment collection or fulfillment, never corrupt real inventory or reporting, and never message customers.

## 2. Options evaluated

| Criterion | A. Execution mode on the order with isolated effects | B. Dedicated sandbox stores (copy of the store) | C. Separate sandbox persistence environment |
|---|---|---|---|
| Seller usability | Tests the real store configuration (payment methods, zones, policies, products) in place | Seller must keep a copy in sync; tests a different store | Separate login/environment; unrealistic for sellers |
| Tenant isolation | Same tenant; ownership enforced like any order | New tenant per sandbox; quota and slug side effects | Strong (separate DB) |
| Real inventory protection | DB constraints forbid balance changes and movements for TEST orders | Sandbox stock separate by construction | Separate |
| Real payment protection | Payment method forced to SIMULATED (CHECK); no real instructions shown | Sandbox payment config could contain real accounts | Separate, but configuration copies may contain real accounts |
| Notification behavior | Customer notifications impossible (CHECK); seller messages labelled Test | Must suppress for sandbox store | Separate bot needed |
| Analytics exclusion | Reporting views filter `mode='LIVE'`; KPI CHECK | Exclude sandbox stores | Not in production analytics |
| Auditability | Admin read-only view in the same system (SCR-ADM-014) | Possible | Hard: admin cannot audit production sellers' tests |
| Implementation complexity | Medium (mode column, constraints, guards, tests) | Medium–high (cloning, sync, lifecycle) | High (environment provisioning per seller) |
| Operational complexity | Low | Medium | High (cost) |
| Future scalability | Fine; could move to separate tables if needed | Doubles stores | Expensive |
| Verdict | **Recommended** | Rejected | Rejected |

## 3. Recommended design: execution mode `TEST` with database-enforced isolation

| Element | Design | Enforcement layers |
|---|---|---|
| Activation | `createTestOrder` on SCR-SEL-036; only the owner of an existing store; store may be Draft, Published or Paused (testing before publication is useful — proposed); Restricted sellers cannot create test orders (proposed, TD-017) | Service + authorization tests |
| Mode | `customer_order.mode = 'TEST'` set at creation; column excluded from UPDATE grants; composite FKs carry `order_mode` | DB privilege + CHECK |
| Test customer | `customer_identity.kind = 'TEST'` owned by the seller (`store.test_customer_id`); no Telegram id; never a `store_customer` record | CHECK constraints |
| Inventory | Simulated: `inventory_reservation` rows with `order_mode = 'TEST'` track the simulated lifecycle; **no** `inventory_balance` update and **no** `inventory_movement` (movement CHECK `order_mode = 'LIVE'`); `ReservationService` refuses TEST for balance operations | DB CHECK + composite FK + service guard |
| Payment | `payment_method = 'SIMULATED'` (CHECK ⇔ TEST); no instruction snapshot (snapshot CHECK `order_mode = 'LIVE'`); simulated evidence via `simulateTestCustomerAction`; seller verification works as in live orders but no real account details are displayed | DB CHECK + service guard |
| Fulfillment | Same transitions for practice; no customer contact; no real courier integration exists anyway | Service |
| Notifications | Seller receives bot/dashboard messages prefixed **TEST**; customer notifications impossible (`notification` CHECK) | DB CHECK + fan-out guard |
| Analytics and KPIs | Reporting reads only `v_live_*` views; `kpi_event` CHECK `order_mode = 'LIVE'` | Views + CHECK + ArchUnit rule |
| Exports | Excluded by default; seller may include tests only in a separate, labelled export (proposed P1) | Service |
| Audit | Every test order creation/discard audited; admin read-only list (`listTestOrdersAdmin`) | Audit |
| Labels | `mode` returned in every order representation; UI shows Test badge and banner on every surface (FR-ORDER-019) | Contract + UI tests |
| Cleanup | `discardTestOrder` hides the order from seller lists (status unchanged, `discarded_at` proposed column); records retained for audit for 90 days then deleted by retention (proposed; test data has no legal retention need — to confirm with OI-008) | Retention job |
| Conversion | **No path converts a TEST order into a LIVE order**; there is no API, no column update grant, and FK/CHECKs would fail | DB + API |

Fail-closed behavior: if any guard is bypassed by a bug, the database rejects the write (balance/movement/KPI/customer-notification checks) and the transaction rolls back; a test order can at worst fail, never affect live data.

## 4. Limitations

1. Test orders share tables with live orders; a reporting query written against the base table instead of the views could include them — mitigated by the ArchUnit rule and tests, not by the database.
2. Simulated reservations do not test real stock contention.
3. Payment simulation cannot test the customer's banking app; sellers see a simulated evidence image.
4. The design adds `order_mode` columns to several tables (small storage cost).

## 5. Negative test cases (all Not Executed)

| # | Attempt | Expected |
|---|---|---|
| TO-01 | Create a test order in a store the seller does not own | 404; no rows |
| TO-02 | Update `customer_order.mode` from TEST to LIVE (SQL as `telecart_app`) | Permission denied |
| TO-03 | Insert `inventory_movement` referencing a TEST order | CHECK/FK violation |
| TO-04 | Dispatch a TEST order | Fulfillment state changes; `inventory_balance` unchanged; no movement |
| TO-05 | Create a customer notification for a TEST order event | CHECK violation; fan-out creates none |
| TO-06 | Analytics for a period containing TEST completed orders | Excluded from sales, counts and profit |
| TO-07 | KPI event for a TEST order | CHECK violation |
| TO-08 | TEST order with KHQR/BANK_TRANSFER method | CHECK violation |
| TO-09 | Payment instruction snapshot for a TEST order | CHECK violation |
| TO-10 | Customer API lists orders of the test identity | No access (no Telegram identity, no session) |
| TO-11 | Export of orders | TEST excluded by default |
| TO-12 | Admin attempts to modify a test order | No write endpoint; read-only |
| TO-13 | Restricted seller creates a test order | 403 (proposed rule) |
| TO-14 | Bot callback on a TEST order notification | Works for the seller; messages labelled TEST; no customer message |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft; OI-048 recommendation. |
