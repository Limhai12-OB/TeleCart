# TeleCart — Design V2 Developer Handoff

| Attribute | Value |
|---|---|
| Document ID | PDV2-018 |
| Version | 1.0.1 |
| Status | Approved as the implementation baseline at Checkpoint B (B-01, 2026-12-20). Implementation results: [PDV2-020](DESIGN_SYSTEM_V2_IMPLEMENTATION_RECORD.md) |
| Last updated | 2026-12-20 |
| Task | TASK-012.2 (PROMPT-012 Batch N) |
| Read with | [Design System V2](DESIGN_SYSTEM_V2_SPECIFICATION.md), [Tokens](DESIGN_TOKEN_SPECIFICATION.md), [Components](COMPONENT_LIBRARY_SPECIFICATION.md), [Applications](APPLICATION_DESIGN_SPECIFICATIONS.md), [Interaction](INTERACTION_AND_PROTOTYPE_SPECIFICATION.md), [Responsive](RESPONSIVE_AND_LOCALISATION_SPECIFICATION.md), [Inventory](SCREEN_DESIGN_INVENTORY.md), [Acceptance](DESIGN_ACCEPTANCE_MATRIX.md) |

## 1. Design sources

| Source | Path | Use |
|---|---|---|
| Artboards (HTML) | `docs/07-product-design-v2/design-v2/*.dc.html`, `concepts/C-*.dc.html` | Exact markup, spacing and copy for each screen. Open on the canvas or read as HTML (inline styles = measurements) |
| Previews (2×) | `design-v2/previews/*.jpg`, `concepts/previews/*.jpg` | Visual reference for reviews and visual tests |
| Generator | `design-v2/generator/ds2.py` (+ `ds2_extra.py`); it loads `concepts/generator/genc.py` and `found_part.py`, so copy both generator folders into one directory to run it | Component functions = component specification in code form |
| Board index | `design-v2/boards.json`, `concepts/canvas.json` | Screen ID → artboard, viewport, page |
| Canvas | https://claude.ai/artifact/SmbrHRizXWdLP38gd9Psfx (private to the owner until shared) | Review, comments, prototypes |

The artboards are reference designs, **not production code**. Their markup uses inline styles and must not be copied into the apps. Rebuild the screens with `@telecart/ui` components and tokens.

## 2. Mapping to the frontend architecture (no rewrite)

The current architecture is kept: a pnpm monorepo, React 19, Vite, TypeScript and the packages `ui`, `i18n`, `api-client` and `telegram`.

| Design surface | Target | Change |
|---|---|---|
| Tokens | `packages/ui/src/tokens.css` | Update values and add new tokens (PDV2-011). Keep the names |
| Components | `packages/ui/src/components.tsx`, `forms.tsx`, `data.tsx` | Refine existing components; add new ones (PDV2-012 §2), preferably in new files (`mobile.tsx`, `commerce.tsx`, `feedback.tsx`) to keep diffs reviewable |
| Telegram bindings | `packages/telegram` (already has `startTelegramApp`, `applyTelegramTheme`, `bindBackButton`, `hapticNotify`, `supportsVersion`) | Add `useMainButton`, `useSecondaryButton`, `useSettingsButton`, safe-area variables, `requestContact`, share helpers, `setHeaderColor`, each with a web fallback |
| Seller Mini App | **New app** `apps/seller-miniapp` (ADR-033, PR-02) | Reuses the seller APIs with the new Telegram seller session (PR-01); no separate backend |
| Customer Mini App | `apps/customer-miniapp` | Replace the IM1 identity header (AUD-17) and add catalogue, cart, checkout and orders as the APIs arrive |
| Seller website | `apps/seller-dashboard` | Replace the dashboard header, `dash-tabs` and store tabs with Sidebar + Store settings list. Product editor as one page. Keep routes where possible |
| Administrator | `apps/admin-dashboard` | New sidebar with queue counts; new screens AD-04, AD-05 (list), AD-07, AD-08 as their APIs arrive |
| Copy | `packages/i18n/src/locales` | New keys per screen (English final after review; Khmer provisional, RD-K07). Use the shared date formatter (AUD-22) |

## 3. Component reuse and replacement

| Keep | Refine | Redesign / replace | Add |
|---|---|---|---|
| IconButton, PasswordField, TextArea, LoadingIndicator, Skeleton, Alert, EmptyState, Avatar, Brand, BrandMark, AuthLayout | Button, TextField, Select, Checkbox (+ Switch), FormSection, FormGrid, Requirements → SetupProgress, Card (no nesting), StatusBadge, ErrorMessage, DataTable (regular only), Dialog (regular only), Pagination | FileUpload → PhotoPicker; FormActions → Telegram buttons / sticky bar; Toolbar → SearchField + filter chips; PageHeader; dashboard header → Sidebar; ImagePreview → Gallery; CopyField → ShareSheet; **deprecate** `dash-tabs` | ListRow, BottomSheet, ActionSheet, ChipGroup, SegmentedControl, Stepper, CodeInput, RadioCard, FieldGroup, Disclosure, LanguagePairField, VariantGrid, VariantSelector, TabBar, StoreSwitcher, StoreHeader, ProductCard, Price, CartItem, OrderSummary, Timeline, PaymentQR, Toast, OfflineBanner, DetailPanel, MetricRow, AuditRow, MaskedField |

## 4. Behaviour to implement per screen

Specified in PDV2-014 (screens), PDV2-015 (interactions and Telegram) and PDV2-016 (responsive). For every list and form: loading skeleton, empty state with one action, error with retry, offline banner (DS2-16). Validation runs on blur and on submit, focuses the first error and keeps values. Primary buttons show progress and ignore repeat taps until the server replies (idempotency, AGENTS.md §7).

