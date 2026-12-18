# TeleCart — IM2 Implementation Record

| Attribute | Value |
|---|---|
| Document ID | IMP-007 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-18 |
| Task | TASK-008 (PROMPT-008) — IM2 seller onboarding, Telegram linking, stores and store configuration |
| Related documents | [Implementation Roadmap](IMPLEMENTATION_ROADMAP.md), [Requirements Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) (RD-J01 to RD-J10), [Security Architecture](../04-technical-design/SECURITY_ARCHITECTURE.md), [API Endpoint Catalog](../04-technical-design/API_ENDPOINT_CATALOG.md), [Risks and Assumptions](../00-discovery/RISKS_AND_ASSUMPTIONS.md) |

---

## 1. Scope delivered

| Area | Delivered | Not delivered (reason) |
|---|---|---|
| Seller verification (SM-01) | Telegram identity proven through bot deep links and the secret-protected webhook; phone verification behind a provider boundary; submission, administrator review (approve/reject with reason, MFA step-up), resubmission, revocation | Real phone verification (no approved method or provider: TOD-09, OI-004). Seller business profile (no approved requirement) |
| Telegram | Verification and notification linking, unlinking, block detection, update de-duplication, bot replies through the outbox (delivery off by default) | Live verification with the development bot (owner action, §6) |
| Private storage | Local filesystem storage outside the repository; content sniffing; image re-encoding; 5 MB images, 10 MB evidence; 5-minute administrator-bound evidence links | Malware scanning (`scan_status = NOT_SCANNED`, OI-064); S3 (cloud postponed) |
| Stores | Creation (3-store default quota, audited overrides, serialized against races), profile, branding, slugs (reserved names, 90-day redirect, never reused), Telegram store links, closure of drafts | Currency change (no contract operation; immutable after creation) |
| Payment settings | KHQR, bank transfer, cash on delivery/pickup; online details encrypted, every change flagged for manual ownership review (TOD-07) with evidence; other sessions revoked and email notice; VERIFY / KEEP_DISABLED / REVERT | Payment processing of any kind (out of scope) |
| Fulfillment and policies | Delivery zones (exact money, KHR whole riel), pickup, versioned insert-only policies | — |
| Lifecycle (SM-02) | Checklist, publish/pause/resume guards, seller closure, administrator suspend/reinstate/restore-to-paused | Publication succeeds only after IM3 (ACTIVE_PRODUCT) and OI-019 (disclosures); closure finalization (IM5 obligations) and cancellation (OI-047) fail closed |
| Customer Mini App | Public store page from `/s/<slug>` and `startapp=<slug>`; paused/not-ordering notices; policies | Ordering (IM3+) |

## 2. Security decisions (Checkpoint J)

- **Suspicious payment-change triggers (TD-018 §3.1, RD-J01):** (1) change within 24 h of a password reset or new-device login — the password part is evaluated as `RECENT_PASSWORD_CHANGE` (password change or reset; reset and change are not distinguished in IM1 data); the new-device part is not evaluated; (2) account holder name changed — `ACCOUNT_HOLDER_CHANGED`; (3) more than 2 changes in 7 days — `FREQUENT_CHANGES`; (4) change while unverified online orders are open — not evaluable before orders exist. Every online detail change is additionally flagged `OWNERSHIP_VERIFICATION_REQUIRED`.
- **MFA (RD-J05):** challenge 5 min and step-up 5 min (configuration); enrolment session 10 min unchanged.
- **Evidence (RD-J02, RD-J03):** links valid 5 minutes, bound to the issuing administrator and the object, served only with that administrator's session, as downloads with `nosniff`, `no-store` and a sandbox CSP; every view, link and download audited.
- **Administrator lifecycle (RD-J06):** deferred to IM8; two active administrators required before the pilot.

## 3. Implementation notes

