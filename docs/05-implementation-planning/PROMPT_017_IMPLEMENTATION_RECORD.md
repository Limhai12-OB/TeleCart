# TeleCart — PROMPT-017 Implementation Record (Cancellation, returns, refunds and payment exceptions)

| Attribute | Value |
|---|---|
| Document ID | IMP-028 |
| Version | 1.0.0 |
| Status | Draft — implemented; INTEGRATION_VERIFICATION checks done; not accepted |
| Last updated | 2026-12-25 |
| Baseline | `6fb4f49` (CI run 51642255525: Backend job failed in `PaymentFulfillmentIntegrationTest.paymentDeadlineStartsAtThePayableTransitionNotAtSubmission`, a test-clock precision issue on Linux, fixed in this milestone; frontend, API contract and security jobs passed; end-to-end and responsive skipped) |
| Branch | `main` (local commits, pushed fast-forward) |
| Related documents | [Decision register Checkpoint U](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md), [Functional requirements §3.27](../01-requirements/FUNCTIONAL_REQUIREMENTS.md), [RTM §9.12](../01-requirements/REQUIREMENTS_TRACEABILITY_MATRIX.md), [State machines](../02-workflows/STATE_MACHINES.md) (§13 and PROMPT-017 note), [Cancellation, return and refund workflow](../02-workflows/CANCELLATION_RETURN_REFUND_WORKFLOW.md), [Risks](../00-discovery/RISKS_AND_ASSUMPTIONS.md) (OI-094 to OI-102), [API catalog](../04-technical-design/API_ENDPOINT_CATALOG.md), [IMP-027](PROMPT_016C_IMPLEMENTATION_RECORD.md) |

## 1. Scope and outcome

The commerce exception workflows are built on top of PROMPT-016C:

- **Cancellation** after confirmation: the customer asks, the seller approves (reservations released once; a CANCELLATION refund obligation when the payment was received) or declines with a reason. Dispatch and collection are refused while a request is open; a payment still being decided must be settled first (PAYMENT_DECISION_REQUIRED). Missing-stock cancellation by the seller. Pending orders keep the direct customer cancel.
- **Returns and exchanges**: from the order's immutable policy snapshot, within the end of the 7th Cambodia calendar day after the server-recorded completion (RD-Q03), text only (no photos, OI-076); quantities limited by purchased and earlier returns; seller review, receipt and inspection.
- **Returned stock**: only units inspected as sellable go back to on hand, once per return line (database unique index); damaged and unreceived units never do. Undelivered goods returned to the seller are inspected the same way, once per order line.
- **Refunds**: SM-10 lifecycle (Required → Acknowledged → Initiated → Completed / Failed → Disputed → Escalated → Closed). Completion is recorded by the seller for the exact obligation amount, once, and is presented as the seller's record, never as a bank confirmation. Partial returns are allocated cumulatively so they never exceed the entitlement. Delivery-fee deductions are disabled (RD-U03, database check).
- **Cash differences** (RD-U02): shortfall collected, excess returned or owed (CASH_EXCESS obligation), audited correction keeping the original, customer refusal escalated; no waiver; completion blocked until resolved. Corrections that shrink a difference open an administrator review case (OI-102).
- **Payment escalation and maximum hold** (RD-U04): escalation cases for reconciliation, mismatch, cash difference, refund dispute, overdue refund and seller lockdown; a payment still unverified 48 hours after the payable time has its stock released once, keeping the claim; verified and cash orders excluded.
- **Administrator escalation tools**: queue, detail, acknowledge, note, resolve (only once the condition is resolved), escalate or close a disputed refund; recent MFA; no change to money or stock.
- **Restricted sellers** (RD-U05): ordinary restriction or store suspension completes existing obligations only; security lockdown refuses every seller order mutation.
- **UI**: customer Mini App (cancellation request, returns, refunds, released-stock notice), Seller Mini App (cancellation, missing stock, undelivered inspection, returns, refunds, cash adjustments, escalation notice, follow-up queues), administrator Escalations page. English and Khmer (Khmer provisional, OI-055).

Not built, as instructed: automatic bank or Bakong refunds, payment custody, evidence or photo uploads (OI-076), full administration and analytics, subscription billing, delivery-provider integration, production deployment. Exchange settlement is not built (OI-100).

