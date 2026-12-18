# TeleCart — IM2 Remediation Record

| Attribute | Value |
|---|---|
| Document ID | IMP-008 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-18 |
| Task | TASK-008.1 (PROMPT-008.1) — IM2 remediation, UI standardization and verification closure |
| Related documents | [IM2 Implementation Record](IM2_IMPLEMENTATION_RECORD.md) (IMP-007), [Requirements Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) (RD-K01, RD-K02), [Design System](../03-product-design/DESIGN_SYSTEM.md), [Component Catalog](../03-product-design/COMPONENT_CATALOG.md), [Testing Strategy](../04-technical-design/TESTING_STRATEGY.md), [Development Standards](DEVELOPMENT_STANDARDS.md), [Risks and Assumptions](../00-discovery/RISKS_AND_ASSUMPTIONS.md) |

---

IM2 is **not** declared accepted by this record; acceptance is the product owner's decision. IM3 has not started.

## 1. Remediation matrix

| Finding | Source | Before | Root cause | Correction | Modules | Verification | Status |
|---|---|---|---|---|---|---|---|
| F-01 Phone verification blocked | FR-ONB-001, OI-004, OI-061 | Runtime `PROVIDER_UNAVAILABLE`; no seller could be approved | No approved method or provider | Owner decision RD-K01: Telegram contact sharing; challenge, bot keyboard, contact checks, audit, limits | seller, telegram | 4 new integration tests; approval chain test | Implemented; live owner check pending |
| F-02 Business profile criteria N/A | AC-T008-025..028 | Silently N/A | No approved requirement | RD-K02: proposal for owner review (§5) | docs | — | Proposal delivered |
| F-03 No persistent store selector | AC-T008-130 | Only the store list | Not built in IM2 | `StoreSwitcher` in the seller header; remembers only the store id | seller app | Unit test, layout checks | Done |
| F-04 Admin store detail lacked owner context | PROMPT-008.1 C3 | Owner id only | View limited to store fields | `ownerUsername`, `ownerVerification`, `ownerRestriction` (no contact or evidence data) | store, contract | Integration test | Done |
| F-05 Payment-change triggers partial | TD-018 §3.1, RD-J01 | 3 flags | Device and order data missing | Re-reviewed; no new data source exists; dependency recorded (OI-063) | — | Existing tests | Partial (documented) |
| F-06 Evidence served although unscanned | NFR-SEC-007, OI-064 | Download allowed everywhere | No scanner | Fail closed outside local/test/CI (`EVIDENCE_QUARANTINED`, audited) | store, contract | Unit test | Done |
| F-07 Disclosures | OI-019 | Checklist item blocked | Legal review pending | Not invented; remains blocked | — | — | Blocked (OI-019) |
| F-08 Unpublished link exposure | PROMPT-008.1 C7 | Tested for drafts and redirects | — | Added malformed and unknown slug checks | tests | Integration test | Done |
| F-09 Application-wide UI defects | Owner report | §6.2 | No shared form/upload/select components; fields stretched in grids | Shared design system update and migration of every screen | ui, apps | Layout checks, sweep, screenshots | Done |
| F-10 CI red since a docs-only commit | CI | Backend job failing | IM1 timing flake and an IM2 test counting shared rows | Fixed in TASK-008 (`4804785`) | — | CI green | Done |

## 2. Owner-performed verification (owner-reported, 2026-12-18)

**IM1 live Telegram:** automatic customer authentication, dark mode, light mode, close and reopen, reload, language switching — PASS. Replay protection is unchanged.

**IM2 manual checks:** local environment setup, webhook secret generation, IM2 migration, backend startup and health, frontend startup, administrator provisioning, administrator MFA enrolment and login, real seller Telegram linking, draft store creation, logo and banner upload and display, slug and Telegram link generation, fulfillment, payment and return-policy configuration readiness, publication checklist showing six of nine requirements, publication button disabled while incomplete, administrator store listing, store details and the draft-state action restriction — PASS. Gateway and tunnel startup, webhook registration and the remaining administrator pages — owner confirmed. Test store `hai-store`; the owner created the local administrator `dev.admin` (not modified or used by automated work).

**Not manually verified by the owner (kept separate):** full seller approval, a real payment-ownership review with evidence, backend publication bypass attempts, and rejection of an unpublished deep link inside Telegram. Automated tests cover these server rules (§8), which is not the same as owner verification.