- **Migration** `V202612190001__seller_store_foundation.sql` (forward-only): 17 tables, FORCE row-level security on all store-scoped tables (`store` also visible to its owner through `app.seller_id`), two read-only SECURITY DEFINER resolvers for anonymous store and media look-ups (ADR-031), store quota setting. Recorded deviations from TD-011: `stored_object` tenant uniqueness and image dimensions; `delivery_zone.estimated_period`; `payment_method_config.verified_history_id`; `payment_config_review.config_id` and `evidence_object_ids`.
- **Tenant context:** `TenantTransactions.inStore/inSellerScope/inPlatformScope` set transaction-local settings; `StoreAccess` uses the real `StoreOwnershipAdapter`; refusals are indistinguishable from missing stores (404).
- **Contract:** five operations added because approved flows cannot work without them — `getPublicMedia`, `getStoreMedia`, `uploadPaymentOwnershipEvidence`, `getPaymentConfigurationReview`, `downloadEvidenceFile` — plus optional fields (`Store.defaultLanguage`, `Store.telegramLink`, `ChecklistItem.blockedBy`, policy texts on `PolicyVersion`, `VerificationSubmission.username/rejectionReason`, `PaymentConfigReview.detail`) and queue filters. 203 operations; 77 implemented. Inconsistency reported, not changed: the phone operations are marked conditional (`x-telecart.conditional`) but `SellerAccount` carries no version.
- **Gateway:** adds only `GET /api/v1/public/stores/<slug>[/policies]`, `GET /api/v1/public/media/<uuid>` (validated patterns) and `POST /api/v1/integrations/telegram/webhook`; seller, administrator and evidence routes stay closed.

## 4. Verification

| Suite | Result |
|---|---|
| Backend (Testcontainers PostgreSQL 18.7) | 135 tests, 0 failures (IM2: seller verification 8, store management 8, payment review and administration 3, IM1→IM2 upgrade 1, storage 2) |
| Frontend unit (Vitest) | 52 tests, 0 failures |
| Browser (Playwright, isolated stack) | 54 passed, 10 skipped by design (HTTP-level checks run in one project); first run had 2 failures from an ambiguous IM1 locator after the new overview link, fixed and re-run |
| Gateway security | Passed within the browser run (IM2 routes included) |
| Contract | Redocly valid; 203 operations = 203 catalog rows; generated types current |
| Dependencies | OSV-Scanner: no issues (backend 108, frontend 453 packages) |
| Secret scan | No secret patterns or sensitive files in the IM2 commits |
| Remote CI | Runs 50217534307 (`2e3a831`, docs only), 50226561898 and 50227039838 failed the backend job. Failure annotations added to CI (run 50227387076) showed two causes: an IM1 timing flake (`Retry-After` truncated 899.9 s to 899 — fixed by rounding up, which is also the correct header behaviour) and an IM2 test counting another test's rows in the shared database (scoped). Run 50227770308 (`4804785`) failed earlier in `mvnw validate` (dependency resolution; no Maven change in that commit). The final run is reported in the TASK-008 completion report |

Isolated runtime check: Compose project `telecart-im2check` (PostgreSQL 55432, Mailpit 11025/18025), backend 18080/18081 from the built jar with the `e2e` profile, storage in a temporary directory, gateway 13100, apps on 14000–14002. Clean migration, startup, all browser suites and the gateway suite ran against it; afterwards only its containers, network, volume and processes were removed. The owner's `telecart` containers, volume, backend (8080) and dev servers were not touched.

## 5. Acceptance criteria (AC-T008-001 to AC-T008-160)

> Reconciled in [IMP-008 §7.1](IM2_REMEDIATION_RECORD.md) (TASK-008.1). The table below is the original TASK-008 assessment.

Totals: PASS 144 · PARTIAL 10 · FAIL 0 · BLOCKED 2 · NOT APPLICABLE 4 (= 160).

