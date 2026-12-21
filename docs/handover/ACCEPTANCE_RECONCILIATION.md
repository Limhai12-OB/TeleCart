# Acceptance Reconciliation: TASK-011, IM2 and IM3

| Attribute | Value |
|---|---|
| Document ID | TC-GOV-007 |
| Version | 1.2.0 |
| Status | Draft. Sections 1 to 8 are reconciliation, not acceptance. **§9 records the owner's acceptance decisions of PROMPT-014A §5; §10 reconciles the Telegram seller identity criteria after the first real Telegram session (PROMPT-014A.2)** |
| Last updated | 2026-12-21 |
| Task | TASK-013.2 (PROMPT-013.2 §9) |
| Related documents | [IM2 record](../05-implementation-planning/IM2_IMPLEMENTATION_RECORD.md), [IM2 remediation](../05-implementation-planning/IM2_REMEDIATION_RECORD.md), [IM3 record](../05-implementation-planning/IM3_IMPLEMENTATION_RECORD.md), [IM3 verification](../05-implementation-planning/IM3_AUTOMATED_VERIFICATION_REPORT.md), [Coverage matrix](../05-implementation-planning/ACCEPTANCE_TEST_COVERAGE_MATRIX.md), [Manual checks](../05-implementation-planning/MANUAL_VERIFICATION_REQUIREMENTS.md), [Design V2 record](../07-product-design-v2/DESIGN_SYSTEM_V2_IMPLEMENTATION_RECORD.md), [Seller Mini App readiness](../07-product-design-v2/SELLER_MINI_APP_READINESS.md) |

This document compares the recorded acceptance results with the code and tests at commit `954214a`. The historical records stay unchanged.

**How it was checked.** Code and test files were read. No test was run for this document, so "covered by a test" means that the test exists and covers the point. Results of test runs are in [PDV2-020 §9](../07-product-design-v2/DESIGN_SYSTEM_V2_IMPLEMENTATION_RECORD.md) and the PROMPT-013.2 completion report.

**Kinds of evidence.** *Automated*: a test exists. *Owner-reported*: the owner said that they checked it. *Code read*: the behaviour was seen in the code only. These are never merged.

## 1. Result

| Milestone | Recorded | Reconciled now | Recommendation |
|---|---|---|---|
| TASK-011 | Deliverables complete; no numbered acceptance criteria | The documents agree with each other and the code; 14 new test scenarios not executed | Ready for the owner to review and accept as a documentation task |
| IM2 | 160: PASS 147, PARTIAL 9, N/A 4 | 160: **PASS 149, PARTIAL 7, N/A 4** | Ready for an acceptance decision **with the named exceptions** in §3 |
| IM3 | 42: PASS 36, FAIL 1, BLOCKED 2, OWNER VERIFICATION 3 | 42: **PASS 37, FAIL 1, BLOCKED 2, OWNER VERIFICATION 2** | Not free of failures. The owner can accept it with the failure (OI-070) moved to roadmap stage 13, or wait |

Every recorded total was counted again from the table rows, and all of them add up.

## 2. TASK-011 (product revision)

The repository holds **no numbered acceptance list for TASK-011**. This section therefore checks its deliverables and the requirements that it added.

| Item | Count | Checked |
|---|---|---|
| Functional requirements | 354 (336 earlier, 18 new) | 354 unique headings |
| Releases | R1.0 305, R1.1 5, R2 29, R3 11, superseded 4 = 354 | Requirement annotations and the [disposition matrix](../06-product-revision/FEATURE_DISPOSITION_MATRIX.md) agree |
| UX issues | 41 (UX-01 to 19, AUD-01 to 22) | Resolutions are in PDV2-020 §4 |
| New acceptance criteria | 10 (Checkpoint L) | All recorded "Not Executed"; see below |
| New end-to-end scenarios | 4 (E2E-093 to 096) | All recorded "Not Executed"; see below |

New criteria against the code:

| Criteria | State now |
|---|---|
| PAC-AUTH-014, 015, 017; E2E-093, 094 | Cannot run: Telegram seller sessions and sign-in links do not exist |
| PAC-AUTH-016; E2E-095 | Partly covered. `CustomerAuthenticationIntegrationTest` proves that customer tokens do not work for seller or administrator operations. One person being both needs the seller link first |
| PAC-STORE-012 | Cannot pass: publication does not check the recovery email (FR-AUTH-023) |
| PAC-STORE-013 | Not built: only "Copy link" exists, no share action (FR-STORE-024) |
| PAC-CAT-008 | Not built: no single create action with photo, price and stock (FR-CAT-020) |
| PAC-CAT-009; E2E-096 | Behaviour exists: show, hide, show again, permanent archive. `CatalogIntegrationTest` covers the lifecycle. It was never recorded under these identifiers |
| PAC-ADMIN-010, 011 | Not built (FR-ADMIN-021, 022) |

### 2.1 Owner decisions PR-01 to PR-08 against the code

| Decision | Code today | Conflict |
|---|---|---|
| PR-01 Telegram-first sellers | Not implemented. Sellers sign in with username and password | None: planned for roadmap stage 7 |
| PR-02 separate Mini Apps | Only the customer Mini App exists. No administrator or seller route in the customer gateway | None |
| PR-03 explicit publication | New products are always drafts. Showing one is a separate action | None. The combined "Add to store" action is missing |
| PR-04 releases | See §2.2 | No deferred feature was added by TASK-013 |
| PR-05 hide and archive | `ProductService.transition`: hide is reversible, archive is final | None |
| PR-06 payment policy | No order or payment processing exists, only payment settings and their review | None |
| PR-07 administration and legal gate | Screens and legal approval records are not built. The legal gate is closed by default and has no API | None: OI-070 and OI-072 stay open |
| PR-08 roadmap | Stage 6 done, stage 7 not started | None |

### 2.2 Were deferred features built?

**Not by accident, and not since the decision.** IM3 built a few R1.1 parts as API before the release split of 2026-12-19 (RD-L04, which says that no code or data is removed). No backend production code changed in TASK-013.

| R1.1 requirement | What exists | Visible to sellers |
|---|---|---|
| FR-INV-019 bulk stock update | API `bulk-adjustments` | No screen |
| FR-CAT-011 variant images | Optional parameter on image upload | No screen |
| FR-PRICE-009 simple discounts | Product field and validation | No screen |
| FR-INV-015 low-stock alert | Event recorded, nothing sent | No |
| FR-NOTIF-009 low-stock message | Nothing | No |

Low-stock limits (FR-INV-014) are **R1.0**. The store default has a screen; the limit per option has only the API (OI-074).

For R2 and R3 no working feature was found. The modules `cart`, `ordering`, `payment`, `fulfillment`, `aftersales`, `reporting` and `administration` hold only a package description, there are no tables for them, and no screen or client call exists for import, export, analytics, staff, billing, branded bots, ownership transfer, currency conversion or automatic KHQR checks. The API contract describes some of these operations as a design; that is not an implementation.

## 3. IM2

Starting point: [IMP-008 §7](../05-implementation-planning/IM2_REMEDIATION_RECORD.md). All nine partial criteria:

| Criterion | Recorded | Now | Reason |
|---|---|---|---|
| AC-T008-039 concurrent linking | PARTIAL | **PASS** (PROMPT-014A) | Database uniqueness protects it. `TelegramSellerIdentityIntegrationTest`: three sellers' verification links completed at once by one Telegram account verify exactly one; concurrent sign-in links and registrations create at most one active link per side |
| AC-T008-041 linking creates no session | PARTIAL | **PASS** (PROMPT-014A) | The same test counts `auth_session` rows before and after the bot links complete: unchanged, and no sign-in link is created |
| AC-T008-043 linking again after unlinking | PARTIAL | **PASS** (PROMPT-014A) | `theNotificationLinkCanBeLinkedAgainAfterACompletedUnlink`, and Telegram sign-in linked again after a completed unlink |
| AC-T008-048 phone verification | PARTIAL | **PASS** | Synthetic tests, plus the owner-reported live pass in IMP-009 §2 (OI-061) |
| AC-T008-061 concurrent decisions | PARTIAL | **PASS** (PROMPT-014A) | `concurrentReviewDecisionsApplyExactlyOnce`: four approve or reject decisions at once with different keys; exactly one applies, one decision row, one audit event |
| AC-T008-112 store closure | PARTIAL | **PARTIAL** | Closing a draft works. Finalizing and cancelling refuse by design until orders exist (OI-047, OI-066) |
| AC-T008-131 payment screens | PARTIAL | **PARTIAL**, smaller | Component tests now type, save and confirm (`commands.test.tsx`, `inventory.test.tsx`). Evidence upload has no screen test |
| AC-T008-132 delivery and policy screens | PARTIAL | **PARTIAL**, smaller | Component tests now edit and save both with stubbed answers. Pickup and the real backend are not driven from the screen |
| AC-T008-134 administrator verification | PARTIAL | **PASS** | `admin.test.tsx`: evidence, approve, required reason, authenticator step, wrong-seller protection |

AC-T008-025 to 028 (business profile) stay **N/A** in IM2. They were specified later (RD-K03) and are covered by AC-T009-B1 to B3.

UI criteria: recorded PASS 47, PARTIAL 3; now **PASS 49, PARTIAL 1** (50).

| Criterion | Now | Reason |
|---|---|---|
| UI-030 dialogs | **PASS** | Dialogs exist now. Focus trap, Escape and focus return are tested (`data.test.tsx`, `App.test.tsx`), and open dialogs are in the nine-viewport sweep |
| UI-035 keyboard for core workflows | **PARTIAL** | Every screen has a Tab check, but no test completes a whole task by keyboard. The known limit R-2 in PDV2-020 §11 also belongs here |
| UI-036 visible focus | **PASS** | `visual.spec.ts` checks the focus mark on every screen in both themes |

Remediation items: recorded PASS 11, OWNER VERIFICATION 1, PARTIAL 1, BLOCKED 1; now **PASS 12, PARTIAL 1, BLOCKED 1** (14). R-05 (live phone sharing) passes by the owner's report. R-10 (payment-change triggers, OI-063) stays partial. R-12 (required disclosures, OI-019) stays blocked.

## 4. IM3

Starting point: [IMP-009 §8](../05-implementation-planning/IM3_IMPLEMENTATION_RECORD.md).

| Criterion | Recorded | Now | Reason |
|---|---|---|---|
| AC-T009-A5 approved-seller screen | OWNER VERIFICATION | **OWNER VERIFICATION** | Implemented (`VerificationPage.tsx`). No test opens this state, and it is not named in the owner's checklist |
| AC-T009-A6 store selector | OWNER VERIFICATION | **PASS** | Automated, and IMP-010 §7 records four owner checks as passed |
| AC-T009-A8 webhook script | OWNER VERIFICATION | **OWNER VERIFICATION** | Needs a live bot (MV-03). No owner result is recorded |
| AC-T009-B3 administrator view of the business profile | FAIL | **FAIL** | No administrator endpoint or screen exists (OI-070, FR-ADMIN-021) |
| AC-T009-E7 low-stock alert delivered | BLOCKED | **BLOCKED** | Recorded as an event, not sent (OI-071). RD-L04 moved it to R1.1, so it no longer belongs to R1.0 |
| AC-T009-F4 native Khmer review | BLOCKED | **BLOCKED** | No native review (RD-K07). The owner's look at the Khmer screens is not this review |

The [coverage matrix](../05-implementation-planning/ACCEPTANCE_TEST_COVERAGE_MATRIX.md) has no FAIL row, although AC-T009-B3 failed. Read it together with this table.

## 5. Owner checks

The owner reported the checklist in PROMPT-013.2 §3 as done: seller website design, product creation and editing, inventory management, administrator website design, customer Mini App design, light and dark modes, English and Khmer appearance, and the mobile layout.

This is **owner-reported checklist completion**. It does not prove full functional testing, Khmer language quality, screen-reader use or real Telegram devices. Its effect on the [manual checks](../05-implementation-planning/MANUAL_VERIFICATION_REQUIREMENTS.md):

