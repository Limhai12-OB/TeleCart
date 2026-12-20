# TeleCart — Component Library Specification (V2)

| Attribute | Value |
|---|---|
| Document ID | PDV2-012 |
| Version | 1.0.1 |
| Status | Approved as the implementation baseline at Checkpoint B (B-01, 2026-12-20). Implementation results: [PDV2-020](DESIGN_SYSTEM_V2_IMPLEMENTATION_RECORD.md) |
| Last updated | 2026-12-20 |
| Task | TASK-012.2 (PROMPT-012 Batch C) |
| Where to see them | Canvas page "01 · Design System V2": boards *Foundations*, *Component library*, *Micro-interactions*; previews [`design-v2/previews/DS2-Components.jpg`](design-v2/previews/DS2-Components.jpg), [`concepts/previews/C-Foundations.jpg`](concepts/previews/C-Foundations.jpg) |

## 1. How the library is built

There is no Figma file (OI-077, DD-04). The components are **Python functions in one generator** ([`design-v2/generator/ds2.py`](design-v2/generator/ds2.py)). Every screen on the canvas is assembled from them, so a token or component change regenerates all 95 boards consistently. This replaces Figma Auto Layout and instances, but has no Figma variables, variant properties or designer-editable instances. Text on the canvas can be edited, and structural changes are made in the generator.

The **Generator function** column maps each component to its source, and the **`@telecart/ui`** column says what to do in code (Keep / Refine / Redesign / Add, as in DS2 requirements §3).

## 2. Inventory

### 2.1 Actions

| Component | Variants | States | Generator function | `@telecart/ui` |
|---|---|---|---|---|
| Button | primary · secondary · quiet (text) · destructive · destructive-outline · dark; sizes 30 / 36 / 46 / 50; full-width | default, hover, focus, pressed, disabled, loading | `btn`, `dbtn` | Button — **Refine** (sizes, pill radius on mobile, full-width) |
| Icon button | outline circle 40; ghost | same + `aria-label` required | inline | IconButton — Keep |
| Telegram bottom button | main; main + secondary; disabled with note | as Telegram renders; loading via `showProgress` | `bb` | **Add** `TelegramMainButton`, `TelegramSecondaryButton` (binding plus web fallback, DS2-02) |
| Sticky action bar (website) | right-aligned actions; unsaved-changes bar (forms) | — | `dhead` actions | FormActions — **Redesign** |
| Floating action button | **Not used.** Primary actions live in the bottom button or page header (one per screen) | — | — | — |

### 2.2 Forms

| Component | Variants | States | Generator function | `@telecart/ui` |
|---|---|---|---|---|
| Form field wrapper | label above, help or error below | default, focus, error, disabled | `field` | TextField — **Refine** (50 px compact, control-border token) |
| Text, numeric, currency (`$` prefix, `USD` suffix), phone (`+855` prefix), password (reveal), textarea (auto-grow) | — | as above | `field(prefix, suffix, multiline, trail)` | TextField, PasswordField, TextArea — Refine/Keep |
| Grouped field block | name / price / stock in one container | — | Concept C `add_product` | **Add** `FieldGroup` |
| Search | pill 44; with clear | empty, typing, results | inline | Toolbar → **Redesign** `SearchField` |
| Select / combobox | native select for long lists; combobox for categories > 8 | — | `field(trail=chevron)` | Select — Refine (no truncation, UX-11) |
| Chips | single / multi; filter chips | default, selected, disabled | `chips`, `mini_chips` | **Add** `ChipGroup` (DS2-05) |
| Segmented control | 2–4 options | selected, focus | `seg` | **Add** `SegmentedControl` |
| Switch, checkbox, radio, radio card | — | on, off, disabled, focus | `switch`, `opt_card` | Checkbox — Refine (+ Switch); **Add** `RadioCard` |
| Quantity stepper | regular 36, compact 30; direct entry on tap | min, max, disabled | `stepper` | **Add** `Stepper` (DS2-06) |
| OTP input | 6 cells | filled, active, error | `sm_setup_email`, `ad_login` | **Add** `CodeInput` |
| Photo picker tile | empty, uploading (progress), failed (retry), done (cover badge); multiple; reorder | — | `components_board` | FileUpload → **Redesign** `PhotoPicker` (DS2-07, OI-076 fallback text) |
| Language-pair field | one language visible, "+ Add Khmer" reveals the second | — | `components_board` | **Add** `LanguagePairField` (DS2-09) |
| More details disclosure | collapsed with preview chips | collapsed, expanded | Concept C `add_product` | **Add** `Disclosure` (DS2-08) |
| Option matrix | option chips plus price and stock per combination | — | `sm_add_variants`, `web_product_editor` | **Add** `VariantGrid` |

### 2.3 Navigation

| Component | Variants | Generator function | `@telecart/ui` |
|---|---|---|---|
| Telegram header | Close / Back (drawn by Telegram; shown for honesty) | `tgh` | Not built. Telegram owns it |
| Tab bar | seller 4 items, customer 3 items, with badge; floating inset | `tabs` (`tabbar`) | **Add** `TabBar` |
| Desktop sidebar | seller (store switcher) / admin (environment label, queue counts) | `side` | Dashboard header → **Redesign** `Sidebar` |
| Store selector | sidebar button / Home title / sheet | `side`, `sm_switch_store` | **Add** `StoreSwitcher` |
| Tabs | Not used as page navigation (UX-01). Segmented control for status filters | — | `dash-tabs` — **Deprecate** |
| Breadcrumb | One level on the website ("Products › Edit") as the header subtitle | `dhead` | PageHeader → **Redesign** |
| Back | Telegram BackButton; website: browser back plus breadcrumb | — | — |
| Context menu | Bottom sheet of rows on mobile; popover on desktop | `sm_product_edit` | **Add** `ActionSheet` |

