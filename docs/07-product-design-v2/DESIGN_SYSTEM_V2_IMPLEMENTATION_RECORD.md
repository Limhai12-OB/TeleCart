# Design System V2 Implementation Record (PROMPT-013)

| Attribute | Value |
|---|---|
| Document ID | PDV2-020 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review. Implemented and verified by automation; **owner acceptance and manual checks outstanding** |
| Last updated | 2026-12-20 |
| Task | TASK-013 (PROMPT-013, PROMPT-013.1) |
| Related documents | [Decision Register](DESIGN_DECISION_REGISTER.md), [Roadmap PDV2-019](DESIGN_IMPLEMENTATION_ROADMAP.md), [UX Issue Register](../06-product-revision/UX_ISSUE_REGISTER.md), [Task Register](../handover/PROMPT_013_TASK_REGISTER.md), [Telegram Feasibility PRV-016](../06-product-revision/TELEGRAM_FEASIBILITY_REPORT.md), [Development Standards](../05-implementation-planning/DEVELOPMENT_STANDARDS.md) |

Status words: **Implemented** (code exists), **Verified** (an automated check or an inspected screenshot covers it), **Partial**, **Deferred** (a later stage by design), **Blocked** (needs something outside this task), **Owner review** (a person must confirm).

## 1. Status summary

| Area | Status | Evidence |
|---|---|---|
| Checkpoint B decisions | Recorded | Decision register 1.4.0 |
| Design tokens (light, dark, Khmer) | Implemented, verified | `packages/ui/src/tokens.css`; contrast test `tokens.test.ts` |
| Shared components | Implemented, verified | §2 |
| Seller website | Implemented, verified | §3 |
| Administrator dashboard | Implemented, verified | §3 |
| Customer Mini App (existing screens) | Implemented, verified in browsers only | §3, §8 |
| Telegram bindings | Implemented and unit-tested; **unverified on real devices** | §8 |
| Seller Mini App, catalogue, cart, checkout, orders | Deferred (roadmap steps 5 to 10) | Not started |
| Khmer wording | Implemented, provisional; owner review (RD-K07) | — |

## 2. Component migration matrix

`@telecart/ui` had 30 exported components at `22852de` and has 43 now: 13 new, 0 removed.

| Component | State | Used by |
|---|---|---|
| AppShell, NavItem | New. Sidebar from 1024 px; one-row top bar, menu drawer and optional tab bar below | Seller, admin |
| EnvironmentLabel | New, **not used yet**: the administrator app shows the build name in its brand area | — |
| SubNav | New; replaces the wrapping store tabs (`dash-tabs`, removed) | Seller |
| List, ListRow, ListSkeleton | New; replace nested cards | Seller |
| Disclosure | New; "More details", "Filter and sort" | Seller |
| SearchField, ChipGroup | New; replace stacked filter selects | Seller |
| SegmentedControl | New; replaces long selects | Seller, admin |
| Toast | New | Seller |
| OfflineBanner | New, tested, **not used yet** by any application | — |
| Button | Migrated: destructive, link and small variants; no background fade (contrast) | All |
| TextField, TextArea, Select, PasswordField, Checkbox, FormGrid, FormSection, FormActions | Migrated: 44 px controls, 3:1 borders, sticky action bar | All |
| Card, PageHeader, Toolbar, StatusBadge, Alert, EmptyState, Skeleton, Avatar, Brand | Migrated | All |
| DataTable, Pagination | Migrated: compact rows on phones instead of label/value cards | Seller (both), admin (DataTable) |
| Dialog | Migrated: bottom sheet below 600 px | Seller |
| AuthLayout, FileUpload, ImagePreview, CopyField, Requirements | Migrated | Seller |
| Commerce components (product card, cart line, order timeline, payment proof) | Deferred: no screen uses them yet | — |

## 3. Screen implementation matrix

47 screen states are checked automatically (`frontend/e2e/visual/screens.ts`): seller 31, administrator 9, customer 7.

