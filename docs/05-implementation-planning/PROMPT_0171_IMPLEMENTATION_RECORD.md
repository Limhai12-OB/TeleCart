# TeleCart — PROMPT-017.1 Implementation Record (After-sales completion and financial integrity)

| Attribute | Value |
|---|---|
| Document ID | IMP-029 |
| Version | 1.0.0 |
| Status | Draft — implemented; INTEGRATION_VERIFICATION checks done; not accepted |
| Last updated | 2026-12-25 |
| Baseline | `7a3a12f` (CI run 51702696982: Backend job failed in `OrderRequestIntegrationTest.sellerNoticeIsQueuedAfterCommitWithMinimalCustomerData`. The relay claims 20 events per run, and events left by earlier tests filled the batch. Fixed in this milestone with bounded drain loops; no assertion weakened.) |
| Branch | `main` (local commits, pushed fast-forward) |
| Related documents | [Decision register Checkpoint V](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md), [Functional requirements §3.28](../01-requirements/FUNCTIONAL_REQUIREMENTS.md), [RTM §9.13](../01-requirements/REQUIREMENTS_TRACEABILITY_MATRIX.md), [State machines](../02-workflows/STATE_MACHINES.md) (PROMPT-017.1 note), [Cancellation, return and refund workflow](../02-workflows/CANCELLATION_RETURN_REFUND_WORKFLOW.md), [Payment workflow](../02-workflows/PAYMENT_MANAGEMENT_WORKFLOW.md), [Inventory workflow](../02-workflows/INVENTORY_MANAGEMENT_WORKFLOW.md), [Database schema](../04-technical-design/DATABASE_SCHEMA_SPECIFICATION.md), [Risks](../00-discovery/RISKS_AND_ASSUMPTIONS.md) (OI-099 to OI-108), [API catalog](../04-technical-design/API_ENDPOINT_CATALOG.md), [IMP-028](PROMPT_017_IMPLEMENTATION_RECORD.md) |

## 1. Scope and outcome

PROMPT-017.1 completes the after-sales work left open by PROMPT-017 (OI-099 to OI-102), on top of the existing order, payment, fulfillment, inventory, notification and administration modules:

- **Proportional delivery-fee refunds** for partial returns (RD-V01), allocated cumulatively and never above the original fee; fault deductions stay disabled (RD-U03).
- **Exchanges** settled through a seller proposal that the customer explicitly accepts within 2 hours. Acceptance creates a linked replacement order and reserves its stock in the same transaction. A higher value is paid as the difference on the replacement order. A lower value creates an EXCHANGE_DIFFERENCE refund obligation. The original order is never changed. (RD-V02, RD-V04, RD-V05)
- **Faulty-product claims after the return period** (text only); the seller decides, and every decline opens an administrator case (RD-V03).
- **Business-day calendar**: Cambodia time, weekends and administrator-configured public holidays. Each refund deadline stores the calendar version it used and is never recalculated. Administrators are warned when a year is not configured. (RD-V06)
- **Administrator approval of financial corrections** (RD-V07), with recent MFA. The approval is revalidated and applied once, and completion is blocked while a correction is pending.
- **Review findings A and B from IMP-028**: missing-stock feedback (requested, removed and not removed units) and the display of excess cash still owed.
- Customer, seller and administrator screens in English and Khmer.

No device, legal or owner acceptance is claimed. Real bot delivery stays off.

## 2. Execution and agents

Execution mode INTEGRATION_VERIFICATION (AGENTS.md §14c). Agents actually used:

| Agent | Responsibility | Files |
|---|---|---|
| Lead (this session) | Owner questions for RD-V03 to RD-V05, Checkpoint V, CI fix, migration (including three fixes reported by Agent 1), contract (OpenAPI, catalog, generated types, IMPLEMENTED list), gateways, e2e journeys and gateway probes, visual fixtures and focused capture, `ReplacementLifecycle` FAULT_CLAIM resolution, documentation, commits | `docs/**`, `backend/src/main/resources/db/migration/V202612250004*`, `frontend/e2e/**`, `frontend/scripts/check-contract.mjs`, `frontend/packages/api-client/src/generated/**`, `infrastructure/telegram/*Caddyfile`, three backend test drain loops |
| Agent 1, backend | Calendar, exchanges, replacement lifecycle, claims, corrections, holidays, findings A and B; §19 scenarios on real PostgreSQL; then the eight review fixes | `backend/src/main/java/**`, `backend/src/test/java/**` |
| Agent 2, frontend | Customer, seller and administrator screens, English and Khmer, unit tests; then two visual-check fixes | `frontend/apps/{customer-miniapp,seller-miniapp,admin-dashboard}/**` |
| Agent 3, reviewer | Independent read-only review after integration (0 critical, 1 high, 3 medium, 4 low, §6) | none |