| ID | Criterion | Result | Evidence |
|---|---|---|---|
| AC-T008-001 | Current repository baseline verified. | PASS | Baseline 2e3a831 on main, clean and in sync; owner processes identified and left running. |
| AC-T008-002 | Relevant approved requirements mapped. | PASS | FR-ONB, FR-STORE, FR-PAY, FR-FUL, FR-NOTIF-002/003, SM-01/01b/02 mapped in the IM2 record §3. |
| AC-T008-003 | All ten Checkpoint J decisions recorded. | PASS | REQUIREMENTS_DECISION_REGISTER 1.3.0, RD-J01 to RD-J10. |
| AC-T008-004 | Existing modular architecture preserved. | PASS | ModularityTest and ArchitectureRulesTest pass; new code in existing seller, store, telegram and platform modules. |
| AC-T008-005 | No unauthorized future milestone implemented. | PASS | No catalog, inventory, cart, checkout, order, payment processing or IM3+ code; publication blocked by ACTIVE_PRODUCT. |
| AC-T008-006 | Current UX/UI design retained. | PASS | Existing ui components and tokens reused; additions limited to list/tab/form utility classes. |
| AC-T008-007 | No permanent cloud deployment introduced. | PASS | Local Docker only; no AWS, DNS or permanent tunnel. |
| AC-T008-008 | Exact suspicious-payment-change triggers retrieved and reviewed. | PASS | TD-018 §3.1 four triggers retrieved; three evaluated (password-change part of trigger 1, holder change, >2 changes/7 days); new-device and open-order parts not evaluable (RD-J01). |
| AC-T008-009 | Five-minute evidence access lifetime enforced. | PASS | AccessLinks lifetime 5 min; expired and foreign-admin links refused in PaymentReviewAndAdminIntegrationTest. |
| AC-T008-010 | Approved evidence upload limits enforced. | PASS | Evidence 10 MB (413 test), branding/KHQR 5 MB, content sniffed. |
| AC-T008-011 | Import limits recorded without implementing imports. | PASS | RD-J03 records 5 MB / 5,000 rows; no import code. |
| AC-T008-012 | Existing rate limits preserved as configurable values. | PASS | New limits in application.yml (phone-verification 3/15 min etc.). |
| AC-T008-013 | Five-minute MFA challenge window implemented. | PASS | telecart.identity.admin.challenge-timeout 5m (IM1 value confirmed). |
| AC-T008-014 | Five-minute MFA step-up freshness implemented. | PASS | step-up 5m; stale step-up refused (MFA_STEP_UP_REQUIRED test). |
| AC-T008-015 | Administrator lifecycle remains deferred. | PASS | No administrator lifecycle code (RD-J06). |
| AC-T008-016 | Two-administrator pilot prerequisite recorded. | PASS | Recorded in RD-J06 and PROJECT_STATUS. |
| AC-T008-017 | Forward-only IM2 migrations implemented. | PASS | V202612190001 forward-only; IM0/IM1 files unchanged. |
| AC-T008-018 | Clean database migration succeeds. | PASS | Every integration test migrates a clean database. |
| AC-T008-019 | IM1 database upgrade succeeds. | PASS | Im1ToIm2UpgradeIntegrationTest. |
| AC-T008-020 | Existing representative data preserved. | PASS | Seller rows identical before/after upgrade; Im0ToIm1 test still passes. |
| AC-T008-021 | Approved constraints and foreign keys enforced. | PASS | CHECK/FK/UNIQUE constraints; e.g. KHR decimals, slug format, verified-online CHECK. |
| AC-T008-022 | Required tenant-scoped indexes implemented. | PASS | Indexes on store_id and owner_seller_id, partial unique indexes. |
| AC-T008-023 | Restricted application database role preserved. | PASS | rolbypassrls false asserted; RLS forced; DatabaseRolesIntegrationTest. |
| AC-T008-024 | Exact currency precision preserved. | PASS | numeric(14,2), KHR whole riel enforced in DB and API (422 test). |
| AC-T008-025 | Seller business profile creation works. | N/A | No approved requirement defines a seller business profile (FR-ONB-001 to FR-ONB-010 verify phone and Telegram only); not invented. |
| AC-T008-026 | Seller profile updates work. | N/A | As AC-025. |
| AC-T008-027 | Profile validation works. | N/A | As AC-025. |
| AC-T008-028 | Seller profile ownership enforced. | N/A | As AC-025. |
| AC-T008-029 | Backend-derived onboarding status works. | PASS | SellerAccount verification/telegramVerified/phoneVerified come from the server. |
| AC-T008-030 | Required onboarding steps cannot be bypassed. | PASS | Submission requires both checks (API and DB CHECK); publish requires approval. |
| AC-T008-031 | Terms acceptance infrastructure works. | PASS | IM1 terms acceptance reused; submission requires the current terms version. |
| AC-T008-032 | Unapproved legal terms are not presented as approved. | PASS | Terms version remains 'provisional-2026-12'; not labelled approved. |
| AC-T008-033 | Restricted seller behavior follows approved rules. | PASS | RESTRICT revokes sessions (test); restricted sellers refused for store creation, payment changes and publication. |
| AC-T008-034 | Seller linking challenge creation works. | PASS | createTelegramVerificationLink / createBotLinkToken tested. |
| AC-T008-035 | Challenge expiration enforced. | PASS | Expired link does nothing (11-minute test). |
| AC-T008-036 | Single-use challenge consumption enforced. | PASS | Reused link has no effect (test). |
| AC-T008-037 | Telegram identity validated server-side. | PASS | Telegram user id taken from the secret-authenticated webhook update, never from the browser. |
| AC-T008-038 | Challenge bound to intended seller. | PASS | Token subject is the issuing seller. |
| AC-T008-039 | Concurrent linking attempts handled safely. | PARTIAL | Pre-check plus UNIQUE(telegram_user_id) and partial unique indexes on bot_link; no concurrent-request test executed. |
| AC-T008-040 | Duplicate identity conflicts handled. | PASS | Second seller refused for the same Telegram account; audited REFUSED. |
| AC-T008-041 | Linking cannot create an unauthorized seller session. | PARTIAL | Webhook path creates no session (code path reviewed; tests show the seller stays signed out elsewhere); no dedicated assertion on session rows. |
| AC-T008-042 | Approved unlinking behavior works. | PASS | unlinkBot 204; kicked → BLOCKED. |
| AC-T008-043 | Approved relinking behavior works. | PARTIAL | Relinking replaces the active link (BotLinks.link); exercised only after a refused attempt, not after a completed unlink. |
| AC-T008-044 | Telegram linking events audited. | PASS | Audit events for verification, link creation, linking (success and refusal). |
| AC-T008-045 | Actual Telegram linking verified or accurately reported as blocked. | BLOCKED | Live linking needs the owner to set TELECART_TELEGRAM_BOT_USERNAME and run scripts/dev.sh telegram-webhook through the tunnel; not executed. Webhook behaviour verified with synthetic updates only. |
| AC-T008-046 | Phone number validation and normalization work. | PASS | PhoneNumbers normalizes Cambodian/E.164; invalid input 422. |
| AC-T008-047 | Verification state distinguished from number validity. | PASS | Valid format never marks the phone verified (unavailable test). |
| AC-T008-048 | Approved verification mechanism implemented where available. | BLOCKED | No approved phone verification method or provider (TOD-09, OI-004). Runtime reports PROVIDER_UNAVAILABLE; verified with a test-only provider in tests. |
| AC-T008-049 | Verification rate limits enforced. | PASS | 3 requests per 15 minutes (429 on the fourth); 5 attempts per code. |
| AC-T008-050 | No runtime verification bypass exists. | PASS | No universal code, no development bypass; codes hashed, never in responses or logs. |
| AC-T008-051 | Provider limitations accurately reported. | PASS | PROVIDER_UNAVAILABLE reported in API and UI. |
| AC-T008-052 | Seller verification submission works. | PARTIAL | Submission verified in integration tests using the test-only phone provider; at runtime no seller can complete phone verification (AC-048). |
| AC-T008-053 | Missing prerequisites prevent submission or approval as specified. | PASS | VERIFICATION_INCOMPLETE without both checks. |
| AC-T008-054 | Duplicate pending submissions prevented. | PASS | Second submission → INVALID_STATE_TRANSITION. |
| AC-T008-055 | Administrator review queue works. | PASS | listVerificationQueue tested. |
| AC-T008-056 | Administrator application detail works. | PASS | getVerificationSubmission implemented; queue/detail tested. |
| AC-T008-057 | Authorized approval works. | PASS | Approve with fresh MFA (test). |
| AC-T008-058 | Authorized rejection works. | PASS | Reject with note (test). |
| AC-T008-059 | Required review reasons enforced. | PASS | Reject without reason → 422. |
| AC-T008-060 | Resubmission follows approved workflow. | PASS | Resubmission after rejection then approval (test). |
| AC-T008-061 | Concurrent reviews handled safely. | PARTIAL | Decision is a conditional UPDATE (status = PENDING_REVIEW) plus idempotency; no concurrent-decision test executed. |
| AC-T008-062 | Review history and audit records preserved. | PASS | verification_decision rows (4) and audit events asserted. |
| AC-T008-063 | Approved local storage implementation works. | PASS | LocalObjectStorage under a private root outside the repository. |
| AC-T008-064 | Stored-object metadata persisted. | PASS | stored_object row with sha256, size, type, scan status. |
| AC-T008-065 | Private evidence isolated from public assets. | PASS | Private buckets never served publicly; draft-store logo 404 publicly. |
| AC-T008-066 | Oversized uploads rejected. | PASS | 413 above limits. |
| AC-T008-067 | Invalid file content rejected. | PASS | Fake PNG/PDF → 415; images re-encoded. |
| AC-T008-068 | Path traversal prevented. | PASS | LocalObjectStorageTest refuses traversal and malformed keys. |
| AC-T008-069 | Evidence ownership enforced. | PASS | Other seller's media 404. |
| AC-T008-070 | Temporary evidence access expires. | PASS | Links expire after 5 minutes (test). |
| AC-T008-071 | Unauthorized evidence access rejected. | PASS | Other administrator 404; seller 401/403. |
| AC-T008-072 | Storage cleanup does not delete unrelated files. | PASS | Deleting one object leaves others (LocalObjectStorageTest). |
| AC-T008-073 | Eligible seller can create a store. | PASS | Unverified seller creates draft store (FR-ONB-006). |
| AC-T008-074 | Ineligible store creation rejected. | PASS | Quota exceeded and restricted sellers refused. |
| AC-T008-075 | Seller can retrieve own stores. | PASS | listOwnedStores; other sellers' stores absent. |
| AC-T008-076 | Store profile updates work. | PASS | Profile update with If-Match (e2e save). |
| AC-T008-077 | Store branding works. | PASS | Logo upload (integration and e2e). |
| AC-T008-078 | Default three-store quota enforced. | PASS | Default 3 (platform_setting). |
| AC-T008-079 | Approved quota overrides work. | PASS | Audited override raises the limit (test). |
| AC-T008-080 | Concurrent store creation cannot exceed quota. | PASS | 6 concurrent creations → exactly 3 succeed. |
| AC-T008-081 | Closed-store quota treatment follows approved policy. | PASS | Closed stores do not count (test). |
| AC-T008-082 | Store slug uniqueness enforced. | PASS | SLUG_UNAVAILABLE. |
| AC-T008-083 | Reserved slugs rejected. | PASS | Reserved slug 422. |
| AC-T008-084 | Approved slug history and redirect behavior work. | PASS | 308 redirect for 90 days, then 404 (test). |
| AC-T008-085 | Store slug hijacking prevented. | PASS | Retired slugs never reusable (test). |
| AC-T008-086 | Shareable store links generated correctly. | PASS | telegramLink t.me/<bot>?startapp=<slug>. |
| AC-T008-087 | Seller preview separated from public availability. | PASS | Seller sees draft; public 404. |
| AC-T008-088 | USD and KHR configuration validated. | PASS | USD/KHR only, currency immutable after creation. |
| AC-T008-089 | Approved payment methods configurable. | PASS | KHQR, bank transfer, cash methods. |
| AC-T008-090 | Unsupported payment methods rejected. | PASS | SIMULATED and unknown methods refused. |
| AC-T008-091 | Payment ownership evidence handled privately. | PASS | Evidence private (EVIDENCE bucket, attachment, bound links). |
| AC-T008-092 | Payment ownership review workflow works. | PASS | Flag → evidence → VERIFY / REVERT tested end to end. |
| AC-T008-093 | Unverified online payment methods cannot be activated. | PASS | PENDING_REVIEW until verified; DB CHECK. |
| AC-T008-094 | Sensitive changes require approved reauthentication. | PASS | REAUTHENTICATION_REQUIRED test. |
| AC-T008-095 | Verification invalidation follows approved rules. | PASS | Detail change returns method to review (test). |
| AC-T008-096 | Required session revocation works. | PASS | Other sessions revoked; email notice queued (test). |
| AC-T008-097 | Payment configuration changes audited. | PASS | payment.method_updated and review_decided audit counts asserted. |
| AC-T008-098 | No actual payment processing introduced. | PASS | No payment processing code. |
| AC-T008-099 | Delivery configuration works. | PASS | Zones with fees (test). |
| AC-T008-100 | Pickup configuration works. | PASS | Pickup with location (test). |
| AC-T008-101 | Approved fulfillment combinations supported. | PASS | Delivery and pickup together (test). |
| AC-T008-102 | Monetary fulfillment configuration validated. | PASS | Money validated (KHR decimals refused). |
| AC-T008-103 | Required pickup information validated. | PASS | Pickup without location 422. |
| AC-T008-104 | Store policy configuration works. | PASS | Policies published (test). |
| AC-T008-105 | Required policy information validated. | PASS | Required texts and window validated. |
| AC-T008-106 | Policy versioning follows approved requirements. | PASS | Insert-only versions, UPDATE not granted (test). |
| AC-T008-107 | Canonical store states preserved. | PASS | SM-02 states as CHECK. |
| AC-T008-108 | Supported lifecycle transitions enforced. | PASS | Seller and admin transitions tested. |
| AC-T008-109 | Invalid transitions rejected. | PASS | Invalid transitions 409. |
| AC-T008-110 | Unauthorized transitions rejected. | PASS | Other seller 404; seller on admin endpoints refused. |
| AC-T008-111 | Sensitive transitions require approved confirmation. | PASS | Closure needs slug confirmation and re-authentication (test). |
| AC-T008-112 | Closure eligibility follows approved rules. | PARTIAL | Draft closure completes (Draft→Closing→Closed, re-authentication and confirmation captured). Finalization of Closing stores fails closed until order obligations exist (IM5); cancellation needs the OI-047 guard. |
| AC-T008-113 | Publication readiness calculated server-side. | PASS | Checklist computed server-side. |
| AC-T008-114 | Missing active product prevents publication. | PASS | ACTIVE_PRODUCT blocked (IM3); publish refused (test). |
| AC-T008-115 | No publication bypass introduced. | PASS | No bypass; state set only by fixtures in tests. |
| AC-T008-116 | Future dependency limitations accurately reported. | PASS | blockedBy IM3 / OI-019 / IM5 reported. |
| AC-T008-117 | Real store ownership implementation works. | PASS | StoreOwnershipAdapter from store.owner_seller_id. |
| AC-T008-118 | Seller cannot retrieve another seller's store. | PASS | 404 indistinguishable from missing (test). |
| AC-T008-119 | Seller cannot modify another seller's store. | PASS | PATCH/PUT/POST by intruder 404. |
| AC-T008-120 | Cross-tenant nested-resource access rejected. | PASS | Nested resources 404. |
| AC-T008-121 | Cross-tenant evidence access rejected. | PASS | Evidence and media cross-tenant 404. |
| AC-T008-122 | Cross-tenant payment configuration access rejected. | PASS | Payment settings 404 for intruder. |
| AC-T008-123 | PostgreSQL RLS tested with actual application role. | PASS | Direct SQL as telecart_app (test). |
| AC-T008-124 | Missing tenant context fails closed. | PASS | No context → zero rows. |
| AC-T008-125 | Connection-pool reuse does not leak tenant context. | PASS | Pooled connections show no tenant setting (test). |
| AC-T008-126 | Unauthorized actor types rejected. | PASS | Actor-type checks (StoreAccess, admin realm). |
| AC-T008-127 | Public customer responses expose only approved information. | PASS | PublicStore exposes approved fields only. |
| AC-T008-128 | Seller onboarding screens work. | PASS | Verification page (unit and e2e). |
| AC-T008-129 | Seller store-management screens work. | PASS | Stores and workspace (unit and e2e). |
| AC-T008-130 | Store selector and active context work. | PARTIAL | Store list and per-store workspace (route carries the active store); no persistent store selector in the header. |
| AC-T008-131 | Payment configuration screens work. | PARTIAL | Payment screens built and rendered in e2e (review notice); saving and evidence upload covered by backend tests, not by UI tests. |
| AC-T008-132 | Fulfillment and policy screens work. | PARTIAL | Delivery, pickup and policy screens built; behaviour covered by backend tests, no UI test drives them. |
| AC-T008-133 | Publication readiness screen works. | PASS | Checklist screen (unit and e2e). |
| AC-T008-134 | Administrator verification screens work. | PARTIAL | Verification queue and decision screens built and typechecked; UI tests cover the payment review screen and the IM1 admin flow, not this screen. |
| AC-T008-135 | Administrator payment ownership screens work. | PASS | Payment review screen (unit test). |
| AC-T008-136 | Required administrator MFA step-up works. | PASS | Step-up prompt (unit) and backend MFA tests. |
| AC-T008-137 | Customer store-link handling works. | PASS | /s/:slug and startapp navigation (unit, e2e). |
| AC-T008-138 | Unpublished store data remains private. | PASS | Draft store not public (e2e, integration). |
| AC-T008-139 | Existing Telegram customer authentication preserved. | PASS | IM1 customer tests pass. |
| AC-T008-140 | Existing Telegram theme and viewport behavior preserved. | PASS | Theme/viewport e2e regression passes. |
| AC-T008-141 | English and Khmer localization integrated. | PASS | English and provisional Khmer strings. |
| AC-T008-142 | Responsive and accessibility checks executed. | PASS | axe checks on new pages; layout smoke at 360–1440 px. |
| AC-T008-143 | Audit integration verified. | PASS | Audit events asserted across flows. |
| AC-T008-144 | Audit-chain integrity preserved. | PASS | Audit chain tests pass with IM2 events. |
| AC-T008-145 | Approved outbox events integrated. | PASS | seller.verification_decided, telegram.message.requested, payment email outbox. |
| AC-T008-146 | Sensitive values excluded from logs and audit records. | PASS | Codes, tokens and account numbers absent from audit/logs (tests). |
| AC-T008-147 | OpenAPI validation passes. | PASS | Redocly: valid. |
| AC-T008-148 | API catalog and generated types remain consistent. | PASS | 203 operations = 203 catalog rows; types up to date. |
| AC-T008-149 | Existing backend regression tests pass. | PASS | Backend 135/135. |
| AC-T008-150 | Existing frontend regression tests pass. | PASS | Frontend 52/52. |
| AC-T008-151 | Existing browser regression tests pass. | PASS | Browser: 54 passed after the locator fix (see T). |
| AC-T008-152 | New IM2 backend tests pass. | PASS | New IM2 backend tests pass. |
| AC-T008-153 | New IM2 frontend tests pass. | PASS | New IM2 frontend tests pass. |
| AC-T008-154 | New IM2 end-to-end tests executed. | PASS | stores.spec executed against the isolated stack. |
| AC-T008-155 | Customer gateway security tests pass. | PASS | Gateway spec passes, including IM2 routes. |
| AC-T008-156 | Dependency and secret scans executed. | PASS | OSV: no issues; secret scan clean. |
| AC-T008-157 | Existing local resources preserved. | PASS | Owner containers, volume, backend and dev servers untouched. |
| AC-T008-158 | Owner verification instructions provided. | PASS | Owner instructions in §AA of the report and README. |
| AC-T008-159 | Actual remote CI status reported. | PASS | Reported in §4 (runs, causes found through CI annotations, fixes) and in the completion report. |
| AC-T008-160 | Remaining blockers and deferred behavior accurately documented. | PASS | Blockers and deferrals in RISKS (OI-061 to OI-068) and this record. |

