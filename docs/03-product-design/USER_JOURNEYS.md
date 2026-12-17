# TeleCart — User Journeys

| Attribute | Value |
|---|---|
| Document ID | PDS-004 |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Document user journeys for P0 and P1 features. |
| Related documents | [Product Design Index](PRODUCT_DESIGN_INDEX.md), [SRS](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Workflow Index](../02-workflows/WORKFLOW_INDEX.md), [State Machines](../02-workflows/STATE_MACHINES.md) |
| Source references | Workflows WF-01 to WF-15; use cases |

---

> **Design status.** Everything in this document is a proposal pending product owner design review. Visual values, Khmer text and layouts are not approved and have not been usability-tested.

## 1. Summary

| Actor group | Journeys |
|---|---|
| Customer | 18 |
| Seller | 24 |
| Administrator | 11 |
| **Total** | **53** |

By release: P0: 48, P1: 5. No feature was added to complete a journey.

## 2. Customer journeys

### JRN-CUS-01 — Open a store through Telegram

| Field | Value |
|---|---|
| Actor | Customer |
| Trigger | Taps a store link |
| Preconditions | Telegram installed |
| Main path | 1. Link opens Mini App<br>2. store resolved<br>3. store home shown |
| Alternative paths | Old slug within 90 days redirects |
| Error paths | Unknown or expired link → unavailable screen; store not Published → unavailable |
| Decision points | Store available? |
| Screens | SCR-CUS-001, SCR-CUS-002, SCR-CUS-020 |
| Success condition | Store home visible |
| Requirements | FR-SHOP-001, FR-STORE-020 |
| Workflows | WF-05 |
| Release | P0 |

### JRN-CUS-02 — Browse as a visitor

| Field | Value |
|---|---|
| Actor | Customer |
| Trigger | Opens store |
| Preconditions | Store Published or Paused |
| Main path | 1. Browse home, categories and products read-only |
| Alternative paths | Paused store: notice, no cart |
| Error paths | Load failure → retry |
| Decision points | — |
| Screens | SCR-CUS-002, SCR-CUS-003 |
| Success condition | Products viewed without identity |
| Requirements | FR-SHOP-017 |
| Workflows | WF-05 |
| Release | P0 |

### JRN-CUS-03 — Browse categories

| Field | Value |
|---|---|
| Actor | Customer |
| Trigger | Selects a category |
| Preconditions | Store open |
| Main path | 1. Category list<br>2. paginated products<br>3. filter by availability |
| Alternative paths | Advanced filters (P1) |
| Error paths | Empty category |
| Decision points | — |
| Screens | SCR-CUS-003, SCR-CUS-022 |
| Success condition | Product found |
| Requirements | FR-SHOP-003, FR-SHOP-004, FR-SHOP-006 |
| Workflows | WF-05 |
| Release | P0 |

### JRN-CUS-04 — Search products

| Field | Value |
|---|---|
| Actor | Customer |
| Trigger | Types a query |
| Preconditions | Store open |
| Main path | 1. Results<br>2. refine<br>3. open product |
| Alternative paths | — |
| Error paths | No results → clear filters |
| Decision points | — |
| Screens | SCR-CUS-004, SCR-CUS-022 |
| Success condition | Product found |
| Requirements | FR-SHOP-005 |
| Workflows | WF-05 |
| Release | P0 |

### JRN-CUS-05 — Select a variant and check availability

| Field | Value |
|---|---|
| Actor | Customer |
| Trigger | Opens product |
| Preconditions | Product Active |
| Main path | 1. View images<br>2. choose attributes<br>3. see price and availability |
| Alternative paths | Converted price (P1 conditional) |
| Error paths | Combination unavailable → add disabled |
| Decision points | Variant available? |
| Screens | SCR-CUS-005 |
| Success condition | Variant selected |
| Requirements | FR-SHOP-007 to FR-SHOP-011 |
| Workflows | WF-05 |
| Release | P0 |

### JRN-CUS-06 — Add to cart and review cart