### 2.4 Commerce

| Component | Generator function | `@telecart/ui` |
|---|---|---|
| Store header (cover, logo, facts) | Concept C `storefront`, `components_board` | **Add** `StoreHeader` |
| Product card (4:5 image, stock badge, sold-out dimming) | `pcard` | **Add** `ProductCard` |
| Product list row (image, name, price, meta, chevron) | `row` | **Add** `ListRow` (DS2-03) |
| Product gallery (paging dots) | Concept C `product_detail` | ImagePreview → **Consolidate** into `Gallery` |
| Price display (tabular; "From $9.50"; total) | `kv`, Foundations | **Add** `Price` |
| Stock indicator ("Only 2 left", "Sold out", "Low") | `tag` | StatusBadge — Refine |
| Variant selector (named swatches; size chips with sold-out strike-through) | Concept C, `components_board` | **Add** `VariantSelector` |
| Category selector (chips) | `chips` | ChipGroup |
| Cart item (image, option, price, stepper, warning) | `cart_line` | **Add** `CartItem` |
| Order list item (icon by need, order no. and name, meta, status) | `row` + `ORD` | ListRow + Tag |
| Order summary (items, delivery, total) | `kv` | **Add** `OrderSummary` |
| Order timeline (done / now / to do / stopped) | `timeline` | **Add** `Timeline` |
| Payment status tags | `components_board` | Tag vocabulary (§3) |
| Delivery option (radio card with price) | `opt_card` | RadioCard |
| Payment QR panel (white panel, "sample, not payable" in designs) | `qr` | **Add** `PaymentQR`; real QR is the seller's uploaded image, never generated by TeleCart |

### 2.5 Feedback

| Component | Variants | Generator function | `@telecart/ui` |
|---|---|---|---|
| Toast | success, with action; 2 s; above the bottom button | `toast` | **Add** `Toast` |
| Inline alert | info, success, warning, danger | `alert` | Alert — Keep (tone icons) |
| Confirmation | Bottom sheet (mobile) or dialog (desktop); **only** for permanent or money actions (RD-L05) | `sheet`, Foundations | Dialog — Refine; **Add** `BottomSheet` (DS2-04) |
| Drawer / detail panel | Right panel on desktop list + detail | `web_orders` | **Add** `DetailPanel` |
| Empty state | icon, title, one line, one action | `empty` | EmptyState — Keep (+ action slot) |
| Skeleton | list row, card | `sk`, `sm_loading_offline` | Skeleton — Keep (+ row) |
| Error state | icon, plain message, Try again | `components_board` | ErrorMessage — Refine |
| Offline banner | warning tone, stays visible | `alert('warn', …, 'wifi')` | **Add** `OfflineBanner` |
| Progress | setup segments; upload bar; step "n of N" | `progress` | Requirements → **Refine** `SetupProgress` (DS2-11) |

### 2.6 Desktop management

| Component | Generator function | `@telecart/ui` |
|---|---|---|
| Data table (compact rows, right-aligned numbers, inline steppers) | `table`, `name_cell` | DataTable — Refine (regular mode only) |
| Table toolbar (search + filter chips) | `toolbar` | Toolbar — Redesign |
| Pagination | `components_board` | Pagination — Refine (compact: "Load more") |
| Row selection | **Not designed**: no bulk destructive actions in R1.0 (PRV-012D rule 4). Bulk stock is R1.1 | — |
| Metric summary (3 figures, no tiles) | `web_sales`, `components_board` | **Add** `MetricRow` |
| Settings section (left list + form) | `web_settings` | FormSection — Refine |
| Audit record | `components_board`, `ad_audit` | **Add** `AuditRow` |
| Masked field with reveal (reason + MFA) | `ad_business_profile` | **Add** `MaskedField` |

## 3. Status vocabulary (DS2-12, PRV-014)

| Meaning | Tone | Examples |
|---|---|---|
| Good / done | success (dot or check) | In store · Live · Paid · Approved · Completed · Ready for pickup |
| Needs the user | warning (dot) | Check payment · Only 2 left · Low · To do · Needs second approval |
| Stopped | danger (dot or ×) | Sold out · Rejected · Not received · Suspended |
| New / in progress | brand (dot) | New · Pay now · On the way |
| Neutral / waiting on others | neutral (icon) | Draft · Hidden · Waiting for TeleCart · Refunded · Not live yet |

## 4. Component acceptance rules

1. Every component has light and dark, English and Khmer, all listed states and a reduced-motion variant before it is used on a screen (DS2-18).
2. No component nests a card inside a card.
3. Components take text as props. They never hard-code English.
4. Visual regression stories at 320, 390 and 1440 (DS2-18). **Baselines are never updated without inspecting the differences** (AGENTS.md §14a).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | TASK-012.2 | Initial library specification mapped to generator functions and `@telecart/ui`. |
| 1.0.1 | 2026-12-20 | TASK-013.2 | Status updated after Checkpoint B. |
