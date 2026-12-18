# TeleCart — IM3 Automated Verification Report

| Attribute | Value |
|---|---|
| Document ID | IMP-010 |
| Version | 1.0.1 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-18 |
| Task | TASK-009.1 (PROMPT-009.1) — automated acceptance testing and QA |
| Related documents | [IM3 Implementation Record](IM3_IMPLEMENTATION_RECORD.md), [Coverage Matrix](ACCEPTANCE_TEST_COVERAGE_MATRIX.md), [Execution Guide](AUTOMATED_TEST_EXECUTION_GUIDE.md), [Defect Register](QA_DEFECT_REGISTER.md), [Manual Verification Requirements](MANUAL_VERIFICATION_REQUIREMENTS.md) |

IM3 is **not declared accepted**; acceptance is the product owner's decision. IM4 was not started.

## 1. Baseline audit (before this task, commit `fe2dcec`)

| Suite | Existing |
|---|---|
| Backend (JUnit, Testcontainers) | 166 executed tests (plus the opt-in performance probe) |
| Frontend unit (Vitest) | 82 tests |
| Browser (Playwright, real backend) | smoke, identity, stores, gateway, one 17-step catalog workflow; layout, focus, viewport and screenshot suites with synthetic fixtures |

Audit findings: no reusable acceptance fixtures (every browser test registered through the UI); no one-command isolated runner (manual stack set-up); no HTML or machine-readable browser reports; axe checks only on a few flows; the owner's T-shirt threshold scenario, stock boundaries, ledger actor/time ordering, failed-adjustment ledger effects, upload filename safety, CSRF on catalog writes and route-contract conformance were not tested; several PATCH behaviours could not clear optional fields (became QA-D02 to QA-D04).

## 2. Executed results (this task, macOS, M4, 16 GB)

| Suite | Command | Result |
|---|---|---|
| Backend full suite | `scripts/dev.sh qa backend` (`mvnw verify`) | **177 tests: 177 passed, 0 failures, 0 errors, 0 skipped** |
| Frontend unit, lint, types, format | `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm format:check` | **82 passed**; lint 0 problems; types clean; formatted |
| API contract | `scripts/dev.sh contract` | Valid; 208 operations = 208 catalog rows; types up to date |
| Browser acceptance, all suites (isolated stack) | `scripts/dev.sh qa all` | **222 passed, 0 failed, 0 flaky, 270 skipped** (7.3 min) |
| Remote CI (run 50336236858, commit `2d3e88f`) | GitHub Actions | **Backend, Frontend, API contract, Security and End-to-end (including axe, focus, layout and Linux screenshots) passed**; the nightly responsive sweep is not run on push (skipped by design) |
| Screenshot comparison (Linux container, CI method) | Playwright v1.66.0 container | **25 of 25 match** the committed baselines (no baseline changed in this task) |

Skipped browser tests, all by design: 50 screenshot comparisons (Linux only; they ran in the container above and run in CI), 70 nine-viewport sweep tests (nightly job; run locally with `qa visual`), 70 desktop-only focus/axe checks in the mobile project, 70 screenshot-capture utility tests, 10 per-project checks (gateway and HTTP-level).

Earlier runs in this task, reported for completeness: the first full run had 3 failures (2 wrong locators in a new administrator test, 1 mobile navigation race in a new test helper); a later full run had 1 failure (the same race, made reproducible: the helper looked for the menu before the shell rendered, then for a hidden element by role). Both were test defects, fixed, and the seller suite then passed in two consecutive runs before the clean full run above. No retries are configured.

## 3. New tests in this task

| Area | Tests |
|---|---|
| Backend | `CatalogAcceptanceIntegrationTest` (6), `InventoryAcceptanceIntegrationTest` (4), `ContractRouteConformanceTest` (1) — 11 new |
| Browser acceptance (each runs on mobile and desktop) | `acceptance/catalog` 6, `acceptance/seller` 4, `acceptance/admin` 2, `acceptance/customer` 1 — 13 tests, 26 executions |
| Accessibility | `visual.spec.ts` › `a11y:` — axe WCAG 2.1 A/AA on all 35 screens, light and dark |

## 4. Defects

