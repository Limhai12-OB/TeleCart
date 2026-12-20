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
| T-01 | A Design System | Close Batch B/C: token contrast test, missing shell CSS, needed components, component tests | — | `frontend/packages/ui/**` | Running (wave 1) | Unit, typecheck, lint | — | — |
| T-02 | C Admin + Customer | D-01 admin shell, AUD-13/14/15/22; D-03, AUD-17/18/21; Batch G Telegram foundations | `AppShell` (stable) | `apps/admin-dashboard/**`, `apps/customer-miniapp/**`, `packages/telegram/**`, `packages/i18n/**` | Running (wave 1) | Unit, stubbed visual and layout checks | — | — |
| T-03 | D QA | Re-run the 3 baseline failures in isolation; regression plan; independent review of the existing seller and UI commits | — | none (report only) | Running (wave 1) | Isolated QA at `22852de` | — | — |
| T-04 | B Seller | D-02, remaining Batch E, seller e2e selectors | T-01 merged | `apps/seller-dashboard/**`, seller e2e specs | Waiting | Unit, stubbed visual and layout checks | — | T-01 |
| T-05 | Lead | Integrate, resolve conflicts, full isolated QA, contract, CI | T-01, T-02, T-04 | Shared config, docs, e2e fixtures | Waiting | Full suites | — | — |
| T-06 | D QA | Independent review of the integrated result: accessibility, responsive, security, visual | T-05 | none (report only) | Waiting | Findings report | — | — |
| T-07 | Lead | Visual baselines (inspected), §20 documents, final report | T-06 | `docs/**`, `e2e/visual/__screenshots__` | Waiting | Linux container comparison | — | — |
