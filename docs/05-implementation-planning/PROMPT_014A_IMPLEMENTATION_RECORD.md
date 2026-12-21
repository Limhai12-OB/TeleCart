# TeleCart — PROMPT-014A Implementation Record: Backend and Secure Telegram Seller Identity Foundation

| Attribute | Value |
|---|---|
| Document ID | IMP-016 |
| Version | 1.2.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-21 |
| Task | TASK-014A (PROMPT-014A) — Revised Roadmap Stage 7 Part A, waves 1 to 3 of PDV2-021 |
| Related documents | [Seller Mini App Readiness (PDV2-021)](../07-product-design-v2/SELLER_MINI_APP_READINESS.md), [Requirements Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) (RD-M01 to RD-M10), [Acceptance reconciliation](../handover/ACCEPTANCE_RECONCILIATION.md), [Checkpoint TC-GOV-009](../handover/PROMPT_014A_CHECKPOINT.md), [OpenAPI](../04-technical-design/contracts/telecart-api-v1.openapi.yaml), [Endpoint catalog](../04-technical-design/API_ENDPOINT_CATALOG.md), [ADR-033 to ADR-036](../04-technical-design/ARCHITECTURE_DECISION_RECORDS.md), [Risks](../00-discovery/RISKS_AND_ASSUMPTIONS.md) |

Nothing here is declared accepted. Acceptance is the product owner's decision. The Seller Mini App was first run in real Telegram clients (iOS and Desktop) by the owner on 2026-12-21: sign-in, registration, linking and sign-out were observed to work ([IMP-017](TELEGRAM_SELLER_VERIFICATION_RECORD.md), §11 below). Android, the remaining device checks and the independent security review are open.

## 1. Scope delivered

| Batch | Commit | Content |
|---|---|---|
| A | `0c55ae6` | Recovery email publication gate (D-13), `Idempotency-Key` for variant creation (D-16), product names and option values in stock history (D-17), photo reference in stock lists (D-18), options saved in one step (D-15), quick product (D-14) |
| B | `f4140e0` | Migration `V202612210001`; Telegram seller sign-in and registration; linking an existing account with password proof; Mini App sessions (separate credential type); realm separation; first password; email codes; unlinking; policy-version idempotency fix in the website client |
| 0 | `a234b3a` | Owner decisions Q1–Q10 recorded as RD-M01..RD-M10; milestone acceptance table (TC-GOV-007 §9) |
| C | `d2940bc`, `3429828`, `3e3e25d` | `frontend/apps/seller-miniapp` shell; seller start-value allowlist; TeleCart blue bottom button; seller-only gateway; gateway boundary tests; bundle separation check; dev scripts and port 3003; device procedure |

Out of scope and not started: checkout, orders, payments, fulfillment, analytics, deferred administration, store, catalog and photo screens in the seller app (PROMPT-014B), legal gates, publishing real stores, any change to the TeleCart bot, menu, webhook or Main Mini App.

## 2. PDV2-021 dispositions (D-01 to D-24)