Six product defects found and fixed with regression tests (QA-D01 to QA-D06, [register](QA_DEFECT_REGISTER.md)): obsolete "future release" seller texts; variant price override could not be removed; product category and cost price could not be cleared; category PATCH moved subcategories to the top level; two AA contrast failures (dark active tab on 12 store screens; "Soon" label on the active navigation item). No open **defect** (wrong behaviour of implemented code) remains in IM0–IM3 scope. This does not mean every requirement is met: one acceptance criterion is FAIL because the administrator moderation and business-profile screens were never built (OI-070, a scope gap), and two are BLOCKED (§5).

## 5. Acceptance coverage (IM3, see the matrix)

| Status | Items |
|---|---|
| PASS | Categories, simple products, variants, images, inventory, stock history, publication readiness, UI quality, IM0–IM2 regression areas — all automated checks listed in the matrix |
| PARTIAL | Bulk adjustment, per-SKU threshold and image-to-variant screens (API tested, no screen: OI-074) |
| BLOCKED | Low-stock alert delivery (OI-071); legal approval of disclosures (OI-019) |
| NOT APPLICABLE | Archived-product restoration (conflicts with SM-03, OI-069); WebP (OI-067) |
| FAIL | Administrator screens for moderation and the business profile (OI-070, from IMP-009) |

## 6. Security and data integrity (automated, real PostgreSQL)

Tenant isolation through the API and row-level security; cross-store and cross-seller denial (identical to missing resources); seller sessions refused by administrator and moderation endpoints; anonymous catalog access refused; CSRF required on catalog writes; malformed identifiers and bodies give 400/422, never 500; database constraints and insert-only ledger for the application role; no API to change or delete ledger rows; concurrent adjustments, SKU creation and quotas; bulk all-or-nothing (rollback); idempotent adjustments; upload type, size, content and filename safety; cost price absent from public responses; unpublished stores, products and images private; migrations IM0→IM3; every implemented route present in the OpenAPI contract.

## 7. Owner-reported verification (recorded separately, not automated evidence)

| Report | Automated status |
|---|---|
| Verified seller status shown | Covered by approval tests; screen check remains MV-04 |
| Four basic store selector checks passed | Also automated: reload, navigation, switching, sign-out, removed stores |
| Business profile testing successful | Also automated: conditional fields, validation, persistence, privacy |
| Disclosures completed, pending legal approval displayed | Also automated |
| Categories and subcategories created | Also automated |
| Simple product creation and image upload | Also automated |
| Variant generation; duplicate generation prevented; variant price override | Also automated, including override removal |
| Independent SKU inventory; stock history with four consistent transactions | Also automated |
| M / Black low-stock adjustment | **Not visible in the owner's screenshot; verified only by automated tests** (`InventoryAcceptanceIntegrationTest#theOwnersTshirtScenario…`, `catalog.acceptance.spec.ts`: 3 available = Low stock; after a restock of 2, 5 = Low stock) |

Screenshots are not proof of backend authorization, database immutability or concurrency safety; those claims rest on the backend tests above.

## 8. Isolation confirmation

All browser runs used the `telecart-qa` Compose project (ports 55440, 11030/18030, 18180/18181, 13110, 14100–14102), a fresh volume and `.qa/storage`, with random per-run secrets and a synthetic bot token; the stack, volume, storage and secrets file are removed after each run. The owner's `.env`, database, Mailpit, storage directory (`~/.telecart/storage`) and Telegram bot were not used; no Telegram message was sent; no owner account or data was used as a fixture. Backend tests used Testcontainers.

## 9. Recommendation

IM3 is technically ready for owner review: all automated suites pass and no in-scope defect is open; the OI-070 screens remain a FAIL criterion until built. Before acceptance, the owner should complete the manual checks MV-01 to MV-05 and decide OI-069 (archive restoration) and OI-070 (administrator screens). Legal (OI-019) and native Khmer review (RD-K07) remain pilot prerequisites. Recommended next milestone after owner review: IM4 (customer storefront and cart), meeting the milestone quality standard in the Development Standards.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-18 | TASK-009.1 | Initial report. |
| 1.0.1 | 2026-12-18 | TASK-010 | Clarified that "no open defect" and the OI-070 FAIL criterion are both true (scope gap, not a defect). |
