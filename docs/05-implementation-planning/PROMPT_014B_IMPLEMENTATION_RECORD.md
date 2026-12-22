# TeleCart — PROMPT-014B Implementation Record: Telegram-First Seller Onboarding, Store Setup and Management

| Attribute | Value |
|---|---|
| Document ID | IMP-019 |
| Version | 1.0.1 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-21 |
| Task | PROMPT-014B (owner authorization §0; decisions Q-B1 to Q-B7 = RD-N01 to RD-N07) |
| Related documents | [Scope proposal IMP-018](PROMPT_014B_SCOPE.md), [Checkpoint TC-GOV-010](../handover/PROMPT_014B_CHECKPOINT.md), [PDV2-021 §6.4a and §6.4c](../07-product-design-v2/SELLER_MINI_APP_READINESS.md), [IMP-016](PROMPT_014A_IMPLEMENTATION_RECORD.md), [IMP-017](TELEGRAM_SELLER_VERIFICATION_RECORD.md), [Decision register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md), [OpenAPI](../04-technical-design/contracts/telecart-api-v1.openapi.yaml), [Endpoint catalog](../04-technical-design/API_ENDPOINT_CATALOG.md), [Risks](../00-discovery/RISKS_AND_ASSUMPTIONS.md) |

> **Superseded in part (2026-12-22):** the delivery zones, written return policies and seller-written privacy notice and terms described in batch G were replaced by PROMPT-014B.1 ([IMP-020](PROMPT_014B1_IMPLEMENTATION_RECORD.md)); this record is kept as written for history.

Nothing here is declared accepted; acceptance is the product owner's decision. No real-device session was held for this milestone: every device result below is **Pending**, and browser or Playwright runs are not counted as device results. No public tunnel was opened and no live webhook was registered.

## 1. Scope delivered

| Batch | Delivered | Main locations |
|---|---|---|
| A — FR-ONB-011, OI-083 | Telegram registration records the validated identity as verified; earlier Telegram sellers are verified at their next sign-in, once; linking never replaces a different verified identity (audited `VERIFIED_IDENTITY_KEPT`); a verified Telegram account cannot register a second seller (`TELEGRAM_IDENTITY_HAS_ACCOUNT`); writers of one identity are serialized by an advisory lock; sign-in status reports `verifiedTelegram` without identifiers | `identity/TelegramIdentityVerification`, `seller/TelegramIdentityVerificationAdapter`, `identity/seller/TelegramSellerAuthService` |
| B — Account security | Account facts (password, recovery email, Telegram verification, phone, seller verification, restriction) with masked email; first password from a fresh Telegram sign-in; recovery email by code; password confirmation dialog for sensitive changes (retries the change once); security notices for Telegram linking, first password and the existing email notices, sent through the bot only to the seller's **verified** chat, audited `NO_NOTIFICATION_DESTINATION` when there is none | `identity/mail/IdentityMail`, `telegram/SecurityNoticeRelay`, `seller-miniapp/src/account/AccountPage.tsx`, `src/reauth.tsx` |
| C — Store creation and switching | Empty state; creation with name, link (debounced availability check), currency and language; one idempotency key per attempt, reused after a lost answer; quota message; store switcher; the last store id kept on the device (a convenience, never authorization) and forgotten on sign-out; every store screen re-mounted per store so no previous-store data shows | `store/StoreService.slugAvailability`, `src/stores/CreateStore.tsx`, `StoreContext.tsx`, `StoreGate.tsx` |
| D — Store identity | Name, descriptions (Khmer, English), customer contact, link change; fixed currency explained; logo and banner upload deferred (RD-N01) with initials shown | `src/stores/StoreProfile.tsx` |
| E — Verification | Status, rejection reason, submission and resubmission; business details form; phone verification by Telegram contact (opens the bot link); evidence uploads explained as website-only | `src/account/Verification.tsx` |
| F — Payments | Cash on delivery and pickup toggles; bank transfer details go to `PENDING_REVIEW`; KHQR state and turn-off only (image upload deferred); every change needs a recent password check | `src/stores/Payments.tsx` |
| G — Fulfillment and policies | Delivery zones with fees in the store currency; pickup location, instructions and period; return policy versions; seller disclosures with the legal status shown read-only (OI-019) | `src/stores/Fulfillment.tsx`, `Policies.tsx` |
| H — Dashboard and lifecycle | Store header and switcher, account alerts, readiness, shortcuts, bottom navigation (Home, Store, Account), pause with reason and resume; closure on the website (RD-N05); no figures shown | `src/stores/Dashboard.tsx`, `src/App.tsx` |
| I — Readiness | The server's publication checklist, shown as done, to do, under review or waiting for TeleCart, with reasons and links; Publish only when the server says ready | `src/stores/Dashboard.tsx`, `rules.ts` |
| J — Sharing | Customer link, copy, Telegram share sheet and a QR code made on the device, only for a published store with a valid `https://t.me` bot link; otherwise "Sharing is off" with the reason; the store link uses a separate customer bot setting, empty in the isolated environment | `src/stores/Share.tsx`, `packages/telegram/src/links.ts`, `telecart.store.customer-bot-username` |
| K — Gateway | Explicit method and path allowlist for store, verification and business-profile routes (§3) | `infrastructure/telegram/seller.Caddyfile` |
| L — Test-bot messaging | `seller-test.sh messaging-on --confirmed`, `messaging-status`, `messaging-off`; webhook forwarded only in messaging mode; known-participants filter and webhook rate limit in the backend | `scripts/seller-test.sh`, `telegram/TelegramUpdateProcessor`, `TelegramWebhookController` |
| M — Design and Telegram UX | Design System V2 components and tokens; English and provisional Khmer for every new string; Telegram back button to the parent screen; closing confirmation with unsaved changes; safe-area bottom navigation | `src/app.css`, `src/locales-014b.ts` |
| N — Tests | §4 | — |

