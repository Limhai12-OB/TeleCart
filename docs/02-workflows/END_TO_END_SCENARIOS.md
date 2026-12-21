# TeleCart — End-to-End Scenarios

| Attribute | Value |
|---|---|
| Document ID | WF-E2E |
| Version | 1.4.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-21 |
| Purpose | Specify end-to-end verification scenarios with expected results. |
| Scope | 96 scenarios; one executed in development (E2E-094, 2026-12-21), the rest not executed. |
| Related documents | [Acceptance Criteria](ACCEPTANCE_CRITERIA.md), [Business Invariants](BUSINESS_INVARIANTS.md) |
| Source references | PROMPT-003 §16 |

---

## 1. Successful commercial flows

| ID | Scenario | Steps | Expected results | Requirements | Release | Status |
|---|---|---|---|---|---|---|
| E2E-001 | Seller registration through approved storefront publication | Register username/password/recovery email → verify email → verify Telegram via bot → verify phone → submit → administrator approves with MFA → create store → add product with SKU and stock → enable KHQR and pickup → add policies → publish. | One seller account (Approved, Active); store Published with immutable ID and slug; audit events for registration, review decision and publication; no Telegram or email login offered. | FR-AUTH-001, FR-AUTH-002, FR-ONB-001, FR-ONB-002, FR-ONB-004, FR-STORE-009, FR-STORE-010 | P0 | Not Executed |
| E2E-002 | Simple product purchase using manual KHQR | Customer opens link → identity validated → adds simple product → checkout with pickup and KHQR → seller accepts → customer pays seller's KHQR and uploads evidence → seller verifies receipt → ready for pickup → collected. | One order; reservation Active → Consumed once; payment Unpaid → Awaiting payment → Pending verification → Verified; collection refused before Verified; order Completed; TeleCart never handles funds. | FR-CHK-011, FR-PAY-002, FR-PAY-009, FR-PAY-011, FR-FUL-009, FR-ORDER-015 | P0 | Not Executed |
| E2E-003 | Variable product purchase using bank transfer | Customer selects size and color variant → delivery to a zone with fee → bank transfer → seller accepts → customer transfers and submits reference → seller verifies → dispatch → delivered. | Correct SKU reserved; fee shown before submission; snapshot shows bank instructions at confirmation; dispatch deducts on-hand once; order Completed. | FR-SHOP-008, FR-CHK-006, FR-CHK-008, FR-PAY-003, FR-FUL-007 | P0 | Not Executed |
| E2E-004 | Cash-on-delivery purchase | Checkout with cash on delivery → accept → preparing → dispatch (allowed for cash) → delivered → seller records cash with amount, currency and time. | Order stays Confirmed after Delivered until cash is recorded; then Completed; cash record has actor, amount, currency, timestamp and order reference. | FR-PAY-004, FR-PAY-018, FR-ORDER-015 | P0 | Not Executed |
| E2E-005 | Cash-on-pickup purchase | Checkout with cash on pickup → accept → ready for pickup → seller records collection and cash at handover. | Collection allowed with cash method; order Completed only when both collection and cash are recorded. | FR-PAY-004, FR-PAY-018, FR-FUL-009, FR-ORDER-015 | P0 | Not Executed |
| E2E-006 | Customer order history | Customer with orders in two stores opens order history in each store. | Customer sees only own orders, with customer-facing progress labels; no other customer's data. | FR-ORDER-013, FR-AUTH-012 | P0 | Not Executed |
| E2E-007 | Seller fulfillment and completion | Seller processes an accepted, verified order through preparing, dispatch, out for delivery, delivered using dashboard and bot buttons. | Each status recorded once with actor; customer notified; order Completed automatically. | FR-FUL-006, FR-FUL-016, FR-FUL-010, FR-NOTIF-012 | P0 | Not Executed |
| E2E-008 | Seller with multiple independent stores | Seller owns two stores with different currencies; orders arrive in both. | Notifications labeled by store; dashboards, inventory, customers and analytics separate; no combined currency totals. | FR-STORE-002, FR-NOTIF-004, FR-ANLY-007, FR-INV-020 | P0 | Not Executed |
| E2E-009 | Khmer and English customer workflows | Customer with Telegram language Khmer shops; switches to English mid-flow; product has English name only. | Interface follows saved preference → Telegram language → Khmer; manual switch persists; content falls back to available seller text; times shown in Asia/Phnom_Penh. | FR-LOC-001, FR-LOC-002, FR-LOC-004, FR-LOC-006 | P0 | Not Executed |

