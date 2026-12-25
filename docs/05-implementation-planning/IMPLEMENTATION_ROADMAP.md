# TeleCart — Implementation Roadmap

| Attribute | Value |
|---|---|
| Document ID | IMP-001 |
| Version | 1.15.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-25 |
| Purpose | Dependency-ordered implementation milestones for P0 and P1 scope. |
| Related documents | [Technical Design Index](../04-technical-design/TECHNICAL_DESIGN_INDEX.md), [Technical Traceability Matrix](../04-technical-design/TECHNICAL_TRACEABILITY_MATRIX.md), [MVP Roadmap](../00-discovery/MVP_ROADMAP.md), [Release Readiness Criteria](../01-requirements/RELEASE_READINESS_CRITERIA.md), [Development Standards](DEVELOPMENT_STANDARDS.md) |
| Source references | PROMPT-005 §45 |

---

> **Implementation has not started.** Milestones are a plan; starting IM0 (PROMPT-006) requires product and technical owner approval. **Implementation order is not release priority**: P1 items appear late, but no approved P0 feature is deferred. No real paid order is enabled before the commercial safety gate (RD-E14).

## 1. Adjustments to the candidate sequence

| Change | Reason |
|---|---|
| Outbox, audit, idempotency and tenant context moved into **IM0** | Every later milestone writes audited, idempotent, tenant-scoped commands |
| Administrator authentication + MFA in **IM1** | Seller verification (IM2) needs administrators |
| Telegram init-data validation in **IM1**, bot webhook/linking in **IM2** | Customer identity is needed from IM4; seller Telegram verification is part of onboarding |
| Test-order isolation built in **IM5** with checkout | Constraints on orders, reservations and KPI must exist from the first order table version |
| Basic notification delivery (outbox relay + Telegram sender + dashboard feed) in **IM5** | Seller must learn about new orders as soon as orders exist |
| Reporting P1 last (**IM9**); KPI capture (P0) in **IM5** | KPI events are needed for the pilot measurement |

## 2. Milestones

### IM0 — Project foundation

| Field | Content |
|---|---|
| Objective | Buildable, testable skeleton with CI and local environment |
| Scope | Repository structure (IMP-003); Maven backend with Spring Boot, module packages, Modulith/ArchUnit tests; pnpm workspace with three app shells and shared packages; Docker Compose (PostgreSQL, S3 emulator, optional mail); Flyway baseline; `platform` (Money, Clock, problems, TenantContext, idempotency, outbox writer, stored_object), `audit`; health endpoints; structured logging with redaction; OpenAPI contract in CI (lint + type generation); GitHub Actions PR workflow (IMP-005) |
| Dependencies | Owner approval of TD-003, ADR-001 to ADR-010; provider choice not required (emulators) |
| Requirements | NFR-MAINT-001 to NFR-MAINT-007, NFR-OBS-001, NFR-OBS-008, NFR-SEC-012, NFR-SEC-014, FR-GOV-001, FR-GOV-002 |
| Modules | platform, audit |
| Database entities | `audit_event`, `outbox_event`, `idempotency_record`, `stored_object`, `job_run`, `shedlock`, `platform_setting(+_history)`; roles and RLS helper |
| API operations | `getPlatformStatus`; actuator (management port) |
| Screens | SCR-SHR-001 to SCR-SHR-005 skeletons |
| Deliverables | Running local stack; CI green; architecture tests; migration validation job |
| Tests | Money/rounding unit tests; audit hash chain; outbox claim; RLS fail-closed; redaction |
| Acceptance criteria | PAC-OPS-002 (log redaction part); CI runs on PR; `docker compose up` starts in < 2 min on the §§IM4§§ MacBook |
| Risks | Toolchain version drift — pin at IM0 |
| Exit criteria | CI green; documentation updated; no secrets; owner review |

### IM1 — Identity and platform foundation

