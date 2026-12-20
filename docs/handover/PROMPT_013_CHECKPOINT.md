# PROMPT-013 Checkpoint — Design System V2 Implementation (paused)

| Attribute | Value |
|---|---|
| Document ID | TC-GOV-005 |
| Version | 1.0.1 |
| Status | **Historical** — describes the pause on 2026-12-20. PROMPT-013 was resumed and finished under PROMPT-013.1; see [PDV2-020](../07-product-design-v2/DESIGN_SYSTEM_V2_IMPLEMENTATION_RECORD.md) and the [Task Register](PROMPT_013_TASK_REGISTER.md) |
| Last updated | 2026-12-20 |
| Applies to | The owner and every agent or sub-agent that continues PROMPT-013 |
| Related documents | [Project Status](../PROJECT_STATUS.md), [Project Resume](../PROJECT_RESUME.md), [Design Decision Register](../07-product-design-v2/DESIGN_DECISION_REGISTER.md), [Implementation Roadmap PDV2-019](../07-product-design-v2/DESIGN_IMPLEMENTATION_ROADMAP.md), [Developer Handoff](../07-product-design-v2/DEVELOPER_HANDOFF.md), [AGENTS.md](../../AGENTS.md) |

---

## 1. Summary

PROMPT-013 (Design System V2 implementation and frontend refactoring) was **paused by the owner on 2026-12-20** so that it can be continued by several specialised sub-agents. It is **not complete**. The work so far is on the local branch **`feat/prompt-013-design-system-v2`**. That branch starts at `22852de` (the baseline and the latest `main` commit, in sync with `origin/main`). `main` was not changed.

| Item | State at pause |
|---|---|
| Baseline commit | `22852de` (expected baseline confirmed; clean tree, in sync with origin) |
| Working branch | `feat/prompt-013-design-system-v2` (local; **not pushed**) |
| Batch A — baseline | Done (§4.1) |
| Checkpoint B record (§3) | Done: decision register 1.3.0 and Risks 1.14.0. PROJECT_STATUS, CHANGELOG and DOCUMENTATION_INDEX updated at this checkpoint |
| Batch B — tokens | Implemented; contrast checked by calculation; **automated token contrast test not written** |
| Batch C — components | Partially done (§4.3) |
| Batch D — layouts | Seller done (unverified in a browser). **Admin and customer not started; the admin shell currently renders unstyled (D-01)** |
| Batch E — seller routes | Partially done (§4.5) |
| Batches F, G, H, I | Not started (F, G) or not run (H, I) |
| Documentation §20 | Not started apart from this checkpoint |
| Commits pushed | None for PROMPT-013 |

## 2. Owner decisions in force (Checkpoint B, recorded in PDV2-002 1.3.0)

| ID | Decision |
|---|---|
| B-01 | Concept C and Product Design V2 approved as the implementation baseline; reasonable refinements allowed. Not an acceptance of IM2, IM3, TASK-011 or open legal or security requirements |
| DD-02 | Keep TeleCart blue |
| DD-04 / OI-077 | Figma optional; OI-077 resolved |
| DD-06 | Respect Telegram theme preferences but keep semantic TeleCart tokens and accessible contrast (no Telegram `hint_color` or `link_color` for text) |
| DD-07 | Native Telegram bottom button used selectively. Not on ordinary tab home screens, and never duplicating an on-page primary action |
| DD-10 | Control borders at least 3:1 and light focus ring 6.29:1, approved. **Must be verified against the implemented backgrounds and states** |

## 3. Environment at pause

