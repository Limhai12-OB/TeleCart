# TeleCart — Business Decisions Register

| Attribute | Value |
|---|---|
| Document ID | TC-DISC-008 |
| Version | 1.5.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-23 |
| Source | Product owner decisions confirmed at Checkpoints A–E (PROMPT-001, TASK-001) |
| Related documents | [Product Scope](PRODUCT_SCOPE.md), [Business Policies](BUSINESS_POLICIES.md), [Risks and Assumptions](RISKS_AND_ASSUMPTIONS.md), [Documentation Index](../DOCUMENTATION_INDEX.md) |

---

## 1. Purpose and authority

This register records every business decision confirmed by the product owner at Checkpoints A to E. It is the **authoritative business input** for all later requirements, design, architecture, implementation and testing work.

- **Decision status:** every decision in this register is **Approved** by the product owner as a business input. Decision E5.2 carries an approved amendment (E5.2-A1, see §10); its original wording is preserved.
- **Document status:** this document itself is *Draft — Pending Product Owner Review*. Review confirms that the decisions were transcribed correctly; it does not reopen them.
- **Identifiers:** original checkpoint identifiers (for example `A1`, `C2.3`, `E4.6`) are preserved exactly. In traceability references they are written with the `BD` prefix, for example `BD-C2.3`.
- **Rationale:** the "Inferred rationale" column is written by the documentation author to aid understanding. **It is not a statement made by the product owner** unless marked otherwise.
- **Release applicability:** where a decision is not named explicitly in the P0 / P1 / P2 lists of [Product Scope](PRODUCT_SCOPE.md), the release is marked *(proposed)* and must be confirmed during Phase 1.

### 1.1 Decision count

| Checkpoint | Groups | Decisions recorded |
|---|---|---|
| A — Business Foundation | A | 10 |
| B — Seller Onboarding, Ownership and Permissions | B | 15 |
| C — Product, Inventory and Commercial Policies | C1 (5), C2 (10), C3 (8) | 23 |
| D — Orders, Payments, Delivery and Refunds | D1 (8), D2 (8), D3 (7), D4 (7), D5 (5) | 35 |
| E — Monetization, MVP Scope and Success Metrics | E1 (5), E2 (6), E3 (5), E4 (7), E5 (5) | 28 |
| **Total** | | **111** |

> **OI-001 — decision count (resolved 2026-12-17).** The TASK-001 prompt stated that Checkpoint E contains 27 decisions and that there are 110 decisions in total, while the supplied tables contained 28 Checkpoint E identifiers (111 in total). Version 1.0.0 recorded this as open issue OI-001. In product owner resolution **D-02** (PROMPT-002), the product owner confirmed that **111 is the correct total**, with 28 decisions in Checkpoint E. No identifier was removed, merged or renumbered.

---

## 2. Mandatory MVP ownership clarification (owner-only MVP)

The product owner explicitly decided that **TeleCart initially focuses on owner-operated businesses.** This clarification applies to B6, B7, B11 and every document in this repository.

**MVP user roles:**

1. Platform administrator
2. Store owner
3. Customer

**Excluded from the MVP (deferred to P2):**

- Employee invitations
- Store manager accounts
- Inventory staff accounts
- Order staff accounts
- Finance staff accounts
- Custom employee roles
- Employee permission management
- Staff group order processing
- Employee approval workflows

Future role expansion may be acknowledged in design, but employee management **is not an MVP requirement**.

**Verification clarifications (approved inputs):**

- Phone and Telegram verification (B3) **is not proof of legal identity or of registered business legitimacy**, and must never be presented as such to customers.
- Ownership transfer (B12) requires identity verification **beyond** ordinary seller onboarding. The exact procedure is an open operational and legal decision (OI-005).

---

## 3. Checkpoint A — Business Foundation