| Field | Content |
|---|---|
| Objective | Secure authentication for all realms and authorization infrastructure |
| Scope | Seller registration/login/logout, sessions with idle lock and remembered device, unlock, re-authentication, logout-all, password reset/change, recovery email verification (email adapter with capture in dev); administrator provisioning CLI, login, TOTP enrolment, step-up; customer Telegram init-data validation and sessions; rate limiting; CSRF; security headers; `requireOwnedStore` scaffolding; RLS spike (ADR-007) |
| Dependencies | IM0; OI-036 values (proposed values used until approved) |
| Requirements | FR-AUTH-001 to FR-AUTH-019 (excluding superseded), FR-ADMIN-013, FR-ADMIN-015, NFR-SEC-001, NFR-SEC-004, NFR-SEC-005, NFR-SEC-010, NFR-SEC-015, NFR-SEC-018, RD-G08 |
| Modules | identity, telegram (validator only), administration (accounts) |
| Database entities | `seller_account`, `administrator`, `auth_session`, `customer_identity`, `customer_session`, `telegram_init_data_receipt`, `one_time_token` |
| API operations | Seller authentication (11), administrator authentication (5) and `listAdministrators`/`provisionAdministrator`/`deactivateAdministrator`, customer authentication (2), `getCustomerProfile`, `updateCustomerPreferences`, `getSellerAccount`, `changePassword`, `changeRecoveryEmail`, `confirmRecoveryEmail` |
| Screens | SCR-SEL-001 to SCR-SEL-005, SCR-SEL-041, SCR-SEL-042, SCR-SEL-044, SCR-ADM-001, SCR-ADM-002, SCR-ADM-019, SCR-CUS-007, SCR-CUS-019, SCR-SHR-001 |
| Tests | PAC-AUTH-001 to PAC-AUTH-013; session fixation; idle-lock bypass; replay; brute force |
| Risks | RLS overhead; Telegram validation details (TOD-11) |
| Exit criteria | All auth PACs automated and passing; security review of the auth design |

### IM2 — Seller onboarding and store management

| Field | Content |
|---|---|
| Objective | Seller can verify, create and configure stores; administrators review verification |
| Scope | Telegram verification via bot deep link (webhook endpoint, update de-duplication, bot linking/unlinking), phone verification (method TOD-09), verification submission and admin review; store creation with quota (RD-G07); profile, branding upload, slug change/history, policies (versioned, RD-G03), payment settings with re-authentication and suspicious-change review (RD-F02), fulfillment settings incl. collection period (RD-G01); publication checklist, publish, pause/resume, closure with re-authentication and confirmation (RD-G10), cancel closure (conditional OI-047); admin seller/store oversight, restriction/lockdown (RD-G06), suspension/restore, limit overrides, payment configuration review |
| Dependencies | IM1; TOD-07 (ownership verification procedure), TOD-09 |
| Requirements | FR-ONB-001 to FR-ONB-010, FR-STORE-001 to FR-STORE-014, FR-STORE-017 to FR-STORE-022, FR-PAY-001 to FR-PAY-005, FR-PAY-031, FR-FUL-001 to FR-FUL-005, FR-FUL-019 (settings part), FR-RET-009, FR-NOTIF-001 to FR-NOTIF-003, FR-ADMIN-001 to FR-ADMIN-003, FR-ADMIN-005, FR-ADMIN-017, FR-ADMIN-019, FR-AUTH-010, FR-PLAN-001 to FR-PLAN-006 |
| Modules | seller, store, telegram, administration |
| Database entities | seller verification tables; store, slug history, lifecycle events, policy versions, payment config (+history, review), fulfillment config, delivery zones, limit overrides; `bot_link`, `telegram_update_receipt` |
| API operations | Onboarding (4), stores (22 incl. settings and closure), Telegram link (3), admin oversight (≈ 14) |
| Screens | SCR-SEL-006 to SCR-SEL-017, SCR-SEL-043, SCR-SEL-047, SCR-ADM-003 to SCR-ADM-009, SCR-ADM-016 |
| Tests | PAC-ONB-*, PAC-STORE-*, PAC-PAY-017/018/021, PAC-ADMIN-*, quota concurrency, closure security |
| Risks | Phone verification method undecided; staging test bot needed |
| Exit criteria | Seller reaches a publish-ready store (pending catalog); admin approves verification with MFA |

### IM3 — Catalog and inventory

