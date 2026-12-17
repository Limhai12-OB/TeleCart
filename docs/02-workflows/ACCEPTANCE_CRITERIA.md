# TeleCart — Product Acceptance Criteria

| Attribute | Value |
|---|---|
| Document ID | WF-PAC |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Define product-level acceptance criteria. These are distinct from TASK-003 documentation criteria (AC-T003-*). |
| Scope | 145 criteria. Verification status of every criterion: **Not Executed**. |
| Related documents | [Use Case Catalog](USE_CASE_CATALOG.md), [End-to-End Scenarios](END_TO_END_SCENARIOS.md), [Release Readiness](../01-requirements/RELEASE_READINESS_CRITERIA.md) |
| Source references | Requirements listed per criterion |

---

## 1. Coverage by category

| Category | Criteria |
|---|---|
| Accessibility | 2 |
| Audit logging | 4 |
| Commercial safety | 19 |
| Concurrent requests | 1 |
| Cross-tenant access | 6 |
| Data privacy | 6 |
| Duplicate requests | 6 |
| Exception | 2 |
| Functional success | 47 |
| Localization | 3 |
| Performance | 7 |
| Provider failure | 2 |
| Recovery | 3 |
| Security | 10 |
| Timeout | 5 |
| Unauthorized access | 5 |
| Validation failure | 17 |

Test data is always synthetic (for example `example.test` email addresses and reserved test phone ranges). No real customer, seller or banking data is used.

## 2. Criteria