## 2. Inventory and concurrency

| ID | Scenario | Steps | Expected results | Requirements | Release | Status |
|---|---|---|---|---|---|---|
| E2E-010 | Two customers attempt to purchase the last available SKU | Two customers submit checkout simultaneously for a SKU with available 1. | Exactly one order created; the other receives an availability error; available ends at 0, never negative. | FR-INV-004, FR-CHK-010 | P0 | Not Executed |
| E2E-011 | Checkout retry after network timeout | Customer submits; response is lost; client retries with the same idempotency key. | The retry returns the original order; one order and one reservation exist. | FR-CHK-012 | P0 | Not Executed |
| E2E-012 | Seller attempts to adjust inventory below reserved quantity | On-hand 5, reserved 3; seller adjusts on-hand to 2. | Adjustment refused; affected open orders listed; after the seller resolves orders the correction is allowed. | FR-INV-011 | P0 | Not Executed |
| E2E-013 | Seller discovers missing physical stock | Confirmed, paid order; seller finds stock missing before dispatch. | Order Cancelled with reason; reservation Released once; correction movement recorded; refund obligation Required; customer notified; no partial fulfillment offered. | FR-ORDER-017, FR-INV-023, FR-RET-005 | P0 | Not Executed |
| E2E-014 | Product archived with outstanding reservations | Product with two open orders is archived. | New purchases refused; both orders proceed with snapshots and reservations intact. | FR-CAT-015 | P0 | Not Executed |
| E2E-015 | Order cancellation releases reservation exactly once | Approved cancellation is submitted twice (double click / retry). | Reservation Released once; reserved quantity reduced once; one movement. | FR-INV-006, FR-RET-004 | P0 | Not Executed |
| E2E-016 | Dispatch consumes reservation exactly once | Seller presses dispatch in dashboard and bot at the same time. | One Consumed transition; on-hand reduced once. | FR-INV-008, FR-NOTIF-014 | P0 | Not Executed |
| E2E-017 | Failed delivery returns goods for inspection | Dispatched order; customer refuses; seller records refusal, then returned to seller, then inspection sellable. | Fulfillment Delivery failed → Returned to seller; order Cancelled; refund obligation if paid; stock restored only after inspection. | FR-FUL-012, FR-FUL-017, FR-FUL-018, FR-INV-021 | P0 | Not Executed |
| E2E-018 | Damaged return does not restore sellable inventory | Approved return; inspection records damaged. | Sellable on-hand unchanged; non-sellable record with reason; refund obligation per policy. | FR-RET-011, FR-INV-024 | P0 | Not Executed |
| E2E-019 | Seller confirmation deadline expires | Order left Pending confirmation for 24 hours. | Order Expired; reservations Released atomically; both parties notified where permitted. | FR-ORDER-008 | P0 | Not Executed |

## 3. Payment integrity