| ID | Disposition | Where |
|---|---|---|
| D-01 | **Done.** Telegram sign-in for sellers with server-side launch data validation, shared replay receipts | `identity/seller/TelegramSellerAuthService.start`, `identity/telegram/TelegramLaunches` |
| D-02 | **Done.** Separate one-to-one sign-in link (`seller_telegram_auth_link`), never derived from verification or bot links (RD-M01, RD-M02) | Migration; `insertLink` with partial unique indexes |
| D-03 | **Partly done.** Linking with the account's password is implemented. Starting the link from the website is deferred to PROMPT-014B | `linkSellerAccountWithTelegram` |
| D-04 | **Done.** Six-digit single-use email codes for the Mini App; the website link flow stays (RD-M07) | `identity/seller/RecoveryEmailCodes` |
| D-05 | **Done.** First username and password from a fresh Telegram sign-in (RD-M04); password reset skips accounts without a password | `enrolSellerPassword`, `SellerAuthService` |
| D-06 | **Done.** Bearer requests on seller paths resolve only Mini App sessions; customer tokens and website cookie secrets are refused | `IdentityAuthenticationFilter`, `SessionStore.resolveMiniApp` |
| D-07 | **Done.** Telegram sign-in never counts as recent authentication; linking with a password does | `SessionStore.createMiniApp(recentlyAuthenticated)` |
| D-08 | **Done.** `credential_type = MINI_APP`: 30 minutes idle, 24 hours maximum (database checks); idle expiry ends the session instead of locking it; the session list shows `kind` | Migration; `SessionInfo.kind` |
| D-09, D-10, D-12 | **Reused, unchanged.** Store creation, configuration and readiness work with the seller app credential (tested for store creation). Screens: PROMPT-014B | `TelegramSellerIdentityIntegrationTest` |
| D-11 | **Reused.** The server lists only owned stores; the seller app shows that list. Store switching screens: PROMPT-014B | Home screen |
| D-13 | **Done** (RD-M05) | `StoreLifecycleService` checklist item `RECOVERY_EMAIL` |
| D-14 | **Done** (RD-M08) | `createQuickProduct` |
| D-15 | **Done** | `configureVariants` |
| D-16 | **Done** (RD-M06); website client sends the key and reuses it after a lost answer | `createVariant`, `client.ts` |
| D-17, D-18 | **Done** | `InventoryViews` |
| D-19 | **Unchanged.** D-14 and D-15 go through the existing stock service | — |
| D-20 | **Shell done.** `apps/seller-miniapp`; BotFather registration is the owner's step (RD-M09) | `frontend/apps/seller-miniapp` |
| D-21 | **Unchanged.** "Open in seller app" buttons: later | — |
| D-22 | **Done.** Allowlist `home`, `account`; unknown, long, malformed or customer values open Home; a start value never grants access | `packages/telegram/src/seller.ts` |
| D-23 | **Done.** Seller-only gateway, separate from the unchanged customer gateway | `infrastructure/telegram/seller.Caddyfile` |
| D-24 | **Prepared, not executed.** PDV2-021 §6.4a | — |

## 3. Data model (migration `V202612210001__telegram_seller_identity.sql`)

- `seller_account`: username, password hash, password date and recovery email may be empty for Telegram-first accounts; `created_via` (`WEBSITE` or `TELEGRAM`). Database checks: the four password credentials are all set or all empty; website accounts always have a password; a verified email needs an address.
- New `seller_telegram_auth_link` (`ACTIVE` or `UNLINKED`, `REGISTRATION` or `PASSWORD_PROOF`): at most one active link per seller and per Telegram user (partial unique indexes).
- `auth_session`: `credential_type` (`COOKIE` or `MINI_APP`) and `telegram_auth_link_id`. A Mini App session must be a seller session with a link, no device, at most 24 hours and at most 30 minutes idle; a cookie session has no link.
- New `telegram_enrolment_ticket` (hash only, at most 15 minutes, single use).
- `one_time_token` purpose `EMAIL_CODE`.
- Non-destructive. Tested on an empty database and as an upgrade of a populated database at the previous version (`TelegramSellerIdentityUpgradeIntegrationTest`, own container). **Not applied to the owner's development database**: it applies at the next backend restart.

## 4. API (contract and catalog updated; 221 operations, 90 implemented)

| Operation | Method and path | Authentication |
|---|---|---|
| `startSellerAppSession` | `POST /seller/telegram-auth/sessions` | Launch data only. `200 NOT_LINKED` with an enrolment ticket, or `201 SIGNED_IN` |
| `registerSellerWithTelegram` | `POST /seller/telegram-auth/registrations` | Enrolment ticket and accepted terms version |
| `linkSellerAccountWithTelegram` | `POST /seller/telegram-auth/account-links` | Enrolment ticket, username and password |
| `endSellerAppSession` | `DELETE /seller/telegram-auth/session` | Seller app credential |
| `getSellerIdentity` | `GET /seller/account/identity` | Seller (either credential) |
| `getTelegramSignIn`, `unlinkTelegramSignIn` | `GET`, `DELETE /seller/account/telegram-sign-in` | Seller; removal needs a recent password confirmation |
| `enrolSellerPassword` | `POST /seller/account/password-enrolment` | Seller app credential created within 10 minutes |
| `setRecoveryEmailWithCode`, `sendRecoveryEmailCode`, `confirmRecoveryEmailCode` | `PUT .../recovery-email/code-delivery`, `POST .../codes`, `POST .../code-confirmation` | Seller; replacing an existing email needs a recent password confirmation |
| `configureVariants`, `createQuickProduct` | Batch A catalog operations | Seller |

