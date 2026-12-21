# PROMPT-014A Checkpoint — Backend and Secure Telegram Seller Identity Foundation

| Attribute | Value |
|---|---|
| Document ID | TC-GOV-009 |
| Version | 1.2.0 |
| Status | **Complete** — awaiting owner review |
| Last updated | 2026-12-21 |
| Branch | `feat/prompt-014a-seller-identity` (from `main` = `1c58fe5`) |
| Execution | Single agent; no sub-agents |
| Related documents | [PDV2-021](../07-product-design-v2/SELLER_MINI_APP_READINESS.md), [TC-GOV-008](PROMPT_013_2_CHECKPOINT.md), [TC-GOV-007](ACCEPTANCE_RECONCILIATION.md) |

## 1. Baseline (preflight 2026-12-21)

| Item | State |
|---|---|
| Commit | `1c58fe5` = `origin/main`, working tree clean |
| CI | Run 50640753122 (push) and 50692891506 (nightly) on `1c58fe5`: passed |
| Dev services | 3000–3002 and 8080/8081 healthy; backend restarted on 2026-12-21 with the S-1 fix, no restart needed |
| Database | Flyway schema `telecart`, migrations 202612170001 to 202612200001 applied |
| Locks and worktrees | None |

## 2. Plan

| Batch | Content (PDV2-021 IDs) | State |
|---|---|---|
| 0 | Owner decisions Q1–Q10 and milestone acceptance recorded | **Done** (RD-M01..M10; TC-GOV-007 §9) |
| A | D-13 recovery email gate, D-16 variant key, D-17 history names, D-18 photo refs, D-15 atomic options, D-14 quick product | **Done** `0c55ae6` |
| B | Identity: migration, Telegram seller sign-in and registration, realm isolation, linking, sessions, first password, email codes, policy idempotency | **Done** `f4140e0` |
| C | `apps/seller-miniapp` shell, Telegram bindings, start values, seller gateway, dev scripts | **Done** (commit after this table; screenshot baselines follow from the Linux container) |
| Final | Full verification, documents, push, CI | **Done** (results: IMP-016 §9) |

## 3. Completed batches and commits

| Batch | Commit | Targeted verification |
|---|---|---|
| A | `0c55ae6` | Backend: catalog, composites, variant keys, inventory, lifecycle, store, modularity and architecture classes, 53 tests pass (first run failed: operation id longer than 64 characters, fixed; two test expectations corrected). Frontend: types, lint, format, 351 unit tests. Contract valid: 210 operations, 79 implemented |
| B | `f4140e0` | 13 classes plus the new identity class: 76 tests pass (first run: 4 failures — two test mistakes, an upgrade-test SQL error, and a real defect: bearer responses received a CSRF cookie, fixed in `SignedCsrfTokenRepository`). Frontend 351 unit tests; contract 221 operations, 90 implemented |
| 0 | docs commit after B | RD-M01..M10, TC-GOV-007 1.1.0 §9, PDV2-021 §5 note |
| C | see `git log` | Frontend: types, lint, format, 365 unit tests (29 files; seller app 10, Telegram start values and button colours 4). Builds: both Mini Apps; `check:bundles` passes, and its markers were confirmed present in their own app. Seller gateway config valid (`caddy validate`). Isolated QA `customer` suite: 42 passed, 16 skipped (HTTP checks run once, desktop only), including all 7 seller-gateway and 8 customer-gateway checks. Seller app visual suite (6 screens, `--grep seller-app`, macOS, no screenshot comparison): 24 passed (layout phone and desktop, keyboard focus, axe light and dark), 34 skipped (Linux screenshot tests and other-project duplicates). PDV2-021 §6.4a device procedure written, not executed |

## 3b. PROMPT-014A.1 (isolated Telegram seller testing environment)

| Step | State |
|---|---|
| Owner-reported state after 014A recorded | Done (IMP-016 §10) |
| `scripts/seller-test.sh`, seed, isolation check, `seller-tunnel` service | Done |
| Targeted verification | Done (IMP-016 §10) |
| Documentation | Done |
| Owner-assisted Telegram setup (test bot, `set-bot`, tunnel, BotFather) | Done by the owner (2026-12-21) |
| Real-device checklist PDV2-021 §6.4b | Session 1 on iOS and Desktop recorded (PROMPT-014A.2, IMP-017); Android and several rows pending |

Environment state at hand-over (after PROMPT-014A.2): tunnel closed, environment stopped gracefully with `down`; database volume, synthetic accounts, configuration and test bot credentials kept. Resume with `scripts/seller-test.sh up`.

## 3c. PROMPT-014A.2 (real Telegram verification closure)

| Step | State |
|---|---|
| Owner-observed results recorded | Done (IMP-017 §2, PDV2-021 §6.4b) |
| Read-only database verification | Done (IMP-017 §3) |
| Acceptance reconciliation, risks, traceability, status | Done (TC-GOV-007 §10, OI-076/080/082/083, RTM §9.3) |
| Cleanup | Done (IMP-017 §5) |
| PROMPT-014B proposal | Done (IMP-018); **waiting for the owner's approval** |

## 4. Blockers

None at start.

## 5. Continuation

1. `git log --oneline main..feat/prompt-014a-seller-identity`.
2. Continue with the first batch not marked Done in §2.
3. Heavy jobs one at a time; never touch the owner's database except through the normal dev backend.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 0.1.0 | 2026-12-21 | PROMPT-014A | Baseline and plan. |
| 0.2.0 | 2026-12-21 | PROMPT-014A | Batches A, B, 0 and C recorded. |
| 1.0.0 | 2026-12-21 | PROMPT-014A | Final verification and documents; complete. |
| 1.1.0 | 2026-12-21 | PROMPT-014A.1 | §3b isolated testing environment; waiting for owner-assisted Telegram setup. |
| 1.2.0 | 2026-12-21 | PROMPT-014A.2 | §3b updated; §3c verification closure and PROMPT-014B proposal. |
