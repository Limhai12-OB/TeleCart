# PROMPT-013.1 Task Register — multi-agent execution

| Attribute | Value |
|---|---|
| Document ID | TC-GOV-006 |
| Version | 0.1.0 |
| Status | Working register — updated by the lead agent |
| Last updated | 2026-12-20 |
| Related documents | [Checkpoint](PROMPT_013_CHECKPOINT.md), [Project Status](../PROJECT_STATUS.md) |

Only agents that were actually launched are listed as running or done.

| Task | Agent | Scope | Depends on | Owned files | Status | Verification | Commits | Blockers |
|---|---|---|---|---|---|---|---|---|
| T-01 | A Design System | Close Batch B/C: token contrast test, missing shell CSS, needed components, component tests | — | `frontend/packages/ui/**` | Done: rounds 1 and 2 merged; U-1 to U-10 closed | Unit, typecheck, lint | `1e21f5a` `584e9ad` `9711d97` `eaad828` `da115f5` `7f96b57` | — |
| T-02 | C Admin + Customer | D-01 admin shell, AUD-13/14/15/22; D-03, AUD-17/18/21; Batch G Telegram foundations | `AppShell` (stable) | `apps/admin-dashboard/**`, `apps/customer-miniapp/**`, `packages/telegram/**`, `packages/i18n/**` | Done: reviewed and merged; real-backend suites by lead | Unit, stubbed visual and layout checks | `cf95efa` `83c1f3b` `775345b` `ad454b0` `43b00d9` `f525b7b` `cdec65b` `be97d6a` | — |
| T-03 | D QA | Re-run the 3 baseline failures in isolation; regression plan; independent review of the existing seller and UI commits | — | none (report only) | Done: all 3 pass in isolation (A-1 closed); 10 UI and 16 seller findings routed | Isolated QA at `22852de` | — | — |
| T-04 | B Seller | D-02, remaining Batch E, seller e2e selectors | Existing stable API; merges T-01 before finishing | `apps/seller-dashboard/**`, seller e2e specs | Running (wave 1, independent defects first) | Unit, stubbed visual and layout checks | — | T-01 |
| T-05 | Lead | Integrate, resolve conflicts, full isolated QA, contract, CI | T-01, T-02, T-04 | Shared config, docs, e2e fixtures | Waiting | Full suites | — | — |
| T-06 | D QA | Independent review of the integrated result: accessibility, responsive, security, visual | T-05 | none (report only) | Waiting | Findings report | — | — |
| T-07 | Lead | Visual baselines (inspected), §20 documents, final report | T-06 | `docs/**`, `e2e/visual/__screenshots__` | Waiting | Linux container comparison | — | — |


## Lead decisions

| ID | Question | Decision |
|---|---|---|
| LD-1 | Settings links that scroll sideways on phones (U-2) | Layout check exempts links only inside a real on-screen scroller, and a new check fails when the current item is not visible |
| LD-2 | "Early build" notice missing from the new Home (S-7) | Restore it: honest information, protected by QA-D01 and QA-D08 |
| LD-3 | "Alert below N" but the rule is at or below N (S-16) | Use "Alert at N or less" (refinement under B-01; corrects PRV-014) |
| LD-4 | Ownership of shared e2e files | `layoutFindings`: lead. Seller entries and seller tests: B. Admin and customer entries: C |
| LD-5 | A decision waiting for the step-up code could apply to a previously opened item (existing defect, reported by C) | Fixed by the lead in the frontend: opening another item or starting another command drops it. MFA rules unchanged |
