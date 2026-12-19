# TeleCart — Feature Disposition Matrix (PROPOSED)

| Attribute | Value |
|---|---|
| Document ID | PRV-004 |
| Version | 1.0.0 |
| Status | **Approved** — owner decisions PR-01 to PR-08 (RD-L01 to RD-L08, 2026-12-19). Applied to the Functional Requirements as release annotations and new requirements. |
| Last updated | 2026-12-19 |
| Task | TASK-010, finalized in TASK-011 |
| Related documents | [Product Scope Revision](PRODUCT_SCOPE_REVISION.md), [Decision Register](PRODUCT_REVISION_DECISION_REGISTER.md), [Functional Requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md) |

Every one of the 336 original functional requirements has one row; nothing is deleted. Release labels (RD-L04): **R1.0** first commercial release, **R1.1**, **R2**, **R3**; superseded requirements keep their IDs with a replacement or alternative. Implementation status comes from IMP-007 to IMP-010; a release label never changes an acceptance result (failed or partial criteria stay so).

## 1. Counts

| Disposition | Count |
|---|---|
| KEEP | 246 |
| SIMPLIFY | 36 |
| REDESIGN | 4 |
| DEFER | 45 |
| SUPERSEDED | 4 |
| PROPOSE REMOVAL | 0 |
| ADD | 1 |
| OWNER DECISION REQUIRED | 0 |
| ADDED (new FR) | 18 |

Total existing functional requirements: 336 (including 2 superseded). Additions: 18.

Non-functional, data and integration requirements are assessed by group in the [Requirements Change Impact Assessment](REQUIREMENTS_CHANGE_IMPACT_ASSESSMENT.md): all security, privacy, integrity and performance requirements are KEEP.

## 2. New functional requirements (approved)

| ID | Feature | Release | Source | Security or legal | From proposal |
|---|---|---|---|---|---|
| FR-AUTH-020 | Seller account creation inside Telegram | R1.0 | RD-L01 | Takeover, duplicate linking | ADD-02 |
| FR-AUTH-021 | Seller sign-in from validated Telegram identity (replaces FR-AUTH-004) | R1.0 | RD-L01 | Explicit link required | ADD-02 |
| FR-AUTH-022 | Seller–Telegram account linking and unlinking (replaces FR-AUTH-011) | R1.0 | RD-L01 | Duplicate linking, role elevation | ADD-02 |
| FR-AUTH-023 | Recovery email required before publication | R1.0 | RD-L01 | Safe recovery | PR-01 |
| FR-AUTH-024 | Optional password for the website and sensitive operations | R1.0 | RD-L01 | Re-authentication | PR-01 |
| FR-AUTH-025 | Additional authentication for payment-detail changes in Telegram sessions | R1.0 | RD-L01, RD-B04 | Payment safety | PR-01 |
| FR-AUTH-026 | Separate seller, customer and administrator authorization contexts | R1.0 | RD-L02 | Context separation | PR-02 |
| FR-ONB-011 | Telegram account verified when the seller starts in Telegram | R1.0 | RD-L01 | Identity validation | ADD-02 |
| FR-STORE-023 | Guided store setup with saved progress and next steps | R1.0 | RD-L04 | — | ADD-03 |
| FR-STORE-024 | Store sharing: Telegram share, copy link, QR code; public vs management links | R1.0 | RD-L04 | No private links shared | ADD-05 |
| FR-STORE-025 | Seller Mini App with all ordinary seller operations; optional seller website | R1.0 | RD-L02, RD-L08 | Gateway separation | ADD-01 |
| FR-STORE-026 | Seller home: next steps, new orders, basic sales summary entry | R1.0 | RD-L04 | Store-scoped data | ADD-06 |
| FR-CAT-020 | Quick product creation with explicit Add to store and Save as draft | R1.0 | RD-L03 | Eligibility and moderation unchanged | ADD-04 |
| FR-CAT-021 | Product visibility actions: Show in store, Hide from store, Show again, Archive permanently | R1.0 | RD-L05 | History preserved | ADD-07 |
| FR-ADMIN-020 | Product moderation screen | R1.0 | RD-L07 | MFA, audit | ADD-08 |
| FR-ADMIN-021 | Privacy-protected business profile review | R1.0 | RD-L07 | Field-level privacy | ADD-08 |
| FR-ADMIN-022 | Legal approval records (MFA, legal reference, dual approval) | R1.0 | RD-L07 | Legal evidence, OI-019 | PR-07 |
| FR-GOV-010 | Usability KPI instrumentation (setup, product, stock, share, checkout times) | R1.0 | RD-L08 | Data minimization | ADD-09 |

## 3. Existing functional requirements