Agents 1 and 2 ran in parallel after the contract, migration and shared spec were fixed. Both stopped once on the usage limit and were resumed with their context. The reviewer ran after integration, and only the Lead committed.

## 3. Decisions (Checkpoint V, owner-approved 2026-12-25)

| Decision | Resolves | Implemented |
|---|---|---|
| RD-V01 proportional delivery-fee refund | OI-099 | Yes |
| RD-V02 linked replacement orders, atomic reservation, settlement by payment or refund | OI-100 | Yes |
| RD-V03 late faulty-product claims: seller decides; every decline goes to an administrator | OI-100 | Yes |
| RD-V04 exchange proposal acceptance window: 2 hours, one reminder 30 minutes before | OI-100 | Yes |
| RD-V05 replacement delivery: free for faulty items; for change of mind, pickup free and any delivery fee stated in the proposal | OI-100 | Yes |
| RD-V06 3 business days with administrator-configured public holidays, versioned, never recalculated | OI-101 | Yes (no official dates entered: administrators must enter them) |
| RD-V07 administrator approval of corrections that move cash toward or across the total, change a completed order or reduce a refund obligation | OI-102 | Yes |

RD-V03 to RD-V05 are the owner's answers to questions asked during this milestone, before the affected behaviour was built.

## 4. Data, API and gateways

- **Migration** `V202612250004__exchanges_claims_corrections.sql` (forward only; see the database schema note).
- **Contract**: 8 operations added and implemented (customer: accept and decline a proposal; seller: propose an exchange and propose a refund correction; administrator: list, create and remove holidays, and confirm a year). Totals: 246 operations, 246 catalog rows, 165 implemented. New error codes: CURRENCY_MISMATCH, REPLACEMENT_UNAVAILABLE, EXCHANGE_QUANTITY_EXCEEDED, EXCHANGE_IN_PROGRESS, PROPOSAL_NOT_OPEN, PROPOSAL_EXPIRED, CORRECTION_PENDING, CORRECTION_STALE, HOLIDAY_EXISTS. Catalog 1.12.0.
- **Gateways**: the customer gateway forwards proposal acceptance and decline (POST JSON only). The seller gateway forwards exchange proposals and refund corrections (POST JSON only). No upload route is opened. Allowed and forbidden variants are probed in `gateway.spec.ts` and `seller-gateway.spec.ts`. Both Caddyfiles were validated with `caddy validate`.

## 5. Verification

See §8 for the final counts after the review fixes.

| Check | Result |
|---|---|
| §19 scenarios 1–38 (real PostgreSQL) | `FeeClaimsAndFindingsIntegrationTest`, `ExchangeIntegrationTest`, `CalendarCorrectionsAndIsolationIntegrationTest`, `BusinessCalendarTest`; mapping in RTM §9.13 |
| Targeted backend run before the review (16 classes, Lead) | 139 run, 0 failures, 0 errors, 0 skipped |
| Frontend unit tests (Agent 2, before the review) | 230 passed (20 files); typecheck, lint and Prettier clean for the four apps |
| Contract validation and generated types | Valid; up to date |
| Chromium real-backend (`scripts/qa.sh customer`, isolated stack), first run | 74 passed, **2 failed**, 22 skipped. Both failures were the new exchange journey (mobile and desktop): a strict-mode locator error, because the customer order page deliberately shows the replacement link twice. The locator was changed to the first link, without weakening any assertion. |
| Chromium, second run | 76 passed, 0 failed, 22 skipped |
| Focused visual check | 5 new screens (customer exchange proposal, customer replacement order, seller exchange and correction, administrator holidays, administrator correction review) at Pixel 7 width in English and Khmer, light and dark (20 captures). No automatic layout findings. Inspection found 2 defects, fixed by Agent 2 and recaptured: raw codes in the administrator case detail, and missing spacing in the seller proposal card. The first recapture still showed the old screens, because the capture serves the last built bundle. Apps rebuilt and captured again. |

Not run, as instructed (deferred): full Firefox and WebKit suites, nine-viewport and Linux screenshot suites (no new regression baselines), accessibility suite, real devices. The administrator holiday and correction screens have unit tests and audit captures, but no browser journey against the real backend (OI-107).

## 6. Independent review

