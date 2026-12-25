# TeleCart — Project Resume and Handover

| Attribute | Value |
|---|---|
| Document ID | TC-GOV-004 |
| Version | 1.0.16 |
| Status | Current — project **resumed 2026-12-20** (TASK-012); this handover remains the reference for pausing and resuming |
| Last updated | 2026-12-25 |
| Task | TASK-011.1 (PROMPT-011.1, safe pause) |
| Related documents | [Project Status](PROJECT_STATUS.md), [Documentation Index](DOCUMENTATION_INDEX.md), [AGENTS.md](../AGENTS.md), [README](../README.md) |

This document lets a person or AI coding agent resume TeleCart without the earlier conversation history. Read [AGENTS.md](../AGENTS.md) first: its rules are mandatory.

## 1. Project

| Item | Value |
|---|---|
| Name | TeleCart — Telegram-first commerce SaaS, starting in Cambodia (proprietary; no license granted) |
| Repository | https://github.com/Limhai12-OB/TeleCart (public under amendment E5.2-A1; never change visibility) |
| Branch | `main` |
| Paused on | 2026-12-19, by owner direction (PROMPT-011.1) |
| Last task completed | TASK-011 (PROMPT-011) — product revision finalization, UI/UX audit, IA V2. **Delivered; not yet reviewed or approved by the owner.** |
| Last commit before this handover | `8fa262a` (the handover commit follows it; see `git log`) |

## 2. Status vocabulary used below

**Approved** = owner approved in writing · **Implemented** = code exists locally · **Verified** = automated tests pass with evidence · **Delivered** = documentation produced, awaiting owner review · **Partial** · **Blocked** (external dependency) · **Pending** (not started).

## 3. Product vision (approved, RD-L01 to RD-L08)

"Create your store. Add your products. Share your link. Start selling. All inside Telegram." One central bot; separate **Seller Mini App** and **Customer Mini App**; optional seller website; private administrator website; shared backend. Details: [Product Vision V2](06-product-revision/PRODUCT_VISION_V2.md).

## 4. Owner decisions PR-01 to PR-08 (approved with conditions, 2026-12-19)

| ID | Decision (register) | Essentials |
|---|---|---|
| PR-01 | Telegram-first seller authentication (RD-L01, B1-A2) | Sellers start inside Telegram; explicit one-to-one seller–Telegram link; recovery email before publication; password for website and sensitive operations; extra authentication for payment details; existing accounts keep working |
| PR-02 | Application structure (RD-L02) | One bot; separate Seller and Customer Mini Apps; optional seller website; private admin; separated authorization contexts; no admin through a Mini App gateway |
| PR-03 | Publication intent (RD-L03) | Explicit "Add to store" and "Save as draft"; never auto-publish on price entry |
| PR-04 | Release scope (RD-L04) | R1.0 essentials incl. basic sales summary and minimum admin; R1.1 low-stock alerts, bulk stock, per-SKU thresholds, image–variant linking, simple promotions; R2 analytics, customer directory, reorder, CSV, currency conversion (deferred); R3 ownership transfer, staff, billing, branded bots, automatic KHQR; Excel import and redundant analytics export removed (CSV kept); no code removed |
| PR-05 | Product lifecycle (RD-L05) | Show in store / Hide from store / Show again / Archive permanently (confirmed); OI-069 resolved |
| PR-06 | Payments and fulfillment (RD-L06) | COD, manual KHQR and bank verification, seller delivery, pickup, cancellation/refund essentials, no custody; existing rules unchanged — escalate conflicts |
| PR-07 | Minimum administration (RD-L07) | Verification, store and product moderation, privacy-protected business profile, suspension, payment issues, legal approval records (MFA + legal reference + dual approval), audit |
| PR-08 | Roadmap and metrics (RD-L08) | 15-stage roadmap approved; numeric targets are design targets until measured |

## 5. Implementation status