| ID | Title | Confirmed decision | Inferred rationale | Release | Status | Related | Unresolved dependencies |
|---|---|---|---|---|---|---|---|
| A1 | Project name | Project name: TeleCart. | Establishes a working product identity. | Governance | Approved | E5.2 | Trademark, domain and bot username availability unverified (RISK-041 to RISK-043). |
| A2 | Initial market | Cambodia first, with international expansion later. | Focus validation on one market with known languages, currencies and payment habits. | P0 (Cambodia); international expansion P2 | Approved | C1.5, C3.2, D2.1, E4.5 | Cambodian legal and regulatory review (RISK-031 to RISK-040). |
| A3 | Platform model | Independent seller storefronts initially, centralized marketplace later. | Avoids early marketplace complexity (discovery, cross-seller trust, disputes). | P0 storefronts; marketplace P2 | Approved | D1.1, A10 | None for MVP. |
| A4 | Seller types | Support both individual sellers and businesses. | Matches the target segments, where many sellers are individuals. | P0 | Approved | B3, A6 | Seller registration and licensing obligations unverified (RISK-032). |
| A5 | Product categories | Support all permitted and operationally supported retail categories. | Avoids restricting adoption to one vertical. | P0 | Approved | C1.2, C3.7 | Prohibited and restricted product list not defined (OI-011). "Operationally supported" excludes digital products, services and other P2 product types. |
| A6 | Seller registration | Open seller registration with verification before store activation. | Low-friction sign-up while keeping a trust gate before selling. | P0 | Approved | B3, B4, B9 | Verification procedure details (OI-004). |
| A7 | Fulfillment model | Seller-managed delivery and customer pickup. | TeleCart does not operate logistics; sellers keep their existing delivery arrangements. | P0 | Approved | D3.1–D3.7 | Failed-delivery handling (OI-009). |
| A8 | Pricing model | Free initially, subscriptions later. | Removes adoption barriers during validation. | P0 free; subscription billing P2 | Approved | E1.1–E1.5 | Willingness to pay unvalidated (ASM-007). |
| A9 | Seller channels | Seller management through a web dashboard and Telegram Bot. | Dashboard for full management; bot for speed and mobility. | P0 | Approved | B10, D5.3 | Bot messaging limits (RISK-010). |
| A10 | Payment settlement | Customer payments go directly to sellers. | Keeps TeleCart out of fund handling and associated regulatory scope. | P0 | Approved | D2.1–D2.8, D4.5 | Payment-related regulatory review (RISK-034). |

---

## 4. Checkpoint B — Seller Onboarding, Ownership and Permissions

| ID | Title | Confirmed decision | Inferred rationale | Release | Status | Related | Unresolved dependencies |
|---|---|---|---|---|---|---|---|
| B1 | Seller authentication | Seller authentication supports Telegram authentication and email-based login. | Telegram is natural for the audience; email gives an independent recovery path. | P0 | Approved — amended (B1-A1) | B3, B10 | **Amended 2026-12-17 (B1-A1, RD-B01):** seller dashboard login is username and password only; the Telegram and email login methods in this row are superseded. Telegram identity remains required for seller verification; email is for recovery and security notices. Email provider (OI-031). |
| B2 | Customer authentication | Customer authentication uses Telegram identity automatically through the Mini App. | No separate customer sign-up. | P0 | Approved | B15, D1.3 | Identity data must be validated server-side. |
| B3 | Initial seller verification | Initial seller verification uses phone and Telegram account verification only. | Lightweight verification suitable for a pilot. | P0 | Approved | A6, B4, B9 | Phone verification method and provider (OI-004). Not proof of legal identity. |
| B4 | Verification review | Manual verification review initially, automation later. | Small pilot volume; human judgment at the start. | Manual P0; automation: **proposed P2** (not in the confirmed P2 list; OI-026) | Approved | B3, E4.2 | Review procedure and service targets (OI-004, OI-013). |
| B5 | Multiple stores | One seller account can own multiple independent stores. | Some sellers run several brands. | P0 | Approved | E2.1, B15 | — |
| B6 | Seller-side roles | Store owner is the only seller-side management role in MVP. | Owner-operated focus (§2). | P0 | Approved | B7, B11 | — |
| B7 | Employee invitations | Telegram employee invitations are deferred to a future release. | Owner-only MVP. | P2 | Approved | B6 | — |
| B8 | Store customization | Store customization includes logo, banner, description, colors, and contact information. | Lets sellers present a recognizable brand. | P0 | Approved | E2.6 | Image policies (OI-014). |
| B9 | Store publication | Store publication requires successful verification and completion of required store setup. | Prevents incomplete or unverified stores from selling. | P0 | Approved | A6, B3 | Definition of "required store setup" to be specified in Phase 1. |
| B10 | Bot model | One centralized TeleCart Bot initially, optional branded bots later. | Simpler operations and security for MVP. | Central bot P0; branded bots P2 | Approved | A9, D5.3 | Bot username availability (RISK-043). |
| B11 | Notification destination | Personal Telegram bot notifications initially; private staff groups deferred. | Owner-only MVP. | Personal P0; staff groups P2 | Approved | B6, D5.1 | — |
| B12 | Ownership transfer | Ownership transfer requires identity verification and administrator approval. | Store transfer is a high-risk operation (account takeover, fraud). | P1 | Approved | B14 | Identity verification procedure undefined (OI-005); legal review. |
| B13 | Pause and suspension | Sellers can pause their stores; administrators can suspend stores. | Gives sellers control and administrators enforcement. | P0 | Approved | C3.7, D4.7 | Treatment of in-progress orders on pause or suspension; closure process (OI-016). |
| B14 | Audit | Track sensitive business and administrative operations. | Accountability, dispute support and security investigation. | P0 | Approved | B12, C2.8 | Audit retention period (OI-008). |
| B15 | Customer identity | One TeleCart customer identity across stores, with store-isolated customer records. | Smooth customer experience without sharing data between stores. | P0 | Approved | B2, E3.2, E3.5 | — |