| Field | Value |
|---|---|
| Actor | Customer |
| Trigger | Taps Add to cart |
| Preconditions | Variant selected |
| Main path | 1. Identity validated<br>2. item added<br>3. cart reviewed<br>4. quantities adjusted |
| Alternative paths | — |
| Error paths | Validation fails → explanation; price changed → line alert |
| Decision points | Identity valid? |
| Screens | SCR-CUS-005, SCR-CUS-007, SCR-CUS-006 |
| Success condition | Cart ready |
| Requirements | FR-CART-001 to FR-CART-011, FR-AUTH-005 |
| Workflows | WF-05 |
| Release | P0 |

### JRN-CUS-07 — Checkout with cash on delivery

| Field | Value |
|---|---|
| Actor | Customer |
| Trigger | Taps checkout |
| Preconditions | Cart not empty; store Published |
| Main path | 1. Choose delivery, zone and address<br>2. choose cash on delivery<br>3. review charges<br>4. submit once |
| Alternative paths | Pickup with cash on pickup (JRN-CUS-08) |
| Error paths | Stock or price changed → review; store stopped accepting orders |
| Decision points | Zone served? Method eligible? |
| Screens | SCR-CUS-008, SCR-CUS-009, SCR-CUS-010 |
| Success condition | Order Pending confirmation |
| Requirements | FR-CHK-001 to FR-CHK-013 |
| Workflows | WF-05, WF-07 |
| Release | P0 |

### JRN-CUS-08 — Checkout with pickup

| Field | Value |
|---|---|
| Actor | Customer |
| Trigger | Chooses pickup |
| Preconditions | As above |
| Main path | 1. Choose pickup<br>2. see pickup details<br>3. choose method<br>4. submit |
| Alternative paths | — |
| Error paths | As above |
| Decision points | — |
| Screens | SCR-CUS-008, SCR-CUS-009, SCR-CUS-010 |
| Success condition | Order Pending confirmation |
| Requirements | FR-CHK-003, FR-FUL-003, FR-FUL-004 |
| Workflows | WF-05 |
| Release | P0 |

### JRN-CUS-09 — Pay with manual KHQR

| Field | Value |
|---|---|
| Actor | Customer |
| Trigger | Seller confirms the order |
| Preconditions | Order Confirmed with KHQR |
| Main path | 1. Open payment instructions<br>2. scan seller's KHQR in banking app<br>3. pay seller directly<br>4. submit evidence<br>5. see 'Payment being checked' |
| Alternative paths | Bank transfer variant (same flow) |
| Error paths | KHQR temporarily unavailable (suspicious change) → choose another method at checkout; deadline passes → reconciliation message |
| Decision points | Paid before deadline? |
| Screens | SCR-CUS-011, SCR-CUS-012, SCR-CUS-014 |
| Success condition | Payment Verified by seller |
| Requirements | FR-PAY-002, FR-PAY-006 to FR-PAY-011, FR-PAY-029 |
| Workflows | WF-07 |
| Release | P0 |

### JRN-CUS-10 — Handle rejected or mismatched payment

| Field | Value |
|---|---|
| Actor | Customer |
| Trigger | Seller records failure or mismatch |
| Preconditions | Evidence submitted |
| Main path | 1. See 'Payment needs attention'<br>2. pay balance or submit new evidence<br>3. or accept cancellation with refund |
| Alternative paths | — |
| Error paths | Paid wrong recipient → resolve with that recipient |
| Decision points | Balance or cancel? |
| Screens | SCR-CUS-021, SCR-CUS-011, SCR-CUS-012 |
| Success condition | Payment Verified or order cancelled with refund |
| Requirements | FR-PAY-012, FR-PAY-030 |
| Workflows | WF-07 |
| Release | P0 |

### JRN-CUS-11 — Track an order

| Field | Value |
|---|---|
| Actor | Customer |
| Trigger | Opens My orders or a bot message |
| Preconditions | Has orders |
| Main path | 1. List orders<br>2. open details<br>3. follow progress labels |
| Alternative paths | Bot link opens details directly |
| Error paths | Other customer's order → access denied |
| Decision points | — |
| Screens | SCR-CUS-013, SCR-CUS-014 |
| Success condition | Status understood |
| Requirements | FR-ORDER-013, FR-FUL-013 |
| Workflows | WF-06 |
| Release | P0 |

### JRN-CUS-12 — Receive delivery or collect pickup

