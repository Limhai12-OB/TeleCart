# TeleCart — Business Requirements

| Attribute | Value |
|---|---|
| Document ID | BRD-001 |
| Version | 1.3.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-19 |
| Purpose | State the business requirements that the TeleCart MVP must satisfy and how business success will be judged. |
| Scope | TeleCart MVP (P0 core pilot and P1 complete MVP), with P2 recorded as out of scope. |
| Related documents | [Product Vision](../00-discovery/PRODUCT_VISION.md), [Business Decisions](../00-discovery/BUSINESS_DECISIONS.md), [Product Scope](../00-discovery/PRODUCT_SCOPE.md), [Success Metrics](../00-discovery/SUCCESS_METRICS.md), [Functional Requirements](FUNCTIONAL_REQUIREMENTS.md), [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md) |
| Relevant decisions | All 111 decisions in Checkpoints A–E |

---

## 1. Executive summary

**Opportunity.** Online sellers in Cambodia sell through Facebook, TikTok and Telegram but run orders by hand in chat. TeleCart proposes a Telegram-first commerce platform that turns those conversations into structured storefronts and orders. The size of this opportunity is a hypothesis under validation ([Market Validation Plan](../00-discovery/MARKET_VALIDATION_PLAN.md)); no market data has been collected.

**Seller problems.** Repeating product, price and variant answers; collecting customer details in chat; recording orders manually; overselling without stock tracking; judging payment screenshots; sending individual delivery updates; no reliable sales view.

**Customer problems.** Waiting for replies to learn price and availability; unclear totals and fees; unclear payment instructions; no way to check order status.

**Proposed platform.** A multi-tenant SaaS with a Customer Telegram Mini App, a Seller Web Dashboard, a centralized TeleCart Bot and a Platform Administration Dashboard. Customers pay sellers directly; sellers verify payments and deliver themselves.

**Expected business outcomes** (targets, not results): 10 pilot sellers, 100 successful pilot orders, at least 60% weekly active sellers, at least 50% fewer repetitive order messages, zero duplicate orders, zero overselling and zero cross-store leakage from system errors ([Success Metrics](../00-discovery/SUCCESS_METRICS.md)).

## 2. Business objectives

| Objective | Description | Source | Measured by |
|---|---|---|---|
| BO-001 | Validate that Cambodian online sellers will run real orders through a Telegram storefront. | Product Vision §7 | KPI-P01, KPI-004, KPI-005 |
| BO-002 | Onboard and activate the first 10 pilot sellers. | Product Vision §7 | KPI-001, KPI-002, KPI-003 |
| BO-003 | Reduce sellers' repetitive order-related messaging. | Product Vision §7 | KPI-006 |
| BO-004 | Deliver a reliable, correct transaction core: no duplicate orders, no overselling, no data leakage. | Product Vision §7 | KPI-007 to KPI-011 |
| BO-005 | Earn high seller satisfaction to support public beta and word of mouth. | Product Vision §7 | KPI-012 |
| BO-006 | Build the commercial and technical foundation for future subscriptions without implementing billing in MVP. | Product Vision §7 | E1.4 entitlement readiness (FR-PLAN-001) |
| BO-007 | Operate safely and lawfully before accepting real paid orders. | Product Vision §7 | P0 commercial safety gate (FR-GOV-007) |

Objective text is quoted from the Product Vision. The objective themes requested by PROMPT-002 are not separate identifiers; they map to the existing objectives as follows: reduction of repetitive communication → BO-003; improved purchasing experience → BO-005 and BO-001; accurate product and inventory information → BO-004; reliable order management → BO-004; transparent payment and fulfillment → BO-007; seller operational efficiency → BO-006 and BO-003; monetization readiness → BO-006.

## 3. Business context

| Context | Position | Source |
|---|---|---|
| Market | Cambodia first; international later | A2 |
| Platform model | Independent seller storefronts; marketplace later | A3 |
| Channel | Telegram-first: Mini App for customers, bot and web dashboard for sellers | A9, B2 |
| Bot | One centralized TeleCart Bot; branded bots later | B10 |
| Tenancy | Multi-tenant SaaS with strict store isolation | B15, E3.5 |
| Payments | Direct customer-to-seller; no TeleCart custody or commission | A10, E1.3 |
| Languages | Khmer and English from launch | E4.5 |
| Currencies | USD or KHR as each store's primary currency | C3.2 |
| Roles | Owner-only MVP: platform administrator, store owner, customer | B6, B7 |

