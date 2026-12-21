# PROMPT-014B Checkpoint and Task Register — Telegram-First Seller Onboarding, Store Setup and Management

| Attribute | Value |
|---|---|
| Document ID | TC-GOV-010 |
| Version | 1.0.0 |
| Status | Implementation and automated verification complete; stopped before the real-device session |
| Last updated | 2026-12-21 |
| Branch | `feat/prompt-014b-seller-store-management` (from `main` = `08366bb`) |
| Execution | Single coordinating agent; no sub-agents; heavy builds and test suites run one at a time (16 GB machine) |
| Related documents | [IMP-018 scope](../05-implementation-planning/PROMPT_014B_SCOPE.md), [IMP-017](../05-implementation-planning/TELEGRAM_SELLER_VERIFICATION_RECORD.md), [IMP-016](../05-implementation-planning/PROMPT_014A_IMPLEMENTATION_RECORD.md), [PDV2-021](../07-product-design-v2/SELLER_MINI_APP_READINESS.md), [TC-GOV-009](PROMPT_014A_CHECKPOINT.md) |

## 1. Baseline (preflight 2026-12-21)

| Item | State |
|---|---|
| Commit | `08366bb` = `origin/main`, working tree clean |
| CI | Run 50719048686 on `08366bb` (push): backend, frontend, contract, end-to-end and security jobs **passed**; nine-viewport sweep skipped (nightly or manual only). Read through the public GitHub API |
| Migrations | 202612170001 to 202612210001 |
| Seller Mini App | Shell from PROMPT-014A: sign-in, registration, linking, Home (store list), Account (language, sign-out) |
| Seller gateway | Allowlist for Telegram sign-in, account identity/password/email-code routes, session routes, `/seller/stores/**` (≤ 7 segments), quotas, attribute templates |
| Isolated seller test environment | Stopped, data kept (IMP-017 §5) |
| Owner decisions | Q-B1 to Q-B7 approved (PROMPT-014B §0); recorded as RD-N01 to RD-N07 |

## 2. Task register

| Batch | Content | State | Commit |
|---|---|---|---|
| 0 | Decisions RD-N01..N07, checkpoint | Done | `bce5d51` |
| A | FR-ONB-011, identity preservation on linking (OI-083) | Done (automated evidence; OI-083 closure pending owner review) | `bce5d51`, `8115d38` |
| B | Account security: facts, recovery email, first password, password confirmation, security notices | Done | `7c3e6d1` (backend), `8f98fc1` (app) |
| C | Store creation and switching | Done | `ffe01e4`, `8f98fc1` |
| D | Store identity | Done (uploads deferred, RD-N01) | `8f98fc1` |
| E | Business profile and verification, phone verification | Done in code; live phone test BLOCKED until an owner session (OI-082) | `8f98fc1` |
| F | Payments | Done (KHQR image on the website) | `8f98fc1` |
| G | Delivery, pickup, policies, disclosures | Done | `8f98fc1` |
| H | Dashboard, navigation, pause and resume | Done | `8f98fc1` |
| I | Publication readiness | Done | `8f98fc1` |
| J | Sharing and QR | Done (published sharing not device-tested) | `8f98fc1` |
| K | Seller gateway allowlist and tests | Done | `f172825` |
| L | Isolated test-bot messaging | Done in code; no live webhook opened | `8115d38`, `f172825` |
| M | Design System V2 and Telegram UX | Done (automated); devices pending | `8f98fc1` |
| N | Regression, cross-browser review, documents | Done; 2 Firefox first-run failures recorded (IMP-019 §7.2) | documentation commit |

## 3. Continuation

1. `git log --oneline main..feat/prompt-014b-seller-store-management`.
2. Continue with the first batch not marked Done.
3. Never touch the owner's development database, `.env` or development bot; QA runs in the isolated `telecart-qa` stack.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 0.1.0 | 2026-12-21 | PROMPT-014B | Baseline and plan. |
| 1.0.0 | 2026-12-21 | PROMPT-014B | Task register complete; results in IMP-019. |