| Field | Value |
|---|---|
| Actor | Customer |
| Trigger | Goods arrive or are ready |
| Preconditions | Order Confirmed |
| Main path | 1. Delivery: receive goods (pay cash if COD). Pickup: go to location, pay cash if applicable, collect |
| Alternative paths | Redelivery after agreed failed attempt |
| Error paths | Delivery failed → contact; refusal recorded |
| Decision points | — |
| Screens | SCR-CUS-014 |
| Success condition | Order Completed |
| Requirements | FR-FUL-010, FR-FUL-011, FR-FUL-017 |
| Workflows | WF-08 |
| Release | P0 |

### JRN-CUS-13 — Request cancellation

| Field | Value |
|---|---|
| Actor | Customer |
| Trigger | Changes mind |
| Preconditions | Order before handover |
| Main path | 1. Before confirmation: cancel<br>2. after confirmation: send request with reason<br>3. see decision |
| Alternative paths | System withdrawal when the order ends for another reason — only under owner-approved conditions; disabled until then (OD-025, RD-G04) |
| Error paths | After handover → directed to return or complaint |
| Decision points | Confirmed? |
| Screens | SCR-CUS-015, SCR-CUS-014 |
| Success condition | Order Cancelled or request decided |
| Requirements | FR-RET-001 to FR-RET-006, FR-RET-021 |
| Workflows | WF-09 |
| Release | P0 |

### JRN-CUS-14 — Request a return

| Field | Value |
|---|---|
| Actor | Customer |
| Trigger | Problem with goods |
| Preconditions | Delivered or Collected; within policy |
| Main path | 1. Choose items and quantities<br>2. reason<br>3. photos<br>4. submit<br>5. follow decision and inspection |
| Alternative paths | — |
| Error paths | Outside policy or excess quantity → refused |
| Decision points | Eligible? |
| Screens | SCR-CUS-016, SCR-CUS-014 |
| Success condition | Return resolved |
| Requirements | FR-RET-007 to FR-RET-011 |
| Workflows | WF-09 |
| Release | P0 |

### JRN-CUS-15 — Track a refund

| Field | Value |
|---|---|
| Actor | Customer |
| Trigger | Refund obligation created |
| Preconditions | Received payment exists |
| Main path | 1. See progress<br>2. confirm receipt or dispute |
| Alternative paths | — |
| Error paths | Refund failed → visible; overdue → escalated |
| Decision points | Received? |
| Screens | SCR-CUS-017 |
| Success condition | Refund Closed or dispute resolved |
| Requirements | FR-RET-014, FR-RET-019, FR-RET-020, FR-RET-022 |
| Workflows | WF-09 |
| Release | P0 |

### JRN-CUS-16 — Contact seller or support

| Field | Value |
|---|---|
| Actor | Customer |
| Trigger | Needs help |
| Preconditions | — |
| Main path | 1. Open store policies and contact<br>2. contact seller in Telegram or report a problem |
| Alternative paths | — |
| Error paths | — |
| Decision points | — |
| Screens | SCR-CUS-018 |
| Success condition | Contact made |
| Requirements | FR-SHOP-016, FR-RET-017 |
| Workflows | WF-09 |
| Release | P0 |

### JRN-CUS-17 — Change language

| Field | Value |
|---|---|
| Actor | Customer |
| Trigger | Opens language selector |
| Preconditions | — |
| Main path | 1. Choose Khmer or English<br>2. preference saved |
| Alternative paths | — |
| Error paths | — |
| Decision points | — |
| Screens | SCR-CUS-019 |
| Success condition | Interface in chosen language |
| Requirements | FR-LOC-001, FR-LOC-002 |
| Workflows | WF-13 |
| Release | P0 |

### JRN-CUS-18 — Reorder

| Field | Value |
|---|---|
| Actor | Customer |
| Trigger | Opens a completed order |
| Preconditions | Order Completed |
| Main path | 1. Tap reorder<br>2. available items added at current prices |
| Alternative paths | — |
| Error paths | Unavailable items reported |
| Decision points | — |
| Screens | SCR-CUS-014, SCR-CUS-006 |
| Success condition | Cart refilled |
| Requirements | FR-ORDER-014 |
| Workflows | WF-05 |
| Release | P1 |

## 3. Seller journeys

