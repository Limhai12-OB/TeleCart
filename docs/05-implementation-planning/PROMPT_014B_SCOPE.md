# TeleCart — PROMPT-014B Proposed Scope: Store Creation, Guided Onboarding and Store Management in the Seller Mini App

| Attribute | Value |
|---|---|
| Document ID | IMP-018 |
| Version | 1.0.1 |
| Status | **Approved and implemented.** The owner authorized PROMPT-014B and answered §8 (Q-B1 to Q-B7 = RD-N01 to RD-N07); implementation and acceptance results in [IMP-019](PROMPT_014B_IMPLEMENTATION_RECORD.md). The proposal text below is kept as written |
| Last updated | 2026-12-21 |
| Task | TASK-014A.2 (PROMPT-014A.2 §5) |
| Related documents | [PDV2-021 Seller Mini App readiness](../07-product-design-v2/SELLER_MINI_APP_READINESS.md) (D-09 to D-12), [IMP-016](PROMPT_014A_IMPLEMENTATION_RECORD.md) §8, [IMP-017](TELEGRAM_SELLER_VERIFICATION_RECORD.md), [Seller Mini App navigation (PRV-012A)](../06-product-revision/NAV_SELLER_MINI_APP.md), [Screen design inventory](../07-product-design-v2/SCREEN_DESIGN_INVENTORY.md), [Developer handoff](../07-product-design-v2/DEVELOPER_HANDOFF.md), [Revised roadmap](../06-product-revision/REVISED_IMPLEMENTATION_ROADMAP.md) stage 7, [Functional requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md), [Endpoint catalog](../04-technical-design/API_ENDPOINT_CATALOG.md) |

Facts were read in the code and documents at commit `d3ee4d6`. Everything else is a proposal.

## 1. Recommended scope

**PROMPT-014B: a seller who never uses the website can create a store, follow guided setup, configure and manage the store in the Seller Mini App up to the publication checklist.** Products, stock and photos for products move to a separate PROMPT-014C, because photo input on real devices is still unverified (OI-076) and the prompt names store work only.

| In 014B | Screen (PRV-012A, Design V2 previews) | Requirements |
|---|---|---|
| Home with store context and next setup steps | SM-03 (new-seller and established states) | FR-STORE-026 (setup part), FR-STORE-023 |
| Switch or create store, quota shown | SM-20 | FR-STORE-001, FR-STORE-025, D-09, D-11 |
| Guided setup: name and link, payments, delivery or pickup, return policy, business details and disclosures, recovery email, each skippable and resumable | SM-04a–d | FR-STORE-023, FR-AUTH-023, FR-ONB-* |
| Logo step | SM-04 | **Conditional** (§8 Q-B1): file input on devices is unverified |
| Store settings list and detail screens (same forms as setup) | SM-15, SM-16 | FR-STORE-025, D-10 |
| Password check sheet before payment-detail changes; first-password enrolment from the sheet | SM-16 (password sheet) | FR-AUTH-024, FR-AUTH-025, RD-M04 |
| Seller verification: Telegram status, phone by contact sharing, submit for review, waiting and changes requested | SM-19 | FR-ONB-001, FR-ONB-004, FR-ONB-011, RD-K01 |
| Publication checklist ("Go live"), with closed gates explained | SM-17 | FR-STORE-009, FR-AUTH-023, D-12 |
| Pause and resume | SM-15 | FR-STORE lifecycle |
| Account additions: password status and first password, recovery email with code, Telegram sign-in status | SM-18 | FR-AUTH-022 to FR-AUTH-024, D-04, D-05 |

| Not in 014B | Reason |
|---|---|
| Products, quick add, options, stock, product photos (SM-06 to SM-12) | Proposed PROMPT-014C; photos wait for OI-076 |
| Orders and sales summary on Home (SM-13, SM-14, SM-21) | Later milestones (roadmap stages 9–10); Home shows no placeholder figures |
| Store closure | Sensitive (needs a password, RD-M04) and rare; the website keeps it. Proposed for a later prompt (§8 Q-B5) |
| Share sheet with QR code (SM-05) | No store can be published while the legal gate is closed (OI-019); a QR code needs a new library (§8 Q-B4) |
| "Open in seller app" bot buttons (D-21), bot notices (OI-081) | Separate decision (§8 Q-B6) |
| Website screens for removing Telegram sign-in and starting a link from the website (D-03 rest) | Website work; can follow in 014C or a website prompt |
| Employees, roles, branded bots, subscription billing, automated KHQR verification | P2; never in the MVP (AGENTS.md §4) |