| Milestone | Status |
|---|---|
| IM0 foundation, IM1 identity and security | Implemented, verified by automated tests; owner manual verification recorded for IM1/IM2 in TASK-008.1/009 |
| IM2 seller onboarding, stores, store configuration | Implemented, verified; **not declared accepted** |
| IM3 catalog, SKUs, inventory | Implemented, verified; **not declared accepted**. One acceptance criterion FAIL (admin moderation and business-profile screens never built, OI-070); two BLOCKED |
| Customer storefront and per-store cart (PROMPT-015) | Implemented, verified by automated tests; **not accepted**; no device result ([IMP-024](05-implementation-planning/PROMPT_015_IMPLEMENTATION_RECORD.md)) |
| Checkout and order requests (PROMPT-016A) | Implemented; integration verification complete; **not accepted**; no device result ([IMP-025](05-implementation-planning/PROMPT_016A_IMPLEMENTATION_RECORD.md)) |
| Seller confirmation, delivery quotes, customer acceptance, open-request limit (PROMPT-016B) | Implemented; targeted integration verification; **not accepted**; no device result ([IMP-026](05-implementation-planning/PROMPT_016B_IMPLEMENTATION_RECORD.md)) |
| Payments, fulfilment, customer Telegram messages (PROMPT-016C) | Implemented; targeted integration verification; **not accepted**; real bot delivery off; no device result ([IMP-027](05-implementation-planning/PROMPT_016C_IMPLEMENTATION_RECORD.md)) |
| Cancellation, returns, refunds, cash differences, escalation and 48-hour hold, restricted sellers (PROMPT-017) | Implemented; integration verification; **not accepted**; exchange settlement completed in PROMPT-017.1; no device result ([IMP-028](05-implementation-planning/PROMPT_017_IMPLEMENTATION_RECORD.md)) |
| Exchanges and replacement orders, proportional delivery-fee refunds, late faulty-product claims, holiday calendar, administrator approval of financial corrections (PROMPT-017.1) | Implemented; integration verification; **not accepted**; real bot delivery off; no device result ([IMP-029](05-implementation-planning/PROMPT_0171_IMPLEMENTATION_RECORD.md)) |
| Seller Mini App | Identity foundation and shell implemented (PROMPT-014A); sign-in, registration, linking and sign-out **owner-observed in Telegram iOS and Desktop on 2026-12-21** ([IMP-017](05-implementation-planning/TELEGRAM_SELLER_VERIFICATION_RECORD.md)); Android, photos and the independent security review open. Store screens: PROMPT-014B proposed ([IMP-018](05-implementation-planning/PROMPT_014B_SCOPE.md)), not started. **PROMPT-014B (2026-12-21):** store creation, switching, guided setup, payments, delivery, policies, verification, readiness, sharing, pause and resume implemented on branch `feat/prompt-014b-seller-store-management` with automated verification ([IMP-019](05-implementation-planning/PROMPT_014B_IMPLEMENTATION_RECORD.md)); device checklist PDV2-021 §6.4c not executed **PROMPT-014B.1 (2026-12-22):** simplified policies (TeleCart-managed, per-store acceptance, return choice) and three fulfillment methods on both seller clients and the storefront; order request flow designed ([IMP-020](05-implementation-planning/PROMPT_014B1_IMPLEMENTATION_RECORD.md)); device checklist PDV2-021 §6.4d not executed **PROMPT-014B.3 (2026-12-23):** decisions RD-P01 to RD-P05 finalized, not implemented ([IMP-022](05-implementation-planning/PROMPT_014B3_DECISION_FINALIZATION_RECORD.md)); synthetic policies seeded in the isolated environment for the acceptance session **PROMPT-014C (2026-12-23):** products, options, categories and stock screens on the IM3 backend, without uploads ([IMP-023](05-implementation-planning/PROMPT_014C_IMPLEMENTATION_RECORD.md)); automated verification only, device checklist PDV2-021 §6.4e pending; not accepted |
| IM4 / PROMPT-012 | **Not started** |

Requirement documents: 354 FRs (18 added in TASK-011, release labels on all), 86 NFRs, 87 use cases, 172 acceptance criteria, 96 E2E scenarios, 34 ADRs — all *Draft — pending owner documentation review*.

## 6. Latest automated test results