| Field | Content |
|---|---|
| Objective | Products, variants, media and accurate inventory |
| Scope | Categories, products, variants/SKUs, attribute templates, images (validation, re-encode, derivatives), product lifecycle and quota, moderation hide/unhide; inventory balances, adjustments (never below reserved), ledger, integrity job, low-stock thresholds (P1 part later); P1 imports may be scheduled here or in IM9 (recommended IM9 to keep IM3 small) |
| Dependencies | IM2 |
| Requirements | FR-CAT-001 to FR-CAT-019, FR-INV-001, FR-INV-002, FR-INV-009 to FR-INV-012, FR-INV-016 to FR-INV-018, FR-INV-020, FR-INV-022, FR-PRICE-001 to FR-PRICE-004, FR-PRICE-007, FR-ADMIN-006, FR-ADMIN-018 |
| Modules | catalog, inventory |
| Database entities | category, attribute_template, product, product_variant, product_media(+_variant), inventory_balance, inventory_movement, inventory_integrity_result |
| API operations | Catalog (14 P0), inventory (3 P0), `moderateProduct` |
| Screens | SCR-SEL-018 to SCR-SEL-024, SCR-ADM-010 |
| Tests | PAC-CAT-*, PAC-INV-* (non-order), PAC-PRICE-*; upload abuse |
| Exit criteria | Store passes publication checklist end to end |

### IM4 — Customer storefront and shopping

| Field | Content |
|---|---|
| Objective | Customers browse, search and use carts in the Mini App |
| Scope | Public store/catalog endpoints, search (trigram), filters, product details, availability, store notices and slug redirects; Mini App shell with Telegram integration (theme, safe areas, BackButton), guest browsing, identity sheet, carts, language selection |
| Dependencies | IM3, IM1 (customer sessions); design approval for customer UI (TOD-15); client matrix (TOD-17) |
| Requirements | FR-SHOP-001 to FR-SHOP-017, FR-CART-001 to FR-CART-011, FR-LOC-001 to FR-LOC-009, FR-PRICE-010 (display), NFR-PERF-001 to NFR-PERF-003 |
| Modules | catalog (queries), cart |
| Database entities | cart, cart_item |
| API operations | Public (6), cart (3) |
| Screens | SCR-CUS-001 to SCR-CUS-007, SCR-CUS-018 to SCR-CUS-020, SCR-CUS-022 |
| Tests | PAC-SHOP-*, PAC-LOC-*, accessibility checks, device tests |
| Exit criteria | Mini App browse-to-cart on Android, iOS and Desktop test clients |

### IM5 — Checkout, orders, test orders and notification foundation

| Field | Content |
|---|---|
| Objective | Atomic, idempotent checkout and seller order management; isolated test orders; first notifications |
| Scope | Quote and checkout (reservations, snapshots, idempotency), order references, customer order history, accept/reject (restricted reject-only), confirmation expiry job, missing-stock cancellation, customer cancel before confirmation, status history, KPI events; test orders (ADR-022) with simulated payment; outbox relay, notification fan-out, Telegram sender with action tokens and callbacks (accept/reject), dashboard feed |
| Dependencies | IM4; TOD-14 (test-order approval) |
| Requirements | FR-CHK-001 to FR-CHK-014, FR-ORDER-001 to FR-ORDER-013, FR-ORDER-015 to FR-ORDER-019, FR-INV-003 to FR-INV-006, FR-RET-001, FR-GOV-005, FR-GOV-006, FR-NOTIF-004, FR-NOTIF-005, FR-NOTIF-010, FR-NOTIF-011, FR-NOTIF-013 to FR-NOTIF-020, FR-NOTIF-023, FR-CUST-003, FR-CUST-004 |
| Modules | ordering, notification, telegram |
| Database entities | store_customer, checkout_quote, customer_order, order_line, order_status_history, inventory_reservation, kpi_event, notification(+_attempt), bot_action_token |
| API operations | Checkout and customer orders (6), seller orders (4), test orders (3), notifications (2), admin test-order audit |
| Screens | SCR-CUS-008 to SCR-CUS-010, SCR-CUS-013, SCR-CUS-014, SCR-SEL-009, SCR-SEL-027, SCR-SEL-028, SCR-SEL-036, SCR-SEL-040, SCR-ADM-014 |
| Tests | PAC-ORD-*, PAC-SHOP-005, PAC-INV-001 to PAC-INV-003, PAC-GOV-005/006, PAC-NOTIF-*, NFR-PERF-007 concurrency, TO-01 to TO-14 |
| Exit criteria | 50-concurrent oversell test passes; duplicate-submission test passes; test-order negative suite passes |