## 2. Execution and agents

Execution mode INTEGRATION_VERIFICATION (AGENTS.md §14c). Agents actually used:

| Agent | Responsibility | Files |
|---|---|---|
| Lead (this session) | Checkpoint U, CI fix, migration, contract (OpenAPI, catalog, generated types, IMPLEMENTED list), gateways, e2e journeys and gateway probes, visual fixtures and focused capture, integration fixes (cash-excess source, NOTHING_RECEIVED, open refund obligations in the payment view), documentation, commits | `docs/**`, `backend/src/main/resources/db/migration/V202612250003*`, `frontend/packages/api-client/src/generated/**`, `frontend/e2e/**`, `frontend/scripts/check-contract.mjs`, `infrastructure/telegram/*.Caddyfile`, `scripts/qa.sh` |
| Agent 1, backend | All after-sales services, controllers, jobs and notices; 30 mandatory scenarios on real PostgreSQL; then the review fixes | `backend/src/main/java/**`, `backend/src/test/java/**` |
| Agent 2, frontend | Customer, seller and administrator screens, English and Khmer, unit tests | `frontend/apps/{customer-miniapp,seller-miniapp,admin-dashboard}/**` |
| Agent 3, reviewer | Independent read-only review after integration (0 critical, 0 high, 4 medium, 7 low, §6) | none |

Agents 1 and 2 ran in parallel after the contract, migration and shared spec were fixed; the reviewer ran after integration; only the Lead committed. The new operations are called through small typed fetch helpers inside each app (same behaviour as `@telecart/api-client`); moving them into the shared client is a follow-up.

## 3. Decisions (Checkpoint U, owner-approved 2026-12-25)

| Decision | Resolves | Implemented |
|---|---|---|
| RD-U01 pickup preparation before verification | OI-094 | Yes; compatibility matrix reconciled |
| RD-U02 cash differences, no waiver | OI-095 | Yes; corrections that shrink a difference reviewed after the fact (OI-102) |
| RD-U03 fault-based delivery-fee refunds, full protection until legal approval | OI-096 | Yes; deductions disabled; partial-return fee allocation open (OI-099) |
| RD-U04 escalation tools, 48-hour maximum hold | OI-097 | Yes |
| RD-U05 restricted seller obligations, strict lockdown | OI-098 | Yes |

RD-T02 and RD-T03 provenance confirmed: both are the owner's answers recorded in Checkpoint T during PROMPT-016C.

## 4. Data, API and gateways

- Migration `V202612250003__aftersales_exceptions.sql` (forward only; see the database schema note): new tables `cancellation_request`, `return_request`, `return_request_line`, `undelivered_goods_inspection`, `order_escalation`, `order_escalation_note`; new order, payment-event, movement and refund-obligation columns and checks; settings `payments.max_unverified_hold_hours` 48 and `refunds.delivery_fee_deductions_enabled` false. Applied by Flyway in every Testcontainers run.
- Contract: 23 operations implemented (5 customer, 15 seller, 3 administrator; `recordCashAdjustment`, `getOrderEscalation` and `actOnOrderEscalation` added); 238 operations, 238 catalog rows, 157 implemented. `refundObligation` in the payment view now means what is still owed (open obligations, summed).
- Gateways: the customer gateway forwards the cancellation, return and refund calls (POST JSON, 8 KB; GET refunds); the seller gateway forwards the after-sales queues (GET) and actions (POST JSON, 16 KB). No upload route is opened. Probes added to `gateway.spec.ts` and `seller-gateway.spec.ts`.

## 5. Verification

See §8 for the final counts after the review fixes.

| Check | Result |
|---|---|
| Mandatory scenarios 1–30 (real PostgreSQL) | `AftersalesIntegrationTest`, `RefundsAndCashIntegrationTest`, `EscalationAndHoldIntegrationTest`, `AftersalesRulesTest`; mapping in RTM §9.12 |
| Full backend suite (`mvnw verify`, before the review fixes) | 335 run, 0 failures, 0 errors, 0 skipped |
| Frontend unit tests (seller, customer, admin) | 200 passed (17 files); typecheck, lint and Prettier clean |
| Contract validation and generated types | Valid; up to date |
| Chromium real-backend (`scripts/qa.sh customer`, isolated stack), first run | 70 passed, 2 failed, 22 skipped: the 2 failures were one PROMPT-016B exact-list assertion (mobile and desktop) that did not yet expect the new `CANCEL_FOR_MISSING_STOCK` action; assertion updated (still exact) and rerun in §8. All 6 PROMPT-017 journeys passed |
| Focused visual check | 5 new screens at Pixel 7 width in English and Khmer, light and dark (20 captures) inspected; no automatic layout findings; one real defect found and fixed (the payment card kept saying a refund was owed after it was paid) |

