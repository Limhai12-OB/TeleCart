# PROMPT-013.1 Task Register — multi-agent execution

| Attribute | Value |
|---|---|
| Document ID | TC-GOV-006 |
| Version | 1.1.0 |
| Status | Working register — updated by the lead agent |
| Last updated | 2026-12-20 |
| Related documents | [Checkpoint](PROMPT_013_CHECKPOINT.md), [Project Status](../PROJECT_STATUS.md) |

Only agents that were actually launched are listed as running or done.

| Task | Agent | Scope | Depends on | Owned files | Status | Verification | Commits | Blockers |
|---|---|---|---|---|---|---|---|---|
| T-01 | A Design System | Close Batch B/C: token contrast test, missing shell CSS, needed components, component tests | — | `frontend/packages/ui/**` | Done: rounds 1 and 2 merged; U-1 to U-10 closed | Unit, typecheck, lint | `1e21f5a` `584e9ad` `9711d97` `eaad828` `da115f5` `7f96b57` | — |
| T-02 | C Admin + Customer | D-01 admin shell, AUD-13/14/15/22; D-03, AUD-17/18/21; Batch G Telegram foundations | `AppShell` (stable) | `apps/admin-dashboard/**`, `apps/customer-miniapp/**`, `packages/telegram/**`, `packages/i18n/**` | Done: reviewed and merged; real-backend suites by lead | Unit, stubbed visual and layout checks | `cf95efa` `83c1f3b` `775345b` `ad454b0` `43b00d9` `f525b7b` `cdec65b` `be97d6a` | — |
| T-03 | D QA | Re-run the 3 baseline failures in isolation; regression plan; independent review of the existing seller and UI commits | — | none (report only) | Done: all 3 pass in isolation (A-1 closed); 10 UI and 16 seller findings routed | Isolated QA at `22852de` | — | — |
| T-04 | B Seller | D-02, remaining Batch E, seller e2e selectors | Existing stable API; merges T-01 before finishing | `apps/seller-dashboard/**`, seller e2e specs | Done: stopped once by the owner, resumed by the owner, reviewed and merged (`50cb6a9`); round 2 merged | Unit, stubbed visual and layout checks | `46f9298` `e96a613` `490c8b1` `0576881` `b7f84ab` `2b982d1` `6b7476a` `237974a` `c5d4bc3` `ecdeb52` `e3137b9` `b47cceb` | — |
| T-05 | Lead | Integrate, resolve conflicts, full isolated QA, contract, CI | T-01, T-02, T-04 | Shared config, docs, e2e fixtures | Done: A, B and C merged without conflicts; R-1 fixed; pushed to `main`. First CI run (`b23add0`) failed on QA-D09, fixed in `5e155e2` | 301 unit, 270 browser, 177 backend, 28 screenshots; CI runs 50610395259 (`5e155e2`) and 50619768815 (`954214a`): all 5 jobs passed | `9bfaaac` `e11e7e6` `42179f6` `5e155e2` | — |
| T-06 | D QA | Independent review of the integrated result: accessibility, responsive, security, visual | T-05 | none (report only) | Done: three passes (`50cb6a9`, `d0fd6a7`, `74bf7bc`); results in PDV2-020 §9.1 | Findings report | — | — |
| T-07 | Lead | Visual baselines (inspected), §20 documents, final report | T-06 | `docs/**`, `e2e/visual/__screenshots__` | Done: 25 images replaced and 3 added, each inspected; documents written; final report delivered 2026-12-20 | Linux container comparison: 28 passed | `670fe4b` `a2da822` `93f8b4c` `b23add0` `954214a` | — |


## Lead decisions

| ID | Question | Decision |
|---|---|---|
| LD-1 | Settings links that scroll sideways on phones (U-2) | Layout check exempts links only inside a real on-screen scroller, and a new check fails when the current item is not visible |
| LD-2 | "Early build" notice missing from the new Home (S-7) | Restore it: honest information, protected by QA-D01 and QA-D08 |
| LD-3 | "Alert below N" but the rule is at or below N (S-16) | Use "Alert at N or less" (refinement under B-01; corrects PRV-014) |
| LD-4 | Ownership of shared e2e files | `layoutFindings`: lead. Seller entries and seller tests: B. Admin and customer entries: C |
| LD-5 | A decision waiting for the step-up code could apply to a previously opened item (existing defect, reported by C) | First fix (`3cf303b`) was incomplete (review H-1, H-2, M-2, M-3); completed by the lead: only the newest command may change the page or ask for a code, and the prompt names the decision. MFA rules unchanged |
| LD-6 | "In stock" meant a quantity, a state and a filter | State and filter: "Enough stock". Quantity column: "In stock" |
| LD-7 | Light control border 2.97:1 on the muted surface (DD-10) | `#86868F`, 3.13:1 there and 3.33:1 on the page |
| LD-8 | A product could be created twice after a lost answer (M-8, existing defect) | The client reuses the idempotency key. `createVariant` has no key in the API: recorded as a backend dependency |
| LD-9 | A bank number corrected while the password was asked for could be dropped (N-2, existing defect) | Forms are locked while a command runs or a prompt is open (`9bfaaac`) |
| LD-10 | Text lost contrast while toasts and buttons faded | The product was changed (no fade), not the tests (`e7ee310`, `e11e7e6`) |

## Execution record

| Wave | Executed |
|---|---|
| 1 Foundations | A (UI), C (admin, customer, Telegram) and D (baseline checks) in parallel |
| 2 Applications | B (seller) with C finishing. The owner stopped B once and resumed it |
| 3 Integration and review | Lead merged all branches; D reviewed; B and the lead fixed; D reviewed again |
| 4 Final verification | Lead: suites, inspected screenshots, documents, push, CI. D: third, narrow review |

Four agents were launched, never more than three at once. Each writing agent had its own worktree and branch. No merge conflict occurred. One heavy job (backend build, Docker stack or browser run) ran at a time, guarded by a lock. D changed no product code and approved only work by others.

## PROMPT-013.2 execution (TASK-013.2)

| Wave | Agent | Scope | Result |
|---|---|---|---|
| 1 | A security (read-only) | Independent verification of R-1 and the TASK-013 findings; new S-1 to S-8 | Done; report in PDV2-020 §9.1 and §11 |
| 1 | D requirements (docs worktree) | TC-GOV-007, PDV2-021 | Done, merged `76f3f23` |
| 1 | Lead | S-1 backend fix `d5fe031`, status alignment `7526894` | Done |
| 2 | B frontend (worktree) | B1 to B6, S-2 to S-8 front-end parts | 8 commits; merged `ad860f8` after the account change |
| 2 | C QA (worktree) | Firefox/WebKit projects, interaction checks, IMP-015 | Work left uncommitted at the account change; reviewed, committed `11d331e`, merged `f844912` |
| 3 | Lead, **single agent** (PROMPT-013.2-R) | Recovery, two small fixes, verification, self-review, documents, push | See [TC-GOV-008](PROMPT_013_2_CHECKPOINT.md) and PDV2-020 §9.2 to §9.3 |

The agent account expired during wave 2. From PROMPT-013.2-R on, no sub-agent was launched. A's planned review of B's changes and of S-1 did not happen; it was replaced by a self-review, which is not independent.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | TASK-013 | Final record of PROMPT-013.1. |
| 1.0.1 | 2026-12-20 | TASK-013.2 | T-05 and T-07 corrected: they still said "Running" and "Waiting" after completion. |
| 1.1.0 | 2026-12-20 | TASK-013.2 | PROMPT-013.2 execution and the move to a single agent recorded. |