### JRN-SEL-01 — Register and verify

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Decides to sell |
| Preconditions | No account |
| Main path | 1. Register<br>2. verify recovery email<br>3. verify Telegram via bot<br>4. verify phone<br>5. submit<br>6. wait for review |
| Alternative paths | Prepare Draft store while pending |
| Error paths | Rejected → resubmit; code limits |
| Decision points | Approved? |
| Screens | SCR-SEL-002, SCR-SEL-005, SCR-SEL-006, SCR-SEL-007, SCR-SEL-008 |
| Success condition | Seller Approved |
| Requirements | FR-AUTH-001, FR-AUTH-002, FR-ONB-001 to FR-ONB-005 |
| Workflows | WF-01 |
| Release | P0 |

### JRN-SEL-02 — Recover account

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Forgot password |
| Preconditions | Verified recovery email |
| Main path | 1. Request reset<br>2. open link<br>3. set new password<br>4. sessions revoked |
| Alternative paths | No verified email → support-assisted recovery |
| Error paths | Used or expired link |
| Decision points | — |
| Screens | SCR-SEL-003, SCR-SEL-004 |
| Success condition | Signed in with new password |
| Requirements | FR-AUTH-009 |
| Workflows | WF-13 |
| Release | P0 |

### JRN-SEL-03 — Create, configure and publish a store

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Wants to sell |
| Preconditions | Seller Approved and Active |
| Main path | 1. Create store<br>2. profile<br>3. payment methods<br>4. fulfillment<br>5. policies<br>6. products<br>7. publication checklist<br>8. publish<br>9. share link |
| Alternative paths | — |
| Error paths | Missing requirement listed |
| Decision points | Requirements met? |
| Screens | SCR-SEL-011, SCR-SEL-012, SCR-SEL-015, SCR-SEL-016, SCR-SEL-017, SCR-SEL-013 |
| Success condition | Store Published |
| Requirements | FR-STORE-001 to FR-STORE-011 |
| Workflows | WF-01, WF-02 |
| Release | P0 |

### JRN-SEL-04 — Configure payment methods securely

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Sets or changes KHQR or bank details |
| Preconditions | Seller Active |
| Main path | 1. Enter details<br>2. re-authenticate<br>3. save<br>4. security notice<br>5. other sessions revoked |
| Alternative paths | Suspicious change → affected methods disabled until verified |
| Error paths | Restricted seller → refused |
| Decision points | Recent re-authentication? |
| Screens | SCR-SEL-015, SCR-SEL-044 |
| Success condition | Methods active |
| Requirements | FR-PAY-001 to FR-PAY-005, FR-PAY-031, FR-AUTH-017 |
| Workflows | WF-07, WF-13 |
| Release | P0 |

### JRN-SEL-05 — Manage products and variants

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Adds a product |
| Preconditions | Store not Closed |
| Main path | 1. Create product<br>2. template or custom attributes<br>3. SKUs<br>4. prices<br>5. images<br>6. activate |
| Alternative paths | Hide; archive; delete unused draft |
| Error paths | Duplicate SKU; limits |
| Decision points | Valid for activation? |
| Screens | SCR-SEL-018, SCR-SEL-019, SCR-SEL-020, SCR-SEL-021 |
| Success condition | Product Active |
| Requirements | FR-CAT-001 to FR-CAT-016, FR-CAT-019 |
| Workflows | WF-03 |
| Release | P0 |

### JRN-SEL-06 — Manage stock

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Receives or counts stock |
| Preconditions | SKU exists |
| Main path | 1. Inventory overview<br>2. adjust with reason<br>3. check history |
| Alternative paths | External sale (P1); low-stock alert (P1) |
| Error paths | Below reserved → affected orders listed |
| Decision points | Would on-hand fall below reserved? |
| Screens | SCR-SEL-022, SCR-SEL-023, SCR-SEL-024, SCR-SEL-025 |
| Success condition | Balances correct |
| Requirements | FR-INV-009 to FR-INV-015 |
| Workflows | WF-04 |
| Release | P0 |

### JRN-SEL-07 — Import catalog data

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Has a spreadsheet |
| Preconditions | Store exists |
| Main path | 1. Upload<br>2. preview<br>3. fix errors<br>4. confirm<br>5. applied atomically |
| Alternative paths | Download error report |
| Error paths | Any invalid row → nothing applied |
| Decision points | All rows valid? |
| Screens | SCR-SEL-026 |
| Success condition | Catalog updated |
| Requirements | FR-DATA-001 to FR-DATA-006 |
| Workflows | WF-03 |
| Release | P1 |