### IM6 — Payments and reconciliation

| Field | Content |
|---|---|
| Objective | Manual KHQR/bank transfer and cash payments with controlled reconciliation |
| Scope | Instruction snapshots, evidence upload and private viewing, verification queue, verify/reject, duplicate references, mismatch (RD-F01), payment deadline job, reconciliation window and escalation (RD-G09), late payments, cash collection, receipts (P1), admin escalation list |
| Dependencies | IM5 |
| Requirements | FR-PAY-006 to FR-PAY-024, FR-PAY-027 to FR-PAY-030, FR-INV-007, NFR-REL-005 |
| Modules | payment |
| Database entities | payment_instruction_snapshot, payment_submission, payment_decision, reconciliation_case |
| API operations | Customer payment (2 + receipt P1), seller payment (7), admin escalations |
| Screens | SCR-CUS-011, SCR-CUS-012, SCR-CUS-021, SCR-SEL-029, SCR-SEL-030 |
| Tests | PAC-PAY-*, E2E-020 to E2E-026, E2E-090 |
| Exit criteria | Mismatch never expires; deadlines verified; payment idempotency tests pass |

### IM7 — Fulfillment and aftersales

| Field | Content |
|---|---|
| Objective | Delivery, pickup, redelivery, cancellation requests, returns and refunds |
| Scope | Prepare, dispatch (payment gate, RD-G02 guard), out for delivery, delivered, failed, redelivery, returned to seller and inspection; ready for pickup with deadline, collection, uncollected cancellation (RD-G01); cancellation requests (withdrawal disabled, RD-G04); returns and inspections; refunds with allocations (RD-G03), disputes; completion; bot fulfillment actions; complaints submission |
| Dependencies | IM6; TOD-01 (only to enable withdrawal), TOD-02 (dispute window) |
| Requirements | FR-FUL-006 to FR-FUL-013, FR-FUL-016 to FR-FUL-019, FR-INV-008, FR-INV-021, FR-INV-023, FR-INV-024, FR-RET-002 to FR-RET-014, FR-RET-017, FR-RET-019 to FR-RET-022, FR-NOTIF-006 to FR-NOTIF-008, FR-NOTIF-012, FR-ORDER-014 (P1) |
| Modules | fulfillment, aftersales |
| Database entities | delivery_attempt, cancellation_request, return_request, return_item, refund, refund_allocation |
| API operations | Fulfillment (10), aftersales seller (12), customer requests and refunds (5), complaints |
| Screens | SCR-CUS-015 to SCR-CUS-017, SCR-SEL-031 to SCR-SEL-035, SCR-SEL-046 |
| Tests | PAC-FUL-*, PAC-RET-*, E2E-085 to E2E-087 |
| Exit criteria | Full order lifecycle E2E for delivery, pickup, COD and KHQR; race tests pass |

### IM8 — Administration, operations and support

| Field | Content |
|---|---|
| Objective | Operate the pilot safely |
| Scope | Cases and disputes, support access grants, audit search, platform settings, legal holds, data requests, release gate evidence, operations overview, outbox retry, overdue refund escalation, retention framework (destructive categories disabled until OI-008), security notification emails |
| Dependencies | IM7 |
| Requirements | FR-ADMIN-004, FR-ADMIN-007 to FR-ADMIN-012, FR-ADMIN-016, FR-GOV-003, FR-GOV-004, FR-GOV-007 to FR-GOV-009, FR-CUST-005, FR-RET-018 (P1 interface), NFR-OBS-*, NFR-PRIV-004, NFR-PRIV-005 |
| Modules | administration, notification |
| Database entities | support_case(+_event), support_access_grant, legal_hold, data_request, release_gate_evidence, moderation_action |
| API operations | Remaining admin operations |
| Screens | SCR-ADM-011 to SCR-ADM-018, SCR-ADM-020 |
| Tests | PAC-ADMIN-*, PAC-GOV-*, grant scope tests, alert tests |
| Exit criteria | Admin can handle every pilot case type; monitoring alerts tested in staging |

