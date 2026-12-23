# TeleCart — Software Requirements Specification

| Attribute | Value |
|---|---|
| Document ID | SRS-001 |
| Version | 1.5.0 (requirements baseline 1.6.0) |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-23 |
| Related documents | [Business Requirements](BUSINESS_REQUIREMENTS.md), [Functional Requirements](FUNCTIONAL_REQUIREMENTS.md), [Non-Functional Requirements](NON_FUNCTIONAL_REQUIREMENTS.md), [Data Requirements](DATA_REQUIREMENTS.md), [Integration Requirements](INTEGRATION_REQUIREMENTS.md), [Requirements Decision Register](REQUIREMENTS_DECISION_REGISTER.md), [Workflow Index](../02-workflows/WORKFLOW_INDEX.md) |
| Source references | Business Decisions A1–E5.5; review decisions RD-A01 to RD-G10 |

---

## 1. Document control

| Version | Date | Author role | Status |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | Requirements engineer (AI-assisted, TASK-003) | Draft — Pending Product Owner Review |
| 1.1.0 | 2026-12-17 | Requirements engineer (AI-assisted, TASK-004) | Draft — Pending Product Owner Review |
| 1.2.0 | 2026-12-17 | Requirements engineer (AI-assisted, TASK-005) | Draft — Pending Product Owner Review |
| 1.4.0 | 2026-12-22 | Requirements engineer (AI-assisted, TASK-014B.1) | Draft — Pending Product Owner Review |

This SRS is structured using established software requirements engineering practice. No conformance to, or certification against, any formal standard is claimed. It references canonical requirement IDs and does **not** define a second requirement catalog: where this document and a canonical requirement differ, the canonical requirement document governs and the difference is a defect to be reported.

Keywords: **SHALL** mandatory; **SHOULD** recommended; **MAY** optional.

## 2. Purpose

Specify what the TeleCart MVP must do and how each requirement will be verified, for product design, architecture, implementation and testing.

## 3. Scope

TeleCart is a proprietary, multi-tenant, Telegram-first commerce SaaS for independent sellers in Cambodia: a Customer Telegram Mini App, a Seller Web Dashboard, a centralized TeleCart Bot and a Platform Administration Dashboard. Scope covers P0 (core pilot) and P1 (complete MVP). P2 is recorded only as deferred.