---

## 5. Checkpoint C — Product, Inventory and Commercial Policies

### 5.1 C1 — Product catalog

| ID | Title | Confirmed decision | Inferred rationale | Release | Status | Related | Unresolved dependencies |
|---|---|---|---|---|---|---|---|
| C1.1 | Categories | Seller-defined categories and subcategories. | Sellers organize catalogs their own way. | P0 | Approved | A3 | Maximum depth to be set in Phase 1. |
| C1.2 | Product types | Simple and variable physical products. | Covers the main retail cases (sizes, colors). | P0 | Approved | A5, C2.1 | Digital, subscription, bundle, pre-order and made-to-order products are P2. |
| C1.3 | Attributes | Seller-defined custom product attributes with predefined templates. | Speeds set-up for common categories while allowing flexibility. | P0 | Approved | C1.2 | Template catalog to be defined. |
| C1.4 | Images | Multiple product images with optional variant-specific images. | Visual selling is central for fashion and cosmetics. | P0 | Approved | E2.4 | Image storage and compression policy (OI-014). |
| C1.5 | Content languages | Support Khmer and English product content, with translation optional. | Bilingual market; sellers may write in one language only. | P0 | Approved | E4.5 | Fallback display rules when one language is missing. |

### 5.2 C2 — Inventory management

| ID | Title | Confirmed decision | Inferred rationale | Release | Status | Related | Unresolved dependencies |
|---|---|---|---|---|---|---|---|
| C2.1 | Inventory unit | Track inventory per SKU or product variant. | Stock differs by size and color. | P0 | Approved | C1.2, C2.2 | — |
| C2.2 | SKU generation | Automatically generate SKUs with optional manual customization. | Reduces set-up effort; supports sellers' existing codes. | P0 | Approved | C2.1 | SKU format to be specified. |
| C2.3 | Reservation | Reserve stock upon successful order submission. | Prevents overselling while the seller confirms. | P0 | Approved | C2.4, D1.5, D2.5 | Release timing on expiry (OI-002, OI-003). |
| C2.4 | Deduction | Deduct physical stock when dispatched or collected. | On-hand reflects goods physically in the store. | P0 | Approved | C2.3, D3.4 | Failed delivery return to stock (OI-009). |
| C2.5 | Out-of-stock visibility | Sellers configure out-of-stock product visibility. | Some sellers prefer to show sold-out items. | P0 (proposed) | Approved | C2.6 | — |
| C2.6 | Quantity visibility | Sellers configure exact stock quantity visibility. | Some sellers do not want to reveal stock levels. | P0 (proposed) | Approved | C2.5 | — |
| C2.7 | Low-stock thresholds | Configurable low-stock thresholds per SKU with store-level defaults. | Timely restocking. | P1 | Approved | D5.1 | — |
| C2.8 | External sales | Manually record external sales and stock adjustments. | Sellers also sell offline and on other channels. | Stock adjustments P0; external sales recording P1 | Approved | C2.1, B14 | Inventory accuracy depends on seller discipline (RISK-006). |
| C2.9 | Locations | One logical inventory location per store initially. | Simplicity for owner-operated businesses. | P0; multiple locations P2 | Approved | D3.5 | — |
| C2.10 | Import and export | CSV and Excel import, export, and bulk updates. | Sellers often already keep spreadsheets. | P1 | Approved | E3.3 | File validation rules. |

### 5.3 C3 — Pricing and commercial policies