### JRN-SEL-08 — Receive and confirm orders

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | New order notification |
| Preconditions | Order Pending confirmation |
| Main path | 1. Open from bot or dashboard<br>2. review<br>3. accept or reject with reason |
| Alternative paths | Accept from bot button |
| Error paths | Deadline passes → expired; restricted seller cannot accept but may reject (RD-G06) |
| Decision points | Accept? |
| Screens | SCR-SEL-040, SCR-SEL-027, SCR-SEL-028 |
| Success condition | Order Confirmed or Rejected |
| Requirements | FR-ORDER-004 to FR-ORDER-008, FR-NOTIF-010, FR-NOTIF-011 |
| Workflows | WF-06, WF-10 |
| Release | P0 |

### JRN-SEL-09 — Verify a payment

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Evidence submitted |
| Preconditions | Payment Pending verification |
| Main path | 1. Open drawer<br>2. check own bank or KHQR records<br>3. confirm received, or record not received |
| Alternative paths | Duplicate reference warning |
| Error paths | Evidence fake → not received |
| Decision points | Money actually received? |
| Screens | SCR-SEL-029 |
| Success condition | Payment Verified or Verification failed |
| Requirements | FR-PAY-010 to FR-PAY-014 |
| Workflows | WF-07 |
| Release | P0 |

### JRN-SEL-10 — Resolve payment mismatch and reconciliation

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Mismatch or deadline passed |
| Preconditions | Payment in Mismatch reconciliation, Reconciliation required or escalated |
| Main path | 1. Open reconciliation queue<br>2. record balance verified, not received, or cancel with refund<br>3. record late payment for ended orders |
| Alternative paths | Escalated case after 24 h |
| Error paths | — |
| Decision points | Which outcome? |
| Screens | SCR-SEL-030, SCR-SEL-029 |
| Success condition | Case resolved |
| Requirements | FR-PAY-015, FR-PAY-016, FR-PAY-027, FR-PAY-028, FR-PAY-030 |
| Workflows | WF-07 |
| Release | P0 |

### JRN-SEL-11 — Process delivery

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Order ready to ship |
| Preconditions | Payment Verified or cash on delivery |
| Main path | 1. Preparing<br>2. dispatch (stock deducted once)<br>3. out for delivery<br>4. delivered<br>5. record cash if COD |
| Alternative paths | Failed delivery → JRN-SEL-12 |
| Error paths | Dispatch refused while payment unresolved |
| Decision points | Payment gate met? |
| Screens | SCR-SEL-031, SCR-SEL-028 |
| Success condition | Order Completed |
| Requirements | FR-FUL-006, FR-FUL-007, FR-FUL-010, FR-FUL-016, FR-PAY-018 |
| Workflows | WF-08 |
| Release | P0 |

### JRN-SEL-12 — Manage failed delivery and redelivery

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Delivery fails or customer refuses |
| Preconditions | Order Dispatched |
| Main path | 1. Record failure reason<br>2. with customer agreement record redelivery attempt<br>3. or record goods returned<br>4. inspect |
| Alternative paths | — |
| Error paths | No agreement → goods returned |
| Decision points | Redeliver or return? |
| Screens | SCR-SEL-031, SCR-SEL-034 |
| Success condition | Delivered, or Cancelled with refund and inspection |
| Requirements | FR-FUL-012, FR-FUL-017, FR-FUL-018, FR-INV-021, FR-INV-024 |
| Workflows | WF-08, WF-04 |
| Release | P0 |

### JRN-SEL-13 — Process pickup

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Goods ready |
| Preconditions | Pickup order Confirmed |
| Main path | 1. Mark ready<br>2. customer arrives<br>3. check payment or collect cash<br>4. record collection |
| Alternative paths | — |
| Error paths | Online payment unresolved → refuse handover; not collected by the recorded deadline → seller may cancel with notification, stock release and refund if paid (RD-G01) |
| Decision points | Paid? |
| Screens | SCR-SEL-032 |
| Success condition | Order Completed |
| Requirements | FR-FUL-008, FR-FUL-009, FR-PAY-018 |
| Workflows | WF-08 |
| Release | P0 |