## 3. Phone verification decision (RD-K01)

**Evaluated approaches**

| Approach | Proves | Cost | Complexity | Limitations |
|---|---|---|---|---|
| Telegram contact sharing | The shared number belongs to the Telegram account that sends it (Telegram verified the number by SMS when the account was created or the number changed) | None | Low (existing bot and webhook) | Telegram does not document that a `request_contact` contact is the user's own current number; no independent proof of current SIM control; depends on bot delivery |
| SMS one-time code | Current control of the SIM | Per message; Cambodian delivery uncertain | Medium (provider, secrets, delivery failures) | No provider selected (IR-VER-001) |
| Controlled manual verification (call-back) | Human confirmation | Staff time | Operational procedure | Slow; inconsistent; needs a script and records |

**Official references (read 2026-12-18):** Bot API — `KeyboardButton.request_contact` ("the user's phone number will be sent as a contact when the button is pressed. Available in private chats only"), `Contact` (`phone_number`, `user_id`: "Contact's user identifier in Telegram"), `Message.forward_origin`, `ReplyKeyboardRemove`; Mini Apps — `requestContact` (Bot API 6.9; returns only whether the user shared). The documentation does not state that a shared contact is the sender's own verified number; TeleCart therefore requires `contact.user_id` = sender = the seller's verified Telegram account, no forwarding, a private chat, the number equal to the number typed in the dashboard and an open challenge.

**Owner decision (2026-12-18):** Telegram contact sharing for the pilot; limitations accepted and recorded; SMS may be added later. Not proof of legal identity (B3).

**Implementation:** `startPhoneVerification` creates a 10-minute challenge (digest of a 256-bit token) and returns `telegramLink` (`t.me/<bot>?start=p_<token>`); `/start p_…` from the verified account shows the share button; a contact is accepted only under the conditions above, consumed once under a row lock, audited (success and refusal reasons), limited to five refused contacts per challenge and three challenges per 15 minutes. The bot removes the keyboard after success. `confirmPhoneVerification` refuses Telegram challenges. SMS remains provider-unavailable.

## 4. Payment-change triggers (TD-018 §3.1, re-reviewed)

1. Change within 24 h of a password reset or new-device login — password part operational (`RECENT_PASSWORD_CHANGE`); new-device part needs device recognition that IM1 does not record — dependency recorded (OI-063); future test: flag a change after a login from an unrecognized device.
2. Account holder name changed — operational (`ACCOUNT_HOLDER_CHANGED`).
3. More than 2 changes in 7 days — operational (`FREQUENT_CHANGES`).
4. Change while unverified online orders are open — needs orders (IM5); future test: flag a change while an order awaits payment verification.

Every online change is reviewed manually regardless (RD-J08), so no unverified account becomes usable.

## 5. Seller business profile proposal (RD-K02, for owner review)

Existing data: authentication identity (username, recovery email) in `seller_account`; verification (Telegram id, phone, status) in `seller_verification`; customer-facing information per store (name, description, contact, address) in `store`. No approved requirement asks for business information beyond these, so nothing new is collected.

Proposed optional fields if the owner wants a seller-level profile: trading name; business type (individual, family business, registered company); city or province; public contact preference. Registration numbers only if a later legal review requires them. These are proposals, not requirements; AC-T008-025 to 028 remain N/A until the owner approves a specification.

## 6. UI quality audit

### 6.1 Inventory

27 screens from the three routers: customer home, store, store not found; seller sign-in, registration, forgot password, reset password, lock screen, overview, verification, stores, store profile, payments, delivery, policies, publication, security, planned areas; administrator sign-in, MFA challenge, MFA enrolment, overview, verification review, sellers, stores, payment reviews, security. Captured before and after in light and dark, English and Khmer, desktop and mobile (108 captures each), with synthetic fixtures (`frontend/e2e/visual/fixtures.ts`).

### 6.2 Issue register (summary)

