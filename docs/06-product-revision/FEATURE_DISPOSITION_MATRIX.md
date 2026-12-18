# TeleCart — Feature Disposition Matrix (PROPOSED)

| Attribute | Value |
|---|---|
| Document ID | PRV-004 |
| Version | 0.1.0 |
| Status | **Proposed — not approved.** The approved baseline (Product Scope, Functional Requirements) is unchanged until the owner decides. |
| Last updated | 2026-12-18 |
| Task | TASK-010 (PROMPT-010) |
| Related documents | [Product Scope Revision](PRODUCT_SCOPE_REVISION.md), [Decision Register](PRODUCT_REVISION_DECISION_REGISTER.md), [Functional Requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md) |

Every one of the 336 functional requirements has one row; nothing is deleted. Release labels: **R1** first usable commercial release (pilot), **R1.1** shortly after, **R2** after the pilot, **R3** later (P2). Implementation status comes from IMP-007 to IMP-010. Owner approval is required (Y) for every change of priority or scope; KEEP and SIMPLIFY of presentation only (N) do not change an approved requirement.

## 1. Counts

| Disposition | Count |
|---|---|
| KEEP | 244 |
| SIMPLIFY | 35 |
| REDESIGN | 4 |
| DEFER | 44 |
| PROPOSE REMOVAL | 3 |
| ADD | 10 |
| OWNER DECISION REQUIRED | 5 |

Total existing functional requirements: 336 (including 2 superseded). Additions: 9.

Non-functional, data and integration requirements are assessed by group in the [Requirements Change Impact Assessment](REQUIREMENTS_CHANGE_IMPACT_ASSESSMENT.md): all security, privacy, integrity and performance requirements are KEEP.

## 2. Proposed additions

| ID | Feature | Revised priority | Dependencies | Security or legal | Reason |
|---|---|---|---|---|---|
| ADD-01 | Seller Telegram Mini App (seller workspace inside Telegram) | R1 | PR-01, PR-02 | Separate seller security context | Core of the revised promise: operate the store inside Telegram |
| ADD-02 | Telegram-native seller onboarding and account linking (validated Telegram identity bound to a seller account; recovery) | R1 | PR-01 | Account takeover risk; linking and recovery design | Removes the separate registration website from the first steps |
| ADD-03 | Guided store setup (name, link, logo, contact, payment, delivery in one flow) | R1 | UX audit | — | Replaces many tabs with one short flow |
| ADD-04 | Quick product creation (photo first, name, price, stock; details later) | R1 | PR-03 (upload spike) | Upload safety unchanged | Fastest path to the first product |
| ADD-05 | Store sharing tools (share to Telegram chats, copy link, QR code) | R1 | Bot API share capabilities | No private data in shared content | 'Share your link' is part of the promise |
| ADD-06 | Seller home with next steps and basic sales summary | R1 | Orders | Store-scoped data | One place that says what to do next |
| ADD-07 | Reversible product deactivation separate from permanent archive | R1 | PR-05 (OI-069) | Order history integrity | Lets sellers pause a product without losing it |
| ADD-08 | Minimum administrator screens: product moderation, business profile view with field privacy | R1 | OI-070 | Administrator data access, MFA | Needed for a safe pilot |
| ADD-09 | Product and setup KPI instrumentation (setup time, steps, completion inside Telegram) | R1 | FR-GOV-006 | Data minimization | Measures the revised success metrics |

## 3. Existing functional requirements