### JRN-SEL-14 — Handle cancellation and return requests

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Request arrives |
| Preconditions | Order eligible |
| Main path | 1. Review<br>2. approve or decline with reason<br>3. for returns receive goods and inspect per item |
| Alternative paths | System withdrawal shown with reason |
| Error paths | — |
| Decision points | Approve? |
| Screens | SCR-SEL-033, SCR-SEL-034 |
| Success condition | Requests decided |
| Requirements | FR-RET-002 to FR-RET-011, FR-RET-021 |
| Workflows | WF-09 |
| Release | P0 |

### JRN-SEL-15 — Record refunds

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Refund obligation |
| Preconditions | Received amount exists |
| Main path | 1. Acknowledge<br>2. initiate transfer outside TeleCart<br>3. record completion with reference |
| Alternative paths | Failure recorded and retried |
| Error paths | Over limit or duplicate refused; dispute after completion |
| Decision points | Within limit? |
| Screens | SCR-SEL-035 |
| Success condition | Refund Completed; dispute handled separately |
| Requirements | FR-RET-012 to FR-RET-014, FR-RET-019, FR-RET-020, FR-RET-022 |
| Workflows | WF-09 |
| Release | P0 |

### JRN-SEL-16 — Manage test orders

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Wants to check the flow |
| Preconditions | Owns the store |
| Main path | 1. Create test order<br>2. walk through steps with Test banner<br>3. review |
| Alternative paths | Administrator audit |
| Error paths | Other store → refused |
| Decision points | — |
| Screens | SCR-SEL-036 |
| Success condition | Flow checked with no effect on real data |
| Requirements | FR-GOV-005, FR-ORDER-019 |
| Workflows | WF-06 |
| Release | P0 |

### JRN-SEL-17 — View analytics

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Wants to review performance |
| Preconditions | Owns a store with orders |
| Main path | 1. Select store and period<br>2. view sales, profit estimate and products |
| Alternative paths | Switch store |
| Error paths | No data → empty state |
| Decision points | — |
| Screens | SCR-SEL-038 |
| Success condition | Figures understood |
| Requirements | FR-ANLY-001 to FR-ANLY-007 |
| Workflows | WF-14 |
| Release | P1 |

### JRN-SEL-18 — Export data

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Needs a file |
| Preconditions | Owns the store |
| Main path | 1. Choose data set and period<br>2. generate<br>3. download |
| Alternative paths | Customer export after privacy review |
| Error paths | Other store → refused |
| Decision points | — |
| Screens | SCR-SEL-039 |
| Success condition | File downloaded; audit event |
| Requirements | FR-DATA-007 to FR-DATA-013, FR-DATA-016, FR-DATA-017 |
| Workflows | WF-15 |
| Release | P1 |

### JRN-SEL-19 — Manage security settings and sessions

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Wants to secure account |
| Preconditions | Signed in |
| Main path | 1. Change password or recovery email with re-authentication<br>2. review sessions<br>3. sign out all |
| Alternative paths | — |
| Error paths | Wrong current password |
| Decision points | — |
| Screens | SCR-SEL-041, SCR-SEL-042, SCR-SEL-044 |
| Success condition | Account secured |
| Requirements | FR-AUTH-015 to FR-AUTH-017, FR-AUTH-019 |
| Workflows | WF-13 |
| Release | P0 |

### JRN-SEL-20 — Link the Telegram bot

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Wants notifications |
| Preconditions | Signed in |
| Main path | 1. Generate code<br>2. send to bot<br>3. linked<br>4. test notification |
| Alternative paths | Unlink and relink |
| Error paths | Code expired |
| Decision points | — |
| Screens | SCR-SEL-043 |
| Success condition | Notifications arrive in Telegram |
| Requirements | FR-NOTIF-002, FR-NOTIF-003 |
| Workflows | WF-10 |
| Release | P0 |

### JRN-SEL-21 — Pause or close a store

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Wants to stop selling |
| Preconditions | Store Published or Paused |
| Main path | 1. Pause or resume<br>2. or start closure<br>3. resolve listed obligations<br>4. confirm final closure |
| Alternative paths | Cancel closure subject to eligibility; close Draft store directly |
| Error paths | Obligations open → final closure refused |
| Decision points | Obligations resolved? |
| Screens | SCR-SEL-014, SCR-SEL-044 |
| Success condition | Store Paused or Closed |
| Requirements | FR-STORE-012 to FR-STORE-014, FR-STORE-021, FR-STORE-022 |
| Workflows | WF-02 |
| Release | P0 |