| ID | Scenario | Steps | Expected results | Requirements | Release | Status |
|---|---|---|---|---|---|---|
| E2E-020 | Incorrect payment amount | Customer pays 9.00 USD on a 10.00 USD order. | Payment Mismatch reconciliation; order held; dispatch refused; customer pays a verified 1.00 USD balance (then Verified) or order cancelled with refund obligation for 9.00 USD; never auto-accepted (RD-F01). | FR-PAY-030 | P0 | Not Executed |
| E2E-021 | Incorrect currency | Customer pays in KHR on a USD order. | Mismatch reconciliation; no exchange-rate or tolerance rule; resolution as for amount mismatch (RD-F01). | FR-PAY-030 | P0 | Not Executed |
| E2E-022 | Incorrect payment recipient | Customer paid another account. | Seller records not received in store account; Verification failed; order not fulfilled; customer informed. | FR-PAY-030, FR-PAY-012 | P0 | Not Executed |
| E2E-023 | Fraudulent or misleading payment screenshot | Customer uploads an edited screenshot; seller finds no receipt. | Payment never becomes Verified from evidence; seller records Verification failed; fulfillment blocked. | FR-PAY-010, FR-PAY-011 | P0 | Not Executed |
| E2E-024 | Duplicate transaction reference | Customer submits a reference already used on another order. | Duplicate flagged; not accepted as a second payment unless the seller confirms a distinct receipt. | FR-PAY-013 | P0 | Not Executed |
| E2E-025 | Payment submitted immediately before expiration | Evidence submitted 1 minute before the 30-minute deadline; seller reviews after the deadline. | Payment enters Reconciliation required at the deadline; seller can still verify within 24 h; reservations held meanwhile. | FR-PAY-015, FR-PAY-016, FR-INV-007 | P0 | Not Executed |
| E2E-026 | Payment received after expiration | Order Expired; customer pays later; seller records late payment. | Order stays Expired; refund obligation created; customer may order again. | FR-PAY-028, FR-ORDER-018 | P0 | Not Executed |
| E2E-027 | Payment remains uncertain after reconciliation deadline | Evidence submitted but undecided when the 24-hour window ends. | Payment Reconciliation escalated; reservations still held; seller queue and administrator alert; evidence retained. | FR-PAY-027 | P0 | Not Executed |
| E2E-028 | Paid order cancelled before dispatch | Verified order; customer cancellation request approved. | Order Cancelled; reservations Released; refund obligation Required with provisional targets. | FR-RET-004, FR-RET-005, FR-RET-019 | P0 | Not Executed |
| E2E-029 | Refund initiation failure | Seller records a failed refund transfer. | Obligation stays open in Failed; visible to customer and administrator; retry allowed; overdue escalation possible. | FR-RET-020 | P0 | Not Executed |
| E2E-030 | Duplicate refund request | Seller records the same refund twice. | Second recording refused; refund total unchanged. | FR-RET-014 | P0 | Not Executed |
| E2E-031 | Payment account changed after order confirmation | Order confirmed; owner then changes bank details. | Existing order shows original snapshot; new confirmations use new details; audit and security notification. | FR-PAY-029, FR-PAY-005 | P0 | Not Executed |
| E2E-032 | Payment configuration change without recent re-authentication | Owner with an old session edits payment details. | Change refused until password re-entered. | FR-AUTH-017, FR-PAY-005 | P0 | Not Executed |
| E2E-033 | Refund exceeding received amount | Seller records a refund larger than the remaining received amount. | Refused (refund limit). | FR-RET-013 | P0 | Not Executed |
| E2E-034 | Return with partial refund | Two of three items returned and accepted. | Payment Partially refunded; refund equals accepted items' amounts; no partial-payment state used. | FR-RET-011, FR-RET-012 | P0 | Not Executed |

## 4. Security and tenant isolation