## 4. Business capabilities

| ID | Capability | Business requirements | Release |
|---|---|---|---|
| BCAP-01 | Seller onboarding | BREQ-001, BREQ-002 | P0 |
| BCAP-02 | Store management | BREQ-003, BREQ-004, BREQ-005 | P0 (transfer P1) |
| BCAP-03 | Product catalog and pricing | BREQ-006, BREQ-011 | P0 / P1 |
| BCAP-04 | Inventory | BREQ-007, BREQ-008, BREQ-009 | P0 / P1 |
| BCAP-05 | Customer shopping and localization | BREQ-012, BREQ-013, BREQ-030 | P0 |
| BCAP-06 | Checkout | BREQ-014 | P0 |
| BCAP-07 | Order management | BREQ-015, BREQ-016 | P0 / P1 |
| BCAP-08 | Payment verification | BREQ-017, BREQ-018, BREQ-019 | P0 / P1 |
| BCAP-09 | Delivery and pickup | BREQ-020 | P0 |
| BCAP-10 | Cancellation | BREQ-021 | P0 |
| BCAP-11 | Returns and refund tracking | BREQ-022 | P0 / P1 |
| BCAP-12 | Telegram communication | BREQ-024 | P0 |
| BCAP-13 | Seller analytics | BREQ-025 | P1 |
| BCAP-14 | Customer management | BREQ-026 | P1 (isolation P0) |
| BCAP-15 | Administration and support | BREQ-023, BREQ-027 | P0 / P1 |
| BCAP-16 | Platform governance and data operations | BREQ-010, BREQ-028, BREQ-031, BREQ-032 | P0 / P1 |
| BCAP-17 | Commercial plan readiness | BREQ-029 | P0 / P1 |

## 5. Business requirements

All business requirements are classified **Derived**: each restates confirmed decisions at business level. Their detailed behavior is in the referenced functional requirements.

### BREQ-001 — Seller self-registration and secure sign-in

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | BCAP-01 | BO-002 | A6, B1, RD-B01, RD-D13 | BR-B002 | OI-036 |