### IM9 — Reporting, exports and remaining P1

| Field | Content |
|---|---|
| Objective | P1 analytics, exports, imports and remaining P1 interfaces |
| Scope | Analytics (live completed orders, refunds by period, estimated gross profit with missing-cost indicators, per currency), product performance, inventory summary, exports with formula escaping (customer directory disabled until OI-042), CSV/XLSX imports, bulk stock updates, low-stock alerts, discounts and cost prices, external sales, store customers, reorder, receipts, ownership transfer, dedicated lists for cancellations/returns/refunds |
| Dependencies | IM8 |
| Requirements | FR-ANLY-001 to FR-ANLY-008, FR-DATA-001 to FR-DATA-017, FR-INV-013 to FR-INV-015, FR-INV-019, FR-PRICE-008, FR-PRICE-009, FR-CUST-001, FR-CUST-002, FR-STORE-015, FR-STORE-016, FR-ADMIN-014, FR-RET-015, FR-RET-016, FR-RET-018 |
| Modules | reporting, catalog (imports), store (transfer) |
| Database entities | export_job, catalog_import(+_error), ownership_transfer |
| API operations | P1 operations (20) |
| Screens | SCR-SEL-025, SCR-SEL-026, SCR-SEL-037 to SCR-SEL-039, SCR-SEL-045, SCR-ADM-021 |
| Tests | PAC-ANLY-*, PAC-DATA-*, PERF-05 |
| Exit criteria | Reports reconcile with seeded data; test orders excluded |

### IM10 — Hardening and pilot preparation

| Field | Content |
|---|---|
| Objective | Evidence for the pilot gate |
| Scope | Security testing (ZAP, review, threat-model tests), load tests PERF-01 to PERF-04/07, accessibility audit of core flows, Khmer review (TOD-16), restore drill with timings, tabletop exercise, runbooks, usability tests with pilot sellers, legal review completion (TOD-06), provider contracts, production environment, release gate checklist |
| Dependencies | IM9 (P1 items may continue in parallel if pilot is P0-only) |
| Requirements | NFR-PERF-*, NFR-AVAIL-*, NFR-BDR-*, NFR-USE-*, FR-GOV-007, FR-GOV-009, BREQ-031, BREQ-032 |
| Exit criteria | Release Readiness Gate evidence complete; **owner approval required**; real paid orders only after the commercial safety gate |

## 3. Dependency graph

```mermaid
flowchart LR
    IM0 --> IM1 --> IM2 --> IM3 --> IM4 --> IM5 --> IM6 --> IM7 --> IM8 --> IM9 --> IM10
    IM5 -. notification foundation .-> IM8
    IM2 -. telegram webhook .-> IM5
```

A **P0-only pilot** is possible after IM8 + IM10 (P1 items in IM9 are not required for the private pilot, per Product Scope); this is an option for the owner, not a decision.

## 4. Coding-agent task packaging

Each milestone is split into tasks of one module slice each (migration + domain + application + API + tests + docs), for example IM5 = (a) checkout and reservations, (b) seller order commands and expiry, (c) test orders, (d) outbox relay and notification sender, (e) customer and seller screens. Every task follows the Definition of Done in [Development Standards](DEVELOPMENT_STANDARDS.md).

## 5. IM0 implementation record (TASK-006, 2026-12-18)

**Status: implemented locally and verified; pending owner review.** Cloud deployment is postponed by product owner direction; no cloud resource exists.