| Run | Result |
|---|---|
| Local, 2026-12-24 (PROMPT-016A) | Backend 251 passed · frontend unit 419 passed · Chromium real-backend customer suite 58 passed (after 3 failing runs: product defects D2, D3, test defects) · accessibility 156 passed · Linux screenshots 65/65 (D4 found and fixed) · Firefox/WebKit stubbed 702 passed · real backend 5 failures, reruns deferred · audit and OSV clean; see IMP-025 §7 |
| Local, 2026-12-25 (PROMPT-016C) | Targeted: 16 backend classes 112 passed (scenarios 1–25) · seller app unit 67 · customer app unit 76 · typecheck, lint, format, contract · Linux screenshots 69 (a layout defect found and fixed; no baseline changed) · Chromium real-backend customer suite 66 passed (after 4 failing runs, test defects) · full suites, Firefox/WebKit, devices deferred |
| Local, 2026-12-25 (PROMPT-017.1) | Full backend suite 378 passed on the final code · §19 scenarios 1–38 · frontend unit 230 + 137 after visual fixes · typecheck, lint, format, contract · Chromium real-backend customer suite 76 passed on the rerun (1 intermittent PROMPT-014C gateway failure in the run before, OI-108) · focused visual check of 5 screens, EN/KM, light/dark (2 defects fixed) |
| Local, 2026-12-25 (PROMPT-017) | Full backend suite 335 passed (before review fixes; targeted reruns after, IMP-028 §8) · 30 mandatory scenarios · seller, customer and admin unit 200 · typecheck, lint, format, contract · Chromium real-backend customer suite (IMP-028 §8) · focused visual check of 5 new screens · Firefox/WebKit, new baselines, accessibility, devices deferred |
| Local, 2026-12-24 (PROMPT-016B) | Targeted: integration tests 17 + 13 + 9 + 4 + 1, module rules 5 · seller app unit 48 · customer app unit 55 · typecheck, lint, format, contract · Linux screenshots 69 (8 inspected) · Chromium real-backend customer suite 62 passed (after one run with 3 outdated test expectations) · full suites, Firefox/WebKit, devices deferred |
| Local, 2026-12-24 (PROMPT-015) | Backend 238 passed · frontend unit 408 passed · Chromium real-backend customer suite 53 passed (after 4 failing runs: 2 product defects, test defects) · accessibility 146 passed after 3 accessibility fixes · Linux screenshots 58/58 · Firefox/WebKit stubbed 659 passed (3 first-run failures) · real backend 161 passed, 1 WebKit phone stall (rerun 3/3) · audit and OSV clean; see IMP-024 §6 |
| Local, 2026-12-23 (PROMPT-014C) | Backend 229 passed · frontend unit 397 passed · Chromium real-backend catalog 17 and gateway 46 passed · visual first run 6 failed (2 product defects fixed, 4 host-sleep timeouts passed on rerun) · Linux screenshots 52/52 · Firefox/WebKit stubbed 638 passed · real backend: 1 Firefox first-run failure, rerun passed · audit and OSV clean; see IMP-023 §7 |
| Local, 2026-12-23 (PROMPT-014B.2) | Spring Boot 4.2.1 / Tomcat 11.0.30: backend 225 passed · OSV no issues (was 1 critical) · contract, format, lint, build pass; see IMP-021 |
| Local, 2026-12-22 (PROMPT-014B.1) | Backend 225 passed · frontend unit 385 passed · Chromium browser first run 336 passed, 2 failed (outdated store test, fixed; rerun 49 passed) · Firefox/WebKit stubbed 574 passed · real-backend cross-browser: 2 WebKit first-run failures and 2 Firefox rerun failures, all stalled `/api` proxy requests, see IMP-020 §12.1 · Linux screenshots 43/43 after 10 inspected updates |
| Local, 2026-12-21 (PROMPT-014B) | Backend 217 passed · frontend unit 381 passed · Chromium browser 338 passed · Firefox/WebKit stubbed 574 passed · real-backend cross-browser: 2 Firefox first-run failures, see IMP-019 §7.2 · Linux screenshots 43/43 |
| Local, 2026-12-19 (TASK-011) | Frontend lint, typecheck, format: pass · unit tests 82 passed · catalog acceptance suite 14 passed, 0 failed · UX audit capture 3 passed · photo feasibility 8 passed |
| Local, 2026-12-18 (TASK-009.1, last full run) | Backend 177 passed · browser 222 passed, 0 failed, 270 skipped by design · screenshots 25/25 match |
| CI run 50420873592 on `8fa262a` | Backend, frontend, API contract, security: **success**. End-to-end: **failed before tests** — Maven Central answered 429 Too Many Requests while resolving `spring-boot-maven-plugin`. **Action: rerun that job** |
| CI scheduled run 50410119450 on `7514452` | Backend: 1 failure in `InventoryAcceptanceIntegrationTest.theLedgerRecords…NewestFirst…`; passed in the push run and on `8fa262a`. Intermittent; **cause not determined** (assertion message not visible in public annotations) — investigate on resume |

