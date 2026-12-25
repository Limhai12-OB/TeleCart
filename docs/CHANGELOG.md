# TeleCart — Documentation Changelog

| Attribute | Value |
|---|---|
| Document ID | TC-GOV-003 |
| Version | 1.35.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-25 |
| Related documents | [Project Status](PROJECT_STATUS.md), [Documentation Index](DOCUMENTATION_INDEX.md) |

---

All notable changes to TeleCart documentation are recorded here. Versions follow semantic versioning for the documentation baseline: MAJOR for approved baseline changes, MINOR for added content, PATCH for corrections.

## [1.35.0] — 2026-12-25 — PROMPT-017.1 after-sales completion and financial integrity

### Added

- [IMP-029](05-implementation-planning/PROMPT_0171_IMPLEMENTATION_RECORD.md): PROMPT-017.1 implementation record.
- Decision register Checkpoint V: RD-V01 (proportional delivery-fee refunds), RD-V02 (linked replacement orders), RD-V03 (late faulty-product claims), RD-V04 (2-hour proposal acceptance), RD-V05 (replacement delivery fee), RD-V06 (business days with administrator-configured holidays), RD-V07 (administrator approval of financial corrections).
- Functional requirements §3.28 (FR-RET-007a, FR-RET-010a, FR-ADMIN-023 added; others refined); traceability §9.13; PROMPT-017.1 notes in the state machines, cancellation/return/refund, payment and inventory workflows and the database schema.
- Risks OI-103 to OI-108.
- API: 8 operations (exchange proposals, refund corrections, public holidays); 165 of 246 implemented; catalog 1.12.0.

### Changed

- OI-099 to OI-102 resolved by Checkpoint V.

## [1.34.0] — 2026-12-25 — PROMPT-017 cancellation, returns, refunds and payment exceptions

### Added

- [IMP-028](05-implementation-planning/PROMPT_017_IMPLEMENTATION_RECORD.md): PROMPT-017 implementation record.
- Decision register Checkpoint U: RD-U01 (pickup preparation before verification), RD-U02 (cash differences, no waiver), RD-U03 (fault-based delivery-fee refunds, full protection until legal approval), RD-U04 (escalation tools, 48-hour maximum hold), RD-U05 (restricted seller obligations, strict lockdown); RD-T02/RD-T03 provenance confirmed.
- Functional requirements §3.27; traceability §9.12; PROMPT-017 notes in the state machines, cancellation/return/refund, payment and inventory workflows and the database schema.
- Risks OI-099 (delivery fee in partial returns), OI-100 (exchange settlement, late standard-rule claims), OI-101 (holidays in business-day targets), OI-102 (cash corrections approval).
- API: `recordCashAdjustment`, `getOrderEscalation`, `actOnOrderEscalation`; 23 after-sales operations implemented (157 of 238).

### Changed

- OI-094 to OI-098 resolved. State-machine compatibility matrix reconciled with RD-U01, RD-U02 and RD-U04.
- API catalog 1.11.0; designed after-sales operations refined; `refundObligation` in the payment view now means what is still owed.

## [1.33.0] — 2026-12-25 — PROMPT-016C payments, fulfillment and customer messages

### Added

- [IMP-027](05-implementation-planning/PROMPT_016C_IMPLEMENTATION_RECORD.md): PROMPT-016C implementation record.
- Decision register Checkpoint T: RD-T01 (optional transactional customer messages), RD-T02 (payment report without image; seller may verify first), RD-T03 (pickup code with audited override), RD-T04 (reminder at exactly 30 minutes).
- Functional requirements §3.26 (FR-PAY-009, FR-PAY-011, FR-FUL-009, FR-NOTIF-015, FR-ORDER-024 refined).
- Risks OI-094 to OI-098 (ready before verification, cash difference, refund settlement, escalation tooling, standing on fulfillment).

### Changed

- State machines (PROMPT-016C note), payment, fulfillment and notification workflows, database schema, API catalog and contract, traceability, status, resume, roadmap and index.
- OI-007 partly resolved by RD-T01.

### Fixed

- Independent review findings H1, M1–M4 and L1–L3, L5–L8, L10, L11 (IMP-027 §6).

## [1.32.0] — 2026-12-24 — PROMPT-016B seller orders and delivery quotes

### Added

- [IMP-026](05-implementation-planning/PROMPT_016B_IMPLEMENTATION_RECORD.md): PROMPT-016B implementation record.
- Decision register Checkpoint S: RD-S01 (OI-093 resolved: at most 5 open requests per customer per store).
- Seller confirmation, rejection with reasons, delivery quotes with up to two revisions, customer acceptance and decline, quote expiry, reminders (recorded, not sent to customers) and the open-request limit; migration `V202612250001`; five API operations; gateway routes; Seller Mini App Orders tab (Home, Products, Orders, Stock); customer fee screen.

### Changed

- Risks: OI-085 to OI-088, OI-091 and OI-092 implemented; OI-093 resolved and implemented.
- State machines, order workflow, database schema, API catalog and contract (quote total wording; superseded bot-action note), status, resume, roadmap and index.

### Fixed

- Independent review findings 1–7, 9 and 10 (IMP-026 §6).

### Deferred

- Full backend and frontend suites, Firefox and WebKit, accessibility and nine-viewport sweeps beyond CI, real Telegram devices, independent security review (OI-080).

## [1.31.0] — 2026-12-24 — PROMPT-016A checkout, order requests and stock reservation

### Added
- IMP-025 [PROMPT-016A implementation record](05-implementation-planning/PROMPT_016A_IMPLEMENTATION_RECORD.md): audit, transaction, reservation, idempotency and expiry semantics, seller notice, rate limits, verification with first-run failures, limitations.
- Checkpoint R in the decision register: RD-R01 (OI-092, option A) with the 30-minute boundary, scheduler behaviour and examples; approved, not implemented. OI-093 (order requests holding stock; caps need an owner decision).
- Database: `store_customer`, `customer_order`, `order_line`, `order_status_history`, `inventory_reservation` (migration `V202612240001`).
- PDV2-021 §6.4h checkout device checklist C1–C13 (not executed); RTM §9.9; FR §3.25.

### Changed
- Checkout and order operations implemented in the API catalog and contract; `cancelPendingOrder` is state-conditional; customer and seller gateway routes added; backend rate limits.
- Shopping, order management, inventory and notification workflows; state machines; business invariants; customer UX specification; PRV-012A and PRV-012B; environment configuration.
- IMP-024: CI result of the final PROMPT-015 commit recorded.
- AGENTS.md 1.0.4 §14c: execution modes FAST_DEVELOPMENT (default), INTEGRATION_VERIFICATION and FULL_VERIFICATION, and multi-agent coordination rules (owner direction, PROMPT-016A.1).

### Fixed
- D1 empty order request answered 500; D2 cart said "taking orders" without a usable payment method; D3 adding to the cart blocked by D2; D4 Khmer order times showed English months (IMP-025 §7.2).

### Deferred
- Firefox/WebKit reruns of five real-backend failures (four attributed to the intermittent stall or without established cause; IMP-025 §7.3).

## [1.30.0] — 2026-12-23 — PROMPT-015 customer storefront and cart