| ID | Title | Confirmed decision | Inferred rationale | Release | Status | Related | Unresolved dependencies |
|---|---|---|---|---|---|---|---|
| C3.1 | Pricing | Base product price with optional variant-specific prices. | Variants can cost different amounts. | P0 (proposed) | Approved | C1.2 | — |
| C3.2 | Currency | Seller selects USD or KHR as primary store currency, with optional converted display. | Both currencies are commonly used in Cambodia. | Primary currency P0; converted display: **proposed P1** (OI-006) | Approved | D2.6 | Exchange-rate source, rounding and display policy (OI-006). |
| C3.3 | Cost price | Optional private cost price for estimated profit calculations. | Enables estimated gross profit insight. | P1 | Approved | E3.1 | — |
| C3.4 | Discounts | Basic product discounts and sale prices. | Common seller need. | P1 | Approved | — | Definition of "basic" (OI-020). Advanced promotions P2. |
| C3.5 | Reviews | No product reviews in MVP. | Moderation and trust complexity. | P2 | Approved | — | — |
| C3.6 | Product removal | Archive products with transaction history; allow deletion of unused drafts. | Preserves order history integrity. | P0 (proposed) | Approved | D1.7 | — |
| C3.7 | Restricted products | Prohibited and restricted product policy with administrator enforcement. | Legal and reputational protection. | P0 | Approved | A5, B13 | Policy content requires legal review (OI-011, RISK-038). |
| C3.8 | Advanced inventory | Defer barcode, batch, and expiration tracking to advanced inventory releases. | Not needed by the initial ideal customer. | P2 | Approved | C2.1 | — |

---

## 6. Checkpoint D — Orders, Payments, Delivery and Refunds

### 6.1 D1 — Shopping and order management

| ID | Title | Confirmed decision | Inferred rationale | Release | Status | Related | Unresolved dependencies |
|---|---|---|---|---|---|---|---|
| D1.1 | Cart scope | Independent shopping cart per store. | Consistent with independent storefronts (A3). | P0; multi-store carts P2 | Approved | A3 | — |
| D1.2 | Persistent carts | Save shopping carts across sessions. | Customers browse in several sessions. | P0 | Approved | D1.1 | Cart retention period (OI-008). |
| D1.3 | Checkout requirements | Checkout requires Telegram identity and contact phone; delivery requires an address. | Seller needs a way to reach and deliver to the customer. | P0 | Approved | B2, D3.3 | — |
| D1.4 | Order acceptance | Manual seller acceptance initially, optional automatic acceptance later. | Sellers verify stock and feasibility before committing. | Manual P0; automatic P2 | Approved | D1.5 | — |
| D1.5 | Confirmation deadline | Configurable seller confirmation deadline, default 24 hours. | Customers should not wait indefinitely. | P0 (proposed) | Approved | C2.3 | Outcome when the deadline passes (OI-002). |
| D1.6 | No order editing | No submitted order editing; cancel and create a new order. | Keeps orders, reservations and payments simple and auditable. | P0 | Approved | D4.1, D4.2 | — |
| D1.7 | Order history | Complete order history for customers and sellers, subject to retention policies. | Transparency and record keeping. | P0 | Approved | E3.4 | Retention periods (OI-008). |
| D1.8 | Reorder | Allow customers to reorder available products from previous orders. | Convenience for repeat purchases. | P1 | Approved | D1.7 | — |

### 6.2 D2 — Payment management

| ID | Title | Confirmed decision | Inferred rationale | Release | Status | Related | Unresolved dependencies |
|---|---|---|---|---|---|---|---|
| D2.1 | Payment methods | Support KHQR, cash on delivery or pickup, and bank transfer. | Payment methods commonly used by the target sellers. | P0 | Approved | A10 | — |
| D2.2 | Payment timing | Online payment occurs after seller confirmation. | Customers pay only once the seller has accepted the order. | P0 | Approved | D1.4 | — |
| D2.3 | KHQR verification | Manual KHQR verification initially, automatic verification later. | Automated verification depends on unconfirmed provider access. | Manual P0; automatic P2 | Approved | D2.6 | Bakong / KHQR API access and authority for independent sellers unconfirmed (RISK-021, RISK-022). |
| D2.4 | Enabled methods | Sellers configure enabled payment methods. | Not all sellers accept all methods. | P0 | Approved | D2.1 | — |
| D2.5 | Payment deadline | Configurable online payment deadline, default 30 minutes after confirmation. | Limits how long stock stays reserved. | P0 | Approved | C2.3 | Expiry and reconciliation handling (OI-003). |
| D2.6 | Seller verification of funds | Sellers verify actual receipt of funds before approving payment. | Screenshots can be fake; only the seller can see their account. | P0 | Approved | D2.3 | — |
| D2.7 | Summaries and receipts | Digital order summaries and verified payment receipts. | Customer record and trust. | Order summaries P0 (proposed); payment receipts P1 | Approved | D2.6 | Tax and invoicing obligations (RISK-035). Receipts are not tax invoices unless legally reviewed. |
| D2.8 | Full payment only | Full payment only; defer deposits and installments. | Simplicity. | P0; deposits and installments P2 | Approved | — | — |