Not delivered, by decision: uploads of any kind (RD-N01), permanent closure (RD-N05), products, inventory and categories (RD-N07, PROMPT-014C).

## 2. Data model and API

- **No database migration.** Existing tables hold every new state (verified identity, sign-in link, outbox, audit).
- New operation `GET /api/v1/seller/store-slug-availability` (`checkStoreSlugAvailability`); `SellerIdentity` gains `verificationStatus`, `telegramVerified`, `phoneVerified`, `rejectionReason`; `TelegramSignInStatus` gains `verifiedTelegram`. Contract: 222 operations, 91 implemented.
- New configuration: `TELECART_TELEGRAM_KNOWN_SELLERS_ONLY` (default false), `TELECART_TELEGRAM_WEBHOOK_MAX_PER_MINUTE` (default 0 = off), `TELECART_STORE_CUSTOMER_BOT_USERNAME` (defaults to the bot username), gateway `TELECART_SELLER_WEBHOOK` (default off).
- New dependency use: `qrcode` 1.5.4 (MIT) in the Seller Mini App, the same version already used by the administrator dashboard; no new package entered the lockfile.

## 3. Seller gateway

Each new route group has its own matcher with method, path pattern (store ids must be UUIDs) and a 64 KB body limit:

| Group | Methods and paths |
|---|---|
| Store create | `POST /api/v1/seller/stores` |
| Store read | `GET /seller/stores`, `/stores/{id}`, and `{id}/publication-checklist`, `policies`, `payment-settings`, `fulfillment-settings`, `disclosures`, `media/{id}` |
| Store profile | `PATCH /seller/stores/{id}` |
| Store settings | `PUT {id}/slug`, `fulfillment-settings`, `disclosures`, `payment-settings/methods/{CASH_ON_DELIVERY,CASH_ON_PICKUP,KHQR,BANK_TRANSFER}` |
| Store actions | `POST {id}/publication`, `pause`, `resumption`, `policies` |
| Verification | `POST /seller/verification/phone-challenges`, `submissions`; `GET`, `PUT /seller/business-profile` |
| Link check | `GET /seller/store-slug-availability` |
| Bot webhook | `POST /api/v1/integrations/telegram/webhook`, **only** when `TELECART_SELLER_WEBHOOK=on` (messaging mode) |

Still closed (404 at the gateway): branding and KHQR image uploads, ownership evidence, closure routes, products, inventory, categories, simulated payments, store deletion, Telegram link routes, business-profile deletion, administrator and customer routes. `e2e/seller-gateway.spec.ts` checks both lists.

## 4. Tests

Results of every run are in §7.

New automated coverage:

| Area | Tests |
|---|---|
| FR-ONB-011 and identity preservation | `TelegramSellerVerificationIntegrationTest` (6) |
| Notices, account facts, password confirmation from the Mini App | `SellerAppAccountSecurityIntegrationTest` (4) |
| Link check, idempotent creation, concurrent quota, cross-seller 404, publication refused for a draft, pause refused | `SellerAppStoreIntegrationTest` (5) |
| Test-bot participant filter and webhook limit | `TelegramTestBotModeIntegrationTest` (2) |
| Gateway allowlist | `seller-gateway.spec.ts` (new route-group test) |
| Seller Mini App | `App.test.tsx` (updated) and `stores.test.tsx` (10): creation with link check, double tap and lost answer; readiness states; store switching with a late answer; forgetting the store on sign-out; password confirmation (wrong, then right); no password; draft sharing off; published sharing with local QR; two Telegram accounts explained; existing verified account |
| Telegram links | `links.test.ts` |
| Visual | 11 new Mini App screen states in the layout, focus, axe and nine-viewport checks; 12 Linux screenshot baselines (10 new, 2 changed home images), each inspected |

## 5. Acceptance criteria

Status values: PASS (checked with evidence), PARTIAL, FAIL, BLOCKED, NOT RUN, N/A.

### 5.1 IMP-018 criteria, reconciled with RD-N01 to RD-N07

| ID | Criterion | Requirement | Evidence | Status | Remaining |
|---|---|---|---|---|---|
| AC-014B-01 | Store creation within quota, idempotent, over-quota message | FR-STORE-001, PAC-STORE-001 | `SellerAppStoreIntegrationTest`, `stores.test.tsx` | PASS (automated) | Device row 3 |
| AC-014B-02 | Guided setup saves, resumes, keeps data after failure; checklist reflects steps | FR-STORE-023 | Server-derived checklist; per-section forms keep input on failure (`useAction`) | PARTIAL | No end-to-end browser journey against the real backend for every section; device rows 5–7 |
| AC-014B-03 | Payment changes need a recent password check; no-password sellers led to set one; ownership review applies | PAC-AUTH-017, FR-PAY-005 | `SellerAppAccountSecurityIntegrationTest`, `stores.test.tsx` | PASS (automated) | Device rows 14–15 |
| AC-014B-04 | Recovery email set and confirmed in the app; publication refused without it | FR-AUTH-023, PAC-STORE-012 | Existing email-code tests; checklist item `RECOVERY_EMAIL` | PARTIAL | Code entry tested only in unit tests; device rows 11–12 |
| AC-014B-05 | Telegram seller is Telegram-verified without a deep link | FR-ONB-011 | `TelegramSellerVerificationIntegrationTest` | PASS (automated) | Device rows 1–2 |
| AC-014B-06 | Phone verification and submission from the app on real clients | FR-ONB-001, RD-N02 | Messaging mode implemented and tested in the backend | BLOCKED | Needs an owner-confirmed live session (OI-082) |
| AC-014B-07 | Only owned stores; another seller's id returns nothing; selection forgotten on sign-out and unlink | FR-STORE, KPI-010 | `SellerAppStoreIntegrationTest` (404), `stores.test.tsx` (sign-out) | PASS (automated) | Unlink exists only on the website, which does not share the Mini App's storage; device row 9 |
| AC-014B-08 | Every new gateway route allowlisted and tested; website-only and admin routes closed | ADR-036 | `seller-gateway.spec.ts` (isolated QA: customer suite 43 passed; full run 338 passed) | PASS (automated) | Live tunnel not exercised |
| AC-014B-09 | AGENTS.md §14a for every new screen | IM3 UI DoD | Visual suite (310 passed), cross-browser stubbed (574 passed), unit tests, 43 of 43 Linux screenshots | PASS (automated) | Native Khmer review (OI-055); Safari, VoiceOver and devices not executed |
| AC-014B-10 | Closed gates explained without internal ids; never publishes while closed | FR-STORE-009, OI-019 | Readiness view and test; server refuses (`SellerAppStoreIntegrationTest`) | PASS (automated) | Device row 20 |
| AC-014B-11 | Pause and resume with the website's rules | FR-STORE lifecycle | Same server operations; pause refused for a draft (test) | PARTIAL | Pause and resume of a published store not exercised from the Mini App (no publishable fixture while OI-019 is open) |
| AC-014B-12 | Full regression with real numbers | — | §7 | PARTIAL | Cross-browser real-backend run had 2 first-run failures in Firefox desktop, not reproduced in 3 targeted reruns each (§7.2); CI on the final commit in the completion report |
| AC-014B-13 | Device rows recorded, Android included, or listed as open | OI-076 | PDV2-021 §6.4c prepared | NOT RUN | Owner session |

### 5.2 Supplementary criteria (PROMPT-014B §18)