- **Business need:** Sellers must be able to join without assistance.
- **Description:** Sellers register and sign in with a unique username and password, verify a recovery email for password reset and security notices, and manage their sessions securely.
- **Business value:** Low-friction onboarding at pilot scale.
- **Stakeholders:** Store owners, platform administrators
- **Success measure:** Onboarding time < 10 minutes (KPI-002)
- **Realized by:** 10 functional requirements (FR-AUTH-001, FR-AUTH-002, FR-AUTH-003, FR-AUTH-004, FR-AUTH-006, FR-AUTH-007, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-002 — Seller verification before selling

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | BCAP-01 | BO-007 | A6, B3, B4, B9, RD-B05 | BR-B001, BR-B002, BR-B011, BR-B014 | OI-004 |

- **Business need:** Customers and the platform need a basic trust gate before a store sells.
- **Description:** Sellers verify phone and Telegram account; administrators review manually; unverified sellers can prepare but not sell. Verification is not proof of legal identity.
- **Business value:** Reduces fraud exposure without heavy KYC.
- **Stakeholders:** Store owners, platform administrators, customers
- **Success measure:** 100% of published stores belong to approved sellers
- **Realized by:** 10 functional requirements (FR-ONB-001, FR-ONB-002, FR-ONB-003, FR-ONB-004, FR-ONB-005, FR-ONB-006, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-003 — Multiple stores with single ownership

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | BCAP-02 | BO-002 | B5, B6, B7, E2.1 | BR-B004, BR-B005, BR-B006, BR-B015 | — |

- **Business need:** Sellers who run more than one brand need separate stores; every store needs clear accountability.
- **Description:** A seller may own more than one independent store up to a configurable limit (default 3); each store has exactly one owner; no employee roles in the MVP.
- **Business value:** Supports multi-brand sellers while keeping the owner-only model.
- **Stakeholders:** Store owners
- **Success measure:** 0 stores with other than one owner
- **Realized by:** 5 functional requirements (FR-AUTH-012, FR-PLAN-008, FR-STORE-001, FR-STORE-002, FR-STORE-017); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-004 — Branded, published storefronts

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | BCAP-02 | BO-002 | B8, B9, E2.6, RD-B08, RD-C02 | BR-B003, BR-E006 | OI-019 |

- **Business need:** Sellers need a recognizable store customers can open from a link.
- **Description:** Stores have branding, contact details and a unique Telegram storefront link, and can be published once verified and set up.
- **Business value:** Professional presence that replaces chat catalogs.
- **Stakeholders:** Store owners, customers
- **Success measure:** Seller activation ≥ 70% (KPI-003)
- **Realized by:** 12 functional requirements (FR-SHOP-002, FR-STORE-003, FR-STORE-004, FR-STORE-005, FR-STORE-006, FR-STORE-007, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-005 — Store lifecycle control

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 (transfer P1) | Derived | BCAP-02 | BO-007 | B12, B13, RD-B06, RD-B07, RD-B09 | BR-B008, BR-B009, BR-B012, BR-B013 | OI-005 |

- **Business need:** Sellers and administrators must be able to stop a store from selling, and stores may change hands.
- **Description:** Stores move through Draft, Published, Paused, Suspended, Closing and Closed; sellers can be restricted or locked down; closure requires resolution of all obligations; ownership transfer (P1) needs verification of both parties and administrator approval.
- **Business value:** Seller control and platform enforcement.
- **Stakeholders:** Store owners, platform administrators
- **Success measure:** Suspended/paused stores accept 0 new orders
- **Realized by:** 12 functional requirements (FR-ADMIN-005, FR-ADMIN-014, FR-SHOP-013, FR-SHOP-014, FR-STORE-012, FR-STORE-013, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-006 — Structured bilingual catalog

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | BCAP-03 | BO-003 | A5, C1.1, C1.2, C1.3, C1.4, C1.5, C3.6, E2.2, E2.3, E2.4 | BR-C001, BR-C002, BR-C009, BR-C014 | OI-014 |

- **Business need:** Customers ask repeatedly about products, sizes and colors.
- **Description:** Sellers manage categories and simple or variable physical products with attributes, SKUs and images in Khmer and English.
- **Business value:** Answers product questions without chat.
- **Stakeholders:** Store owners, customers
- **Success measure:** Repetitive messages reduced ≥ 50% (KPI-006)
- **Realized by:** 15 functional requirements (FR-CAT-001, FR-CAT-002, FR-CAT-003, FR-CAT-004, FR-CAT-005, FR-CAT-006, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-007 — Accurate SKU-level inventory

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | BCAP-04 | BO-004 | C2.1, C2.2, C2.3, C2.4, C2.9, RD-A04, RD-A06, RD-A07 | BR-C003, BR-C004, BR-C005, BR-C011, BR-C015, BR-C016, BR-C017 | OI-023 |

- **Business need:** Overselling disappoints customers and damages trust.
- **Description:** Inventory per SKU with reservation at order submission and deduction at dispatch or collection; auditable movement history.
- **Business value:** Reliable availability information.
- **Stakeholders:** Store owners, customers
- **Success measure:** Overselling from system errors = 0 (KPI-009)
- **Realized by:** 18 functional requirements (FR-CART-006, FR-CAT-008, FR-CAT-009, FR-INV-001, FR-INV-002, FR-INV-003, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-008 — Inventory visibility and alerts

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 (alerts P1) | Derived | BCAP-04 | BO-006 | C2.5, C2.6, C2.7 | — | — |

- **Business need:** Sellers want control over what customers see and timely restock warnings.
- **Description:** Sellers configure out-of-stock and quantity visibility and low-stock thresholds with alerts.
- **Business value:** Seller control; fewer stock-outs.
- **Stakeholders:** Store owners, customers
- **Success measure:** Low-stock alerts delivered for 100% of threshold crossings in tests
- **Realized by:** 6 functional requirements (FR-INV-014, FR-INV-015, FR-INV-016, FR-INV-017, FR-NOTIF-009, FR-SHOP-009); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-009 — External sales and stock adjustments

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 (external sales P1) | Derived | BCAP-04 | BO-004 | C2.8 | BR-C005 | — |

- **Business need:** Sellers also sell offline; stock must stay accurate.
- **Description:** Sellers record restocks, write-offs, corrections and external sales with reasons.
- **Business value:** Inventory stays accurate across channels.
- **Stakeholders:** Store owners
- **Success measure:** Integrity check mismatches = 0
- **Realized by:** 2 functional requirements (FR-INV-010, FR-INV-013); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-010 — Bulk data operations

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | BCAP-16 | BO-006 | C2.10, E3.3 | BR-C013, BR-C019, BR-E008 | — |

- **Business need:** Sellers keep catalogs in spreadsheets and need portability.
- **Description:** CSV and Excel import, export and bulk updates for products, stock, orders and analytics, owner-only and audited.
- **Business value:** Faster setup; data portability.
- **Stakeholders:** Store owners
- **Success measure:** 500-product import validated in ≤ 60 s (proposed, NFR-PERF-009)
- **Realized by:** 19 functional requirements (FR-ANLY-008, FR-DATA-001, FR-DATA-002, FR-DATA-003, FR-DATA-004, FR-DATA-005, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-011 — Store-currency pricing and discounts

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 (discounts, cost prices P1) | Derived | BCAP-03 | BO-004 | C3.1, C3.2, C3.3, C3.4, RD-C04, RD-C05, RD-E03 | BR-C008, BR-C010, BR-E011 | OI-030 |

- **Business need:** Sellers price in USD or KHR and run discounts and sale prices.
- **Description:** Base and variant prices in one primary currency; optional converted display; basic discounts; private cost prices; price snapshots.
- **Business value:** Clear prices; profit insight.
- **Stakeholders:** Store owners, customers
- **Success measure:** Displayed and stored totals match for 100% of test orders
- **Realized by:** 10 functional requirements (FR-PRICE-001, FR-PRICE-002, FR-PRICE-003, FR-PRICE-004, FR-PRICE-005, FR-PRICE-006, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-012 — Customer storefront inside Telegram

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | BCAP-05 | BO-001 | B2, B9, E4.5, RD-B02, RD-C06 | BR-C014 | IR-TG-001 |

- **Business need:** Customers should shop without installing another app.
- **Description:** A Mini App storefront with browsing, search, product details, variants, availability and bilingual interface.
- **Business value:** Better purchasing experience; fewer questions.
- **Stakeholders:** Customers, store owners
- **Success measure:** Successful pilot orders = 100 (KPI-004)
- **Realized by:** 21 functional requirements (FR-AUTH-005, FR-AUTH-006, FR-LOC-009, FR-SHOP-001, FR-SHOP-002, FR-SHOP-003, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-013 — Persistent store carts

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | BCAP-05 | BO-001 | D1.1, D1.2 | BR-D001 | OI-008 |

- **Business need:** Customers browse across more than one session.
- **Description:** One persistent cart per customer per store; carts never reserve stock.
- **Business value:** Convenience without blocking stock.
- **Stakeholders:** Customers
- **Success measure:** —
- **Realized by:** 11 functional requirements (FR-CART-001, FR-CART-002, FR-CART-003, FR-CART-004, FR-CART-005, FR-CART-006, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-014 — Transparent, safe checkout

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | BCAP-06 | BO-004 | D1.3, C2.3, D3.2 | BR-D002, BR-D003, BR-D004, BR-D020 | OI-019 |

- **Business need:** Customers need the full cost up front; sellers need complete order details; stock must not be oversold.
- **Description:** Checkout collects phone, fulfillment and payment choices, discloses all charges, revalidates prices and stock, and creates the order with atomic reservation exactly once.
- **Business value:** Trustworthy ordering; no duplicates.
- **Stakeholders:** Customers, store owners
- **Success measure:** Checkout success ≥ 99% (KPI-007); duplicate orders = 0 (KPI-008)
- **Realized by:** 14 functional requirements (FR-CHK-001, FR-CHK-002, FR-CHK-003, FR-CHK-004, FR-CHK-006, FR-CHK-007, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-015 — Seller-controlled order acceptance

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | BCAP-07 | BO-001 | D1.4, D1.5, D1.6 | BR-D001, BR-D005, BR-D015, BR-D023, BR-D025 | OI-002 |

- **Business need:** Sellers must confirm feasibility before committing.
- **Description:** Sellers manually accept or reject orders within a configurable deadline (default 24 h); orders are immutable snapshots with separate status dimensions.
- **Business value:** Reliable order management.
- **Stakeholders:** Store owners, customers
- **Success measure:** Weekly active sellers ≥ 60% (KPI-005)
- **Realized by:** 15 functional requirements (FR-ORDER-001, FR-ORDER-002, FR-ORDER-003, FR-ORDER-004, FR-ORDER-005, FR-ORDER-006, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-016 — Order history, tracking and reorder

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 (reorder P1) | Derived | BCAP-07 | BO-003 | D1.7, D1.8, D5.2 | BR-D018 | — |

- **Business need:** Customers ask 'where is my order?'
- **Description:** Customers see order history and live status; can reorder available items.
- **Business value:** Fewer status messages; repeat purchases.
- **Stakeholders:** Customers, store owners
- **Success measure:** Repetitive messages reduced ≥ 50% (KPI-006)
- **Realized by:** 5 functional requirements (FR-FUL-013, FR-NOTIF-015, FR-ORDER-013, FR-ORDER-014, FR-ORDER-016); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-017 — Direct-to-seller payments

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | BCAP-08 | BO-007 | A10, D2.1, D2.2, D2.4, D2.8, E1.3 | BR-B010, BR-D024, BR-E002 | RISK-034 |

- **Business need:** Sellers want payment in their own accounts; TeleCart must stay out of fund flows.
- **Description:** KHQR, bank transfer, cash on delivery and pickup, configured per store; online payment only after confirmation; full payment only; TeleCart never holds funds or takes commission.
- **Business value:** Seller trust; limited regulatory exposure.
- **Stakeholders:** Store owners, customers
- **Success measure:** 0 functions that move or hold funds
- **Realized by:** 15 functional requirements (FR-CHK-007, FR-PAY-001, FR-PAY-002, FR-PAY-003, FR-PAY-004, FR-PAY-005, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-018 — Manual payment verification and reconciliation

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | BCAP-08 | BO-004 | D2.3, D2.5, D2.6, RD-A02, RD-B04 | BR-D007, BR-D008, BR-D009, BR-D010, BR-D019 | — |

- **Business need:** Screenshots can be fake; payments can be late, wrong or duplicated.
- **Description:** Sellers verify actual receipt against a checklist; evidence is never proof; expiry leads to reconciliation, not assumed non-payment; duplicate references flagged.
- **Business value:** Prevents fraud and lost money.
- **Stakeholders:** Store owners, customers
- **Success measure:** 100% of dispatched online orders have a verified payment
- **Realized by:** 17 functional requirements (FR-INV-007, FR-ORDER-018, FR-PAY-007, FR-PAY-009, FR-PAY-010, FR-PAY-011, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-019 — Order summaries and receipts

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 / P1 | Derived | BCAP-08 | BO-001 | D2.7, RD-A09 | — | OI-032 |

- **Business need:** Customers need records of what they ordered and paid.
- **Description:** Digital order summaries (P0, proposed release) and verified payment receipts (P1), not labeled as tax invoices.
- **Business value:** Customer trust and record keeping.
- **Stakeholders:** Customers, store owners
- **Success measure:** —
- **Realized by:** 2 functional requirements (FR-PAY-020, FR-PAY-021); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-020 — Seller-managed delivery and pickup

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | BCAP-09 | BO-004 | A7, D3.1, D3.2, D3.3, D3.4, D3.5, D3.6, D3.7, RD-A03, RD-A05 | BR-D007, BR-C016 | — |

- **Business need:** Sellers already arrange delivery and pickup.
- **Description:** Delivery zones and fees, one pickup location, estimates, manual statuses; online payment verified before dispatch or collection.
- **Business value:** Fits existing practice; transparent fulfillment.
- **Stakeholders:** Store owners, customers
- **Success measure:** 0 online-payment orders dispatched or collected unverified
- **Realized by:** 23 functional requirements (FR-CHK-003, FR-CHK-004, FR-CHK-005, FR-CHK-006, FR-FUL-001, FR-FUL-002, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-021 — Cancellation handling

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 (safety gate) | Derived | BCAP-10 | BO-007 | D4.1, D4.2 | BR-C006, BR-D021, BR-D022 | OI-017 |

- **Business need:** Customers change their minds; stock must be released.
- **Description:** Free cancellation before confirmation; seller-reviewed requests after confirmation before handover; reservations released exactly once.
- **Business value:** Commercial safety; customer fairness.
- **Stakeholders:** Customers, store owners
- **Success measure:** 100% of approved cancellations release stock once
- **Realized by:** 8 functional requirements (FR-INV-006, FR-RET-001, FR-RET-002, FR-RET-003, FR-RET-004, FR-RET-006, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-022 — Returns and refund tracking

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 (safety gate; interfaces P1) | Derived | BCAP-11 | BO-007 | D4.3, D4.4, D4.5, D4.6, RD-A10 | BR-C012, BR-D013, BR-D014 | OI-017, OI-021 |

- **Business need:** Customers need recourse; refunds happen outside TeleCart.
- **Description:** Return requests under seller policy, inspection before restock, refund records capped at amount received.
- **Business value:** Commercial safety; accountability.
- **Stakeholders:** Customers, store owners
- **Success measure:** Refund records never exceed received amounts
- **Realized by:** 16 functional requirements (FR-INV-021, FR-INV-024, FR-RET-005, FR-RET-007, FR-RET-008, FR-RET-009, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-023 — Support and complaints

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 (interface P1) | Derived | BCAP-15 | BO-005 | D4.7, E4.4 | — | OI-013 |

- **Business need:** Customers and sellers need a way to raise problems.
- **Description:** Telegram support channel and complaint recording in P0; structured complaint interface in P1.
- **Business value:** Trust; issue resolution.
- **Stakeholders:** Customers, store owners, platform administrators
- **Success measure:** Support targets met (OI-013)
- **Realized by:** 4 functional requirements (FR-ADMIN-004, FR-ADMIN-007, FR-RET-017, FR-RET-018); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-024 — Telegram notifications and quick actions

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | BCAP-12 | BO-003 | A9, B10, B11, D5.1, D5.2, D5.3, D5.4, D5.5 | BR-D016, BR-D017 | OI-007 |

- **Business need:** Sellers work from their phones in Telegram.
- **Description:** Central bot with seller linking, store-labeled notifications, authorized accept/reject/fulfillment actions, retries, logs and dashboard fallback; customer messages only where permitted.
- **Business value:** Faster order handling.
- **Stakeholders:** Store owners, customers
- **Success measure:** Notification delivery ≥ 99% within 5 minutes (proposed, NFR-REL-004)
- **Realized by:** 26 functional requirements (FR-INV-015, FR-NOTIF-001, FR-NOTIF-002, FR-NOTIF-003, FR-NOTIF-004, FR-NOTIF-005, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-025 — Seller analytics

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | BCAP-13 | BO-005 | E3.1, RD-E04, RD-E05 | BR-E010 | — |

- **Business need:** Sellers lack a view of their business.
- **Description:** Sales, order, product, inventory and estimated gross profit analytics per store with date filters and export.
- **Business value:** Better decisions.
- **Stakeholders:** Store owners
- **Success measure:** Seller satisfaction ≥ 4/5 (KPI-012)
- **Realized by:** 9 functional requirements (FR-ANLY-001, FR-ANLY-002, FR-ANLY-003, FR-ANLY-004, FR-ANLY-005, FR-ANLY-006, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-026 — Store-isolated customer management

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 (isolation P0) | Derived | BCAP-14 | BO-004 | B15, E3.2, E3.5 | BR-E007 | — |

- **Business need:** Sellers want repeat business without compromising customer privacy.
- **Description:** Store-specific customer directory and purchase history with data minimization; no cross-store profiling.
- **Business value:** Repeat sales; privacy.
- **Stakeholders:** Store owners, customers
- **Success measure:** Cross-store leakage = 0 (KPI-010)
- **Realized by:** 7 functional requirements (FR-AUTH-012, FR-CUST-001, FR-CUST-002, FR-CUST-003, FR-CUST-004, FR-CUST-005, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-027 — Platform administration and enforcement

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | BCAP-15 | BO-007 | B4, B13, C3.7, RD-B10, RD-E09, RD-E10 | BR-B008, BR-B011 | OI-011, OI-041 |

- **Business need:** The platform must verify sellers, enforce policies and support users.
- **Description:** Verification review, seller and store administration, suspension, prohibited product enforcement, complaints, configuration, controlled data access.
- **Business value:** Trust and safety.
- **Stakeholders:** Platform administrators
- **Success measure:** Verification queue and complaint metrics visible
- **Realized by:** 21 functional requirements (FR-ADMIN-001, FR-ADMIN-002, FR-ADMIN-003, FR-ADMIN-004, FR-ADMIN-005, FR-ADMIN-006, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-028 — Governance, security and data protection

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | BCAP-16 | BO-004 | B14, B15, E3.4, E3.5, RD-D04, RD-E06, RD-E07 | BR-B006, BR-B007, BR-E007, BR-E009 | OI-008 |

- **Business need:** A commercial multi-tenant platform must be secure, auditable and lawful.
- **Description:** Audit of sensitive operations, tenant isolation, server-side identity validation, retention and deletion, protection of sensitive data.
- **Business value:** Protects sellers, customers and the business.
- **Stakeholders:** All
- **Success measure:** Cross-store leakage = 0 (KPI-010)
- **Realized by:** 32 functional requirements (FR-ADMIN-010, FR-ADMIN-011, FR-ADMIN-013, FR-AUTH-006, FR-AUTH-007, FR-AUTH-008, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-029 — Free launch and plan readiness

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 (entitlements P1) | Derived | BCAP-17 | BO-006 | A8, E1.1, E1.2, E1.3, E1.4, E1.5, E2.1, E2.2, E2.3, E2.4, E2.5, E2.6, RD-E01, RD-E02 | BR-E001 to BR-E006, BR-E012 | OI-045 |

- **Business need:** Adoption first, sustainable monetization later.
- **Description:** All MVP features free with configurable limits, mandatory attribution, no commission, no billing; entitlement model ready for future plans.
- **Business value:** Low adoption barrier; future revenue path.
- **Stakeholders:** Product owner, store owners
- **Success measure:** Limits changeable without code change
- **Realized by:** 15 functional requirements (FR-ADMIN-008, FR-ADMIN-009, FR-ADMIN-017, FR-CAT-006, FR-CAT-007, FR-CAT-012, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-030 — Khmer and English from launch

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | BCAP-05 | BO-001 | C1.5, E4.5 | — | — |

- **Business need:** The market uses Khmer and English.
- **Description:** All interfaces, notifications and messages in both languages; bilingual content with fallback.
- **Business value:** Accessibility to the whole market.
- **Stakeholders:** All
- **Success measure:** 0 untranslated strings (NFR-USE-003)
- **Realized by:** 12 functional requirements (FR-CAT-013, FR-LOC-001, FR-LOC-002, FR-LOC-003, FR-LOC-004, FR-LOC-005, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-031 — Commercial safety gate

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | BCAP-16 | BO-007 | E4.1, D4.1, D4.2, D4.5, D4.7, E3.4, RD-E11, RD-E14 | — | OI-019, RISK-031 to RISK-039 |

- **Business need:** Real paid orders must not start before protections exist.
- **Description:** Cancellation, reservation release, reconciliation, refunds, returns, support, disclosures, privacy, seller contact and incident recovery must be operational before real paid orders.
- **Business value:** Prevents harm in the pilot.
- **Stakeholders:** Product owner, all
- **Success measure:** All G-01 to G-10 passed with evidence before the first real paid order
- **Realized by:** 17 functional requirements (FR-CHK-014, FR-GOV-003, FR-GOV-004, FR-GOV-007, FR-GOV-009, FR-INV-007, …); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

### BREQ-032 — Pilot measurement

| Priority | Classification | Capability | Objective | Source decisions | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | BCAP-16 | BO-001 | E4.7, E4.2, RD-E12, RD-E13 | — | — |

- **Business need:** Pilot success must be measured honestly.
- **Description:** The product records the events needed for the KPIs and excludes test orders.
- **Business value:** Evidence-based beta decision.
- **Stakeholders:** Product owner
- **Success measure:** Every system-measured KPI computable from recorded events
- **Realized by:** 3 functional requirements (FR-GOV-005, FR-GOV-006, FR-ORDER-019); full list in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md#3-business-requirements-to-functional-requirements).

## 6. Scope and exclusions

| Release | Content | Readiness meaning |
|---|---|---|
| **P0 — Core pilot** | Everything listed in [Product Scope §4](../00-discovery/PRODUCT_SCOPE.md#4-p0--core-pilot-release), plus the operational protections of the **commercial safety gate** ([Product Scope §5](../00-discovery/PRODUCT_SCOPE.md#5-p0-commercial-safety-gate)) | **Pilot readiness:** P0 accepted *and* G-01 to G-10 passed with evidence (FR-GOV-007). Real paid orders are blocked until then. |
| **P1 — Complete MVP** | [Product Scope §6](../00-discovery/PRODUCT_SCOPE.md#6-p1--complete-mvp-commercial-release): bulk and spreadsheet operations, external sales, low-stock alerts, discounts, cost prices, analytics, customer directory, reorder, dedicated cancellation/return/refund/complaint interfaces, receipts, ownership transfer, exports, entitlement readiness | **MVP completion:** P0 and P1 accepted; required for commercial launch. |
| **P2 — Future** | [Product Scope §7](../00-discovery/PRODUCT_SCOPE.md#7-p2--future-releases-out-of-mvp-scope) — including employee management, branded bots, subscription billing, automated KHQR verification, marketplace, multi-location inventory, courier integration, delivery OTP, reviews | Out of scope; recorded as *Deferred* requirements only to make boundaries explicit. |

Safety-critical behavior (cancellation, reservation release, reconciliation, refunds, returns, support) is **P0** even where its dedicated management screen is P1.

## 7. Constraints and assumptions

| Type | Constraint or assumption | Reference |
|---|---|---|
| Commercial | Free during pilot and early adoption; no commission; no billing in MVP; limits configurable | E1.1, E1.3, E1.4, E2.1–E2.5 |
| Commercial | Demand and willingness to pay are unvalidated | ASM-001, ASM-007, RISK-001, RISK-004 |
| Operational | Seller verification and support procedures not yet defined | OI-004, OI-013 |
| Operational | Sellers manage delivery; TeleCart integrates no couriers | A7, D3.4 |
| Legal | All legal and regulatory obligations require qualified Cambodian review before real paid orders | RISK-031 to RISK-040, OI-019 |
| Security | Owner-only roles; strict tenant isolation; server-side identity validation | B6, B15, SP-01 to SP-23 |
| Telegram | Single platform dependency; bot messaging limited by Telegram permissions; client differences | RISK-008 to RISK-013, OI-007 |
| Payment provider | No Bakong, KHQR or bank API access; manual verification only | D2.3, RISK-021, RISK-022 |
| Repository | Repository temporarily public; nothing confidential committed | E5.2-A1, RISK-056 |

## 8. Business acceptance conditions

These conditions define how the delivered product will be judged. **None has been met yet.**

| ID | Condition | Evidence required | Related |
|---|---|---|---|
| BAC-01 | 10 sellers onboarded into the pilot with published stores | Pilot roster and store records | KPI-001 |
| BAC-02 | Median onboarding time excluding verification review under 10 minutes | Event timestamps | KPI-002 |
| BAC-03 | At least 70% of registered pilot sellers activated | Activation report | KPI-003 |
| BAC-04 | 100 successful real pilot orders | Order records excluding test orders | KPI-004 |
| BAC-05 | Weekly active seller rate at least 60% over the observation window | Weekly reports | KPI-005 |
| BAC-06 | Repetitive order-related messages reduced by at least 50% against baseline | Message sampling | KPI-006 |
| BAC-07 | Checkout API success rate at least 99%; 0 duplicate orders; 0 overselling; 0 cross-store leakage from system errors | Metrics and incident log | KPI-007 to KPI-010 |
| BAC-08 | Pilot availability at least 99.5% | Uptime monitoring | KPI-011 |
| BAC-09 | Seller satisfaction at least 4 out of 5 | Survey | KPI-012 |
| BAC-10 | All commercial safety gate items G-01 to G-10 passed with evidence before the first real paid order | FR-GOV-007 checklist | BREQ-031 |
| BAC-11 | 0 online-payment orders dispatched or collected without verified payment | Order and payment records | BREQ-018, BREQ-020 |
| BAC-12 | All P0 functional requirements accepted before pilot; all P1 before commercial launch | Acceptance test reports | MVP Roadmap §6, §8 |

## Revision under Checkpoint L (2026-12-19)

Business requirements are unchanged in intent. Their realization changes: sellers operate inside Telegram (RD-L01, RD-L02), with new functional requirements FR-AUTH-020 to FR-AUTH-026, FR-ONB-011, FR-STORE-023 to FR-STORE-026, FR-CAT-020, FR-CAT-021, FR-ADMIN-020 to FR-ADMIN-022 and FR-GOV-010 tracing to the same business requirements as the requirements they extend (see the traceability report).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-002 | Initial draft. |
| 1.1.0 | 2026-12-17 | TASK-003 | Updated for the 60 approved review decisions RD-A01 to RD-E15; changes listed in the [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md). |
| 1.2.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions RD-F01 to RD-F08 and audit remediation (PROMPT-003.1); changes listed in the [Review Resolution Matrix §8](REVIEW_RESOLUTION_MATRIX.md#8-task-004-changes). |
| 1.3.0 | 2026-12-19 | TASK-011 | Checkpoint L note: Telegram-first seller operation and release labels. |