| Area | Implemented |
|---|---|
| Repository | `backend/`, `frontend/` (apps `customer-miniapp`, `seller-dashboard`, `admin-dashboard`; packages `ui`, `api-client`, `i18n`, `telegram`), `infrastructure/postgres/init/`, `scripts/dev.sh`, `compose.yaml`, `.env.example`, `.github/workflows/ci.yml`, `.gitleaks.toml` |
| Backend | 16 Spring Modulith modules (boundaries verified); platform kernel (UTC clock, UUIDv7, Money, correlation IDs, RFC 9457 problems, validated configuration, deny-by-default security with CSRF, CORS, headers, tenant transactions, outbox, idempotency); audit with hash chain and redaction; operation `getPlatformStatus` |
| Database | Migration `V202612170001__platform_foundation`: `platform_setting`, `platform_setting_history`, `idempotency_record`, `outbox_event`, `audit_event`; RLS helper functions; roles `telecart_owner` (migrations) and `telecart_app` (runtime, least privilege) |
| Deferred from the IM0 entity list | `stored_object` (no object storage until IM2/IM3), `job_run` and `shedlock` (no scheduled jobs until IM5); FKs to `administrator` (IM1). `audit_event` gained `sequence_no` (identity) to order the hash chain deterministically |
| Frontend | Three independently built apps with routing, shells, loading/error/empty states, language switching (km/en, provisional Khmer), real connectivity via `getPlatformStatus`; Telegram environment abstraction without authentication |
| Tests | Backend 47 (unit, architecture, PostgreSQL integration); frontend 29 unit/component; 28 Playwright smoke + axe checks against the real backend |
| CI | One workflow: backend, frontend, contract, e2e, security jobs (designed in IMP-005; deployment jobs not created) |

## 6. IM1 implementation record (TASK-007, 2026-12-18)

**Status: implemented locally and verified; pending owner review.** No cloud resource exists.

| Area | Implemented |
|---|---|
| Decisions | Checkpoint I (I1–I7); ADR-011 to ADR-014 adopted for implementation; ADR-028 reviewed (remains Proposed); OI-036 partially resolved (TD-018 §3) |
| Database | Migration `V202612180001__identity_foundation`: `seller_account`, `administrator`, `admin_recovery_code`, `remembered_device`, `auth_session`, `customer_identity`, `customer_session`, `telegram_init_data_receipt`, `one_time_token`, `auth_throttle`; FKs from platform settings to administrators |
| Backend | Identity module: Argon2id passwords and policy; PostgreSQL sessions with idle lock, absolute expiry, rotation and immediate revocation; remembered devices; recent re-authentication; email verification and password reset through the outbox; administrator provisioning command, TOTP enrolment/verification, recovery codes, step-up; Telegram init-data validation with replay protection; customer bearer sessions; PostgreSQL-backed throttling; housekeeping; reusable fail-closed `StoreAccess` guard (real ownership in IM2). Notification module: identity email delivery |
| API operations | 27 identity operations (28 implemented in total incl. `getPlatformStatus`); 3 added to the contract (`getAdministratorSession`, `regenerateRecoveryCodes`, `resendRecoveryEmailVerification`) |
| Frontend | Seller: sign-in, registration, lock screen, recovery, email verification, security page (password, recovery email, devices). Administrator: sign-in, TOTP enrolment with QR code, MFA challenge, recovery codes, step-up. Mini App: Telegram sign-in with in-memory token, guest and failure states |
| Deferred from the IM1 plan | `provisionAdministrator`, `listAdministrators`, `deactivateAdministrator` APIs and MFA reset by another administrator (OI-054); RLS spike on business tables (no store tables until IM2); `seller_verification` (IM2) |
| Tests | See Project Status for the executed counts |
| CI | e2e job runs against PostgreSQL and Mailpit with provisioned administrators and a synthetic bot token; security job adds CycloneDX SBOM + OSV-Scanner |

## IM2 status note (TASK-008.1)

IM2 implemented (IMP-007) and remediated (IMP-008); owner acceptance pending. IM3 may start only after owner acceptance, and every IM3 screen follows the UI definition of done in the Development Standards.

## IM3 status (TASK-009)

IM3 implemented locally together with IM2 closure (RD-K10): see [IMP-009](IM3_IMPLEMENTATION_RECORD.md). Not done from the IM3 scope: inventory integrity job, catalog import (kept for IM9), administrator moderation screen (OI-070). IM3 not declared accepted; IM4 not started.

TASK-009.1 added automated acceptance testing for IM0–IM3 (`scripts/dev.sh qa`) and the permanent milestone quality standard (Development Standards); IM4 must meet that standard. See [IMP-010](IM3_AUTOMATED_VERIFICATION_REPORT.md).

## Revised roadmap (RD-L08, 2026-12-19)