| ID | Screens | Defect | Root cause | Correction | Status |
|---|---|---|---|---|---|
| UI-R01 | Payments, profile | Input stretched to the row height (KHQR account name ≈120 px) | `.tc-field` grid without `align-content: start` | Fields never stretch | Fixed |
| UI-R02 | Profile, payments, delivery | Inputs in one row at different heights when a field has a hint | Same | Same, plus `align-items: start` | Fixed |
| UI-R03 | All forms | Inputs 48 px, buttons and selects 44 px | Separate hard-coded heights | Control-size tokens, 44 px standard | Fixed |
| UI-R04 | Stores, policies, admin queues | Native selects with platform arrows | Raw `<select>` | `Select` component | Fixed |
| UI-R05 | Profile, payments | Native "Choose File" controls | Raw `<input type=file>` | `FileUpload` | Fixed |
| UI-R06 | Profile, payments | Previews of arbitrary sizes, label below image | Ad hoc `img` | `ImagePreview` (square, 3:1) in the upload's preview slot | Fixed |
| UI-R07 | Admin sellers, stores | Search button aligned to the label, not the input | Centre-aligned row | `Toolbar` (bottom alignment) and leading search icon | Fixed |
| UI-R08 | All cards | Sections and buttons touching | Cards had no internal spacing | Card grid with 20 px gaps | Fixed |
| UI-R09 | Login, security | Password toggle 2 px over the text area | 44 px padding for a 46 px action | 52 px action space | Fixed |
| UI-R10 | Profile | Store link as raw monospace text | No component | `CopyField` | Fixed |
| UI-R11 | Payment and admin review screens at 320 px | Card header wider than the screen | Header without wrapping | Header wraps | Fixed (found by the sweep) |
| UI-R12 | Customer store | Riel sign before the amount; curved accent border | Formatting and CSS | `4,000 ៛`; inset accent | Fixed |
| UI-R13 | All screens | Status colours chosen per screen | No shared mapping | `toneFor()` | Fixed |
| UI-R14 | Sidebar | Background seems to end in full-page screenshots | Sticky navigation in stitched screenshots | Not a live defect | Not reproducible live |

### 6.3 Coverage

Layout assertions (overflow, controls outside the viewport, overlapping icons, duplicate select arrows, control heights, unlabeled controls, native file inputs, broken and distorted images) pass for all 27 screens in both browser projects (light/English and dark/Khmer), and for all screens at 320×568, 360×800, 390×844, 430×932, 768×1024, 1024×768, 1280×800, 1440×900 and 1920×1080 in English and Khmer. Sixteen screenshot baselines (Linux, Playwright container) cover the riskiest screens. Evidence pairs: [`ui-evidence/before`](ui-evidence/before) and [`ui-evidence/after`](ui-evidence/after).

### 6.4 Remaining limitations

No modal dialogs exist, and inline confirmation panels are not exercised by the layout checks; keyboard walk-throughs exist only for sign-in; focus visibility is styled but not asserted; Khmer text still needs native-speaker review (TOD-16); radios and switches are not used on any screen yet (guidelines only); screenshot baselines are Linux-only (macOS runs skip them).

## 7. Acceptance criteria

### 7.1 Original IM2 criteria (AC-T008-001 to 160), reconciled

Totals: PASS 147 · PARTIAL 9 · FAIL 0 · BLOCKED 0 · N/A 4 (= 160). Changes against IMP-007: 045 BLOCKED→PASS, 048 BLOCKED→PARTIAL, 052 PARTIAL→PASS, 130 PARTIAL→PASS; 025–028 remain N/A with the RD-K02 proposal.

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
| AC-T008-025 | Seller business profile creation works. | N/A | No approved requirement; RD-K02 (owner): proposal only — specification in §5 for owner review. No data collected. |
| AC-T008-026 | Seller profile updates work. | N/A | As AC-025 (RD-K02). |
| AC-T008-027 | Profile validation works. | N/A | As AC-025 (RD-K02). |
| AC-T008-028 | Seller profile ownership enforced. | N/A | As AC-025 (RD-K02). |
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
| AC-T008-045 | Actual Telegram linking verified or accurately reported as blocked. | PASS | Owner-reported live verification 2026-12-18: real seller Telegram linking PASS through the gateway, tunnel and registered webhook (OI-062 resolved). |
| AC-T008-046 | Phone number validation and normalization work. | PASS | PhoneNumbers normalization; Telegram contact numbers normalized to E.164 and compared with the entered number (tests). |
| AC-T008-047 | Verification state distinguished from number validity. | PASS | Valid format never marks the phone verified (unavailable test). |
| AC-T008-048 | Approved verification mechanism implemented where available. | PARTIAL | Approved method (RD-K01, Telegram contact sharing) implemented and tested with synthetic webhook updates; live sharing in the owner's Telegram not yet verified (owner action, IMP-008 §9). |
| AC-T008-049 | Verification rate limits enforced. | PASS | 3 challenges per 15 minutes; 5 refused contacts spend a challenge (tests). |
| AC-T008-050 | No runtime verification bypass exists. | PASS | No bypass: entering a number never verifies; only an accepted contact from the verified Telegram account does (tests). |
| AC-T008-051 | Provider limitations accurately reported. | PASS | SMS reports PROVIDER_UNAVAILABLE; Telegram limitations recorded in RD-K01. |
| AC-T008-052 | Seller verification submission works. | PASS | Full chain Telegram → phone (Telegram contact) → submission → approval tested without a test-only phone provider. |
| AC-T008-053 | Missing prerequisites prevent submission or approval as specified. | PASS | VERIFICATION_INCOMPLETE until both checks; phone locked under review (tests). |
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
| AC-T008-130 | Store selector and active context work. | PASS | Persistent store selector (owned stores only, keeps the section, drops unknown ids); unit test and all layout checks. |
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
| AC-T008-159 | Actual remote CI status reported. | PASS | Remote CI runs recorded in IMP-008 §8. |
| AC-T008-160 | Remaining blockers and deferred behavior accurately documented. | PASS | Blockers and deferrals in RISKS (OI-061 to OI-068) and this record. |

