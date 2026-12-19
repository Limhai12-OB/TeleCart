# TeleCart — Business Policies and Business Rule Catalog

| Attribute | Value |
|---|---|
| Document ID | TC-DISC-007 |
| Version | 1.4.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-19 |
| Related documents | [Business Decisions](BUSINESS_DECISIONS.md), [Business Overview](BUSINESS_OVERVIEW.md), [Product Scope](PRODUCT_SCOPE.md), [Risks and Assumptions](RISKS_AND_ASSUMPTIONS.md) |

---

## 1. Purpose and how to read this document

Part A (§2–§19) states TeleCart's business policies in plain language. Part B (§20) is the structured **business rule catalog** with stable `BR-` identifiers for traceability into future functional requirements (FR) and acceptance criteria (AC).

### 1.1 Approval status values used in the rule catalog

| Status | Meaning |
|---|---|
| **Approved — decision** | Directly restates a confirmed decision from [Business Decisions](BUSINESS_DECISIONS.md). |
| **Approved — supplied rule** | Rule or principle supplied by the product owner in the TASK-001 brief together with the confirmed decisions. Detailed behavior is still elaborated in Phase 1. |
| **Proposed — derived** | Derived by the documentation author. It introduces behavior not explicitly approved and **must be reviewed** during Phase 1 before it becomes a requirement. |

Part A policies inherit the status of the rules they cite. Text marked *(proposed)* in Part A is not approved.

### 1.2 Terminology

| Term | Meaning |
|---|---|
| Seller | A person or business holding a TeleCart seller account. |
| Store owner | The role a seller holds for each store they own. The only seller-side role in the MVP. |
| Customer | A Telegram user who shops in a store through the Mini App. |
| Platform administrator | A TeleCart staff member operating the administration dashboard. |
| SKU | A sellable unit of a product (a variant, or the default variant of a simple product). |
| On-hand / Reserved / Available | Physical quantity held / quantity committed to open orders / On-hand − Reserved. |
| Published store | A verified store whose required setup is complete and that the owner has published. |

---

# Part A — Business policies

## 2. Seller registration policy

- Seller registration is open to individuals and businesses (A4, A6).
- Sellers sign in with username and password only (B1 as amended by B1-A1, RD-B01). Telegram identity is verified during onboarding but is not a login method; email is used for recovery and security notices.
- A new seller can set up stores and prepare catalogs immediately but cannot publish or accept orders until verified (BR-B001, BR-B002).

## 3. Verification policy

- Initial verification uses phone and Telegram account verification only (B3), reviewed manually by a platform administrator (B4).
- Verification **does not prove legal identity or business legitimacy** and must not be shown to customers as such (BR-B014).
- Verification information is never public (BR-B011).
- The detailed procedure, provider and rejection reasons are open (OI-004).

## 4. Ownership policy

- Every store has exactly one primary owner (BR-B004). A seller may own several stores up to the configured limit, default 3 (B5, E2.1).
- The MVP is **owner-only**: no employees, managers, staff accounts, custom roles or staff groups (B6, B7, B11). These are P2.
- Ownership transfer requires identity verification beyond ordinary onboarding and administrator approval (B12, BR-B012). The procedure is open (OI-005). Delivered in P1.

## 5. Store publishing policy

- A store may be published only after seller verification succeeds and the required store setup is complete (B9). The definition of required setup is open (OI-024).
- Every store has a unique identifier and storefront slug used in its Telegram storefront link (BR-B003).
- Stores display "Powered by TeleCart" attribution (E2.6).
- Customization covers logo, banner, description, colors and contact information (B8).

## 6. Product catalog policy

- Sellers define their own categories and subcategories (C1.1).
- Supported product types: simple and variable **physical** products (C1.2). Digital products, subscriptions, bundles, pre-orders, made-to-order products and services are P2.
- Products may carry custom attributes, started from predefined templates (C1.3); multiple images with optional variant-specific images (C1.4); Khmer and English content, translation optional (C1.5).
- Products with transaction history are archived, not deleted; unused drafts may be deleted (C3.6).
- No product reviews in the MVP (C3.5).

## 7. Inventory policy

- Inventory is tracked per SKU (C2.1). Every sellable product has at least one SKU (BR-C001). SKUs are generated automatically and may be customized (C2.2).
- **Available = On-hand − Reserved.** Available can never be negative (BR-C003).
- Stock is **reserved** when an order is successfully submitted (C2.3) and **deducted from on-hand** when the order is dispatched or collected (C2.4).
- Every movement has a type and reason and is recorded permanently (BR-C005, BR-C015).
- One logical inventory location per store (C2.9).
- Sellers control out-of-stock product visibility and exact quantity visibility (C2.5, C2.6).
- Low-stock thresholds are configurable per SKU with a store default (C2.7, P1).
- Sellers record external sales and adjustments manually (C2.8).
- Barcode, batch and expiry tracking are deferred (C3.8).