| Check | State |
|---|---|
| MV-05 visual review | Owner-reported for the listed areas. Devices and screens used were not recorded |
| MV-01 real Telegram clients | Open; see the [device procedure](../07-product-design-v2/SELLER_MINI_APP_READINESS.md#6-telegram-device-procedure) |
| MV-02 phone sharing after a new tunnel | One live pass reported (IM3); repeat when the tunnel changes |
| MV-03 webhook after a hostname change | Open |
| MV-04 approved-seller screen | Open |
| MV-06 native Khmer, MV-07 screen reader | Open, before the pilot |
| MV-08 legal review | Open (OI-019, OI-073) |
| MV-09 two administrators | Open, before the pilot |

## 6. Gates that stay closed

| Gate | Keeps closed |
|---|---|
| OI-019 legal disclosures | Store publication. The setting starts as "not approved" and no API changes it. No technical result can open it |
| OI-072 approval records | The audited way to record a legal decision, with two administrators (FR-ADMIN-022) |
| OI-017, OI-021, OI-032, OI-046 | Legal and policy inputs before real paid orders |
| OI-057 seller terms | Only a placeholder version exists. Approved terms are needed before real sellers join |
| OI-073 registration duties | The related checks stay switched off until a legal answer |
| RD-K07, RD-K08 | Native Khmer review and two administrators before the pilot |

## 7. What blocks what

| Open item | Blocks PROMPT-014 | Blocks acceptance | Reason |
|---|---|---|---|
| Owner start instruction | **Yes** | — | Stage 7 needs an explicit instruction |
| Identity questions Q1 to Q4 in the [readiness document](../07-product-design-v2/SELLER_MINI_APP_READINESS.md#5-questions) | **Yes**, for the identity part | — | They define who may sign in and what protects payment details |
| OI-076 photos on real devices | Only the photo part of quick add | — | Identity, store and stock work do not need it |
| OI-060 reload inside one launch | No, but design for it | — | Sellers would meet it too |
| AC-T009-B3 (OI-070) | No | **IM3**, unless the owner defers it | Planned for stage 13 |
| AC-T009-A5, A8 | No | IM3, quick owner checks | Nobody else can do them |
| Seven IM2 partials and UI-035 | No | Owner may accept with exceptions | Missing tests, or behaviour that waits for orders |
| AC-T009-E7 | No | No, if the owner confirms the R1.1 move | RD-L04 |
| AC-T009-F4, screen reader | No | Before the pilot | Needs people, not code |
| OI-019 and the legal gates | No | No; **blocks publication** | Building can continue, publishing cannot |
| OI-056 production email | No | No; before the pilot | The local mailbox is enough for development |

## 8. Decisions asked from the owner

| # | Question | Recommendation |
|---|---|---|
| 1 | Accept TASK-011? | Yes, as documentation. Its new criteria are tested when the features are built |
| 2 | Accept IM2 with seven partial criteria and UI-035? | Yes, with the exceptions listed. Add the three small concurrency and linking tests (039, 043, 061) and the session check (041) in stage 7, which changes this code anyway |
| 3 | Accept IM3 although AC-T009-B3 fails? | Accept conditionally: record B3 as deferred to stage 13, still required for R1.0 and before the pilot |
| 4 | Confirm that AC-T009-E7 moves to R1.1? | Yes, it follows RD-L04 |
| 5 | Check A5 and A8 | Two short checks: MV-04 and MV-03 |

## 9. Owner acceptance decisions (PROMPT-014A §5, 2026-12-21)

The product owner decided the following. Nothing below turns a partial, blocked or failed criterion into a pass; criteria closed later name the evidence.

| Milestone | Owner decision | Conditions that stay |
|---|---|---|
| TASK-011 | **Accepted as a documentation and requirements milestone** | Implementation criteria that were not tested stay open until their features are built and tested |
| IM2 | **Conditionally accepted** with seven partial criteria, UI-035 and the remediation exceptions | PROMPT-014A then closed AC-T008-039, 041, 043 and 061 with tests (§3). Still partial: AC-T008-112, 131, 132. IM2 now counts **PASS 153, PARTIAL 3, N/A 4** |
| IM3 | **Conditionally accepted** | OI-070 and AC-T009-B3 stay **unresolved** and are required for R1.0, at the administration milestone (roadmap stage 13). AC-T009-A5 and A8 stay with the owner |
| Low-stock notification delivery (AC-T009-E7) | **Confirmed for R1.1** (RD-L04) | Stays BLOCKED for R1.0 purposes; it is not counted as passed |
| TASK-013 and TASK-013.2 | **Conditionally accepted** | Intermittent findings, security review requirements and the manual limits (Safari, VoiceOver, native Khmer, devices) stay as recorded |
| Riel sign (PDV2-020 §11) | **Pending owner visual approval** | Not approved; the proposal stays a proposal |

## 10. Telegram seller identity after the first real Telegram session (PROMPT-014A.2, 2026-12-21)

Evidence types: **Automated** = PROMPT-014A tests (IMP-016 §7, §9; not re-run here); **Owner** = owner-observed on Telegram iOS and Desktop, not itemised per device; **Agent** = read-only database and Mailpit checks of the isolated environment ([IMP-017](../05-implementation-planning/TELEGRAM_SELLER_VERIFICATION_RECORD.md)). No criterion has independent evidence (OI-080). The status column of the acceptance criteria and scenario documents changes only where stated.

| Criterion | Evidence | Reconciled state |
|---|---|---|
| PAC-AUTH-014 (valid, stale, replayed, forged launch data) | Automated: `aNewSellerStartsInTelegram…`, `forgedOldAndForeignLaunchData…`; Owner: valid launch offers account creation; Agent: development-bot data refused by the isolated backend (IMP-016 §10) | Automated coverage exists; stale and forged launches **not** observed on real clients. Document status left "Not Executed" until the test-to-criterion mapping is reviewed |
| PAC-AUTH-015 (second seller cannot take a linked Telegram user) | Automated: `anExistingAccountIsLinkedOnly…` (`SELLER_ALREADY_LINKED`), concurrent link test; Agent: no Telegram account ever linked to two sellers | Automated coverage exists; "audit records the refusal" not confirmed in this task (no refusal happened in the session) |
| PAC-AUTH-016 (customer credential refused on seller operations) | Automated: `theSellerAppCredentialIsSeparate…` | Automated only; the one-person-both-roles case was not exercised on a device |
| PAC-AUTH-017 (payment changes need more than a Telegram session) | Automated for the recent-authentication rule (D-07) | Not tested through a payment screen; payment screens are PROMPT-014B (IMP-018 AC-014B-03) |
| E2E-093 (Telegram-first seller to first sale) | Owner: first step only (account creation) | Not executable: store screens, products, legal gate and orders missing |
| E2E-094 (website seller links Telegram) | Owner: link with password, automatic sign-in next time; Agent: one-to-one link, alert email delivered, store, password and verified email unchanged; Automated: website session keeps working after linking | **Executed in the isolated development environment (iOS/Desktop), all expected results observed or verified.** Status in END_TO_END_SCENARIOS set to "Executed — development, not independently reviewed". Android not run |
| E2E-095 (seller who is also a customer) | Automated realm tests | Not executed on a device: the customer app was not used in the session |
| FR-AUTH-020, FR-AUTH-021, FR-AUTH-022 (start, return sign-in, link) | Automated; Owner; Agent | Behaviour observed on iOS and Desktop; Android open |
| FR-ONB-011 (Telegram verified at Telegram registration) | — | **Not implemented** (found in this task; OI-083, IMP-018 B-1) |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | TASK-013.2 | Initial reconciliation. |
| 1.1.0 | 2026-12-21 | TASK-014A | §9 owner acceptance decisions (PROMPT-014A §5); AC-T008-039, 041, 043 and 061 closed with tests; riel sign still pending. |
| 1.2.0 | 2026-12-21 | TASK-014A.2 | §10 Telegram seller identity criteria reconciled after the first real Telegram session; E2E-094 executed in development; FR-ONB-011 gap recorded. |