| ID | Category | Requirements | Business rules | Use cases | Preconditions (Given) | Action (When) | Expected outcome (Then) | Test data | Release | Verification method | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| PAC-AUTH-001 | Functional success | FR-AUTH-001, FR-AUTH-013, FR-AUTH-014 | BR-B002 | UC-AUTH-001 | No account with username 'shop_a' | A person registers 'shop_a' with a valid password and recovery email | One seller account exists, verification Not submitted, password stored only as a hash | Synthetic usernames and emails (example.test) | P0 | Automated test | Not Executed |
| PAC-AUTH-002 | Validation failure | FR-AUTH-003, FR-AUTH-004, FR-AUTH-011 | — | UC-AUTH-003 | A registered seller | The seller attempts dashboard login with Telegram, an email code or a magic link | No such login path exists; only username and password are accepted | Synthetic seller | P0 | Automated test; security review | Not Executed |
| PAC-AUTH-003 | Validation failure | FR-AUTH-013 | — | UC-AUTH-001 | Username 'ShopA' exists | 'shopa' is registered | Registration refused with a generic message | Synthetic usernames | P0 | Automated test | Not Executed |
| PAC-AUTH-004 | Functional success | FR-AUTH-007 | — | UC-AUTH-006 | A session idle for 31 minutes | Any dashboard request is made | Request refused; sign-in required; remembered login does not bypass the idle lock | Synthetic session | P0 | Automated test | Not Executed |
| PAC-AUTH-005 | Security | FR-AUTH-008, FR-AUTH-015, FR-AUTH-016 | — | UC-AUTH-005, UC-AUTH-006 | Two active sessions | Password changed in one, or logout from all devices chosen | Other sessions refused on next request; logout-all revokes all | Synthetic sessions | P0 | Automated test | Not Executed |
| PAC-AUTH-006 | Security | FR-AUTH-017 | BR-B010 | UC-STORE-008 | Session older than the recent re-authentication window | Payment configuration change submitted | Refused until password re-entered | Synthetic session | P0 | Automated test | Not Executed |
| PAC-AUTH-007 | Functional success | FR-AUTH-002, FR-AUTH-009, FR-AUTH-019 | — | UC-AUTH-002, UC-AUTH-004 | Verified recovery email | Password reset requested and completed | Single-use link sent; all sessions revoked; security email sent; unknown usernames get identical response | Synthetic email (example.test) | P0 | Automated test | Not Executed |
| PAC-AUTH-008 | Security | FR-AUTH-018, NFR-SEC-010 | — | UC-AUTH-003 | 5 failed logins in 15 minutes | A sixth attempt | Throttled; security event logged; response identical for unknown usernames | Synthetic accounts | P0 | Automated test | Not Executed |
| PAC-AUTH-009 | Security | FR-AUTH-006, NFR-SEC-004 | — | UC-AUTH-007 | Tampered Mini App init data | It is submitted | Rejected; security event logged | Synthetic signed payloads (test bot) | P0 | Automated test | Not Executed |
| PAC-AUTH-010 | Timeout | FR-AUTH-006, NFR-SEC-004 | — | UC-AUTH-007 | Login handshake older than 5 minutes, or Mini App session older than 24 hours | It is used | Rejected; re-validation required (settings pending OI-029 validation) | Synthetic payloads | P0 | Automated test | Not Executed |
| PAC-AUTH-011 | Duplicate requests | FR-AUTH-006 | — | UC-AUTH-007 | A previously accepted identity payload | It is replayed | Rejected by replay protection | Synthetic payloads | P0 | Automated test | Not Executed |
| PAC-ONB-001 | Functional success | FR-ONB-001, FR-ONB-002, FR-ONB-003 | BR-B001 | UC-ONB-001, UC-ONB-002, UC-ONB-003 | Seller with verified Telegram identity and phone | Verification submitted | Status Pending review; review queue entry; audit | Synthetic phone numbers (reserved test ranges) | P0 | Automated test | Not Executed |
| PAC-ONB-002 | Functional success | FR-ONB-004, FR-ONB-005 | BR-B011 | UC-ONB-004, UC-ONB-005 | Pending submission | Administrator rejects with a reason, seller resubmits, administrator approves | Rejected with reason → Pending review → Approved; seller notified each time | Synthetic seller | P0 | Automated test | Not Executed |
| PAC-ONB-003 | Unauthorized access | FR-ONB-007 | BR-B001 | UC-STORE-003 | Seller not Approved | Publish attempted | Refused with explanation | Synthetic seller | P0 | Automated test | Not Executed |
| PAC-ONB-004 | Commercial safety | FR-ONB-008, FR-ONB-010 | BR-B014 | UC-ONB-004 | Approved seller badge | Displayed | States that verification does not establish legal business identity | — | P0 | Review | Not Executed |
| PAC-STORE-001 | Functional success | FR-STORE-001, FR-STORE-002 | BR-B004 | UC-STORE-001 | Seller with 3 stores and default limit 3 | Fourth store created | Refused unless an audited exception exists | Synthetic seller | P0 | Automated test | Not Executed |
| PAC-STORE-002 | Validation failure | FR-STORE-009, FR-STORE-010 | BR-B003 | UC-STORE-003 | Draft store missing an enabled payment method | Publish attempted | Refused; missing items listed; logo, banner and colors not required | Synthetic store | P0 | Automated test | Not Executed |
| PAC-STORE-003 | Functional success | FR-STORE-012, FR-SHOP-013 | BR-B013 | UC-STORE-004 | Published store with an open order | Owner pauses | Storefront readable with notice; new orders refused; open order continues | Synthetic store | P0 | Automated test | Not Executed |
| PAC-STORE-004 | Commercial safety | FR-STORE-019, FR-CHK-013 | BR-B008 | UC-SHOP-004 | Store in Paused, Suspended, Closing or Closed | Customer submits an order | Refused | Synthetic stores in each state | P0 | Automated test | Not Executed |
| PAC-STORE-005 | Commercial safety | FR-STORE-014 | BR-B009 | UC-STORE-005 | Closing store with an open refund obligation | Final closure requested | Refused; obligations listed | Synthetic store | P0 | Automated test | Not Executed |
| PAC-STORE-006 | Unauthorized access | FR-STORE-013, FR-ADMIN-005 | BR-B008 | UC-ADMIN-003 | Suspended store | Owner attempts resume | Refused; only administrators reinstate | Synthetic store | P0 | Automated test | Not Executed |
| PAC-STORE-007 | Functional success | FR-STORE-020, FR-STORE-004 | BR-B003 | UC-STORE-006 | Slug changed | Old link opened on day 30 and day 100; another store requests the old slug | Day 30 redirect; day 100 notice; reassignment refused | Synthetic slugs | P0 | Automated test | Not Executed |
| PAC-STORE-008 | Functional success | FR-STORE-015, FR-STORE-016, FR-ADMIN-014 | BR-B012 | UC-STORE-007 | Two verified sellers, no open obligations | Transfer approved by an administrator | Atomic owner change; previous access, payment configuration and bot linkage removed; new orders blocked until new payment configuration verified | Synthetic sellers | P1 | Automated test | Not Executed |
| PAC-CAT-001 | Functional success | FR-CAT-002, FR-CAT-003, FR-CAT-008 | BR-C001, BR-C002 | UC-CAT-002, UC-CAT-003 | Store with no products | Simple and variable products created | Simple has exactly one SKU; variable has one SKU per enabled combination; SKU codes unique in store | Synthetic catalog | P0 | Automated test | Not Executed |
| PAC-CAT-002 | Validation failure | FR-CAT-006, FR-CAT-007, FR-ADMIN-008 | BR-E004, BR-E005 | UC-CAT-003 | Product at 100 variants | Another variant added | Refused with the limit shown | Synthetic catalog | P0 | Automated test | Not Executed |
| PAC-CAT-003 | Functional success | FR-CAT-004, FR-CAT-005 | — | UC-CAT-003 | Owner applies the Fashion template | Owner adds a custom attribute | Template values available; custom attribute allowed; categories unrestricted | Synthetic catalog | P0 | Automated test | Not Executed |
| PAC-CAT-004 | Validation failure | FR-CAT-010, FR-CAT-012, NFR-SEC-007 | — | UC-CAT-004 | Owner uploads an 11 MB image, a GIF and a valid 4000 px JPEG | Uploads processed | First two refused; JPEG stored resized to 1600 px longest side with thumbnail and EXIF removed | Synthetic images | P0 | Automated test | Not Executed |
| PAC-CAT-005 | Functional success | FR-CAT-014, FR-CAT-019 | — | UC-CAT-005 | Active product | Hidden then unhidden | Invisible and unpurchasable while Hidden; Active again afterwards; never shown as an 'out of stock' lifecycle state | Synthetic catalog | P0 | Automated test | Not Executed |
| PAC-CAT-006 | Commercial safety | FR-CAT-015, FR-SHOP-015 | BR-C009, BR-C018 | UC-CAT-005 | Product with two open orders | Archived | New purchases refused; orders, snapshots and reservations preserved | Synthetic orders | P0 | Automated test | Not Executed |
| PAC-INV-001 | Concurrent requests | FR-INV-003, FR-INV-004 | BR-C003, BR-C004 | UC-SHOP-004 | SKU with available 10 | 50 concurrent checkouts of 1 unit | Exactly 10 orders; available 0; never negative | Synthetic load | P0 | Automated concurrency test | Not Executed |
| PAC-INV-002 | Duplicate requests | FR-INV-006 | BR-C006 | UC-RET-002 | Approved cancellation | Release triggered twice | Released once; one movement | Synthetic order | P0 | Automated test | Not Executed |
| PAC-INV-003 | Duplicate requests | FR-INV-008 | BR-C016 | UC-FUL-001 | Verified order | Dispatch submitted from dashboard and bot simultaneously | Consumed once; on-hand reduced once | Synthetic order | P0 | Automated test | Not Executed |
| PAC-INV-004 | Validation failure | FR-INV-010, FR-INV-002 | BR-C003 | UC-INV-002 | On-hand 2 | Correction −3 | Refused | Synthetic SKU | P0 | Automated test | Not Executed |
| PAC-INV-005 | Validation failure | FR-INV-011 | BR-C017 | UC-INV-002 | On-hand 5, reserved 3 | Adjustment to 2 | Refused; affected orders listed | Synthetic SKU | P0 | Automated test | Not Executed |
| PAC-INV-006 | Commercial safety | FR-ORDER-017, FR-INV-023 | BR-C005 | UC-INV-003, UC-ORD-004 | Confirmed, paid order; stock missing | Owner cancels for missing stock | Order Cancelled with reason; reservations Released once; correction recorded; refund obligation; customer notified | Synthetic order | P0 | Automated test | Not Executed |
| PAC-INV-007 | Commercial safety | FR-INV-021, FR-INV-024 | BR-C012 | UC-INV-006 | Returned goods received | Inspection: one sellable, one damaged | One restock movement; one non-sellable record; sellable on-hand increases by 1 only | Synthetic return | P0 | Automated test | Not Executed |
| PAC-INV-008 | Functional success | FR-INV-013 | BR-C005 | UC-INV-004 | SKU with available 5 | External sale of 2 recorded | On-hand and available reduced by 2; movement recorded | Synthetic SKU | P1 | Automated test | Not Executed |
| PAC-INV-009 | Functional success | FR-INV-014, FR-INV-015 | — | UC-INV-005 | Threshold 5 | Available 6 → 4 → 3 | One alert only | Synthetic SKU | P1 | Automated test | Not Executed |
| PAC-PRICE-001 | Functional success | FR-PRICE-001, FR-PRICE-002, FR-PRICE-003 | — | UC-CAT-006 | Store currency USD | Base and variant prices set | Variant price overrides base; amounts in USD with 2 decimals | Synthetic prices | P0 | Automated test | Not Executed |
| PAC-PRICE-002 | Commercial safety | FR-PRICE-004 | BR-E011 | UC-STORE-002 | Store with an order awaiting payment | Currency change requested | Refused; after obligations resolved, reconfirmation of prices, discounts, fees and payment configuration required; history unchanged | Synthetic store | P0 | Automated test | Not Executed |
| PAC-PRICE-003 | Provider failure | FR-PRICE-005, FR-PRICE-007 | BR-E011 | UC-SHOP-001 | Converted display enabled (conditional P1) | Rate source unavailable | Converted prices hidden; checkout in primary currency; KHR in whole riel | Synthetic rates | P1 | Automated test | Not Executed |
| PAC-PRICE-004 | Functional success | FR-PRICE-009, FR-PRICE-010, FR-ORDER-003 | BR-C008 | UC-CAT-006 | Order placed at full price | 20% discount activated | Existing order unchanged; new orders discounted; discounted price never below zero | Synthetic catalog | P1 | Automated test | Not Executed |
| PAC-SHOP-001 | Functional success | FR-SHOP-017, FR-SHOP-001 | — | UC-SHOP-001 | Published store; no validated identity | Customer browses | Catalog readable; no cart stored | Synthetic store | P0 | Automated test | Not Executed |
| PAC-SHOP-002 | Unauthorized access | FR-SHOP-017, FR-CHK-001 | — | UC-SHOP-003, UC-SHOP-004 | No validated identity | Add to cart or checkout | Identity validation required first | Synthetic store | P0 | Automated test | Not Executed |
| PAC-SHOP-003 | Functional success | FR-SHOP-005, FR-SHOP-006, FR-SHOP-018 | — | UC-SHOP-002 | Products in two categories, some out of stock | Search, category and availability filters used (P0); price and attribute filters (P1) | Results match filters | Synthetic catalog | P0 | Automated test | Not Executed |
| PAC-SHOP-004 | Validation failure | FR-CART-007, FR-CART-008, FR-CHK-009, FR-CHK-010 | BR-D002 | UC-SHOP-004 | Price changed after item was added | Checkout submitted | Customer shown the new price and must confirm; no order at the old price | Synthetic catalog | P0 | Automated test | Not Executed |
| PAC-SHOP-005 | Duplicate requests | FR-CHK-012 | BR-D004 | UC-SHOP-004 | Checkout submitted | Retried with the same idempotency key | Original order returned; one order exists | Synthetic order | P0 | Automated test | Not Executed |
| PAC-SHOP-006 | Functional success | FR-CHK-008, FR-CHK-014 | BR-D020 | UC-SHOP-004 | Delivery order | Checkout reviewed | All charges and required disclosures shown before submission (disclosure content pending OI-019) | Synthetic order | P0 | Review and test | Not Executed |
| PAC-SHOP-007 | Functional success | FR-ORDER-014 | — | UC-SHOP-006 | Completed order with one item now archived | Reorder | Only available items added to the cart; customer informed | Synthetic order | P1 | Automated test | Not Executed |
| PAC-ORD-001 | Functional success | FR-ORDER-005, FR-PAY-006, FR-PAY-029 | BR-D015 | UC-ORD-001 | Pending order with KHQR | Seller accepts | Order Confirmed; payment Awaiting payment; snapshot captured; customer notified | Synthetic order | P0 | Automated test | Not Executed |
| PAC-ORD-002 | Functional success | FR-ORDER-006 | — | UC-ORD-002 | Pending order | Seller rejects with reason | Order Rejected; reservations Released; customer notified | Synthetic order | P0 | Automated test | Not Executed |
| PAC-ORD-003 | Unauthorized access | FR-ORDER-005, FR-AUTH-010 | BR-B008 | UC-ORD-001 | Restricted seller with a pending order | Seller attempts to accept | Refused (interpretation VF-11); reject allowed | Synthetic seller | P0 | Automated test | Not Executed |
| PAC-ORD-004 | Timeout | FR-ORDER-008 | BR-D025 | UC-ORD-003 | Pending order | 24 hours pass | Order Expired; reservations Released atomically; both notified where permitted | Synthetic clock | P0 | Automated test | Not Executed |
| PAC-ORD-005 | Commercial safety | FR-ORDER-018 | — | UC-PAY-005 | Expired order | Any attempt to accept, verify or fulfill | Refused; order stays Expired | Synthetic order | P0 | Automated test | Not Executed |
| PAC-ORD-006 | Functional success | FR-ORDER-010, FR-ORDER-011 | BR-D023 | UC-ORD-001 | Any order | State changes occur | Order, payment, fulfillment, reservation, return and refund states change only through defined transitions; each transition recorded | Synthetic orders | P0 | Automated test | Not Executed |
| PAC-PAY-001 | Functional success | FR-PAY-002, FR-PAY-003, FR-PAY-008 | BR-D024 | UC-PAY-001 | Pending order | Customer views order | No payment instructions before confirmation | Synthetic order | P0 | Automated test | Not Executed |
| PAC-PAY-002 | Functional success | FR-PAY-009, FR-PAY-024 | — | UC-PAY-001 | Confirmed order | Evidence uploaded | Stored privately; accessible only to customer, owner and authorized administrators | Synthetic image | P0 | Automated test | Not Executed |
| PAC-PAY-003 | Functional success | FR-PAY-011 | BR-D009 | UC-PAY-002 | Pending verification | Seller confirms receipt | Verified; fulfillment unblocked; audit | Synthetic order | P0 | Automated test | Not Executed |
| PAC-PAY-004 | Validation failure | FR-PAY-012 | — | UC-PAY-002 | Pending verification | Seller records not received | Verification failed with reason; customer may resubmit before the deadline | Synthetic order | P0 | Automated test | Not Executed |
| PAC-PAY-005 | Commercial safety | FR-PAY-010 | BR-D008 | UC-PAY-002 | Evidence uploaded | No seller decision | Payment never becomes Verified automatically | Synthetic order | P0 | Automated test | Not Executed |
| PAC-PAY-006 | Duplicate requests | FR-PAY-013, FR-PAY-014 | BR-D019 | UC-PAY-002 | Reference used on another order | Submitted again | Flagged; not accepted as an independent payment | Synthetic references | P0 | Automated test | Not Executed |
| PAC-PAY-007 | Validation failure | FR-PAY-030 | BR-D009 | UC-PAY-003 | Evidence for wrong amount, currency or recipient | Seller records mismatch | Dispatch and collection refused until resolved | Synthetic orders | P0 | Automated test | Not Executed |
| PAC-PAY-008 | Timeout | FR-PAY-015, FR-INV-007 | BR-D010 | UC-PAY-004 | Awaiting payment | 30 minutes pass | Reconciliation required; reservations on hold; fulfillment blocked; both notified | Synthetic clock | P0 | Automated test | Not Executed |
| PAC-PAY-009 | Functional success | FR-PAY-016 | BR-D010 | UC-PAY-004 | Reconciliation required | Seller verifies within 24 h | Verified; reservations Active | Synthetic order | P0 | Automated test | Not Executed |
| PAC-PAY-010 | Timeout | FR-PAY-027 | BR-D010 | UC-PAY-004 | Reconciliation required with no evidence | 24 hours pass | Order Expired; reservations Released | Synthetic clock | P0 | Automated test | Not Executed |
| PAC-PAY-011 | Commercial safety | FR-PAY-027, FR-PAY-028, FR-ORDER-018 | — | UC-PAY-004, UC-PAY-005 | Reconciliation with unresolved evidence; or late payment for an Expired order | Window ends; or late payment recorded | Escalated with reservations held; late payment creates refund obligation; no reactivation | Synthetic orders | P0 | Automated test | Not Executed |
| PAC-PAY-012 | Audit logging | FR-PAY-016, FR-GOV-001 | — | UC-PAY-004 | Reconciliation decision | Recorded | Audit event with actor, outcome and time | Synthetic order | P0 | Automated test | Not Executed |
| PAC-PAY-013 | Functional success | FR-PAY-020 | — | UC-PAY-007 | Any order | Customer opens summary | Essential order and payment information shown; not labeled a tax invoice | Synthetic order | P0 | Review and test | Not Executed |
| PAC-PAY-014 | Commercial safety | FR-PAY-018, FR-ORDER-015 | BR-D012 | UC-PAY-006 | Cash order Delivered | No cash recorded | Order not Completed; after recording (actor, amount, currency, time, reference) it completes | Synthetic order | P0 | Automated test | Not Executed |
| PAC-PAY-015 | Validation failure | FR-PAY-017 | — | UC-PAY-003 | Order total 10.00 USD | Seller tries to verify a partial payment | Refused; full payment only | Synthetic order | P0 | Automated test | Not Executed |
| PAC-PAY-016 | Functional success | FR-PAY-021 | — | UC-PAY-007 | Verified payment | Receipt requested | Receipt records seller confirmation; not a tax invoice unless legally approved | Synthetic order | P1 | Review and test | Not Executed |
| PAC-PAY-017 | Commercial safety | FR-PAY-029, FR-PAY-005 | BR-B010 | UC-STORE-008 | Confirmed order | Bank details changed | Order shows original snapshot | Synthetic order | P0 | Automated test | Not Executed |
| PAC-PAY-018 | Audit logging | FR-PAY-005, FR-AUTH-019 | BR-B010 | UC-STORE-008 | Recent re-authentication | Payment configuration changed | Audit event, security notification, other sessions revoked, suspicious-change flag evaluated | Synthetic store | P0 | Automated test | Not Executed |
| PAC-PAY-019 | Commercial safety | FR-PAY-022, FR-PAY-023 | — | UC-PAY-001 | Any configuration | System review | No function receives, holds or transfers customer funds; no banking credentials collected | — | P0 | Design review | Not Executed |
| PAC-FUL-001 | Functional success | FR-FUL-001 to FR-FUL-005 | — | UC-STORE-009 | Store configuration | Zones, fees and one pickup location set | Fees and estimates shown at checkout; only one pickup location | Synthetic store | P0 | Automated test | Not Executed |
| PAC-FUL-002 | Commercial safety | FR-FUL-007, FR-FUL-009, FR-NOTIF-012 | BR-D007 | UC-FUL-001, UC-FUL-004 | Online order not Verified | Dispatch or collection from dashboard or bot | Refused | Synthetic order | P0 | Automated test | Not Executed |
| PAC-FUL-003 | Functional success | FR-FUL-006, FR-FUL-010, FR-FUL-016 | — | UC-FUL-001, UC-FUL-002 | Verified delivery order | Preparing → Dispatched → Out for delivery → Delivered | Each transition recorded; customer notified; order Completed | Synthetic order | P0 | Automated test | Not Executed |
| PAC-FUL-004 | Functional success | FR-FUL-008, FR-FUL-009 | — | UC-FUL-004 | Verified pickup order | Ready → Collected | Stock deducted once; order Completed | Synthetic order | P0 | Automated test | Not Executed |
| PAC-FUL-005 | Exception | FR-FUL-012, FR-FUL-017 | — | UC-FUL-003 | Dispatched order | Customer refuses; redelivery attempted | Delivery failed with reason; then Out for delivery again | Synthetic order | P0 | Automated test | Not Executed |
| PAC-FUL-006 | Commercial safety | FR-FUL-018, FR-INV-021 | BR-C012 | UC-FUL-003 | Delivery failed | Goods returned to seller | Order Cancelled; refund obligation if paid; no restock before inspection | Synthetic order | P0 | Automated test | Not Executed |
| PAC-RET-001 | Functional success | FR-RET-001 | — | UC-RET-001 | Pending order | Customer cancels | Cancelled; reservations released; seller notified | Synthetic order | P0 | Automated test | Not Executed |
| PAC-RET-002 | Functional success | FR-RET-002, FR-RET-003, FR-RET-004 | BR-D021 | UC-RET-002 | Confirmed order before handover | Request approved | Order Cancelled; reservations released | Synthetic order | P0 | Automated test | Not Executed |
| PAC-RET-003 | Validation failure | FR-RET-003 | — | UC-RET-002 | Cancellation request | Seller declines without reason | Refused; reason required | Synthetic order | P0 | Automated test | Not Executed |
| PAC-RET-004 | Commercial safety | FR-RET-006 | — | UC-RET-002 | Dispatched order | Customer requests cancellation | Refused; directed to failed-delivery, return or complaint process | Synthetic order | P0 | Automated test | Not Executed |
| PAC-RET-005 | Functional success | FR-RET-007 to FR-RET-010 | BR-D014 | UC-RET-003 | Delivered order | Return requested within policy and approved | Return Approved; instructions shown | Synthetic order | P0 | Automated test | Not Executed |
| PAC-RET-006 | Validation failure | FR-RET-007 | — | UC-RET-003 | Order quantity 2 | Return of 3 requested | Refused | Synthetic order | P0 | Automated test | Not Executed |
| PAC-RET-007 | Functional success | FR-RET-012, FR-RET-014 | BR-D013 | UC-RET-004 | Refund obligation | Seller records completion; customer acknowledges | Completed → Closed; payment Refunded or Partially refunded | Synthetic order | P0 | Automated test | Not Executed |
| PAC-RET-008 | Validation failure | FR-RET-013 | BR-D013 | UC-RET-004 | Received 10.00 USD; 6.00 refunded | Refund of 5.00 recorded | Refused | Synthetic order | P0 | Automated test | Not Executed |
| PAC-RET-009 | Timeout | FR-RET-019 | — | UC-RET-004 | Obligation created | 24 hours pass without acknowledgment | Shown as overdue to owner and administrators | Synthetic clock | P0 | Automated test | Not Executed |
| PAC-RET-010 | Exception | FR-RET-020, FR-RET-017 | — | UC-RET-004, UC-RET-005 | Refund recorded failed or disputed | Not resolved | Escalated to complaint handling | Synthetic order | P0 | Automated test | Not Executed |
| PAC-NOTIF-001 | Functional success | FR-NOTIF-002, FR-NOTIF-003 | — | UC-NOTIF-001 | Signed-in seller | Links with a single-use code, then unlinks and relinks | Linking audited; after unlink no messages; orders, storefront and dashboard unaffected | Test bot (non-production) | P0 | Automated test | Not Executed |
| PAC-NOTIF-002 | Validation failure | FR-NOTIF-002 | — | UC-NOTIF-001 | Expired or used linking code | Submitted | Refused | Test bot | P0 | Automated test | Not Executed |
| PAC-NOTIF-003 | Provider failure | FR-NOTIF-019, FR-NOTIF-023 | BR-D017 | UC-NOTIF-003 | Bot API unavailable | Order submitted | Order committed; notification retried; dashboard shows order | Simulated outage | P0 | Automated test | Not Executed |
| PAC-NOTIF-004 | Cross-tenant access | FR-NOTIF-013, NFR-SEC-009 | BR-D016 | UC-NOTIF-002 | Seller A's chat | Callback for store B's order | Refused; security event | Test bot | P0 | Automated test | Not Executed |
| PAC-NOTIF-005 | Duplicate requests | FR-NOTIF-014 | — | UC-NOTIF-002 | Accept callback | Delivered twice | One state change | Test bot | P0 | Automated test | Not Executed |
| PAC-NOTIF-006 | Performance | NFR-REL-004 | — | UC-NOTIF-003 | Pilot load | Events generated | ≥ 99% accepted by provider within 5 minutes (provider acceptance, not delivery) | Load test data | P0 | Measurement | Not Executed |
| PAC-NOTIF-007 | Data privacy | FR-NOTIF-015 | — | UC-NOTIF-003 | Customer has not permitted bot messages | Order status changes | No message sent; Mini App shows status | Test bot | P0 | Automated test | Not Executed |
| PAC-ADMIN-001 | Security | FR-ADMIN-013, NFR-SEC-015 | — | UC-ADMIN-001 | No administrators | First administrator provisioned through the controlled procedure; public registration attempted | Public registration impossible; MFA enrolment mandatory; accounts individual | Synthetic administrator | P0 | Automated test; review | Not Executed |
| PAC-ADMIN-002 | Security | FR-ADMIN-015 | — | UC-ADMIN-002 | Administrator session older than the recent window | Lockdown attempted | MFA re-authentication required | Synthetic administrator | P0 | Automated test | Not Executed |
| PAC-ADMIN-003 | Functional success | FR-AUTH-010 | BR-B008 | UC-ADMIN-002 | Active seller | Restricted with reason | New orders, publication and payment changes blocked; existing orders resolvable; audit | Synthetic seller | P0 | Automated test | Not Executed |
| PAC-ADMIN-004 | Security | FR-AUTH-010, FR-ADMIN-019 | — | UC-ADMIN-002 | Active seller | Security lockdown | All sessions revoked; sign-in refused; reinstatement only via recorded procedure | Synthetic seller | P0 | Automated test | Not Executed |
| PAC-ADMIN-005 | Commercial safety | FR-ADMIN-018, FR-ADMIN-006 | — | UC-ADMIN-004 | Reported listing | Administrator removes it | Hidden with reason; seller notified; audit | Synthetic listing | P0 | Automated test | Not Executed |
| PAC-ADMIN-006 | Functional success | FR-ADMIN-007, FR-RET-017 | — | UC-ADMIN-006 | Complaint received | Recorded with severity | Case tracked with provisional acknowledgment targets and escalation | Synthetic case | P0 | Process review and test | Not Executed |
| PAC-ADMIN-007 | Data privacy | FR-ADMIN-016, FR-ADMIN-011 | BR-E007 | UC-ADMIN-008 | Administrator without case reference | Customer details requested | Refused; with case reference allowed and audited | Synthetic case | P0 | Automated test | Not Executed |
| PAC-ADMIN-008 | Functional success | FR-ADMIN-017, FR-ADMIN-008 | — | UC-ADMIN-007 | Seller at store limit | Exception granted | Additional store allowed; exception audited | Synthetic seller | P0 | Automated test | Not Executed |
| PAC-ADMIN-009 | Functional success | FR-PAY-031 | BR-B010 | UC-ADMIN-005 | Flagged payment configuration change | Administrator holds it | No payment instructions on new confirmations until resolved; audit | Synthetic store | P0 | Automated test | Not Executed |
| PAC-SEC-001 | Cross-tenant access | FR-AUTH-012, NFR-SEC-003 | BR-B006 | UC-ORD-001 | Seller A and store B | Any store B resource requested by seller A | Refused; logged; no existence leak | Two synthetic tenants | P0 | Automated isolation test | Not Executed |
| PAC-SEC-002 | Cross-tenant access | FR-CUST-004, NFR-PRIV-002 | BR-E007 | UC-CUST-001 | Customer bought from stores A and B | Owner A views customers | Only store A's relationship shown | Two synthetic tenants | P0 | Automated isolation test | Not Executed |
| PAC-SEC-003 | Unauthorized access | FR-AUTH-012, FR-ORDER-013 | BR-D018 | UC-SHOP-005 | Customer X | Requests customer Y's order | Refused and logged | Synthetic customers | P0 | Automated test | Not Executed |
| PAC-SEC-004 | Cross-tenant access | NFR-SEC-016, FR-DATA-013 | — | UC-DATA-002 | Two tenants | Cache, file, export and job access attempted across tenants | All refused | Two synthetic tenants | P0 | Automated isolation test | Not Executed |
| PAC-SEC-005 | Data privacy | FR-CUST-003, NFR-PRIV-001 | BR-E007 | UC-CUST-001 | Customer directory | Viewed | Only minimized fields shown | Synthetic customers | P1 | Automated test | Not Executed |
| PAC-SEC-006 | Security | NFR-SEC-010 | — | UC-AUTH-003 | Provisional thresholds configured | Limits exceeded per operation | Throttled per configured limit (to be validated, OI-036) | Load test data | P0 | Automated test | Not Executed |
| PAC-SEC-007 | Data privacy | NFR-OBS-001, FR-AUTH-014 | — | UC-AUTH-003 | Logging enabled | Login, reset and evidence upload performed | No password, token or evidence content in logs | Synthetic data | P0 | Log review | Not Executed |
| PAC-LOC-001 | Localization | FR-LOC-001, FR-LOC-002, FR-LOC-005 | — | UC-LOC-001 | Telegram language Khmer, no saved preference | Customer opens store, then switches to English | Khmer first, English after switch, preference remembered | — | P0 | Automated test | Not Executed |
| PAC-LOC-002 | Localization | FR-LOC-006 | — | UC-LOC-001 | Event at 17:30 UTC | Displayed | Shown as 00:30 next day Asia/Phnom_Penh | — | P0 | Automated test | Not Executed |
| PAC-LOC-003 | Localization | FR-LOC-004, FR-CAT-013 | — | UC-SHOP-001 | Product with English text only | Viewed in Khmer | English seller content shown as fallback | — | P0 | Automated test | Not Executed |
| PAC-LOC-004 | Accessibility | NFR-USE-004, FR-LOC-008 | — | UC-SHOP-004 | Core flows | Accessibility audit before beta | WCAG 2.1 AA target items checked; no compliance claimed without verification | — | P1 verification | Accessibility audit | Not Executed |
| PAC-LOC-005 | Accessibility | NFR-USE-002, NFR-USE-006 | — | UC-SHOP-001 | 360 CSS px viewport and supported clients | Core flows executed | No horizontal scrolling; 44 × 44 CSS px target; passes on supported clients (OI-037) | Device matrix | P0 | Device testing | Not Executed |
| PAC-PERF-001 | Performance | NFR-PERF-001 | — | UC-SHOP-001 | Pilot catalog; simulated 4G | Storefront opened | p95 initial load ≤ 3 s (provisional) | Synthetic pilot dataset | P0 | Load test | Not Executed |
| PAC-PERF-002 | Performance | NFR-PERF-002, NFR-PERF-006 | — | UC-SHOP-002 | Pilot load profile | API and dashboard requests | p95 ≤ 500 ms API; ≤ 1 s dashboard (provisional) | Synthetic pilot dataset | P0 | Load test | Not Executed |
| PAC-PERF-003 | Performance | NFR-PERF-003 | — | UC-SHOP-002 | Store at 500 products | Search | p95 ≤ 800 ms (provisional) | Synthetic catalog | P0 | Load test | Not Executed |
| PAC-PERF-004 | Performance | NFR-PERF-004, NFR-PERF-007 | — | UC-SHOP-004 | Pilot load | Checkouts | Success ≥ 99% (KPI-007); no overselling | Synthetic load | P0 | Load test | Not Executed |
| PAC-PERF-005 | Performance | NFR-PERF-009 | — | UC-DATA-001 | 500-product file | Import validation | ≤ 60 s (provisional) | Synthetic file | P1 | Load test | Not Executed |
| PAC-PERF-006 | Performance | NFR-SCAL-001, NFR-SCAL-003, NFR-SCAL-004 | — | UC-SHOP-004 | Pilot and beta profiles | Capacity tests | Targets met at each profile; beta workload confirmed first (OI-043) | Synthetic datasets up to 1 million orders | P0 / P1 | Load test | Not Executed |
| PAC-OPS-001 | Recovery | NFR-AVAIL-001, NFR-AVAIL-002 | — | UC-ADMIN-010 | Monthly operation | Availability computed | ≥ 99.5% including planned downtime; maintenance announced ≥ 48 h | Monitoring data | P0 | Measurement | Not Executed |
| PAC-OPS-002 | Audit logging | NFR-OBS-001, NFR-OBS-007, FR-INV-022 | — | UC-ADMIN-010 | Monitoring configured | Simulated downtime, integrity mismatch, reconciliation backlog, notification backlog, backup failure | Each alert fires; logs structured with correlation IDs | Simulated faults | P0 | Alert test | Not Executed |
| PAC-OPS-003 | Recovery | NFR-BDR-001 to NFR-BDR-004, NFR-BDR-006 | — | UC-ADMIN-010 | Backups configured | Restore performed before pilot and monthly | RPO ≤ 1 h, RTO ≤ 4 h; reconciliation before resuming; integrity check passes | Synthetic production-like data | P0 | Restore test | Not Executed |
| PAC-OPS-004 | Security | NFR-MAINT-007, NFR-MAINT-008 | — | UC-ADMIN-010 | Staging environment | Production resources accessed | Fails; release requires approval and rollback procedure | — | P0 | Configuration review | Not Executed |
| PAC-GOV-001 | Audit logging | FR-GOV-001, FR-GOV-002, NFR-SEC-011 | BR-B007 | UC-ADMIN-010 | Sensitive operations performed | Audit queried | Immutable event per operation with actor and time | Synthetic data | P0 | Automated test | Not Executed |
| PAC-GOV-002 | Data privacy | FR-GOV-003, NFR-PRIV-004 | BR-E009 | UC-ADMIN-009 | Retention periods configured (provisional) | Period ends | Data deleted or anonymized except held records | Synthetic data | P0 | Automated test | Not Executed |
| PAC-GOV-003 | Data privacy | FR-GOV-004, FR-GOV-008 | BR-E009 | UC-ADMIN-009 | Customer with open refund requests deletion | Processed | Waits for obligation; retains legally required records; legal holds respected | Synthetic customer | P0 | Automated test | Not Executed |
| PAC-GOV-004 | Commercial safety | FR-GOV-007, FR-GOV-009 | — | UC-ADMIN-010 | Gate 2 criteria | Any criterion lacks evidence or approval | Real paid orders not enabled | — | P0 | Process review | Not Executed |
| PAC-GOV-005 | Functional success | FR-GOV-005, FR-GOV-006 | — | UC-ADMIN-010 | Test and real orders | KPIs computed | Test orders excluded; flag changes audited | Synthetic orders | P0 | Automated test | Not Executed |
| PAC-PLAN-001 | Commercial safety | FR-PLAN-002 to FR-PLAN-006 | BR-E001, BR-E002 | UC-ADMIN-007 | Pilot configuration | Any order | No commission, no billing, attribution shown, no order quota | — | P0 | Review and test | Not Executed |
| PAC-PLAN-002 | Functional success | FR-ADMIN-008, FR-ADMIN-017 | BR-E003 | UC-ADMIN-007 | Limit reduced below usage | Limit saved | Nothing deleted; open orders resolvable; only new creation blocked | Synthetic store | P0 | Automated test | Not Executed |
| PAC-ANLY-001 | Functional success | FR-ANLY-001 | BR-E010 | UC-ANLY-001 | Completed orders with discounts and fees | Report viewed | Gross sales after discounts before refunds; fees separate; AOV = gross / completed orders | Synthetic orders | P1 | Automated test | Not Executed |
| PAC-ANLY-002 | Functional success | FR-ANLY-001 | BR-E010 | UC-ANLY-001 | Refund recorded in a later period | Reports for both periods | Net sales reduced in the refund's period | Synthetic orders | P1 | Automated test | Not Executed |
| PAC-ANLY-003 | Functional success | FR-ANLY-005 | BR-E010 | UC-ANLY-001 | Some SKUs lack cost price | Profit viewed | Uncosted sales shown separately; not treated as zero; labeled estimate | Synthetic orders | P1 | Automated test | Not Executed |
| PAC-ANLY-004 | Cross-tenant access | FR-ANLY-007 | — | UC-ANLY-001 | Seller with USD and KHR stores | Switches stores | Per-store figures only; no combined totals | Synthetic stores | P1 | Automated test | Not Executed |
| PAC-DATA-001 | Validation failure | FR-DATA-003, FR-DATA-004 | BR-C013 | UC-DATA-001 | File with one invalid row | Uploaded | Preview with row-level errors; downloadable report | Synthetic file | P1 | Automated test | Not Executed |
| PAC-DATA-002 | Functional success | FR-DATA-005 | BR-C019 | UC-DATA-001 | Valid file previewed | Owner confirms | All rows applied atomically; movements recorded | Synthetic file | P1 | Automated test | Not Executed |
| PAC-DATA-003 | Recovery | FR-DATA-005 | BR-C019 | UC-DATA-001 | Valid file | Application fails midway | No change applied | Fault injection | P1 | Automated test | Not Executed |
| PAC-DATA-004 | Validation failure | FR-DATA-006 | BR-C002 | UC-DATA-001 | File with duplicate SKU codes; SKU existing in another store | Uploaded | Duplicates rejected; other store unaffected; existing same-store SKU updated after confirmation without reducing on-hand below reserved | Synthetic files | P1 | Automated test | Not Executed |
| PAC-DATA-005 | Security | FR-DATA-012, FR-DATA-011 | BR-E008 | UC-DATA-002 | Values starting with = + - @ | Exported | Neutralized; export audited | Synthetic catalog | P1 | Automated test | Not Executed |
| PAC-DATA-006 | Cross-tenant access | FR-DATA-007 to FR-DATA-010, FR-DATA-013, FR-DATA-016, FR-DATA-017 | BR-E008 | UC-DATA-002 | Two tenants | Exports requested | Only the requesting owner's store data; customer export only after privacy review (OI-042) | Two synthetic tenants | P1 | Automated test | Not Executed |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial product acceptance criteria. |