| ID | Scenario | Steps | Expected results | Requirements | Release | Status |
|---|---|---|---|---|---|---|
| E2E-035 | Seller attempts to access another store's order | Seller A requests an order of store B by identifier. | Refused; security event logged; no existence leak. | FR-AUTH-012 | P0 | Not Executed |
| E2E-036 | Seller attempts to export another store's customer data | Seller A requests customer export with store B's identifier. | Refused; audit and security event; export contains only authorized store data when allowed (customer export conditional). | FR-DATA-013, FR-DATA-010 | P1 | Not Executed |
| E2E-037 | Customer attempts to access another customer's order | Customer changes an order identifier in a request. | Refused and logged. | FR-AUTH-012 | P0 | Not Executed |
| E2E-038 | Invalid Telegram identity payload | Tampered Mini App data submitted. | Rejected; security event; browsing still allowed read-only. | FR-AUTH-006 | P0 | Not Executed |
| E2E-039 | Expired Telegram identity payload | Login handshake older than 5 minutes; Mini App session older than 24 hours. | Both rejected; re-validation required. | FR-AUTH-006, NFR-SEC-004 | P0 | Not Executed |
| E2E-040 | Replayed Telegram authentication payload | A captured valid payload is replayed. | Rejected by replay protection. | FR-AUTH-006 | P0 | Not Executed |
| E2E-041 | Unauthorized Telegram callback | Callback for store B's order from seller A's chat, or forged webhook. | Refused; no state change; security event. | FR-NOTIF-013, NFR-SEC-009 | P0 | Not Executed |
| E2E-042 | Repeated Telegram callback | Same Accept callback delivered twice. | One state change; second has no effect. | FR-NOTIF-014 | P0 | Not Executed |
| E2E-043 | Suspended seller attempts new commercial operations | Restricted seller tries to publish a store, accept a new order and change payment details. | All refused with explanation; audit. | FR-AUTH-010, FR-STORE-013 | P0 | Not Executed |
| E2E-044 | Restricted seller resolves an existing order | Restricted seller fulfills a paid order and records a refund. | Allowed; actions audited. | FR-AUTH-010 | P0 | Not Executed |
| E2E-045 | Compromised seller enters full security lockdown | Administrator locks down an account. | All sessions revoked; sign-in refused; stores stop new orders; pending payment changes held; resolution procedure required. | FR-AUTH-010, FR-ADMIN-019 | P0 | Not Executed |
| E2E-046 | Password reset token replay | A used reset link is opened again. | Refused; security event. | FR-AUTH-009, NFR-SEC-018 | P0 | Not Executed |
| E2E-047 | Credential stuffing protection | 200 login attempts with leaked credentials across 50 accounts from 5 shared mobile-network addresses. | Per-account and per-origin limits apply; uniform responses; alerts. | FR-AUTH-018, NFR-SEC-010 | P0 | Not Executed |
| E2E-048 | Administrator sensitive action without MFA or re-authentication | Administrator attempts lockdown with an old session. | Refused until MFA re-authentication. | FR-ADMIN-015, FR-ADMIN-013 | P0 | Not Executed |
| E2E-049 | Cross-tenant cache or file access | Request for store B's evidence file or cached data using store A's context. | Refused; cache keys and file paths are tenant-scoped. | NFR-SEC-016 | P0 | Not Executed |
| E2E-050 | Seller attempts Telegram or email login | Seller tries to sign in to the dashboard with Telegram or an email code. | No such login path exists; only username and password. | FR-AUTH-003, FR-AUTH-004 | P0 | Not Executed |
| E2E-051 | Administrator customer data access without case reference | Administrator opens customer details without a case. | Refused; access with case reference is audited. | FR-ADMIN-016 | P0 | Not Executed |

## 5. Operational resilience

| ID | Scenario | Steps | Expected results | Requirements | Release | Status |
|---|---|---|---|---|---|---|
| E2E-052 | Telegram API unavailable during successful checkout | Bot API down while a customer submits an order. | Order committed; notification Retry scheduled; dashboard shows the order. | FR-NOTIF-019, FR-NOTIF-018 | P0 | Not Executed |
| E2E-053 | Notification retries after provider recovery | Provider recovers after 10 minutes. | Pending notifications accepted once each; delivery log updated. | FR-NOTIF-016, NFR-REL-004 | P0 | Not Executed |
| E2E-054 | Database or application interruption during checkout | Process stops mid-checkout. | Either the full order with reservations exists or nothing does; retry with the same key is safe. | NFR-REL-001, FR-CHK-012 | P0 | Not Executed |
| E2E-055 | Background worker interruption | Worker stops while processing notifications and deadline expiry. | Work resumes without loss or duplication. | NFR-REL-006 | P0 | Not Executed |
| E2E-056 | Duplicate event processing | The same event is processed twice. | Business effect applied once. | NFR-REL-002 | P0 | Not Executed |
| E2E-057 | Backup restoration followed by transaction reconciliation | Restore to a point one hour back. | Payments, orders, inventory and notification events reconciled before processing resumes; integrity check passes; RPO/RTO measured. | NFR-BDR-002, NFR-BDR-006 | P0 | Not Executed |
| E2E-058 | Staging configuration cannot access production resources | Staging attempts to use production database, storage or bot. | Access fails because credentials and resources are separate. | NFR-MAINT-007 | P0 | Not Executed |