| Application | Screens | Design reference | Status |
|---|---|---|---|
| Seller | Sign in, register, forgot and reset password, locked session | PDV2-014 website | Implemented, verified |
| Seller | Home (no store, one store, every store status), menu drawer, not found | SW-01 | Implemented, verified |
| Seller | Products, new and edit product, unsaved changes, categories | SW-02, SW-03 | Implemented, verified. Partial against SW-03: separate Khmer and English fields, no atomic option save |
| Seller | Stock, change one row, changed elsewhere, history | SW-04 | Implemented, verified. Rows have no photo (the API returns none) |
| Seller | Store details, payments, delivery, returns, business details, Go live, pause or close | SW-07 | Implemented, verified |
| Seller | Stores, verification, security | PDV2-014 website | Implemented, verified |
| Seller | Orders, sales, share store, quick add | SW-05, SW-06, SM-07 | Deferred or blocked (§7) |
| Admin | Sign in, authenticator, enrolment, overview with real queue counts, verification, sellers, stores, payment reviews, security | AD-01 to AD-03 | Implemented, verified |
| Admin | Product moderation, business profile, legal records, audit history | AD-04, AD-05, AD-07 | Deferred (OI-070, roadmap step 10) |
| Customer | Home, store, missing store, error, Telegram sign-in states | CM entry states | Implemented, verified in browsers |
| Customer | Catalogue, cart, checkout, orders | CM-02 to CM-10 | Deferred (roadmap steps 7 to 9) |

## 4. UX issue resolution matrix

| Issue | Result | What changed or why not |
|---|---|---|
| UX-01, UX-09, UX-10, UX-11, UX-12 | Fixed | Section navigation, one-row header, no "Soon" items, yes/no question, one title per page |
| UX-02 | Improved | "More details", side column, compact rows. The variable product page is still long on phones |
| UX-03 | Partial | Khmer first, descriptions under "More details"; the two languages are still separate fields |
| UX-04 | Partial | Clearer steps and wording. One-step options need an atomic API (§7) |
| UX-05, UX-18 | Fixed | Approved terms; no internal IDs or server text shown |
| UX-06, UX-07, UX-08 | Fixed | Chips, "Filter and sort", compact rows, flat sections |
| UX-13, AUD-01 | Fixed | Card headers wrap; checked at 320 px |
| UX-14 | Fixed in the forms in scope | Consistent markers, saving, locking and messages |
| UX-15 | Improved | Content fills the workspace; settings forms keep a readable maximum width |
| UX-16 | Partial | Bottom sheets on phones. Phone-first seller flows belong to the Mini App |
| UX-17 | Not measured | Interaction counts were not measured again |
| UX-19 | Owner review | Native Khmer review outstanding (RD-K07) |
| AUD-02 | Blocked | Quick add needs FR-CAT-020 |
| AUD-03, AUD-04, AUD-05, AUD-06 | Fixed | One navigation, colour picker, separate pause or close page, Khmer underline offset |
| AUD-07, AUD-08 | Fixed earlier | The accurate "Early build" notice stays on Home |
| AUD-09, AUD-11, AUD-16, AUD-19 | Deferred | Later stages |
| AUD-10 | Blocked | Needs the FR-AUTH-023 backend gate |
| AUD-12 | Blocked | Needs real Telegram clients (OI-076) |
| AUD-13, AUD-14, AUD-15 | Fixed | Status colours, real queue counts, one-row header |
| AUD-17, AUD-18 | Fixed | Identity card on Home only; no language switch inside Telegram |
| AUD-20, AUD-21, AUD-22 | Fixed | Landmarks, one main heading, day-first dates |

## 5. Design-to-code traceability

| Design source | Code |
|---|---|
| PDV2-011 tokens | `frontend/packages/ui/src/tokens.css` |
| PDV2-012 components | `frontend/packages/ui/src/{components,data,lists,filters,feedback,shell,subnav}.tsx` |
| PDV2-014 §3 and PDV2-016 layouts | `frontend/packages/ui/src/dashboard.css`, `shell.tsx` |
| SW-01 Home | `seller-dashboard/src/HomePage.tsx` |
| SW-02, SW-03 Products | `seller-dashboard/src/stores/catalog/` |
| SW-04 Stock | `seller-dashboard/src/stores/inventory/InventoryTab.tsx` |
| SW-07 Store settings | `seller-dashboard/src/stores/StorePage.tsx`, `DisclosuresTab.tsx` |
| AD-01 to AD-03 | `admin-dashboard/src/App.tsx`, `src/admin/` |
| CM entry states | `customer-miniapp/src/` |
| PDV2-011 §2.3 Telegram theme (DD-06) | `frontend/packages/telegram/src/theme.ts` |
| PRV-014 terms | `seller-dashboard/src/locales*.ts` |