## 7. PROMPT-011 deliverables (delivered, awaiting owner review)

All in [docs/06-product-revision/](06-product-revision/README.md): traceability report (PRV-011), IA V2 + four navigation specs (PRV-012, 012A–D), journey specification (PRV-013), terminology guide (PRV-014, Khmer provisional), Design System V2 requirements (PRV-015), Telegram feasibility report (PRV-016), **Figma design brief for PROMPT-012 (PRV-017)**, screen inventory (PRV-018), UI/UX audit (PRV-019), evidence index (PRV-020) with curated screenshots, UX issue register 1.0 (41 issues, 0 Critical). Defects QA-D07 and QA-D08 fixed.

## 8. Outstanding owner reviews and decisions

1. Decide the acceptance of TASK-011, IM2, IM3 and TASK-013 ([reconciliation](handover/ACCEPTANCE_RECONCILIATION.md#8-decisions-asked-from-the-owner)). Nothing is accepted yet.
2. Review the Phase 0/1 documentation. ~~Answer the PROMPT-014 questions~~ Answered (RD-M01 to RD-M10). Review PROMPT-014A ([IMP-016](05-implementation-planning/PROMPT_014A_IMPLEMENTATION_RECORD.md)) and the PROMPT-014B proposal ([IMP-018](05-implementation-planning/PROMPT_014B_SCOPE.md), decisions Q-B1 to Q-B7, OI-082, OI-083) before starting PROMPT-014B; arrange the independent security review (OI-080).
3. Confirm numeric success targets after prototype sessions (RD-L08).
4. Deferred manual checks are consolidated in PDV2-021 §6.4f (PROMPT-014A to 015; storefront S1–S15 in §6.4g). Test bot `@TeleCartSellerTestBot` configured; first owner session held 2026-12-21 (iOS, Desktop). Still to do with `scripts/seller-test.sh up` and `tunnel-start --confirmed`: Android, the remaining rows of checklist §6.4b and the photo test §6.3 (OI-076, [procedure](07-product-design-v2/SELLER_MINI_APP_READINESS.md#6-telegram-device-procedure)). The isolated environment is stopped with its data kept.
5. ~~AUD-01, AUD-06, AUD-13, AUD-22~~ Fixed in TASK-013.
6. Arrange native Khmer review (RD-K07).
7. Technical decisions TOD-01 to TOD-20 and OD-025 ([ADR register §2](04-technical-design/ARCHITECTURE_DECISION_RECORDS.md)).

## 9. Unresolved issues and blockers

| Item | Type | Effect |
|---|---|---|
| OI-019 legal review of disclosures | **Legal blocker** | Blocks publication with real paid orders; never mark resolved without genuine legal evidence |
| OI-070 admin moderation and business-profile screens | Scope gap | IM3 acceptance criterion FAIL; required for R1.0 (FR-ADMIN-020/021) |
| OI-072 legal approval records | Decided, not built | FR-ADMIN-022 (dual approval) |
| OI-076 photo upload inside Telegram clients | Unverified external capability | Needs owner device session (PDV2-021 §6.3b); blocks every Telegram upload and PROMPT-014D |
| OI-087 to OI-091 | Decided (Checkpoint Q) | Quote windows, reminder, return deadline and seller tab order are built in later milestones; the return wording (OI-090) is done |
| OI-092 reminder for a short revision window | Owner decision | Needed before the ordering milestone; recommendation: no separate reminder |
| OI-080 independent security review | Security gate | Required before release or any wider seller tunnel |
| OI-082, OI-083 | Owner decisions | Test-bot webhook for phone verification; FR-ONB-011 for linked accounts (before PROMPT-014B) |
| Payment, legal inputs OI-017, OI-021, OI-046 | Legal/payment | Needed before the payment milestone |
| No real payment processing, no cloud deployment | By owner direction | Local only |
| Full list | — | [Risks and Assumptions §5](00-discovery/RISKS_AND_ASSUMPTIONS.md) |

## 10. Architecture (current)

Modular monolith: Spring Boot 4.2 / Java 21, JdbcClient, Flyway, PostgreSQL 18 with row-level security, Testcontainers. Frontend pnpm monorepo (React 19, Vite, TypeScript): `apps/seller-dashboard`, `apps/admin-dashboard`, `apps/customer-miniapp`, packages `ui`, `i18n`, `api-client`, `telegram`. Playwright and Vitest tests; isolated QA runner `scripts/qa.sh`. Telegram: development bot with webhook, customer-only Caddy gateway and a temporary Cloudflare Quick Tunnel. See [Technical design](04-technical-design/) and [ADRs](04-technical-design/ARCHITECTURE_DECISION_RECORDS.md).

## 11. Where things are

| Need | Location |
|---|---|
| Rules for agents | [AGENTS.md](../AGENTS.md) |
| Status and history | [PROJECT_STATUS.md](PROJECT_STATUS.md), [CHANGELOG.md](CHANGELOG.md) |
| All documents | [DOCUMENTATION_INDEX.md](DOCUMENTATION_INDEX.md) |
| Decisions | [Business Decisions](00-discovery/BUSINESS_DECISIONS.md), [Requirements Decision Register](01-requirements/REQUIREMENTS_DECISION_REGISTER.md) |
| Requirements | [docs/01-requirements/](01-requirements/) |
| Roadmap | [Implementation Roadmap](05-implementation-planning/IMPLEMENTATION_ROADMAP.md), [Revised roadmap](06-product-revision/REVISED_IMPLEMENTATION_ROADMAP.md) |
| Testing | [Automated Test Execution Guide](05-implementation-planning/AUTOMATED_TEST_EXECUTION_GUIDE.md), [QA Defect Register](05-implementation-planning/QA_DEFECT_REGISTER.md) |
| Telegram dev setup | [Telegram Integration Architecture §10](04-technical-design/TELEGRAM_INTEGRATION_ARCHITECTURE.md) |

## 12. Local environment (preserved at pause)

| Item | State on 2026-12-19 |
|---|---|
| `.env` (repository root, git-ignored) | Present and unchanged; holds database credentials, encryption keys, bot token, webhook secret, bot username, ports. **Never commit or print it** |
| PostgreSQL data | Docker volume `telecart_telecart-pgdata` — preserved; container `telecart-postgres-1` stopped cleanly (exit 0), not removed |
| Mailpit | Container `telecart-mailpit-1` stopped, not removed (it has no volume; `down` would discard stored test emails) |
| Uploaded files | `~/.telecart/storage` (default `TELECART_STORAGE_DIR`) — preserved (6 files at pause) |
| Telegram bot | `@TeleCartDevBot`; token unchanged; no webhook registered; menu button still points to an expired Quick Tunnel URL (left unchanged) |
| Backup | **No local development backup procedure is defined** (the backup document covers production only). No backup was taken; data is preserved in place in the Docker volume |
| Ports (from `.env`/defaults) | Customer 3000, seller 3001, admin 3002, Seller Mini App 3003, Telegram gateway 3100, seller gateway 3200, backend 8080, management 8081, PostgreSQL 5432, Mailpit 8025 (SMTP 1025). QA stack uses separate ports (55440, 18180/18181, 14100–14103, 13110, 13120, 11030/18030) |

## 13. How to resume

1. Start Docker Desktop.
2. `cd /path/to/TeleCart` (owner's machine: `~/Documents/TeleCart`).
3. `git status` (expect clean) and `git pull --ff-only origin main`.
4. Check `.env` exists (`test -f .env && echo present`) — do **not** run `scripts/dev.sh setup` again unless `.env` is missing; never run `scripts/dev.sh reset-db`.
5. `scripts/dev.sh up` — starts PostgreSQL and Mailpit with the preserved volume.
6. `scripts/dev.sh backend` (own terminal) — Flyway applies only new migrations.
7. `scripts/dev.sh frontend` (own terminal) — customer :3000, seller :3001, admin :3002, Seller Mini App :3003 (a browser outside Telegram shows only "Open this app from Telegram").
8. `scripts/dev.sh status` — expects health `UP` and platform status JSON.
9. Telegram (only when needed):
   1. `scripts/dev.sh telegram-up` (customer gateway on 127.0.0.1:3100).
   2. `scripts/dev.sh telegram-tunnel` — prints a **new** `https://…trycloudflare.com` URL (it changes every time).
   3. `scripts/dev.sh telegram-menu` — points the bot's menu button to the new URL.
   4. In BotFather, update the Main Mini App URL to the new tunnel URL (configured manually, TD-020 §10).
   5. `scripts/dev.sh telegram-webhook` — registers the webhook with the secret from `.env`; restart the backend if `.env` changed.
   6. `scripts/dev.sh telegram-status` to check; `scripts/dev.sh telegram-down` (and optionally `telegram-webhook-off`) when finished.
10. Smoke tests: `scripts/dev.sh qa catalog` (isolated stack, ≈ 5 minutes), optionally `scripts/dev.sh qa all`; `scripts/dev.sh test` for backend + unit tests.
11. Rerun the failed CI end-to-end job of run 50420873592 (Maven 429) and look into the intermittent inventory ledger test (§6).
12. Review the TASK-011 report and deliverables (§7, §8).
13. Continue only with the next owner-approved task.

To pause again: stop `frontend` and `backend` with Ctrl-C, `scripts/dev.sh telegram-down` if used, then `docker compose stop postgres mailpit` (or `scripts/dev.sh down`, which removes the containers but keeps the volume). Never use `docker compose down -v`, `docker volume rm` or prune commands.

## 14. Recommended next task: PROMPT-012 (after owner review)

PROMPT-012 = **Figma design and prototype** (roadmap stage 5). Inputs: [Figma brief](06-product-revision/FIGMA_DESIGN_BRIEF.md), [IA V2](06-product-revision/INFORMATION_ARCHITECTURE_V2.md), the four navigation specs, [journey specification](06-product-revision/SIMPLIFIED_USER_JOURNEY_SPECIFICATION.md), [terminology guide](06-product-revision/CONTENT_AND_TERMINOLOGY_GUIDE.md), [Design System V2 requirements](06-product-revision/DESIGN_SYSTEM_V2_REQUIREMENTS.md), [UX issue register](06-product-revision/UX_ISSUE_REGISTER.md). Constraints: keep the brand, Telegram-native chrome, no P2 features, Khmer-first layouts, design the photo flow with a fallback until OI-076 is closed. Do not implement code in PROMPT-012 unless the prompt says so; do not start IM4 or the Seller Mini App build without explicit owner approval.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-19 | TASK-011.1 | Initial resume document at the project pause. |
| 1.0.1 | 2026-12-20 | TASK-012 | Status: resumed (environment restored with §13, data verified). |
| 1.0.2 | 2026-12-20 | TASK-013.2 | §8 updated after TASK-013 and TASK-013.2. |
| 1.0.3 | 2026-12-21 | TASK-014A | Ports for the Seller Mini App and the seller gateway; §8 PROMPT-014A status. |
| 1.0.4 | 2026-12-21 | TASK-014A.1 | Isolated seller test environment ready; owner steps. |
| 1.0.5 | 2026-12-21 | TASK-014A.2 | First real Telegram seller session recorded; PROMPT-014B proposal; open items OI-080, OI-082, OI-083. |
| 1.0.6 | 2026-12-21 | PROMPT-014B | Seller Mini App store screens implemented; latest results; device session pending. |
| 1.0.7 | 2026-12-22 | TASK-014B.1 | Simplified policies and fulfillment; latest results. |
| 1.0.8 | 2026-12-23 | PROMPT-014B.2 | Security remediation results. |
| 1.0.9 | 2026-12-23 | TASK-014B.3 | Decision finalization and acceptance preparation. |
| 1.0.10 | 2026-12-23 | PROMPT-014C | Seller Mini App catalog and stock status; OI-076 and OI-091; consolidated deferred checks; latest test results. |
| 1.0.11 | 2026-12-24 | PROMPT-015 | Customer storefront and cart status; Checkpoint Q; OI-092; latest test results. |
| 1.0.12 | 2026-12-24 | PROMPT-016A | Checkout and order requests status; execution modes (AGENTS.md §14c); latest test results. |
| 1.0.13 | 2026-12-24 | PROMPT-016B | Seller orders and delivery quotes status; latest targeted results. |
| 1.0.14 | 2026-12-25 | PROMPT-016C | Payments and fulfillment status; latest targeted results. |
| 1.0.15 | 2026-12-25 | PROMPT-017 | After-sales and payment exception status; latest results. |
| 1.0.16 | 2026-12-25 | PROMPT-017.1 | After-sales completion status; latest results. |