The seller app credential is accepted as an alternative on 124 existing seller operations (security scheme `sellerAppBearer`).

## 5. Security model

- **Launch data** is validated on the server (signature, age, replay receipt shared with the customer app). Raw launch data and credentials are never logged.
- **Realms.** On seller paths a `Bearer` header selects Mini App sessions only and the cookie is ignored. Mini App credentials are refused on customer and administrator paths. Customer tokens and website session secrets are refused as seller credentials.
- **CSRF.** Exempt only for bearer requests **without any cookie** and for the three anonymous sign-in POSTs. Bearer responses never receive a CSRF cookie. The seller gateway removes `Cookie` and `Set-Cookie`, and the app sends requests with `credentials: 'omit'`.
- **Storage.** The seller app credential exists only in JavaScript memory: never in `localStorage`, `sessionStorage`, cookies or the URL (unit-tested).
- **No account merging.** Linking needs the account's password; existing verification and bot links never become sign-in links. The enrolment ticket is spent only after the password is proven, and a concurrent second attempt fails.
- **Sensitive operations** need a recent password confirmation; a Telegram sign-in never provides it.
- **Throttles:** Telegram sign-in per IP, registration per IP, password sign-in throttles for linking, password enrolment 5 per 15 minutes, email codes 3 sends and 10 confirmations per 15 minutes, 5 attempts per code.
- **Link state** is checked on every request; unlinking, lockdown and deactivation end Mini App sessions.
- **Gateway.** Seller route allowlist with methods; website-only, customer, administrator, webhook and management routes return 404; ambiguous paths return 400; request bodies are bounded (32 KB sign-in, 16 KB account, 256 KB store JSON, 11 MB store uploads); no access log; loopback only; no tunnel.

### 5.1 Security self-review (not independent)

This review was done by the same agent that wrote the code. **It is not an independent review.** An independent security review remains a mandatory gate before any release or public tunnel beyond owner-controlled testing (OI-080).

Checked: every item in §5, with tests for realm separation, cookie and CSRF behaviour, replay, forged, old and foreign launch data, ticket reuse, concurrent registrations and links, expiry, sign-out, unlinking and relinking, last sign-in method, first password, email codes and gateway boundaries. Two real defects were found and fixed: in Batch B, bearer responses received a CSRF cookie, which would have made the next request lose its CSRF exemption; in Batch C, switching between the two first-entry choices submitted a form (found by inspecting the new screenshots; a Chromium check now guards it).

Residual risks (recorded in the risk register as RISK-057, OI-080 and OI-081):

1. Linking and first-password notifications go only to a verified email. A Telegram-first seller without an email gets no notice (no bot notification yet, OI-081).
2. Email code digests could be guessed offline if the database leaked; the 10-minute life and 5-attempt limit reduce this.
3. Reloading the Mini App cannot sign in again because launch data is accepted once; the seller must reopen the app (OI-060). Replay protection is not weakened.
4. Removing the bot notification link (`DELETE /seller/telegram-link`) does not need a recent password, by design (separate concept, RD-M02). Removing the sign-in link does. The website screen for removing the sign-in link is deferred to PROMPT-014B.
5. A crash between storing a file and committing the database can leave an unreferenced file (best-effort clean-up).
6. Seller Mini App behaviour in Telegram Android is unverified; on iOS and Desktop only the checks in PDV2-021 §6.4b marked "Owner" were observed (§11).

## 6. Seller Mini App (Batch C)

| State | Screen |
|---|---|
| Opened outside Telegram | "Open this app from Telegram"; no request is sent |
| Checking | Loading indicator |
| Not linked | "Sell with TeleCart": create an account (terms box) or connect an existing one (username and password) |
| Signed in | Home: account name, owned stores with their real status, password and recovery email state, the email gate note; Account: language, sign-out |
| Expired, refused or replayed | "Your session has ended": close and reopen from Telegram |
| No connection | Retry (only when the request did not reach the server) |
| Locked | Contact support |
| Signed out | Close and reopen to sign in |