### JRN-SEL-22 — Live with suspension or restriction

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Administrator action |
| Preconditions | Store Suspended or seller Restricted |
| Main path | 1. See banner and reason category<br>2. resolve existing orders and refunds<br>3. contact support |
| Alternative paths | Restored to Paused or Published by administrator |
| Error paths | New orders, publication and payment changes refused |
| Decision points | — |
| Screens | SCR-SEL-047, SCR-SEL-046, SCR-SEL-028 |
| Success condition | Obligations resolved; status understood |
| Requirements | FR-AUTH-010, FR-STORE-013 |
| Workflows | WF-11 |
| Release | P0 |

### JRN-SEL-23 — Manage multiple stores

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Owns more than one store |
| Preconditions | Two or more stores |
| Main path | 1. Switch active store<br>2. work in that store's context only |
| Alternative paths | — |
| Error paths | Store limit reached → exception request |
| Decision points | — |
| Screens | SCR-SEL-010, SCR-SEL-009 |
| Success condition | Correct store in context |
| Requirements | FR-STORE-002, FR-ANLY-007 |
| Workflows | WF-02 |
| Release | P0 |

### JRN-SEL-24 — Transfer store ownership

| Field | Value |
|---|---|
| Actor | Store owner |
| Trigger | Sells the business |
| Preconditions | Both parties verified; no obligations |
| Main path | 1. Request transfer<br>2. re-authenticate<br>3. administrator approves<br>4. access moves |
| Alternative paths | — |
| Error paths | Obligations open → refused |
| Decision points | — |
| Screens | SCR-SEL-045, SCR-SEL-044 |
| Success condition | Recipient owns store |
| Requirements | FR-STORE-015, FR-STORE-016 |
| Workflows | WF-02 |
| Release | P1 |

## 4. Administrator journeys

### JRN-ADM-01 — Sign in with MFA

| Field | Value |
|---|---|
| Actor | Administrator |
| Trigger | Starts work |
| Preconditions | Provisioned account |
| Main path | 1. Credentials<br>2. MFA code<br>3. overview |
| Alternative paths | First sign-in: MFA enrolment |
| Error paths | Wrong code; throttled |
| Decision points | — |
| Screens | SCR-ADM-001, SCR-ADM-002 |
| Success condition | Signed in |
| Requirements | FR-ADMIN-013 |
| Workflows | WF-13 |
| Release | P0 |

### JRN-ADM-02 — Review seller verification

| Field | Value |
|---|---|
| Actor | Administrator |
| Trigger | Queue item |
| Preconditions | Signed in |
| Main path | 1. Open submission<br>2. check<br>3. approve or reject with reason (MFA re-authentication) |
| Alternative paths | — |
| Error paths | — |
| Decision points | Approve? |
| Screens | SCR-ADM-004, SCR-ADM-005 |
| Success condition | Decision recorded and seller notified |
| Requirements | FR-ONB-004, FR-ADMIN-001 |
| Workflows | WF-01, WF-11 |
| Release | P0 |

### JRN-ADM-03 — Investigate and suspend or restore a store

| Field | Value |
|---|---|
| Actor | Administrator |
| Trigger | Complaint or alert |
| Preconditions | Signed in |
| Main path | 1. Open store<br>2. review audit<br>3. suspend with reason<br>4. later reinstate or restore to Paused |
| Alternative paths | — |
| Error paths | — |
| Decision points | Action? |
| Screens | SCR-ADM-007, SCR-ADM-008, SCR-ADM-015 |
| Success condition | Store state changed with reason |
| Requirements | FR-ADMIN-003, FR-ADMIN-005 |
| Workflows | WF-11 |
| Release | P0 |

### JRN-ADM-04 — Investigate suspicious payment change

| Field | Value |
|---|---|
| Actor | Administrator |
| Trigger | Flagged change |
| Preconditions | Signed in |
| Main path | 1. Review masked details<br>2. verify, keep disabled or revert with reason |
| Alternative paths | — |
| Error paths | — |
| Decision points | Legitimate? |
| Screens | SCR-ADM-009 |
| Success condition | Change resolved |
| Requirements | FR-PAY-031 |
| Workflows | WF-07, WF-11 |
| Release | P0 |