### 6.3 D3 — Delivery and fulfillment

| ID | Title | Confirmed decision | Inferred rationale | Release | Status | Related | Unresolved dependencies |
|---|---|---|---|---|---|---|---|
| D3.1 | Fulfillment options | Sellers enable delivery, pickup, or both. | Matches seller practices. | P0 | Approved | A7 | — |
| D3.2 | Delivery zones | Seller-defined delivery zones and fees. | Fees differ by area. | P0 | Approved | D3.1 | — |
| D3.3 | Address | Text delivery address with optional map pin and delivery instructions. | Addresses in the market are often informal. | P0 | Approved | D1.3 | Map provider (architecture phase). |
| D3.4 | Delivery management | Seller-managed delivery with manual status updates. | No courier integration in MVP. | P0; courier integrations P2 | Approved | A7 | — |
| D3.5 | Pickup location | One pickup location per store. | Consistent with one inventory location (C2.9). | P0 | Approved | C2.9 | — |
| D3.6 | Fulfillment confirmation | Seller confirms fulfillment initially, optional OTP later. | Simplicity for MVP. | Seller confirmation P0; OTP P2 | Approved | D3.4 | — |
| D3.7 | Estimates | Estimated delivery periods and pickup instructions. | Sets customer expectations. | P0 (proposed) | Approved | D3.2 | — |

### 6.4 D4 — Cancellation, returns and refunds

| ID | Title | Confirmed decision | Inferred rationale | Release | Status | Related | Unresolved dependencies |
|---|---|---|---|---|---|---|---|
| D4.1 | Early cancellation | Customers can cancel automatically before seller confirmation. | Nothing has been committed yet. | P0 (commercial safety gate) | Approved | C2.3 | — |
| D4.2 | Cancellation requests | After confirmation, customers submit cancellation requests for seller review before dispatch or pickup. | The seller may already have prepared the order or received payment. | P0 handling (safety gate); dedicated interface P1 | Approved | D4.5 | Refund handling when payment was already verified (OI-017). |
| D4.3 | Return requests | Basic return requests and seller review. | Customer protection with seller control. | P0 handling (safety gate); dedicated interface P1 | Approved | D4.4, D4.6 | — |
| D4.4 | Return policies | Seller-defined return policies within platform and applicable legal requirements. | Sellers differ; law sets the floor. | P0 (safety gate) | Approved | D4.3 | Platform minimums and legal requirements (OI-021, RISK-033). |
| D4.5 | Refunds | Sellers process refunds directly; TeleCart tracks and records them. | Consistent with direct-to-seller payments (A10). | P0 handling (safety gate); refund tracking interface P1 | Approved | A10 | Seller refund failures (RISK-020). |
| D4.6 | Return inspection | Sellers inspect returned products before restoring sellable inventory. | Damaged goods must not be resold. | P0 (safety gate) | Approved | C2.1 | — |
| D4.7 | Support and complaints | Basic platform support and complaint reporting. | Trust and safety. | P0 procedures (safety gate); complaint interface P1 | Approved | E4.4 | Support response targets (OI-013). |

### 6.5 D5 — Notifications and communication

| ID | Title | Confirmed decision | Inferred rationale | Release | Status | Related | Unresolved dependencies |
|---|---|---|---|---|---|---|---|
| D5.1 | Seller notifications | Seller notifications for new orders, payment submissions, cancellations, returns, and stock alerts. | Sellers act quickly without watching the dashboard. | P0; low-stock alerts P1 | Approved | B11, C2.7 | — |
| D5.2 | Customer notifications | Customer notifications for order confirmation, payment, and fulfillment updates. | Reduces "where is my order" messages. | P0 | Approved | D5.5 | Bot may message a customer only where Telegram permission exists (OI-007). |
| D5.3 | Bot actions | Sellers can accept, reject, and update fulfillment status directly through the Telegram Bot. | Speed and mobility. | P0 | Approved — amended (D5.3-A1) | A9, B10 | Callback authorization and replay protection. **Amended 2026-12-23 (D5.3-A1, RD-P03):** for the MVP the bot offers only a View order action; accepting, rejecting and fulfillment updates happen in the authenticated Seller Mini App. The direct bot actions in this row are superseded for the MVP. |
| D5.4 | Direct communication | Direct Telegram communication using configured contact details. | Sellers and customers already talk on Telegram; no internal messaging in MVP. | P0 (proposed) | Approved | B8 | Internal messaging is P2. |
| D5.5 | Reliability | Automatic notification retry, delivery logs, and dashboard fallback. | Notifications can fail; transactions must not depend on them. | P0 (proposed) | Approved | D5.1, D5.2 | Retry policy parameters. |