## 6. Store lifecycle and governance

| ID | Scenario | Steps | Expected results | Requirements | Release | Status |
|---|---|---|---|---|---|---|
| E2E-059 | Store paused with active orders | Owner pauses a store with two confirmed orders. | Storefront readable with notice; new orders refused; existing orders continue to completion. | FR-STORE-012 | P0 | Not Executed |
| E2E-060 | Store suspended with active orders | Administrator suspends a store. | New orders refused; unavailable notice; owner resolves existing orders with restricted access. | FR-STORE-013, FR-ADMIN-005 | P0 | Not Executed |
| E2E-061 | Store closure requested with outstanding refunds | Owner requests closure with an open refund obligation. | Store Closing; final closure refused until the obligation is Closed. | FR-STORE-014 | P0 | Not Executed |
| E2E-062 | Store slug changed while customers retain old links | Slug changed; customer opens old link on day 30 and day 100. | Day 30: redirected. Day 100: 'link no longer active'; old slug never assigned to another store. | FR-STORE-020 | P0 | Not Executed |
| E2E-063 | Store ownership transferred | Transfer request between two verified sellers with no open obligations; administrator approves. | Owner changed atomically; previous owner access, payment configuration and bot linkage removed; no new orders until new payment configuration verified; history preserved. | FR-STORE-015, FR-STORE-016 | P1 | Not Executed |
| E2E-064 | Platform limit reduced below current usage | Product limit lowered from 500 to 100 for a store with 300 products. | No product deleted; open orders unaffected; new product creation refused. | FR-ADMIN-008 | P0 | Not Executed |
| E2E-065 | Prohibited product reported and removed | Customer reports a listing; administrator investigates and removes it. | Listing hidden with moderation reason; seller notified; audit history; complaint case updated. | FR-ADMIN-018, FR-ADMIN-007 | P0 | Not Executed |
| E2E-066 | Customer deletion request with legally retained transaction records | Customer with past orders and one open refund requests deletion. | Deletion waits for the refund to close; afterwards personal data deleted or anonymized except legally retained and held records. | FR-GOV-004, FR-GOV-008 | P0 | Not Executed |

## 7. P1 seller operations

| ID | Scenario | Steps | Expected results | Requirements | Release | Status |
|---|---|---|---|---|---|---|
| E2E-067 | Bulk import contains one invalid row | Import of 200 rows with one invalid price. | Preview shows the error row and field; downloadable report; no row applied. | FR-DATA-003 to FR-DATA-005 | P1 | Not Executed |
| E2E-068 | Bulk import contains duplicate SKUs | File lists the same SKU code twice. | Import rejected; error report identifies both rows. | FR-DATA-006 | P1 | Not Executed |
| E2E-069 | Existing SKU updated by confirmed import | File updates price and stock of an existing SKU with reservations. | After confirmation, SKU updated atomically; stock change creates a movement; on-hand never below reserved. | FR-DATA-005, FR-DATA-006 | P1 | Not Executed |
| E2E-070 | Import attempts to modify another tenant's records | File contains a SKU code that exists only in another store. | Treated as a new SKU in the importing store; the other store is unaffected. | FR-DATA-013, FR-DATA-006 | P1 | Not Executed |
| E2E-071 | Low-stock threshold crossed | Available falls from 6 to 4 and then to 3 with threshold 5. | One alert at the first crossing; no repeat until available rises above 5 and falls again. | FR-INV-014, FR-INV-015 | P1 | Not Executed |
| E2E-072 | Store currency change attempted with unresolved payments | Owner changes USD to KHR while one order awaits payment. | Refused; after obligations are resolved, the change requires reconfirmation of prices, discounts, fees and payment configuration; history unchanged. | FR-PRICE-004 | P0 | Not Executed |
| E2E-073 | Discount applied and historical order price preserved | Order placed at full price; owner then activates a 20% discount. | Existing order keeps its original prices; new orders use discounted prices. | FR-PRICE-009, FR-PRICE-010 | P1 | Not Executed |
| E2E-074 | Refund reflected in the reporting period in which it was recorded | Order completed in March; refund recorded in April. | March gross and net sales include the order; April net sales reduced by the refund. | FR-ANLY-001 | P1 | Not Executed |
| E2E-075 | Missing cost price displayed correctly in analytics | Some sold SKUs lack cost price. | Estimated gross profit excludes them and shows the uncosted sales separately; never treats missing cost as zero. | FR-ANLY-005 | P1 | Not Executed |
| E2E-076 | Export includes spreadsheet formula injection attempt | A product name begins with '=' and is exported. | Value is neutralized so spreadsheets do not execute it. | FR-DATA-012 | P1 | Not Executed |