### 7.1 Inventory movement types

| Movement | Effect on on-hand | Effect on reserved | Typical trigger |
|---|---|---|---|
| Initial stock | + | — | Product setup or import |
| Restock | + | — | Seller receives goods |
| Order reservation | — | + | Successful order submission |
| Reservation release | — | − | Rejection, cancellation, expiry after reconciliation |
| Dispatch | − | − | Seller marks a delivery order dispatched |
| Customer collection | − | − | Seller marks a pickup order collected |
| External sale | − | — | Sale outside TeleCart recorded by seller |
| Damaged inventory | − | — | Seller write-off |
| Lost inventory | − | — | Seller write-off |
| Approved sellable return | + | — | Return inspected and approved as sellable |
| Manual correction | + or − | — | Stock count correction with a reason |

Rules: a movement that would make available quantity negative is refused, except through the exception process (OI-023). Return of goods after a failed delivery is not yet covered (OI-009).

## 8. Pricing policy

- Products have a base price with optional variant prices (C3.1).
- Each store has one primary currency, USD or KHR, chosen by the seller (C3.2). Orders are priced and settled in that currency.
- Converted display in the other currency is optional and informational only; it never changes the settlement currency (BR-E011). Exchange-rate source and rounding are open (OI-006).
- Optional private cost prices support estimated gross profit (C3.3). Cost prices are never shown to customers (BR-C010).
- Basic discounts and sale prices are supported in P1 (C3.4); their exact scope is open (OI-020).
- Price changes never modify existing orders (BR-C008).

## 9. Order policy

- Each store has its own cart; carts persist across sessions (D1.1, D1.2).
- Checkout requires the customer's Telegram identity and a contact phone number; delivery orders also require an address (D1.3).
- Checkout revalidates prices and availability, discloses fees and discounts, and reserves stock atomically (BR-D002, BR-D003, BR-D020).
- Sellers accept or reject each order manually (D1.4) within a configurable deadline, default 24 hours (D1.5). Behavior at the deadline is open (OI-002).
- Submitted orders cannot be edited; the customer cancels and places a new order (D1.6).
- Customers and sellers keep complete order history, subject to retention policies (D1.7). Customers may reorder available products (D1.8, P1).

## 10. Payment policy

- Supported methods: **KHQR, bank transfer, and cash on delivery or pickup** (D2.1). Sellers choose which methods they accept (D2.4).
- **Customer payments go directly to the seller.** TeleCart never holds, pools, escrows or controls customer funds in the MVP, and charges no transaction commission (A10, E1.3).
- Online payment happens **after** seller confirmation (D2.2) within a configurable deadline, default 30 minutes (D2.5).
- Payment verification is **manual**: the seller checks that funds actually arrived in their own account before approving (D2.3, D2.6). Automated KHQR verification is P2 and depends on unconfirmed provider access (RISK-021, RISK-022).
- A screenshot uploaded by the customer is **evidence for review, not proof of settlement** (BR-D009).
- Verification considers expected amount, currency, recipient, transaction reference where available, and duplicate use of a reference (BR-D008, BR-D019).
- Payment expiry does **not** assume that no payment occurred; it triggers reconciliation (BR-D010).
- Full payment only; no deposits or installments (D2.8).
- Customers receive digital order summaries; verified payment receipts follow in P1 (D2.7). Receipts are not presented as tax invoices unless legally reviewed (RISK-035).
- TeleCart never asks for bank passwords, PINs, banking OTPs or other unnecessary banking credentials.

## 11. Delivery and pickup policy

- Sellers enable delivery, pickup, or both (D3.1), define delivery zones and fees (D3.2), and set estimated delivery periods and pickup instructions (D3.7).
- Delivery addresses are text, with an optional map pin and instructions (D3.3).
- Each store has one pickup location (D3.5).
- Sellers manage delivery themselves and update status manually (D3.4); the seller confirms fulfillment (D3.6).
- For online payments, dispatch or collection requires a verified payment (BR-D007). For cash, payment is collected at delivery or pickup.
- Dispatch is not allowed while a cancellation request is pending (BR-D027, RD-G02).
- Sellers may configure and disclose a pickup collection period; after it expires the seller may cancel the uncollected order with notification, stock release and refund if paid. No automatic cancellation (BR-D026, RD-G01).