Out of scope: payment processing or custody, marketplace, courier integration, employee roles and every item in [Product Scope §7–§8](../00-discovery/PRODUCT_SCOPE.md#7-p2--future-releases-out-of-mvp-scope).

## 4. Definitions and terminology

| Term | Definition |
|---|---|
| Store | A tenant: an independent storefront with exactly one owner. |
| Store owner (seller) | A person or business owning one or more stores; authenticates with username and password. |
| Customer | A Telegram user identified by validated Telegram identity; one platform identity with store-isolated records. |
| Platform administrator | TeleCart staff member with individual, MFA-protected account. |
| SKU | A sellable unit of a product; unique code within a store. |
| On-hand / reserved / available | Physical stock / stock committed to open orders / on-hand minus reserved. |
| Reservation | Stock committed to an order line at submission; ends exactly once as Released or Consumed. |
| Reconciliation | Controlled 24-hour process after an online payment deadline passes without verification. |
| Payment evidence | Screenshot or reference submitted by a customer; never proof of payment. |
| Verified | Seller has confirmed actual receipt of the full amount, correct currency and correct recipient. |
| Instruction snapshot | Payment instructions captured at order confirmation; never replaced. |
| Refund obligation | A tracked duty of the seller to return a received amount; TeleCart records, the seller transfers. |
| Restricted / Security lockdown | Seller account restriction levels (SM-01b). |
| Provider accepted | A notification provider accepted a message; not proof of delivery or reading. |
| Provisional target | A value approved by the product owner as a target, not yet measured. |
| RD | Review decision approved in PROMPT-003 (RD-A01 to RD-E15). |
| Gate | A release readiness gate (Release Readiness Criteria). |

## 5. References

[Product Vision](../00-discovery/PRODUCT_VISION.md), [Business Decisions](../00-discovery/BUSINESS_DECISIONS.md), [Business Policies](../00-discovery/BUSINESS_POLICIES.md), [Product Scope](../00-discovery/PRODUCT_SCOPE.md), [Success Metrics](../00-discovery/SUCCESS_METRICS.md), [Risks and Assumptions](../00-discovery/RISKS_AND_ASSUMPTIONS.md), [Requirements Decision Register](REQUIREMENTS_DECISION_REGISTER.md), [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [Stakeholders and Actors](STAKEHOLDERS_AND_ACTORS.md), [State Machines](../02-workflows/STATE_MACHINES.md), [Business Invariants](../02-workflows/BUSINESS_INVARIANTS.md), [Use Case Catalog](../02-workflows/USE_CASE_CATALOG.md), [Acceptance Criteria](../02-workflows/ACCEPTANCE_CRITERIA.md), [End-to-End Scenarios](../02-workflows/END_TO_END_SCENARIOS.md), [Release Readiness Criteria](RELEASE_READINESS_CRITERIA.md).

## 6. Product perspective

A new, self-contained modular monolith (preliminary direction RD-D03: Java 21, Spring Boot, PostgreSQL, React and TypeScript, S3-compatible storage, Redis where justified). It depends on Telegram for the Mini App and bot. It integrates with no bank, KHQR or Bakong system in the MVP: payments flow directly from customers to sellers outside TeleCart.

```mermaid
flowchart LR
    CU([Customer]) --> MA[Customer Mini App]
    SO([Store owner]) --> WD[Seller Web Dashboard]
    SO <--> BOT[TeleCart Bot]
    AD([Administrator]) --> AD2[Admin Dashboard]
    MA --> CORE[(TeleCart modular monolith)]
    WD --> CORE
    BOT --> CORE
    AD2 --> CORE
    CORE --> TG[Telegram APIs]
    CORE --> ST[Object storage]
    CORE --> EM[Email provider]
    CU -. pays directly .-> BANK[Seller bank or KHQR account]
```

## 7. Business objectives

BO-001 to BO-007 and KPI-P01, KPI-001 to KPI-012 are defined in [Business Requirements §2](BUSINESS_REQUIREMENTS.md#2-business-objectives) and [Success Metrics](../00-discovery/SUCCESS_METRICS.md). All 12 KPI targets and the primary metric are retained (RD-E13).

## 8. Stakeholders

See [Stakeholders and Actors §1](STAKEHOLDERS_AND_ACTORS.md#1-stakeholders).

## 9. User classes

| Class | Interface | Authentication | Release |
|---|---|---|---|
| Customer | Mini App | Validated Telegram identity; public read-only browsing | P0 |
| Store owner | Dashboard, Bot | Username and password; Telegram verification for onboarding only | P0 |
| Platform administrator | Admin dashboard | Controlled provisioning, mandatory MFA | P0 |
| Store employee | — | — | P2 (excluded) |

## 10. Operating environment

Mobile-first Mini App on Telegram for Android, iOS and Desktop; responsive dashboards on Chrome, Safari, Edge and Firefox; viewport ≥ 360 CSS px (RD-D10; versions pending OI-037). Environments: local, staging, production, separated (RD-D11). Kubernetes deferred.

## 11. Product capabilities

BCAP-01 to BCAP-17 in [Business Requirements §4](BUSINESS_REQUIREMENTS.md#4-business-capabilities), realized by workflows WF-01 to WF-12 ([Workflow Index](../02-workflows/WORKFLOW_INDEX.md)).

## 12. System boundaries

| Inside TeleCart | Outside TeleCart |
|---|---|
| Storefront, catalog, inventory, orders, payment records, fulfillment records, refunds records, notifications, administration, audit | Movement of money; delivery logistics; Telegram platform; seller bank and KHQR accounts; legal identity verification |

## 13. Assumptions and dependencies

Assumptions ASM-001 to ASM-016 and open issues are in [Risks and Assumptions](../00-discovery/RISKS_AND_ASSUMPTIONS.md). Outstanding dependencies are summarized in §35.

## 14. Functional requirements

336 functional requirements in 21 domains: [Functional Requirements](FUNCTIONAL_REQUIREMENTS.md). Areas are summarized in §19 to §30.

**PROMPT-014B.1 revision (Checkpoint O, 2026-12-22):** [Functional Requirements §3.22](FUNCTIONAL_REQUIREMENTS.md#322-prompt-014b1-revision-simplified-policies-fulfillment-and-order-requests) adds 12 requirements (FR-FUL-020, FR-FUL-021, FR-POL-001 to FR-POL-004, FR-CHK-020, FR-CHK-021, FR-ORDER-020 to FR-ORDER-022, FR-NOTIF-020) and supersedes FR-FUL-002, FR-FUL-005 and FR-CHK-006, which stay listed for history. The table below is the TASK-011 baseline and is not regenerated; FR-POL is a new domain. Platform policies are managed by TeleCart (RD-O01), fulfillment has three methods (RD-O02), and orders become requests confirmed by the seller with customer acceptance of a quoted final amount (RD-O03 to RD-O06, RD-O11); the last part is design for the ordering milestone.

| Domain | P0 | P1 | P2 | Retired | Total |
|---|---|---|---|---|---|
| FR-AUTH | 17 | 0 | 0 | 2 | 19 |
| FR-ONB | 10 | 0 | 0 | 0 | 10 |
| FR-STORE | 20 | 2 | 0 | 0 | 22 |
| FR-CAT | 19 | 0 | 0 | 0 | 19 |
| FR-INV | 20 | 4 | 0 | 0 | 24 |
| FR-PRICE | 7 | 3 | 0 | 0 | 10 |
| FR-SHOP | 17 | 1 | 0 | 0 | 18 |
| FR-CART | 11 | 0 | 0 | 0 | 11 |
| FR-CHK | 14 | 0 | 0 | 0 | 14 |
| FR-ORDER | 18 | 1 | 0 | 0 | 19 |
| FR-PAY | 28 | 1 | 2 | 0 | 31 |
| FR-FUL | 16 | 0 | 2 | 0 | 18 |
| FR-RET | 19 | 3 | 0 | 0 | 22 |
| FR-NOTIF | 20 | 1 | 2 | 0 | 23 |
| FR-ANLY | 0 | 8 | 0 | 0 | 8 |
| FR-CUST | 2 | 3 | 0 | 0 | 5 |
| FR-ADMIN | 18 | 1 | 0 | 0 | 19 |
| FR-GOV | 9 | 0 | 0 | 0 | 9 |
| FR-PLAN | 3 | 3 | 2 | 0 | 8 |
| FR-LOC | 9 | 0 | 0 | 0 | 9 |
| FR-DATA | 0 | 17 | 0 | 0 | 17 |

## 15. Non-functional requirements

80 requirements: [Non-Functional Requirements](NON_FUNCTIONAL_REQUIREMENTS.md). Categories: security, performance, reliability, availability, scalability, privacy, maintainability, usability and accessibility, backup and recovery, observability.

## 16. Data requirements

36 conceptual data requirements: [Data Requirements](DATA_REQUIREMENTS.md). No physical design in this phase.

## 17. Integration requirements

24 integration requirements: [Integration Requirements](INTEGRATION_REQUIREMENTS.md). No provider is selected or contracted.

## 18. Business rules

Business rules BR-B001 to BR-E012 are in [Business Policies](../00-discovery/BUSINESS_POLICIES.md). The five previously proposed rules BR-B013, BR-C018, BR-C019, BR-D025 and BR-E012 were approved by RD-B07, RD-A07, RD-C07, RD-A01 and RD-E01. Seller sign-in wording follows RD-B01.

## 19. Authentication and authorization

**Key mandatory behavior** (each bullet is traced in the table below):

- Sellers SHALL authenticate only with a unique normalized username and a password (RD-B01); Telegram, email one-time code and magic-link login SHALL NOT be offered to sellers.
- Customers SHALL be identified only by server-validated Telegram identity; browsing MAY be public and read-only (RD-B02, RD-B11).
- Administrators SHALL be provisioned in a controlled way and SHALL use mandatory MFA; shared accounts SHALL NOT exist (RD-B10).
- Seller sessions SHALL lock after 30 minutes of inactivity and remembered logins SHALL last at most 30 days; sensitive operations SHALL require recent re-authentication (RD-B03).
- Every request SHALL be authorized on the server against role and store ownership.

| ID | Title | Priority | Classification | Verification |
|---|---|---|---|---|
| FR-AUTH-001 | Seller registration with username and password | P0 | Derived | Test — PAC-AUTH-001 |
| FR-AUTH-002 | Recovery email registration and verification | P0 | Derived | Test — PAC-AUTH-007 |
| FR-AUTH-003 | Seller username and password login | P0 | Derived | Test — PAC-AUTH-002 |
| FR-AUTH-004 | Seller Telegram login | — | Superseded | Not applicable (superseded) |
| FR-AUTH-005 | Customer identity through the Mini App | P0 | Derived | Test (requirement acceptance condition) |
| FR-AUTH-006 | Server-side Telegram identity validation | P0 | Derived | Test — PAC-AUTH-009, PAC-AUTH-010, PAC-AUTH-011 |
| FR-AUTH-007 | Seller session management | P0 | Derived | Test — PAC-AUTH-004 |
| FR-AUTH-008 | Session revocation on sensitive changes | P0 | Derived | Test — PAC-AUTH-005 |
| FR-AUTH-009 | Password reset through verified recovery email | P0 | Derived | Test — PAC-AUTH-007 |
| FR-AUTH-010 | Seller account restriction and security lockdown | P0 | Derived | Test — PAC-ADMIN-003, PAC-ADMIN-004, PAC-ORD-003 |
| FR-AUTH-011 | Telegram and email identity linking | — | Superseded | Not applicable (superseded) |
| FR-AUTH-012 | Server-side authorization boundaries | P0 | Derived | Test — PAC-SEC-001, PAC-SEC-003 |
| FR-AUTH-013 | Unique normalized usernames | P0 | Derived | Test — PAC-AUTH-001, PAC-AUTH-003 |
| FR-AUTH-014 | Secure password storage | P0 | Derived | Test — PAC-AUTH-001, PAC-SEC-007 |
| FR-AUTH-015 | Secure password change | P0 | Derived | Test — PAC-AUTH-005 |
| FR-AUTH-016 | Logout from all devices | P0 | Derived | Test — PAC-AUTH-005 |
| FR-AUTH-017 | Recent re-authentication for sensitive operations | P0 | Derived | Test — PAC-AUTH-006, PAC-AUTH-012 |
| FR-AUTH-018 | Credential abuse protection | P0 | Derived | Test — PAC-AUTH-008 |
| FR-AUTH-019 | Security notification emails | P0 | Derived | Test — PAC-AUTH-007, PAC-PAY-018 |
| FR-ONB-001 | Phone number verification | P0 | Derived — pending OI-004 | Test — PAC-ONB-001 |
| FR-ONB-002 | Telegram account verification | P0 | Derived | Test — PAC-ONB-001 |
| FR-ONB-003 | Verification status | P0 | Derived | Test — PAC-ONB-001 |
| FR-ONB-004 | Manual verification review | P0 | Derived | Test — PAC-ONB-002 |
| FR-ONB-005 | Resubmission after rejection | P0 | Derived | Test — PAC-ONB-002 |
| FR-ONB-006 | Store preparation before verification | P0 | Derived | Test (requirement acceptance condition) |
| FR-ONB-007 | Selling blocked until verification | P0 | Derived | Test — PAC-ONB-003 |
| FR-ONB-008 | Verification wording | P0 | Derived | Test — PAC-ONB-004 |
| FR-ONB-009 | Verification data confidentiality | P0 | Derived | Test (requirement acceptance condition) |
| FR-ONB-010 | Verification scope statement | P0 | Derived | Test — PAC-ONB-004 |
| NFR-SEC-001 | Seller password security | P0 | Derived | Security review of the authentication design and storage; automated test of rate limiting. |
| NFR-SEC-002 | Server-side authorization | P0 | Derived | Automated test suite with endpoint coverage report. |
| NFR-SEC-004 | Telegram identity validation | P0 | External validation pending | Automated tests with valid, tampered and expired payloads. — PAC-AUTH-009, PAC-AUTH-010 |
| NFR-SEC-005 | Session security | P0 | Derived | Security review; automated tests. |
| NFR-SEC-015 | Administrator access security | P0 | Derived | Tests; audit review. — PAC-ADMIN-001 |
| NFR-SEC-018 | Session and token protection for password reset | P0 | Derived | Automated tests. |

## 20. Multi-tenant isolation

**Key mandatory behavior** (each bullet is traced in the table below):

- The platform SHALL use a shared database and schema with strict store-level isolation (RD-D04).
- Isolation SHALL extend to caches, files, background jobs, exports, notifications, Telegram callbacks and administrative access (NFR-SEC-016).
- Cross-store data leakage SHALL be zero (KPI-010); every store-scoped resource SHALL have automated isolation tests.
- Row-Level Security SHOULD be evaluated as defense in depth (NFR-SEC-017).

| ID | Title | Priority | Classification | Verification |
|---|---|---|---|---|
| FR-AUTH-012 | Server-side authorization boundaries | P0 | Derived | Test — PAC-SEC-001, PAC-SEC-003 |
| FR-INV-020 | Store-isolated inventory | P0 | Derived | Test (requirement acceptance condition) |
| FR-CUST-004 | No cross-store profiling | P0 | Derived | Test — PAC-SEC-002 |
| FR-DATA-013 | Import and export tenant isolation | P1 | Derived | Test — PAC-DATA-006, PAC-SEC-004 |
| NFR-SEC-003 | Tenant isolation | P0 | Derived | Isolation test suite; incident log. — PAC-SEC-001 |
| NFR-PRIV-002 | Store isolation of customer data | P0 | Derived | Automated tests. — PAC-SEC-002 |
| NFR-SEC-016 | Isolation across supporting components | P0 | Derived | Automated tests; design review. — PAC-SEC-004 |
| NFR-SEC-017 | Row-Level Security evaluation | P0 | Technical recommendation | Architecture review. |
| DR-003 | Customer accounts and store customer records | P0 | Derived | Inspection and test |

## 21. Catalog and inventory

**Key mandatory behavior** (each bullet is traced in the table below):

- Every sellable product SHALL have at least one SKU, unique within its store.
- Product lifecycle SHALL be Draft, Active, Hidden or Archived; availability SHALL be derived from inventory, not a lifecycle state (SM-03).
- Available SHALL equal on-hand minus reserved and SHALL never be negative; reservation SHALL be atomic at order submission and deduction SHALL occur exactly once at dispatch or collection (SM-07).
- Adjustments that would leave on-hand below reserved SHALL be rejected (RD-A06).
- Returned and undelivered goods SHALL be restored to sellable stock only after inspection (RD-A03).

| ID | Title | Priority | Classification | Verification |
|---|---|---|---|---|
| FR-CAT-001 | Categories and subcategories | P0 | Derived | Test (requirement acceptance condition) |
| FR-CAT-002 | Simple product | P0 | Derived | Test — PAC-CAT-001 |
| FR-CAT-003 | Variable product and variants | P0 | Derived | Test — PAC-CAT-001 |
| FR-CAT-004 | Custom attributes | P0 | Derived | Test — PAC-CAT-003 |
| FR-CAT-005 | Attribute templates | P0 | Derived | Test — PAC-CAT-003 |
| FR-CAT-006 | Variant limit | P0 | Derived | Test — PAC-CAT-002 |
| FR-CAT-007 | Product limit | P0 | Derived | Test — PAC-CAT-002 |
| FR-CAT-008 | Automatic SKU generation | P0 | Derived | Test — PAC-CAT-001 |
| FR-CAT-009 | Manual SKU customization | P0 | Derived | Test (requirement acceptance condition) |
| FR-CAT-010 | Product images | P0 | Derived | Test — PAC-CAT-004 |
| FR-CAT-011 | Variant-specific images | P0 | Derived | Test (requirement acceptance condition) |
| FR-CAT-012 | Image compression | P0 | Derived | Test — PAC-CAT-004 |
| FR-CAT-013 | Khmer and English product content | P0 | Derived | Test — PAC-LOC-003 |
| FR-CAT-014 | Product status | P0 | Derived | Test — PAC-CAT-005 |
| FR-CAT-015 | Archive product | P0 | Derived | Test — PAC-CAT-006 |
| FR-CAT-016 | Delete unused draft | P0 | Derived | Test (requirement acceptance condition) |
| FR-CAT-017 | Restricted product handling | P0 | Derived — pending OI-011 | Test (requirement acceptance condition) |
| FR-CAT-018 | Physical products only | P0 | Derived | Test (requirement acceptance condition) |
| FR-CAT-019 | Hide product | P0 | Derived | Test — PAC-CAT-005 |
| FR-INV-001 | SKU inventory balances | P0 | Derived | Test (requirement acceptance condition) |
| FR-INV-002 | Non-negative availability | P0 | Derived | Test — PAC-INV-004 |
| FR-INV-003 | Reservation at order submission | P0 | Derived | Test — PAC-INV-001 |
| FR-INV-004 | No overselling under concurrency | P0 | Derived | Test — PAC-INV-001 |
| FR-INV-005 | Exactly-once reservation | P0 | Derived | Test (requirement acceptance condition) |
| FR-INV-006 | Reservation release | P0 | Derived | Test — PAC-INV-002 |
| FR-INV-007 | Release after payment reconciliation | P0 | Derived | Test — PAC-PAY-008 |
| FR-INV-008 | Deduction at dispatch or collection | P0 | Derived | Test — PAC-INV-003 |
| FR-INV-009 | Inventory movement ledger | P0 | Derived | Test (requirement acceptance condition) |
| FR-INV-010 | Manual stock adjustment | P0 | Derived | Test — PAC-INV-004 |
| FR-INV-011 | Adjustments preserve reservations | P0 | Derived | Test — PAC-INV-005 |
| FR-INV-012 | Initial stock and restock | P0 | Derived | Test (requirement acceptance condition) |
| FR-INV-013 | External sales recording | P1 | Derived | Test — PAC-INV-008 |
| FR-INV-014 | Low-stock thresholds | P1 | Derived | Test — PAC-INV-009 |
| FR-INV-015 | Low-stock alert | P1 | Derived | Test — PAC-INV-009 |
| FR-INV-016 | Out-of-stock product visibility | P0 | Derived | Test (requirement acceptance condition) |
| FR-INV-017 | Stock quantity visibility | P0 | Derived | Test (requirement acceptance condition) |
| FR-INV-018 | Inventory history view | P0 | Derived | Test (requirement acceptance condition) |
| FR-INV-019 | Bulk stock update | P1 | Derived | Test (requirement acceptance condition) |
| FR-INV-020 | Store-isolated inventory | P0 | Derived | Test (requirement acceptance condition) |
| FR-INV-021 | Restock after return inspection | P0 | Derived | Test — PAC-FUL-006, PAC-INV-007 |
| FR-INV-022 | Balance integrity check | P0 | Technical recommendation | Test — PAC-OPS-002 |
| FR-INV-023 | Authorized correction for missing stock | P0 | Derived | Test — PAC-INV-006 |
| FR-INV-024 | Non-sellable returned stock | P0 | Derived | Test — PAC-INV-007 |
| FR-PRICE-001 | Base product price | P0 | Derived | Test — PAC-PRICE-001 |
| FR-PRICE-002 | Variant-specific price | P0 | Derived | Test — PAC-PRICE-001 |
| FR-PRICE-003 | Primary store currency | P0 | Derived | Test — PAC-PRICE-001 |
| FR-PRICE-004 | Primary currency change restriction | P0 | Derived | Test — PAC-PRICE-002 |
| FR-PRICE-005 | Optional converted price display | P1 | Conditional | Test — PAC-PRICE-003 |
| FR-PRICE-006 | Settlement currency | P0 | Derived | Test (requirement acceptance condition) |
| FR-PRICE-007 | Currency rounding | P0 | Derived | Test — PAC-PRICE-003 |
| FR-PRICE-008 | Private cost price | P1 | Derived | Test (requirement acceptance condition) |
| FR-PRICE-009 | Basic discounts and sale prices | P1 | Derived | Test — PAC-PRICE-004 |
| FR-PRICE-010 | Price snapshot | P0 | Derived | Test — PAC-PRICE-004 |

## 22. Shopping and checkout

**Key mandatory behavior** (each bullet is traced in the table below):

- Carts SHALL NOT reserve stock.
- Checkout SHALL revalidate prices and stock and SHALL create the order and its reservations atomically, exactly once per idempotency key.
- All charges SHALL be shown before submission.
- Orders SHALL be accepted only from Published stores.

| ID | Title | Priority | Classification | Verification |
|---|---|---|---|---|
| FR-SHOP-001 | Mini App entry by store link | P0 | Derived | Test — PAC-SHOP-001 |
| FR-SHOP-002 | Store branding and attribution display | P0 | Derived | Test (requirement acceptance condition) |
| FR-SHOP-003 | Category browsing | P0 | Derived | Test (requirement acceptance condition) |
| FR-SHOP-004 | Product listing with pagination | P0 | Derived | Test (requirement acceptance condition) |
| FR-SHOP-005 | Product search | P0 | Derived | Test — PAC-SHOP-003 |
| FR-SHOP-006 | Product filtering | P0 | Derived | Test — PAC-SHOP-003 |
| FR-SHOP-007 | Product details | P0 | Derived | Test (requirement acceptance condition) |
| FR-SHOP-008 | Variant selection | P0 | Derived | Test (requirement acceptance condition) |
| FR-SHOP-009 | Availability display | P0 | Derived | Test (requirement acceptance condition) |
| FR-SHOP-010 | Price display | P0 | Derived | Test (requirement acceptance condition) |
| FR-SHOP-011 | Image viewing | P0 | Derived | Test (requirement acceptance condition) |
| FR-SHOP-012 | Storefront language | P0 | Derived | Test (requirement acceptance condition) |
| FR-SHOP-013 | Unavailable store notice | P0 | Derived | Test — PAC-STORE-003 |
| FR-SHOP-014 | Suspended store notice | P0 | Derived | Test (requirement acceptance condition) |
| FR-SHOP-015 | Purchasable products only | P0 | Derived | Test — PAC-CAT-006 |
| FR-SHOP-016 | Seller contact from storefront | P0 | Derived | Test (requirement acceptance condition) |
| FR-SHOP-017 | Public read-only browsing | P0 | Derived | Test — PAC-SHOP-001, PAC-SHOP-002 |
| FR-SHOP-018 | Advanced filters and sorting | P1 | Derived | Test — PAC-SHOP-003 |
| FR-CART-001 | One cart per store | P0 | Derived | Test (requirement acceptance condition) |
| FR-CART-002 | Persistent cart | P0 | Derived — pending OI-008 | Test (requirement acceptance condition) |
| FR-CART-003 | Add variant to cart | P0 | Derived | Test (requirement acceptance condition) |
| FR-CART-004 | Remove item | P0 | Derived | Test (requirement acceptance condition) |
| FR-CART-005 | Update quantity | P0 | Derived | Test (requirement acceptance condition) |
| FR-CART-006 | No reservation from cart | P0 | Derived | Test (requirement acceptance condition) |
| FR-CART-007 | Availability revalidation in cart | P0 | Derived | Test — PAC-SHOP-004 |
| FR-CART-008 | Price revalidation in cart | P0 | Derived | Test — PAC-SHOP-004 |
| FR-CART-009 | Cart totals | P0 | Derived | Test (requirement acceptance condition) |
| FR-CART-010 | Archived and unavailable items | P0 | Derived | Test (requirement acceptance condition) |
| FR-CART-011 | No cross-store mixing | P0 | Derived | Test (requirement acceptance condition) |
| FR-CHK-001 | Telegram identity required | P0 | Derived | Test — PAC-SHOP-002 |
| FR-CHK-002 | Contact phone | P0 | Derived | Test (requirement acceptance condition) |
| FR-CHK-003 | Fulfillment method selection | P0 | Derived | Test (requirement acceptance condition) |
| FR-CHK-004 | Delivery address | P0 | Derived | Test (requirement acceptance condition) |
| FR-CHK-005 | Map pin and delivery instructions | P0 | Derived | Test (requirement acceptance condition) |
| FR-CHK-006 | Delivery zone and fee | P0 | Derived | Test (requirement acceptance condition) |
| FR-CHK-007 | Payment method selection | P0 | Derived | Test (requirement acceptance condition) |
| FR-CHK-008 | Charge disclosure before submission | P0 | Derived | Test — PAC-SHOP-006 |
| FR-CHK-009 | Final price validation | P0 | Derived | Test — PAC-SHOP-004 |
| FR-CHK-010 | Final stock validation | P0 | Derived | Test — PAC-SHOP-004 |
| FR-CHK-011 | Atomic order creation | P0 | Derived | Test (requirement acceptance condition) |
| FR-CHK-012 | Duplicate submission protection | P0 | Derived | Test — PAC-SHOP-005 |
| FR-CHK-013 | Store state at submission | P0 | Derived | Test — PAC-STORE-004 |
| FR-CHK-014 | Required customer disclosures | P0 | Derived — pending OI-019 | Test — PAC-SHOP-006 |

## 23. Order management

**Key mandatory behavior** (each bullet is traced in the table below):

- Order, payment, fulfillment, reservation, cancellation, return and refund states SHALL be tracked separately (SM-04 to SM-10).
- Unconfirmed orders SHALL expire after the confirmation deadline (default 24 h) with atomic reservation release (RD-A01).
- Ended orders SHALL never be reactivated (FR-ORDER-018).
- Completion SHALL require Delivered or Collected and Verified or Cash collected.

| ID | Title | Priority | Classification | Verification |
|---|---|---|---|---|
| FR-ORDER-001 | Order belongs to one store | P0 | Derived | Test (requirement acceptance condition) |
| FR-ORDER-002 | Unique order reference | P0 | Derived | Test (requirement acceptance condition) |
| FR-ORDER-003 | Immutable order snapshot | P0 | Derived | Test — PAC-PRICE-004 |
| FR-ORDER-004 | Order received notification | P0 | Derived | Test (requirement acceptance condition) |
| FR-ORDER-005 | Accept order | P0 | Derived | Test — PAC-ORD-001, PAC-ORD-003 |
| FR-ORDER-006 | Reject order | P0 | Derived | Test — PAC-ORD-002 |
| FR-ORDER-007 | Confirmation deadline | P0 | Derived | Test (requirement acceptance condition) |
| FR-ORDER-008 | Confirmation deadline expiry | P0 | Derived | Test — PAC-ORD-004 |
| FR-ORDER-009 | No editing of submitted orders | P0 | Derived | Test (requirement acceptance condition) |
| FR-ORDER-010 | Separate status dimensions | P0 | Derived | Test — PAC-ORD-006 |
| FR-ORDER-011 | Valid and recorded transitions | P0 | Derived | Test — PAC-ORD-006 |
| FR-ORDER-012 | Seller order list and details | P0 | Derived | Test (requirement acceptance condition) |
| FR-ORDER-013 | Customer order history and tracking | P0 | Derived | Test — PAC-SEC-003 |
| FR-ORDER-014 | Reorder | P1 | Derived | Test — PAC-SHOP-007 |
| FR-ORDER-015 | Order completion | P0 | Derived | Test — PAC-PAY-014 |
| FR-ORDER-016 | Order record retention | P0 | Derived — pending OI-008 | Test (requirement acceptance condition) |
| FR-ORDER-017 | Cancel accepted order for missing stock | P0 | Derived | Test — PAC-INV-006 |
| FR-ORDER-018 | No silent reactivation | P0 | Derived | Test — PAC-ORD-005, PAC-PAY-011 |
| FR-ORDER-019 | Test order visibility | P0 | Conditional | Test — PAC-GOV-006 |

## 24. Payment management

**Key mandatory behavior** (each bullet is traced in the table below):

- Customers SHALL pay sellers directly; TeleCart SHALL NOT receive, hold, pool, escrow or settle funds.
- Payment evidence SHALL NOT verify a payment; only the seller's confirmation of actual receipt SHALL.
- The payment deadline (default 30 min) SHALL lead to a 24-hour reconciliation with reservations held, and to escalation when evidence remains unresolved (RD-A02).
- Amount or currency mismatches SHALL be held for manual reconciliation and never accepted automatically (RD-F01); suspicious payment configuration changes SHALL disable only the affected online methods until verified (RD-F02).
- Payment instruction snapshots SHALL NOT change when configuration changes (RD-B04).
- Full payment only; no deposits, installments or partial payments.

| ID | Title | Priority | Classification | Verification |
|---|---|---|---|---|
| FR-PAY-001 | Enabled payment methods | P0 | Derived | Test (requirement acceptance condition) |
| FR-PAY-002 | KHQR payment details | P0 | Derived | Test — PAC-PAY-001 |
| FR-PAY-003 | Bank transfer details | P0 | Derived | Test — PAC-PAY-001 |
| FR-PAY-004 | Cash payment options | P0 | Derived | Test (requirement acceptance condition) |
| FR-PAY-005 | Protected payment detail changes | P0 | Derived | Test — PAC-PAY-017, PAC-PAY-018 |
| FR-PAY-006 | Payment instructions after confirmation | P0 | Derived | Test — PAC-ORD-001 |
| FR-PAY-007 | Online payment deadline | P0 | Derived | Test (requirement acceptance condition) |
| FR-PAY-008 | No online payment before confirmation | P0 | Derived | Test — PAC-PAY-001 |
| FR-PAY-009 | Payment evidence submission | P0 | Derived | Test — PAC-PAY-002 |
| FR-PAY-010 | Evidence is not proof | P0 | Derived | Test — PAC-PAY-005 |
| FR-PAY-011 | Manual payment verification | P0 | Derived | Test — PAC-PAY-003 |
| FR-PAY-012 | Payment rejection | P0 | Derived | Test — PAC-PAY-004 |
| FR-PAY-013 | Duplicate reference warning | P0 | Derived | Test — PAC-PAY-006 |
| FR-PAY-014 | Idempotent payment verification | P0 | Derived | Test — PAC-PAY-006 |
| FR-PAY-015 | Payment deadline expiry | P0 | Derived | Test — PAC-PAY-008 |
| FR-PAY-016 | Payment reconciliation | P0 | Derived | Test — PAC-PAY-009, PAC-PAY-012 |
| FR-PAY-017 | Full payment only | P0 | Derived | Test — PAC-PAY-015 |
| FR-PAY-018 | Cash collection recording | P0 | Derived | Test — PAC-PAY-014 |
| FR-PAY-019 | Payment history | P0 | Derived | Test (requirement acceptance condition) |
| FR-PAY-020 | Digital order summary | P0 | Derived | Test — PAC-PAY-013 |
| FR-PAY-021 | Verified payment receipt | P1 | Derived | Test — PAC-PAY-016 |
| FR-PAY-022 | No custody of funds | P0 | Derived | Test — PAC-PAY-019 |
| FR-PAY-023 | No banking credentials | P0 | Derived | Test — PAC-PAY-019 |
| FR-PAY-024 | Payment evidence access | P0 | Derived | Test — PAC-PAY-002 |
| FR-PAY-025 | Automated KHQR verification | P2 | Deferred | Not applicable (P2) |
| FR-PAY-026 | Dynamic payment generation | P2 | Deferred | Not applicable (P2) |
| FR-PAY-027 | Reconciliation escalation | P0 | Derived | Test — PAC-PAY-010, PAC-PAY-011 |
| FR-PAY-028 | Late payment handling | P0 | Derived | Test — PAC-PAY-011 |
| FR-PAY-029 | Payment instruction snapshot | P0 | Derived | Test — PAC-ORD-001, PAC-PAY-017, PAC-PAY-021 |
| FR-PAY-030 | Payment mismatch reconciliation | P0 | Derived | Test — PAC-PAY-007, PAC-PAY-020 |
| FR-PAY-031 | Suspicious payment configuration handling | P0 | Derived | Test — PAC-ADMIN-009, PAC-PAY-021 |
| IR-PAY-001 | Manual KHQR workflow | P0 | Derived | Integration test and review |
| IR-PAY-002 | Manual bank transfer workflow | P0 | Derived | Integration test and review |
| IR-PAY-003 | Future Bakong / KHQR automated verification | P2 | Deferred | Not applicable (P2) |
| IR-PAY-004 | Future dynamic payment generation | P2 | Deferred | Not applicable (P2) |
| IR-PAY-005 | Payment account ownership verification | P0 | External validation pending | Integration test and review |

## 25. Fulfillment

**Key mandatory behavior** (each bullet is traced in the table below):

- Online-payment orders SHALL be dispatched or collected only after payment is Verified; cash orders SHALL record collection with actor, amount, currency and time (RD-A05).
- Failed delivery, customer refusal and returned undelivered goods SHALL follow a separate workflow (RD-A03); redelivery SHALL require recorded customer agreement and SHALL NOT deduct stock or collect cash twice (RD-F03).
- No courier integration and no delivery OTP in the MVP.

| ID | Title | Priority | Classification | Verification |
|---|---|---|---|---|
| FR-FUL-001 | Fulfillment configuration | P0 | Derived | Test — PAC-FUL-001 |
| FR-FUL-002 | Delivery zones and fees | P0 | Derived | Test — PAC-FUL-001 |
| FR-FUL-003 | Pickup location | P0 | Derived | Test — PAC-FUL-001 |
| FR-FUL-004 | Pickup instructions | P0 | Derived | Test — PAC-FUL-001 |
| FR-FUL-005 | Estimated delivery period | P0 | Derived | Test — PAC-FUL-001 |
| FR-FUL-006 | Preparing status | P0 | Derived | Test — PAC-FUL-003 |
| FR-FUL-007 | Dispatch with payment gate | P0 | Derived | Test — PAC-FUL-002 |
| FR-FUL-008 | Ready for pickup | P0 | Derived | Test — PAC-FUL-004 |
| FR-FUL-009 | Collection with payment gate | P0 | Derived | Test — PAC-FUL-002, PAC-FUL-004 |
| FR-FUL-010 | Delivered confirmation | P0 | Derived | Test — PAC-FUL-003 |
| FR-FUL-011 | Collected confirmation record | P0 | Derived | Test (requirement acceptance condition) |
| FR-FUL-012 | Failed delivery | P0 | Derived | Test — PAC-FUL-005 |
| FR-FUL-013 | Customer fulfillment visibility | P0 | Derived | Test (requirement acceptance condition) |
| FR-FUL-014 | Delivery OTP | P2 | Deferred | Not applicable (P2) |
| FR-FUL-015 | Courier integrations | P2 | Deferred | Not applicable (P2) |
| FR-FUL-016 | Out for delivery | P0 | Derived | Test — PAC-FUL-003 |
| FR-FUL-017 | Redelivery with customer agreement | P0 | Derived | Test — PAC-FUL-005, PAC-FUL-007 |
| FR-FUL-018 | Returned undelivered goods | P0 | Derived | Test — PAC-FUL-006 |
| FR-FUL-019 | Pickup collection period and uncollected pickup cancellation | P0 | Derived | Test — PAC-FUL-008, PAC-FUL-009 |

## 26. Cancellation, returns and refunds

**Key mandatory behavior** (each bullet is traced in the table below):

- Cancellation SHALL be direct before confirmation, by seller-reviewed request after confirmation, and not possible after dispatch or collection (RD-A08).
- Refund obligations SHALL be tracked; refunds SHALL never exceed received amounts; provisional targets are acknowledgment in 24 h and initiation in 3 business days (RD-A10). Refund completion SHALL be separate from dispute closure (RD-F08).
- Missing stock after acceptance SHALL cancel the order with reason, release reservations and create a refund obligation if paid (RD-A04).

| ID | Title | Priority | Classification | Verification |
|---|---|---|---|---|
| FR-RET-001 | Cancel before confirmation | P0 | Derived | Test — PAC-RET-001 |
| FR-RET-002 | Cancellation request after confirmation | P0 | Derived | Test — PAC-RET-002 |
| FR-RET-003 | Seller cancellation review | P0 | Derived | Test — PAC-RET-002, PAC-RET-003 |
| FR-RET-004 | Release on approved cancellation | P0 | Derived | Test — PAC-RET-002 |
| FR-RET-005 | Refund obligation on paid cancellation | P0 | Derived | Test (requirement acceptance condition) |
| FR-RET-006 | No cancellation after handover | P0 | Derived | Test — PAC-RET-004 |
| FR-RET-007 | Return request | P0 | Derived | Test — PAC-RET-005, PAC-RET-006 |
| FR-RET-008 | Return eligibility | P0 | Derived — pending OI-021 | Test — PAC-RET-005 |
| FR-RET-009 | Seller return policy | P0 | Derived | Test — PAC-RET-005 |
| FR-RET-010 | Seller return review | P0 | Derived | Test — PAC-RET-005 |
| FR-RET-011 | Inspection outcome | P0 | Derived | Test (requirement acceptance condition) |
| FR-RET-012 | Refund record | P0 | Derived | Test — PAC-RET-007 |
| FR-RET-013 | Refund limit | P0 | Derived | Test — PAC-RET-008 |
| FR-RET-014 | Refund status | P0 | Derived | Test — PAC-RET-007, PAC-RET-012 |
| FR-RET-015 | Cancellation and return management interface | P1 | Derived | Test (requirement acceptance condition) |
| FR-RET-016 | Refund tracking interface | P1 | Derived | Test (requirement acceptance condition) |
| FR-RET-017 | Complaint submission channel | P0 | Derived | Test — PAC-ADMIN-006, PAC-RET-010 |
| FR-RET-018 | Complaint reporting interface | P1 | Derived | Test (requirement acceptance condition) |
| FR-RET-019 | Refund acknowledgment and initiation targets | P0 | Derived | Test — PAC-RET-009 |
| FR-RET-020 | Refund failure and escalation | P0 | Derived | Test — PAC-RET-010 |
| FR-RET-021 | System withdrawal of cancellation requests | P0 | Conditional | Test — PAC-RET-011 |
| FR-RET-022 | Dispute closure separate from refund completion | P0 | Conditional | Test — PAC-RET-012 |

## 27. Notification management

**Key mandatory behavior** (each bullet is traced in the table below):

- Notification events SHALL be created durably with the business change (outbox) and retried with backoff (RD-D07).
- At least 99% of eligible notifications SHALL be accepted by the provider within five minutes; acceptance SHALL NOT be treated as delivery or reading.
- Bot callbacks SHALL be authenticated, authorized for seller and store, and idempotent.
- Notification failure SHALL NOT roll back business changes; the dashboard SHALL be the fallback.

| ID | Title | Priority | Classification | Verification |
|---|---|---|---|---|
| FR-NOTIF-001 | Centralized bot | P0 | Derived | Test (requirement acceptance condition) |
| FR-NOTIF-002 | Seller bot account linking | P0 | Derived | Test — PAC-NOTIF-001, PAC-NOTIF-002 |
| FR-NOTIF-003 | Unlink and relink bot | P0 | Derived | Test — PAC-NOTIF-001 |
| FR-NOTIF-004 | Store-labeled notifications | P0 | Derived | Test (requirement acceptance condition) |
| FR-NOTIF-005 | New order notification | P0 | Derived | Test (requirement acceptance condition) |
| FR-NOTIF-006 | Payment submission notification | P0 | Derived | Test (requirement acceptance condition) |
| FR-NOTIF-007 | Cancellation notification | P0 | Derived | Test (requirement acceptance condition) |
| FR-NOTIF-008 | Return notification | P0 | Derived | Test (requirement acceptance condition) |
| FR-NOTIF-009 | Low-stock notification | P1 | Derived | Test (requirement acceptance condition) |
| FR-NOTIF-010 | Accept from bot | P0 | Derived | Test (requirement acceptance condition) |
| FR-NOTIF-011 | Reject from bot | P0 | Derived | Test (requirement acceptance condition) |
| FR-NOTIF-012 | Fulfillment actions from bot | P0 | Derived | Test — PAC-FUL-002 |
| FR-NOTIF-013 | Callback authorization | P0 | Derived | Test — PAC-NOTIF-004 |
| FR-NOTIF-014 | Duplicate and replayed actions | P0 | Derived | Test — PAC-NOTIF-005 |
| FR-NOTIF-015 | Customer notifications within permissions | P0 | Derived — pending OI-007 | Test — PAC-NOTIF-007 |
| FR-NOTIF-016 | Notification retry | P0 | Derived | Test (requirement acceptance condition) |
| FR-NOTIF-017 | Notification delivery log | P0 | Derived | Test (requirement acceptance condition) |
| FR-NOTIF-018 | Dashboard fallback | P0 | Derived | Test (requirement acceptance condition) |
| FR-NOTIF-019 | Notification failure isolation | P0 | Derived | Test — PAC-NOTIF-003 |
| FR-NOTIF-020 | Notification language | P0 | Derived | Test (requirement acceptance condition) |
| FR-NOTIF-021 | Staff group notifications | P2 | Deferred | Not applicable (P2) |
| FR-NOTIF-022 | Branded seller bots | P2 | Deferred | Not applicable (P2) |
| FR-NOTIF-023 | Durable notification events | P0 | Derived | Test — PAC-NOTIF-003 |
| NFR-REL-004 | Notification delivery reliability | P0 | Derived | Notification delivery log metrics. — PAC-NOTIF-006 |

## 28. Analytics and exports

**Key mandatory behavior** (each bullet is traced in the table below):

- Sales SHALL count completed orders; gross sales, net sales, estimated gross profit and average order value SHALL follow RD-E04.
- Missing cost data SHALL NOT be treated as zero; different currencies SHALL NOT be aggregated.
- Exports SHALL be store-scoped, authorized, audited and protected against formula injection; customer directory export is conditional (RD-E08).

| ID | Title | Priority | Classification | Verification |
|---|---|---|---|---|
| FR-ANLY-001 | Sales summary | P1 | Derived | Test — PAC-ANLY-001, PAC-ANLY-002 |
| FR-ANLY-002 | Order summary | P1 | Derived | Test (requirement acceptance condition) |
| FR-ANLY-003 | Product performance | P1 | Derived | Test (requirement acceptance condition) |
| FR-ANLY-004 | Inventory summary | P1 | Derived | Test (requirement acceptance condition) |
| FR-ANLY-005 | Estimated gross profit | P1 | Derived | Test — PAC-ANLY-003 |
| FR-ANLY-006 | Date filtering | P1 | Derived | Test (requirement acceptance condition) |
| FR-ANLY-007 | Store-level scope | P1 | Derived | Test — PAC-ANLY-004 |
| FR-ANLY-008 | Analytics export | P1 | Derived | Test (requirement acceptance condition) |
| FR-CUST-001 | Store customer directory | P1 | Derived | Test (requirement acceptance condition) |
| FR-CUST-002 | Customer purchase history | P1 | Derived | Test (requirement acceptance condition) |
| FR-CUST-003 | Data minimization | P1 | Derived | Test — PAC-SEC-005 |
| FR-CUST-004 | No cross-store profiling | P0 | Derived | Test — PAC-SEC-002 |
| FR-CUST-005 | Customer access to own data | P0 | Derived | Test (requirement acceptance condition) |
| FR-DATA-001 | CSV product import | P1 | Derived | Test (requirement acceptance condition) |
| FR-DATA-002 | Excel product import | P1 | Derived | Test (requirement acceptance condition) |
| FR-DATA-003 | Validation before apply | P1 | Derived | Test — PAC-DATA-001 |
| FR-DATA-004 | Import error report | P1 | Derived | Test — PAC-DATA-001 |
| FR-DATA-005 | All-or-nothing application | P1 | Derived | Test — PAC-DATA-002, PAC-DATA-003 |
| FR-DATA-006 | Duplicate handling | P1 | Derived | Test — PAC-DATA-004 |
| FR-DATA-007 | Product export | P1 | Derived | Test — PAC-DATA-006 |
| FR-DATA-008 | Inventory export | P1 | Derived | Test — PAC-DATA-006 |
| FR-DATA-009 | Order export | P1 | Derived | Test — PAC-DATA-006 |
| FR-DATA-010 | Customer directory export | P1 | Conditional | Test — PAC-DATA-006 |
| FR-DATA-011 | Export authorization and audit | P1 | Derived | Test — PAC-DATA-005 |
| FR-DATA-012 | Spreadsheet formula injection protection | P1 | Derived | Test — PAC-DATA-005 |
| FR-DATA-013 | Import and export tenant isolation | P1 | Derived | Test — PAC-DATA-006, PAC-SEC-004 |
| FR-DATA-014 | Bulk product updates | P1 | Derived | Test (requirement acceptance condition) |
| FR-DATA-015 | Import respects limits | P1 | Derived | Test (requirement acceptance condition) |
| FR-DATA-016 | Payment and refund record export | P1 | Derived | Test — PAC-DATA-006 |
| FR-DATA-017 | Sales report export | P1 | Derived | Test — PAC-DATA-006 |

## 29. Administration and governance

**Key mandatory behavior** (each bullet is traced in the table below):

- Every sensitive operation SHALL be audited with actor and reason.
- Sellers MAY create isolated test orders in their own stores; test orders SHALL be excluded from sales, KPIs and real inventory (RD-F04).
- Administrator data access SHALL require a case reference.
- Limits SHALL be configurable with audited exceptions and non-destructive enforcement (RD-E02).
- Legal holds SHALL prevent deletion (RD-E07).

| ID | Title | Priority | Classification | Verification |
|---|---|---|---|---|
| FR-ADMIN-001 | Verification review queue | P0 | Derived | Test (requirement acceptance condition) |
| FR-ADMIN-002 | Seller account administration | P0 | Derived | Test (requirement acceptance condition) |
| FR-ADMIN-003 | Store administration | P0 | Derived | Test (requirement acceptance condition) |
| FR-ADMIN-004 | Order lookup for support | P0 | Derived | Test (requirement acceptance condition) |
| FR-ADMIN-005 | Store suspension and reinstatement | P0 | Derived | Test — PAC-STORE-006, PAC-STORE-009 |
| FR-ADMIN-006 | Prohibited product enforcement | P0 | Derived | Test — PAC-ADMIN-005 |
| FR-ADMIN-007 | Complaint management | P0 | Derived | Test — PAC-ADMIN-006 |
| FR-ADMIN-008 | Configurable platform limits | P0 | Derived | Test — PAC-ADMIN-008, PAC-CAT-002, PAC-PLAN-002 |
| FR-ADMIN-009 | Platform default settings | P0 | Derived | Test (requirement acceptance condition) |
| FR-ADMIN-010 | Audit history view | P0 | Derived | Test (requirement acceptance condition) |
| FR-ADMIN-011 | Controlled administrator data access | P0 | Derived | Test — PAC-ADMIN-007 |
| FR-ADMIN-012 | Operational visibility | P0 | Derived | Test (requirement acceptance condition) |
| FR-ADMIN-013 | Administrator accounts | P0 | Derived | Test — PAC-ADMIN-001 |
| FR-ADMIN-014 | Ownership transfer review | P1 | Derived | Test — PAC-STORE-008 |
| FR-ADMIN-015 | Administrator re-authentication | P0 | Derived | Test — PAC-ADMIN-002 |
| FR-ADMIN-016 | Support-purpose customer data access | P0 | Derived | Test — PAC-ADMIN-007 |
| FR-ADMIN-017 | Audited platform limit exceptions | P0 | Derived | Test — PAC-ADMIN-008, PAC-PLAN-002 |
| FR-ADMIN-018 | Moderation actions | P0 | Derived | Test — PAC-ADMIN-005 |
| FR-ADMIN-019 | Security lockdown resolution | P0 | Derived | Test — PAC-ADMIN-004 |
| FR-GOV-001 | Audit event recording | P0 | Derived | Test — PAC-GOV-001, PAC-PAY-012 |
| FR-GOV-002 | Audit immutability | P0 | Derived | Test — PAC-GOV-001 |
| FR-GOV-003 | Retention enforcement | P0 | Derived — pending OI-008 | Test — PAC-GOV-002 |
| FR-GOV-004 | Deletion requests | P0 | Derived — pending OI-008 | Test — PAC-GOV-003 |
| FR-GOV-005 | Isolated seller test orders | P0 | Conditional | Test — PAC-GOV-005, PAC-GOV-006 |
| FR-GOV-006 | KPI event capture | P0 | Derived | Test — PAC-GOV-005 |
| FR-GOV-007 | Commercial safety gate checklist | P0 | Derived | Test — PAC-GOV-004 |
| FR-GOV-008 | Legal holds | P0 | Derived | Test — PAC-GOV-003 |
| FR-GOV-009 | Release gate records | P0 | Derived | Test — PAC-GOV-004 |
| FR-PLAN-001 | Entitlement model | P1 | Derived | Test (requirement acceptance condition) |
| FR-PLAN-002 | Free entitlement set | P1 | Derived | Test — PAC-PLAN-001 |
| FR-PLAN-003 | No billing in MVP | P1 | Derived | Test — PAC-PLAN-001 |
| FR-PLAN-004 | No transaction commission | P0 | Derived | Test — PAC-PLAN-001 |
| FR-PLAN-005 | Mandatory attribution | P0 | Derived | Test — PAC-PLAN-001 |
| FR-PLAN-006 | No commercial order quota | P0 | Derived | Test — PAC-PLAN-001 |
| FR-PLAN-007 | Subscription billing | P2 | Deferred | Not applicable (P2) |
| FR-PLAN-008 | Employee management | P2 | Deferred | Not applicable (P2) |

## 30. Localization and accessibility

**Key mandatory behavior** (each bullet is traced in the table below):

- Khmer and English SHALL be supported from launch; language SHALL follow saved preference, then Telegram or browser language, then Khmer.
- Timestamps SHALL be stored in UTC and displayed in Asia/Phnom_Penh time.
- Core workflows SHALL target WCAG 2.1 AA, verified before beta; no compliance is claimed without verification.

| ID | Title | Priority | Classification | Verification |
|---|---|---|---|---|
| FR-LOC-001 | Khmer and English interfaces | P0 | Derived | Test — PAC-LOC-001 |
| FR-LOC-002 | Language selection | P0 | Derived | Test — PAC-LOC-001 |
| FR-LOC-003 | Khmer text support | P0 | Derived | Test (requirement acceptance condition) |
| FR-LOC-004 | Content translation fallback | P0 | Derived | Test — PAC-LOC-003 |
| FR-LOC-005 | Localized system messages | P0 | Derived | Test — PAC-LOC-001 |
| FR-LOC-006 | Dates and times | P0 | Derived | Test — PAC-LOC-002 |
| FR-LOC-007 | Currency formatting | P0 | Derived | Test (requirement acceptance condition) |
| FR-LOC-008 | Accessible interactions | P0 | Derived | Test — PAC-LOC-004 |
| FR-LOC-009 | Mobile-first storefront | P0 | Derived | Test (requirement acceptance condition) |
| NFR-USE-001 | Seller onboarding simplicity | P0 | Derived | Pilot measurement. |
| NFR-USE-002 | Mobile-first customer experience | P0 | Derived | Design review; device testing. — PAC-LOC-005 |
| NFR-USE-003 | Bilingual completeness | P0 | Derived | Automated string coverage check. |
| NFR-USE-004 | Accessibility | P0 | Derived | Accessibility audit before beta. — PAC-LOC-004 |
| NFR-USE-005 | Understandable errors | P0 | Derived | Content review. |
| NFR-USE-006 | Telegram client compatibility | P0 | Derived | Manual and automated device testing. — PAC-LOC-005 |

## 31. Privacy and security

**Key mandatory behavior** (each bullet is traced in the table below):

- Personal data SHALL be minimized and store-isolated (RD-E06).
- Passwords, tokens and payment evidence SHALL NOT be logged.
- Retention SHALL be configurable; provisional periods (RD-E07) are not final legal periods.

| ID | Title | Priority | Classification | Verification |
|---|---|---|---|---|
| NFR-SEC-001 | Seller password security | P0 | Derived | Security review of the authentication design and storage; automated test of rate limiting. |
| NFR-SEC-002 | Server-side authorization | P0 | Derived | Automated test suite with endpoint coverage report. |
| NFR-SEC-003 | Tenant isolation | P0 | Derived | Isolation test suite; incident log. — PAC-SEC-001 |
| NFR-SEC-004 | Telegram identity validation | P0 | External validation pending | Automated tests with valid, tampered and expired payloads. — PAC-AUTH-009, PAC-AUTH-010 |
| NFR-SEC-005 | Session security | P0 | Derived | Security review; automated tests. |
| NFR-SEC-006 | Input validation | P0 | Technical recommendation | Automated tests; pre-pilot security test. |
| NFR-SEC-007 | File upload security | P0 | Derived | Automated upload tests. — PAC-CAT-004 |
| NFR-SEC-008 | Payment configuration protection | P0 | Derived | Automated tests; audit review. |
| NFR-SEC-009 | Bot callback and webhook security | P0 | Derived | Automated tests. — PAC-NOTIF-004 |
| NFR-SEC-010 | Rate limiting and abuse prevention | P0 | Derived | Automated tests; configuration review. — PAC-AUTH-008, PAC-SEC-006 |
| NFR-SEC-011 | Audit logging coverage | P0 | Derived | Automated tests. — PAC-GOV-001 |
| NFR-SEC-012 | Secret management | P0 | Derived | Automated secret scanning on every commit; environment review. |
| NFR-SEC-013 | Secure communication | P0 | Technical recommendation | External TLS scan before pilot. |
| NFR-SEC-014 | Dependency security | P0 | Technical recommendation | Automated dependency scanning in CI. |
| NFR-SEC-015 | Administrator access security | P0 | Derived | Tests; audit review. — PAC-ADMIN-001 |
| NFR-PRIV-001 | Data minimization | P0 | Derived | Data inventory review. — PAC-SEC-005 |
| NFR-PRIV-002 | Store isolation of customer data | P0 | Derived | Automated tests. — PAC-SEC-002 |
| NFR-PRIV-003 | Access restriction | P0 | Derived | Automated tests; audit review. |
| NFR-PRIV-004 | Retention | P0 | Derived — pending OI-008 | Automated tests. — PAC-GOV-002 |
| NFR-PRIV-005 | Deletion | P0 | Derived — pending OI-008 | Request log. |
| NFR-PRIV-006 | Authorized exports | P1 | Derived | Automated tests. |
| NFR-PRIV-007 | Sensitive data protection at rest | P0 | Technical recommendation | Configuration review. |
| NFR-PRIV-008 | Legal dependency tracking | P0 | Derived | Gate checklist review. |
| NFR-SEC-016 | Isolation across supporting components | P0 | Derived | Automated tests; design review. — PAC-SEC-004 |
| NFR-SEC-017 | Row-Level Security evaluation | P0 | Technical recommendation | Architecture review. |
| NFR-SEC-018 | Session and token protection for password reset | P0 | Derived | Automated tests. |

## 32. Reliability and recovery

**Key mandatory behavior** (each bullet is traced in the table below):

- Monthly availability SHALL target 99.5% including planned downtime (internal objective).
- Backups: daily full, hourly incremental or equivalent, 30 days, RPO ≤ 1 h, RTO ≤ 4 h; restore tests before the pilot and monthly (RD-D06).
- After recovery, payments, orders, inventory and notification events SHALL be reconciled before processing resumes.

| ID | Title | Priority | Classification | Verification |
|---|---|---|---|---|
| NFR-PERF-001 | Storefront load time | P0 | Derived | Synthetic monitoring from a Southeast Asia location; pre-pilot test. — PAC-PERF-001 |
| NFR-PERF-002 | Product browsing response | P0 | Derived | Load test before pilot; production metrics. — PAC-PERF-002 |
| NFR-PERF-003 | Search response | P0 | Derived | Load test with seeded synthetic catalog. — PAC-PERF-003 |
| NFR-PERF-004 | Checkout response | P0 | Derived | Load test; production metrics. — PAC-PERF-004 |
| NFR-PERF-005 | Pagination | P0 | Technical recommendation | Code review; automated tests. |
| NFR-PERF-006 | Seller dashboard response | P0 | Derived | Load test. — PAC-PERF-002 |
| NFR-PERF-007 | Concurrent order handling | P0 | Derived | Automated concurrency test. — PAC-PERF-004 |
| NFR-PERF-008 | Image optimization | P0 | Derived | Automated check on processed images. |
| NFR-PERF-009 | Bulk operations | P1 | Derived | Load test. — PAC-PERF-005 |
| NFR-REL-001 | Transaction consistency | P0 | Derived | Automated fault-injection tests. |
| NFR-REL-002 | Idempotency | P0 | Derived | Automated replay tests; production monitoring. |
| NFR-REL-003 | Inventory correctness | P0 | Derived | Integrity check; incident log. |
| NFR-REL-004 | Notification delivery reliability | P0 | Derived | Notification delivery log metrics. — PAC-NOTIF-006 |
| NFR-REL-005 | Payment reconciliation completeness | P0 | Derived | Scheduled check; tests. |
| NFR-REL-006 | Failure recovery | P0 | Technical recommendation | Automated restart test. |
| NFR-REL-007 | Duplicate operation prevention | P0 | Derived | Automated tests. |
| NFR-AVAIL-001 | Pilot availability | P0 | Derived | External uptime monitoring. — PAC-OPS-001 |
| NFR-AVAIL-002 | Planned maintenance | P0 | Derived | Maintenance log. — PAC-OPS-001 |
| NFR-AVAIL-003 | External outage handling | P0 | Derived | Simulated outage test. |
| NFR-AVAIL-004 | Graceful degradation | P0 | Technical recommendation | Fault-injection tests. |
| NFR-AVAIL-005 | Operational monitoring | P0 | Derived | Alert tests. |
| NFR-SCAL-001 | Pilot load profile | P0 | Derived | Load test before pilot. — PAC-PERF-006 |
| NFR-SCAL-002 | Multiple independent stores | P0 | Derived | Design review; test. |
| NFR-SCAL-003 | Growth beyond pilot | P1 | Conditional | Architecture review; load test before beta. — PAC-PERF-006 |
| NFR-SCAL-004 | Order volume growth | P1 | Conditional | Load test. — PAC-PERF-006 |
| NFR-SCAL-005 | No premature distribution | P0 | Derived | Architecture review. |
| NFR-MAINT-001 | Modular organization | P0 | Technical recommendation | Architecture review. |
| NFR-MAINT-002 | Documentation synchronization | P0 | Derived | Review checklist. |
| NFR-MAINT-003 | Testability | P0 | Derived | Test traceability report. |
| NFR-MAINT-004 | Dependency management | P0 | Technical recommendation | CI checks. |
| NFR-MAINT-005 | Configuration management | P0 | Derived | Tests. |
| NFR-MAINT-006 | Version control | P0 | Derived | Repository checks. |
| NFR-MAINT-007 | Environment separation | P0 | Derived | Review. — PAC-OPS-004 |
| NFR-BDR-001 | Backups | P0 | Derived | Backup job logs. — PAC-OPS-003 |
| NFR-BDR-002 | Restore validation | P0 | Derived | Restore test record. — PAC-OPS-003 |
| NFR-BDR-003 | Recovery objectives | P0 | Derived | Restore test timing. — PAC-OPS-003 |
| NFR-BDR-004 | Data integrity verification | P0 | Derived | Restore test record. — PAC-OPS-003 |
| NFR-BDR-005 | Incident response readiness | P0 | Derived | Gate checklist (FR-GOV-007). |
| NFR-OBS-001 | Structured logs | P0 | Technical recommendation | Log review; automated redaction tests. — PAC-OPS-002, PAC-SEC-007 |
| NFR-OBS-002 | Metrics | P0 | Derived | Dashboard review. |
| NFR-OBS-003 | Error monitoring | P0 | Technical recommendation | Test. |
| NFR-OBS-004 | Security events | P0 | Derived | Automated tests. |
| NFR-OBS-005 | Audit events | P0 | Derived | Test. |
| NFR-OBS-006 | Notification delivery visibility | P0 | Derived | Report. |
| NFR-OBS-007 | Operational alerts | P0 | Derived | Alert tests. — PAC-OPS-002 |
| NFR-BDR-006 | Post-recovery reconciliation | P0 | Derived | Restore test record. — PAC-OPS-003 |
| NFR-OBS-008 | Health endpoints and correlation | P0 | Derived | Review. |
| NFR-MAINT-008 | Release approval and rollback | P0 | Derived | Process review. — PAC-OPS-004 |

## 33. Release scope

| Release | Content | Gate |
|---|---|---|
| P0 — Core pilot | Seller registration and username/password authentication; recovery and security emails; seller verification; store management, publication and lifecycle; catalog and variants; SKU inventory; atomic reservations; Mini App; guest browsing; authenticated shopping and checkout; order management; manual payment verification; delivery and pickup; Telegram notifications; authorized bot actions; basic administration; tenant isolation; audit; security; backup and recovery; monitoring; Khmer and English; commercial safety handling | Gate 2 |
| P1 — Complete MVP | Bulk product and inventory management; CSV and Excel import and export; external sales; low-stock alerts; discounts; cost prices; analytics; store customer directory; reorder; dedicated cancellation, return and refund interfaces; payment receipts; ownership transfer; entitlement readiness; advanced filters; conditional converted currency display; conditional customer directory export | Gate 3 / Gate 4 |
| P2 — Deferred | Employees and staff permissions; staff notification groups; branded bots; marketplace; multi-store carts; multi-location inventory; warehouse, barcode, batch and expiry; suppliers and purchase orders; POS; automated KHQR verification; automated seller approval; subscription billing; courier integrations; fulfillment OTP; advanced promotions; loyalty; reviews; combined multi-store analytics; AI features; international expansion | Not in MVP |

## 34. Acceptance and verification

| Method | Used for |
|---|---|
| Automated test | Functional behavior, authorization, isolation, idempotency, concurrency |
| Load test | Performance and capacity (provisional targets, OI-038) |
| Restore test | Backup and recovery (OI-039) |
| Review / inspection | Data definitions, content, policy wording |
| Integration test and review | Telegram and provider integrations |
| Audit | Accessibility (before beta) |

Product acceptance criteria: [Acceptance Criteria](../02-workflows/ACCEPTANCE_CRITERIA.md) (162 criteria). End-to-end scenarios: [End-to-End Scenarios](../02-workflows/END_TO_END_SCENARIOS.md) (92). **No criterion or scenario has been executed.** Release gates: [Release Readiness Criteria](RELEASE_READINESS_CRITERIA.md).

## 35. Outstanding dependencies

| Open issue | Blocking milestone | Status |
|---|---|---|
| OI-004 | Before architecture completion | Business direction approved (RD-B05); provider and method open |
| OI-005 | Before P1 public beta | Business direction approved (RD-B09); identity evidence open |
| OI-006 | Before P1 public beta | Business direction approved (RD-C05); see OI-030 for provider |
| OI-007 | Before architecture completion | Open — external validation pending (RD-D07, RD-B11) |
| OI-008 | Before P0 real paid orders | Open — provisional periods approved (RD-E07); legal review pending |
| OI-010 | Before architecture completion | Business direction approved (RD-B04); ownership verification capability open (OI-028) |
| OI-011 | Before P0 real paid orders | Open — legal review pending (RD-E09) |
| OI-013 | Before P0 real paid orders | Business direction approved (RD-E10); staffing open (OI-041) |
| OI-015 | Before architecture completion | Provisional thresholds approved (RD-D08); validation open (OI-036) |
| OI-017 | Before P0 real paid orders | Open — provisional targets approved (RD-A10); legal review pending |
| OI-019 | Before P0 real paid orders | Open — legal review pending (RD-E11) |
| OI-021 | Before P0 real paid orders | Open — legal review pending (RD-E11) |
| OI-028 | Before architecture completion | Open — external validation pending |
| OI-029 | Before architecture completion | Open — external validation pending |
| OI-030 | Before P1 public beta | Open |
| OI-031 | Before architecture completion | Open |
| OI-032 | Before P0 real paid orders | Open — legal review pending |
| OI-033 | Before architecture completion | Open |
| OI-034 | Before architecture completion | Open |
| OI-035 | Before architecture completion | Open |
| OI-036 | Before architecture completion | Open |
| OI-037 | Before implementation | Open |
| OI-038 | Before P0 real paid orders | Open — not measured |
| OI-039 | Before P0 real paid orders | Open — not demonstrated |
| OI-040 | Before architecture completion | Open |
| OI-041 | Before P0 real paid orders | Open |
| OI-042 | Before P1 public beta | Open — legal review pending |
| OI-043 | Before P1 public beta | Open |
| OI-044 | Before P2 implementation | Open — external, P2 |
| OI-046 | Before P0 real paid orders | Open — legal and business policy review pending |
| OI-047 | Before implementation | Open |
| OI-048 | Before architecture completion | Design proposed in [Test Order Architecture](../04-technical-design/TEST_ORDER_ARCHITECTURE.md); pending technical and product owner review |
| OI-049 | Before implementation of FR-RET-021 | Open — OD-025 candidate list discrepancy |
| OI-050 | Before implementation (only if bounds are required) | Open |
| OI-051 | Before P0 real paid orders | Open |
| OI-045 | Before P2 implementation | Open — P2 |

OD-022 to OD-024 were resolved by RD-G01 to RD-G03 (TASK-005). The remaining open product owner decision, OD-025 (conditionally addressed by RD-G04), is in [Requirements Validation §5](REQUIREMENTS_VALIDATION.md#5-open-decision-register).

## 36. Traceability

Forward and backward traceability from original decisions through review decisions, requirements, workflows, use cases, acceptance criteria and scenarios is in the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md).

## Revision under Checkpoint L (2026-12-19)

The owner approved the Telegram-first product revision (RD-L01 to RD-L08). Effects on this specification: sellers can create accounts and sign in inside Telegram through explicit linking (FR-AUTH-020 to FR-AUTH-026, NFR-SEC-021; FR-AUTH-004 and FR-AUTH-011 replaced); the Seller Mini App carries every ordinary seller operation (FR-STORE-025); products are published only through Add to store (FR-CAT-020); visibility actions follow FR-CAT-021; minimum administration includes product moderation, business profile review and dual-approval legal records (FR-ADMIN-020 to FR-ADMIN-022); release labels R1.0, R1.1, R2 and R3 are recorded on every functional requirement. Traceability: [Requirements Revision and Traceability Report](../06-product-revision/REQUIREMENTS_REVISION_AND_TRACEABILITY_REPORT.md).

## Revision under Checkpoint P (2026-12-23)

Five owner decisions (RD-P01 to RD-P05) add FR-POL-005, FR-ORDER-023, FR-ORDER-024, FR-RET-020 and FR-NOTIF-021 ([Functional Requirements §3.23](FUNCTIONAL_REQUIREMENTS.md#323-prompt-014b3-finalized-decisions-checkpoint-p)) and amend D5.3 (D5.3-A1): bot notifications carry View order only. All are approved and not implemented.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial SRS. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions; payment mismatch, suspicious payment changes, redelivery, test orders, store lifecycle additions, dispute separation. |
| 1.2.0 | 2026-12-17 | TASK-005 | Checkpoint G decisions; FR-FUL-019; counts; OI-048 design proposal; OI-049 to OI-051. |
| 1.3.0 | 2026-12-19 | TASK-011 | Checkpoint L revision summary (RD-L01 to RD-L08). |
| 1.4.0 | 2026-12-22 | TASK-014B.1 | Checkpoint O summary in §14: 12 requirements added in FR §3.22, three superseded; design-only parts named. |
| 1.5.0 | 2026-12-23 | TASK-014B.3 | §15 Checkpoint P note. |