No placeholder figures. Telegram's back button on inner screens, the bottom button only on the first-entry task screen (TeleCart blue), Telegram theme with contrast checks, safe areas and viewport variables from the shared customer layout, English and provisional Khmer (not linguistically reviewed).

Structure: `src/main.tsx` (Telegram start), `bootstrap.tsx`, `api.ts` (memory-only credential, cookie-free client), `session.tsx` and `sessionContext.ts` (state machine; one request per launch), `App.tsx` (screens), `locales.ts`, `app.css`. Dev: `scripts/dev.sh frontend seller-app` (http://localhost:3003), `scripts/dev.sh seller-gateway-up` (http://127.0.0.1:3200).

## 7. Tests

| Area | Tests |
|---|---|
| Backend identity | `TelegramSellerIdentityIntegrationTest` (12 scenarios), `TelegramSellerIdentityUpgradeIntegrationTest`, AC-T008-039/041/043/061 additions, policy idempotency additions in `StoreManagementIntegrationTest` |
| Backend catalog | `VariantIdempotencyIntegrationTest`, `CatalogCompositesIntegrationTest`, `DisclosureAndPublicationIntegrationTest` additions |
| Frontend unit | Seller app (10), seller start values and button colours (4), `createVariant` key reuse |
| Gateway | `e2e/seller-gateway.spec.ts` (7); `e2e/gateway.spec.ts` unchanged and passing |
| Visual | Six seller app screens in layout, focus, axe and the nine-viewport sweep; five Linux screenshot baselines (inspected); the link screen fails if switching submits a form |
| Build | `pnpm check:bundles` |

Final verification results: §9.

## 8. Limitations and dependencies for PROMPT-014B

- Store, catalog, quick product and photo screens in the seller app; store switching; website screen for removing Telegram sign-in; starting a link from the website (D-03).
- Photo screens wait for the device results of PDV2-021 §6 (OI-076).
- ~~An isolated device stack with the test bot's token is needed before the device session~~ Done in PROMPT-014A.1 and used in PROMPT-014A.2 (§10, §11). Proposed PROMPT-014B scope: [IMP-018](PROMPT_014B_SCOPE.md).
- Bot notification for linking and first password (residual risk 1).
- Independent security review before release.
- Khmer review (OI-055), approved terms before real seller onboarding (OI-057, RD-M10).

## 9. Final verification (2026-12-21)

Executed locally on 2026-12-21. Nothing was skipped except where stated.

| Check | Result |
|---|---|
| Backend `./mvnw verify` (unit, integration, architecture, migration, contract conformance) | **First run: 199 of 200 passed**; `Im2ToIm3UpgradeIntegrationTest` failed because it asserted the latest migration version. Pinned to its own IM2→IM3 target (the new migration has its own upgrade test). **Rerun: 200 passed, 0 failures, 0 errors, 0 skipped** |
| Isolated QA `all` (`telecart-qa` stack, real backend) | **First run: 294 passed, 7 failed, 417 skipped.** Six catalog acceptance tests created variants without the `Idempotency-Key` now required (D-16; test helper fixed); one seller gateway body-limit check depended on timing (now exercised with a valid credential). **Rerun: 301 passed, 0 failed, 417 skipped** (skips: project-scoped duplicates, Linux-only screenshots, opt-in suites) |
| Isolated QA `visual` (layout, nine viewports, focus, axe) | 265 passed, 0 failed, 225 skipped |
| Linux screenshots (Playwright container) | 33 passed: 28 existing baselines unchanged, 5 new seller app baselines inspected and added |
| Firefox and WebKit (Playwright builds, container; not Safari) on the seller app screens | 72 passed, 0 failed, 58 skipped |
| Frontend types, lint, format | Pass |
| Frontend unit tests | 365 passed (29 files) |
| Builds of the four apps; `check:bundles` | Pass |
| Contract (`redocly`, catalog consistency, generated types) | Valid; 221 operations, 221 rows, 90 implemented; types up to date |
| gitleaks (git history) | No leaks (138 commits). Working-tree scan: findings only in git-ignored local files (`.env`, `.qa/`, `test-results/`) and the allowlisted synthetic `Idempotency-Key` example |
| OSV (frontend lockfile) | No issues (453 packages). Backend dependencies unchanged since TASK-013.2 and not rescanned |
| `pnpm audit --audit-level high` | No known vulnerabilities |
| Real Telegram clients | **Not executed** (PDV2-021 §6.4a) |
| Owner's development database | Untouched; `V202612210001` is applied at the next backend restart |

## 10. PROMPT-014A.1 — Isolated Telegram seller testing environment

**Owner-reported state (2026-12-21, recorded, not re-verified by the agent except where noted):** `main` at `91123dd` with a clean tree; the updated backend starts; Flyway applied `V202612210001` to the development database; PostgreSQL and Mailpit healthy; the Seller Mini App runs on 3003 and the seller gateway on 3200 (agent check: HTTP 200 on 3200 and backend health 200); both addresses show the outside-Telegram notice. **No real Telegram authentication has been executed.**

**Delivered:** `scripts/seller-test.sh` (also `scripts/dev.sh seller-test …`), `scripts/seller-test-seed.mjs`, `scripts/seller-test-isolation.mjs`, compose service `seller-tunnel` (profile `telegram-seller-tunnel`, never started by default), `.seller-test/` git-ignored. Architecture, ports and owner steps: [PDV2-021](../07-product-design-v2/SELLER_MINI_APP_READINESS.md) §6.4a; device checklist §6.4b (all pending). No product code changed.

**Verification (local):**

| Check | Result |
|---|---|
| `setup`, `up`, `status` | Database, Mailpit, backend (readiness UP) and gateway (HTTP 200) healthy on the isolated ports; tunnel closed |
| `seed` | Synthetic website seller with verified email and draft store created through the API; credentials only in the git-ignored file |
| Launch data signed by the development bot, sent to the isolated gateway | Refused: 401 `TELEGRAM_INIT_DATA_INVALID` |
| Launch data signed by the environment's own bot | Accepted: 200 `NOT_LINKED` |
| `e2e/seller-gateway.spec.ts` against the isolated gateway | 7 passed (routes, admin and website-only routes closed, cookies stripped, body limits, replay refused) |
| Guard: development bot token configured as test bot | `up` refuses |
| Guard: tunnel without `--confirmed`, and without a test bot | Refused; no tunnel opened |
| Guard: `reset` without its flag | Refused |
| Development database (read-only counts before and after) | Unchanged: 34 sellers, 1 store, 84 sessions, last migration `202612210001`; the synthetic seller is absent |
| Restart (`down`, `up`) | Synthetic seller still present |
| Owner's services | Development backend and seller gateway 3200 still answering |

Not run: anything in Telegram, BotFather or a public tunnel (owner confirmation required). The full PROMPT-014A regression suite was not repeated: no product code changed.

## 11. PROMPT-014A.2 — Real Telegram verification closure

Full record: [IMP-017](TELEGRAM_SELLER_VERIFICATION_RECORD.md).

| Item | Result | Evidence type |
|---|---|---|
| Registration, automatic return sign-in, close and reopen, sign-out and sign-in again, Khmer and English switching, linking the synthetic website seller with its password, account separation between two Telegram accounts (iOS and Desktop) | Observed to work | Owner-observed |
| Both Telegram identities resolve to their intended sellers; no duplicate accounts; store ownership, password and verified email kept; no cross-account data; audit events for registration, sign-in, linking and sign-out present, chain linkage intact | Pass | Agent-verified (read-only queries) |
| Link alert to the verified email | Delivered | Agent-verified (isolated Mailpit) |
| Wrong password while linking, realm separation, replay, expiry, concurrent links | Covered | Automated (§7, §9), not re-run |
| Development database, `.env`, development bot | Unchanged | Agent-verified |
| Android, invalid launch data, reload, idle end, theme, back, safe areas, bottom button, start values | Not tested | — |
| Independent security review | Not done (OI-080) | — |

Observation for OI-080: sign-out ends only the Mini App session in use; sessions from earlier launches end after 30 minutes idle (ADR-035, IMP-017 §3.3).

Environment after the session: tunnel closed, isolated environment stopped gracefully, data, configuration and bot credentials kept.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-21 | TASK-014A | Initial record. |
| 1.1.0 | 2026-12-21 | TASK-014A.1 | §10 isolated Telegram seller testing environment. |
| 1.2.0 | 2026-12-21 | TASK-014A.2 | §11 real Telegram verification closure; header and residual risk 6 updated. |