## 12. Cancellation policy

- Before seller confirmation, the customer can cancel immediately; reserved stock is released (D4.1, BR-D021).
- After confirmation and before dispatch or pickup, the customer submits a cancellation request that the seller reviews (D4.2, BR-D022).
- After dispatch or collection, cancellation is no longer possible; the return process applies *(proposed)*.
- If a verified payment exists when a cancellation is approved, a refund obligation is recorded (D4.5, OI-017).

## 13. Return and refund policy

- Customers may submit basic return requests; the seller reviews them (D4.3).
- Sellers define their return policy within platform minimums and applicable law (D4.4). Platform minimums are open (OI-021).
- Returned goods are inspected before they return to sellable stock (D4.6, BR-C012).
- Sellers process refunds directly; TeleCart records and tracks them (D4.5). A refund can never exceed the verified amount paid (BR-D013).
- Delivery fee refunds follow the store's disclosed policy in force when the order was placed, subject to applicable law (BR-D028, RD-G03).
- Customers can report complaints to platform support (D4.7).

## 14. Notification policy

- Sellers receive notifications for new orders, payment submissions, cancellations, returns and stock alerts through the TeleCart Bot (D5.1, B11).
- Customers receive confirmation, payment and fulfillment updates **only where Telegram messaging permission exists** (D5.2, OI-007). The Mini App always shows current status.
- Sellers can accept, reject and update fulfillment through authorized bot actions (D5.3).
- Notifications are retried automatically, logged, and backed by the dashboard (D5.5). A failed notification never undoes a valid transaction (BR-D017).
- Direct conversation happens on Telegram using configured contact details (D5.4). There is no internal messaging in the MVP.

## 15. Customer data policy

- One TeleCart customer identity spans stores, but each store sees only its own customer records (B15, E3.5).
- Stores see only the information needed to fulfill their orders.
- Customer contact information, addresses and payment evidence are protected and never shared across stores.
- Exports are available only to the authorized store owner and are audited (E3.3, BR-E008).
- Retention and deletion follow approved policies subject to law (E3.4, OI-008).
- No real customer data is ever stored in the code repository.

## 16. Platform limits

| Limit | Default | Configurable | Source |
|---|---|---|---|
| Stores per seller | 3 | Yes | E2.1 |
| Products per store | 500 | Yes | E2.2 |
| Variants per product | 100 | Yes | E2.3 |
| Images per product | 10, with compression | Yes | E2.4 |
| Orders | No commercial quota during pilot; technical abuse protection applies | Rate limits configurable | E2.5 |

Closed stores and archived products do not count toward the limits; limits are rechecked before any restoration or reactivation (BR-E013, RD-G07). Limits are platform-wide during the free launch. Plan-specific limits are not enforced; the illustrative prices in [Business Model](BUSINESS_MODEL.md) are unapproved hypotheses.

## 17. Restricted product policy framework

1. TeleCart maintains a list of **prohibited** products (never allowed) and **restricted** products (allowed only under conditions) (C3.7).
2. The list content requires legal review (OI-011, RISK-038). No list is approved yet.
3. Sellers accept the policy when registering *(proposed)*.
4. Platform administrators can hide or remove listings and suspend stores that breach the policy (B13).
5. Customers can report listings through complaint reporting (D4.7).
6. Enforcement actions are audited (B14).

## 18. Audit policy

The following are recorded with actor, time, store, action and previous/new values where relevant (B14):

- Seller verification decisions and store suspensions or reinstatements.
- Ownership transfer requests and approvals.
- Payment detail changes.
- Payment verification, rejection and refund records.
- Order state transitions.
- Inventory adjustments and their reasons.
- Business data exports.
- Platform configuration changes, including limits.
- Administrative access to store data.

Audit records cannot be edited by sellers. Retention is open (OI-008).

## 19. Suspension, pause and closure policy

| Action | Who | Effect |
|---|---|---|
| Pause | Store owner | Storefront stops accepting new orders. Existing orders continue *(proposed)*. |
| Suspend | Platform administrator | Storefront stops accepting new orders; the reason is recorded and audited. Handling of open orders is open (OI-016). |
| Close | Store owner or administrator *(proposed)* | Store no longer operates. Historical transactions are kept according to retention policy, not erased automatically. |

---

# Part B — Business rule catalog

Release priorities: **P0** core pilot, **P0-G** P0 commercial safety gate, **P1** complete MVP. Source IDs refer to [Business Decisions](BUSINESS_DECISIONS.md).

## 20.1 Seller and ownership rules (BR-B)