| Criterion | Evidence | Status |
|---|---|---|
| FR-ONB-011 implemented | AC-014B-05 | PASS (automated) |
| Existing verified identity preserved | `TelegramSellerVerificationIntegrationTest` (different identity kept, audited) | PASS (automated) |
| Secure first password | Existing enrolment rules (fresh sign-in, policy); form with repeat check (`stores.test.tsx`) | PASS (automated) |
| Recovery email workflow | AC-014B-04 | PARTIAL |
| Authorized security notices | `SellerAppAccountSecurityIntegrationTest` (only verified chat, once; refused without destination; no password in payload) | PASS (automated); live delivery NOT RUN |
| Draft store creation in Telegram | AC-014B-01 | PASS (automated) |
| Resumable guided setup | AC-014B-02 | PARTIAL |
| Store switching | `stores.test.tsx` | PASS (automated) |
| Tenant isolation | `SellerAppStoreIntegrationTest` | PASS (automated) |
| Business profile and verification | Existing service tests; Mini App form | PARTIAL (no Mini App journey test against the backend) |
| Isolated bot messaging | `TelegramTestBotModeIntegrationTest`; script checked with a local capture server | PARTIAL (no live webhook) |
| Secure payment configuration | AC-014B-03; S-1 regression in `PaymentReviewAndAdminIntegrationTest` (since `d5fe031`, run in the full suite §7) | PASS (automated) |
| Delivery and pickup | Existing fulfillment service tests; Mini App form | PARTIAL (device rows 18) |
| Store policy management | Existing policy tests; Mini App form | PARTIAL |
| Publication readiness | AC-014B-10 | PASS (automated) |
| Publication-gated sharing | `stores.test.tsx` (draft off, published on) | PASS (automated); published device check NOT RUN |
| Pause and resume | AC-014B-11 | PARTIAL |
| Gateway restrictions | AC-014B-08 | PASS (automated) |
| English and Khmer | Every key present in both (merged resources; unit and visual runs in both) | PASS (automated); Khmer provisional (OI-055) |
| Responsive and accessible | Visual suite (layout, focus, axe, nine viewports), Firefox and WebKit stubbed checks | PASS (automated); devices NOT RUN |
| Seller website compatibility | Unchanged website code; full Chromium run 338 passed; Firefox/WebKit §7.2 | PASS (Chromium); PARTIAL (Firefox, §7.2) |
| No customer or administrator regression | Full Chromium run; customer suite; cross-browser §7.2 | PASS (Chromium); PARTIAL (Firefox, §7.2) |
| Development data preserved | §8 | PASS |

## 6. Security self-review (not independent, OI-080)

| Topic | Finding |
|---|---|
| Identity | Telegram verification is recorded only from server-validated launch data; it never sets phone, business, payment or approval state |
| Notification routing | Notices go only to the chat of the seller's verified, active bot link; a newly linked sign-in identity never becomes a destination |
| Store ids from the client | Used only to address requests; the server checks ownership (404 for others); the remembered id is validated as a UUID and ignored when not in the seller's list |
| Sensitive changes | Payment changes keep the server's recent-authentication rule; the dialog never stores the password; cancelling changes nothing |
| Links | Only `https://t.me/<bot>` links with one start value are opened or shared (no open redirect); QR codes are made on the device from that link only |
| Gateway | No prefix forwarding; UUID-only store paths; webhook route exists only in messaging mode |
| Test bot | Token and webhook secret read from git-ignored files and passed to `curl` on standard input, never on the command line or in output |
| Session policy | Unchanged: sign-out ends the Mini App session in use; earlier launches end after 30 minutes idle (ADR-035). Remains in OI-080's review scope |

## 7. Verification results (2026-12-21, on this branch)

| Check | Command | Result |
|---|---|---|
| Unit tests (all frontend packages) | `pnpm vitest run` | **381 passed**, 31 files (Seller Mini App 22) |
| Types, lint, formatting | `pnpm typecheck`, `pnpm lint`, `pnpm format:check` | Pass (0 lint problems) |
| Production builds and bundle separation | `pnpm build`, `pnpm check:bundles` | Pass |
| Backend (JUnit, Testcontainers) | `./mvnw -B verify` | **217 passed, 0 failed, 0 errors, 0 skipped** (includes the S-1 test) |
| API contract | `pnpm contract:validate`, `contract:check-types` | Valid; 222 operations, 222 catalog rows, 91 implemented; generated types current |
| Visual, Chromium, stubbed (layout, focus, axe, nine viewports) | `scripts/qa.sh visual` | **310 passed, 0 failed**, 272 skipped by design |
| Linux screenshots (Playwright 1.66.0 container) | §7.1 | **43 of 43 match** after inspection |
| Customer, gateway and seller gateway suites | `scripts/qa.sh customer` | **43 passed, 0 failed**, 17 skipped |
| Full browser run, real backend, Chromium | `scripts/qa.sh all` | **338 passed, 0 failed, 0 flaky**, 492 skipped |
| Cross-browser, stubbed (Firefox and WebKit, desktop and phone) | `frontend/e2e/cross-browser/run.sh stub` | **574 passed, 0 failed**, 270 skipped |
| Cross-browser, real backend | `frontend/e2e/cross-browser/run.sh real` | **2 failed** of 175 run, §7.2 |
| Secret scan of every staged diff | gitleaks 8.30.1 | No leaks |
| Known vulnerabilities | `pnpm audit`; OSV-Scanner 2.8.0 (453 frontend, 108 backend packages) | None found |