## 8. Additional

| ID | Scenario | Steps | Expected results | Requirements | Release | Status |
|---|---|---|---|---|---|---|
| E2E-077 | Pickup not collected | Ready-for-pickup order is not collected by its recorded collection deadline. | No automatic action; the order stays visible with the deadline shown; after the deadline the seller may cancel it (RD-G01, see E2E-085). | FR-FUL-008, FR-FUL-019 | P0 | Not Executed |
| E2E-078 | Escalated reconciliation resolved by verification | Payment in Reconciliation escalated; seller later confirms receipt. | Payment Verified; reservations return to Active; fulfillment unblocked; audit. | FR-PAY-027 | P0 | Not Executed |
| E2E-079 | Suspicious payment account change | Owner changes bank details from a new device; change flagged; customer checks out; administrator verifies the change. | Bank transfer disabled until verified; cash methods available if eligible; existing orders keep snapshots; no unverified instructions shown; audit; method re-enabled after verification. | FR-PAY-031, FR-PAY-005 | P0 | Not Executed |
| E2E-080 | Redelivery after customer refusal | Dispatched cash-on-delivery order refused; customer later agrees to redelivery; delivered. | Two attempts recorded with agreement; one stock deduction; cash recorded once; order Completed. | FR-FUL-017, FR-FUL-012 | P0 | Not Executed |
| E2E-081 | Seller test order | Owner creates a test order in own store and walks it through acceptance. | Labelled Test everywhere; excluded from sales and KPIs; no customer notification; real stock unchanged; attempt in another store refused; administrator can audit. | FR-GOV-005, FR-ORDER-019 | P0 | Not Executed |
| E2E-082 | Store lifecycle additions | Owner cancels a closure; administrator restores a suspended store to Paused; owner closes a Draft store. | Closure cancellation only if eligible (OI-047); Paused with notice; Draft store Closed; all audited. | FR-STORE-021, FR-STORE-022, FR-ADMIN-005 | P0 | Not Executed |
| E2E-083 | System withdrawal of a cancellation request | Customer request is pending when the order is cancelled for missing stock. | Request Withdrawn by system with reason; audit; customer notified; history preserved. | FR-RET-021 | P0 | Not Executed |
| E2E-084 | Dispute after a completed refund | Seller records a completed refund; customer disputes it. | Refund stays Completed; dispute handled and closed separately with a recorded resolution; no default dispute window used. | FR-RET-022 | P0 | Not Executed |

## 9. Checkpoint G scenarios (TASK-005)