## 6. Screenshots before and after

Every reference image is kept under the same name in Git, so no extra copies are stored. Before: `git show 22852de:frontend/e2e/visual/__screenshots__/<name>`. After: the same path on this branch. All images use synthetic data. None shows authenticator enrolment or recovery codes.

### 6.1 Visual regression review

The comparison ran in the Playwright 1.66.0 Linux container. At `22852de` all 25 images matched, so the container is a reliable comparator. With the new design all 25 differed, as intended. The lead looked at each old and new pair before accepting the new image.

| Images | Accepted differences |
|---|---|
| Seller store details, payments, delivery, returns, business details (6) | Light sidebar and inset workspace, section list instead of tabs, neutral surfaces, two-column forms, day-first dates |
| Seller stores, verification (2) | List rows, smaller badges, no repeated small titles |
| Seller products, product editor, categories (5) | Chips, "Filter and sort", compact rows, new terms, photos and status in a side column |
| Seller stock and stock change (3) | Steppers in the table, new terms, bottom sheet on phones |
| Seller sign in, register (2) | Type scale, neutral colours, outlined language choice |
| Admin sign in, sellers, stores, payment reviews (4) | Light shell, details beside the list, status colours, readable file types, no promotional panel |
| Customer home, store (3) | No gradient banner, honest ordering notice, identity card on Home only, money format |
| Seller Home (2), seller menu (1) | New reference images; no earlier version |

## 7. Remaining backend dependencies

| Need | Why | Effect today |
|---|---|---|
| FR-CAT-020 quick add | AUD-02 | Photos and stock are added after the product is created |
| Atomic option save | UX-04 | Option types, options and stock are separate steps. Not imitated with chained requests |
| `Idempotency-Key` on `createVariant` | Review M-8 | Repeating after a lost answer is handled for products, not for single options |
| FR-AUTH-023 recovery email gate | AUD-10 | Home asks for it, publication does not enforce it |
| FR-ADMIN-010, NFR-OBS-005 audit view and search | OI-070 | No endpoint or screen. Audit export is not required in R1.0 |
| Product name in stock movements, photo in inventory | SW-04 | History shows the product code |
| FR-ADMIN-020 to 022 | AUD-16 | Not built |

Administrator lists show only the first page although the API returns a cursor (existing limit).

## 8. Telegram integration and feasibility

PRV-016 stays the feasibility report. Added by this task:

| Capability | State |
|---|---|
| Theme (DD-06): background and text from Telegram; TeleCart muted text, borders, links, status and primary colours; a theme that fails 4.5:1 is ignored | Implemented, unit and browser tested |
| Back button, viewport, safe areas, header colour, haptics | Implemented, unit tested |
| Main, secondary and settings buttons (DD-07) | Implemented, unit tested, **not used**: no current screen qualifies |
| Photo input harness (OI-076) | Browser evidence only. The harness always reports `deviceVerified: false` |
| Telegram for Android, iOS and Desktop | **Not executed.** Owner checklist §10 |

The bot configuration was not changed. No seller or administrator route is exposed through the public development gateway.

## 9. Automated verification

Final code: `a2da822`; `e9f7ae8` adds documents only. Browser runs used an isolated stack with synthetic data, one heavy job at a time. Skipped tests are skipped by design (other project, Linux-only images, capture, audit and nightly sweeps).