**Remote CI.** Run 50843933523 on `83a57f9` (push to `main`): security, backend and API contract **passed**; frontend **failed** at `pnpm format:check` (one unformatted line in `apps/seller-miniapp/src/App.tsx`, edited after the last local formatting run); end-to-end therefore **skipped**; nine-viewport sweep skipped (nightly or manual). Fixed in the following commit (formatting only); its CI result is in the completion report.

`qa.sh` clears every `TELECART_` variable it inherits, so `TELECART_E2E_BROWSERS` given to it has no effect: the full run above is Chromium only. Firefox and WebKit were run with the container runner.

### 7.1 Screenshots

The first comparison: 31 existing baselines matched; the two seller-app home baselines differed (intended: Home is now the store dashboard). Inspecting the 10 new images found two defects, fixed before adoption: the tab bar offered "Store settings" before any store existed, and it partly covered the main button on task screens. The tab bar now appears only on Home, Store and Account, with the Store tab only once a store exists (two unit tests). The regenerated images were inspected and the final comparison without updates passed 43 of 43.

### 7.2 Cross-browser, real backend (PROMPT-013.2 intermittent failures revisited)

| Phase | First run |
|---|---|
| Chromium customer suite (runner set-up) | 43 passed |
| Firefox and WebKit desktop: smoke, identity, stores, catalogue, acceptance | 71 passed, **1 failed**, 4 skipped |
| Firefox and WebKit phone: identity, stores, catalogue | 22 passed, 2 skipped |
| Short confirmation windows (password and code asked again) | 14 passed, **1 failed** |

| Failure (first run) | Observation | Targeted rerun | Classification |
|---|---|---|---|
| Firefox desktop, `identity.spec.ts` password reset by email link | The reset page stayed on "Loading…" for 30 s: a request to the backend never answered | 3 of 3 passed (`--repeat-each=3`, fresh stack) | Intermittent, not reproduced; timing or infrastructure suspected (stalled request through the container's API proxy); cause **not proven** |
| Firefox desktop, `sensitive.spec.ts` administrator restricts a seller | After "Restrict" every control stayed disabled (request in flight) beyond the 5 s focus check; the code question never appeared | 3 of 3 passed (one `--repeat-each=3` run whose first repetition passed, plus two single runs with fresh administrators). Repetitions 2 and 3 of the repeat run failed waiting for the first-sign-in setup key: the administrator is created once per run, so a repeat cannot enrol again. That is a limit of the rerun method, not the original failure | Intermittent, not reproduced; same signature as above; cause **not proven** |

Both match the PROMPT-013.2 record (DESIGN_SYSTEM_V2_IMPLEMENTATION_RECORD §9: "server calls through the container proxy never answered"). Neither test touches code changed in PROMPT-014B; both passed in WebKit in the same run. The backend log of the run has no error or warning, but it does not log individual requests, so it cannot show whether the stuck requests arrived. **A passing rerun does not erase these failures.** No test or assertion was changed. They are not treated as PROMPT-014B product defects, but they stay open as known intermittent failures of the real-backend Firefox runs; finding the cause needs request logging on the backend or proxy during a failing run.

## 8. Environments

- The owner's development stack (`telecart-postgres-1`, `telecart-mailpit-1`, `telecart-seller-gateway-1`) and its data were not used, reset or changed. Browser suites ran in the isolated `telecart-qa` project, which is removed after each run.
- The isolated seller test environment stayed **stopped** with its volume and `.seller-test/` kept; no tunnel, no webhook, no bot message.

## 9. Owner testing instructions

See PDV2-021 §6.4a steps 1 to 3 and the checklist §6.4c.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-21 | PROMPT-014B | Initial record. |
| 1.0.1 | 2026-12-22 | TASK-014B.1 | Note that batch G screens were replaced by PROMPT-014B.1 (IMP-020). |