## 2. Dependencies

| Dependency | State | Effect on 014B |
|---|---|---|
| Telegram seller identity, Mini App session, seller gateway (PROMPT-014A) | Done; owner-observed on iOS and Desktop (IMP-017) | Ready |
| Store, payment, fulfillment, policy, disclosure, business profile and lifecycle services (IM2, IM3) | Done; ownership checks independent of the sign-in method (D-09) | Reused unchanged |
| Store creation with a Mini App credential | Tested in `TelegramSellerIdentityIntegrationTest` | Ready |
| Other store operations with a Mini App credential | Not tested one by one | Add realm tests per operation |
| Re-authentication with a Mini App credential (`POST /seller/auth/reauthentication`) | Route allowed in the seller gateway; behaviour with a bearer session not covered by a dedicated test | Verify and test first (§3 B-3) |
| Recovery email code flow (D-04), first password (D-05), checklist gate (D-13) | Done | Screens only |
| FR-ONB-011 (Telegram verified when the seller starts in Telegram) | **Not implemented** (no code references it; registration creates only the sign-in link) | Backend change (§3 B-1) |
| Phone verification by contact sharing (RD-K01) | Implemented through the bot webhook and a reply keyboard; the isolated environment disables bot delivery and does not forward the webhook (ADR-036) | Device testing needs a decision (§8 Q-B2, OI-082) |
| File input in Telegram clients (OI-076) | Unverified on every client | Logo, KHQR image and payment ownership evidence uploads (§8 Q-B1) |
| Android client | Untested | Run the §6.4b checklist on Android before or during 014B |
| Independent security review (OI-080) | Not arranged | Required before release, not before building |
| Legal gate (OI-019), approved terms (OI-057) | Closed | Publication stays refused; the checklist explains it |
| Khmer copy (OI-055, RD-K07) | Provisional | New strings marked provisional |

## 3. Backend changes (proposed)

| ID | Change | Notes |
|---|---|---|
| B-1 | **FR-ONB-011:** when a seller registers in the Seller Mini App, record the Telegram account as verified from the validated launch data, without a deep-link step | No migration expected (existing `seller_verification`). Linking an existing account is an edge case: if that seller already has a **different** verified Telegram identity, RD-M02 requires a new verification. Decision needed (OI-083) |
| B-2 | Seller gateway allowlist: add `/api/v1/seller/verification/*` (phone challenges, submissions) and `/api/v1/seller/business-profile`, with methods and body limits; keep the bot notification link routes closed unless Q-B6 says otherwise | Every new route goes into `e2e/seller-gateway.spec.ts` (ADR-036) |
| B-3 | Confirm that re-authentication works with a Mini App bearer session and starts the recent-authentication window for that session only; add tests for payment-detail changes before and after the password check (PAC-AUTH-017) | If it does not work, fix in the identity module; no change to the website flow |
| B-4 | Verification status for the app: confirm the read operation the website uses, and allow it through the gateway | No new data |
| B-5 | Draft media (logo) loaded through the app with the bearer credential, never through a plain image address (RD-M03, Q3) | Frontend helper; `getStoreMedia` exists |
| B-6 | Realm tests: every store operation used by the app, called with a Mini App credential for a store of another seller, is refused without data | Tenant isolation (AGENTS.md §6) |

No new tables are expected. If any change needs a migration, it must be forward-only and leave existing rows unchanged.

## 4. Security requirements

- Ownership and quota are checked on the server for every store operation; the selected store in the app is only a hint (D-11). Forget it on sign-out and unlink.
- Payment details (KHQR, bank details) need a recent password; a seller without a password sets one first (FR-AUTH-025, FR-AUTH-024). The ownership review (RD-J08) and the S-1 rule (review bound to the details seen) stay.
- Never ask for bank passwords, PINs or OTPs. Payment screenshots stay evidence for review, not proof.
- Uploads keep the existing type, size and content checks and private storage; gateway body limits per route.
- Idempotency keys for `createStore`, `submitVerification` and the other operations that already require them, reused after a lost answer.
- Start values open screens only; unknown values open Home (D-22).
- Audit events for every sensitive store change (existing).
- Nothing becomes public: no tunnel without the owner's confirmation; the test bot only.

## 5. Reusable parts