| ID | Feature | Current priority | Implementation | Benefit | Relevance | Revised priority | Disposition | Dependencies | Security / legal | Reason | Owner approval |
|---|---|---|---|---|---|---|---|---|---|---|---|
| FR-AUTH-001 | Seller registration with username and password | P0 | Implemented (IM1) | Secure access | High | R1 | OWNER DECISION REQUIRED | PR-01 | Authentication security | Username/password registration is approved (RD-B01) but conflicts with Telegram-first onboarding; keep for the web companion and recovery, not as the first step in Telegram | Y |
| FR-AUTH-002 | Recovery email registration and verification | P0 | Implemented (IM1) | Secure access | High | R1 | OWNER DECISION REQUIRED | PR-01 | Authentication security | Recovery email is an independent recovery path; Telegram-first onboarding may defer it until after the first store | Y |
| FR-AUTH-003 | Seller username and password login | P0 | Implemented (IM1) | Secure access | High | R1 | SIMPLIFY | PR-01 | Authentication security | Keep for the optional web dashboard; not needed for daily selling inside Telegram | Y |
| FR-AUTH-004 | Seller Telegram login | Superseded | Superseded (RD-B01) | Secure access | High | R1 | OWNER DECISION REQUIRED | PR-01 | Authentication security | Superseded by RD-B01; the revised vision needs seller sign-in from validated Telegram identity bound to a linked seller account | Y |
| FR-AUTH-005 | Customer identity through the Mini App | P0 | Implemented (IM1) | Secure access | High | R1 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | N |
| FR-AUTH-006 | Server-side Telegram identity validation | P0 | Implemented (IM1) | Secure access | High | R1 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | N |
| FR-AUTH-007 | Seller session management | P0 | Implemented (IM1) | Secure access | High | R1 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | N |
| FR-AUTH-008 | Session revocation on sensitive changes | P0 | Implemented (IM1) | Secure access | High | R1 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | N |
| FR-AUTH-009 | Password reset through verified recovery email | P0 | Implemented (IM1) | Secure access | High | R1 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | N |
| FR-AUTH-010 | Seller account restriction and security lockdown | P0 | Implemented (IM1) | Secure access | High | R1 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | N |
| FR-AUTH-011 | Telegram and email identity linking | Superseded | Superseded (RD-B01) | Secure access | High | R1 | OWNER DECISION REQUIRED | PR-01 | Authentication security | Superseded by RD-B01; account linking between Telegram identity and the seller account is needed for the seller Mini App | Y |
| FR-AUTH-012 | Server-side authorization boundaries | P0 | Implemented (IM1) | Secure access | High | R1 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | N |
| FR-AUTH-013 | Unique normalized usernames | P0 | Implemented (IM1) | Secure access | High | R1 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | N |
| FR-AUTH-014 | Secure password storage | P0 | Implemented (IM1) | Secure access | High | R1 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | N |
| FR-AUTH-015 | Secure password change | P0 | Implemented (IM1) | Secure access | High | R1 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | N |
| FR-AUTH-016 | Logout from all devices | P0 | Implemented (IM1) | Secure access | High | R1 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | N |
| FR-AUTH-017 | Recent re-authentication for sensitive operations | P0 | Implemented (IM1) | Secure access | High | R1 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | N |
| FR-AUTH-018 | Credential abuse protection | P0 | Implemented (IM1) | Secure access | High | R1 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | N |
| FR-AUTH-019 | Security notification emails | P0 | Implemented (IM1) | Secure access | High | R1 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | N |
| FR-ONB-001 | Phone number verification | P0 | Implemented (IM2) | Trusted sellers | High | R1 | SIMPLIFY | PR-01 | Identity data privacy | Phone by Telegram contact sharing (RD-K01) becomes one tap inside the seller Mini App | N |
| FR-ONB-002 | Telegram account verification | P0 | Implemented (IM2) | Trusted sellers | High | R1 | SIMPLIFY | PR-01 | Identity data privacy | When the seller starts inside Telegram, the Telegram account is already validated; the deep-link step disappears | Y |
| FR-ONB-003 | Verification status | P0 | Implemented (IM2) | Trusted sellers | High | R1 | KEEP | PR-01 | Identity data privacy | Verification stays; inside Telegram it becomes one guided step | N |
| FR-ONB-004 | Manual verification review | P0 | Implemented (IM2) | Trusted sellers | High | R1 | KEEP | PR-01 | Identity data privacy | Verification stays; inside Telegram it becomes one guided step | N |
| FR-ONB-005 | Resubmission after rejection | P0 | Implemented (IM2) | Trusted sellers | High | R1 | KEEP | PR-01 | Identity data privacy | Verification stays; inside Telegram it becomes one guided step | N |
| FR-ONB-006 | Store preparation before verification | P0 | Implemented (IM2) | Trusted sellers | High | R1 | KEEP | PR-01 | Identity data privacy | Verification stays; inside Telegram it becomes one guided step | N |
| FR-ONB-007 | Selling blocked until verification | P0 | Implemented (IM2) | Trusted sellers | High | R1 | KEEP | PR-01 | Identity data privacy | Verification stays; inside Telegram it becomes one guided step | N |
| FR-ONB-008 | Verification wording | P0 | Implemented (IM2) | Trusted sellers | High | R1 | KEEP | PR-01 | Identity data privacy | Verification stays; inside Telegram it becomes one guided step | N |
| FR-ONB-009 | Verification data confidentiality | P0 | Implemented (IM2) | Trusted sellers | High | R1 | KEEP | PR-01 | Identity data privacy | Verification stays; inside Telegram it becomes one guided step | N |
| FR-ONB-010 | Verification scope statement | P0 | Implemented (IM2) | Trusted sellers | High | R1 | KEEP | PR-01 | Identity data privacy | Verification stays; inside Telegram it becomes one guided step | N |
| FR-STORE-001 | Create store | P0 | Implemented (IM2/IM3) | Own online store | High | R1 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | N |
| FR-STORE-002 | Store limit per seller | P0 | Implemented (IM2/IM3) | Own online store | High | R1 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | N |
| FR-STORE-003 | Unique store identifier | P0 | Implemented (IM2/IM3) | Own online store | High | R1 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | N |
| FR-STORE-004 | Storefront slug | P0 | Implemented (IM2/IM3) | Own online store | High | R1 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | N |
| FR-STORE-005 | Store logo and banner | P0 | Implemented (IM2/IM3) | Own online store | High | R1 | SIMPLIFY | — | Tenant isolation | Logo first; banner optional and later (progressive disclosure) | N |
| FR-STORE-006 | Store description | P0 | Implemented (IM2/IM3) | Own online store | High | R1 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | N |
| FR-STORE-007 | Store theme colors | P0 | Implemented (IM2/IM3) | Own online store | High | R1 | SIMPLIFY | — | Tenant isolation | Theme colour hidden under advanced settings with a good default | N |
| FR-STORE-008 | Store contact information | P0 | Implemented (IM2/IM3) | Own online store | High | R1 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | N |
| FR-STORE-009 | Required store setup | P0 | Implemented (IM2/IM3) | Own online store | High | R1 | REDESIGN | — | Tenant isolation | Show setup as a short guided checklist with plain language; keep every gate, including OI-019 | N |
| FR-STORE-010 | Publish store | P0 | Implemented (IM2/IM3) | Own online store | High | R1 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | N |
| FR-STORE-011 | Telegram storefront link | P0 | Implemented (IM2/IM3) | Own online store | High | R1 | REDESIGN | — | Tenant isolation | Make sharing a first-class action (share to chats, copy, QR) | N |
| FR-STORE-012 | Pause and resume store | P0 | Implemented (IM2/IM3) | Own online store | High | R1 | KEEP | — | Tenant isolation | Keep, but under store settings rather than the main flow | N |
| FR-STORE-013 | Suspended store behavior | P0 | Implemented (IM2/IM3) | Own online store | High | R1 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | N |
| FR-STORE-014 | Close store (Closing and Closed) | P0 | Implemented (IM2/IM3) | Own online store | High | R1 | KEEP | — | Tenant isolation | Keep closure with its safeguards under advanced settings | N |
| FR-STORE-015 | Request ownership transfer | P1 | Not started | Own online store | High | R3 | DEFER | — | Tenant isolation | Ownership transfer is rare and complex | Y |
| FR-STORE-016 | Approve ownership transfer | P1 | Not started | Own online store | High | R3 | DEFER | — | Tenant isolation | Ownership transfer is rare and complex | Y |
| FR-STORE-017 | Single owner invariant | P0 | Implemented (IM2/IM3) | Own online store | High | R1 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | N |
| FR-STORE-018 | Store configuration | P0 | Implemented (IM2/IM3) | Own online store | High | R1 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | N |
| FR-STORE-019 | Store lifecycle states | P0 | Implemented (IM2/IM3) | Own online store | High | R1 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | N |
| FR-STORE-020 | Slug redirect and non-reuse | P0 | Implemented (IM2/IM3) | Own online store | High | R1 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | N |
| FR-STORE-021 | Cancel store closure | P0 | Implemented (IM2/IM3) | Own online store | High | R1 | KEEP | — | Tenant isolation | Keep under advanced settings | N |
| FR-STORE-022 | Controlled closure of Draft stores | P0 | Implemented (IM2/IM3) | Own online store | High | R1 | KEEP | — | Tenant isolation | Keep under advanced settings | N |
| FR-CAT-001 | Categories and subcategories | P0 | Implemented (IM3) | Products to sell | High | R1 | KEEP | — | Tenant isolation | Core of the promise: add products | N |
| FR-CAT-002 | Simple product | P0 | Implemented (IM3) | Products to sell | High | R1 | KEEP | — | Tenant isolation | Core of the promise: add products | N |
| FR-CAT-003 | Variable product and variants | P0 | Implemented (IM3) | Products to sell | High | R1 | KEEP | — | Tenant isolation | Core of the promise: add products | N |
| FR-CAT-004 | Custom attributes | P0 | Implemented (IM3) | Products to sell | High | R1 | SIMPLIFY | — | Tenant isolation | Offer common options (size, colour) first; custom attributes behind 'more' | N |
| FR-CAT-005 | Attribute templates | P0 | Implemented (IM3) | Products to sell | High | R1 | SIMPLIFY | — | Tenant isolation | Templates become suggestions inside the variant step | N |
| FR-CAT-006 | Variant limit | P0 | Implemented (IM3) | Products to sell | High | R1 | KEEP | — | Tenant isolation | Core of the promise: add products | N |
| FR-CAT-007 | Product limit | P0 | Implemented (IM3) | Products to sell | High | R1 | KEEP | — | Tenant isolation | Core of the promise: add products | N |
| FR-CAT-008 | Automatic SKU generation | P0 | Implemented (IM3) | Products to sell | High | R1 | KEEP | — | Tenant isolation | Core of the promise: add products | N |
| FR-CAT-009 | Manual SKU customization | P0 | Implemented (IM3) | Products to sell | High | R1 | SIMPLIFY | — | Tenant isolation | Automatic SKU by default; manual codes behind 'more' | N |
| FR-CAT-010 | Product images | P0 | Implemented (IM3) | Products to sell | High | R1 | KEEP | — | Tenant isolation | Core of the promise: add products | N |
| FR-CAT-011 | Variant-specific images | P0 | API only (IM3, OI-074) | Products to sell | High | R2 | DEFER | — | Tenant isolation | Keep the API; no screen in the first release (OI-074) | Y |
| FR-CAT-012 | Image compression | P0 | Implemented (IM3) | Products to sell | High | R1 | KEEP | — | Tenant isolation | Core of the promise: add products | N |
| FR-CAT-013 | Khmer and English product content | P0 | Implemented (IM3) | Products to sell | High | R1 | KEEP | — | Tenant isolation | Core of the promise: add products | N |
| FR-CAT-014 | Product status | P0 | Implemented (IM3) | Products to sell | High | R1 | KEEP | — | Tenant isolation | Core of the promise: add products | N |
| FR-CAT-015 | Archive product | P0 | Implemented (IM3) | Products to sell | High | R1 | OWNER DECISION REQUIRED | PR-05 | Tenant isolation | Terminal archive vs restore (OI-069): recommend reversible 'hide/deactivate' plus permanent archive | Y |
| FR-CAT-016 | Delete unused draft | P0 | Implemented (IM3) | Products to sell | High | R1 | KEEP | — | Tenant isolation | Core of the promise: add products | N |
| FR-CAT-017 | Restricted product handling | P0 | API only (IM3, OI-070) | Products to sell | High | R1 | KEEP | — | Tenant isolation | Moderation must be operable in the pilot (OI-070): needs a minimal administrator screen | N |
| FR-CAT-018 | Physical products only | P0 | Implemented (IM3) | Products to sell | High | R1 | KEEP | — | Tenant isolation | Core of the promise: add products | N |
| FR-CAT-019 | Hide product | P0 | Implemented (IM3) | Products to sell | High | R1 | KEEP | — | Tenant isolation | Core of the promise: add products | N |
| FR-INV-001 | SKU inventory balances | P0 | Implemented (IM3) | No overselling | High | R1 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | N |
| FR-INV-002 | Non-negative availability | P0 | Implemented (IM3) | No overselling | High | R1 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | N |
| FR-INV-003 | Reservation at order submission | P0 | Not started | No overselling | High | R1 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | N |
| FR-INV-004 | No overselling under concurrency | P0 | Not started | No overselling | High | R1 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | N |
| FR-INV-005 | Exactly-once reservation | P0 | Not started | No overselling | High | R1 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | N |
| FR-INV-006 | Reservation release | P0 | Not started | No overselling | High | R1 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | N |
| FR-INV-007 | Release after payment reconciliation | P0 | Not started | No overselling | High | R1 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | N |
| FR-INV-008 | Deduction at dispatch or collection | P0 | Not started | No overselling | High | R1 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | N |
| FR-INV-009 | Inventory movement ledger | P0 | Implemented (IM3) | No overselling | High | R1 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | N |
| FR-INV-010 | Manual stock adjustment | P0 | Implemented (IM3) | No overselling | High | R1 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | N |
| FR-INV-011 | Adjustments preserve reservations | P0 | Implemented (IM3) | No overselling | High | R1 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | N |
| FR-INV-012 | Initial stock and restock | P0 | Implemented (IM3) | No overselling | High | R1 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | N |
| FR-INV-013 | External sales recording | P1 | Implemented (IM3) | No overselling | High | R1 | SIMPLIFY | Orders | Data integrity | Becomes one 'sold elsewhere' reason in the single stock update action | N |
| FR-INV-014 | Low-stock thresholds | P1 | Implemented (IM3) | No overselling | High | R1 | SIMPLIFY | Orders | Data integrity | Store default visible; per-SKU thresholds hidden (OI-074) | Y |
| FR-INV-015 | Low-stock alert | P1 | Event recorded, not delivered (OI-071) | No overselling | High | R1.1 | DEFER | Orders | Data integrity | Keep in-app low-stock indicators; deliver Telegram alerts with notifications after the core order flow (OI-071) | Y |
| FR-INV-016 | Out-of-stock product visibility | P0 | Implemented (IM3) | No overselling | High | R1 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | N |
| FR-INV-017 | Stock quantity visibility | P0 | Setting implemented (IM3); storefront display not started | No overselling | High | R1 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | N |
| FR-INV-018 | Inventory history view | P0 | Implemented (IM3) | No overselling | High | R1 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | N |
| FR-INV-019 | Bulk stock update | P1 | API only (IM3, OI-074) | No overselling | High | R2 | DEFER | Orders | Data integrity | Keep the API; bulk screen later (OI-074) | Y |
| FR-INV-020 | Store-isolated inventory | P0 | Implemented (IM3) | No overselling | High | R1 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | N |
| FR-INV-021 | Restock after return inspection | P0 | Not started | No overselling | High | R1 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | N |
| FR-INV-022 | Balance integrity check | P0 | Not started | No overselling | High | R1 | KEEP | Orders | Data integrity | Background integrity job; invisible to sellers (not yet implemented) | N |
| FR-INV-023 | Authorized correction for missing stock | P0 | Movement type only (IM3) | No overselling | High | R1 | KEEP | Orders | Data integrity | Needed with orders (missing stock) | N |
| FR-INV-024 | Non-sellable returned stock | P0 | Not started | No overselling | High | R1 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | N |
| FR-PRICE-001 | Base product price | P0 | Implemented (IM3) | Correct prices | High | R1 | KEEP | — | Consumer protection | Exact pricing is essential | N |
| FR-PRICE-002 | Variant-specific price | P0 | Implemented (IM3) | Correct prices | High | R1 | KEEP | — | Consumer protection | Exact pricing is essential | N |
| FR-PRICE-003 | Primary store currency | P0 | Implemented (IM3) | Correct prices | High | R1 | KEEP | — | Consumer protection | Exact pricing is essential | N |
| FR-PRICE-004 | Primary currency change restriction | P0 | Partial (currency fixed at creation) | Correct prices | High | R1 | KEEP | — | Consumer protection | Exact pricing is essential | N |
| FR-PRICE-005 | Optional converted price display | P1 | Not started | Correct prices | High | — | PROPOSE REMOVAL | — | Consumer protection | Converted price display adds exchange-rate questions (OI-006) for little benefit; remove from scope unless sellers ask | Y |
| FR-PRICE-006 | Settlement currency | P0 | Not started | Correct prices | High | R1 | KEEP | — | Consumer protection | Exact pricing is essential | N |
| FR-PRICE-007 | Currency rounding | P0 | Implemented (IM3) | Correct prices | High | R1 | KEEP | — | Consumer protection | Exact pricing is essential | N |
| FR-PRICE-008 | Private cost price | P1 | Implemented (IM3) | Correct prices | High | R1 | SIMPLIFY | — | Consumer protection | Optional field under 'more' | N |
| FR-PRICE-009 | Basic discounts and sale prices | P1 | API only (IM3) | Correct prices | High | R2 | DEFER | — | Consumer protection | Keep the data model; a simple sale price UI later (complex promotions deferred) | Y |
| FR-PRICE-010 | Price snapshot | P0 | Not started | Correct prices | High | R1 | KEEP | — | Consumer protection | Exact pricing is essential | N |
| FR-SHOP-001 | Mini App entry by store link | P0 | Partial (IM2 public store page) | Customers can buy | High | R1 | KEEP | Store publication | Public data exposure | Core customer experience | N |
| FR-SHOP-002 | Store branding and attribution display | P0 | Partial (IM2 public store page) | Customers can buy | High | R1 | KEEP | Store publication | Public data exposure | Core customer experience | N |
| FR-SHOP-003 | Category browsing | P0 | Not started | Customers can buy | High | R1 | KEEP | Store publication | Public data exposure | Core customer experience | N |
| FR-SHOP-004 | Product listing with pagination | P0 | Not started | Customers can buy | High | R1 | KEEP | Store publication | Public data exposure | Core customer experience | N |
| FR-SHOP-005 | Product search | P0 | Not started | Customers can buy | High | R1 | KEEP | Store publication | Public data exposure | Core customer experience | N |
| FR-SHOP-006 | Product filtering | P0 | Not started | Customers can buy | High | R1 | SIMPLIFY | Store publication | Public data exposure | Category and in-stock filters only | N |
| FR-SHOP-007 | Product details | P0 | Not started | Customers can buy | High | R1 | KEEP | Store publication | Public data exposure | Core customer experience | N |
| FR-SHOP-008 | Variant selection | P0 | Not started | Customers can buy | High | R1 | KEEP | Store publication | Public data exposure | Core customer experience | N |
| FR-SHOP-009 | Availability display | P0 | Not started | Customers can buy | High | R1 | KEEP | Store publication | Public data exposure | Core customer experience | N |
| FR-SHOP-010 | Price display | P0 | Not started | Customers can buy | High | R1 | KEEP | Store publication | Public data exposure | Core customer experience | N |
| FR-SHOP-011 | Image viewing | P0 | Not started | Customers can buy | High | R1 | KEEP | Store publication | Public data exposure | Core customer experience | N |
| FR-SHOP-012 | Storefront language | P0 | Not started | Customers can buy | High | R1 | KEEP | Store publication | Public data exposure | Core customer experience | N |
| FR-SHOP-013 | Unavailable store notice | P0 | Partial (IM2 public store page) | Customers can buy | High | R1 | KEEP | Store publication | Public data exposure | Core customer experience | N |
| FR-SHOP-014 | Suspended store notice | P0 | Partial (IM2 public store page) | Customers can buy | High | R1 | KEEP | Store publication | Public data exposure | Core customer experience | N |
| FR-SHOP-015 | Purchasable products only | P0 | Not started | Customers can buy | High | R1 | KEEP | Store publication | Public data exposure | Core customer experience | N |
| FR-SHOP-016 | Seller contact from storefront | P0 | Not started | Customers can buy | High | R1 | KEEP | Store publication | Public data exposure | Core customer experience | N |
| FR-SHOP-017 | Public read-only browsing | P0 | Partial (IM2 public store page) | Customers can buy | High | R1 | KEEP | Store publication | Public data exposure | Core customer experience | N |
| FR-SHOP-018 | Advanced filters and sorting | P1 | Not started | Customers can buy | High | R2 | DEFER | Store publication | Public data exposure | Advanced filters and sorting not needed for small catalogs | N |
| FR-CART-001 | One cart per store | P0 | Not started | Customers can buy | High | R1 | KEEP | Storefront | — | Core customer experience | N |
| FR-CART-002 | Persistent cart | P0 | Not started | Customers can buy | High | R1 | KEEP | Storefront | — | Core customer experience | N |
| FR-CART-003 | Add variant to cart | P0 | Not started | Customers can buy | High | R1 | KEEP | Storefront | — | Core customer experience | N |
| FR-CART-004 | Remove item | P0 | Not started | Customers can buy | High | R1 | KEEP | Storefront | — | Core customer experience | N |
| FR-CART-005 | Update quantity | P0 | Not started | Customers can buy | High | R1 | KEEP | Storefront | — | Core customer experience | N |
| FR-CART-006 | No reservation from cart | P0 | Not started | Customers can buy | High | R1 | KEEP | Storefront | — | Core customer experience | N |
| FR-CART-007 | Availability revalidation in cart | P0 | Not started | Customers can buy | High | R1 | KEEP | Storefront | — | Core customer experience | N |
| FR-CART-008 | Price revalidation in cart | P0 | Not started | Customers can buy | High | R1 | KEEP | Storefront | — | Core customer experience | N |
| FR-CART-009 | Cart totals | P0 | Not started | Customers can buy | High | R1 | KEEP | Storefront | — | Core customer experience | N |
| FR-CART-010 | Archived and unavailable items | P0 | Not started | Customers can buy | High | R1 | KEEP | Storefront | — | Core customer experience | N |
| FR-CART-011 | No cross-store mixing | P0 | Not started | Customers can buy | High | R1 | KEEP | Storefront | — | Core customer experience | N |
| FR-CHK-001 | Telegram identity required | P0 | Not started | Customers can buy | High | R1 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | N |
| FR-CHK-002 | Contact phone | P0 | Not started | Customers can buy | High | R1 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | N |
| FR-CHK-003 | Fulfillment method selection | P0 | Not started | Customers can buy | High | R1 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | N |
| FR-CHK-004 | Delivery address | P0 | Not started | Customers can buy | High | R1 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | N |
| FR-CHK-005 | Map pin and delivery instructions | P0 | Not started | Customers can buy | High | R1 | SIMPLIFY | Cart, payments, fulfillment | Consumer protection, OI-019 | Map pin optional; address text and Telegram location share where available | N |
| FR-CHK-006 | Delivery zone and fee | P0 | Not started | Customers can buy | High | R1 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | N |
| FR-CHK-007 | Payment method selection | P0 | Not started | Customers can buy | High | R1 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | N |
| FR-CHK-008 | Charge disclosure before submission | P0 | Not started | Customers can buy | High | R1 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | N |
| FR-CHK-009 | Final price validation | P0 | Not started | Customers can buy | High | R1 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | N |
| FR-CHK-010 | Final stock validation | P0 | Not started | Customers can buy | High | R1 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | N |
| FR-CHK-011 | Atomic order creation | P0 | Not started | Customers can buy | High | R1 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | N |
| FR-CHK-012 | Duplicate submission protection | P0 | Not started | Customers can buy | High | R1 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | N |
| FR-CHK-013 | Store state at submission | P0 | Not started | Customers can buy | High | R1 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | N |
| FR-CHK-014 | Required customer disclosures | P0 | Structure implemented (IM3 disclosures); legal open (OI-019) | Customers can buy | High | R1 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Legal gate for real paid orders (OI-019); never bypassed | N |
| FR-ORDER-001 | Order belongs to one store | P0 | Not started | Sellers get orders | High | R1 | KEEP | Checkout | Order integrity | Core: receive and manage orders | N |
| FR-ORDER-002 | Unique order reference | P0 | Not started | Sellers get orders | High | R1 | KEEP | Checkout | Order integrity | Core: receive and manage orders | N |
| FR-ORDER-003 | Immutable order snapshot | P0 | Not started | Sellers get orders | High | R1 | KEEP | Checkout | Order integrity | Core: receive and manage orders | N |
| FR-ORDER-004 | Order received notification | P0 | Not started | Sellers get orders | High | R1 | KEEP | Checkout | Order integrity | Core: receive and manage orders | N |
| FR-ORDER-005 | Accept order | P0 | Not started | Sellers get orders | High | R1 | KEEP | Checkout | Order integrity | Core: receive and manage orders | N |
| FR-ORDER-006 | Reject order | P0 | Not started | Sellers get orders | High | R1 | KEEP | Checkout | Order integrity | Core: receive and manage orders | N |
| FR-ORDER-007 | Confirmation deadline | P0 | Not started | Sellers get orders | High | R1 | KEEP | Checkout | Order integrity | Core: receive and manage orders | N |
| FR-ORDER-008 | Confirmation deadline expiry | P0 | Not started | Sellers get orders | High | R1 | KEEP | Checkout | Order integrity | Core: receive and manage orders | N |
| FR-ORDER-009 | No editing of submitted orders | P0 | Not started | Sellers get orders | High | R1 | KEEP | Checkout | Order integrity | Core: receive and manage orders | N |
| FR-ORDER-010 | Separate status dimensions | P0 | Not started | Sellers get orders | High | R1 | SIMPLIFY | Checkout | Order integrity | Keep separate status dimensions in the backend; show one plain status line to users | N |
| FR-ORDER-011 | Valid and recorded transitions | P0 | Not started | Sellers get orders | High | R1 | KEEP | Checkout | Order integrity | Core: receive and manage orders | N |
| FR-ORDER-012 | Seller order list and details | P0 | Not started | Sellers get orders | High | R1 | KEEP | Checkout | Order integrity | Core: receive and manage orders | N |
| FR-ORDER-013 | Customer order history and tracking | P0 | Not started | Sellers get orders | High | R1 | KEEP | Checkout | Order integrity | Core: receive and manage orders | N |
| FR-ORDER-014 | Reorder | P1 | Not started | Sellers get orders | High | R2 | DEFER | Checkout | Order integrity | Reorder is convenient, not essential | N |
| FR-ORDER-015 | Order completion | P0 | Not started | Sellers get orders | High | R1 | KEEP | Checkout | Order integrity | Core: receive and manage orders | N |
| FR-ORDER-016 | Order record retention | P0 | Not started | Sellers get orders | High | R1 | KEEP | Checkout | Order integrity | Core: receive and manage orders | N |
| FR-ORDER-017 | Cancel accepted order for missing stock | P0 | Not started | Sellers get orders | High | R1 | KEEP | Checkout | Order integrity | Core: receive and manage orders | N |
| FR-ORDER-018 | No silent reactivation | P0 | Not started | Sellers get orders | High | R1 | KEEP | Checkout | Order integrity | Core: receive and manage orders | N |
| FR-ORDER-019 | Test order visibility | P0 | Not started | Sellers get orders | High | R1 | SIMPLIFY | Checkout | Order integrity | Test orders as a simple 'try your store' action | N |
| FR-PAY-001 | Enabled payment methods | P0 | Implemented (IM2) | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-002 | KHQR payment details | P0 | Implemented (IM2) | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-003 | Bank transfer details | P0 | Implemented (IM2) | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-004 | Cash payment options | P0 | Implemented (IM2) | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-005 | Protected payment detail changes | P0 | Implemented (IM2) | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-006 | Payment instructions after confirmation | P0 | Not started | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-007 | Online payment deadline | P0 | Not started | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-008 | No online payment before confirmation | P0 | Not started | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-009 | Payment evidence submission | P0 | Not started | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-010 | Evidence is not proof | P0 | Not started | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-011 | Manual payment verification | P0 | Not started | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-012 | Payment rejection | P0 | Not started | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-013 | Duplicate reference warning | P0 | Not started | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-014 | Idempotent payment verification | P0 | Not started | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-015 | Payment deadline expiry | P0 | Not started | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-016 | Payment reconciliation | P0 | Not started | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Reconciliation stays in the backend; sellers see a clear 'check payment' task | N |
| FR-PAY-017 | Full payment only | P0 | Not started | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-018 | Cash collection recording | P0 | Not started | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-019 | Payment history | P0 | Not started | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-020 | Digital order summary | P0 | Not started | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-021 | Verified payment receipt | P1 | Not started | Get paid safely | High | R2 | DEFER | Orders | Payment safety, no custody | Verified payment receipt after the core flow | N |
| FR-PAY-022 | No custody of funds | P0 | Policy enforced by design (IM2) | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-023 | No banking credentials | P0 | Policy enforced by design (IM2) | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-024 | Payment evidence access | P0 | Partial (IM2 ownership evidence access) | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-025 | Automated KHQR verification | P2 | Not started | Get paid safely | High | R3 | DEFER | Orders | Payment safety, no custody | P2; depends on unverified provider access | N |
| FR-PAY-026 | Dynamic payment generation | P2 | Not started | Get paid safely | High | R3 | DEFER | Orders | Payment safety, no custody | P2 | N |
| FR-PAY-027 | Reconciliation escalation | P0 | Not started | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-028 | Late payment handling | P0 | Not started | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-029 | Payment instruction snapshot | P0 | Not started | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-030 | Payment mismatch reconciliation | P0 | Not started | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-PAY-031 | Suspicious payment configuration handling | P0 | Implemented (IM2) | Get paid safely | High | R1 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | N |
| FR-FUL-001 | Fulfillment configuration | P0 | Implemented (IM2) | Deliver orders | High | R1 | KEEP | Orders | — | Core: deliver or hand over | N |
| FR-FUL-002 | Delivery zones and fees | P0 | Implemented (IM2) | Deliver orders | High | R1 | KEEP | Orders | — | Core: deliver or hand over | N |
| FR-FUL-003 | Pickup location | P0 | Implemented (IM2) | Deliver orders | High | R1 | KEEP | Orders | — | Core: deliver or hand over | N |
| FR-FUL-004 | Pickup instructions | P0 | Implemented (IM2) | Deliver orders | High | R1 | KEEP | Orders | — | Core: deliver or hand over | N |
| FR-FUL-005 | Estimated delivery period | P0 | Implemented (IM2) | Deliver orders | High | R1 | KEEP | Orders | — | Core: deliver or hand over | N |
| FR-FUL-006 | Preparing status | P0 | Not started | Deliver orders | High | R1 | KEEP | Orders | — | Core: deliver or hand over | N |
| FR-FUL-007 | Dispatch with payment gate | P0 | Not started | Deliver orders | High | R1 | KEEP | Orders | — | Core: deliver or hand over | N |
| FR-FUL-008 | Ready for pickup | P0 | Not started | Deliver orders | High | R1 | KEEP | Orders | — | Core: deliver or hand over | N |
| FR-FUL-009 | Collection with payment gate | P0 | Not started | Deliver orders | High | R1 | KEEP | Orders | — | Core: deliver or hand over | N |
| FR-FUL-010 | Delivered confirmation | P0 | Not started | Deliver orders | High | R1 | KEEP | Orders | — | Core: deliver or hand over | N |
| FR-FUL-011 | Collected confirmation record | P0 | Not started | Deliver orders | High | R1 | KEEP | Orders | — | Core: deliver or hand over | N |
| FR-FUL-012 | Failed delivery | P0 | Not started | Deliver orders | High | R1 | KEEP | Orders | — | Core: deliver or hand over | N |
| FR-FUL-013 | Customer fulfillment visibility | P0 | Not started | Deliver orders | High | R1 | KEEP | Orders | — | Core: deliver or hand over | N |
| FR-FUL-014 | Delivery OTP | P2 | Not started | Deliver orders | High | R3 | DEFER | Orders | — | P2 | N |
| FR-FUL-015 | Courier integrations | P2 | Not started | Deliver orders | High | R3 | DEFER | Orders | — | P2 | N |
| FR-FUL-016 | Out for delivery | P0 | Not started | Deliver orders | High | R1 | SIMPLIFY | Orders | — | Optional step; dispatch can go straight to delivered | Y |
| FR-FUL-017 | Redelivery with customer agreement | P0 | Not started | Deliver orders | High | R1 | KEEP | Orders | — | Core: deliver or hand over | N |
| FR-FUL-018 | Returned undelivered goods | P0 | Not started | Deliver orders | High | R1 | KEEP | Orders | — | Core: deliver or hand over | N |
| FR-FUL-019 | Pickup collection period and uncollected pickup cancellation | P0 | Partial (collection period setting, IM2) | Deliver orders | High | R1 | KEEP | Orders | — | Core: deliver or hand over | N |
| FR-RET-001 | Cancel before confirmation | P0 | Not started | Customer protection | Medium | R1 | KEEP | Orders, payments | Consumer protection, OI-019 | Customer cancellation before confirmation is essential | N |
| FR-RET-002 | Cancellation request after confirmation | P0 | Not started | Customer protection | Medium | R1 | KEEP | Orders, payments | Consumer protection, OI-019 | Essential cancellation request | N |
| FR-RET-003 | Seller cancellation review | P0 | Not started | Customer protection | Medium | R1 | KEEP | Orders, payments | Consumer protection, OI-019 | Essential | N |
| FR-RET-004 | Release on approved cancellation | P0 | Not started | Customer protection | Medium | R1 | KEEP | Orders, payments | Consumer protection, OI-019 | Stock release on cancellation | N |
| FR-RET-005 | Refund obligation on paid cancellation | P0 | Not started | Customer protection | Medium | R1 | KEEP | Orders, payments | Consumer protection, OI-019 | Refund obligation is a legal and trust requirement | N |
| FR-RET-006 | No cancellation after handover | P0 | Not started | Customer protection | Medium | R1 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | N |
| FR-RET-007 | Return request | P0 | Not started | Customer protection | Medium | R1 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | N |
| FR-RET-008 | Return eligibility | P0 | Not started | Customer protection | Medium | R1 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | N |
| FR-RET-009 | Seller return policy | P0 | Implemented (IM2 policies) | Customer protection | Medium | R1 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | N |
| FR-RET-010 | Seller return review | P0 | Not started | Customer protection | Medium | R1 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | N |
| FR-RET-011 | Inspection outcome | P0 | Not started | Customer protection | Medium | R1 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | N |
| FR-RET-012 | Refund record | P0 | Not started | Customer protection | Medium | R1 | KEEP | Orders, payments | Consumer protection, OI-019 | Refund record | N |
| FR-RET-013 | Refund limit | P0 | Not started | Customer protection | Medium | R1 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | N |
| FR-RET-014 | Refund status | P0 | Not started | Customer protection | Medium | R1 | KEEP | Orders, payments | Consumer protection, OI-019 | Refund status for the customer | N |
| FR-RET-015 | Cancellation and return management interface | P1 | Not started | Customer protection | Medium | R1 | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | One 'requests' list inside order management instead of a separate interface | Y |
| FR-RET-016 | Refund tracking interface | P1 | Not started | Customer protection | Medium | R1 | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Refund status inside the order | Y |
| FR-RET-017 | Complaint submission channel | P0 | Not started | Customer protection | Medium | R1 | KEEP | Orders, payments | Consumer protection, OI-019 | A complaint channel is a customer-protection requirement | N |
| FR-RET-018 | Complaint reporting interface | P1 | Not started | Customer protection | Medium | R2 | DEFER | Orders, payments | Consumer protection, OI-019 | Complaint reporting interface after the pilot; channel kept | Y |
| FR-RET-019 | Refund acknowledgment and initiation targets | P0 | Not started | Customer protection | Medium | R1 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | N |
| FR-RET-020 | Refund failure and escalation | P0 | Not started | Customer protection | Medium | R1 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | N |
| FR-RET-021 | System withdrawal of cancellation requests | P0 | Not started | Customer protection | Medium | R1 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | N |
| FR-RET-022 | Dispute closure separate from refund completion | P0 | Not started | Customer protection | Medium | R1 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | N |
| FR-NOTIF-001 | Centralized bot | P0 | Implemented (IM2) | Know what happens | High | R1 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | N |
| FR-NOTIF-002 | Seller bot account linking | P0 | Implemented (IM2) | Know what happens | High | R1 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | N |
| FR-NOTIF-003 | Unlink and relink bot | P0 | Implemented (IM2) | Know what happens | High | R1 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | N |
| FR-NOTIF-004 | Store-labeled notifications | P0 | Not started | Know what happens | High | R1 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | N |
| FR-NOTIF-005 | New order notification | P0 | Not started | Know what happens | High | R1 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | N |
| FR-NOTIF-006 | Payment submission notification | P0 | Not started | Know what happens | High | R1 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | N |
| FR-NOTIF-007 | Cancellation notification | P0 | Not started | Know what happens | High | R1 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | N |
| FR-NOTIF-008 | Return notification | P0 | Not started | Know what happens | High | R1 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | N |
| FR-NOTIF-009 | Low-stock notification | P1 | Not started | Know what happens | High | R1.1 | DEFER | Bot linking | Messaging permissions | See FR-INV-015 (OI-071) | Y |
| FR-NOTIF-010 | Accept from bot | P0 | Not started | Know what happens | High | R1 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | N |
| FR-NOTIF-011 | Reject from bot | P0 | Not started | Know what happens | High | R1 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | N |
| FR-NOTIF-012 | Fulfillment actions from bot | P0 | Not started | Know what happens | High | R1 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | N |
| FR-NOTIF-013 | Callback authorization | P0 | Not started | Know what happens | High | R1 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | N |
| FR-NOTIF-014 | Duplicate and replayed actions | P0 | Not started | Know what happens | High | R1 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | N |
| FR-NOTIF-015 | Customer notifications within permissions | P0 | Not started | Know what happens | High | R1 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | N |
| FR-NOTIF-016 | Notification retry | P0 | Not started | Know what happens | High | R1 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | N |
| FR-NOTIF-017 | Notification delivery log | P0 | Not started | Know what happens | High | R1 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | N |
| FR-NOTIF-018 | Dashboard fallback | P0 | Not started | Know what happens | High | R1 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | N |
| FR-NOTIF-019 | Notification failure isolation | P0 | Not started | Know what happens | High | R1 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | N |
| FR-NOTIF-020 | Notification language | P0 | Not started | Know what happens | High | R1 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | N |
| FR-NOTIF-021 | Staff group notifications | P2 | Not started | Know what happens | High | R3 | DEFER | Bot linking | Messaging permissions | P2 staff | N |
| FR-NOTIF-022 | Branded seller bots | P2 | Not started | Know what happens | High | R3 | DEFER | Bot linking | Messaging permissions | P2 branded bots | N |
| FR-NOTIF-023 | Durable notification events | P0 | Partial (outbox, IM0) | Know what happens | High | R1 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | N |
| FR-ANLY-001 | Sales summary | P1 | Not started | Business insight | Low–Medium | R1 | ADD | Orders | — | Promote a basic sales summary (orders and revenue today and this week) to the first release, as the owner's vision lists it | Y |
| FR-ANLY-002 | Order summary | P1 | Not started | Business insight | Low–Medium | R1 | SIMPLIFY | Orders | — | Merged into the basic sales summary | Y |
| FR-ANLY-003 | Product performance | P1 | Not started | Business insight | Low–Medium | R2 | DEFER | Orders | — | Beyond a basic sales summary, analytics is not essential for first sales | Y |
| FR-ANLY-004 | Inventory summary | P1 | Not started | Business insight | Low–Medium | R2 | DEFER | Orders | — | Beyond a basic sales summary, analytics is not essential for first sales | Y |
| FR-ANLY-005 | Estimated gross profit | P1 | Not started | Business insight | Low–Medium | R2 | DEFER | Orders | — | Beyond a basic sales summary, analytics is not essential for first sales | Y |
| FR-ANLY-006 | Date filtering | P1 | Not started | Business insight | Low–Medium | R2 | DEFER | Orders | — | Beyond a basic sales summary, analytics is not essential for first sales | Y |
| FR-ANLY-007 | Store-level scope | P1 | Not started | Business insight | Low–Medium | R2 | DEFER | Orders | — | Beyond a basic sales summary, analytics is not essential for first sales | Y |
| FR-ANLY-008 | Analytics export | P1 | Not started | Business insight | Low–Medium | — | PROPOSE REMOVAL | Orders | — | Analytics export duplicates FR-DATA-017; keep one export requirement | Y |
| FR-CUST-001 | Store customer directory | P1 | Not started | Repeat customers | Low | R2 | DEFER | Orders | Personal data | Customer directory is not essential for first sales | Y |
| FR-CUST-002 | Customer purchase history | P1 | Not started | Repeat customers | Low | R2 | DEFER | Orders | Personal data | Customer directory is not essential for first sales | Y |
| FR-CUST-003 | Data minimization | P1 | Not started | Repeat customers | Low | R1 | KEEP | Orders | Personal data | Data minimization applies from the first order | N |
| FR-CUST-004 | No cross-store profiling | P0 | By design (store-isolated records) | Repeat customers | Low | R1 | KEEP | Orders | Personal data | Store isolation of customer data | N |
| FR-CUST-005 | Customer access to own data | P0 | Not started | Repeat customers | Low | R1 | KEEP | Orders | Personal data | Customers see their own orders | N |
| FR-ADMIN-001 | Verification review queue | P0 | Implemented (IM1/IM2) | Safe platform | High | R1 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | N |
| FR-ADMIN-002 | Seller account administration | P0 | Implemented (IM1/IM2) | Safe platform | High | R1 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | N |
| FR-ADMIN-003 | Store administration | P0 | Implemented (IM1/IM2) | Safe platform | High | R1 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | N |
| FR-ADMIN-004 | Order lookup for support | P0 | Not started | Safe platform | High | R1 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | N |
| FR-ADMIN-005 | Store suspension and reinstatement | P0 | Implemented (IM1/IM2) | Safe platform | High | R1 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | N |
| FR-ADMIN-006 | Prohibited product enforcement | P0 | API only (IM3, OI-070) | Safe platform | High | R1 | KEEP | — | Administrative access | Minimum moderation screen needed for the pilot (OI-070) | N |
| FR-ADMIN-007 | Complaint management | P0 | Not started | Safe platform | High | R1 | SIMPLIFY | — | Administrative access | Minimal complaint queue linked to orders | Y |
| FR-ADMIN-008 | Configurable platform limits | P0 | Partial (overrides; OI-068) | Safe platform | High | R1 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | N |
| FR-ADMIN-009 | Platform default settings | P0 | Not started | Safe platform | High | R2 | DEFER | — | Administrative access | Defaults managed by migration until the administrator tools milestone (OI-068) | Y |
| FR-ADMIN-010 | Audit history view | P0 | Not started | Safe platform | High | R1 | SIMPLIFY | — | Administrative access | Minimal audit search for support | Y |
| FR-ADMIN-011 | Controlled administrator data access | P0 | Implemented (IM2 evidence links) | Safe platform | High | R1 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | N |
| FR-ADMIN-012 | Operational visibility | P0 | Partial (health endpoints) | Safe platform | High | R1 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | N |
| FR-ADMIN-013 | Administrator accounts | P0 | Implemented (IM1/IM2) | Safe platform | High | R1 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | N |
| FR-ADMIN-014 | Ownership transfer review | P1 | Not started | Safe platform | High | R3 | DEFER | — | Administrative access | Follows ownership transfer | N |
| FR-ADMIN-015 | Administrator re-authentication | P0 | Implemented (IM1/IM2) | Safe platform | High | R1 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | N |
| FR-ADMIN-016 | Support-purpose customer data access | P0 | Not started | Safe platform | High | R1 | KEEP | — | Administrative access | Needed for order support | N |
| FR-ADMIN-017 | Audited platform limit exceptions | P0 | Implemented (IM1/IM2) | Safe platform | High | R1 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | N |
| FR-ADMIN-018 | Moderation actions | P0 | API only (IM3, OI-070) | Safe platform | High | R1 | KEEP | — | Administrative access | Minimum moderation screen needed for the pilot (OI-070) | N |
| FR-ADMIN-019 | Security lockdown resolution | P0 | Partial (IM1 lockdown) | Safe platform | High | R1 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | N |
| FR-GOV-001 | Audit event recording | P0 | Implemented (IM0) | Trust and compliance | High | R1 | KEEP | — | Audit, retention, legal | Mandatory safeguards; invisible to sellers | N |
| FR-GOV-002 | Audit immutability | P0 | Implemented (IM0) | Trust and compliance | High | R1 | KEEP | — | Audit, retention, legal | Mandatory safeguards; invisible to sellers | N |
| FR-GOV-003 | Retention enforcement | P0 | Not started | Trust and compliance | High | R1 | KEEP | — | Audit, retention, legal | Mandatory safeguards; invisible to sellers | N |
| FR-GOV-004 | Deletion requests | P0 | Not started | Trust and compliance | High | R1 | KEEP | — | Audit, retention, legal | Mandatory safeguards; invisible to sellers | N |
| FR-GOV-005 | Isolated seller test orders | P0 | Not started | Trust and compliance | High | R1 | SIMPLIFY | — | Audit, retention, legal | Test orders as a simple seller action | N |
| FR-GOV-006 | KPI event capture | P0 | Not started | Trust and compliance | High | R1 | KEEP | — | Audit, retention, legal | Mandatory safeguards; invisible to sellers | N |
| FR-GOV-007 | Commercial safety gate checklist | P0 | Not started | Trust and compliance | High | R1 | KEEP | — | Audit, retention, legal | Mandatory safeguards; invisible to sellers | N |
| FR-GOV-008 | Legal holds | P0 | Not started | Trust and compliance | High | R1 | KEEP | — | Audit, retention, legal | Mandatory safeguards; invisible to sellers | N |
| FR-GOV-009 | Release gate records | P0 | Not started | Trust and compliance | High | R1 | KEEP | — | Audit, retention, legal | Mandatory safeguards; invisible to sellers | N |
| FR-PLAN-001 | Entitlement model | P1 | Partial (limits as settings) | Fair terms | Medium | R1 | SIMPLIFY | — | Commercial | Limits as platform settings only | N |
| FR-PLAN-002 | Free entitlement set | P1 | Partial (limits as settings) | Fair terms | Medium | R1 | SIMPLIFY | — | Commercial | Limits as platform settings only | N |
| FR-PLAN-003 | No billing in MVP | P1 | Policy (no code needed) | Fair terms | Medium | R1 | KEEP | — | Commercial | Free launch terms stay; billing stays P2 | N |
| FR-PLAN-004 | No transaction commission | P0 | Policy (no code needed) | Fair terms | Medium | R1 | KEEP | — | Commercial | Free launch terms stay; billing stays P2 | N |
| FR-PLAN-005 | Mandatory attribution | P0 | Not started | Fair terms | Medium | R1 | KEEP | — | Commercial | Free launch terms stay; billing stays P2 | N |
| FR-PLAN-006 | No commercial order quota | P0 | Policy (no code needed) | Fair terms | Medium | R1 | KEEP | — | Commercial | Free launch terms stay; billing stays P2 | N |
| FR-PLAN-007 | Subscription billing | P2 | Not started | Fair terms | Medium | R3 | DEFER | — | Commercial | P2 | N |
| FR-PLAN-008 | Employee management | P2 | Not started | Fair terms | Medium | R3 | DEFER | — | Commercial | P2 staff | N |
| FR-LOC-001 | Khmer and English interfaces | P0 | Implemented (IM0–IM3; Khmer provisional) | Local language | High | R1 | KEEP | — | — | Khmer and English are core for Cambodia | N |
| FR-LOC-002 | Language selection | P0 | Implemented (IM0–IM3; Khmer provisional) | Local language | High | R1 | KEEP | — | — | Khmer and English are core for Cambodia | N |
| FR-LOC-003 | Khmer text support | P0 | Implemented (IM0–IM3; Khmer provisional) | Local language | High | R1 | KEEP | — | — | Khmer and English are core for Cambodia | N |
| FR-LOC-004 | Content translation fallback | P0 | Implemented (IM0–IM3; Khmer provisional) | Local language | High | R1 | KEEP | — | — | Khmer and English are core for Cambodia | N |
| FR-LOC-005 | Localized system messages | P0 | Implemented (IM0–IM3; Khmer provisional) | Local language | High | R1 | KEEP | — | — | Khmer and English are core for Cambodia | N |
| FR-LOC-006 | Dates and times | P0 | Implemented (IM0–IM3; Khmer provisional) | Local language | High | R1 | KEEP | — | — | Khmer and English are core for Cambodia | N |
| FR-LOC-007 | Currency formatting | P0 | Implemented (IM0–IM3; Khmer provisional) | Local language | High | R1 | KEEP | — | — | Khmer and English are core for Cambodia | N |
| FR-LOC-008 | Accessible interactions | P0 | Implemented (IM0–IM3; Khmer provisional) | Local language | High | R1 | REDESIGN | — | — | Accessibility is part of the UX redesign | N |
| FR-LOC-009 | Mobile-first storefront | P0 | Implemented (IM0–IM3; Khmer provisional) | Local language | High | R1 | REDESIGN | — | — | Mobile-first applies to the seller experience too (seller Mini App) | N |
| FR-DATA-001 | CSV product import | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Y |
| FR-DATA-002 | Excel product import | P1 | Not started | Bulk work | Low | — | PROPOSE REMOVAL | Catalog | Formula injection, tenant isolation | Excel import duplicates CSV import; keep CSV (deferred) and drop Excel unless sellers ask | Y |
| FR-DATA-003 | Validation before apply | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Y |
| FR-DATA-004 | Import error report | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Y |
| FR-DATA-005 | All-or-nothing application | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Y |
| FR-DATA-006 | Duplicate handling | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Y |
| FR-DATA-007 | Product export | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Y |
| FR-DATA-008 | Inventory export | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Y |
| FR-DATA-009 | Order export | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Order export for bookkeeping after the pilot | Y |
| FR-DATA-010 | Customer directory export | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Y |
| FR-DATA-011 | Export authorization and audit | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Y |
| FR-DATA-012 | Spreadsheet formula injection protection | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Y |
| FR-DATA-013 | Import and export tenant isolation | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Y |
| FR-DATA-014 | Bulk product updates | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Y |
| FR-DATA-015 | Import respects limits | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Y |
| FR-DATA-016 | Payment and refund record export | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Y |
| FR-DATA-017 | Sales report export | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Y |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 0.1.0 | 2026-12-18 | TASK-010 | Initial proposal. |