The owner approved the revised direction. From IM4 on, work follows the 15 stages of the [Revised Implementation Roadmap](../06-product-revision/REVISED_IMPLEMENTATION_ROADMAP.md): 1 vision and scope (done), 2 UI/UX audit (TASK-011, done), 3 information architecture and journeys (TASK-011, done), 4 Design System V2 (requirements done; design in Figma), 5 Figma design and prototype approval (PROMPT-012), 6 refactoring of existing frontend, 7 secure Telegram seller experience, 8 customer storefront, 9 cart and checkout, 10 order management, 11 essential payment and fulfillment, 12 Telegram notifications, 13 minimum administration (OI-070), 14 pilot readiness, 15 deferred enhancements (R1.1, R2, R3). The IM-numbered milestones in §2 remain the historical plan; their content is redistributed into the stages as listed in the revised roadmap. Numerical success targets remain design targets until measured (NFR-USE-007 to 011).

**Stage 6 (refactoring of the existing frontend, TASK-013, 2026-12-20):** implemented and verified by automation for the seller, administrator and existing customer screens; awaiting owner acceptance. See [PDV2-020](../07-product-design-v2/DESIGN_SYSTEM_V2_IMPLEMENTATION_RECORD.md). Stage 7 (secure Telegram seller experience) is not started and needs an explicit owner instruction.

**Stage 7 progress (2026-12-22).** PROMPT-014A (seller identity), PROMPT-014B (store setup and management in Telegram, [IMP-019](PROMPT_014B_IMPLEMENTATION_RECORD.md)) and PROMPT-014B.1 (simplified policies and three fulfillment methods, [IMP-020](PROMPT_014B1_IMPLEMENTATION_RECORD.md)) are implemented and awaiting owner review and device testing. **PROMPT-014B.1 changes the scope of later milestones:** IM5 (checkout and orders) now builds order requests, seller confirmation with a per-order delivery quote, customer acceptance within 2 hours (SM-04 §5a) and the order request notification (FR-NOTIF-020); IM6 starts the online payment deadline at acceptance (RD-O11); IM7 drops delivery zones and applies the platform delivery fee refund rule (RD-O08); IM8 adds platform policy administration (OI-084). Next in order: PROMPT-014C (catalog, inventory and the deferred uploads, gated by OI-076), not authorized yet.

**Stage 7 progress (2026-12-23, PROMPT-014C).** Seller Mini App products, options, categories and stock are implemented on the IM3 backend without uploads ([IMP-023](PROMPT_014C_IMPLEMENTATION_RECORD.md)); not accepted. Proposed next stage-7 step: **PROMPT-014D**, Telegram photo uploads, only after the OI-076 device session passes (IMP-023 §6); not authorized. Bulk stock, thresholds and low-stock alerts stay in R1.1 (PR-04).

**Stage 7 and later, decisions finalized (2026-12-23, PROMPT-014B.3).** Checkpoint P (RD-P01 to RD-P05) adds approved, not implemented work: quote versions with up to two revisions, server-time acceptance deadline with one reminder and no extension, View order only in seller bot notifications (ordering milestone, IM5–IM6); return window from recorded completion (returns milestone); platform policy administration with independent approval (administration milestone). Open before building: OI-087 (revision and deadline), OI-088 (reminder timing), OI-089 (return window counting), OI-090 (return wording). Next in stage 7: owner acceptance of PROMPT-014B.1, then the OI-076 photo session, then PROMPT-014C if authorized.

**Stage 8 started (2026-12-23, PROMPT-015).** The customer storefront and per-store cart are implemented ([IMP-024](PROMPT_015_IMPLEMENTATION_RECORD.md)): public catalog reads, product options, a persistent cart with revalidation and no reservation; not accepted, no device result. Checkpoint Q (RD-Q01 to RD-Q05) settles quote windows, the reminder, the return deadline, the return wording (implemented) and the seller tab order; the first four are built in the ordering and returns milestones. Next: **PROMPT-016**, checkout and order requests (IM5 with the PROMPT-014B.1 order request model), not authorized.

**PROMPT-016A (2026-12-24).** Checkout, order requests with atomic stock reservation, the 24-hour seller deadline with durable expiry, cancellation before confirmation, customer order screens, the seller View-order notice and read-only Seller Mini App order screens, and backend rate limits are implemented ([IMP-025](PROMPT_016A_IMPLEMENTATION_RECORD.md)); finished in INTEGRATION_VERIFICATION mode (AGENTS.md §14c); not accepted; not production-ready. PROMPT-016B followed.