## 6. Owner verification steps (local, nothing deployed)

1. `scripts/dev.sh setup` (adds a webhook secret to `.env`), `scripts/dev.sh up`, then restart the backend (`scripts/dev.sh backend`) so the IM2 migration runs, and `scripts/dev.sh frontend`.
2. Set `TELECART_TELEGRAM_BOT_USERNAME=<dev bot username>` in `.env` (and `TELECART_TELEGRAM_DELIVERY_ENABLED=true` to receive bot replies); restart the backend.
3. `scripts/dev.sh telegram-up`, `scripts/dev.sh telegram-tunnel`, `scripts/dev.sh telegram-webhook` (registers `<tunnel>/api/v1/integrations/telegram/webhook` with the secret; token and secret are never printed). `scripts/dev.sh telegram-status` shows the webhook state.
4. Seller (http://localhost:3001): register → Verification → *Verify with Telegram* → press Start in the bot → *check again*. Phone verification reports "not available yet" (expected). Link notifications the same way.
5. Stores: create (3 allowed), edit profile, upload logo, change link name, configure payments (online details go to review; upload ownership evidence), delivery and pickup, publish a policy. Publication checklist shows products blocked until IM3.
6. Administrator (http://localhost:3002): Seller verification, Sellers, Stores, Payment reviews; decisions ask for a fresh authenticator code. Evidence links open for 5 minutes.
7. When finished: `scripts/dev.sh telegram-webhook-off` and `scripts/dev.sh telegram-down`.

Seller approval cannot be completed at runtime until a phone verification method is approved (OI-004/TOD-09).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-18 | TASK-008 | Initial IM2 implementation record (including the first remote CI result). |