| Part | From |
|---|---|
| Seller app shell, session state machine, memory-only client, start values, Telegram bindings (BackButton, BottomButton, theme, safe areas) | `frontend/apps/seller-miniapp`, `frontend/packages/telegram` (PROMPT-014A) |
| Design System V2 components and tokens (43 components; forms, sheets, list rows, status badges, empty, loading and error states) | `@telecart/ui` (PDV2-020) |
| Form logic and validation for store profile, slug, payments, fulfillment, policies, disclosures and business profile | Seller website screens (IM2, IM3); move shared logic into packages where it is duplicated |
| Generated API client and error codes | `@telecart/api` |
| Visual and accessibility checks, nine viewports, Linux baselines | `frontend/e2e/visual` |
| Isolated device environment and checklist | `scripts/seller-test.sh`, PDV2-021 §6.4a–§6.4b |

## 6. Proposed acceptance criteria

Each criterion needs automated evidence; device criteria also need owner evidence on Android, iOS and Desktop.

| ID | Criterion |
|---|---|
| AC-014B-01 | A Telegram-only seller creates a store from Home within the quota; a repeated request with the same key creates one store; over the quota is refused with a plain message |
| AC-014B-02 | Guided setup saves each step, can skip and resume, keeps entered data after a failure, and the publication checklist reflects each completed step (FR-STORE-023) |
| AC-014B-03 | Payment-detail changes from a Mini App session are refused until a recent password check; a seller without a password is led to set one first; ownership review still applies (PAC-AUTH-017) |
| AC-014B-04 | Recovery email is set and confirmed with a code inside the app; publication stays refused without it (FR-AUTH-023, PAC-STORE-012) |
| AC-014B-05 | A seller created in Telegram meets the Telegram verification requirement without a deep link (FR-ONB-011) |
| AC-014B-06 | Phone verification by contact sharing and submission for review work from the app on real clients, or the documented fallback is shown (depends on Q-B2) |
| AC-014B-07 | Switching stores shows only owned stores; a store ID of another seller, typed or replayed, returns no data; the selection is forgotten on sign-out and unlink |
| AC-014B-08 | Every new gateway route is allowlisted with its method and body limit and covered in `seller-gateway.spec.ts`; website-only and administrator routes stay closed |
| AC-014B-09 | Every new screen meets AGENTS.md §14a: shared components, light and dark, English and Khmer, loading, empty and error states, nine viewports, axe, functional tests, inspected Linux baselines |
| AC-014B-10 | The publication screen explains closed gates (legal review, approval) without internal IDs and never publishes while a gate is closed |
| AC-014B-11 | Pause and resume work from the app with the same rules as the website |
| AC-014B-12 | Full regression (backend `verify`, isolated QA `all` and `visual`, Linux screenshots, contract check, secret and dependency scans) passes and is reported with real numbers |
| AC-014B-13 | Real-device rows for the new screens are recorded in PDV2-021 §6.4b (owner), Android included, or listed as open |

## 7. Suggested order

1. Backend B-1 to B-6 with tests (no screens yet).
2. Home, store switching and creation.
3. Guided setup steps without uploads; settings screens reuse the same forms.
4. Password sheet and payment settings.
5. Verification screen (after Q-B2).
6. Uploads (logo, KHQR image, evidence) only after Q-B1.
7. Full verification, owner device session, documents.

## 8. Decisions needed from the owner

| # | Question | Recommendation |
|---|---|---|
| Q-B1 | Uploads (logo, KHQR image, ownership evidence) depend on file input in Telegram, which is unverified (OI-076). Build them in 014B? | Run the PDV2-021 §6.3 photo test on Android, iOS and Desktop first. Until then, build the steps without uploads and say "add on the website" for the upload part |
| Q-B2 | Phone verification needs the bot webhook. May the **test bot** receive webhook updates in the isolated environment (a separate, webhook-only route on the test tunnel, with the webhook secret), or is phone verification tested only with the development bot? (OI-082) | Allow a webhook route for the test bot only, in the isolated environment, with the existing secret check; the development bot stays unchanged |
| Q-B3 | FR-ONB-011 for a **linked** website account that already has a different verified Telegram identity (OI-083) | Do not replace the verified identity automatically; keep the existing one and require the renewed verification of RD-M02 if the seller wants to change it |
| Q-B4 | Share sheet and QR code in 014B? | Defer until publication is possible; copy link stays available on the website |
| Q-B5 | Store closure in the app? | Keep on the website for now |
| Q-B6 | Bot notice for linking and first password (OI-081) in 014B? | Decide before real seller onboarding; not needed to build the store screens |
| Q-B7 | Is the scope split (014B store, 014C products and photos) approved? | Yes, as proposed |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-21 | TASK-014A.2 | Initial proposal. |
| 1.0.1 | 2026-12-21 | PROMPT-014B | Status: approved and implemented (IMP-019). |