---

## 7. Checkpoint E — Monetization, MVP Scope and Success Metrics

### 7.1 E1 — Monetization and commercial strategy

| ID | Title | Confirmed decision | Inferred rationale | Release | Status | Related | Unresolved dependencies |
|---|---|---|---|---|---|---|---|
| E1.1 | Free pilot | Completely free during pilot and early adoption. | Lowers adoption barriers during validation. | P0 / P1 | Approved | A8 | Free-tier cost sustainability (RISK-007). |
| E1.2 | Future subscriptions | Future monthly and annual subscriptions. | Sustainable recurring revenue. | P2 | Approved | E1.4 | Pricing unvalidated (ASM-007). |
| E1.3 | No commission | No TeleCart transaction commission initially. | Consistent with direct-to-seller payments. | P0 / P1 | Approved | A10 | — |
| E1.4 | Entitlement readiness | Prepare plan and feature entitlement architecture without implementing billing. | Allows later plans without redesign. | P1 | Approved | E1.2, E2.1–E2.4 | — |
| E1.5 | Permanent free plan | Maintain a permanent basic free plan. | Keeps an entry point for small sellers. | Commitment applies from launch (all MVP features are free, E1.1); free-plan entitlement definition **proposed P1** with E1.4; plan limits and pricing P2 (OI-027) | Approved | E1.2 | Free-plan limits to be decided. |

### 7.2 E2 — Platform limits and operating policies

| ID | Title | Confirmed decision | Inferred rationale | Release | Status | Related | Unresolved dependencies |
|---|---|---|---|---|---|---|---|
| E2.1 | Store limit | Configurable store limit, default 3 stores per seller. | Abuse protection and cost control. | P0 | Approved | B5 | — |
| E2.2 | Product limit | Configurable product limit, default 500 products per store. | Covers the ideal customer profile. | P0 | Approved | — | Whether archived products count (Phase 1). |
| E2.3 | Variant limit | Configurable variant limit, default 100 variants per product. | Prevents combinatorial explosion. | P0 | Approved | C1.2 | — |
| E2.4 | Image limit | Configurable image limit, default 10 images per product, with compression. | Storage and bandwidth cost control. | P0 | Approved | C1.4 | Compression and storage policy (OI-014). |
| E2.5 | No order quota | No commercial order quota during pilot, with technical abuse protection. | Do not limit sellers' business during pilot. | P0 | Approved | — | Rate-limit thresholds (OI-015). |
| E2.6 | Attribution | Mandatory Powered by TeleCart attribution initially. | Organic awareness. | P0 | Approved | B8 | — |

### 7.3 E3 — Analytics and data management

| ID | Title | Confirmed decision | Inferred rationale | Release | Status | Related | Unresolved dependencies |
|---|---|---|---|---|---|---|---|
| E3.1 | Analytics | Basic sales, order, product, inventory, and estimated gross profit analytics. | Helps sellers understand their business. | P1 | Approved | C3.3 | Estimated profit is not accounting profit. |
| E3.2 | Customer directory | Store-specific customer directory and purchase history. | Repeat business. | P1 | Approved | B15, E3.5 | — |
| E3.3 | Exports | CSV and Excel exports for authorized store owners. | Seller data portability. | P1 | Approved | C2.10 | Export audit and protection. |
| E3.4 | Retention | Defined data retention and deletion policies subject to legal requirements. | Privacy and legal compliance. | P0 (privacy procedures, safety gate) | Approved | D1.7, B14 | Retention periods and legal basis (OI-008, RISK-036, RISK-037). |
| E3.5 | Data isolation | Store-isolated customer records and access restricted to necessary information. | Privacy and trust. | P0 | Approved | B15 | — |

### 7.4 E4 — Launch and support strategy

| ID | Title | Confirmed decision | Inferred rationale | Release | Status | Related | Unresolved dependencies |
|---|---|---|---|---|---|---|---|
| E4.1 | Launch stages | Private pilot, controlled public beta, then commercial launch. | Staged risk exposure. | Governance | Approved | E4.6 | Readiness criteria ([MVP Roadmap](MVP_ROADMAP.md)). |
| E4.2 | Pilot size | Initial pilot of 10 sellers. | Manageable support and learning. | Governance | Approved | KPI-001 | Pilot period (OI-012). |
| E4.3 | Acquisition | Direct outreach to local online sellers. | Hands-on learning with early users. | Governance | Approved | — | — |
| E4.4 | Support | Telegram support and basic help documentation. | Support where users already are. | P0 | Approved | D4.7 | Response targets (OI-013). |
| E4.5 | Languages | Khmer and English from launch. | Local and English-speaking users. | P0 | Approved | C1.5 | Translation quality review. |
| E4.6 | Release priorities | P0 core pilot, P1 complete MVP, P2 future releases. | Phased delivery. | Governance | Approved | — | — |
| E4.7 | KPIs | Use proposed adoption, transaction, reliability, and satisfaction KPIs as initial targets. | Measurable success. | Governance | Approved | [Success Metrics](SUCCESS_METRICS.md) | Measurement windows (OI-012). |