| Rule ID | Rule name | Description | Source | Actors | Conditions | Expected outcome | Exceptions / dependencies | Priority | Approval status |
|---|---|---|---|---|---|---|---|---|---|
| BR-B001 | Verification before selling | An unverified seller cannot publish a store or accept orders. | A6, B3, B9 | Store owner, Platform administrator | Seller verification not approved | Publish and order acceptance are refused | Verification procedure (OI-004) | P0 | Approved — decision |
| BR-B002 | Catalog preparation before verification | A seller may create stores and prepare catalogs before verification. | A6 | Store owner | Seller registered, not yet verified | Draft content is saved but not public | — | P0 | Approved — supplied rule |
| BR-B003 | Unique store identity | Every store has a unique identifier and a unique storefront slug. | B5, B9 | Store owner | Store creation or slug change | Duplicate slug refused | Slug change effect on existing links to be specified | P0 | Approved — supplied rule |
| BR-B004 | One primary owner | Every store has exactly one primary owner. | B5, B6 | Store owner | Always | No store without an owner, none with two | Changed only through BR-B012 | P0 | Approved — supplied rule |
| BR-B005 | Multiple stores within limits | A seller may own several stores up to the configured store limit. | B5, E2.1 | Store owner | Store creation | Creation refused beyond limit | — | P0 | Approved — decision |
| BR-B006 | Owner-only store access | A seller account cannot access any store it does not own. | B5, B15, E3.5 | Store owner | Any store operation | Access denied and logged | — | P0 | Approved — supplied rule |
| BR-B007 | Audit of sensitive operations | Sensitive business and administrative operations produce audit records. | B14 | All | Operation listed in §18 | Audit record created | Retention (OI-008) | P0 | Approved — decision |
| BR-B008 | Suspended stores closed to orders | A suspended store cannot accept new orders. | B13 | Platform administrator, Customer | Store suspended | Checkout refused; storefront shows unavailability | Open orders handling (OI-016) | P0 | Approved — supplied rule |
| BR-B009 | Closure keeps history | Closing a store does not automatically erase historical transactions. | B13, D1.7, E3.4 | Store owner, Platform administrator | Store closure | History retained per retention policy | Closure procedure (OI-016) | P0 | Approved — supplied rule |
| BR-B010 | Protected payment detail changes | Changing a store's payment account details requires additional security controls. | B14 | Store owner | Payment detail change | Change applied only after the additional control succeeds; audited | Exact controls (OI-010) | P0 | Approved — supplied rule |
| BR-B011 | Private verification data | Seller verification information is never publicly accessible. | B3 | Platform administrator | Always | Visible only to the seller and authorized administrators | — | P0 | Approved — supplied rule |
| BR-B012 | Controlled ownership transfer | Ownership transfer requires identity verification beyond onboarding and administrator approval. | B12 | Store owner, Platform administrator | Transfer request | Transfer only after both steps; audited | Procedure (OI-005) | P1 | Approved — decision |
| BR-B013 | Paused stores closed to new orders | A store paused by its owner accepts no new orders until resumed. | B13 | Store owner, Customer | Store paused | Checkout refused; existing orders continue | Open orders handling (OI-016) | P0 | Approved — RD-B07 (TASK-003) |
| BR-B014 | Verification is not identity proof | Phone and Telegram verification must not be presented as proof of legal identity or business legitimacy. | B3, owner-only clarification | Platform administrator, Customer | Any display of verification status | Wording avoids implying legal verification | — | P0 | Approved — supplied rule |
| BR-B015 | No employee roles in MVP | Only the store owner may manage a store in the MVP; no staff accounts or permissions exist. | B6, B7, B11 | Store owner | Always | Single seller-side role | Employee management is P2 | P0 | Approved — decision |
| BR-B016 | Restricted seller order decisions | A restricted seller may reject pending orders but may not accept them; stronger restrictions prevail. | RD-G06 | Store owner | Pending order while Restricted | Reject allowed; accept refused | — | P0 | Approved — RD-G06 (TASK-005) |
| BR-B017 | Idle lock with remembered login | The 30-minute idle lock applies during a remembered login of up to 30 days; unlocking requires re-authentication. | RD-G08 | Store owner | 30 minutes without activity | Session locked; password required to unlock | Exact parameters OI-036 | P0 | Approved — RD-G08 (TASK-005) |
| BR-B018 | Store closure security | Store closure requires recent re-authentication, explicit confirmation and an audit event. | RD-G10 | Store owner | Closure request | Closure proceeds only with all three | Re-authentication window OI-036 | P0 | Approved — RD-G10 (TASK-005) |