### Added
- IMP-024 [PROMPT-015 implementation record](05-implementation-planning/PROMPT_015_IMPLEMENTATION_RECORD.md): audit, Checkpoint Q decisions, OI-090 wording, storefront and cart, verification with first-run failures, limitations.
- Checkpoint Q in the decision register: RD-Q01 quote windows (OI-087), RD-Q02 reminder (OI-088), RD-Q03 return deadline in Cambodia calendar days with examples (OI-089), RD-Q04 return wording (OI-090), RD-Q05 seller tab order (OI-091). OI-092 (reminder when a revision leaves less than 30 minutes) added.
- Database: `cart`, `cart_item` (migration `V202612230001`), with `seen_unit_price` for price-change notices (TD-011).
- PDV2-021 §6.4g customer storefront device checklist S1–S15 (not executed); RTM §9.8.

### Changed
- Public catalog and customer cart operations implemented in the API catalog (TD-015) and the contract; customer gateway routes added.
- Return wording in the seller website, Seller Mini App and customer Mini App: "within 7 days after the order is completed" (English and Khmer; Khmer provisional).
- FR §3.24 refinements (FR-ORDER-023/024, FR-RET-020, FR-POL-003, storefront status); customer UX specification, shopping workflow, IA V2, PRV-012A and PRV-012B.
- IMP-023: CI result of the final PROMPT-014C commit recorded.

## [1.29.0] — 2026-12-23 — PROMPT-014C Seller Mini App products, categories and stock

### Added
- IMP-023 [PROMPT-014C implementation record](05-implementation-planning/PROMPT_014C_IMPLEMENTATION_RECORD.md): owner-reported PROMPT-014B.1 results (46 checks on one client), implementation audit, screens, gateway routes, inventory integrity, OI-076 blocked list, proposed PROMPT-014D, test results.
- PDV2-021 §6.4e products, categories and stock device checklist (P1–P19) and §6.4f consolidated deferred manual checks; RTM §9.7; OI-091 (tab count once Orders is built).

### Changed
- `createQuickProduct` also accepts a JSON body without a photo (API catalog TD-015); ADR-036 consequences (catalogue and inventory routes in the seller gateway); OI-074 and OI-076 status; roadmap stage 7; PROJECT_STATUS; PROJECT_RESUME; documentation index.

## [1.28.0] — 2026-12-23 — PROMPT-014B.3 business decision finalization and acceptance preparation

### Added
- Checkpoint P: RD-P01 (platform policy administration, independent approval), RD-P02 (up to two quote revisions), RD-P03 (View order only in seller bot notifications), RD-P04 (7 days from recorded completion), RD-P05 (2-hour deadline on server time, one reminder, no extension). Approved, not implemented.
- Amendment D5.3-A1 in BUSINESS_DECISIONS (bot order actions superseded for the MVP); FR-POL-005, FR-ORDER-023, FR-ORDER-024, FR-RET-020, FR-NOTIF-021 (FR §3.23); INV-053 to INV-056; PAC-ADMIN-012, PAC-ORD-007 to 009, PAC-RET-014, PAC-NOTIF-008; RTM §9.6.
- IMP-022 [decision finalization record](05-implementation-planning/PROMPT_014B3_DECISION_FINALIZATION_RECORD.md); OI-087 to OI-090; PDV2-021 §6.4d groups A–E and §6.3b upload result sheet.

### Changed
- FR-NOTIF-010 to 012 superseded for the MVP, FR-NOTIF-013 revised; SM-04 §5a revision and deadline rules; workflow, UX, bot, API, database and integration notes; OI-084 to OI-086 decided, OI-082 and OI-083 reconciled; IMP-021 §4.1 CI success on `571bf13` and §4.2 email rewrite; roadmap; PROJECT_STATUS; PROJECT_RESUME; DOCUMENTATION_INDEX 1.28.0.

### Fixed
- `scripts/seller-test-policies.sql` sets the `telecart` schema (its first run failed safely and inserted nothing).

## [1.27.0] — 2026-12-23 — PROMPT-014B.2 security remediation and acceptance preparation

### Added
- IMP-021 [PROMPT-014B.2 Security Remediation and Decision Brief](05-implementation-planning/PROMPT_014B2_SECURITY_REMEDIATION_RECORD.md): verified advisory GHSA-hjgg-fgrg-v37h (CVE-2026-118028), Spring Boot 4.2.0 → 4.2.1 (Tomcat 11.0.27 → 11.0.30, no override), dependency changes, verification, synthetic seller accumulation from `verify`, decision brief for OI-084, OI-085, OI-086, RD-O05 and RD-O07.

### Changed
- IMP-020 1.0.2 CI row; PROJECT_STATUS 1.27.0; PROJECT_RESUME 1.0.8; DOCUMENTATION_INDEX 1.27.0.

## [1.26.1] — 2026-12-23 — PROMPT-014B.1 resume checks

### Changed
- IMP-020 1.0.1: CI on the final commit `2d2dc8a` failed in the OSV scan (critical Tomcat advisory, fix awaiting approval); acceptance row FAIL.
- PDV2-021 1.5.1: §6.4d readiness after the rebuilt isolated environment and a separate item for conditional fields (17 items); §6.3 photo session re-checked.
- OI-076 note (risks 1.20.1); DOCUMENTATION_INDEX 1.26.1.

## [1.26.0] — 2026-12-22 — PROMPT-014B.1 seller experience simplification and fulfillment redesign

### Added
- IMP-020 [PROMPT-014B.1 Implementation Record](05-implementation-planning/PROMPT_014B1_IMPLEMENTATION_RECORD.md): policy and fulfillment implementation, order request design, migration, verification results with first-run failures and the real-backend stall analysis, acceptance table.
- Checkpoint O decisions RD-O01 to RD-O11, including the owner's answers of 2026-12-22 (2-hour customer acceptance deadline; no second acceptance for unchanged pickup orders; three return choices with a 7-day window; standard delivery fee refund rule).
- Functional requirements §3.22 (FR-FUL-020, FR-FUL-021, FR-POL-001 to 004, FR-CHK-020, FR-CHK-021, FR-ORDER-020 to 022, FR-NOTIF-020); invariants INV-049 to INV-052; SM-04 §5a awaiting customer acceptance.
- PDV2-021 §6.4c-1 owner-reported PROMPT-014B results (checklist not accepted; change requests CR-014B-01 and CR-014B-02) and §6.4d PROMPT-014B.1 device checklist (not executed).
- AGENTS.md 1.0.3 §14b background process and environment lifecycle (owner direction): inventory before work, tracking, clean-up before reporting, owner-managed services left alone, and a mandatory background process and environment status section in every completion report; IMP-004 1.7.0 §11 commands.
- Open issues OI-084 (platform policy administration), OI-085 (quote revision), OI-086 (Decline button in the bot).

### Changed
- Superseded or revised with history kept: FR-FUL-001, 002, 005; FR-CHK-003, 006, 008; FR-RET-009; FR-NOTIF-005; FR-STORE-009. SRS 1.4.0; RTM 1.6.0 §9.5.
- Workflow revisions (customer shopping, order management, fulfillment, payment, notification, cancellation and refunds); seller and customer UX specifications; database schema and API catalog notes; roadmap stage 7.
- OI-019, OI-021, OI-055, OI-080, OI-082 notes (risks 1.20.0); IMP-019 1.0.1 superseded-in-part note; PROJECT_STATUS 1.26.0; PROJECT_RESUME 1.0.7; DOCUMENTATION_INDEX 1.26.0.

## [1.25.0] — 2026-12-21 — PROMPT-014B Telegram-first seller onboarding, store setup and management