### 7.5 E5 — Development and project governance

| ID | Title | Confirmed decision | Inferred rationale | Release | Status | Related | Unresolved dependencies |
|---|---|---|---|---|---|---|---|
| E5.1 | Method | Documentation-first with phased implementation and acceptance criteria. | Reduces rework; supports AI-assisted development. | Governance | Approved | E5.5 | — |
| E5.2 | Repository | *Original (2026-12-16):* Private repository initially. **Amended 2026-12-17 (E5.2-A1):** the repository may remain temporarily public during development; it remains proprietary and unlicensed. See §10. | Original: protects proprietary work. Amendment rationale not stated by the product owner. | Governance | Approved — amended | E5.3 | Visibility to be reassessed before commercial deployment; public exposure risk (RISK-056). |
| E5.3 | Licensing | Proprietary platform using selected open-source components. | Speed with ownership. | Governance | Approved | — | Open-source license compliance (RISK-040). |
| E5.4 | Environments | Local development, staging, and production environments. | Safe release process. | Governance | Approved | — | Infrastructure provider (RISK-052). |
| E5.5 | AI-assisted delivery | AI coding-agent prompts, milestone verification, testing, and Git commits. | Controlled, verifiable delivery. | Governance | Approved | [AGENTS.md](../../AGENTS.md) | — |

---

## 8. Cross-cutting principles confirmed with the decisions

The following principles were supplied together with the checkpoint decisions and are treated as **approved business inputs**:

| Area | Principle |
|---|---|
| Inventory | Available quantity = On-hand quantity − Reserved quantity. Every sellable product has at least one SKU; a simple product may use a default sellable variant. Reservation and deduction are transactionally consistent. Adjustments must not invalidate existing reservations without an explicit exception process. Overselling and negative available quantity are prevented. Inventory history remains auditable. |
| Transactions | Order, payment, fulfillment, cancellation request, return request and refund record have separate lifecycles; they are not combined into one status field. |
| Payments | Cash may be collected on delivery or pickup. Online payments must be verified before dispatch or collection. TeleCart does not hold, pool, escrow or control customer funds in the MVP. Screenshots are evidence, not proof of settlement. Verification checks amount, currency, recipient, reference where available, and duplicate use. Payment expiry does not assume that no payment occurred. |
| Verification | Phone and Telegram verification is not proof of legal identity or business legitimacy. |

These principles are elaborated in [Business Overview](BUSINESS_OVERVIEW.md) and [Business Policies](BUSINESS_POLICIES.md).

## 9. Change control

Confirmed decisions may only be changed by the product owner. A change is recorded by:

1. Adding a change note to the affected decision row (the original text is kept and marked as superseded).
2. Recording the change in [CHANGELOG](../CHANGELOG.md).
3. Updating every dependent document and traceability reference.

## 10. Decision amendments

Amendments are recorded here; the original decision text stays in the register.

| Amendment ID | Decision | Date | Source | Amendment | Conditions |
|---|---|---|---|---|---|
| E5.2-A1 | E5.2 — Private repository initially | 2026-12-17 | Product owner resolution D-01 (PROMPT-002), responding to audit finding C-1 (PROMPT-001.1) | TeleCart may remain **temporarily public** during development. | (1) TeleCart remains proprietary software; public visibility grants no license and no open-source license may be added without explicit approval. (2) Never commit credentials, API keys, access tokens or secrets; production customer or seller data; confidential operational information; or private banking information. (3) Repository visibility must be reassessed before commercial deployment. (4) Content that has been public may remain in third-party copies even if visibility later changes. (5) Agents must not change GitHub repository visibility. Risks are recorded as RISK-056. |
| B1-A1 | B1 — Seller authentication | 2026-12-17 | Product owner review decision RD-B01 (PROMPT-003) | Seller dashboard authentication uses **username and password only**. Telegram login, email one-time code and magic-link login are not seller login methods. | Customers keep validated Telegram identity; administrators use controlled provisioning and mandatory MFA (RD-B10); sellers still verify Telegram identity (RD-B05); email is for recovery and security notices (RD-D13). |
| B1-A2 | B1 — Seller authentication | 2026-12-19 | Product owner decision PR-01 (RD-L01, PROMPT-011) | Sellers can create an account and sign in inside Telegram through an explicit, verified link between their Telegram user and a seller account; a recovery email is required before publication; username and password remain for the optional seller website and for sensitive operations; payment-detail changes require additional authentication. B1-A1 remains in force for the website login. | Telegram-first selling without weakening recovery or payment safeguards. |
| D5.3-A1 | D5.3 — Bot actions | 2026-12-23 | Product owner decision 3, PROMPT-014B.3 (RD-P03) | For the MVP, seller order notifications carry only a secure **View order** action. Accept, reject, payment confirmation and fulfillment updates are not offered as bot buttons; they happen in the authenticated Seller Mini App, still inside Telegram. | Server-side authorization on opening the order; durable notifications with retries and audit; may be revisited after the MVP by the owner. |