### 7.2 UI criteria (UI-001 to UI-050)

Totals: PASS 47 · PARTIAL 3 · FAIL 0 · BLOCKED 0 · N/A 0 (= 50).

| ID | Criterion | Result | Evidence |
|---|---|---|---|
| UI-001 | Implemented screens have been inventoried. | PASS | 27 screens from the three routers (§6.1). |
| UI-002 | Reported visual defects have been reproduced or documented as not reproducible. | PASS | UI-R01 to UI-R14 reproduced in screenshots; the sidebar 'ending' is a full-page-screenshot artefact of the sticky navigation (not reproducible live). |
| UI-003 | Shared design tokens are documented. | PASS | Design System 1.3.0 §IM2 remediation tokens. |
| UI-004 | Form controls have consistent sizing. | PASS | Layout check 'inconsistent-control-heights' passes on all screens (44 px standard). |
| UI-005 | Form labels have consistent typography and spacing. | PASS | Shared FieldLabel; fields no longer stretch (align-content: start). |
| UI-006 | Labels are properly associated with controls. | PASS | Layout check 'unlabeled-control' passes; component unit tests. |
| UI-007 | Input icons do not overlap entered text. | PASS | Layout check 'icon-overlaps-text' passes (leading and trailing). |
| UI-008 | Select arrows do not overlap selected values. | PASS | Select reserves 40 px for its chevron (layout check). |
| UI-009 | Select controls do not display duplicate arrows. | PASS | Native arrow removed (appearance: none), one drawn chevron (layout check, unit test). |
| UI-010 | Password visibility controls do not overlap passwords. | PASS | Action padding 52 px for the 44 px button (layout check). |
| UI-011 | Search inputs and buttons align correctly. | PASS | Toolbar aligns controls at their bottom edge (screenshots admin-sellers, admin-stores). |
| UI-012 | Validation messages display consistently. | PASS | Shared FieldMessages: hint then error, error with icon and role=alert. |
| UI-013 | Disabled states are visually and functionally correct. | PASS | Disabled inputs, selects, buttons and upload buttons styled and non-interactive. |
| UI-014 | Loading states are consistent. | PASS | Button spinner, upload busy label, LoadingIndicator shared. |
| UI-015 | Buttons use shared sizing and spacing. | PASS | Shared button sizes (36/44/48), icon gap 8 px. |
| UI-016 | Icon-only buttons have accessible names. | PASS | IconButton requires a label; axe checks in e2e. |
| UI-017 | File uploads match the existing design system. | PASS | FileUpload replaces all native file inputs (layout check 'native-file-input'). |
| UI-018 | Logo previews maintain appropriate proportions. | PASS | Square 160 px preview, object-fit: contain. |
| UI-019 | Banner previews maintain appropriate proportions. | PASS | 3:1 preview up to 480 px, object-fit: cover (as customers see it). |
| UI-020 | Images are not distorted. | PASS | Layout check 'distorted-image' passes. |
| UI-021 | Cards use consistent internal spacing. | PASS | Cards are grids with 20 px gaps; 16 px padding below 480 px. |
| UI-022 | Page headings follow consistent hierarchy. | PASS | PageHeader h1, card titles h2/h3 (component structure). |
| UI-023 | Page containers have intentional responsive widths. | PASS | Main content max 1120 px; form grids responsive; documented widths. |
| UI-024 | Status indicators follow consistent semantics. | PASS | toneFor() single mapping; text plus icon, never colour alone. |
| UI-025 | Store selector is reusable and functional. | PASS | StoreSwitcher with unit test. |
| UI-026 | Mobile layouts remain usable. | PASS | Sweep 320×568, 360×800, 390×844, 430×932: no findings (after the card-header fix). |
| UI-027 | Tablet layouts remain usable. | PASS | Sweep 768×1024 and 1024×768: no findings. |
| UI-028 | Desktop layouts remain usable. | PASS | Sweep 1280×800, 1440×900, 1920×1080: no findings. |
| UI-029 | Critical controls do not produce unintended horizontal overflow. | PASS | Overflow checks in all viewports; the 320 px defect found by the sweep was fixed. |
| UI-030 | Dialogs remain accessible within the viewport. | PARTIAL | No modal dialogs exist; inline re-authentication and step-up panels are not opened by the layout checks. |
| UI-031 | Light theme is visually consistent. | PASS | Light theme in all layout checks and 10 screenshot baselines. |
| UI-032 | Dark theme is visually consistent. | PASS | Dark theme in all layout checks and 6 screenshot baselines. |
| UI-033 | English labels render correctly. | PASS | English layout checks and screenshots. |
| UI-034 | Khmer labels render without unintended clipping. | PASS | Khmer in all layout checks and the nine-viewport sweep; native-speaker review still pending (TOD-16). |
| UI-035 | Keyboard navigation works for core workflows. | PARTIAL | Keyboard test exists for sign-in; new screens rely on native controls but have no keyboard walk-through test. |
| UI-036 | Focus indicators remain visible. | PARTIAL | Focus styles defined for inputs, selects, buttons and the upload zone; not asserted by a test. |
| UI-037 | Automated accessibility checks have been executed. | PASS | axe (WCAG 2.1 AA tags) on IM1/IM2 pages in e2e; no serious or critical findings. |
| UI-038 | Representative visual regression tests exist. | PASS | 16 Linux screenshot baselines plus layout checks for all screens. |
| UI-039 | Before-and-after visual evidence is available. | PASS | docs/05-implementation-planning/ui-evidence/before and after (10 pairs). |
| UI-040 | Existing Telegram behavior remains intact. | PASS | Customer theme, viewport and Telegram e2e tests pass; live client not re-checked after this change. |
| UI-041 | Existing authentication behavior remains intact. | PASS | Identity e2e and backend tests pass. |
| UI-042 | Existing authorization behavior remains intact. | PASS | Backend authorization and cross-tenant tests pass; the selector is not authorization. |
| UI-043 | No business-rule restrictions have been weakened. | PASS | No server rule changed by the UI work. |
| UI-044 | Existing implemented workflows remain functional. | PASS | Browser suite: 108 passed against the isolated stack. |
| UI-045 | Shared component usage guidelines are documented. | PASS | Component Catalog 1.2.0 §IM2 shared components. |
| UI-046 | Future milestone UI quality requirements are documented. | PASS | Development Standards and AGENTS.md UI definition of done. |
| UI-047 | No unnecessary redesign has been introduced. | PASS | Same brand, colours, fonts and navigation; changes limited to consistency. |
| UI-048 | No sensitive data appears in visual evidence. | PASS | Evidence uses synthetic fixtures only. |
| UI-049 | Remaining visual limitations are explicitly reported. | PASS | §6.4 remaining limitations. |
| UI-050 | Owner-facing manual verification instructions are provided. | PASS | §9 owner instructions. |