### Added
- IMP-019 [PROMPT-014B Implementation Record](05-implementation-planning/PROMPT_014B_IMPLEMENTATION_RECORD.md): batches A to N, gateway groups, acceptance matrix (AC-014B-01 to 13 and supplementary criteria), security self-review, verification results with the two Firefox first-run failures.
- TC-GOV-010 [PROMPT-014B Checkpoint](handover/PROMPT_014B_CHECKPOINT.md) task register.
- Decisions RD-N01 to RD-N07 (owner Q-B1 to Q-B7) in the decision register.
- PDV2-021 §6.4a step 3 (isolated messaging session) and §6.4c 28-item device checklist by client (not executed).
- RTM §9.4 store setup traceability; IMP-004 §10 variables; API `checkStoreSlugAvailability`.

### Changed
- OI-083 implemented, closure proposed pending owner review; OI-082 messaging mode implemented, device test pending; OI-080 review scope extended; OI-076, OI-079 notes; OI-019 unchanged (risks 1.19.0).
- RTM 1.5.0 §9.3 rows; TD-004 1.5.1 (ADR-036 consequences); TD-015 1.5.0; IMP-018 marked approved and implemented; PROJECT_STATUS 1.25.0; PROJECT_RESUME 1.0.6.

## [1.24.0] — 2026-12-21 — PROMPT-014A.2 real Telegram verification closure (TASK-014A.2)

### Added
- IMP-017 [Real Telegram Seller Verification Record](05-implementation-planning/TELEGRAM_SELLER_VERIFICATION_RECORD.md): owner-observed results (iOS, Desktop), read-only database verification, development isolation, cleanup; evidence types kept apart.
- IMP-018 [PROMPT-014B Proposed Scope](05-implementation-planning/PROMPT_014B_SCOPE.md): store creation, guided onboarding and store management in the Seller Mini App; dependencies, backend changes, security, reuse, acceptance criteria AC-014B-01 to 13, owner questions Q-B1 to Q-B7. Not started.
- OI-082 (test-bot webhook for phone verification) and OI-083 (FR-ONB-011 not implemented; rule for linked accounts).
- RTM 1.4.0 §9.3 Telegram seller identity traceability.

### Changed
- PDV2-021 1.3.0: §6.4b session 1 results (owner, iOS and Desktop, not itemised), row 14; Android pending.
- IMP-016 1.2.0 §11; TC-GOV-007 1.2.0 §10; WF-E2E 1.4.0 (E2E-094 executed in development; scope line 96); risks 1.18.0 (OI-060, OI-076, OI-080); PROJECT_STATUS 1.24.0; TC-GOV-009 1.2.0; PROJECT_RESUME 1.0.5.

## [1.23.0] — 2026-12-21 — PROMPT-014A.1 isolated Telegram seller testing environment (TASK-014A.1)

### Added
- `scripts/seller-test.sh` (`scripts/dev.sh seller-test`): isolated database, Mailpit, backend, seller gateway and on-demand tunnel for a dedicated test bot; `seed` and `verify`; compose service `seller-tunnel`.
- PDV2-021 1.2.0: §6.4a environment and owner steps, §6.4b real-device checklist (all pending).
- IMP-016 1.1.0 §10: owner-reported state and isolation verification.

### Changed
- PROJECT_STATUS, checkpoint TC-GOV-009 1.1.0, environment configuration, README, PROJECT_RESUME, risks (OI-076 next action).

## [1.22.0] — 2026-12-21 — PROMPT-014A seller identity foundation and Seller Mini App shell (TASK-014A)

### Added
- IMP-016 [PROMPT-014A Implementation Record](05-implementation-planning/PROMPT_014A_IMPLEMENTATION_RECORD.md): D-01 to D-24 dispositions, migration, API, security model and self-review (not independent), flows, tests, limits, PROMPT-014B dependencies.
- TC-GOV-009 [PROMPT-014A Checkpoint](handover/PROMPT_014A_CHECKPOINT.md).
- RD-M01 to RD-M10 (owner decisions Q1–Q10) in the Requirements Decision Register 1.7.0; milestone acceptance table in TC-GOV-007 1.1.0 §9.
- ADR-035 (Seller Mini App credential) and ADR-036 (seller-only gateway); ADR-033 and ADR-034 status updated.
- PDV2-021 §6.4a: Seller Mini App device procedure (prepared, not executed).
- Risks 1.16.0: RISK-057, OI-080 (independent security review), OI-081 (bot notice for sellers without email).
- Contract: 11 seller identity operations, `configureVariants`, `createQuickProduct`, security scheme `sellerAppBearer`; endpoint catalog rows.

### Changed (code)
- Backend: Telegram seller sign-in, registration and linking; Mini App sessions; first password; email codes; recovery email publication gate; variant idempotency; stock history names and photos; options in one step; quick product (migration `V202612210001`, non-destructive).
- Frontend: new `apps/seller-miniapp`; seller start-value allowlist and TeleCart blue bottom button in `@telecart/telegram`; cookie-free API client option; `check:bundles`.
- Infrastructure: seller-only gateway (`infrastructure/telegram/seller.Caddyfile`, compose profile `telegram-seller`, 127.0.0.1:3200); dev port 3003 and CORS origin; QA and CI run the seller gateway tests.

### Fixed (code)
- Bearer responses no longer set a CSRF cookie (found during Batch B).
- Seller app: switching between the two first-entry choices submitted a form (found by screenshot inspection).
- Website client: policy versions created once per key (B8).

## [1.21.0] — 2026-12-20 — PROMPT-013.2 verification, targeted remediation and closure (TASK-013.2)

