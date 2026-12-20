# TeleCart — Manual Verification Requirements

| Attribute | Value |
|---|---|
| Document ID | IMP-014 |
| Version | 1.0.1 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-20 |
| Task | TASK-009.1 (PROMPT-009.1) |
| Related documents | [Automated Test Execution Guide](AUTOMATED_TEST_EXECUTION_GUIDE.md), [Acceptance Test Coverage Matrix](ACCEPTANCE_TEST_COVERAGE_MATRIX.md), [IM3 Automated Verification Report](IM3_AUTOMATED_VERIFICATION_REPORT.md) |

Automation covers application behaviour against a real backend and database. The checks below cannot reasonably be automated or need human judgement; they are not removed to claim full automation.

## 1. Still required for IM0–IM3

| ID | Check | Why manual | Who |
|---|---|---|---|
| MV-01 | Telegram Mini App on real clients (Android, iOS, Desktop): sign-in, themes, reopen, reload | Real Telegram clients and devices | Owner |
| MV-02 | Phone verification by contact sharing on a real account after a new tunnel | Live Telegram Bot API; automated tests use signed synthetic updates | Owner |
| MV-03 | Webhook and Main Mini App after a hostname change (TD-020 §10.5) | BotFather has no API; live Bot API | Owner |
| MV-04 | Approved-seller screen on the owner's account (A5) | Real approval history | Owner |
| MV-05 | Human visual and usability review of the IM3 screens (catalog, variants, images, inventory, history, disclosures) on a phone and a laptop | Judgement; screenshots and axe checks find defects but do not judge usability | Owner. **Owner-reported 2026-12-20** for the areas in PROMPT-013.2 §3 ([TC-GOV-007 §5](../handover/ACCEPTANCE_RECONCILIATION.md#5-owner-checks)) |
| MV-06 | Native Khmer review of all strings (RD-K07) | Language quality | Native reviewer before pilot |
| MV-07 | Screen-reader walk-through of the seller dashboard (VoiceOver / TalkBack) | Automated accessibility checks are not a full WCAG evaluation | Accessibility reviewer before pilot |
| MV-08 | Legal review of disclosures (OI-019) and of registration requirements (OI-073) | Legal decision | Legal advisor |
| MV-09 | Two active administrators before the pilot (RD-K08) | Operational | Owner |

## 2. Not needed manually any more (automated, see the coverage matrix)

Stock states and thresholds, stock history ordering and contents, refused adjustments, price override removal, category clearing, repeated variant generation, publication readiness with product eligibility and the legal gate, store selector persistence (reload, navigation, sign-out), quota, slug validation, business profile conditional fields and privacy, cross-store denial, unpublished store privacy, CSRF refusal, upload safety, ledger immutability, concurrency and idempotency.

Screenshots by the owner remain useful evidence of what was seen, but they do not prove backend authorization, database immutability or concurrency safety; those are proven by the automated backend tests.

## 3. Standard for future milestones

Manual verification focuses on real Telegram clients and devices, live external providers, human visual and usability review, legal and commercial approvals, and scenarios that cannot reasonably be automated. Every milestone report lists its remaining manual checks explicitly (Development Standards §QA).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-18 | TASK-009.1 | Initial requirements. |
| 1.0.1 | 2026-12-20 | TASK-013.2 | MV-05: owner report recorded. |