| Check | Code | Result |
|---|---|---|
| Unit tests | `42179f6` | **301 passed**, 24 files (82 before this task) |
| Types, lint, formatting | `42179f6` | Pass |
| Full browser run, real backend (`qa all`), with layout and accessibility checks | `e9f7ae8` | **270 passed, 0 failed, 364 skipped** |
| Linux screenshot comparison | `e9f7ae8` | **28 passed, 0 failed** |
| Nine-viewport run with layout, keyboard focus and axe, stubbed data | `670fe4b` | **235 passed, 0 failed, 197 skipped** (before the Security page fix, which adds no layout change) |
| Backend tests | `e9f7ae8` (backend identical to `22852de`) | **177 passed, 0 failed** |
| API contract | `74bf7bc` (contract unchanged since) | Valid: 208 operations, 77 implemented; generated types current |
| Secret scan, full history (gitleaks) | `e9f7ae8` | No leaks |
| Known vulnerabilities (OSV-Scanner, pnpm audit) | Unchanged lockfile and `pom.xml` | None in 453 frontend and 108 backend packages |
| Remote CI (GitHub Actions run 50610395259) | `5e155e2` | **All 5 jobs passed.** The earlier run on `b23add0` failed on QA-D09, a test fault already present at `22852de`; the fix changes one backend test and no product code |

Chromium only. No Safari, Firefox, screen reader or real Telegram client was used.

### 9.1 Independent review

Agent D, who wrote no product code, reviewed the integrated result twice and the last fixes once.

| Pass | Findings | Outcome |
|---|---|---|
| 1 (`50cb6a9`) | 2 high, 9 medium, 6 low | All high and medium closed, confirmed in pass 2. M-8 is closed for products; options depend on the backend |
| 2 (`d0fd6a7`) | 2 medium, 5 low | N-1 to N-7 fixed in `9bfaaac` by the lead with regression tests; closure confirmed in pass 3 |
| 3 (`74bf7bc`, only the last fixes) | 1 medium (R-1), 1 low (R-2) | R-1 fixed by the lead as the reviewer proposed, with a test that fails without the fix; this last fix was not reviewed again. R-2 is a known limit (§11) |

The most important ones existed before the redesign: a step-up code could confirm a decision about another item (H-1, H-2), the same for the seller's password prompt (M-9), and a corrected bank account number, recovery email or new password could be dropped while the password was asked for (N-2, R-1).

## 10. Manual verification checklist (owner)

**Owner-reported on 2026-12-20 (PROMPT-013.2 §3) as checked by the owner:** seller website design, product creation and editing, inventory management, administrator website design, Customer Mini App design, light and dark modes, English and Khmer appearance, mobile responsive layout. This is the owner's own checklist. It is not evidence of exhaustive functional testing, native Khmer language approval, a screen reader pass or real Telegram devices, and it is not formal milestone acceptance.

- [x] (owner-reported) Open the seller site (3001), administrator site (3002) and customer app (3000) and check the look. Formal acceptance is still open.
- [ ] Native Khmer review of every new text (RD-K07), especially "ស្តុកគ្រប់គ្រាន់" and the store settings sections.
- [ ] Telegram for Android, iOS and Desktop: theme, header, back button, safe areas, store link, photo input (OI-076; needs an approved test bot).
- [ ] A screen reader pass (VoiceOver or TalkBack) on sign-in, product editor, stock and an administrator decision.
- [ ] Safari and Firefox; automation covers Chromium only.
- [ ] Choose the riel sign presentation (§11).

## 11. Known limits and open choices

- The ៛ sign is about half the width of a digit in Noto Sans Khmer. It is readable but small. Options: enlarge the sign, or show it after the amount (changes PRV-014). **Owner decision.**
- The offline banner component is not connected to any application yet.
- If signing out fails because of the network, no message is shown (existing).
- The Products page still offers "Add product" for suspended and closing stores (existing).
- Category forms, the business profile and text in open dialogs do not ask before leaving.
- The option form sends only English names (existing).
- Pressing Enter in a payment, delivery or security field locks the form, so keyboard focus can leave the field (R-2; read in the code, not checked in a browser).
- Seller forms whose commands do not ask for a password today are not locked while a request runs.
- A locked session discards unsaved typing.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | TASK-013 | Implementation record: status, components, screens, UX issues, traceability, visual review, dependencies, Telegram, verification, checklist. |