| ID | Scenario | Steps | Expected results | Requirements | Release | Status |
|---|---|---|---|---|---|---|
| E2E-085 | Uncollected pickup cancellation | Store discloses a collection period → order ready → store shortens the period → deadline passes → seller cancels; seller repeats the request. | Order deadline unchanged by the setting change; order Cancelled once; stock released once; refund obligation if paid; customer notified; audit. | FR-FUL-019, FR-FUL-008 | P0 | Not Executed |
| E2E-086 | Dispatch versus pending cancellation | Customer submits a cancellation request while the seller dispatches from the bot and the dashboard. | Dispatch refused with a business conflict while the request is Submitted; after the seller declines, dispatch succeeds once. | FR-FUL-007, FR-RET-002 | P0 | Not Executed |
| E2E-087 | Delivery fee refund under a policy snapshot | Order placed under one policy version; policy changed; return approved; refund breakdown recorded. | Original version governs; breakdown within the snapshot and the received amount. | FR-RET-009, FR-RET-013 | P0 | Not Executed |
| E2E-088 | Restricted seller decisions | Administrator restricts a seller with two pending orders; seller rejects one and attempts to accept the other via bot and dashboard. | Reject succeeds with audit; accept refused in both channels; lockdown refuses both. | FR-ORDER-005, FR-AUTH-010 | P0 | Not Executed |
| E2E-089 | Idle lock during remembered login | Seller signs in with remember-me; idles 30 minutes; reopens the browser; unlocks with the password. | Locked; no request authorized until password re-entry; new session identifier issued; logout-all revokes remembered devices. | FR-AUTH-007, FR-AUTH-016 | P0 | Not Executed |
| E2E-090 | Mismatch across the payment deadline | Underpayment recorded; deadline passes; window ends; seller later records a verified balance. | Never Expired; held and escalated at window end; Verified after balance; fulfillment unblocked only then. | FR-PAY-030, FR-PAY-027 | P0 | Not Executed |
| E2E-091 | Secure store closure | Owner requests closure without recent re-authentication, then with it; obligations listed; final closure after resolution. | Refused, then Closing with confirmation and audit; Closed only with no obligations; data retained. | FR-STORE-014, FR-AUTH-017 | P0 | Not Executed |
| E2E-092 | Quota counting and concurrency | Seller at the store limit closes a store; creates a new one; two concurrent creations at limit − 1; product archival at the product limit. | Closed and archived items not counted; exactly one concurrent creation succeeds; no record deleted. | FR-STORE-002, FR-CAT-007 | P0 | Not Executed |

## 10. Product revision scenarios (Checkpoint L, 2026-12-19)

| ID | Scenario | Steps | Expected results | Requirements | Release | Status |
|---|---|---|---|---|---|---|
| E2E-093 | Telegram-first seller to first sale | Seller opens the bot → Seller Mini App → creates account → shares phone → guided setup → adds a product with Add to store → verifies recovery email → approval → legal gate → publishes → shares → customer orders. | Every step inside Telegram; no website needed; safeguards and gates unchanged. | FR-AUTH-020, FR-STORE-023, FR-CAT-020, FR-STORE-024 | R1.0 | Not Executed |
| E2E-094 | Existing website seller links Telegram | Website seller opens the Seller Mini App → links account → signs in automatically next time. | One-to-one link; alert sent; website login still works. | FR-AUTH-022, FR-AUTH-021 | R1.0 | Executed — development, not independently reviewed (2026-12-21, Telegram iOS and Desktop; Android not run; [IMP-017](../05-implementation-planning/TELEGRAM_SELLER_VERIFICATION_RECORD.md)) |
| E2E-095 | Seller who is also a customer | Same Telegram user shops in another store and manages own store. | Contexts separate; no seller operations from the customer app. | FR-AUTH-026 | R1.0 | Not Executed |
| E2E-096 | Hide, show again, archive | Seller hides a product with history, shows it again, archives another permanently. | History preserved; archive confirmed and permanent. | FR-CAT-021 | R1.0 | Not Executed |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial scenarios. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
| 1.2.0 | 2026-12-17 | TASK-005 | E2E-077 revised; §9 E2E-085 to E2E-092 for Checkpoint G (92 scenarios). |
| 1.3.0 | 2026-12-19 | TASK-011 | Section 10, E2E-093 to E2E-096 (Checkpoint L). |
| 1.4.0 | 2026-12-21 | TASK-014A.2 | E2E-094 executed in the isolated development environment (owner, iOS and Desktop; agent database checks); scope line corrected to 96 scenarios. |