### 7.3 Remediation-specific criteria

Totals: PASS 11 · OWNER VERIFICATION REQUIRED 1 · PARTIAL 1 · BLOCKED 1 (= 14).

| ID | Criterion | Result | Evidence |
|---|---|---|---|
| R-01 | Owner-reported IM1 and IM2 manual verification recorded | PASS | §2 |
| R-02 | OI-062 resolved from live Telegram linking | PASS | RISKS 1.8.0 |
| R-03 | Phone verification method decided by the owner | PASS | RD-K01 |
| R-04 | Approved phone method implemented with no bypass | PASS | TelegramContactPhoneVerificationIntegrationTest (4 tests) |
| R-05 | Live phone sharing in Telegram verified | OWNER VERIFICATION REQUIRED | §9 step 5 |
| R-06 | Business profile reconciled | PASS | §5 proposal (RD-K02) |
| R-07 | Persistent store selector | PASS | UI-025 |
| R-08 | Quota rules confirmed (default 3, audited exceptions, concurrency, closed stores, no destructive change) | PASS | Existing integration tests; suspended stores keep counting, so restoration needs no quota recheck |
| R-09 | Administrator store details show owner and standing without private data | PASS | PaymentReviewAndAdminIntegrationTest |
| R-10 | Suspicious payment-change triggers | PARTIAL | 2 of 4 operational (holder change, frequency); password part of trigger 1 operational; new-device and open-order parts need data that does not exist yet (OI-063) |
| R-11 | Evidence fail-closed policy without malware scanning | PASS | EvidenceQuarantinePolicyTest; EVIDENCE_QUARANTINED outside local/test/CI |
| R-12 | Required disclosures | BLOCKED | OI-019 legal review; nothing invented |
| R-13 | Unpublished, unknown, retired and malformed store links reveal nothing | PASS | StoreManagementIntegrationTest, customer unit test |
| R-14 | Future UI quality standards documented | PASS | Development Standards, AGENTS.md |