## 11. Product owner resolutions referenced

| ID | Date | Resolution |
|---|---|---|
| D-01 | 2026-12-17 | Repository may remain temporarily public during development (amendment E5.2-A1). |
| D-02 | 2026-12-17 | The confirmed decision count is 111 (A 10, B 15, C 23, D 35, E 28). |
| D-03 | 2026-12-17 | All 12 KPI targets are retained, subject to wording verification ([Success Metrics §2.1](SUCCESS_METRICS.md#21-kpi-verification-v101)). |

## 12. Requirements review decisions (TASK-003)

On 2026-12-17 the product owner approved 60 review decisions, RD-A01 to RD-E15 (TASK-003), and 8 further decisions, RD-F01 to RD-F08 (TASK-004), recorded in the [Requirements Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md). They refine the decisions in this register without renumbering or removing any of the 111 records. Only one changes an earlier decision: B1, amended by B1-A1 (RD-B01). The others add detail, for example:

| Original decisions | Refined by |
|---|---|
| D1.5 confirmation deadline | RD-A01 automatic expiry |
| D2.5 payment deadline | RD-A02 reconciliation, escalation and late payment |
| D3.4 seller-managed delivery | RD-A03 failed delivery |
| B12, B13 store transfer and suspension | RD-B06, RD-B07, RD-B09 |
| C1.3, C1.4, C2.7, C3.2, C3.4 | RD-C01, RD-C09, RD-C03, RD-C04, RD-C05, RD-E03 |
| E1.x, E2.x, E3.x, E4.x | RD-E01 to RD-E14 |
| D2.6, D2.8, D3.4, D4.2, D4.5, B13, B14, E4.7 | Checkpoint F: RD-F01 to RD-F08 (PROMPT-004, approved 2026-12-17) |
| D3.5, D3.7, D3.4, D4.2, D4.4, D4.5, B1, B13, B14, D2.5, D2.6, D2.8, E2.1, E2.2, E5.1 | Checkpoint G: RD-G01 to RD-G10 (PROMPT-005, approved 2026-12-17; RD-G04 conditional) |
| D1.5, D2.5, D3.1, D3.2, D5.3 and related | Checkpoint O: RD-O01 to RD-O11 (PROMPT-014B.1, 2026-12-22); Checkpoint P: RD-P01 to RD-P05 (PROMPT-014B.3, 2026-12-23; D5.3 amended by D5.3-A1) |

## 13. Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-16 | TASK-001 | Initial register of 111 decision identifiers; count discrepancy recorded as OI-001. |
| 1.0.1 | 2026-12-17 | TASK-002 | OI-001 resolved (D-02: 111 confirmed). E5.2 amended (E5.2-A1). Proposed release assignments recorded for B4 automation, C3.2 converted display and E1.5 (audit finding L-3). |
| 1.1.0 | 2026-12-17 | TASK-003 | B1 amended by B1-A1 (RD-B01); §12 links the 60 review decisions; all 111 records preserved. |
| 1.2.0 | 2026-12-17 | TASK-004 | §12 links Checkpoint F decisions RD-F01 to RD-F08; all 111 records preserved. |
| 1.3.0 | 2026-12-17 | TASK-005 | §12 links Checkpoint G decisions RD-G01 to RD-G10; all 111 records preserved. |
| 1.4.0 | 2026-12-19 | TASK-011 | Amendment B1-A2 (Telegram-first seller authentication, RD-L01). |
| 1.5.0 | 2026-12-23 | TASK-014B.3 | Amendment D5.3-A1 (View order only in bot notifications for the MVP, RD-P03); §12 links Checkpoints O and P; all 111 records preserved. |