**PROMPT-016B (2026-12-24).** Seller Orders tab (OI-091), pickup confirmation, rejection with reasons, delivery quotes with up to two revisions, customer acceptance and decline, quote expiry and reminders (RD-Q01, RD-Q02, RD-R01; customer messages recorded, not sent) and the open-request limit (RD-S01) are implemented ([IMP-026](PROMPT_016B_IMPLEMENTATION_RECORD.md)); INTEGRATION_VERIFICATION; not accepted; not production-ready. Followed by PROMPT-016C.

**PROMPT-016C (2026-12-25).** Payment instructions and deadlines, customer payment reports (RD-T02), manual verification, reconciliation, cash, preparation, dispatch, delivery, pickup with code (RD-T03), stock settlement, completion and optional customer Telegram messages (RD-T01, delivery off) are implemented ([IMP-027](PROMPT_016C_IMPLEMENTATION_RECORD.md)); INTEGRATION_VERIFICATION; not accepted; not production-ready. Next: owner decisions OI-094 to OI-098, then the cancellation, returns and refunds milestone (refund settlement, cash differences, escalation tooling); not authorized.

**PROMPT-017 (2026-12-25).** Cancellation requests, missing-stock cancellation, returns and exchanges (RD-Q03 period, policy snapshot), inspection and restock, undelivered-goods inspection, the refund lifecycle (SM-10, deductions disabled), cash differences (RD-U02), escalation cases with the 48-hour maximum hold (RD-U04), administrator escalation tools and restricted-seller rules (RD-U05) are implemented ([IMP-028](PROMPT_017_IMPLEMENTATION_RECORD.md)); INTEGRATION_VERIFICATION; not accepted; not production-ready (exchange settlement OI-100, legal approval, devices). Next: owner decisions OI-099 to OI-102 and a FULL_VERIFICATION checkpoint; not authorized.

**PROMPT-017.1 (2026-12-25).** Proportional delivery-fee refunds, exchange proposals with linked replacement orders and atomic reservations, late faulty-product claims, the business-day holiday calendar and administrator approval of financial corrections (Checkpoint V; [IMP-029](PROMPT_0171_IMPLEMENTATION_RECORD.md)). The next milestone (PROMPT-018) is not started and waits for the product owner.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
| 1.1.0 | 2026-12-18 | TASK-006 | §5 IM0 implementation record. |
| 1.2.0 | 2026-12-18 | TASK-007 | §6 IM1 implementation record. |
| 1.3.0 | 2026-12-18 | TASK-008.1 | IM2 status note and UI definition of done reference. |
| 1.4.0 | 2026-12-18 | TASK-009 | IM3 status note. |
| 1.5.0 | 2026-12-19 | TASK-011 | Revised roadmap approved (RD-L08): 15 stages replace the milestone sequence from IM4 on. |
| 1.6.0 | 2026-12-20 | TASK-013 | Stage 6 status recorded. |
| 1.7.0 | 2026-12-22 | TASK-014B.1 | Stage 7 progress; effect of PROMPT-014B.1 on IM5 to IM8. |
| 1.8.0 | 2026-12-23 | TASK-014B.3 | Checkpoint P work assigned to milestones; open questions before building. |
| 1.9.0 | 2026-12-23 | PROMPT-014C | Stage 7 progress: catalog and stock screens; PROMPT-014D proposed. |
| 1.10.0 | 2026-12-23 | PROMPT-015 | Stage 8 started: customer storefront and cart; Checkpoint Q; PROMPT-016 next. |
| 1.11.0 | 2026-12-24 | PROMPT-016A | Checkout and order requests implemented; PROMPT-016B next. |
| 1.12.0 | 2026-12-24 | PROMPT-016B | Seller orders and delivery quotes implemented; PROMPT-016C next. |
| 1.13.0 | 2026-12-25 | PROMPT-016C | Payments and fulfillment implemented; next milestone proposed. |
| 1.14.0 | 2026-12-25 | PROMPT-017 | Cancellation, returns, refunds and exceptions implemented; next step proposed. |
| 1.15.0 | 2026-12-25 | PROMPT-017.1 | After-sales completion and financial integrity implemented. |