## 8. Verification results

| Suite | Result |
|---|---|
| Backend (`./mvnw -B verify`, Testcontainers PostgreSQL 18.7) | 140 passed, 0 failures (5 new: Telegram contact phone verification 4, evidence quarantine policy 1) |
| Frontend unit (Vitest) | 61 passed |
| Browser (isolated stack `telecart-im2check`, ports 55432/18080/13100/14000–14002) | 108 passed; 86 opt-in visual tests skipped on macOS (Linux baselines); 10 skipped by design |
| Layout checks | 54 passed (27 screens × 2 projects × 2 theme/language pairs) |
| Responsive sweep | 27 passed (9 viewports × 2 languages each) |
| Screenshot baselines | 16 generated and passing in the Playwright 1.66.0 Linux container |
| Contract | Valid; 203 operations = 203 catalog rows; types current |
| Remote CI | Run 50242289092 (`53e35b3`): backend, frontend, contract and security passed; end-to-end failed only on one new expectation (CI has no bot username, so the page correctly reported phone verification unavailable) — fixed; layout checks and all 16 screenshot comparisons passed on the CI runner. Final run: see the completion report |

## 9. Owner verification steps

1. `git pull` in the repository (no force; local changes are preserved by Git).
2. Keep `.env`; it already contains the webhook secret. No new variables are required.
3. Restart the backend (`scripts/dev.sh backend`; no new migration in this task) and the frontends (`scripts/dev.sh frontend`).
4. Telegram: `scripts/dev.sh telegram-up`, `scripts/dev.sh telegram-tunnel`, `scripts/dev.sh telegram-menu`, `scripts/dev.sh telegram-webhook`. Bot replies need `TELECART_TELEGRAM_DELIVERY_ENABLED=true` in `.env` (then restart the backend).
5. Phone verification: seller app → Verification → enter the number of your Telegram account → *Send code* opens the bot → Start → *Share my phone number* → *Check again*. Also try sharing from another account (refused) and a different number (refused).
6. Submit for review; approve in the administrator app (fresh authenticator code required).
7. Visual check: seller store workspace (profile, payments, delivery, policies, publication), store selector in the header, administrator sellers, stores and payment reviews, in light and dark and in Khmer.
8. Stop: `scripts/dev.sh telegram-webhook-off`, `scripts/dev.sh telegram-down`.

## 10. Outstanding decisions

| Decision | Impact |
|---|---|
| Seller business profile specification (RD-K02) | AC-T008-025..028 stay N/A |
| Required disclosures (OI-019) | No store can be published |
| SMS or other second phone method (optional, OI-061) | Telegram contact limits accepted for the pilot |
| Malware scanning approach (OI-064) | Real evidence cannot be opened outside local/test/CI |
| Closure-cancellation policy (OI-047) and order obligations (IM5) | Closing stores cannot be finalized or cancelled |
| Khmer review (TOD-16) | Provisional wording |
| Two active administrators before the pilot (RD-J06) | Pilot prerequisite |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-18 | TASK-008.1 | Initial remediation record. |