## 20.2 Catalog and inventory rules (BR-C)

| Rule ID | Rule name | Description | Source | Actors | Conditions | Expected outcome | Exceptions / dependencies | Priority | Approval status |
|---|---|---|---|---|---|---|---|---|---|
| BR-C001 | At least one SKU | Every sellable product has at least one SKU; a simple product uses a default variant. | C1.2, C2.1 | Store owner | Product becomes sellable | Product without SKU cannot be sold | — | P0 | Approved — supplied rule |
| BR-C002 | Store-unique SKUs | SKU codes are unique within a store. | C2.2 | Store owner | SKU creation or edit | Duplicate refused | Uniqueness across stores not required | P0 | Approved — supplied rule |
| BR-C003 | No negative availability | Available quantity cannot become negative. | C2.1, C2.3 | System, Store owner | Any movement | Movement refused if it would make available < 0 | Exception process (OI-023) | P0 | Approved — supplied rule |
| BR-C004 | Atomic reservations | Reservations are atomic and prevent overselling under concurrent orders. | C2.3 | Customer, System | Concurrent checkouts on same SKU | Only orders that fit available stock succeed | — | P0 | Approved — supplied rule |
| BR-C005 | Reason for adjustments | Every inventory adjustment has a recorded type and reason. | C2.8, B14 | Store owner | Manual adjustment | Adjustment refused without reason | — | P0 | Approved — supplied rule |
| BR-C006 | Release on cancellation | Eligible cancelled orders release reserved stock. | C2.3, D4.1, D4.2 | System | Cancellation before dispatch or collection | Reservation released | — | P0-G | Approved — supplied rule |
| BR-C007 | Release on expiry after reconciliation | Stock for expired unpaid orders is released only after appropriate reconciliation. | D2.5 | Store owner, System | Payment deadline passed | Order enters reconciliation before release | Reconciliation window (OI-003) | P0-G | Approved — supplied rule |
| BR-C008 | Historical prices immutable | Price changes do not modify historical orders. | C3.1 | Store owner | Price change | Existing orders keep original prices | — | P0 | Approved — supplied rule |
| BR-C009 | Archived not orderable | Archived products cannot receive new orders. | C3.6 | Customer | Product archived | Not purchasable; history intact | Effect on open orders: see BR-C018 (proposed) | P0 | Approved — supplied rule |
| BR-C010 | Private cost prices | Cost prices are visible only to the store owner. | C3.3 | Store owner | Always | Never shown to customers or other stores | — | P1 | Approved — supplied rule |
| BR-C011 | Store-isolated inventory | Inventory is isolated by store. | C2.9, B5 | Store owner | Always | No cross-store stock access | — | P0 | Approved — supplied rule |
| BR-C012 | Inspect before resale | Returned products are inspected before restoring sellable stock. | D4.6 | Store owner | Return received | Stock restored only for items approved as sellable | — | P0-G | Approved — decision |
| BR-C013 | Validated bulk imports | Bulk imports validate all data before applying changes. | C2.10 | Store owner | CSV or Excel import | Validation errors are reported; no change is applied until validation has completed | Validation rules (Phase 1); partial-application behavior: see BR-C019 (proposed) | P1 | Approved — supplied rule |
| BR-C014 | Purchasable products | Only eligible active products from published stores can be purchased. | B9, C3.6, C3.7 | Customer | Add to cart and checkout | Ineligible products refused | — | P0 | Approved — supplied rule |
| BR-C015 | Balances match history | Inventory balances remain consistent with movement history. | C2.1, B14 | System | Always | Balances reproducible from movements | — | P0 | Approved — supplied rule |
| BR-C016 | Deduct at dispatch or collection | Physical on-hand stock is deducted when the order is dispatched or collected, consuming its reservation. | C2.4 | Store owner | Dispatch or collection recorded | On-hand and reserved both decrease | Failed delivery (OI-009) | P0 | Approved — decision |
| BR-C017 | Adjustments preserve reservations | Inventory adjustments do not invalidate existing reservations without an explicit exception-handling process. | Inventory principles | Store owner | Adjustment below reserved quantity | Refused or routed to exception process | Exception process (OI-023) | P0 | Approved — supplied rule |
| BR-C018 | Open orders survive archival | Archiving a product does not cancel orders that were already submitted for it; those orders proceed normally. | C3.6 (split from BR-C009 in v1.0.1) | Store owner, Customer | Product archived while orders are open | Open orders proceed; no new orders accepted | — | P0 | Approved — RD-A07 (TASK-003) |
| BR-C019 | All-or-nothing import | If any row of a bulk import fails validation, no row of that import is applied. | C2.10 (split from BR-C013 in v1.0.1) | Store owner | CSV or Excel import with errors | Import rejected as a whole with a row-level error report | Alternative: apply valid rows only (product owner choice) | P1 | Approved — RD-C07 (TASK-003) |