| # | Severity | Finding | Outcome |
|---|---|---|---|
| 1 | High | A seller could move recorded cash across the total with a direct correction, then record additional cash collected or excess returned, erasing money owed without approval | Fixed: any correction toward, onto or across the total is a proposal for an administrator |
| 2 | Medium | Repeated corrections of a completed order measured from the original cash: the same excess was created twice, and a correction back to the total was impossible | Fixed: corrections are measured from the effective amount (latest correction) |
| 3 | Medium | Replacement-order transitions locked inventory before the original order, while actions on the original order locked in the opposite order (deadlock risk) | Fixed: locking a replacement also locks its original order immediately, before any stock work |
| 4 | Medium | A pending refund correction became stale after unrelated order changes (including the seller's own acknowledgement), and the refund was counted as overdue while initiation was blocked | Fixed: staleness follows the affected record; the overdue sweep skips refunds with a pending correction |
| 5 | Low | Cumulative allocation ignored units credited by an accepted exchange (possible over-allocation of one rounding unit) | Fixed |
| 6 | Low | A correction of an already corrected obligation was not handled | Fixed: refused, and the refund cap ignores superseded rows |
| 7 | Low | A deadline could be stamped with a newer calendar version than the one used to compute it | Fixed (version read first with a share lock); no dedicated test |
| 8 | Low | "Year configured" checked only the deadline's year | Fixed: every year from creation to deadline |

New tests: `ReviewFindingsIntegrationTest` (one test per finding, except 6, which is covered inside the test for 4, and 7, which has no test), plus a test that a faulty-product claim whose replacement completes is resolved as EXCHANGED. The new tests were not run against the code before the fixes.

## 7. Implementation notes and limitations

- The approved CASH_CORRECTED payment event records the seller as actor, because the payment event table allows no administrator actor. The approving administrator is recorded in the order history and audit log (OI-103).
- On a completed order, an approved cash correction keeps the recorded cash unchanged:
  - an increase creates a CASH_EXCESS obligation;
  - a decrease opens a cash-difference case with reason POST_COMPLETION_SHORTFALL;
  - lowering an earlier excess does not reduce an existing CASH_EXCESS obligation, which the seller can then propose to correct.
- Replacement orders do not count towards the store's live-order count (OI-104).
- The CURRENCY_MISMATCH refusal has no automated test, because the catalog enforces one store currency (OI-105).
- The "not removed" missing-stock branch cannot be reached in normal flows, because the reserved units are always present. It is kept as a guard (OI-105).
- Khmer texts, including the new notices, are provisional (OI-055). The replacement picker shows no prices; the proposal shows them after submission (OI-106).
- The contract lists CORRECTION_PENDING for cash collection and delivery. In those cases completion is simply deferred, with no error.

## 8. Final verification after the review fixes

| Check | Result |
|---|---|
| Review-fix classes (Agent 1), run 1 | 99 run, **2 failures**, 0 errors, 0 skipped. Both were in `ReviewFindingsIntegrationTest` (findings 3 and 5): the test helper picked the wrong request when two had the same timestamp under the fixed test clock. Helper fixed with an id tie-break. |
| Review-fix classes (Agent 1), run 2 | `ReviewFindingsIntegrationTest` 7, `ExchangeIntegrationTest` 10, `FeeClaimsAndFindingsIntegrationTest` 11: 28 run, 0 failures |
| Full backend suite on the final code (`mvnw test`, Lead) | **378 run, 0 failures, 0 errors, 0 skipped** (71 classes), including the new review and calendar tests and the CI fix |
| Chromium real-backend customer suite on the final code | Run 3: 75 passed, **1 failed**, 22 skipped. The failure was the PROMPT-014C seller gateway check "oversized request bodies are refused" (desktop): a 70 KB category update without a session got 403 instead of 413. The backend refuses the unauthenticated request before Caddy has streamed enough of the body to apply its limit. This is the timing race already recorded in IMP-024 for the customer gateway. The route is not touched by this milestone (OI-108). Run 4 (same code): **76 passed, 0 failed, 22 skipped**, including both PROMPT-017.1 journeys and the new gateway probes. The run-3 failure stays recorded. |
| Frontend unit tests after the visual fixes (Agent 2) | seller and administrator: 137 passed (12 files); typecheck, lint and Prettier clean. The customer app has not changed since the 230-test run. |
| Contract | Valid; 246 operations, 246 catalog rows, 165 implemented; generated types up to date |
| Secret scan | gitleaks v8.30.1 on the 109 changed and new files: no new finding. The only hit is the example Idempotency-Key UUID in the API catalog, present since 2026-12-17 and already in the history that CI scans. The private email address does not appear. |
| Dependencies | Unchanged |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-25 | PROMPT-017.1 | Initial record. |