Not run, as instructed (deferred): full Firefox and WebKit suites, nine-viewport and Linux screenshot suites (no new regression baselines), accessibility suite, real devices. The new screens have audit-capture fixtures (`e2e/visual`) but no regression baselines yet.

## 6. Independent review

| # | Severity | Finding | Outcome |
|---|---|---|---|
| 1 | Medium | Sweeps reopened overdue-refund and lockdown cases an administrator had resolved | Fixed |
| 2 | Medium | A cash correction could erase an excess or shortfall without review | Fixed (review case); approval policy raised as OI-102 |
| 3 | Medium | The lockdown sweep's platform-wide limit could starve locked-down stores | Fixed |
| 4 | Medium | An inspected exchange (no settlement yet) blocked later return claims | Fixed (index and open check) |
| 5 | Low | Payment settlement read a list capped at 20 refunds | Fixed |
| 6 | Low | Missing-stock correction removes at most the available units without saying so | Recorded limitation |
| 7 | Low | Locked-down sellers' views still listed actions | Fixed |
| 8 | Low | After an excess is owed, the payment stays Cash collected | Documented exception: the CASH_EXCESS obligation is tracked in refunds; marking the order partially refunded would misstate it |
| 9 | Low | Older obligations had no initiation deadline | Fixed (migration backfill) |
| 10 | Low | Seller notice hard-coded "48 hours" | Fixed |
| 11 | Low | Administrator action used the non-atomic idempotency path | Fixed |

## 7. Open items

OI-099 (delivery fee in partial returns), OI-100 (exchange settlement, late standard-rule claims), OI-101 (holidays in business-day targets), OI-102 (cash corrections approval), OI-046 (automatic dispute closure), FR-RET-017/018 (complaint channel), OI-019 legal approval, OI-055 native Khmer review, OI-076 uploads, OI-079, OI-080 independent security review, real-device acceptance. Real bot delivery stays off.

## 8. Final verification after the review fixes

| Check | Result |
|---|---|
| Review-fix classes (Agent 1, one run) | AftersalesIntegrationTest 15, RefundsAndCashIntegrationTest 7, EscalationAndHoldIntegrationTest 10, AftersalesRulesTest 4, PaymentFulfillmentIntegrationTest 22, OrderConfirmationQuoteIntegrationTest 17, CustomerTelegramNoticesIntegrationTest 8, ContractRouteConformanceTest 1, ModularityTest 2, ArchitectureRulesTest 3: all passed |
| Full backend suite on the final code (`mvnw verify`, Lead) | **338 run, 0 failures, 0 errors, 0 skipped** |
| Chromium real-backend customer suite on the final code (`scripts/qa.sh customer`, isolated stack) | **72 passed, 0 failed, 22 skipped** (the skipped tests are gateway, catalog and smoke checks that run once, on the desktop project, by design); includes the 6 PROMPT-017 journeys (mobile and desktop) and the new gateway probes |
| Frontend unit tests, typecheck, lint, Prettier | 200 passed; clean (no app code changed after the run) |
| Contract | Valid; 238 operations, 238 catalog rows, 157 implemented; generated types up to date |
| Secret scan (gitleaks v8.30.1 on the 90 changed files) | No new finding; 1 pre-existing example Idempotency-Key UUID in the API catalog (2026-12-17, already in the history that CI scans) |
| Dependencies | Unchanged (no new audit or OSV exposure); Spring Boot 4.2.1 / Tomcat 11.0.30 unchanged |
| Known limitation (review #6) | Missing-stock correction removes at most the available units (on hand minus other reservations) and does not report a shortfall to the seller |
| Known limitation (review #1) | Seller lockdown start time is not stored: an order that already had a lockdown case gets no new case if the seller is locked down again later |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-25 | PROMPT-017 | Initial record. |