## 20.3 Transaction rules (BR-D)

| Rule ID | Rule name | Description | Source | Actors | Conditions | Expected outcome | Exceptions / dependencies | Priority | Approval status |
|---|---|---|---|---|---|---|---|---|---|
| BR-D001 | One store per order | Every order belongs to exactly one store. | A3, D1.1 | Customer | Checkout | Single-store order | Multi-store carts P2 | P0 | Approved — supplied rule |
| BR-D002 | Checkout revalidation | Checkout revalidates prices and availability. | D1.3, C3.1 | Customer, System | Checkout submission | Customer sees changes before order is created | — | P0 | Approved — supplied rule |
| BR-D003 | Atomic reservation at submission | Successful order submission reserves inventory atomically. | C2.3 | System | Submission | Order and reservation both succeed or both fail | — | P0 | Approved — supplied rule |
| BR-D004 | No duplicate orders | Duplicate checkout requests do not create duplicate orders. | KPI-008 | Customer, System | Retried or repeated submission | One order | — | P0 | Approved — supplied rule |
| BR-D005 | Order snapshot | Orders preserve product, variant, price, currency, discount and fee information as at submission. | D1.7 | System | Submission | Later catalog changes do not alter the order | — | P0 | Approved — supplied rule |
| BR-D006 | Store-isolated orders | Sellers cannot access another store's orders. | B15, E3.5 | Store owner | Any order access | Denied | — | P0 | Approved — supplied rule |
| BR-D007 | Verified before fulfillment | Online payments are verified before dispatch or collection. | D2.2, D2.6 | Store owner | Online payment method | Dispatch/collection blocked until verified | — | P0 | Approved — supplied rule |
| BR-D008 | Verification checklist | Payment verification checks amount, currency and recipient, plus transaction reference where available. | D2.6 | Store owner | Approving a payment | Seller confirms each check | — | P0 | Approved — supplied rule |
| BR-D009 | Screenshot is evidence only | A payment screenshot alone does not establish payment. | D2.6 | Store owner, Customer | Payment Pending verification | Status "submitted for review", not "paid" | — | P0 | Approved — supplied rule |
| BR-D010 | Expiry triggers reconciliation | Payment expiration requires reconciliation; it does not assume non-payment. | D2.5 | Store owner | Deadline passed | Order flagged for reconciliation | Window (OI-003) | P0-G | Approved — supplied rule |
| BR-D011 | Release on rejection or cancellation | Rejected and cancelled orders release eligible reservations. | C2.3, D1.4 | System | Rejection or cancellation | Reservation released | — | P0 | Approved — supplied rule |
| BR-D012 | Completion criteria | An order is completed only after successful fulfillment and settled payment. | D3.6, D2.6 | Store owner | Delivery or collection done | Completed only when both hold | Cash recording (OI-022) | P0 | Approved — supplied rule |
| BR-D013 | Refund limit | A refund cannot exceed the verified amount paid. | D4.5 | Store owner | Recording refund | Excess refused | — | P0-G | Approved — supplied rule |
| BR-D014 | Return does not auto-restock | Accepting a return does not automatically restore sellable stock; see BR-C012. | D4.6 | Store owner | Return accepted | Inspection required | — | P0-G | Approved — decision |
| BR-D015 | Recorded transitions | Every order, payment, fulfillment, cancellation, return and refund state transition is recorded with actor and time. | B14 | All | Any transition | Transition history available | — | P0 | Approved — supplied rule |
| BR-D016 | Authorized Telegram actions | Every Telegram bot action is authorized server-side for the acting seller and store. | D5.3 | Store owner | Bot callback | Unauthorized or replayed actions refused | — | P0 | Approved — supplied rule |
| BR-D017 | Notifications do not roll back | Notification failures do not roll back valid transactions. | D5.5 | System | Notification failure | Transaction stands; retry and log | — | P0 | Approved — supplied rule |
| BR-D018 | Own orders only | Customers can access only their own orders. | B2, B15 | Customer | Order access | Others' orders denied | — | P0 | Approved — supplied rule |
| BR-D019 | No duplicate payment or refund processing | Payment verification and refund recording are protected against duplicate processing, including reuse of a transaction reference. | D2.6, D4.5 | Store owner, System | Repeated action or reused reference | Processed once; duplicates flagged | Reference may be unavailable for cash | P0 | Approved — supplied rule |
| BR-D020 | Fee and discount disclosure | Delivery fees and discounts are shown before order submission. | D3.2, C3.4 | Customer | Checkout | Total disclosed before submit | — | P0 | Approved — supplied rule |
| BR-D021 | Free cancellation before confirmation | The customer may cancel immediately before seller confirmation. | D4.1 | Customer | Order pending confirmation | Order cancelled; reservation released | — | P0-G | Approved — decision |
| BR-D022 | Cancellation requests after confirmation | After confirmation and before dispatch or pickup, cancellation needs seller review. | D4.2 | Customer, Store owner | Order confirmed, not dispatched | Request approved or declined by seller | Refund if paid (OI-017) | P0-G | Approved — decision |
| BR-D023 | No order editing | Submitted orders cannot be edited. | D1.6 | Customer, Store owner | Order submitted | Edit refused; cancel and reorder | — | P0 | Approved — decision |
| BR-D024 | Cash at delivery or pickup | Cash payments may be collected on delivery or pickup; dispatch does not require prior payment. | D2.1 | Store owner | Cash method | Payment recorded at handover | Recording (OI-022) | P0 | Approved — supplied rule |
| BR-D025 | Confirmation deadline expiry | An order not confirmed by the deadline expires and its reservation is released. | D1.5 | System | Deadline passed | Order expired; customer informed | Needs approval (OI-002) | P0 | Approved — RD-A01 (TASK-003) |
| BR-D026 | Uncollected pickup orders | A seller may cancel a pickup order not collected by its disclosed collection deadline, with notification, stock release and refund if paid. Each order keeps the deadline set when it became ready. | RD-G01 | Store owner | Collection deadline passed | Order cancellable by the seller; no automatic cancellation | Period bounds OI-050 | P0 | Approved — RD-G01 (TASK-005) |
| BR-D027 | No dispatch during pending cancellation | Dispatch is refused while a cancellation request is pending. | RD-G02 | Store owner | Dispatch with a Submitted request | Refused; seller decides the request first | — | P0 | Approved — RD-G02 (TASK-005) |
| BR-D028 | Delivery fee refunds | Delivery fee refunds follow the store's disclosed refund policy in force when the order was placed, subject to applicable law. | RD-G03 | Store owner | Refund recording | Refund breakdown within the policy snapshot and the received amount | Legal minimums OI-021 | P0 | Approved — RD-G03 (TASK-005) |
| BR-D029 | Mismatch and payment deadline | A payment in mismatch reconciliation is not expired by the ordinary payment deadline; the approved reconciliation window and escalation apply. | RD-G09 | System | Payment deadline passes during a mismatch | No expiry; escalation at the end of the window | Resolution authority OI-051 | P0 | Approved — RD-G09 (TASK-005) |