| ID | Feature | Current priority | Implementation | Benefit | Relevance | Revised priority | Disposition | Dependencies | Security / legal | Reason | Owner approval |
|---|---|---|---|---|---|---|---|---|---|---|---|
| FR-AUTH-001 | Seller registration with username and password | P0 | Implemented (IM1) | Secure access | High | R1.0 | SIMPLIFY | RD-L01 | Authentication security | RD-L01: username and password registration remains for the optional website and recovery; it is no longer a prerequisite (sellers start in Telegram, FR-AUTH-020) | Approved |
| FR-AUTH-002 | Recovery email registration and verification | P0 | Implemented (IM1) | Secure access | High | R1.0 | KEEP | RD-L01 | Authentication security | RD-L01: recovery email required before publication (FR-AUTH-023) | Approved |
| FR-AUTH-003 | Seller username and password login | P0 | Implemented (IM1) | Secure access | High | R1.0 | SIMPLIFY | RD-L01 | Authentication security | RD-L01: password sign-in for the optional website and sensitive operations | Approved |
| FR-AUTH-004 | Seller Telegram login | Superseded | Superseded (RD-B01) | Secure access | High | — | SUPERSEDED | RD-L01 | Authentication security | Superseded by RD-B01; replaced by FR-AUTH-021 under RD-L01 (Telegram sign-in only for an explicitly linked seller account) | Approved |
| FR-AUTH-005 | Customer identity through the Mini App | P0 | Implemented (IM1) | Secure access | High | R1.0 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | Approved (RD-L04) |
| FR-AUTH-006 | Server-side Telegram identity validation | P0 | Implemented (IM1) | Secure access | High | R1.0 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | Approved (RD-L04) |
| FR-AUTH-007 | Seller session management | P0 | Implemented (IM1) | Secure access | High | R1.0 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | Approved (RD-L04) |
| FR-AUTH-008 | Session revocation on sensitive changes | P0 | Implemented (IM1) | Secure access | High | R1.0 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | Approved (RD-L04) |
| FR-AUTH-009 | Password reset through verified recovery email | P0 | Implemented (IM1) | Secure access | High | R1.0 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | Approved (RD-L04) |
| FR-AUTH-010 | Seller account restriction and security lockdown | P0 | Implemented (IM1) | Secure access | High | R1.0 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | Approved (RD-L04) |
| FR-AUTH-011 | Telegram and email identity linking | Superseded | Superseded (RD-B01) | Secure access | High | — | SUPERSEDED | RD-L01 | Authentication security | Superseded by RD-B01; replaced by FR-AUTH-022 under RD-L01 (explicit seller–Telegram account linking) | Approved |
| FR-AUTH-012 | Server-side authorization boundaries | P0 | Implemented (IM1) | Secure access | High | R1.0 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | Approved (RD-L04) |
| FR-AUTH-013 | Unique normalized usernames | P0 | Implemented (IM1) | Secure access | High | R1.0 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | Approved (RD-L04) |
| FR-AUTH-014 | Secure password storage | P0 | Implemented (IM1) | Secure access | High | R1.0 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | Approved (RD-L04) |
| FR-AUTH-015 | Secure password change | P0 | Implemented (IM1) | Secure access | High | R1.0 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | Approved (RD-L04) |
| FR-AUTH-016 | Logout from all devices | P0 | Implemented (IM1) | Secure access | High | R1.0 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | Approved (RD-L04) |
| FR-AUTH-017 | Recent re-authentication for sensitive operations | P0 | Implemented (IM1) | Secure access | High | R1.0 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | Approved (RD-L04) |
| FR-AUTH-018 | Credential abuse protection | P0 | Implemented (IM1) | Secure access | High | R1.0 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | Approved (RD-L04) |
| FR-AUTH-019 | Security notification emails | P0 | Implemented (IM1) | Secure access | High | R1.0 | KEEP | — | Authentication security | Security foundation; unchanged by the Telegram-first direction | Approved (RD-L04) |
| FR-ONB-001 | Phone number verification | P0 | Implemented (IM2) | Trusted sellers | High | R1.0 | SIMPLIFY | PR-01 | Identity data privacy | Phone by Telegram contact sharing (RD-K01) becomes one tap inside the seller Mini App | Approved (RD-L04) |
| FR-ONB-002 | Telegram account verification | P0 | Implemented (IM2) | Trusted sellers | High | R1.0 | SIMPLIFY | PR-01 | Identity data privacy | When the seller starts inside Telegram, the Telegram account is already validated; the deep-link step disappears | Approved (RD-L04) |
| FR-ONB-003 | Verification status | P0 | Implemented (IM2) | Trusted sellers | High | R1.0 | KEEP | PR-01 | Identity data privacy | Verification stays; inside Telegram it becomes one guided step | Approved (RD-L04) |
| FR-ONB-004 | Manual verification review | P0 | Implemented (IM2) | Trusted sellers | High | R1.0 | KEEP | PR-01 | Identity data privacy | Verification stays; inside Telegram it becomes one guided step | Approved (RD-L04) |
| FR-ONB-005 | Resubmission after rejection | P0 | Implemented (IM2) | Trusted sellers | High | R1.0 | KEEP | PR-01 | Identity data privacy | Verification stays; inside Telegram it becomes one guided step | Approved (RD-L04) |
| FR-ONB-006 | Store preparation before verification | P0 | Implemented (IM2) | Trusted sellers | High | R1.0 | KEEP | PR-01 | Identity data privacy | Verification stays; inside Telegram it becomes one guided step | Approved (RD-L04) |
| FR-ONB-007 | Selling blocked until verification | P0 | Implemented (IM2) | Trusted sellers | High | R1.0 | KEEP | PR-01 | Identity data privacy | Verification stays; inside Telegram it becomes one guided step | Approved (RD-L04) |
| FR-ONB-008 | Verification wording | P0 | Implemented (IM2) | Trusted sellers | High | R1.0 | KEEP | PR-01 | Identity data privacy | Verification stays; inside Telegram it becomes one guided step | Approved (RD-L04) |
| FR-ONB-009 | Verification data confidentiality | P0 | Implemented (IM2) | Trusted sellers | High | R1.0 | KEEP | PR-01 | Identity data privacy | Verification stays; inside Telegram it becomes one guided step | Approved (RD-L04) |
| FR-ONB-010 | Verification scope statement | P0 | Implemented (IM2) | Trusted sellers | High | R1.0 | KEEP | PR-01 | Identity data privacy | Verification stays; inside Telegram it becomes one guided step | Approved (RD-L04) |
| FR-STORE-001 | Create store | P0 | Implemented (IM2/IM3) | Own online store | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | Approved (RD-L04) |
| FR-STORE-002 | Store limit per seller | P0 | Implemented (IM2/IM3) | Own online store | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | Approved (RD-L04) |
| FR-STORE-003 | Unique store identifier | P0 | Implemented (IM2/IM3) | Own online store | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | Approved (RD-L04) |
| FR-STORE-004 | Storefront slug | P0 | Implemented (IM2/IM3) | Own online store | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | Approved (RD-L04) |
| FR-STORE-005 | Store logo and banner | P0 | Implemented (IM2/IM3) | Own online store | High | R1.0 | SIMPLIFY | — | Tenant isolation | Logo first; banner optional and later (progressive disclosure) | Approved (RD-L04) |
| FR-STORE-006 | Store description | P0 | Implemented (IM2/IM3) | Own online store | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | Approved (RD-L04) |
| FR-STORE-007 | Store theme colors | P0 | Implemented (IM2/IM3) | Own online store | High | R1.0 | SIMPLIFY | — | Tenant isolation | Theme colour hidden under advanced settings with a good default | Approved (RD-L04) |
| FR-STORE-008 | Store contact information | P0 | Implemented (IM2/IM3) | Own online store | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | Approved (RD-L04) |
| FR-STORE-009 | Required store setup | P0 | Implemented (IM2/IM3) | Own online store | High | R1.0 | REDESIGN | — | Tenant isolation | Show setup as a short guided checklist with plain language; keep every gate, including OI-019 | Approved (RD-L04) |
| FR-STORE-010 | Publish store | P0 | Implemented (IM2/IM3) | Own online store | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | Approved (RD-L04) |
| FR-STORE-011 | Telegram storefront link | P0 | Implemented (IM2/IM3) | Own online store | High | R1.0 | REDESIGN | — | Tenant isolation | Make sharing a first-class action (share to chats, copy, QR) | Approved (RD-L04) |
| FR-STORE-012 | Pause and resume store | P0 | Implemented (IM2/IM3) | Own online store | High | R1.0 | KEEP | — | Tenant isolation | Keep, but under store settings rather than the main flow | Approved (RD-L04) |
| FR-STORE-013 | Suspended store behavior | P0 | Implemented (IM2/IM3) | Own online store | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | Approved (RD-L04) |
| FR-STORE-014 | Close store (Closing and Closed) | P0 | Implemented (IM2/IM3) | Own online store | High | R1.0 | KEEP | — | Tenant isolation | Keep closure with its safeguards under advanced settings | Approved (RD-L04) |
| FR-STORE-015 | Request ownership transfer | P1 | Not started | Own online store | High | R3 | DEFER | — | Tenant isolation | Ownership transfer is rare and complex | Approved (RD-L04) |
| FR-STORE-016 | Approve ownership transfer | P1 | Not started | Own online store | High | R3 | DEFER | — | Tenant isolation | Ownership transfer is rare and complex | Approved (RD-L04) |
| FR-STORE-017 | Single owner invariant | P0 | Implemented (IM2/IM3) | Own online store | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | Approved (RD-L04) |
| FR-STORE-018 | Store configuration | P0 | Implemented (IM2/IM3) | Own online store | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | Approved (RD-L04) |
| FR-STORE-019 | Store lifecycle states | P0 | Implemented (IM2/IM3) | Own online store | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | Approved (RD-L04) |
| FR-STORE-020 | Slug redirect and non-reuse | P0 | Implemented (IM2/IM3) | Own online store | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: create the store and share the link | Approved (RD-L04) |
| FR-STORE-021 | Cancel store closure | P0 | Implemented (IM2/IM3) | Own online store | High | R1.0 | KEEP | — | Tenant isolation | Keep under advanced settings | Approved (RD-L04) |
| FR-STORE-022 | Controlled closure of Draft stores | P0 | Implemented (IM2/IM3) | Own online store | High | R1.0 | KEEP | — | Tenant isolation | Keep under advanced settings | Approved (RD-L04) |
| FR-CAT-001 | Categories and subcategories | P0 | Implemented (IM3) | Products to sell | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: add products | Approved (RD-L04) |
| FR-CAT-002 | Simple product | P0 | Implemented (IM3) | Products to sell | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: add products | Approved (RD-L04) |
| FR-CAT-003 | Variable product and variants | P0 | Implemented (IM3) | Products to sell | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: add products | Approved (RD-L04) |
| FR-CAT-004 | Custom attributes | P0 | Implemented (IM3) | Products to sell | High | R1.0 | SIMPLIFY | — | Tenant isolation | Offer common options (size, colour) first; custom attributes behind 'more' | Approved (RD-L04) |
| FR-CAT-005 | Attribute templates | P0 | Implemented (IM3) | Products to sell | High | R1.0 | SIMPLIFY | — | Tenant isolation | Templates become suggestions inside the variant step | Approved (RD-L04) |
| FR-CAT-006 | Variant limit | P0 | Implemented (IM3) | Products to sell | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: add products | Approved (RD-L04) |
| FR-CAT-007 | Product limit | P0 | Implemented (IM3) | Products to sell | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: add products | Approved (RD-L04) |
| FR-CAT-008 | Automatic SKU generation | P0 | Implemented (IM3) | Products to sell | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: add products | Approved (RD-L04) |
| FR-CAT-009 | Manual SKU customization | P0 | Implemented (IM3) | Products to sell | High | R1.0 | SIMPLIFY | — | Tenant isolation | Automatic SKU by default; manual codes behind 'more' | Approved (RD-L04) |
| FR-CAT-010 | Product images | P0 | Implemented (IM3) | Products to sell | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: add products | Approved (RD-L04) |
| FR-CAT-011 | Variant-specific images | P0 | API only (IM3, OI-074) | Products to sell | High | R1.1 | DEFER | — | Tenant isolation | RD-L04: image-to-variant linking screen in Release 1.1; API kept (OI-074) | Approved |
| FR-CAT-012 | Image compression | P0 | Implemented (IM3) | Products to sell | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: add products | Approved (RD-L04) |
| FR-CAT-013 | Khmer and English product content | P0 | Implemented (IM3) | Products to sell | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: add products | Approved (RD-L04) |
| FR-CAT-014 | Product status | P0 | Implemented (IM3) | Products to sell | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: add products | Approved (RD-L04) |
| FR-CAT-015 | Archive product | P0 | Implemented (IM3) | Products to sell | High | R1.0 | KEEP | RD-L05 | Tenant isolation | RD-L05: permanent archive as a confirmed advanced action; everyday reversible hiding (FR-CAT-019, FR-CAT-021); OI-069 resolved | Approved |
| FR-CAT-016 | Delete unused draft | P0 | Implemented (IM3) | Products to sell | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: add products | Approved (RD-L04) |
| FR-CAT-017 | Restricted product handling | P0 | API only (IM3, OI-070) | Products to sell | High | R1.0 | KEEP | — | Tenant isolation | Moderation must be operable in the pilot (OI-070): needs a minimal administrator screen | Approved (RD-L04) |
| FR-CAT-018 | Physical products only | P0 | Implemented (IM3) | Products to sell | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: add products | Approved (RD-L04) |
| FR-CAT-019 | Hide product | P0 | Implemented (IM3) | Products to sell | High | R1.0 | KEEP | — | Tenant isolation | Core of the promise: add products | Approved (RD-L04) |
| FR-INV-001 | SKU inventory balances | P0 | Implemented (IM3) | No overselling | High | R1.0 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | Approved (RD-L04) |
| FR-INV-002 | Non-negative availability | P0 | Implemented (IM3) | No overselling | High | R1.0 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | Approved (RD-L04) |
| FR-INV-003 | Reservation at order submission | P0 | Not started | No overselling | High | R1.0 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | Approved (RD-L04) |
| FR-INV-004 | No overselling under concurrency | P0 | Not started | No overselling | High | R1.0 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | Approved (RD-L04) |
| FR-INV-005 | Exactly-once reservation | P0 | Not started | No overselling | High | R1.0 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | Approved (RD-L04) |
| FR-INV-006 | Reservation release | P0 | Not started | No overselling | High | R1.0 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | Approved (RD-L04) |
| FR-INV-007 | Release after payment reconciliation | P0 | Not started | No overselling | High | R1.0 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | Approved (RD-L04) |
| FR-INV-008 | Deduction at dispatch or collection | P0 | Not started | No overselling | High | R1.0 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | Approved (RD-L04) |
| FR-INV-009 | Inventory movement ledger | P0 | Implemented (IM3) | No overselling | High | R1.0 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | Approved (RD-L04) |
| FR-INV-010 | Manual stock adjustment | P0 | Implemented (IM3) | No overselling | High | R1.0 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | Approved (RD-L04) |
| FR-INV-011 | Adjustments preserve reservations | P0 | Implemented (IM3) | No overselling | High | R1.0 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | Approved (RD-L04) |
| FR-INV-012 | Initial stock and restock | P0 | Implemented (IM3) | No overselling | High | R1.0 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | Approved (RD-L04) |
| FR-INV-013 | External sales recording | P1 | Implemented (IM3) | No overselling | High | R1.0 | SIMPLIFY | Orders | Data integrity | Becomes one 'sold elsewhere' reason in the single stock update action | Approved (RD-L04) |
| FR-INV-014 | Low-stock thresholds | P1 | Implemented (IM3) | No overselling | High | R1.0 | SIMPLIFY | Orders | Data integrity | RD-L04: store default threshold in Release 1.0; per-SKU threshold screen in Release 1.1 (OI-074) | Approved |
| FR-INV-015 | Low-stock alert | P1 | Event recorded, not delivered (OI-071) | No overselling | High | R1.1 | DEFER | Orders | Data integrity | Keep in-app low-stock indicators; deliver Telegram alerts with notifications after the core order flow (OI-071) | Approved (RD-L04) |
| FR-INV-016 | Out-of-stock product visibility | P0 | Implemented (IM3) | No overselling | High | R1.0 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | Approved (RD-L04) |
| FR-INV-017 | Stock quantity visibility | P0 | Setting implemented (IM3); storefront display not started | No overselling | High | R1.0 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | Approved (RD-L04) |
| FR-INV-018 | Inventory history view | P0 | Implemented (IM3) | No overselling | High | R1.0 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | Approved (RD-L04) |
| FR-INV-019 | Bulk stock update | P1 | API only (IM3, OI-074) | No overselling | High | R1.1 | DEFER | Orders | Data integrity | RD-L04: bulk stock adjustments in Release 1.1; API kept (OI-074) | Approved |
| FR-INV-020 | Store-isolated inventory | P0 | Implemented (IM3) | No overselling | High | R1.0 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | Approved (RD-L04) |
| FR-INV-021 | Restock after return inspection | P0 | Not started | No overselling | High | R1.0 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | Approved (RD-L04) |
| FR-INV-022 | Balance integrity check | P0 | Not started | No overselling | High | R1.0 | KEEP | Orders | Data integrity | Background integrity job; invisible to sellers (not yet implemented) | Approved (RD-L04) |
| FR-INV-023 | Authorized correction for missing stock | P0 | Movement type only (IM3) | No overselling | High | R1.0 | KEEP | Orders | Data integrity | Needed with orders (missing stock) | Approved (RD-L04) |
| FR-INV-024 | Non-sellable returned stock | P0 | Not started | No overselling | High | R1.0 | KEEP | Orders | Data integrity | Stock correctness protects sellers and customers; complexity stays in the backend | Approved (RD-L04) |
| FR-PRICE-001 | Base product price | P0 | Implemented (IM3) | Correct prices | High | R1.0 | KEEP | — | Consumer protection | Exact pricing is essential | Approved (RD-L04) |
| FR-PRICE-002 | Variant-specific price | P0 | Implemented (IM3) | Correct prices | High | R1.0 | KEEP | — | Consumer protection | Exact pricing is essential | Approved (RD-L04) |
| FR-PRICE-003 | Primary store currency | P0 | Implemented (IM3) | Correct prices | High | R1.0 | KEEP | — | Consumer protection | Exact pricing is essential | Approved (RD-L04) |
| FR-PRICE-004 | Primary currency change restriction | P0 | Partial (currency fixed at creation) | Correct prices | High | R1.0 | KEEP | — | Consumer protection | Exact pricing is essential | Approved (RD-L04) |
| FR-PRICE-005 | Optional converted price display | P1 | Not started | Correct prices | High | R2 | DEFER | — | Consumer protection | RD-L04: automatic currency conversion deferred (not removed), subject to reliable exchange-rate requirements (OI-006, OI-030) | Approved |
| FR-PRICE-006 | Settlement currency | P0 | Not started | Correct prices | High | R1.0 | KEEP | — | Consumer protection | Exact pricing is essential | Approved (RD-L04) |
| FR-PRICE-007 | Currency rounding | P0 | Implemented (IM3) | Correct prices | High | R1.0 | KEEP | — | Consumer protection | Exact pricing is essential | Approved (RD-L04) |
| FR-PRICE-008 | Private cost price | P1 | Implemented (IM3) | Correct prices | High | R1.0 | SIMPLIFY | — | Consumer protection | Optional field under 'more' | Approved (RD-L04) |
| FR-PRICE-009 | Basic discounts and sale prices | P1 | API only (IM3) | Correct prices | High | R1.1 | DEFER | — | Consumer protection | RD-L04: simple promotions in Release 1.1; complex promotions later | Approved |
| FR-PRICE-010 | Price snapshot | P0 | Not started | Correct prices | High | R1.0 | KEEP | — | Consumer protection | Exact pricing is essential | Approved (RD-L04) |
| FR-SHOP-001 | Mini App entry by store link | P0 | Partial (IM2 public store page) | Customers can buy | High | R1.0 | KEEP | Store publication | Public data exposure | Core customer experience | Approved (RD-L04) |
| FR-SHOP-002 | Store branding and attribution display | P0 | Partial (IM2 public store page) | Customers can buy | High | R1.0 | KEEP | Store publication | Public data exposure | Core customer experience | Approved (RD-L04) |
| FR-SHOP-003 | Category browsing | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Store publication | Public data exposure | Core customer experience | Approved (RD-L04) |
| FR-SHOP-004 | Product listing with pagination | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Store publication | Public data exposure | Core customer experience | Approved (RD-L04) |
| FR-SHOP-005 | Product search | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Store publication | Public data exposure | Core customer experience | Approved (RD-L04) |
| FR-SHOP-006 | Product filtering | P0 | Not started | Customers can buy | High | R1.0 | SIMPLIFY | Store publication | Public data exposure | Category and in-stock filters only | Approved (RD-L04) |
| FR-SHOP-007 | Product details | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Store publication | Public data exposure | Core customer experience | Approved (RD-L04) |
| FR-SHOP-008 | Variant selection | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Store publication | Public data exposure | Core customer experience | Approved (RD-L04) |
| FR-SHOP-009 | Availability display | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Store publication | Public data exposure | Core customer experience | Approved (RD-L04) |
| FR-SHOP-010 | Price display | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Store publication | Public data exposure | Core customer experience | Approved (RD-L04) |
| FR-SHOP-011 | Image viewing | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Store publication | Public data exposure | Core customer experience | Approved (RD-L04) |
| FR-SHOP-012 | Storefront language | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Store publication | Public data exposure | Core customer experience | Approved (RD-L04) |
| FR-SHOP-013 | Unavailable store notice | P0 | Partial (IM2 public store page) | Customers can buy | High | R1.0 | KEEP | Store publication | Public data exposure | Core customer experience | Approved (RD-L04) |
| FR-SHOP-014 | Suspended store notice | P0 | Partial (IM2 public store page) | Customers can buy | High | R1.0 | KEEP | Store publication | Public data exposure | Core customer experience | Approved (RD-L04) |
| FR-SHOP-015 | Purchasable products only | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Store publication | Public data exposure | Core customer experience | Approved (RD-L04) |
| FR-SHOP-016 | Seller contact from storefront | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Store publication | Public data exposure | Core customer experience | Approved (RD-L04) |
| FR-SHOP-017 | Public read-only browsing | P0 | Partial (IM2 public store page) | Customers can buy | High | R1.0 | KEEP | Store publication | Public data exposure | Core customer experience | Approved (RD-L04) |
| FR-SHOP-018 | Advanced filters and sorting | P1 | Not started | Customers can buy | High | R2 | DEFER | Store publication | Public data exposure | Advanced filters and sorting not needed for small catalogs | Approved (RD-L04) |
| FR-CART-001 | One cart per store | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Storefront | — | Core customer experience | Approved (RD-L04) |
| FR-CART-002 | Persistent cart | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Storefront | — | Core customer experience | Approved (RD-L04) |
| FR-CART-003 | Add variant to cart | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Storefront | — | Core customer experience | Approved (RD-L04) |
| FR-CART-004 | Remove item | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Storefront | — | Core customer experience | Approved (RD-L04) |
| FR-CART-005 | Update quantity | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Storefront | — | Core customer experience | Approved (RD-L04) |
| FR-CART-006 | No reservation from cart | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Storefront | — | Core customer experience | Approved (RD-L04) |
| FR-CART-007 | Availability revalidation in cart | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Storefront | — | Core customer experience | Approved (RD-L04) |
| FR-CART-008 | Price revalidation in cart | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Storefront | — | Core customer experience | Approved (RD-L04) |
| FR-CART-009 | Cart totals | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Storefront | — | Core customer experience | Approved (RD-L04) |
| FR-CART-010 | Archived and unavailable items | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Storefront | — | Core customer experience | Approved (RD-L04) |
| FR-CART-011 | No cross-store mixing | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Storefront | — | Core customer experience | Approved (RD-L04) |
| FR-CHK-001 | Telegram identity required | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | Approved (RD-L04) |
| FR-CHK-002 | Contact phone | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | Approved (RD-L04) |
| FR-CHK-003 | Fulfillment method selection | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | Approved (RD-L04) |
| FR-CHK-004 | Delivery address | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | Approved (RD-L04) |
| FR-CHK-005 | Map pin and delivery instructions | P0 | Not started | Customers can buy | High | R1.0 | SIMPLIFY | Cart, payments, fulfillment | Consumer protection, OI-019 | Map pin optional; address text and Telegram location share where available | Approved (RD-L04) |
| FR-CHK-006 | Delivery zone and fee | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | Approved (RD-L04) |
| FR-CHK-007 | Payment method selection | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | Approved (RD-L04) |
| FR-CHK-008 | Charge disclosure before submission | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | Approved (RD-L04) |
| FR-CHK-009 | Final price validation | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | Approved (RD-L04) |
| FR-CHK-010 | Final stock validation | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | Approved (RD-L04) |
| FR-CHK-011 | Atomic order creation | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | Approved (RD-L04) |
| FR-CHK-012 | Duplicate submission protection | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | Approved (RD-L04) |
| FR-CHK-013 | Store state at submission | P0 | Not started | Customers can buy | High | R1.0 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Core customer experience | Approved (RD-L04) |
| FR-CHK-014 | Required customer disclosures | P0 | Structure implemented (IM3 disclosures); legal open (OI-019) | Customers can buy | High | R1.0 | KEEP | Cart, payments, fulfillment | Consumer protection, OI-019 | Legal gate for real paid orders (OI-019); never bypassed | Approved (RD-L04) |
| FR-ORDER-001 | Order belongs to one store | P0 | Not started | Sellers get orders | High | R1.0 | KEEP | Checkout | Order integrity | Core: receive and manage orders | Approved (RD-L04) |
| FR-ORDER-002 | Unique order reference | P0 | Not started | Sellers get orders | High | R1.0 | KEEP | Checkout | Order integrity | Core: receive and manage orders | Approved (RD-L04) |
| FR-ORDER-003 | Immutable order snapshot | P0 | Not started | Sellers get orders | High | R1.0 | KEEP | Checkout | Order integrity | Core: receive and manage orders | Approved (RD-L04) |
| FR-ORDER-004 | Order received notification | P0 | Not started | Sellers get orders | High | R1.0 | KEEP | Checkout | Order integrity | Core: receive and manage orders | Approved (RD-L04) |
| FR-ORDER-005 | Accept order | P0 | Not started | Sellers get orders | High | R1.0 | KEEP | Checkout | Order integrity | Core: receive and manage orders | Approved (RD-L04) |
| FR-ORDER-006 | Reject order | P0 | Not started | Sellers get orders | High | R1.0 | KEEP | Checkout | Order integrity | Core: receive and manage orders | Approved (RD-L04) |
| FR-ORDER-007 | Confirmation deadline | P0 | Not started | Sellers get orders | High | R1.0 | KEEP | Checkout | Order integrity | Core: receive and manage orders | Approved (RD-L04) |
| FR-ORDER-008 | Confirmation deadline expiry | P0 | Not started | Sellers get orders | High | R1.0 | KEEP | Checkout | Order integrity | Core: receive and manage orders | Approved (RD-L04) |
| FR-ORDER-009 | No editing of submitted orders | P0 | Not started | Sellers get orders | High | R1.0 | KEEP | Checkout | Order integrity | Core: receive and manage orders | Approved (RD-L04) |
| FR-ORDER-010 | Separate status dimensions | P0 | Not started | Sellers get orders | High | R1.0 | SIMPLIFY | Checkout | Order integrity | Keep separate status dimensions in the backend; show one plain status line to users | Approved (RD-L04) |
| FR-ORDER-011 | Valid and recorded transitions | P0 | Not started | Sellers get orders | High | R1.0 | KEEP | Checkout | Order integrity | Core: receive and manage orders | Approved (RD-L04) |
| FR-ORDER-012 | Seller order list and details | P0 | Not started | Sellers get orders | High | R1.0 | KEEP | Checkout | Order integrity | Core: receive and manage orders | Approved (RD-L04) |
| FR-ORDER-013 | Customer order history and tracking | P0 | Not started | Sellers get orders | High | R1.0 | KEEP | Checkout | Order integrity | Core: receive and manage orders | Approved (RD-L04) |
| FR-ORDER-014 | Reorder | P1 | Not started | Sellers get orders | High | R2 | DEFER | Checkout | Order integrity | Reorder is convenient, not essential | Approved (RD-L04) |
| FR-ORDER-015 | Order completion | P0 | Not started | Sellers get orders | High | R1.0 | KEEP | Checkout | Order integrity | Core: receive and manage orders | Approved (RD-L04) |
| FR-ORDER-016 | Order record retention | P0 | Not started | Sellers get orders | High | R1.0 | KEEP | Checkout | Order integrity | Core: receive and manage orders | Approved (RD-L04) |
| FR-ORDER-017 | Cancel accepted order for missing stock | P0 | Not started | Sellers get orders | High | R1.0 | KEEP | Checkout | Order integrity | Core: receive and manage orders | Approved (RD-L04) |
| FR-ORDER-018 | No silent reactivation | P0 | Not started | Sellers get orders | High | R1.0 | KEEP | Checkout | Order integrity | Core: receive and manage orders | Approved (RD-L04) |
| FR-ORDER-019 | Test order visibility | P0 | Not started | Sellers get orders | High | R1.0 | SIMPLIFY | Checkout | Order integrity | Test orders as a simple 'try your store' action | Approved (RD-L04) |
| FR-PAY-001 | Enabled payment methods | P0 | Implemented (IM2) | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-002 | KHQR payment details | P0 | Implemented (IM2) | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-003 | Bank transfer details | P0 | Implemented (IM2) | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-004 | Cash payment options | P0 | Implemented (IM2) | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-005 | Protected payment detail changes | P0 | Implemented (IM2) | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-006 | Payment instructions after confirmation | P0 | Not started | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-007 | Online payment deadline | P0 | Not started | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-008 | No online payment before confirmation | P0 | Not started | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-009 | Payment evidence submission | P0 | Not started | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-010 | Evidence is not proof | P0 | Not started | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-011 | Manual payment verification | P0 | Not started | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-012 | Payment rejection | P0 | Not started | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-013 | Duplicate reference warning | P0 | Not started | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-014 | Idempotent payment verification | P0 | Not started | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-015 | Payment deadline expiry | P0 | Not started | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-016 | Payment reconciliation | P0 | Not started | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Reconciliation stays in the backend; sellers see a clear 'check payment' task | Approved (RD-L04) |
| FR-PAY-017 | Full payment only | P0 | Not started | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-018 | Cash collection recording | P0 | Not started | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-019 | Payment history | P0 | Not started | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-020 | Digital order summary | P0 | Not started | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-021 | Verified payment receipt | P1 | Not started | Get paid safely | High | R2 | DEFER | Orders | Payment safety, no custody | Verified payment receipt after the core flow | Approved (RD-L04) |
| FR-PAY-022 | No custody of funds | P0 | Policy enforced by design (IM2) | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-023 | No banking credentials | P0 | Policy enforced by design (IM2) | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-024 | Payment evidence access | P0 | Partial (IM2 ownership evidence access) | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-025 | Automated KHQR verification | P2 | Not started | Get paid safely | High | R3 | DEFER | Orders | Payment safety, no custody | RD-L04: Release 3 candidate; may be brought forward if justified and approved (OI-044) | Approved |
| FR-PAY-026 | Dynamic payment generation | P2 | Not started | Get paid safely | High | R3 | DEFER | Orders | Payment safety, no custody | P2 | Approved (RD-L04) |
| FR-PAY-027 | Reconciliation escalation | P0 | Not started | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-028 | Late payment handling | P0 | Not started | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-029 | Payment instruction snapshot | P0 | Not started | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-030 | Payment mismatch reconciliation | P0 | Not started | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-PAY-031 | Suspicious payment configuration handling | P0 | Implemented (IM2) | Get paid safely | High | R1.0 | KEEP | Orders | Payment safety, no custody | Payment safeguards are mandatory; manual verification stays | Approved (RD-L04) |
| FR-FUL-001 | Fulfillment configuration | P0 | Implemented (IM2) | Deliver orders | High | R1.0 | KEEP | Orders | — | Core: deliver or hand over | Approved (RD-L04) |
| FR-FUL-002 | Delivery zones and fees | P0 | Implemented (IM2) | Deliver orders | High | R1.0 | KEEP | Orders | — | Core: deliver or hand over | Approved (RD-L04) |
| FR-FUL-003 | Pickup location | P0 | Implemented (IM2) | Deliver orders | High | R1.0 | KEEP | Orders | — | Core: deliver or hand over | Approved (RD-L04) |
| FR-FUL-004 | Pickup instructions | P0 | Implemented (IM2) | Deliver orders | High | R1.0 | KEEP | Orders | — | Core: deliver or hand over | Approved (RD-L04) |
| FR-FUL-005 | Estimated delivery period | P0 | Implemented (IM2) | Deliver orders | High | R1.0 | KEEP | Orders | — | Core: deliver or hand over | Approved (RD-L04) |
| FR-FUL-006 | Preparing status | P0 | Not started | Deliver orders | High | R1.0 | KEEP | Orders | — | Core: deliver or hand over | Approved (RD-L04) |
| FR-FUL-007 | Dispatch with payment gate | P0 | Not started | Deliver orders | High | R1.0 | KEEP | Orders | — | Core: deliver or hand over | Approved (RD-L04) |
| FR-FUL-008 | Ready for pickup | P0 | Not started | Deliver orders | High | R1.0 | KEEP | Orders | — | Core: deliver or hand over | Approved (RD-L04) |
| FR-FUL-009 | Collection with payment gate | P0 | Not started | Deliver orders | High | R1.0 | KEEP | Orders | — | Core: deliver or hand over | Approved (RD-L04) |
| FR-FUL-010 | Delivered confirmation | P0 | Not started | Deliver orders | High | R1.0 | KEEP | Orders | — | Core: deliver or hand over | Approved (RD-L04) |
| FR-FUL-011 | Collected confirmation record | P0 | Not started | Deliver orders | High | R1.0 | KEEP | Orders | — | Core: deliver or hand over | Approved (RD-L04) |
| FR-FUL-012 | Failed delivery | P0 | Not started | Deliver orders | High | R1.0 | KEEP | Orders | — | Core: deliver or hand over | Approved (RD-L04) |
| FR-FUL-013 | Customer fulfillment visibility | P0 | Not started | Deliver orders | High | R1.0 | KEEP | Orders | — | Core: deliver or hand over | Approved (RD-L04) |
| FR-FUL-014 | Delivery OTP | P2 | Not started | Deliver orders | High | R3 | DEFER | Orders | — | P2 | Approved (RD-L04) |
| FR-FUL-015 | Courier integrations | P2 | Not started | Deliver orders | High | R3 | DEFER | Orders | — | P2 | Approved (RD-L04) |
| FR-FUL-016 | Out for delivery | P0 | Not started | Deliver orders | High | R1.0 | SIMPLIFY | Orders | — | Optional step; dispatch can go straight to delivered | Approved (RD-L04) |
| FR-FUL-017 | Redelivery with customer agreement | P0 | Not started | Deliver orders | High | R1.0 | KEEP | Orders | — | Core: deliver or hand over | Approved (RD-L04) |
| FR-FUL-018 | Returned undelivered goods | P0 | Not started | Deliver orders | High | R1.0 | KEEP | Orders | — | Core: deliver or hand over | Approved (RD-L04) |
| FR-FUL-019 | Pickup collection period and uncollected pickup cancellation | P0 | Partial (collection period setting, IM2) | Deliver orders | High | R1.0 | KEEP | Orders | — | Core: deliver or hand over | Approved (RD-L04) |
| FR-RET-001 | Cancel before confirmation | P0 | Not started | Customer protection | Medium | R1.0 | KEEP | Orders, payments | Consumer protection, OI-019 | Customer cancellation before confirmation is essential | Approved (RD-L04) |
| FR-RET-002 | Cancellation request after confirmation | P0 | Not started | Customer protection | Medium | R1.0 | KEEP | Orders, payments | Consumer protection, OI-019 | Essential cancellation request | Approved (RD-L04) |
| FR-RET-003 | Seller cancellation review | P0 | Not started | Customer protection | Medium | R1.0 | KEEP | Orders, payments | Consumer protection, OI-019 | Essential | Approved (RD-L04) |
| FR-RET-004 | Release on approved cancellation | P0 | Not started | Customer protection | Medium | R1.0 | KEEP | Orders, payments | Consumer protection, OI-019 | Stock release on cancellation | Approved (RD-L04) |
| FR-RET-005 | Refund obligation on paid cancellation | P0 | Not started | Customer protection | Medium | R1.0 | KEEP | Orders, payments | Consumer protection, OI-019 | Refund obligation is a legal and trust requirement | Approved (RD-L04) |
| FR-RET-006 | No cancellation after handover | P0 | Not started | Customer protection | Medium | R1.0 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | Approved (RD-L04) |
| FR-RET-007 | Return request | P0 | Not started | Customer protection | Medium | R1.0 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | Approved (RD-L04) |
| FR-RET-008 | Return eligibility | P0 | Not started | Customer protection | Medium | R1.0 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | Approved (RD-L04) |
| FR-RET-009 | Seller return policy | P0 | Implemented (IM2 policies) | Customer protection | Medium | R1.0 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | Approved (RD-L04) |
| FR-RET-010 | Seller return review | P0 | Not started | Customer protection | Medium | R1.0 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | Approved (RD-L04) |
| FR-RET-011 | Inspection outcome | P0 | Not started | Customer protection | Medium | R1.0 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | Approved (RD-L04) |
| FR-RET-012 | Refund record | P0 | Not started | Customer protection | Medium | R1.0 | KEEP | Orders, payments | Consumer protection, OI-019 | Refund record | Approved (RD-L04) |
| FR-RET-013 | Refund limit | P0 | Not started | Customer protection | Medium | R1.0 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | Approved (RD-L04) |
| FR-RET-014 | Refund status | P0 | Not started | Customer protection | Medium | R1.0 | KEEP | Orders, payments | Consumer protection, OI-019 | Refund status for the customer | Approved (RD-L04) |
| FR-RET-015 | Cancellation and return management interface | P1 | Not started | Customer protection | Medium | R1.0 | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | One 'requests' list inside order management instead of a separate interface | Approved (RD-L04) |
| FR-RET-016 | Refund tracking interface | P1 | Not started | Customer protection | Medium | R1.0 | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Refund status inside the order | Approved (RD-L04) |
| FR-RET-017 | Complaint submission channel | P0 | Not started | Customer protection | Medium | R1.0 | KEEP | Orders, payments | Consumer protection, OI-019 | A complaint channel is a customer-protection requirement | Approved (RD-L04) |
| FR-RET-018 | Complaint reporting interface | P1 | Not started | Customer protection | Medium | R2 | DEFER | Orders, payments | Consumer protection, OI-019 | Complaint reporting interface after the pilot; channel kept | Approved (RD-L04) |
| FR-RET-019 | Refund acknowledgment and initiation targets | P0 | Not started | Customer protection | Medium | R1.0 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | Approved (RD-L04) |
| FR-RET-020 | Refund failure and escalation | P0 | Not started | Customer protection | Medium | R1.0 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | Approved (RD-L04) |
| FR-RET-021 | System withdrawal of cancellation requests | P0 | Not started | Customer protection | Medium | R1.0 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | Approved (RD-L04) |
| FR-RET-022 | Dispute closure separate from refund completion | P0 | Not started | Customer protection | Medium | R1.0 (minimal) | SIMPLIFY | Orders, payments | Consumer protection, OI-019 | Cancellation and refunds are needed; the return workflow can start minimal and manual | Approved (RD-L04) |
| FR-NOTIF-001 | Centralized bot | P0 | Implemented (IM2) | Know what happens | High | R1.0 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | Approved (RD-L04) |
| FR-NOTIF-002 | Seller bot account linking | P0 | Implemented (IM2) | Know what happens | High | R1.0 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | Approved (RD-L04) |
| FR-NOTIF-003 | Unlink and relink bot | P0 | Implemented (IM2) | Know what happens | High | R1.0 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | Approved (RD-L04) |
| FR-NOTIF-004 | Store-labeled notifications | P0 | Not started | Know what happens | High | R1.0 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | Approved (RD-L04) |
| FR-NOTIF-005 | New order notification | P0 | Not started | Know what happens | High | R1.0 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | Approved (RD-L04) |
| FR-NOTIF-006 | Payment submission notification | P0 | Not started | Know what happens | High | R1.0 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | Approved (RD-L04) |
| FR-NOTIF-007 | Cancellation notification | P0 | Not started | Know what happens | High | R1.0 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | Approved (RD-L04) |
| FR-NOTIF-008 | Return notification | P0 | Not started | Know what happens | High | R1.0 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | Approved (RD-L04) |
| FR-NOTIF-009 | Low-stock notification | P1 | Not started | Know what happens | High | R1.1 | DEFER | Bot linking | Messaging permissions | See FR-INV-015 (OI-071) | Approved (RD-L04) |
| FR-NOTIF-010 | Accept from bot | P0 | Not started | Know what happens | High | R1.0 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | Approved (RD-L04) |
| FR-NOTIF-011 | Reject from bot | P0 | Not started | Know what happens | High | R1.0 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | Approved (RD-L04) |
| FR-NOTIF-012 | Fulfillment actions from bot | P0 | Not started | Know what happens | High | R1.0 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | Approved (RD-L04) |
| FR-NOTIF-013 | Callback authorization | P0 | Not started | Know what happens | High | R1.0 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | Approved (RD-L04) |
| FR-NOTIF-014 | Duplicate and replayed actions | P0 | Not started | Know what happens | High | R1.0 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | Approved (RD-L04) |
| FR-NOTIF-015 | Customer notifications within permissions | P0 | Not started | Know what happens | High | R1.0 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | Approved (RD-L04) |
| FR-NOTIF-016 | Notification retry | P0 | Not started | Know what happens | High | R1.0 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | Approved (RD-L04) |
| FR-NOTIF-017 | Notification delivery log | P0 | Not started | Know what happens | High | R1.0 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | Approved (RD-L04) |
| FR-NOTIF-018 | Dashboard fallback | P0 | Not started | Know what happens | High | R1.0 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | Approved (RD-L04) |
| FR-NOTIF-019 | Notification failure isolation | P0 | Not started | Know what happens | High | R1.0 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | Approved (RD-L04) |
| FR-NOTIF-020 | Notification language | P0 | Not started | Know what happens | High | R1.0 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | Approved (RD-L04) |
| FR-NOTIF-021 | Staff group notifications | P2 | Not started | Know what happens | High | R3 | DEFER | Bot linking | Messaging permissions | P2 staff | Approved (RD-L04) |
| FR-NOTIF-022 | Branded seller bots | P2 | Not started | Know what happens | High | R3 | DEFER | Bot linking | Messaging permissions | P2 branded bots | Approved (RD-L04) |
| FR-NOTIF-023 | Durable notification events | P0 | Partial (outbox, IM0) | Know what happens | High | R1.0 | KEEP | Bot linking | Messaging permissions | Telegram notifications are central to selling inside Telegram | Approved (RD-L04) |
| FR-ANLY-001 | Sales summary | P1 | Not started | Business insight | Low–Medium | R1.0 | ADD | Orders | — | Promote a basic sales summary (orders and revenue today and this week) to the first release, as the owner's vision lists it | Approved (RD-L04) |
| FR-ANLY-002 | Order summary | P1 | Not started | Business insight | Low–Medium | R1.0 | SIMPLIFY | Orders | — | Merged into the basic sales summary | Approved (RD-L04) |
| FR-ANLY-003 | Product performance | P1 | Not started | Business insight | Low–Medium | R2 | DEFER | Orders | — | Beyond a basic sales summary, analytics is not essential for first sales | Approved (RD-L04) |
| FR-ANLY-004 | Inventory summary | P1 | Not started | Business insight | Low–Medium | R2 | DEFER | Orders | — | Beyond a basic sales summary, analytics is not essential for first sales | Approved (RD-L04) |
| FR-ANLY-005 | Estimated gross profit | P1 | Not started | Business insight | Low–Medium | R2 | DEFER | Orders | — | Beyond a basic sales summary, analytics is not essential for first sales | Approved (RD-L04) |
| FR-ANLY-006 | Date filtering | P1 | Not started | Business insight | Low–Medium | R2 | DEFER | Orders | — | Beyond a basic sales summary, analytics is not essential for first sales | Approved (RD-L04) |
| FR-ANLY-007 | Store-level scope | P1 | Not started | Business insight | Low–Medium | R2 | DEFER | Orders | — | Beyond a basic sales summary, analytics is not essential for first sales | Approved (RD-L04) |
| FR-ANLY-008 | Analytics export | P1 | Not started | Business insight | Low–Medium | — | SUPERSEDED | Orders | — | RD-L04: redundant analytics export removed from the planned scope; FR-DATA-017 (sales report export, R2) is the alternative | Approved |
| FR-CUST-001 | Store customer directory | P1 | Not started | Repeat customers | Low | R2 | DEFER | Orders | Personal data | Customer directory is not essential for first sales | Approved (RD-L04) |
| FR-CUST-002 | Customer purchase history | P1 | Not started | Repeat customers | Low | R2 | DEFER | Orders | Personal data | Customer directory is not essential for first sales | Approved (RD-L04) |
| FR-CUST-003 | Data minimization | P1 | Not started | Repeat customers | Low | R1.0 | KEEP | Orders | Personal data | Data minimization applies from the first order | Approved (RD-L04) |
| FR-CUST-004 | No cross-store profiling | P0 | By design (store-isolated records) | Repeat customers | Low | R1.0 | KEEP | Orders | Personal data | Store isolation of customer data | Approved (RD-L04) |
| FR-CUST-005 | Customer access to own data | P0 | Not started | Repeat customers | Low | R1.0 | KEEP | Orders | Personal data | Customers see their own orders | Approved (RD-L04) |
| FR-ADMIN-001 | Verification review queue | P0 | Implemented (IM1/IM2) | Safe platform | High | R1.0 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | Approved (RD-L04) |
| FR-ADMIN-002 | Seller account administration | P0 | Implemented (IM1/IM2) | Safe platform | High | R1.0 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | Approved (RD-L04) |
| FR-ADMIN-003 | Store administration | P0 | Implemented (IM1/IM2) | Safe platform | High | R1.0 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | Approved (RD-L04) |
| FR-ADMIN-004 | Order lookup for support | P0 | Not started | Safe platform | High | R1.0 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | Approved (RD-L04) |
| FR-ADMIN-005 | Store suspension and reinstatement | P0 | Implemented (IM1/IM2) | Safe platform | High | R1.0 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | Approved (RD-L04) |
| FR-ADMIN-006 | Prohibited product enforcement | P0 | API only (IM3, OI-070) | Safe platform | High | R1.0 | KEEP | — | Administrative access | Minimum moderation screen needed for the pilot (OI-070) | Approved (RD-L04) |
| FR-ADMIN-007 | Complaint management | P0 | Not started | Safe platform | High | R1.0 | SIMPLIFY | — | Administrative access | Minimal complaint queue linked to orders | Approved (RD-L04) |
| FR-ADMIN-008 | Configurable platform limits | P0 | Partial (overrides; OI-068) | Safe platform | High | R1.0 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | Approved (RD-L04) |
| FR-ADMIN-009 | Platform default settings | P0 | Not started | Safe platform | High | R2 | DEFER | — | Administrative access | Defaults managed by migration until the administrator tools milestone (OI-068) | Approved (RD-L04) |
| FR-ADMIN-010 | Audit history view | P0 | Not started | Safe platform | High | R1.0 | SIMPLIFY | — | Administrative access | Minimal audit search for support | Approved (RD-L04) |
| FR-ADMIN-011 | Controlled administrator data access | P0 | Implemented (IM2 evidence links) | Safe platform | High | R1.0 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | Approved (RD-L04) |
| FR-ADMIN-012 | Operational visibility | P0 | Partial (health endpoints) | Safe platform | High | R1.0 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | Approved (RD-L04) |
| FR-ADMIN-013 | Administrator accounts | P0 | Implemented (IM1/IM2) | Safe platform | High | R1.0 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | Approved (RD-L04) |
| FR-ADMIN-014 | Ownership transfer review | P1 | Not started | Safe platform | High | R3 | DEFER | — | Administrative access | Follows ownership transfer | Approved (RD-L04) |
| FR-ADMIN-015 | Administrator re-authentication | P0 | Implemented (IM1/IM2) | Safe platform | High | R1.0 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | Approved (RD-L04) |
| FR-ADMIN-016 | Support-purpose customer data access | P0 | Not started | Safe platform | High | R1.0 | KEEP | — | Administrative access | Needed for order support | Approved (RD-L04) |
| FR-ADMIN-017 | Audited platform limit exceptions | P0 | Implemented (IM1/IM2) | Safe platform | High | R1.0 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | Approved (RD-L04) |
| FR-ADMIN-018 | Moderation actions | P0 | API only (IM3, OI-070) | Safe platform | High | R1.0 | KEEP | — | Administrative access | Minimum moderation screen needed for the pilot (OI-070) | Approved (RD-L04) |
| FR-ADMIN-019 | Security lockdown resolution | P0 | Partial (IM1 lockdown) | Safe platform | High | R1.0 (minimal) | KEEP | — | Administrative access | Minimum operations needed for a safe pilot | Approved (RD-L04) |
| FR-GOV-001 | Audit event recording | P0 | Implemented (IM0) | Trust and compliance | High | R1.0 | KEEP | — | Audit, retention, legal | Mandatory safeguards; invisible to sellers | Approved (RD-L04) |
| FR-GOV-002 | Audit immutability | P0 | Implemented (IM0) | Trust and compliance | High | R1.0 | KEEP | — | Audit, retention, legal | Mandatory safeguards; invisible to sellers | Approved (RD-L04) |
| FR-GOV-003 | Retention enforcement | P0 | Not started | Trust and compliance | High | R1.0 | KEEP | — | Audit, retention, legal | Mandatory safeguards; invisible to sellers | Approved (RD-L04) |
| FR-GOV-004 | Deletion requests | P0 | Not started | Trust and compliance | High | R1.0 | KEEP | — | Audit, retention, legal | Mandatory safeguards; invisible to sellers | Approved (RD-L04) |
| FR-GOV-005 | Isolated seller test orders | P0 | Not started | Trust and compliance | High | R1.0 | SIMPLIFY | — | Audit, retention, legal | Test orders as a simple seller action | Approved (RD-L04) |
| FR-GOV-006 | KPI event capture | P0 | Not started | Trust and compliance | High | R1.0 | KEEP | — | Audit, retention, legal | Mandatory safeguards; invisible to sellers | Approved (RD-L04) |
| FR-GOV-007 | Commercial safety gate checklist | P0 | Not started | Trust and compliance | High | R1.0 | KEEP | — | Audit, retention, legal | Mandatory safeguards; invisible to sellers | Approved (RD-L04) |
| FR-GOV-008 | Legal holds | P0 | Not started | Trust and compliance | High | R1.0 | KEEP | — | Audit, retention, legal | Mandatory safeguards; invisible to sellers | Approved (RD-L04) |
| FR-GOV-009 | Release gate records | P0 | Not started | Trust and compliance | High | R1.0 | KEEP | — | Audit, retention, legal | Mandatory safeguards; invisible to sellers | Approved (RD-L04) |
| FR-PLAN-001 | Entitlement model | P1 | Partial (limits as settings) | Fair terms | Medium | R1.0 | SIMPLIFY | — | Commercial | Limits as platform settings only | Approved (RD-L04) |
| FR-PLAN-002 | Free entitlement set | P1 | Partial (limits as settings) | Fair terms | Medium | R1.0 | SIMPLIFY | — | Commercial | Limits as platform settings only | Approved (RD-L04) |
| FR-PLAN-003 | No billing in MVP | P1 | Policy (no code needed) | Fair terms | Medium | R1.0 | KEEP | — | Commercial | Free launch terms stay; billing stays P2 | Approved (RD-L04) |
| FR-PLAN-004 | No transaction commission | P0 | Policy (no code needed) | Fair terms | Medium | R1.0 | KEEP | — | Commercial | Free launch terms stay; billing stays P2 | Approved (RD-L04) |
| FR-PLAN-005 | Mandatory attribution | P0 | Not started | Fair terms | Medium | R1.0 | KEEP | — | Commercial | Free launch terms stay; billing stays P2 | Approved (RD-L04) |
| FR-PLAN-006 | No commercial order quota | P0 | Policy (no code needed) | Fair terms | Medium | R1.0 | KEEP | — | Commercial | Free launch terms stay; billing stays P2 | Approved (RD-L04) |
| FR-PLAN-007 | Subscription billing | P2 | Not started | Fair terms | Medium | R3 | DEFER | — | Commercial | P2 | Approved (RD-L04) |
| FR-PLAN-008 | Employee management | P2 | Not started | Fair terms | Medium | R3 | DEFER | — | Commercial | P2 staff | Approved (RD-L04) |
| FR-LOC-001 | Khmer and English interfaces | P0 | Implemented (IM0–IM3; Khmer provisional) | Local language | High | R1.0 | KEEP | — | — | Khmer and English are core for Cambodia | Approved (RD-L04) |
| FR-LOC-002 | Language selection | P0 | Implemented (IM0–IM3; Khmer provisional) | Local language | High | R1.0 | KEEP | — | — | Khmer and English are core for Cambodia | Approved (RD-L04) |
| FR-LOC-003 | Khmer text support | P0 | Implemented (IM0–IM3; Khmer provisional) | Local language | High | R1.0 | KEEP | — | — | Khmer and English are core for Cambodia | Approved (RD-L04) |
| FR-LOC-004 | Content translation fallback | P0 | Implemented (IM0–IM3; Khmer provisional) | Local language | High | R1.0 | KEEP | — | — | Khmer and English are core for Cambodia | Approved (RD-L04) |
| FR-LOC-005 | Localized system messages | P0 | Implemented (IM0–IM3; Khmer provisional) | Local language | High | R1.0 | KEEP | — | — | Khmer and English are core for Cambodia | Approved (RD-L04) |
| FR-LOC-006 | Dates and times | P0 | Implemented (IM0–IM3; Khmer provisional) | Local language | High | R1.0 | KEEP | — | — | Khmer and English are core for Cambodia | Approved (RD-L04) |
| FR-LOC-007 | Currency formatting | P0 | Implemented (IM0–IM3; Khmer provisional) | Local language | High | R1.0 | KEEP | — | — | Khmer and English are core for Cambodia | Approved (RD-L04) |
| FR-LOC-008 | Accessible interactions | P0 | Implemented (IM0–IM3; Khmer provisional) | Local language | High | R1.0 | REDESIGN | — | — | Accessibility is part of the UX redesign | Approved (RD-L04) |
| FR-LOC-009 | Mobile-first storefront | P0 | Implemented (IM0–IM3; Khmer provisional) | Local language | High | R1.0 | REDESIGN | — | — | Mobile-first applies to the seller experience too (seller Mini App) | Approved (RD-L04) |
| FR-DATA-001 | CSV product import | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Approved (RD-L04) |
| FR-DATA-002 | Excel product import | P1 | Not started | Bulk work | Low | — | SUPERSEDED | Catalog | Formula injection, tenant isolation | RD-L04: Excel import removed from the planned scope; CSV import (FR-DATA-001, R2) is the alternative | Approved |
| FR-DATA-003 | Validation before apply | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Approved (RD-L04) |
| FR-DATA-004 | Import error report | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Approved (RD-L04) |
| FR-DATA-005 | All-or-nothing application | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Approved (RD-L04) |
| FR-DATA-006 | Duplicate handling | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Approved (RD-L04) |
| FR-DATA-007 | Product export | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Approved (RD-L04) |
| FR-DATA-008 | Inventory export | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Approved (RD-L04) |
| FR-DATA-009 | Order export | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Order export for bookkeeping after the pilot | Approved (RD-L04) |
| FR-DATA-010 | Customer directory export | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Approved (RD-L04) |
| FR-DATA-011 | Export authorization and audit | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Approved (RD-L04) |
| FR-DATA-012 | Spreadsheet formula injection protection | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Approved (RD-L04) |
| FR-DATA-013 | Import and export tenant isolation | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Approved (RD-L04) |
| FR-DATA-014 | Bulk product updates | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Approved (RD-L04) |
| FR-DATA-015 | Import respects limits | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Approved (RD-L04) |
| FR-DATA-016 | Payment and refund record export | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Approved (RD-L04) |
| FR-DATA-017 | Sales report export | P1 | Not started | Bulk work | Low | R2 | DEFER | Catalog | Formula injection, tenant isolation | Imports and exports help larger sellers, not first sales | Approved (RD-L04) |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 0.1.0 | 2026-12-18 | TASK-010 | Initial proposal. |
| 1.0.0 | 2026-12-19 | TASK-011 | Approved with PR-01 to PR-08 conditions: currency conversion deferred (R2), Excel import and analytics export superseded with CSV alternatives, simple promotions R1.1, OI-069 resolved, 18 new FRs. |