### JRN-ADM-05 — Restrict or lock down a seller

| Field | Value |
|---|---|
| Actor | Administrator |
| Trigger | Policy or security event |
| Preconditions | Signed in; recent MFA |
| Main path | 1. Open seller<br>2. restrict or lock down with reason<br>3. later reinstate after procedure |
| Alternative paths | — |
| Error paths | — |
| Decision points | Ordinary or security? |
| Screens | SCR-ADM-006 |
| Success condition | Restriction recorded |
| Requirements | FR-AUTH-010, FR-ADMIN-019 |
| Workflows | WF-11 |
| Release | P0 |

### JRN-ADM-06 — Handle complaints and disputes

| Field | Value |
|---|---|
| Actor | Administrator |
| Trigger | Case opened |
| Preconditions | Signed in |
| Main path | 1. Acknowledge within target<br>2. investigate with case-based data access<br>3. record resolution<br>4. close dispute separately from refund |
| Alternative paths | Escalate; legal hold |
| Error paths | — |
| Decision points | Resolution? |
| Screens | SCR-ADM-011, SCR-ADM-012, SCR-ADM-013 |
| Success condition | Case resolved |
| Requirements | FR-ADMIN-007, FR-ADMIN-016, FR-RET-022 |
| Workflows | WF-09, WF-11 |
| Release | P0 |

### JRN-ADM-07 — Moderate a product

| Field | Value |
|---|---|
| Actor | Administrator |
| Trigger | Report |
| Preconditions | Signed in |
| Main path | 1. Review listing<br>2. hide with reason<br>3. restrict seller if needed |
| Alternative paths | Dismiss |
| Error paths | — |
| Decision points | Prohibited? |
| Screens | SCR-ADM-010 |
| Success condition | Listing handled |
| Requirements | FR-ADMIN-018 |
| Workflows | WF-11 |
| Release | P0 |

### JRN-ADM-08 — Inspect audit history

| Field | Value |
|---|---|
| Actor | Administrator |
| Trigger | Investigation |
| Preconditions | Signed in |
| Main path | 1. Search audit log<br>2. open related records |
| Alternative paths | — |
| Error paths | — |
| Decision points | — |
| Screens | SCR-ADM-015 |
| Success condition | Events found |
| Requirements | FR-ADMIN-010 |
| Workflows | WF-11 |
| Release | P0 |

### JRN-ADM-09 — Manage platform settings and limits

| Field | Value |
|---|---|
| Actor | Administrator |
| Trigger | Policy change |
| Preconditions | Signed in; recent MFA |
| Main path | 1. Change limits and deadline bounds<br>2. grant exceptions with reason |
| Alternative paths | — |
| Error paths | Invalid range |
| Decision points | — |
| Screens | SCR-ADM-016 |
| Success condition | Settings saved and audited |
| Requirements | FR-ADMIN-008, FR-ADMIN-009, FR-ADMIN-017 |
| Workflows | WF-11 |
| Release | P0 |

### JRN-ADM-10 — Review operational indicators and test orders

| Field | Value |
|---|---|
| Actor | Administrator |
| Trigger | Daily check |
| Preconditions | Signed in |
| Main path | 1. Operational health<br>2. test order audit |
| Alternative paths | — |
| Error paths | Alert → incident process |
| Decision points | — |
| Screens | SCR-ADM-017, SCR-ADM-014 |
| Success condition | Issues noticed |
| Requirements | FR-ADMIN-012, FR-GOV-005 |
| Workflows | WF-11, WF-12 |
| Release | P0 |

### JRN-ADM-11 — Record release readiness evidence

| Field | Value |
|---|---|
| Actor | Administrator, product owner |
| Trigger | Gate review |
| Preconditions | Signed in |
| Main path | 1. Record evidence per criterion<br>2. product owner records approval |
| Alternative paths | — |
| Error paths | Missing evidence → gate not passed |
| Decision points | All criteria evidenced? |
| Screens | SCR-ADM-018 |
| Success condition | Gate decision recorded |
| Requirements | FR-GOV-007, FR-GOV-009 |
| Workflows | WF-11 |
| Release | P0 |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial draft. |
| 1.1.0 | 2026-12-17 | TASK-005 | Checkpoint G reconciliation of journey paths. |