## 20.4 Platform and commercial rules (BR-E)

| Rule ID | Rule name | Description | Source | Actors | Conditions | Expected outcome | Exceptions / dependencies | Priority | Approval status |
|---|---|---|---|---|---|---|---|---|---|
| BR-E001 | Free MVP | All MVP commercial features are free initially. | A8, E1.1 | Store owner | Pilot and early adoption | No charges | — | P0 | Approved — decision |
| BR-E002 | No commission | No TeleCart transaction commission applies in the initial release. | E1.3 | Store owner | Any order | No commission | — | P0 | Approved — decision |
| BR-E003 | Configurable limits | Store, product, variant and image limits are configurable by platform administrators. | E2.1–E2.4 | Platform administrator | Configuration | Limits changeable without code change | — | P0 | Approved — decision |
| BR-E004 | No order quota | No commercial order quota applies during the pilot. | E2.5 | Store owner | Pilot | Unlimited legitimate orders | — | P0 | Approved — decision |
| BR-E005 | Abuse protection | Technical rate limits and abuse prevention are mandatory. | E2.5 | All | Excessive or abusive traffic | Requests throttled or blocked | Thresholds (OI-015) | P0 | Approved — decision |
| BR-E006 | Attribution | "Powered by TeleCart" attribution is required on storefronts initially. | E2.6 | Store owner | Published storefront | Attribution displayed | — | P0 | Approved — decision |
| BR-E007 | Store-isolated customer data | Customer information is isolated by store. | B15, E3.5 | Store owner | Any customer data access | Only own store's customers | — | P0 | Approved — decision |
| BR-E008 | Authorized exports | Business data exports require store ownership authorization and are audited. | E3.3, B14 | Store owner | Export | Owner-only; audited | — | P1 | Approved — supplied rule |
| BR-E009 | Retention and deletion | Data retention and deletion follow approved policies and applicable law. | E3.4 | Platform administrator | Retention period reached; deletion request | Data retained or deleted per policy | Periods (OI-008), legal review | P0-G | Approved — decision |
| BR-E010 | Estimated profit wording | Estimated gross profit is not represented as complete accounting profit. | E3.1, C3.3 | Store owner | Analytics display | Clearly labeled "estimated" | — | P1 | Approved — supplied rule |
| BR-E011 | Settlement currency unchanged | Converted currency display never changes the order settlement currency. | C3.2 | Customer, Store owner | Converted display enabled | Order settles in store primary currency | Rate source (OI-006) | P0 | Approved — supplied rule |
| BR-E012 | No plan enforcement in MVP | Illustrative subscription prices and plan-specific limits are not enforced. | E1.4 | Platform administrator | MVP | Only platform-wide configurable limits apply | — | P1 | Approved — RD-E01 (TASK-003) |
| BR-E013 | Quota counting | Closed stores and archived products are excluded from active quotas; quotas are rechecked before restoration or reactivation. | RD-G07 | System | Store or product creation, restoration or reactivation | Counted items only; refused at the limit | — | P0 | Approved — RD-G07 (TASK-005) |