| Item | State |
|---|---|
| Development services (kept running at the owner's request) | Backend `scripts/dev.sh backend` (8080/8081), frontend dev servers `scripts/dev.sh frontend` (3000 customer, 3001 seller, 3002 admin), containers `telecart-postgres-1` and `telecart-mailpit-1` |
| QA stack `telecart-qa` | Not running (stopped by `scripts/qa.sh` after each run) |
| Test processes | None running |
| Owner data | PostgreSQL volume, uploads, `.env` and Telegram configuration untouched. No reset, prune or volume command was run |
| Unrelated containers | `laravel-postgres` (not TeleCart) left alone |

The dev servers serve the working tree, so the owner's local admin dashboard currently shows the unstyled shell (D-01) until Batch D finishes for admin.

## 4. Task status

### 4.1 Batch A — baseline (done)

| Check (at `22852de`, before any change) | Result |
|---|---|
| `pnpm test` (frontend unit) | 14 files, **82 passed** |
| `pnpm typecheck`, `pnpm lint`, `pnpm format:check` | Pass |
| `scripts/dev.sh qa backend` (isolated) | **177 tests, 0 failures, 0 errors**, BUILD SUCCESS |
| `scripts/dev.sh qa all` (isolated, synthetic data) | **219 passed, 3 failed, 284 skipped** (skips are by design: capture, audit, feasibility, Linux-only screenshot comparison) |

The 3 baseline failures all come from `ENOENT … test-results/.playwright-artifacts-*/traces/…`. These are trace files deleted while a second Playwright run (the "before" capture) used the same `test-results` folder at the same time. They are test-infrastructure collisions, not product defects. **They have not yet been re-run in isolation (open item A-1):**
- `[mobile] visual.spec.ts › layout: admin-login`
- `[desktop] identity.spec.ts:99 › idle seller session locks…`
- `[desktop] smoke.spec.ts:73 › layouts have no horizontal scrolling…`

**"Before" screenshots.** 210 files (JPEG plus layout-findings JSON) covering every `SCREENS` entry at desktop light-en and dark-en and mobile light-en and light-km. They are stored **outside the repository** in the session scratchpad and **may be lost**. They are reproducible from `22852de`: check out that commit (for example in a separate worktree) and run the capture spec `e2e/visual/capture.spec.ts` with `TELECART_UI_CAPTURE_DIR=<dir>`. Do not commit capture images that show MFA enrolment QR codes or recovery codes, even synthetic ones.

**Screen classification.** Not yet written as a document (part of the §20 screen implementation matrix). Working classification used so far:
- Implement now: seller shell, home, store settings, products, product editor, stock, stock history, verification, security, auth pages; admin shell and overview; customer entry states.
- Future backend: quick add (FR-CAT-020), atomic option save, recovery-email publication gate (FR-AUTH-023).
- Deferred: orders, payments, reporting, admin audit search (OI-070).

### 4.2 Batch B — tokens (implemented, verification partial)

`packages/ui/src/tokens.css` contains the V2 semantic tokens, light and dark (`@media (prefers-color-scheme: dark)` and `[data-theme='dark']`), plus the base-style updates:
- type scale and Khmer line heights
- link underline offset with skip-ink (AUD-06)
- 44 px controls
- control borders and dashed read-only fields
- flat nested cards (UX-08)
- wrapping card headers (UX-13/AUD-01)
- destructive and link button variants
- segmented control and sub-navigation styles

Contrast ratios calculated with the WCAG formula:

| Pair | Ratio |
|---|---|
| Light text on background | 17.43 |
| Light muted text | 6.22 |
| White on primary | 6.81 |
| Light control border on surface | 3.42 |
| Light control border on background | 3.16 |
| Light focus ring | 6.29 |
| Dark white on primary | 5.02 |
| Dark white on hover primary | 5.97 (hover changed from #3A78DC, which was 4.29) |
| Dark control border on surface | 3.41 |
| Dark focus ring | 6.47 |

Known limits:
- `subtle` text on `surface-muted` is 4.38 (light), so do not use that pair.
- The light control border on `surface-muted` is 2.97, which is why read-only fields stay on the surface.

**Open B-1:** add an automated token contrast test (for example `packages/ui/src/tokens.test.ts` parsing `tokens.css`) that asserts the pairs above. **Open B-2:** confirm in a browser against the implemented states (DD-10).

### 4.3 Batch C — components (partial)

| Component | State |
|---|---|
| `AppShell`, `NavItem` (`packages/ui/src/shell.tsx`) | Done. Sidebar on wide screens; one-row top bar with drawer below 1024 px; floating tab bar below 768 px when `tabs` is given. Keeps `#dash-nav`, the `navLabel` ("Main navigation") and the "Menu" button that the e2e fixtures rely on |
| `SegmentedControl` (radio group) | Done; used for the product type (UX-11) |
| `EmptyState` `headingLevel` and `action` | Done (AUD-21 enabler) |
| `AuthLayout` top row in `<header>` | Done (AUD-20). Not yet verified with axe |
| `.tc-subnav` and `.tc-settings-layout` | Done; replace `dash-tabs` in the seller store workspace |
| Bottom sheet below 600 px, grouped list rows, compact mobile tables | CSS done in `dashboard.css`; not verified in a browser |
| `dash-tabs` | Marked **DEPRECATED** in CSS, no longer used by the seller app. **Do not remove yet**: removal comes after migration is verified by the browser and visual suites |
| Toast / `role="status"` notice, settings list row component | Not started (only if needed) |
| Token contrast unit test | Not started (B-1) |

### 4.4 Batch D — layouts

| App | State |
|---|---|
| Seller | Migrated to `AppShell`. Navigation follows IA V2: Home, Products, Stock, Store settings, Stores, Verification, Security. The planned Orders and Settings items were removed (UX-10). Store selector in the sidebar; account, language and sign-out in the sidebar footer. Mobile tab bar: Home, Products, Stock, Store settings. New entry routes `/stock` and `/store` open the active store's section (`ActiveStoreEntry`). Unit-tested; **not yet run in a browser** |
| Admin | **Not started. Defect D-01:** `dashboard.css` no longer contains `.dash-shell`, `.dash-header`, `.dash-nav` or `.dash-main`, so the admin dashboard (still on the old markup, plus `admin-dashboard/src/app.css` overrides for `.admin-shell .dash-nav`) renders unstyled. Migrate it to `AppShell` with an environment label, remove the planned Audit item, and delete the obsolete `.admin-shell .dash-nav*` rules |
| Customer | Not started. Does not use `dash-shell`. Must fix the DD-06 violation in `customer-miniapp/src/app.css`: muted text mapped to `--tg-theme-hint-color` (2.85:1) and links to Telegram `link_color` |

### 4.5 Batch E — seller routes (partial)

Done (unit tests pass; browser suites not yet run):
- **Home:** built only from real data (`/seller/account`, `/seller/stores`, the active store's publication checklist): recovery email, verification status, first store, readiness progress and shortcuts. Fixed a crash when the checklist response has no `items`.
- **Store workspace:**
  - The 9 wrapping tabs are replaced by three areas. Store settings is a vertical list on wide screens and one scrolling row on phones (Store details, Payments, Delivery and pickup, Returns and refunds, Business details, Go live). Products has a Products / Categories sub-navigation. Stock has no sub-navigation.
  - The page h1 is the section name; the store name and status sit above it.
- **Terminology (PRV-014, UX-05)** in English and provisional Khmer:
  - Option, Option type, Choices, Product code.
  - In stock / Held for orders / Can sell; "Can sell = in stock minus items held for orders"; Alert below N.
  - Save as draft, Show in store, Hide from store, Show again, Archive permanently (confirmation dialog: "Yes, archive permanently"), Create options.
  - The yes/no product-type question.
  - Legal-gate text without "OI-019" (two strings and the checklist).
- **Refinements under B-01 (to record in the decision register at completion):**
  - The `IN_STOCK` state badge is renamed "Enough stock" so it does not repeat the new "In stock" quantity column.
  - The publication section is labelled "Go live".
  - Archive confirm button: "Yes, archive permanently".
- **Stock** still saves one row at a time through `AdjustDialog`. No bulk endpoint exists or is used.

Not started:
- Move Pause/Close store out of the publication page (AUD-05).
- Theme colour picker (AUD-04).
- Remaining internal IDs in seller-facing error messages (needs a sweep).
- Forms review (UX-14).
- Width use at 1920 px (UX-15).
- Sharing beyond copy (AUD-09) is deferred.
- Quick add (AUD-02, needs FR-CAT-020) and atomic option save (backend dependency) must **not** be simulated with request sequences.

### 4.6 Batches F–I and documentation (not started)

- **F (admin):**
  - AUD-13: use `toneFor` for store and seller badges in `StoresAdminPage.tsx`.
  - AUD-22: add a shared date formatter and replace `toLocaleDateString` in `SellersAdminPage.tsx:103`.
  - Overview queues without fabricated counts (AUD-14), one-row mobile header (AUD-15).
  - Keep OI-070 accurately classified and verify whether audit export is required.
- **F (customer):**
  - Fix DD-06.
  - Calmer home with no gradient hero.
  - Identity card on home only (AUD-17); language switch inside Telegram (AUD-18).
  - h1 on the unknown-store page (AUD-21). No fabricated products or orders.
- **G (Telegram):**
  - `packages/telegram`: `bindMainButton`, `bindSecondaryButton`, `bindSettingsButton`, `telegramCapabilities`, viewport and safe-area events, header colour per DD-06, with unit tests.
  - OI-076 harness distinguishing browser / emulated / Android / iOS / Desktop.
  - No real-device claims without evidence. No change to the owner's bot configuration. No seller or admin routes through the public gateway.
- **H:** nine viewports × English/Khmer × light/dark; UX-13, UX-05 and AUD-20–22 verification. Native Khmer review stays outstanding (RD-K07).
- **I:**
  - Isolated QA (`scripts/dev.sh qa <suite>`); contract check (`scripts/dev.sh contract`); security and dependency scan; CI.
  - Visual baselines (25 PNGs) regenerated **only** in the Playwright 1.66.0 Linux container, each difference inspected and its reason recorded. Never regenerate blindly.
  - "After" screenshots.
- **§20 documents:**
  - DS V2 implementation status; component migration matrix; screen implementation matrix.
  - UX resolution matrix; design-to-code traceability; before/after screenshot index.
  - Automated verification report; visual regression review; backend dependencies.
  - Telegram feasibility report; manual checklist; roadmap; final 23-section report.

## 5. Modified files and their status

| File | Change | Status |
|---|---|---|
| `docs/07-product-design-v2/DESIGN_DECISION_REGISTER.md` | 1.3.0: B-01; DD-02/04/06/07/10 approved | Complete |
| `docs/00-discovery/RISKS_AND_ASSUMPTIONS.md` | 1.14.0: OI-077 resolved | Complete |
| `frontend/packages/ui/src/tokens.css` | V2 tokens and base styles; segmented control; sub-navigation | Complete, verification partial |
| `frontend/packages/ui/src/dashboard.css` | `tc-shell` layout, tab bar, grouped lists, compact tables, bottom sheet; legacy shell rules removed; `dash-tabs` deprecated | Complete for seller; causes D-01 for admin |
| `frontend/packages/ui/src/shell.tsx` (new) | `AppShell`, `NavItem` | Complete |
| `frontend/packages/ui/src/components.tsx` | `SegmentedControl`; `EmptyState` heading level and action; `AuthLayout` header | Complete |
| `frontend/packages/ui/src/index.ts` | Exports | Complete |
| `frontend/apps/seller-dashboard/src/App.tsx` | AppShell, IA V2 navigation, Home, NotFound h1; planned pages removed | Complete; browser unverified; **D-02** |
| `frontend/apps/seller-dashboard/src/stores/StorePage.tsx` | Area sub-navigation replaces `dash-tabs` | Complete; browser unverified |
| `frontend/apps/seller-dashboard/src/stores/ProductsEntry.tsx` | `ActiveStoreEntry` (Products, Stock, Store settings) | Complete |
| `frontend/apps/seller-dashboard/src/stores/catalog/ProductEditor.tsx` | Product type as Yes/No segmented control | Complete |
| `frontend/apps/seller-dashboard/src/locales.ts`, `locales-v2.ts` (new), `locales-im2.ts`, `locales-im3.ts` | V2 strings and terminology (Khmer provisional) | Complete for seller scope reached so far |
| `frontend/apps/seller-dashboard/src/App.test.tsx`, `stores/stores.test.tsx`, `stores/catalog/catalog.test.tsx` | Assertions updated to the approved wording and IA. New regression checks: no "Soon" or Orders items, `aria-current`, no "OI-019" shown, store switch keeps the section. No assertion removed | Complete |
| `frontend/e2e/catalog.spec.ts`, `stores.spec.ts`, `acceptance/catalog.acceptance.spec.ts`, `audit/audit.spec.ts` | Selectors updated to the approved wording (product type now a radio) | **Not yet run** |

## 6. Latest test results (after the changes, at this checkpoint)

| Check | Result |
|---|---|
| `pnpm typecheck` | Pass |
| `pnpm lint` | Pass |
| `pnpm format:check` | Pass |
| `pnpm test` | 14 files, **82 passed** (same count as baseline; seller 34 of 34) |
| Browser / acceptance / visual / a11y suites | **Not run since the changes.** Expect failures until admin is migrated (D-01) and the CSS gaps (D-02) are closed; visual screenshots will differ by design and need the inspection process in §4.6 |
| Backend | Not re-run (no backend change) |

## 7. Open defects, blockers and dependencies

| ID | Type | Description | Next step |
|---|---|---|---|
| D-01 | Defect (introduced, known) | Admin dashboard unstyled: legacy shell CSS removed before admin migrated | Migrate admin to `AppShell` (Batch D admin), first task on resume |
| D-02 | Defect (introduced, known) | Seller Home and shell markup uses classes with no CSS yet: `seller-home__section`, `__list`, `__row`, `__row--done`, `__icon`, `__text`, `__title`, `__meta`, `__progress`, `__shortcuts`, `tc-shell__home`, `tc-tabbar__item`. The progress bar width uses an inline style (dynamic value; acceptable, but review against §18) | Add the styles (seller `app.css` or shared `dashboard.css`) |
| D-03 | Verification gap | Customer Mini App DD-06 violation (hint and link colours from Telegram) | Batch F customer |
| A-1 | Test infra | The 3 baseline failures were never re-run in isolation | Re-run alone; never run two Playwright runs on one `test-results` folder (use `--output`) |
| B-1, B-2 | Verification gap | Token contrast unit test; DD-10 browser verification | Batch B close-out |
| BE-1 | Backend dependency | Quick add needs FR-CAT-020 (AUD-02) | Separate owner approval; no migration or new API in PROMPT-013 |
| BE-2 | Backend dependency | Atomic option save | Same; keep the working flow, do not chain unsafe requests |
| BE-3 | Backend dependency | Recovery-email publication gate (FR-AUTH-023, AUD-10) | Same |
| EXT-1 | External | Telegram device behaviour unverified (OI-076) | Batch G harness; manual device evidence needed |
| L-1 | Owner review | Khmer copy provisional (RD-K07) | Native review |

## 8. Exact continuation point

1. `git switch feat/prompt-013-design-system-v2` and confirm the tree is clean.
2. **Next task: Batch D — admin.** Migrate `frontend/apps/admin-dashboard/src/App.tsx` to `AppShell`, following the seller `Dashboard` in `frontend/apps/seller-dashboard/src/App.tsx`:
   - keep `#dash-nav`, "Main navigation" and the "Menu" button
   - remove the planned Audit item and the `Planned` component
   - add an environment label in the sidebar footer
   - delete the `.admin-shell .dash-nav*` rules in `admin-dashboard/src/app.css`
   - update `admin-dashboard/src/App.test.tsx`
3. Then D-02 (seller CSS), then the browser suites one at a time in the isolated QA stack (`scripts/dev.sh qa seller`, `catalog`, `admin`, `customer`, `visual`, `a11y`), never in parallel on the same output folder.

## 9. Guidance for parallel sub-agents

Shared files cause conflicts, so give each one a single owner:
- `packages/ui/src/tokens.css`, `dashboard.css`, `components.tsx`, `shell.tsx`, `index.ts`
- the `e2e/visual/__screenshots__` baselines

Suggested work streams, each in its own worktree branched from `feat/prompt-013-design-system-v2`:

| Stream | Scope | Owns | Must not touch |
|---|---|---|---|
| S1 UI foundation | Remaining Batch B/C items, token contrast test (B-1), `dash-tabs` removal after verification | `packages/ui/**` | App code |
| S2 Seller | D-02 CSS, AUD-05, AUD-04, ID sweep, UX-14/15 | `apps/seller-dashboard/**`, seller e2e selectors | `packages/ui` (request changes from S1) |
| S3 Admin | D-01, AUD-13/14/15/22, OI-070 classification | `apps/admin-dashboard/**`, `packages/i18n` (date formatter) | Seller and customer apps |
| S4 Customer + Telegram | D-03 (DD-06), AUD-17/18/21, Batch G, OI-076 harness | `apps/customer-miniapp/**`, `packages/telegram/**` | Bot configuration; public gateway routes |
| S5 QA and docs | Batch H/I runs, visual baseline review in the Linux container, §20 documents, final report | `docs/**`, `e2e/visual/__screenshots__`, QA reports | Product code (report defects to the owning stream) |

Rules for every stream:
- Follow [AGENTS.md](../../AGENTS.md).
- Synthetic data only, through the isolated `telecart-qa` stack. Never the owner's database, accounts, stores or images.
- No database migrations or new business APIs.
- No weakened or deleted assertions.
- No blind baseline regeneration.
- Secret and personal-data scan of the staged diff before every commit.
- Conventional Commits.
- No force-push.
- Stop only the processes the stream started.

S5 runs the browser suites after S1–S4 merge back into the working branch, because the QA stack builds the whole workspace.

## 10. Not done at this checkpoint (on purpose)

- PROMPT-013 is **not** marked complete. No acceptance criteria are claimed as passed.
- Nothing has been pushed. The working branch exists only locally until the owner authorises a push.
- No visual baselines were changed.
- No backend, database or environment change was made.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | PROMPT-013 (pause) | Checkpoint created when the owner paused PROMPT-013 for multi-agent continuation. |