### Added
- TC-GOV-007 [Acceptance Reconciliation](handover/ACCEPTANCE_RECONCILIATION.md) for TASK-011, IM2 and IM3 (nothing accepted on the owner's behalf).
- PDV2-021 [Seller Mini App Readiness](07-product-design-v2/SELLER_MINI_APP_READINESS.md): PROMPT-014 dependency matrix and the owner-assisted Telegram device procedure.
- TC-GOV-008 [PROMPT-013.2 Checkpoint](handover/PROMPT_013_2_CHECKPOINT.md): recovery after the account change and the move to single-agent execution.
- IMP-015 [Manual Browser and VoiceOver Checklist](05-implementation-planning/MANUAL_BROWSER_CHECKLIST.md) (not executed).

### Changed
- PDV2-020 1.1.0: verification results, review record (independent review by Agent A; lead self-review after the switch), classification of every §11 limit, riel sign proposal.
- Task register T-05 and T-07 corrected; owner-reported visual checklist recorded (PDV2-020 §10, TC-GOV-007 §5).
- Risks 1.15.0: OI-078 and OI-079.

### Fixed (code)
- S-1 a payment review decision applies only to the details the administrator saw.
- Front end: unconfirmed sign-out, offline hint and retry, store status and "Add product", unsaved-change guards, Khmer option values, focus after locking (R-2), locked fields, late answers, recovery codes, changed payment reviews, idempotency keys for recent unanswered creations, riel sign size and weight, copy field in Firefox and WebKit.

## [1.20.0] — 2026-12-20 — Design System V2 implemented; awaiting owner acceptance (TASK-013)

### Added
- PDV2-020 [Design System V2 Implementation Record](07-product-design-v2/DESIGN_SYSTEM_V2_IMPLEMENTATION_RECORD.md): component, screen and UX issue matrices, traceability, screenshot review, backend dependencies, Telegram status, verification results and the owner's manual checklist.
- TC-GOV-006 [PROMPT-013.1 Task Register](handover/PROMPT_013_TASK_REGISTER.md): agents, tasks, lead decisions and execution record.

### Changed
- PDV2-002 1.4.0: refinements RF-01 to RF-08 under B-01, for owner review. PDV2-010 and PDV2-011 1.0.1: light control border `#86868F`.
- PDV2-019 1.1.0, implementation roadmap 1.6.0, PRV-007 1.1.0, PRV-016 1.1.0, IMP-013 1.1.2 (QA-D09); checkpoint TC-GOV-005 marked historical.
- 25 visual reference images replaced after inspecting each pair; 3 added.

### Not changed
- No backend product code (one backend test was corrected, QA-D09), database migration, API contract or dependency. No later milestone was started.

## [1.19.0] — 2026-12-20 — Checkpoint B approved; PROMPT-013 started and paused (TASK-013)

### Added
- TC-GOV-005 [PROMPT-013 Checkpoint](handover/PROMPT_013_CHECKPOINT.md): task status, modified files, test results, defects, dependencies, continuation point and sub-agent work streams.

### Changed
- PDV2-002 Design Decision Register 1.3.0: owner approval B-01 (Concept C and Product Design V2 as the implementation baseline) and approval of DD-02, DD-04, DD-06, DD-07 and DD-10. B-01 does not accept IM2, IM3, TASK-011 or open legal and security requirements.
- TC-DISC-011 Risks and Assumptions 1.14.0: OI-077 (Figma) resolved by DD-04.
- PROJECT_STATUS 1.19.0 and DOCUMENTATION_INDEX 1.19.0.

### Not complete
- PROMPT-013 is paused, not complete. Implementation work so far is on the local branch `feat/prompt-013-design-system-v2` (see the checkpoint).

## [1.18.0] — 2026-12-20 — Concept C approved; complete Product Design V2 (TASK-012.2)

- Owner approval of Concept C recorded (DD-01 Approved; Checkpoint A closed). Concepts A and B kept as historical references; PDV2-004 1.1.0.
- Added PDV2-010 Design System V2 specification, PDV2-011 token specification (V1 → V2 mapping, Telegram theme mapping, measured contrast), PDV2-012 component library specification (mapped to `@telecart/ui`), PDV2-013 screen design inventory (53 screens, 96 artboards, API readiness), PDV2-014 application design specifications, PDV2-015 interaction and prototype specification (Telegram behaviour: documented vs verified), PDV2-016 responsive and localisation specification, PDV2-017 design acceptance matrix, PDV2-018 developer handoff, PDV2-019 design implementation roadmap (PROMPT-013 proposal).
- New `docs/07-product-design-v2/design-v2/`: 95 artboard sources, 86 2× previews, generator and board index; `concepts/canvas.json` now indexes the whole workspace (118 boards on 9 pages).
- Design decision register 1.2.0: DD-04 partly resolved; DD-10 accessibility token corrections (control border ≥ 3:1; light focus ring `#1E5AA8`); DD-11 release-boundary corrections (per-row stock save; no CSV export in R1.0, per RD-L04); DD-02, DD-06, DD-07 pending confirmation at Checkpoint B.
- Figma workspace index 1.1.0 (Figma re-checked, still unavailable; canvas mapping); folder README 1.2.0; Risks 1.13.0 (OI-077 updated).
- Stopped at Checkpoint B. No requirement, business rule, test, baseline or production code changed.

## [1.17.0] — 2026-12-20 — Concept C, modern premium commerce (TASK-012.1)

- Owner feedback at Checkpoint A recorded: Concepts A and B not approved (dated, overly simple); both preserved.
- Added PDV2-004 (Concept C): rationale, sample store, palette and contrast, micro-interactions, A/B/C comparison and recommendation (C), proposals DD-07 to DD-09, limitations.
- Concept C artboards (`concepts/C-*.dc.html`) on a new canvas page; original synthetic product imagery (`concepts/assets/`); 2× JPEG previews (`concepts/previews/`); artboard generator (`concepts/generator/`).
- Design decision register 1.1.0 (DD-01 now recommends C; DD-07 to DD-09); PDV2-001 1.0.1, PDV2-003 1.0.1, folder README 1.1.0.
- Stopped at Checkpoint A. No requirement, business rule or code changed.

## [1.16.0] — 2026-12-20 — Design direction concepts (TASK-012, Batch A)

- Project resumed with the documented procedure; database volume, uploaded files and `.env` preserved; services healthy; CI green on `84f114d`.
- New folder `docs/07-product-design-v2/`: README (PDV2-000), design direction concepts with comparison, contrast measurements and recommendation (PDV2-001), design decision register DD-01 to DD-06 (PDV2-002), Figma workspace index (PDV2-003, no Figma file; integration unavailable) and the concept artboard sources in `concepts/`.
- Risks 1.12.0: OI-077 (Figma integration unavailable).
- Corrections: README development status (application code exists since IM0); Project Status no longer says no Telegram bot exists.
- Stopped at Checkpoint A (owner chooses the visual direction). No requirement, business rule or code changed.

## [1.15.0] — 2026-12-19 — Safe project pause (TASK-011.1)

- Added `PROJECT_RESUME.md` (TC-GOV-004): state, decisions, test results, blockers, preserved environment and exact resume commands. Project status and index reference it.
- Local services stopped; database volume, uploads, `.env` and bot configuration preserved. No requirement or code changed.

## [1.14.0] — 2026-12-19 — Product revision finalization, UX audit and IA V2 (TASK-011)

- Owner decisions PR-01 to PR-08 approved with conditions and recorded as RD-L01 to RD-L08 (Checkpoint L) and amendment B1-A2; RD-B01 superseded in part.
- Requirements: 18 new FRs (FR-AUTH-020 to 026, FR-ONB-011, FR-STORE-023 to 026, FR-CAT-020, FR-CAT-021, FR-ADMIN-020 to 022, FR-GOV-010); release labels on all 336 FRs; FR-DATA-002 and FR-ANLY-008 superseded; FR-PRICE-005 deferred to R2; BR-L01 to BR-L07; NFR-USE-007 to 011 (design targets) and NFR-SEC-021; UC-AUTH-008 to 010, UC-STORE-010/011, UC-CAT-007, UC-ADMIN-011; PAC-AUTH-014 to 017, PAC-STORE-012/013, PAC-CAT-008/009, PAC-ADMIN-010/011; E2E-093 to 096; ADR-033, ADR-034; Product Scope release plan; RR-L01 to RR-L06.
- Risks 1.11.0: OI-069 and OI-075 resolved; OI-072 decided (not implemented); OI-070 and OI-019 open; OI-076 partly investigated.
- New in `docs/06-product-revision/`: traceability report (PRV-011), IA V2 and four navigation specifications (PRV-012, 012A–D), journey specification (PRV-013), content and terminology guide (PRV-014), Design System V2 requirements (PRV-015), Telegram feasibility report (PRV-016), Figma brief (PRV-017), screen inventory (PRV-018), UI/UX audit (PRV-019), evidence index (PRV-020) with curated screenshots; UX issue register 1.0.0; PRV-001, 003, 004, 006, 008, 009, 010 marked approved; PRV-005 superseded.
- QA defect register 1.1.0: QA-D07 and QA-D08 (obsolete texts) fixed with regression assertions.
- Test-only additions: UX audit capture (`scripts/dev.sh qa audit`) and the photo-input feasibility harness.

## [1.13.0] — 2026-12-18 — Product vision, scope and roadmap revision (TASK-010, proposed)

- Added the proposed product revision package in `docs/06-product-revision/`: Product Vision V2 with Telegram-first strategy and success metrics, scope revision, feature disposition matrix (336 FRs + 9 additions), simplified journeys, seller Mini App architecture proposal (checked against the official Telegram Mini App documentation), preliminary UX issue register, impact assessment, 15-stage roadmap and owner checkpoint PR-01 to PR-08.
- Risks 1.10.0: OI-075 (seller Telegram sign-in conflicts with RD-B01), OI-076 (photo upload in Mini Apps unverified). IMP-010 1.0.1 clarifies the OI-070 FAIL criterion versus "no open defect".
- No approved requirement, code, migration or test changed.

## [1.12.0] — 2026-12-18 — Automated acceptance testing and QA (TASK-009.1)

- Added IMP-010 (IM3 automated verification report), IMP-011 (acceptance test coverage matrix), IMP-012 (automated test execution guide, including environment isolation), IMP-013 (QA defect register), IMP-014 (manual verification requirements); testing strategy 1.3.0, development standards 1.3.0 (permanent milestone quality standard), CI/CD design 1.1.0 (quality gates), roadmap note.
- Defects QA-D01 to QA-D06 fixed with regression tests; contract allows explicit null to clear optional PATCH fields.
- Results: backend 177 passed; frontend 82 passed; browser 222 passed, 0 failed, 270 skipped by design; screenshots 25/25 match. IM3 not declared accepted; IM4 not started.

## [1.11.0] — 2026-12-18 — IM2 closure and IM3 catalog, SKU and inventory (TASK-009)

- Recorded owner-reported IM2 verification (live Telegram and phone verification, approval with fresh TOTP); OI-061 resolved for the pilot method. Checkpoint K items K1–K8 recorded as RD-K03 to RD-K10 (decision register 1.5.0).
- IM2 closure A1–A8: phone wording, review details and layout, optional approval note, approved state, selector persistence and sign-out, dialog focus and focus-style checks, webhook readiness and bounded retries (TD-020 1.3.0 §10.5–10.6).
- IM3: business profile (RD-K03), disclosures with a separate legal gate (RD-K04, OI-019 still legally open), categories, simple and variable products (SM-03), SKUs, exact prices, images, moderation API, inventory balances, ledger, adjustments, low-stock and display settings, seller screens; real ACTIVE_PRODUCT — see [IMP-009](05-implementation-planning/IM3_IMPLEMENTATION_RECORD.md).
- Migration `V202612200001`; API catalog 1.3.0 (208 operations, 5 added); risks 1.9.0 (OI-069 to OI-074).
- Tests and acceptance criteria: IMP-009 §6 and §8. IM4 not started.

## [1.10.0] — 2026-12-18 — IM2 remediation and UI standardization (TASK-008.1)

- Recorded owner-reported IM1 and IM2 manual verification; OI-062 resolved; OI-061 method resolved (RD-K01); OI-064 mitigated.
- Checkpoint K: RD-K01 Telegram contact phone verification; RD-K02 business profile proposal only (decision register 1.4.0).
- Store selector, administrator store owner context, `EVIDENCE_QUARANTINED` policy; contract additions `PhoneChallenge.telegramLink`, `AdminStore` owner fields.
- Shared UI system (control sizes, Select, TextArea, FileUpload, ImagePreview, CopyField, form layout components, status tones) and all screens migrated; 14 UI defect classes fixed (IMP-008 §6).
- Layout checks, nine-viewport sweep and visual regression baselines; Design System 1.3.0, Component Catalog 1.1.0, Responsive Design 1.1.0, Testing Strategy 1.1.0, Development Standards 1.1.0, roadmap 1.3.0, AGENTS.md 1.0.2.

## [1.9.0] — 2026-12-18 — IM2 seller onboarding, Telegram linking and stores (TASK-008)

**Task:** TASK-008 · **Prompt:** PROMPT-008 · **Baseline:** `2e3a831`

- Checkpoint J recorded (RD-J01 to RD-J10, decision register 1.3.0).
- Implemented seller verification (Telegram via bot deep links and webhook; phone verification boundary reporting PROVIDER_UNAVAILABLE), administrator review, private storage with five-minute evidence links, stores (quota, slugs, branding, links), payment settings with manual ownership review, fulfillment, versioned policies, publication checklist and lifecycle, seller/administrator/customer screens in English and provisional Khmer — see [IMP-007](05-implementation-planning/IM2_IMPLEMENTATION_RECORD.md).
- Forward-only migration `V202612190001`; ADR-031 and ADR-032; security architecture §3.1; API catalog 1.2.0 (203 operations, 5 added); gateway allowlist adds public store reads and the bot webhook only.
- Tests: backend 135, frontend 52, browser 54 passed (10 skipped by design); OSV no issues. Acceptance criteria: see IMP-007 §5.
- New open items OI-061 to OI-068. IM3 not started.

## [1.8.0] — 2026-12-18 — Live Telegram verification closure (TASK-007.1)

- Recorded owner-confirmed live verification with `@TeleCartDevBot` inside the Telegram app (TD-020 §10.4): automatic sign-in, light and dark themes, close and reopen, reload, English and Khmer — all PASS. Independently confirmed that the real token is accepted by the Bot API and the menu button targets the tunnel; neither the token nor the tunnel URL is stored in Git.
- OI-052 resolved; OI-060 mitigated for the tested client (other clients remain open).
- Acceptance criteria reconciled: the previous report stated "44 PASS / 6 BLOCKED" but listed 8 blocked criteria (019, 020, 023–028); the correct earlier totals were 42 PASS / 8 BLOCKED. With the owner evidence all 50 criteria PASS.
- Owner decision: the TASK-007.1 UX/UI is the implementation baseline; further visual refinement deferred (Design System 1.2.0).
- No application code changed; authentication and replay protection unchanged.

## [1.7.0] — 2026-12-18 — Telegram Mini App development gateway, UX/UI redesign and IM1 verification gaps

**Task:** TASK-007.1 · **Prompt:** PROMPT-007.1 · **Baseline:** `157b8b6`
**Status:** Implemented and verified locally; live verification with a real Telegram bot awaits the owner (OI-052).

### Added / changed (software)

- Design system: semantic light/dark tokens, bundled Inter and Noto Sans Khmer (SIL OFL 1.1), Lucide icons, provisional brand mark; new shared components (password field with show/hide, requirements checklist, checkbox, alert, skeleton, avatar, page header, authentication layout, dashboard shell).
- Customer Mini App: redesigned welcome, account, guest, loading, failure and retry states; Telegram theme, viewport and safe-area variables, `ready()`/`expand()`, BackButton and haptics with version detection; developer diagnostics only in development builds; one sign-in request per payload (no self-inflicted replay under React StrictMode).
- Seller and administrator apps: branded split-panel authentication, password visibility, live password requirements, two-step progress for administrators, numbered authenticator setup, explicit copy actions for setup key and recovery codes, redesigned shells with icon navigation and honest "coming next" states. No business features added.
- Telegram development: `infrastructure/telegram/Caddyfile` customer-only gateway (route and method allowlist, ambiguous-path rejection, credential stripping, CSP), compose profiles `telegram` and `telegram-tunnel` (cloudflared 2026.12.2 quick tunnel), `scripts/dev.sh telegram-up|telegram-tunnel|telegram-menu|telegram-status|telegram-down`.
- Tests: gateway security spec (7), viewport sweep 360–1440 px in English and Khmer, Telegram dark-theme and network-failure browser test, Telegram helper tests, new UI unit tests, IM0→IM1 upgrade integration test (own container).

### Verified (executed locally)

- Quick tunnel reached the gateway over public HTTPS: customer app 200, seller/admin APIs 404, encoded traversal 400, customer API forwarded; after `telegram-down` the URL returned Cloudflare 530.
- Fresh-clone setup (AC-T007-108) in an isolated clone (own Compose project, volume and ports): `setup` generated `.env` (mode 600, key ring, synthetic token) and installed dependencies; `up` started PostgreSQL and Mailpit; `backend` migrated an empty database and became ready; `provision-admin` read the password from the terminal without echo (and refused a weak password); the seller app ran from the clone, registration worked and the verification email reached the clone's Mailpit; all clone resources removed afterwards.
- Finding: a second checkout must set `COMPOSE_PROJECT_NAME` (compose.yaml fixes the project name); documented in `.env.example` and README.

### Changed (documentation)

- TD-020 §10 (gateway, tunnel, BotFather procedure), Design System §7, Environment Configuration §7, Risks and Assumptions (OI-052 ready for live verification; OI-060), README, Project Status.

### Not changed

- No IM2, store, catalog, cart, order or payment functionality; no permanent deployment, DNS or cloud resources. Backend security behaviour unchanged.

## [1.6.0] — 2026-12-18 — IM1 identity, authentication, authorization and security

**Task:** TASK-007 · **Prompt:** PROMPT-007 · **Baseline:** `b329fe9`
**Status:** Implemented locally and verified; pending owner review. No cloud resource or deployment.

### Added (software)

- Database migration `V202612180001__identity_foundation` (10 tables: seller and administrator accounts, sessions, remembered devices, recovery codes, customer identities and sessions, Telegram replay receipts, one-time tokens, throttling) with constraints, indexes and least-privilege grants; FKs from platform settings to administrators.
- Identity module: Argon2id passwords (15–128 characters, local blocklist, no composition rules); PostgreSQL server-side sessions with 30-min idle lock, 24-h absolute expiry, rotation and immediate revocation; remembered devices (30 days, password always required); recent re-authentication (10 min); email verification and password reset through the transactional outbox; operator-only administrator provisioning; mandatory administrator TOTP with encrypted secrets, replay protection, 10 recovery codes and step-up; Telegram init-data validation with freshness and replay protection; customer bearer sessions (24 h, memory only); PostgreSQL-backed progressive throttling; housekeeping; fail-closed store-ownership guard for IM2.
- Platform: AES-256-GCM key ring, CSRF extension point, Origin check, trusted-proxy client address, 429 with Retry-After, field validation problems.
- Notification module: identity email delivery (Mailpit locally) with sealed recipients/links removed after delivery.
- Frontend: seller sign-in, registration, lock screen, recovery, email verification and security page; administrator sign-in, TOTP enrolment (QR code), MFA challenge, recovery codes and step-up; Mini App Telegram sign-in with guest and failure states; API client for 27 identity operations; English and provisional Khmer strings.
- Tooling: Mailpit in Compose; `scripts/dev.sh provision-admin`, `deps-scan`; CycloneDX SBOM + OSV-Scanner in CI; e2e job with PostgreSQL, Mailpit, provisioned administrators and a synthetic bot token.

### Changed (documentation)

- Security Architecture §3 reconciled against NIST SP 800-63B rev. 4, OWASP cheat sheets and RFC 6238; ADR-011 to ADR-014 adopted (IM1 notes); ADR-028 reviewed; OI-036 partially resolved; OI-052 to OI-059 added; contract +3 operations (`getAdministratorSession`, `regenerateRecoveryCodes`, `resendRecoveryEmailVerification`), optional authentication on session-state/unlock/logout, `ANONYMOUS` states and new response fields; catalog 198 rows; Authentication Architecture §7, Database Schema Specification identity note, Environment Configuration §6, Technology Stack §9, Implementation Roadmap §6, README quick start, Project Status.

### Not changed

- No seller verification, store, catalog, cart, order, payment, fulfillment, reporting or administration features; no cloud resource, public deployment, real Telegram bot or real data. Live Telegram client testing not executed (OI-052).

## [1.5.0] — 2026-12-18 — IM0 local application foundation

**Task:** TASK-006 · **Prompt:** PROMPT-006 · **Baseline:** `be46605`
**Status:** Implemented locally and verified; pending owner review. Cloud deployment postponed by product owner direction.

### Added (software)

- `backend/`: Spring Boot 4.2.0 / Java 21 modular monolith — 16 module boundaries verified by Spring Modulith; platform kernel (UTC clock, UUIDv7, exact Money, correlation IDs, RFC 9457 problems, validated configuration, deny-by-default security with CSRF/CORS/headers, tenant transactions for RLS, transactional outbox, idempotency); hash-chained audit with redaction; public operation `getPlatformStatus`; Flyway migration with 5 foundation tables.
- `infrastructure/postgres/init/`: role bootstrap (`telecart_owner` for migrations, `telecart_app` runtime without superuser or BYPASSRLS); `compose.yaml` (PostgreSQL 18.7; optional `full` profile with backend and Caddy-served frontends); `.env.example`.
- `frontend/`: pnpm workspace — `customer-miniapp`, `seller-dashboard`, `admin-dashboard`; packages `ui` (provisional tokens, accessible components), `api-client` (typed client generated from the contract), `i18n` (Khmer/English, provisional Khmer), `telegram` (environment abstraction, no authentication).
- `scripts/dev.sh`, `.github/workflows/ci.yml` (backend, frontend, contract, e2e, security — CI only), `.gitleaks.toml`.

### Verified (executed locally, 2026-12-18)

- Backend tests 47/47 (incl. PostgreSQL integration via Testcontainers), frontend unit tests 29/29, Playwright smoke + axe 28/28 against the real backend (mobile and desktop), OpenAPI contract valid (Redocly 0 errors/0 warnings; 195/195 catalog parity), migrations on a clean database, restart without re-migration, data persistence across restarts, full Docker profile.

### Changed (documentation)

- OpenAPI contract: descriptions added to 8 tags (no semantic change). ADR-001 to ADR-010 marked adopted for implementation. Technology Stack §8 (pinned versions, deviations), Environment Configuration §5, Implementation Roadmap §5, Technical Design Validation §6, README quick start, Project Status.

### Not changed

- No business feature, IM1 work, cloud resource, deployment, Telegram bot or real data. Product acceptance criteria remain Not Executed; no release gate passed.

## [1.4.0] — 2026-12-17 — Checkpoint G, technical architecture, database design, API contracts and implementation roadmap

**Task:** TASK-005 · **Prompt:** PROMPT-005 · **Baseline:** `7a15573`
**Status:** Draft — Pending Technical and Product Owner Review. The 10 Checkpoint G decisions are approved (RD-G04 conditionally); every technical design document is a proposal.

### Phase A — Checkpoint G remediation

- RD-G01 to RD-G10 recorded (78 review decisions). OD-022, OD-023, OD-024 resolved; VF-09, VF-11 to VF-18 resolved; OD-025 remains open, conditionally addressed by RD-G04 (mechanism designed, disabled).
- New requirement FR-FUL-019 (pickup collection period and uncollected pickup cancellation); 14 requirements reconciled; requirements 507 → 508.
- New business rules BR-B016 to BR-B018, BR-D026 to BR-D029, BR-E013 (79 rules); invariants INV-041 to INV-048 (48); acceptance criteria 153 → 162; scenarios 84 → 92; open issues OI-049 to OI-051 (51; 36 open).
- State machines SM-02, SM-04, SM-05, SM-06, SM-08 and the compatibility matrix updated; workflows WF-02, WF-07, WF-08, WF-09, WF-13, WF-15; 17 screen specifications, screen inventory, journeys, bot experience and design traceability reconciled.
- OD-025 candidate wording discrepancy (two candidates in Requirements Validation and SM-08, three in FR-RET-021) recorded as OI-049.

### Phases B–E — technical design

- `docs/04-technical-design/` (TD-001 to TD-030): system architecture, technology stack (versions verified 2026-12-17 where stated), 30 ADRs and the unresolved decision register (TOD-01 to TOD-20), domain model, 16-module architecture, backend and frontend architecture, database architecture with RLS evaluation, ERDs, schema specification (72 tables), data dictionary, data integrity and concurrency, API standard and catalog (195 operations), authentication, authorization matrix, security architecture, STRIDE threat model, Telegram integration with OI-029 verification record, payment, events, files, test-order architecture (OI-048), infrastructure, observability, backup and recovery, testing strategy, technical traceability (508 requirements), validation.
- `docs/04-technical-design/contracts/telecart-api-v1.openapi.yaml`: OpenAPI 3.1 contract generated from the operation catalog; structurally validated by script; YAML parsed by Prettier.
- `docs/05-implementation-planning/` (IMP-001 to IMP-006): roadmap IM0–IM10 (renamed from M0–M10 to avoid the MVP Roadmap milestone namespace), development standards, repository structure, environment configuration, CI/CD design, release and migration strategy.

### Not changed

- 111 original decisions, 68 earlier review decisions, 12 KPI targets and KPI-P01.
- No application code, executable migration, workflow, infrastructure, provider account, Telegram bot or deployment was created. No test, load test, restore or audit was executed.

## [1.3.0] — 2026-12-17 — Audit remediation, Checkpoint F and product design

**Task:** TASK-004 · **Prompt:** PROMPT-004 · **Baseline:** `52c0ee4`
**Status:** Draft — Pending Product Owner Review. The 8 Checkpoint F decisions are approved; the documents written from them and the product design are not yet reviewed.

### Phase A — audit remediation (PROMPT-003.1) and Checkpoint F

- RD-F01 to RD-F08 recorded in the [Requirements Decision Register](01-requirements/REQUIREMENTS_DECISION_REGISTER.md) (68 review decisions).
- M1: canonical payment state names in FR-PAY-009 to FR-PAY-012, FR-PAY-016, the FRD conventions and BR-D009.
- M2: eight unapproved rules reconciled with RD-F01 to RD-F08; new payment state *Mismatch reconciliation*; new requirements FR-STORE-021, FR-STORE-022, FR-RET-021, FR-RET-022, FR-ORDER-019; FR-GOV-005 now allows seller test orders (RD-F04).
- M3: workflows WF-13 Authentication and session, WF-14 Analytics and reporting, WF-15 Data export; 22 remaining requirements without a workflow are justified; Review Resolution Matrix §7.2 claim corrected.
- L1 to L6: historical term mapping (Business Overview §6.2), index versions, Success Metrics §3, corrected TASK-003 statistics (46/13/1 decision statuses; 29 Derived and 3 Conditional), deliverable count 23, audit-independence limitation.
- New open items: OD-025; OI-046 to OI-048; findings VF-17 and VF-18.
- Counts: requirements 502 → 507 (FR 330 → 335); use cases 80; acceptance criteria 153; scenarios 84; invariants 40.

### Phase B — product design

20 documents in `docs/03-product-design/` (PDS-001 to PDS-020): experience vision, 7 provisional personas, 53 journeys, information architecture, navigation, 95 screens, three UX specifications, bot experience with 16 message templates, 28 interaction patterns and the state presentation map, responsive rules, localization (Khmer proposed, not linguistically validated), accessibility criteria (Not Executed), proposed design tokens with computed contrast, 60 components, 19 textual wireframes and a Figma-ready brief, design traceability and validation.

### Not changed

- 111 original decisions and 60 earlier review decisions; 12 KPI targets and KPI-P01.
- No code, schema, API, infrastructure, pipeline, font or design file; no Figma file created.

## [1.2.0] — 2026-12-17 — Requirements finalization, SRS and business workflows

**Task:** TASK-003 · **Prompt:** PROMPT-003 · **Baseline:** `cc53c24`
**Status:** Draft — Pending Product Owner Review. The 60 review decisions are approved by the product owner; the documents written from them are not yet reviewed.

Version note (VF-09): the requirement documents move to 1.1.0 as targeted by PROMPT-003. Because 1.1.0 was already used by the previous changelog entry, this entry and the governance documents use 1.2.0.

### Added

| Document | ID |
|---|---|
| [Requirements Decision Register](01-requirements/REQUIREMENTS_DECISION_REGISTER.md) | RDR-001 — 60 review decisions (A 10, B 12, C 10, D 13, E 15) |
| [Review Resolution Matrix](01-requirements/REVIEW_RESOLUTION_MATRIX.md) | RRM-001 — disposition of OD-001 to OD-021, OI-001 to OI-027, the 32 proposed requirements, VF-01 to VF-08, proposed rules, deferred requirements; requirement change log |
| [Software Requirements Specification](01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md) | SRS-001 — 36 sections referencing canonical IDs |
| [Release Readiness Criteria](01-requirements/RELEASE_READINESS_CRITERIA.md) | RRC-001 — Gates 1 to 4; no gate passed |
| `docs/02-workflows/` (19 documents) | 12 workflows and 16 payment sub-workflows; 12 state machines with transition tables and a compatibility matrix; 37 invariants; 78 use cases; 145 product acceptance criteria; 78 end-to-end scenarios (none executed) |

### Changed

- **Seller authentication:** username and password only (RD-B01; B1 amended by B1-A1). FR-AUTH-004 and FR-AUTH-011 and IR-TG-005 superseded; IDs retired.
- Requirements: FR 293 → 330, NFR 74 → 80, DR 33 → 36, IR 21 → 24 (total 453 → 502). All 32 proposed requirements classified; none remains proposed. Full change log with previous and new wording in the Review Resolution Matrix §7.
- Discovery documents updated to 1.1.0: Business Decisions (B1-A1, §12 review decisions), Business Policies (sign-in wording; five proposed rules approved), Business Overview (lifecycle diagrams), Product Vision (SP-05), Product Scope (§9.2 release assignments), MVP Roadmap, Business Model, Market Validation Plan, Success Metrics (§6 measurement definitions, RD-E13), Risks and Assumptions (open-issue register with blocking milestones; OI-028 to OI-045 added).
- Requirements Validation 1.1.0: OD-001 to OD-021 resolved; OD-022 to OD-024 added; §8 TASK-003 validation with VF-09 to VF-16.
- Stakeholders and Actors 1.1.0; README, Project Status and Documentation Index 1.2.0.

### Not changed

- All 111 original decisions, 12 KPI targets and KPI-P01 preserved.
- No application code, schema, migration, API, infrastructure, pipeline or deployment was created.
- No legal, provider, performance or recovery result is claimed.

## [1.1.0] — 2026-12-17 — Business and system requirements baseline

**Task:** TASK-002 Part B · **Prompt:** PROMPT-002
**Status:** Draft — Pending Product Owner Review. Nothing in this entry is approved.

### Added

Eight Phase 1 documents in `docs/01-requirements/`, each at version 1.0.0:

| Document | ID | Content |
|---|---|---|
| [Business Requirements](01-requirements/BUSINESS_REQUIREMENTS.md) | BRD-001 | Executive summary, objectives BO-001 to BO-007, context, 17 capabilities, 32 business requirements, scope, constraints, 12 business acceptance conditions |
| [Stakeholders and Actors](01-requirements/STAKEHOLDERS_AND_ACTORS.md) | STA-001 | Stakeholders, 3 MVP human actors, 10 system actors, 9 future actors, authorization matrix |
| [Functional Requirements](01-requirements/FUNCTIONAL_REQUIREMENTS.md) | FRD-001 | 23 cross-domain invariants; 293 functional requirements in 21 domains (P0 240, P1 45, P2 deferred 8) |
| [Non-Functional Requirements](01-requirements/NON_FUNCTIONAL_REQUIREMENTS.md) | NFRD-001 | 74 requirements in 10 categories |
| [Data Requirements](01-requirements/DATA_REQUIREMENTS.md) | DRD-001 | 30 information domains, 3 cross-cutting data requirements, sensitivity classes |
| [Integration Requirements](01-requirements/INTEGRATION_REQUIREMENTS.md) | IRD-001 | 21 integration requirements; no provider selected |
| [Requirements Traceability Matrix](01-requirements/REQUIREMENTS_TRACEABILITY_MATRIX.md) | RTM-001 | Disposition for all 111 decisions; forward and backward traceability; generated coverage counts |
| [Requirements Validation](01-requirements/REQUIREMENTS_VALIDATION.md) | RV-001 | Validation dimensions and results, 14 consistency checks, 8 findings, open decisions OD-001 to OD-021 |

### Classification of new content

- Requirements derived from confirmed decisions and approved rules are labeled *Derived*. Where a detail depends on an open issue or decision, the label is *Derived — pending OI-xxx / OD-xxx*.
- New behavior and new numeric targets are labeled *Proposed* (15 FR, 16 NFR, 1 IR, plus proposed values inside other requirements). **They are not approved.**
- Approved KPI targets (KPI-001 to KPI-012) are used unchanged.
- No load test, security test, accessibility audit, legal review or provider assessment has been performed, and none is claimed.

### Changed

- README, Project Status and Documentation Index updated to 1.1.0 to record the requirements baseline and the new identifier namespaces (BREQ, BCAP, BAC, FR, NFR, DR, IR, XI, ACT, OD, CC, VF).
- The FR and NFR identifier formats in the index were changed from the reserved `FR-001` / `NFR-001` to the domain-based formats used in the documents.

### Not changed

- No confirmed decision was changed, renumbered or removed. Discovery documents are unchanged in this entry.
- No application code, schema, migration, API, infrastructure or pipeline was created.

## [1.0.1] — 2026-12-17 — Discovery audit remediation

**Task:** TASK-002 Part A · **Prompt:** PROMPT-002 · **Audit:** PROMPT-001.1 (findings against commit `9567a3b`)
**Status:** Draft — Pending Product Owner Review

### Product owner amendments recorded

- **D-01:** decision E5.2 "Private repository initially" amended by **E5.2-A1**. The repository may remain temporarily public during development, stays proprietary, receives no open-source license, and must be reassessed before commercial deployment. The original decision text is preserved in the register.
- **D-02:** confirmed decision count is **111** (A 10, B 15, C 23, D 35, E 28). OI-001 is resolved. No identifier was removed, merged or renumbered.
- **D-03:** all **12** KPI targets retained.

### Audit findings resolved

| Finding | Resolution |
|---|---|
| C-1 Repository public | Resolved by amendment E5.2-A1: README notice, AGENTS.md §8.1 public repository rules, RISK-056 (public exposure, third-party copies), Project Status repository section. Visibility itself was not changed. |
| H-1 Decision count | Corrected to 111 everywhere; OI-001 resolved. |
| H-2 KPI count | 12 confirmed; names and targets verified word for word against the TASK-001 brief; confirmed vs proposed elements marked (Success Metrics §2.1). |
| M-1 Repository status | Project Status now records the URL, verified visibility, branch, baseline commit, remote and push state. |
| M-2 Risk likelihood | Ratings set for RISK-021, RISK-022 and RISK-044 to RISK-055: "Unknown" with a reason for RISK-021 and RISK-022, proposed ratings with justification for the others. |
| M-3 Pickup payment gate | Fulfillment diagram now requires verified online payment before both dispatch and pickup collection; cash at handover kept. |
| L-1 Rule classification | Proposed parts of BR-C009 and BR-C013 moved to new rules BR-C018 and BR-C019 (Proposed — derived). |
| L-2 Identifier prefixes | P, RH, RO, M, D, amendment, audit finding, TASK/PROMPT and document ID namespaces added to the Documentation Index. |
| L-3 Release assignments | Proposed releases recorded for B4 automation (P2, OI-026), converted display (P1 conditional, OI-006) and E1.5 free plan (OI-027). Not approved; nothing moved into the MVP. |
| L-4 Mermaid diagrams | All 11 diagrams rendered successfully with @mermaid-js/mermaid-cli 12.2.0 (Mermaid 12.4.1, installed in a scratch directory outside the repository); fulfillment diagram inspected visually. |

### Remaining unresolved

- Open issues OI-002 to OI-027 (except OI-001), including the proposed release assignments, await product owner decisions.
- Legal review (RISK-031 to RISK-040) not engaged.

### Note on history

Version 1.0.0 below is kept unchanged as a historical record. Its statement "private local repository, no remote" was accurate at the time it was written; the repository was later pushed to GitHub, where it is public.

## [1.0.0] — 2026-12-16

**Task:** TASK-001 · **Prompt:** PROMPT-001 · **Phase:** Phase 0 — Product Discovery and Business Planning
**Status:** Draft — Pending Product Owner Review

### Added

- Established the private local TeleCart Git repository (branch `main`, no remote).
- Initial project documentation baseline 1.0.0:
  - `README.md` — project overview, status and proprietary notice.
  - `AGENTS.md` — mandatory rules for AI coding agents.
  - `.gitignore` — rules excluding secrets, real data and local tooling files.
  - `docs/00-discovery/` — Product Vision, Business Overview, Business Model, Target Market, Market Validation Plan, Product Scope, Business Policies, Business Decisions, MVP Roadmap, Success Metrics, Risks and Assumptions.
  - `docs/PROJECT_STATUS.md`, `docs/DOCUMENTATION_INDEX.md`, `docs/CHANGELOG.md`.
- Recorded confirmed business decisions from Checkpoints A, B, C, D and E with their original identifiers (111 identifiers as supplied; see OI-001).
- Recorded the **owner-only MVP** clarification: roles are platform administrator, store owner and customer; employee management is deferred to P2.
- Business rule catalog (BR-B, BR-C, BR-D, BR-E) with source traceability and approval status.
- KPI definitions for the 12 approved targets and the primary success metric.
- Risk register (RISK-001 to RISK-055), assumption register (ASM-001 to ASM-016) and open issues (OI-001 to OI-025).
- Traceability convention (BD, BR, BO, KPI, RISK, ASM, OI; FR, NFR, UC, AC reserved).

### Notes

- Business decision planning: confirmed.
- Phase 0 documentation: pending product owner review.
- Application implementation: not started.
- Next planned task: Phase 1 — Business Requirements (not started; awaiting approval).