## 20.5 Product revision rules (BR-L, Checkpoint L, 2026-12-19)

| ID | Rule name | Rule | Source | Actors | Condition | Outcome | Open items | Priority | Status |
|---|---|---|---|---|---|---|---|---|---|
| BR-L01 | No seller rights from Telegram identity alone | A validated Telegram identity grants seller permissions only through an active, explicitly established link to a seller account. | RD-L01 | Store owner, System | Seller Mini App opened | Without a link: account creation or linking offered; no seller session | — | P0 | Approved — decision |
| BR-L02 | One-to-one seller–Telegram link | A seller account is linked to at most one Telegram user and a Telegram user to at most one seller account. | RD-L01 | Store owner | Link requested | Duplicate link refused; existing link unaffected | — | P0 | Approved — decision |
| BR-L03 | Recovery email before publication | A store cannot be published until the owner's recovery email is verified. | RD-L01 | Store owner | Publication requested | Refused until verified | — | P0 | Approved — decision |
| BR-L04 | Extra authentication for payment details | Payment-detail changes need authentication beyond the Telegram session. | RD-L01, RD-B04 | Store owner | Payment detail change in a Telegram session | Refused until additional authentication succeeds | — | P0 | Approved — decision |
| BR-L05 | Explicit product publication intent | A product becomes visible only through the explicit Add to store action and only when eligible; Save as draft never shows it. | RD-L03 | Store owner | Product saved | Draft or active as chosen; ineligible products stay drafts | — | P0 | Approved — decision |
| BR-L06 | Reversible hiding, permanent archive | Hiding is reversible; archiving is permanent, explicitly confirmed and preserves history; archived products do not count towards the quota. | RD-L05, SM-03 | Store owner | Hide or archive | As stated | — | P0 | Approved — decision |
| BR-L07 | Legal approval control | Legal approval of disclosures is recorded only from an actual legal review, by an administrator with MFA and a legal reference, confirmed by a second administrator. | RD-L07, OI-019 | Platform administrators | Legal approval recorded | Gate opens only after dual approval | OI-019, OI-072 | P0 | Approved — decision |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-16 | TASK-001 | Initial version. |
| 1.0.1 | 2026-12-17 | TASK-002 | Proposed behavior split out of BR-C009 and BR-C013 into new rules BR-C018 and BR-C019, labeled Proposed — derived (audit L-1). |
| 1.1.0 | 2026-12-17 | TASK-003 | Seller sign-in changed to username and password (RD-B01). Proposed rules BR-B013, BR-C018, BR-C019, BR-D025 and BR-E012 approved by RD-B07, RD-A07, RD-C07, RD-A01 and RD-E01. |
| 1.2.0 | 2026-12-17 | TASK-004 | BR-D009 uses the canonical payment state Pending verification (audit L1). |
| 1.3.0 | 2026-12-17 | TASK-005 | Checkpoint G: approved rules BR-B016 to BR-B018, BR-D026 to BR-D029 and BR-E013 restate RD-G01 to RD-G03 and RD-G06 to RD-G10; policy sections 11, 13 and 16 updated. |
| 1.4.0 | 2026-12-19 | TASK-011 | Section 20.5 rules BR-L01 to BR-L07 (Checkpoint L). |