## 5. Accessibility semantics

- `h1` per screen. `main`, `nav` (`aria-label`), `header` on the website.
- Tab bar: `nav` with links and `aria-current="page"`. Segmented control: `role="tablist"`. Chips: `aria-pressed`. Switch: `role="switch"`. Radio cards: `role="radio"` inside `role="radiogroup"`.
- Sheets and dialogs: `role="dialog"`, `aria-modal`, a labelled title, a focus trap, Escape or Back to close, and focus returned to the trigger.
- Status: `role="status"` for toasts and progress. `role="alert"` for errors. Steppers `aria-live="polite"`.
- Every icon button has a name, and decorative icons are hidden.
- Tests: axe in light, dark, English and Khmer at 320, 390 and 1440 for each new screen.

## 6. Assets

| Asset | Source | Note |
|---|---|---|
| Brand mark | Existing `BrandMark` | Unchanged |
| Icons | Lucide (already used) | Names in the generator `I` dictionary map to Lucide: home, package, warehouse, receipt, share, search, plus, camera, chevron-right, check, ellipsis, list-filter, eye-off, triangle-alert, clock, truck, undo, shield, user, circle-help, file, lock, flag, sliders-horizontal, link, copy, qr-code, send, mail, phone, credit-card, banknote, map-pin, x, image, refresh-cw, wifi-off, upload, chart-column, tag, globe, key-round, scale, eye, archive, log-out, landmark, history, bell |
| Sample product images | `concepts/assets/*.svg` (original, synthetic) | Design and test fixtures only, never shipped as store content |
| Payment QR | Seller's uploaded KHQR image | Never generated by TeleCart. The artboard QR is a non-payable pattern |
| Fonts | Inter, Noto Sans Khmer (bundled) | Unchanged |

## 7. API dependencies

From reading the backend controllers on 2026-12-20 (no backend code changed).

### 7.1 Existing, enough for the design

Seller stores, slug, branding images, payment settings, fulfillment settings, policies, disclosures, publication checklist, publication, pause, resumption and closure (`SellerStoreController`). Categories, products, status transitions, variants and images (`SellerCatalogController`). Inventory, adjustments, bulk adjustments, movements and low-stock settings (`SellerInventoryController`). Account, recovery email and password (`SellerAccountController`). Login, reauthentication, sessions and password reset (`SellerAuthController`). Telegram link tokens (`SellerTelegramController`). Verification (`SellerVerificationController`). Public store, policies and media (`PublicStoreController`). Customer Telegram session (`CustomerController`). Admin auth with MFA, verification, stores, sellers, payment-configuration reviews and product moderation POST.

### 7.2 Missing (new backend work, by roadmap stage)

| Need | Screens | Stage |
|---|---|---|
| Seller Telegram session and registration from Telegram (PR-01) | SM-00, SM-01, SM-02 (session part) | 7 |
| Quick add: create a product with photos, price, stock and intent in one request (FR-CAT-020) | SM-07 | 7 |
| Compound option save (options + combinations + price + stock in one transaction) | SM-09 | 7 |
| Recovery-email gate for publication (FR-AUTH-023, AUD-10) | SM-17 | 7 |
| Home summary (attention items, setup state, weekly confirmed sales) | SM-03, SW-01 | 7 (setup) / 10 (orders) |
| Public catalogue, search, categories, product detail | CM-02, CM-04 | 8 |
| Cart, checkout, atomic order submission with reservation | CM-05 to CM-09 | 9 |
| Orders for sellers and customers; accept, decline, expire | SM-13, SM-14, SW-05, CM-10a, CM-11, CM-12 | 10 |
| Payment instructions, evidence upload, verification, cancellation requests, refund recording | SM-14b/d, CM-10b/c, CM-12b/c | 11 |
| Sales summary query | SM-21, SW-06 | 10 |
| Admin queue counts, product report queue, masked business profile with reveal, legal records, audit search, admin session list | AD-02, AD-04, AD-05, AD-07, AD-08, AD-09 | 13 |

## 8. Screens implementable now vs later

| Now (existing backend; only frontend + Telegram bindings) | After seller Telegram session (stage 7) | After later milestones |
|---|---|---|
| Design System V2 tokens and components; seller website SW-02, SW-03, SW-04, SW-07, SW-08; admin AD-01, AD-03, AD-09 (partial), AD-10; customer CM-01, CM-03, CM-13 | All Seller Mini App screens except orders and sales (SM-00 to SM-12, SM-15 to SM-20) | Customer catalogue (8), cart and checkout (9), orders (10), payments and refunds (11), admin minimum operations (13) |

## 9. Migration considerations

- Change tokens first. Every existing screen restyles with no change to component APIs. Then review the visual diffs one by one.
- Keep routes and test IDs where screens survive. Map old store tabs to the new settings list with redirects.
- `dash-tabs` and the dashboard header are removed only when Sidebar and Store settings ship (stage 6).
- Existing data is untouched. There are no database migrations for design work.
- The website accounts created before RD-L01 keep password sign-in.

## 10. Visual regression strategy

- Keep `frontend/e2e/visual`. Add stories for each new component in four themes (light, dark × English, Khmer) at 320, 390 and 1440 (DS2-18).
- Token changes will change existing baselines. **Update baselines only after inspecting every difference** (AGENTS.md §14a), in a dedicated commit with the reviewed list.
- Compare implementations with the 2× previews in `design-v2/previews` during review. This is not an automated pixel comparison, because the artboards are not production code.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | TASK-012.2 | Initial handoff. |
| 1.0.1 | 2026-12-20 | TASK-013.2 | Status updated after Checkpoint B. |
