# TeleCart — Component Catalog

| Attribute | Value |
|---|---|
| Document ID | PDS-017 |
| Version | 1.2.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Define reusable components. |
| Related documents | [Product Design Index](PRODUCT_DESIGN_INDEX.md), [SRS](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Workflow Index](../02-workflows/WORKFLOW_INDEX.md), [State Machines](../02-workflows/STATE_MACHINES.md) |
| Source references | Design System tokens; screens |

---

> **Design status.** Everything in this document is a proposal pending product owner design review. Visual values, Khmer text and layouts are not approved and have not been usability-tested.

## 1. Summary

60 components. No React or UI framework code is part of this specification.

## 2. Components

### CMP-BTN — Button

| Field | Value |
|---|---|
| Purpose | Trigger an action |
| Anatomy | Container, label, optional leading icon, optional spinner |
| Variants | Primary, secondary, tertiary, destructive |
| Properties | label, variant, size (md, lg), disabled, loading, fullWidth |
| Interaction states | Default, hover, focus, pressed, disabled, loading |
| Accessibility | Native button; visible focus ring; loading announces 'in progress'; min target 44×44 CSS px |
| Responsive | Full width in mobile sticky bars |
| Localization | Label from translation keys; allow two-line Khmer labels without truncation |
| Tokens | color.action.*, radius.md, space.3, font.label |
| Usage | One primary button per view region |
| Misuse restrictions | Never use destructive style for non-destructive actions; never disable without explaining why |
| Screens | SCR-ADM-001, SCR-ADM-002, SCR-ADM-005, SCR-ADM-009, SCR-ADM-010, SCR-ADM-012, SCR-ADM-016, SCR-ADM-019, SCR-ADM-020, SCR-ADM-021, SCR-CUS-005, SCR-CUS-007, SCR-CUS-009, SCR-CUS-010, SCR-CUS-011, SCR-CUS-012, SCR-CUS-014, SCR-CUS-015, SCR-CUS-016, SCR-CUS-017, SCR-CUS-018, SCR-CUS-021, SCR-CUS-022, SCR-SEL-001, SCR-SEL-002, SCR-SEL-003, SCR-SEL-004, SCR-SEL-005, SCR-SEL-006, SCR-SEL-007, SCR-SEL-008, SCR-SEL-011, SCR-SEL-012, SCR-SEL-013, SCR-SEL-014, SCR-SEL-015, SCR-SEL-016, SCR-SEL-017, SCR-SEL-018, SCR-SEL-019, SCR-SEL-021, SCR-SEL-023, SCR-SEL-025, SCR-SEL-026, SCR-SEL-028, SCR-SEL-029, SCR-SEL-030, SCR-SEL-031, SCR-SEL-032, SCR-SEL-033, SCR-SEL-034, SCR-SEL-035, SCR-SEL-036, SCR-SEL-039, SCR-SEL-041, SCR-SEL-042, SCR-SEL-043, SCR-SEL-044, SCR-SEL-045, SCR-SEL-046, SCR-SEL-047, SCR-SHR-001, SCR-SHR-004 |

### CMP-ICONBTN — Icon button

| Field | Value |
|---|---|
| Purpose | Compact action with an icon |
| Anatomy | Icon, container, tooltip |
| Variants | Standard, subtle |
| Properties | icon, accessibleName, size |
| Interaction states | Default, hover, focus, pressed, disabled |
| Accessibility | accessibleName required; 44×44 CSS px target |
| Responsive | Same |
| Localization | Accessible name translated |
| Tokens | icon.size.*, color.text.* |
| Usage | Toolbars, close, overflow |
| Misuse restrictions | Never without an accessible name |
| Screens | SCR-ADM-001, SCR-ADM-002, SCR-ADM-003, SCR-ADM-004, SCR-ADM-005, SCR-ADM-006, SCR-ADM-007, SCR-ADM-008, SCR-ADM-009, SCR-ADM-010, SCR-ADM-011, SCR-ADM-012, SCR-ADM-013, SCR-ADM-014, SCR-ADM-015, SCR-ADM-016, SCR-ADM-017, SCR-ADM-018, SCR-ADM-019, SCR-ADM-020, SCR-ADM-021, SCR-SEL-001, SCR-SEL-002, SCR-SEL-003, SCR-SEL-004, SCR-SEL-005, SCR-SEL-006, SCR-SEL-007, SCR-SEL-008, SCR-SEL-009, SCR-SEL-010, SCR-SEL-011, SCR-SEL-012, SCR-SEL-013, SCR-SEL-014, SCR-SEL-015, SCR-SEL-016, SCR-SEL-017, SCR-SEL-018, SCR-SEL-019, SCR-SEL-020, SCR-SEL-021, SCR-SEL-022, SCR-SEL-023, SCR-SEL-024, SCR-SEL-025, SCR-SEL-026, SCR-SEL-027, SCR-SEL-028, SCR-SEL-029, SCR-SEL-030, SCR-SEL-031, SCR-SEL-032, SCR-SEL-033, SCR-SEL-034, SCR-SEL-035, SCR-SEL-036, SCR-SEL-037, SCR-SEL-038, SCR-SEL-039, SCR-SEL-040, SCR-SEL-041, SCR-SEL-042, SCR-SEL-043, SCR-SEL-044, SCR-SEL-045, SCR-SEL-046, SCR-SEL-047 |

### CMP-INPUT — Text input

| Field | Value |
|---|---|
| Purpose | Single-line text entry |
| Anatomy | Label, field, helper text, error text |
| Variants | Default, with prefix (+855), with suffix |
| Properties | label, value, required, error, helper, maxLength, inputMode |
| Interaction states | Default, focus, filled, error, disabled, read-only |
| Accessibility | Visible label (no placeholder-only labels); error linked with aria-describedby |
| Responsive | Full width on mobile |
| Localization | Khmer input supported; validation messages translated |
| Tokens | color.border.*, font.body, space.2 |
| Usage | All short text fields |
| Misuse restrictions | Never use placeholder as the only label |
| Screens | SCR-ADM-001, SCR-ADM-013, SCR-ADM-019, SCR-CUS-008, SCR-CUS-012, SCR-SEL-001, SCR-SEL-002, SCR-SEL-003, SCR-SEL-007, SCR-SEL-011, SCR-SEL-012, SCR-SEL-015, SCR-SEL-016, SCR-SEL-019, SCR-SEL-021, SCR-SEL-035, SCR-SEL-041, SCR-SEL-045 |

### CMP-PWD — Password input

| Field | Value |
|---|---|
| Purpose | Enter a password |
| Anatomy | Text input + show/hide toggle + policy hint |
| Variants | Sign-in, new password (with policy checklist) |
| Properties | label, value, showToggle, policy |
| Interaction states | As text input |
| Accessibility | Toggle has accessible name and state; never autocomplete on admin MFA codes |
| Responsive | Same |
| Localization | Policy text translated |
| Tokens | As CMP-INPUT |
| Usage | Seller and admin credentials |
| Misuse restrictions | Never log or echo the value |
| Screens | SCR-ADM-001, SCR-SEL-001, SCR-SEL-002, SCR-SEL-004, SCR-SEL-041, SCR-SEL-044 |

### CMP-NUM — Number input

| Field | Value |
|---|---|
| Purpose | Enter integers or amounts |
| Anatomy | Label, field, unit |
| Variants | Integer, amount (USD 2 dp, KHR whole riel) |
| Properties | min, max, step, currency |
| Interaction states | As text input |
| Accessibility | inputMode numeric; unit announced |
| Responsive | Same |
| Localization | Locale number formatting (see localization) |
| Tokens | As CMP-INPUT |
| Usage | Stock, prices, fees |
| Misuse restrictions | Never accept decimals for KHR amounts |
| Screens | SCR-ADM-016, SCR-SEL-019, SCR-SEL-023, SCR-SEL-025, SCR-SEL-032, SCR-SEL-035 |

### CMP-SRCH — Search input

| Field | Value |
|---|---|
| Purpose | Search within the current store or list |
| Anatomy | Field, search icon, clear button |
| Variants | Storefront, table |
| Properties | value, onSubmit, debounce |
| Interaction states | Default, focus, has value, loading |
| Accessibility | role=search; clear button named |
| Responsive | Expands to full width on mobile |
| Localization | Placeholder translated |
| Tokens | As CMP-INPUT |
| Usage | Lists and storefront |
| Misuse restrictions | Never search across tenants |
| Screens | SCR-ADM-007, SCR-CUS-002, SCR-CUS-004, SCR-SEL-027, SCR-SEL-037 |

### CMP-SELECT — Select

| Field | Value |
|---|---|
| Purpose | Choose one option from a list |
| Anatomy | Label, trigger, option list |
| Variants | Native select (default), searchable (long lists) |
| Properties | options, value, required |
| Interaction states | Default, open, focus, error, disabled |
| Accessibility | Native semantics preferred |
| Responsive | Native picker on mobile |
| Localization | Option labels translated |
| Tokens | As CMP-INPUT |
| Usage | Fixed option sets |
| Misuse restrictions | Do not use for fewer than 3 options (use radio) |
| Screens | SCR-SEL-011, SCR-SEL-019, SCR-SEL-023, SCR-SEL-039 |

### CMP-CHECK — Checkbox

| Field | Value |
|---|---|
| Purpose | Select zero or more options |
| Anatomy | Box, label |
| Variants | Single, group |
| Properties | checked, indeterminate, label |
| Interaction states | Default, checked, focus, disabled, error |
| Accessibility | Label clickable; group has legend |
| Responsive | Same |
| Localization | — |
| Tokens | color.action.* |
| Usage | Multi-select, acknowledgements |
| Misuse restrictions | Never pre-check consent or disclosures |
| Screens | SCR-CUS-016, SCR-CUS-022, SCR-SEL-002, SCR-SEL-031 |

### CMP-RADIO — Radio group

| Field | Value |
|---|---|
| Purpose | Choose exactly one option |
| Anatomy | Legend, options with optional description |
| Variants | List, card-style (fulfillment and payment method) |
| Properties | options, value, required |
| Interaction states | Default, selected, focus, disabled (with reason) |
| Accessibility | fieldset/legend; disabled options state reason |
| Responsive | Stacked on mobile |
| Localization | Descriptions translated |
| Tokens | color.action.*, radius.md |
| Usage | Delivery or pickup; payment method |
| Misuse restrictions | Never hide an unavailable payment method silently — show 'temporarily unavailable' |
| Screens | SCR-CUS-008, SCR-CUS-009, SCR-CUS-015, SCR-CUS-019, SCR-SEL-034 |

### CMP-SWITCH — Switch

| Field | Value |
|---|---|
| Purpose | Toggle a setting on or off |
| Anatomy | Track, thumb, label |
| Variants | Standard |
| Properties | checked, label, description |
| Interaction states | Default, on, off, focus, disabled |
| Accessibility | role=switch; state announced |
| Responsive | Same |
| Localization | — |
| Tokens | color.action.* |
| Usage | Enable or disable a method |
| Misuse restrictions | Never for actions that need confirmation |
| Screens | SCR-SEL-015, SCR-SEL-019 |

### CMP-TEXTAREA — Text area

| Field | Value |
|---|---|
| Purpose | Multi-line text |
| Anatomy | Label, field, counter |
| Variants | Standard |
| Properties | maxLength, rows |
| Interaction states | As text input |
| Accessibility | Counter announced politely |
| Responsive | Full width |
| Localization | Khmer wraps correctly |
| Tokens | As CMP-INPUT |
| Usage | Reasons, policies, instructions |
| Misuse restrictions | — |
| Screens | SCR-CUS-008, SCR-CUS-015, SCR-CUS-016, SCR-SEL-017, SCR-SEL-019, SCR-SEL-023, SCR-SEL-034, SCR-SEL-046 |

### CMP-DATE — Date range input

| Field | Value |
|---|---|
| Purpose | Pick a date or date range |
| Anatomy | Label, field(s), calendar |
| Variants | Single, range |
| Properties | start, end, min, max |
| Interaction states | As text input |
| Accessibility | Keyboard-operable calendar; typed entry allowed |
| Responsive | Native picker on mobile |
| Localization | Dates shown in Asia/Phnom_Penh |
| Tokens | As CMP-INPUT |
| Usage | Reports, audit search |
| Misuse restrictions | — |
| Screens | SCR-ADM-015, SCR-SEL-038, SCR-SEL-039 |

### CMP-OTP — Code input

| Field | Value |
|---|---|
| Purpose | Enter a verification or MFA code |
| Anatomy | Label, code field, resend |
| Variants | Phone code, MFA code |
| Properties | length, autocomplete=one-time-code (phone only) |
| Interaction states | Default, error, disabled during cooldown |
| Accessibility | Single field preferred over split boxes for screen readers |
| Responsive | Same |
| Localization | — |
| Tokens | As CMP-INPUT |
| Usage | Phone verification, MFA |
| Misuse restrictions | Never auto-submit on paste without user confirmation for MFA |
| Screens | SCR-ADM-001, SCR-ADM-002, SCR-SEL-007 |

### CMP-CODE — Linking code display

| Field | Value |
|---|---|
| Purpose | Show a single-use bot linking code |
| Anatomy | Code, copy button, expiry |
| Variants | Standard |
| Properties | code, expiresAt |
| Interaction states | Valid, expired |
| Accessibility | Copy button named; expiry announced |
| Responsive | Same |
| Localization | — |
| Tokens | font.mono |
| Usage | Bot linking |
| Misuse restrictions | Never reuse codes |
| Screens | SCR-SEL-043 |

### CMP-UPLOAD — File upload

| Field | Value |
|---|---|
| Purpose | Upload images or files |
| Anatomy | Drop zone/button, file list, progress, error |
| Variants | Image (public), evidence (private), import file |
| Properties | accept, maxSize, multiple, privacy |
| Interaction states | Idle, dragging, uploading, success, error |
| Accessibility | Button-operable; progress announced |
| Responsive | Full width on mobile; camera option on mobile |
| Localization | Messages translated |
| Tokens | color.border.*, radius.md |
| Usage | Images, payment evidence, imports |
| Misuse restrictions | Never preview private evidence outside authorized views |
| Screens | SCR-ADM-018, SCR-CUS-012, SCR-CUS-016, SCR-SEL-012, SCR-SEL-015, SCR-SEL-020, SCR-SEL-026 |

### CMP-CARD — Card

| Field | Value |
|---|---|
| Purpose | Group related content |
| Anatomy | Header, body, footer |
| Variants | Standard, outlined, interactive |
| Properties | title, actions |
| Interaction states | Default, hover (interactive), focus |
| Accessibility | Heading levels respected |
| Responsive | Stacks |
| Localization | — |
| Tokens | color.surface.*, radius.lg, elevation.1 |
| Usage | Summaries |
| Misuse restrictions | — |
| Screens | SCR-ADM-005, SCR-ADM-006, SCR-ADM-008, SCR-ADM-009, SCR-ADM-010, SCR-ADM-013, SCR-ADM-021, SCR-CUS-018 |

### CMP-PCARD — Product card

| Field | Value |
|---|---|
| Purpose | Show a product in a list |
| Anatomy | Image, name, price, stock indicator |
| Variants | Grid, list |
| Properties | product, price, availability |
| Interaction states | Default, focus, unavailable |
| Accessibility | Whole card is one link; image alt from product name |
| Responsive | 2 columns on standard mobile; 3–4 on larger |
| Localization | Long Khmer names wrap to 2 lines then ellipsis with full name in details |
| Tokens | radius.lg, space.2 |
| Usage | Listings |
| Misuse restrictions | Never show converted price without 'approximate' |
| Screens | SCR-CUS-002, SCR-CUS-003, SCR-CUS-004 |

### CMP-GALLERY — Image gallery

| Field | Value |
|---|---|
| Purpose | View product images |
| Anatomy | Main image, thumbnails, counter |
| Variants | Swipe (mobile), thumbnails (desktop) |
| Properties | images, alt |
| Interaction states | Loading, loaded, error |
| Accessibility | Alt text; keyboard navigation; counter announced |
| Responsive | Aspect ratio 1:1 container |
| Localization | Alt text from bilingual content |
| Tokens | radius.md |
| Usage | Product details, media manager |
| Misuse restrictions | — |
| Screens | SCR-CUS-005, SCR-SEL-020 |

### CMP-VARSEL — Variant selector

| Field | Value |
|---|---|
| Purpose | Choose attribute values |
| Anatomy | Attribute label, option chips |
| Variants | Chips, select (many options) |
| Properties | attributes, selection, availability |
| Interaction states | Default, selected, unavailable, focus |
| Accessibility | Unavailable options announced as unavailable, not only greyed |
| Responsive | Chips wrap |
| Localization | Attribute names bilingual |
| Tokens | radius.full, color.border.* |
| Usage | Product details |
| Misuse restrictions | Never let an unavailable combination be added to the cart |
| Screens | SCR-CUS-005 |

### CMP-QTY — Quantity control

| Field | Value |
|---|---|
| Purpose | Change quantity |
| Anatomy | Decrease, value, increase |
| Variants | Standard |
| Properties | value, min, max |
| Interaction states | Default, at min, at max, disabled |
| Accessibility | Buttons named; value announced |
| Responsive | 44×44 CSS px buttons |
| Localization | Numerals per locale |
| Tokens | radius.md |
| Usage | Product details, cart |
| Misuse restrictions | Max = available stock at time of display |
| Screens | SCR-CUS-005, SCR-CUS-006, SCR-CUS-016 |

### CMP-PRICE — Price display

| Field | Value |
|---|---|
| Purpose | Show an amount with currency |
| Anatomy | Amount, currency, optional strike-through, optional approximate value |
| Variants | Standard, discounted, total, approximate |
| Properties | amount, currency, original, approximate |
| Interaction states | — |
| Accessibility | Discount read as 'was … now …' |
| Responsive | Same |
| Localization | USD 2 decimals; KHR whole riel; 'approximate' label for converted values |
| Tokens | font.numeric |
| Usage | All prices |
| Misuse restrictions | Never present a converted amount as the charge |
| Screens | SCR-CUS-005, SCR-CUS-006, SCR-CUS-009, SCR-CUS-011, SCR-CUS-014, SCR-CUS-017, SCR-CUS-021, SCR-SEL-028, SCR-SEL-029 |

### CMP-STOCK — Stock indicator

| Field | Value |
|---|---|
| Purpose | Show availability |
| Anatomy | Icon + text |
| Variants | In stock, low stock (if shown), out of stock |
| Properties | availability, quantity (if visible) |
| Interaction states | — |
| Accessibility | Text, not color alone |
| Responsive | Same |
| Localization | Translated labels |
| Tokens | color.status.* |
| Usage | Storefront, inventory |
| Misuse restrictions | Never expose exact quantity when the store hides it |
| Screens | SCR-CUS-003, SCR-CUS-005, SCR-SEL-022 |

### CMP-BADGE — Status badge

| Field | Value |
|---|---|
| Purpose | Show a canonical state using its display label |
| Anatomy | Icon, label |
| Variants | One per state family (order, payment, fulfillment, store, product, refund) |
| Properties | state |
| Interaction states | — |
| Accessibility | Icon + text; never color alone |
| Responsive | Same |
| Localization | Labels from the state presentation map |
| Tokens | color.status.*, radius.full |
| Usage | Lists and details |
| Misuse restrictions | Never invent labels outside the state presentation map |
| Screens | SCR-ADM-006, SCR-ADM-008, SCR-ADM-011, SCR-ADM-018, SCR-CUS-013, SCR-CUS-014, SCR-SEL-006, SCR-SEL-010, SCR-SEL-014, SCR-SEL-018, SCR-SEL-027, SCR-SEL-028, SCR-SEL-030, SCR-SEL-035, SCR-SEL-040 |

### CMP-APPBAR — Mini App top bar

| Field | Value |
|---|---|
| Purpose | Store identity and entry to search, cart, orders and language |
| Anatomy | Store name/logo, actions |
| Variants | Standard |
| Properties | store, cartCount |
| Interaction states | Default |
| Accessibility | Landmark 'banner'; counts announced |
| Responsive | Respects Telegram safe area (to be validated) |
| Localization | — |
| Tokens | color.surface.* |
| Usage | Customer Mini App |
| Misuse restrictions | Do not duplicate Telegram's own close/back controls (OI-029) |
| Screens | SCR-CUS-002 |

### CMP-SIDENAV — Dashboard side navigation

| Field | Value |
|---|---|
| Purpose | Primary navigation of dashboards |
| Anatomy | Groups, items, active indicator, store selector slot |
| Variants | Expanded, collapsed, drawer (mobile) |
| Properties | items, active |
| Interaction states | Default, active, focus |
| Accessibility | nav landmark; aria-current |
| Responsive | Drawer below tablet breakpoint |
| Localization | Labels translated |
| Tokens | color.surface.*, space.* |
| Usage | Seller and admin dashboards |
| Misuse restrictions | Never show items the role cannot use |
| Screens | SCR-ADM-001, SCR-ADM-002, SCR-ADM-003, SCR-ADM-004, SCR-ADM-005, SCR-ADM-006, SCR-ADM-007, SCR-ADM-008, SCR-ADM-009, SCR-ADM-010, SCR-ADM-011, SCR-ADM-012, SCR-ADM-013, SCR-ADM-014, SCR-ADM-015, SCR-ADM-016, SCR-ADM-017, SCR-ADM-018, SCR-ADM-019, SCR-ADM-020, SCR-ADM-021, SCR-SEL-001, SCR-SEL-002, SCR-SEL-003, SCR-SEL-004, SCR-SEL-005, SCR-SEL-006, SCR-SEL-007, SCR-SEL-008, SCR-SEL-009, SCR-SEL-010, SCR-SEL-011, SCR-SEL-012, SCR-SEL-013, SCR-SEL-014, SCR-SEL-015, SCR-SEL-016, SCR-SEL-017, SCR-SEL-018, SCR-SEL-019, SCR-SEL-020, SCR-SEL-021, SCR-SEL-022, SCR-SEL-023, SCR-SEL-024, SCR-SEL-025, SCR-SEL-026, SCR-SEL-027, SCR-SEL-028, SCR-SEL-029, SCR-SEL-030, SCR-SEL-031, SCR-SEL-032, SCR-SEL-033, SCR-SEL-034, SCR-SEL-035, SCR-SEL-036, SCR-SEL-037, SCR-SEL-038, SCR-SEL-039, SCR-SEL-040, SCR-SEL-041, SCR-SEL-042, SCR-SEL-043, SCR-SEL-044, SCR-SEL-045, SCR-SEL-046, SCR-SEL-047 |

### CMP-TABS — Tabs

| Field | Value |
|---|---|
| Purpose | Switch between views of one object |
| Anatomy | Tab list, panels |
| Variants | Standard, scrollable |
| Properties | tabs, active |
| Interaction states | Default, selected, focus |
| Accessibility | ARIA tabs pattern |
| Responsive | Scrollable on mobile |
| Localization | Labels translated |
| Tokens | color.action.* |
| Usage | Order details sections |
| Misuse restrictions | Not for primary navigation |
| Screens | SCR-ADM-006, SCR-ADM-012, SCR-SEL-028, SCR-SEL-038 |

### CMP-BREAD — Breadcrumbs

| Field | Value |
|---|---|
| Purpose | Show location in dashboard hierarchy |
| Anatomy | Links, separator, current |
| Variants | Standard |
| Properties | items |
| Interaction states | Default, focus |
| Accessibility | nav with aria-label; current page marked |
| Responsive | Collapsed to back link on mobile |
| Localization | — |
| Tokens | font.small |
| Usage | Dashboard detail pages |
| Misuse restrictions | Not in the Mini App |
| Screens | SCR-ADM-001, SCR-ADM-002, SCR-ADM-003, SCR-ADM-004, SCR-ADM-005, SCR-ADM-006, SCR-ADM-007, SCR-ADM-008, SCR-ADM-009, SCR-ADM-010, SCR-ADM-011, SCR-ADM-012, SCR-ADM-013, SCR-ADM-014, SCR-ADM-015, SCR-ADM-016, SCR-ADM-017, SCR-ADM-018, SCR-ADM-019, SCR-ADM-020, SCR-ADM-021, SCR-SEL-001, SCR-SEL-002, SCR-SEL-003, SCR-SEL-004, SCR-SEL-005, SCR-SEL-006, SCR-SEL-007, SCR-SEL-008, SCR-SEL-009, SCR-SEL-010, SCR-SEL-011, SCR-SEL-012, SCR-SEL-013, SCR-SEL-014, SCR-SEL-015, SCR-SEL-016, SCR-SEL-017, SCR-SEL-018, SCR-SEL-019, SCR-SEL-020, SCR-SEL-021, SCR-SEL-022, SCR-SEL-023, SCR-SEL-024, SCR-SEL-025, SCR-SEL-026, SCR-SEL-027, SCR-SEL-028, SCR-SEL-029, SCR-SEL-030, SCR-SEL-031, SCR-SEL-032, SCR-SEL-033, SCR-SEL-034, SCR-SEL-035, SCR-SEL-036, SCR-SEL-037, SCR-SEL-038, SCR-SEL-039, SCR-SEL-040, SCR-SEL-041, SCR-SEL-042, SCR-SEL-043, SCR-SEL-044, SCR-SEL-045, SCR-SEL-046, SCR-SEL-047 |

### CMP-TABLE — Data table

| Field | Value |
|---|---|
| Purpose | Show records with sorting and actions |
| Anatomy | Header, rows, cells, row actions, selection (approved bulk only) |
| Variants | Standard, compact |
| Properties | columns, rows, sort, selection |
| Interaction states | Loading, empty, error, row hover, row focus |
| Accessibility | Table semantics; sortable headers announced; row actions named |
| Responsive | Becomes stacked cards below tablet breakpoint |
| Localization | Column headers translated |
| Tokens | color.border.*, space.* |
| Usage | Lists in dashboards |
| Misuse restrictions | Never mix data from multiple stores |
| Screens | SCR-ADM-004, SCR-ADM-007, SCR-ADM-009, SCR-ADM-010, SCR-ADM-011, SCR-ADM-014, SCR-ADM-015, SCR-ADM-016, SCR-ADM-019, SCR-ADM-020, SCR-SEL-016, SCR-SEL-018, SCR-SEL-019, SCR-SEL-022, SCR-SEL-024, SCR-SEL-025, SCR-SEL-026, SCR-SEL-027, SCR-SEL-030, SCR-SEL-033, SCR-SEL-034, SCR-SEL-035, SCR-SEL-036, SCR-SEL-037, SCR-SEL-038, SCR-SEL-042 |

### CMP-PAGE — Pagination

| Field | Value |
|---|---|
| Purpose | Move through pages |
| Anatomy | Previous, page info, next |
| Variants | Numbered (dashboard), load more (Mini App) |
| Properties | page, pageSize (≤ 100) |
| Interaction states | Default, disabled at ends |
| Accessibility | Labelled navigation |
| Responsive | Load more on mobile |
| Localization | — |
| Tokens | space.* |
| Usage | All lists |
| Misuse restrictions | — |
| Screens | SCR-ADM-004, SCR-ADM-007, SCR-ADM-015, SCR-CUS-003, SCR-CUS-013, SCR-SEL-018, SCR-SEL-022, SCR-SEL-024, SCR-SEL-027, SCR-SEL-037, SCR-SEL-040 |

### CMP-FILTER — Filter panel

| Field | Value |
|---|---|
| Purpose | Narrow lists |
| Anatomy | Filter controls, apply, reset, active chips |
| Variants | Inline (desktop), sheet (mobile) |
| Properties | filters, values |
| Interaction states | Default, active |
| Accessibility | Active filter count announced |
| Responsive | Sheet on mobile |
| Localization | — |
| Tokens | space.* |
| Usage | Lists |
| Misuse restrictions | Never hide that filters are active |
| Screens | SCR-ADM-004, SCR-ADM-007, SCR-ADM-011, SCR-ADM-014, SCR-ADM-015, SCR-CUS-003, SCR-SEL-018, SCR-SEL-022, SCR-SEL-024, SCR-SEL-027 |

### CMP-RANGE — Range input

| Field | Value |
|---|---|
| Purpose | Enter min and max values |
| Anatomy | Two number inputs |
| Variants | Price range |
| Properties | min, max |
| Interaction states | Default, error |
| Accessibility | Labelled pair |
| Responsive | Stacked on small mobile |
| Localization | Currency formatting |
| Tokens | As CMP-INPUT |
| Usage | P1 price filter |
| Misuse restrictions | — |
| Screens | SCR-CUS-022 |

### CMP-DIALOG — Dialog

| Field | Value |
|---|---|
| Purpose | Confirm or collect focused input |
| Anatomy | Title, body, actions |
| Variants | Confirmation, destructive confirmation, form |
| Properties | title, open, destructive |
| Interaction states | Open, closing |
| Accessibility | Focus trapped; returns focus; Escape closes (except mid-submit) |
| Responsive | Full-screen on small mobile |
| Localization | — |
| Tokens | elevation.3, radius.lg, layer.modal |
| Usage | Confirmations |
| Misuse restrictions | Never for long workflows |
| Screens | SCR-ADM-006, SCR-ADM-008, SCR-SEL-014, SCR-SEL-023, SCR-SEL-028, SCR-SEL-031, SCR-SEL-032, SCR-SEL-033, SCR-SEL-042, SCR-SEL-044, SCR-SEL-045 |

### CMP-SHEET — Bottom sheet

| Field | Value |
|---|---|
| Purpose | Mobile secondary task |
| Anatomy | Handle, title, content, actions |
| Variants | Standard |
| Properties | open |
| Interaction states | Open, closing |
| Accessibility | As dialog |
| Responsive | Mini App primary pattern |
| Localization | — |
| Tokens | elevation.3, layer.modal |
| Usage | Mini App filters, language, cancellation |
| Misuse restrictions | — |
| Screens | SCR-CUS-007, SCR-CUS-015, SCR-CUS-019, SCR-CUS-022 |

### CMP-DRAWER — Side drawer

| Field | Value |
|---|---|
| Purpose | Detail or task alongside a list |
| Anatomy | Header, content, actions |
| Variants | Standard |
| Properties | open, width |
| Interaction states | Open |
| Accessibility | As dialog |
| Responsive | Full screen on mobile |
| Localization | — |
| Tokens | elevation.3, layer.drawer |
| Usage | Payment verification |
| Misuse restrictions | — |
| Screens | SCR-SEL-029 |

### CMP-ALERT — Inline alert

| Field | Value |
|---|---|
| Purpose | Persistent contextual message |
| Anatomy | Icon, title, text, optional action |
| Variants | Info, success, warning, danger |
| Properties | variant, title |
| Interaction states | — |
| Accessibility | role=status or alert by severity; icon + text |
| Responsive | Full width |
| Localization | Translated |
| Tokens | color.status.* |
| Usage | Explaining states and constraints |
| Misuse restrictions | Never use success style for unverified payments |
| Screens | SCR-ADM-003, SCR-ADM-013, SCR-ADM-017, SCR-CUS-002, SCR-CUS-006, SCR-CUS-009, SCR-CUS-010, SCR-CUS-011, SCR-CUS-012, SCR-CUS-014, SCR-CUS-017, SCR-CUS-021, SCR-SEL-001, SCR-SEL-003, SCR-SEL-004, SCR-SEL-005, SCR-SEL-006, SCR-SEL-008, SCR-SEL-009, SCR-SEL-013, SCR-SEL-015, SCR-SEL-026, SCR-SEL-039, SCR-SEL-043, SCR-SEL-047 |

### CMP-BANNER — Page banner

| Field | Value |
|---|---|
| Purpose | Page-level persistent state |
| Anatomy | Icon, text, action |
| Variants | Test mode, restricted account, maintenance, store paused |
| Properties | variant |
| Interaction states | — |
| Accessibility | role=status |
| Responsive | Sticky at top |
| Localization | Translated |
| Tokens | color.status.* |
| Usage | Test orders, restrictions |
| Misuse restrictions | Test mode banner must always be visible on test orders |
| Screens | SCR-ADM-014, SCR-SEL-036, SCR-SEL-047, SCR-SHR-005 |

### CMP-TOAST — Toast

| Field | Value |
|---|---|
| Purpose | Brief confirmation of a completed action |
| Anatomy | Text, optional undo |
| Variants | Success, error |
| Properties | message, duration |
| Interaction states | Showing, dismissed |
| Accessibility | role=status; not the only place errors appear; pauses on hover/focus |
| Responsive | Bottom on mobile, above sticky bar |
| Localization | Translated |
| Tokens | layer.toast |
| Usage | Saved, copied |
| Misuse restrictions | Never for errors that need action |
| Screens | SCR-ADM-001, SCR-ADM-002, SCR-ADM-003, SCR-ADM-004, SCR-ADM-005, SCR-ADM-006, SCR-ADM-007, SCR-ADM-008, SCR-ADM-009, SCR-ADM-010, SCR-ADM-011, SCR-ADM-012, SCR-ADM-013, SCR-ADM-014, SCR-ADM-015, SCR-ADM-016, SCR-ADM-017, SCR-ADM-018, SCR-ADM-019, SCR-ADM-020, SCR-ADM-021, SCR-CUS-001, SCR-CUS-002, SCR-CUS-003, SCR-CUS-004, SCR-CUS-005, SCR-CUS-006, SCR-CUS-007, SCR-CUS-008, SCR-CUS-009, SCR-CUS-010, SCR-CUS-011, SCR-CUS-012, SCR-CUS-013, SCR-CUS-014, SCR-CUS-015, SCR-CUS-016, SCR-CUS-017, SCR-CUS-018, SCR-CUS-019, SCR-CUS-020, SCR-CUS-021, SCR-CUS-022, SCR-SEL-001, SCR-SEL-002, SCR-SEL-003, SCR-SEL-004, SCR-SEL-005, SCR-SEL-006, SCR-SEL-007, SCR-SEL-008, SCR-SEL-009, SCR-SEL-010, SCR-SEL-011, SCR-SEL-012, SCR-SEL-013, SCR-SEL-014, SCR-SEL-015, SCR-SEL-016, SCR-SEL-017, SCR-SEL-018, SCR-SEL-019, SCR-SEL-020, SCR-SEL-021, SCR-SEL-022, SCR-SEL-023, SCR-SEL-024, SCR-SEL-025, SCR-SEL-026, SCR-SEL-027, SCR-SEL-028, SCR-SEL-029, SCR-SEL-030, SCR-SEL-031, SCR-SEL-032, SCR-SEL-033, SCR-SEL-034, SCR-SEL-035, SCR-SEL-036, SCR-SEL-037, SCR-SEL-038, SCR-SEL-039, SCR-SEL-040, SCR-SEL-041, SCR-SEL-042, SCR-SEL-043, SCR-SEL-044, SCR-SEL-045, SCR-SEL-046, SCR-SEL-047 |

### CMP-TIP — Tooltip

| Field | Value |
|---|---|
| Purpose | Short supplementary hint |
| Anatomy | Trigger, bubble |
| Variants | Standard |
| Properties | text |
| Interaction states | Hidden, shown |
| Accessibility | Shown on focus and hover; not for essential information |
| Responsive | Tap-to-show on touch |
| Localization | Translated |
| Tokens | layer.tooltip |
| Usage | Icon explanations |
| Misuse restrictions | Never hide required information in a tooltip |
| Screens | SCR-ADM-001, SCR-ADM-002, SCR-ADM-003, SCR-ADM-004, SCR-ADM-005, SCR-ADM-006, SCR-ADM-007, SCR-ADM-008, SCR-ADM-009, SCR-ADM-010, SCR-ADM-011, SCR-ADM-012, SCR-ADM-013, SCR-ADM-014, SCR-ADM-015, SCR-ADM-016, SCR-ADM-017, SCR-ADM-018, SCR-ADM-019, SCR-ADM-020, SCR-ADM-021, SCR-SEL-001, SCR-SEL-002, SCR-SEL-003, SCR-SEL-004, SCR-SEL-005, SCR-SEL-006, SCR-SEL-007, SCR-SEL-008, SCR-SEL-009, SCR-SEL-010, SCR-SEL-011, SCR-SEL-012, SCR-SEL-013, SCR-SEL-014, SCR-SEL-015, SCR-SEL-016, SCR-SEL-017, SCR-SEL-018, SCR-SEL-019, SCR-SEL-020, SCR-SEL-021, SCR-SEL-022, SCR-SEL-023, SCR-SEL-024, SCR-SEL-025, SCR-SEL-026, SCR-SEL-027, SCR-SEL-028, SCR-SEL-029, SCR-SEL-030, SCR-SEL-031, SCR-SEL-032, SCR-SEL-033, SCR-SEL-034, SCR-SEL-035, SCR-SEL-036, SCR-SEL-037, SCR-SEL-038, SCR-SEL-039, SCR-SEL-040, SCR-SEL-041, SCR-SEL-042, SCR-SEL-043, SCR-SEL-044, SCR-SEL-045, SCR-SEL-046, SCR-SEL-047 |

### CMP-SKL — Skeleton

| Field | Value |
|---|---|
| Purpose | Placeholder while content loads |
| Anatomy | Blocks matching layout |
| Variants | Card, list, table, text |
| Properties | shape |
| Interaction states | Animated, reduced motion static |
| Accessibility | aria-busy on container |
| Responsive | Matches layout |
| Localization | — |
| Tokens | color.surface.muted, motion.* |
| Usage | Initial loads |
| Misuse restrictions | Not for actions in progress (use spinner) |
| Screens | SCR-CUS-001 |

### CMP-EMPTY — Empty state

| Field | Value |
|---|---|
| Purpose | Explain absence of data and next step |
| Anatomy | Illustration (optional), title, text, action |
| Variants | Standard |
| Properties | title, action |
| Interaction states | — |
| Accessibility | Heading + text |
| Responsive | Same |
| Localization | Translated |
| Tokens | space.* |
| Usage | Empty lists |
| Misuse restrictions | Never blame the user |
| Screens | SCR-CUS-004 |

### CMP-ERR — Error state

| Field | Value |
|---|---|
| Purpose | Explain a failure and recovery |
| Anatomy | Icon, title, text, retry or exit |
| Variants | Not found, access denied, connection, session expired, unavailable store |
| Properties | variant |
| Interaction states | — |
| Accessibility | Heading + text; focus moved to title |
| Responsive | Same |
| Localization | Translated |
| Tokens | color.status.danger |
| Usage | Full-page failures |
| Misuse restrictions | Never reveal another tenant's data existence |
| Screens | SCR-CUS-001, SCR-CUS-020, SCR-SHR-001, SCR-SHR-002, SCR-SHR-003, SCR-SHR-004, SCR-SHR-005 |

### CMP-PROGRESS — Progress indicator

| Field | Value |
|---|---|
| Purpose | Show determinate or indeterminate progress |
| Anatomy | Bar or spinner, label |
| Variants | Bar, spinner |
| Properties | value |
| Interaction states | Running, complete |
| Accessibility | Progress role with label |
| Responsive | Same |
| Localization | — |
| Tokens | color.action.* |
| Usage | Imports, uploads |
| Misuse restrictions | — |
| Screens | SCR-SEL-026 |

### CMP-STEPPER — Checkout steps

| Field | Value |
|---|---|
| Purpose | Show checkout position |
| Anatomy | Steps with labels |
| Variants | Two-step checkout |
| Properties | current |
| Interaction states | — |
| Accessibility | Current step announced |
| Responsive | Compact on mobile |
| Localization | Translated |
| Tokens | color.action.* |
| Usage | Checkout |
| Misuse restrictions | — |
| Screens | SCR-CUS-008, SCR-CUS-009 |

### CMP-STICKY — Sticky action bar

| Field | Value |
|---|---|
| Purpose | Keep the primary action reachable on mobile |
| Anatomy | Summary, primary button |
| Variants | Product, cart, checkout |
| Properties | summary, action |
| Interaction states | Default, loading, disabled |
| Accessibility | Not covering focused fields; respects keyboard |
| Responsive | Bottom, above safe area (to be validated) |
| Localization | — |
| Tokens | layer.sticky, elevation.2 |
| Usage | Mini App primary actions |
| Misuse restrictions | Never cover form errors |
| Screens | SCR-CUS-005, SCR-CUS-006, SCR-CUS-008 |

### CMP-TIMELINE — Order timeline

| Field | Value |
|---|---|
| Purpose | Show progress and history of an order or case |
| Anatomy | Events with time, actor role, label |
| Variants | Customer (simplified labels), seller (detailed), admin (with audit) |
| Properties | events, audience |
| Interaction states | — |
| Accessibility | Ordered list; times in Asia/Phnom_Penh |
| Responsive | Same |
| Localization | Translated labels |
| Tokens | color.status.*, font.small |
| Usage | Order and case details |
| Misuse restrictions | Customer view never shows internal-only states |
| Screens | SCR-ADM-012, SCR-CUS-010, SCR-CUS-014, SCR-CUS-017, SCR-SEL-028, SCR-SEL-031 |

### CMP-EVIDENCE — Payment evidence preview

| Field | Value |
|---|---|
| Purpose | Show submitted evidence beside the checklist |
| Anatomy | Image viewer, reference, submitted time, duplicate flag |
| Variants | Standard |
| Properties | file, reference |
| Interaction states | Loading, loaded, error |
| Accessibility | Image has description 'payment evidence submitted by customer'; zoom keyboard-operable |
| Responsive | Stacks on mobile |
| Localization | — |
| Tokens | radius.md |
| Usage | Payment verification |
| Misuse restrictions | Never labelled as proof of payment |
| Screens | SCR-SEL-029 |

### CMP-QRPANEL — QR payment instruction panel

| Field | Value |
|---|---|
| Purpose | Show the seller's KHQR or bank details from the snapshot |
| Anatomy | QR image, account name, amount, currency, deadline, copy actions |
| Variants | KHQR, bank transfer, MFA enrolment QR (admin) |
| Properties | snapshot, amount, deadline |
| Interaction states | Active, expired, method unavailable |
| Accessibility | QR has text alternative (account name and amount); copy buttons named |
| Responsive | QR at least 200 CSS px wide |
| Localization | Amount formatting per currency |
| Tokens | radius.lg, color.surface.* |
| Usage | Customer payment; admin MFA enrolment |
| Misuse restrictions | Never show unverified replacement instructions; never imply TeleCart receives the money |
| Screens | SCR-ADM-002, SCR-CUS-011 |

### CMP-COUNTDOWN — Deadline display

| Field | Value |
|---|---|
| Purpose | Show time remaining before a deadline |
| Anatomy | Label, time remaining, absolute time |
| Variants | Payment deadline, reconciliation window, acknowledgment target |
| Properties | deadline |
| Interaction states | Running, passed |
| Accessibility | Not a live-updating region every second; announce at meaningful thresholds only |
| Responsive | Same |
| Localization | Relative and absolute time localized |
| Tokens | font.numeric |
| Usage | Payment and reconciliation |
| Misuse restrictions | Never auto-expire on the client |
| Screens | SCR-ADM-011, SCR-CUS-011, SCR-SEL-030 |

### CMP-METRIC — Metric card

| Field | Value |
|---|---|
| Purpose | Show one figure with context |
| Anatomy | Label, value, comparison, footnote |
| Variants | Standard |
| Properties | value, label, footnote |
| Interaction states | Loading, empty |
| Accessibility | Value and label read together |
| Responsive | Grid reflows |
| Localization | Number formatting per locale |
| Tokens | font.numeric |
| Usage | Overview and analytics |
| Misuse restrictions | Never combine currencies |
| Screens | SCR-ADM-003, SCR-ADM-017, SCR-SEL-009, SCR-SEL-038 |

### CMP-CHART — Chart

| Field | Value |
|---|---|
| Purpose | Show a trend |
| Anatomy | Chart, legend, data table alternative |
| Variants | Line, bar |
| Properties | series |
| Interaction states | Loading, empty |
| Accessibility | Data table alternative always available; not color alone (patterns or labels) |
| Responsive | Scrollable or simplified on mobile |
| Localization | Axis labels translated |
| Tokens | color.chart.* |
| Usage | Analytics |
| Misuse restrictions | — |
| Screens | SCR-ADM-017, SCR-SEL-038 |

### CMP-AUDIT — Audit history entry

| Field | Value |
|---|---|
| Purpose | Show who did what and why |
| Anatomy | Actor, action, time, reason, before/after |
| Variants | Compact, detailed |
| Properties | event |
| Interaction states | — |
| Accessibility | List semantics |
| Responsive | Same |
| Localization | Translated action names |
| Tokens | font.small |
| Usage | Detail screens, audit log |
| Misuse restrictions | Never editable |
| Screens | SCR-ADM-006, SCR-ADM-008, SCR-ADM-012, SCR-ADM-015, SCR-SEL-028, SCR-SEL-041 |

### CMP-STORESEL — Store selector

| Field | Value |
|---|---|
| Purpose | Show and switch the active store |
| Anatomy | Current store name and state, list of owned stores |
| Variants | Header, overview |
| Properties | stores, active |
| Interaction states | Default, open |
| Accessibility | Announced as 'active store' |
| Responsive | In drawer on mobile |
| Localization | — |
| Tokens | color.surface.* |
| Usage | Seller dashboard header |
| Misuse restrictions | Never list stores the seller does not own |
| Screens | SCR-SEL-009, SCR-SEL-010, SCR-SEL-038 |

### CMP-LISTITEM — List item

| Field | Value |
|---|---|
| Purpose | Row in a mobile list |
| Anatomy | Title, meta, status badge, chevron |
| Variants | Order, notification, case |
| Properties | — |
| Interaction states | Default, focus |
| Accessibility | Single link per row |
| Responsive | — |
| Localization | — |
| Tokens | space.* |
| Usage | Mobile lists |
| Misuse restrictions | — |
| Screens | SCR-ADM-003, SCR-CUS-013, SCR-SEL-009, SCR-SEL-010, SCR-SEL-040, SCR-SEL-046 |

### CMP-CARTLINE — Cart line

| Field | Value |
|---|---|
| Purpose | One cart line |
| Anatomy | Image, name, variant, price, quantity, remove, line alert |
| Variants | Standard |
| Properties | line |
| Interaction states | Default, changed price, unavailable |
| Accessibility | Changes announced |
| Responsive | — |
| Localization | — |
| Tokens | space.* |
| Usage | Cart |
| Misuse restrictions | — |
| Screens | SCR-CUS-006 |

### CMP-MAPPIN — Map pin picker

| Field | Value |
|---|---|
| Purpose | Optionally place a delivery pin |
| Anatomy | Map, pin, confirm |
| Variants | Optional |
| Properties | coords |
| Interaction states | Default, unavailable |
| Accessibility | Optional; address text remains the primary input; keyboard alternative is address text |
| Responsive | Full width |
| Localization | — |
| Tokens | — |
| Usage | Checkout, pickup setting |
| Misuse restrictions | Never required; provider pending (OI-040) |
| Screens | SCR-CUS-008, SCR-SEL-016 |

### CMP-CHECKLIST — Checklist

| Field | Value |
|---|---|
| Purpose | Show required steps and their status |
| Anatomy | Items with status icon and action |
| Variants | Publication, onboarding, verification, gate evidence |
| Properties | items |
| Interaction states | Done, pending, blocked |
| Accessibility | Status as text |
| Responsive | Same |
| Localization | Translated |
| Tokens | color.status.* |
| Usage | Onboarding, publication, gates |
| Misuse restrictions | — |
| Screens | SCR-ADM-005, SCR-ADM-018, SCR-ADM-021, SCR-SEL-006, SCR-SEL-013, SCR-SEL-014, SCR-SEL-029, SCR-SEL-045 |

### CMP-REASON — Reason capture

| Field | Value |
|---|---|
| Purpose | Collect a required reason for audited actions |
| Anatomy | Reason category (optional), text, confirmation |
| Variants | Standard |
| Properties | required, minLength |
| Interaction states | Default, error |
| Accessibility | Required state announced |
| Responsive | Full width |
| Localization | Translated categories |
| Tokens | As CMP-TEXTAREA |
| Usage | Admin and seller sensitive actions |
| Misuse restrictions | Never optional for audited administrative actions |
| Screens | SCR-ADM-005, SCR-ADM-006, SCR-ADM-008, SCR-ADM-009, SCR-ADM-010, SCR-ADM-012, SCR-ADM-016, SCR-ADM-019, SCR-ADM-020, SCR-ADM-021 |

### CMP-LANG — Language switcher

| Field | Value |
|---|---|
| Purpose | Switch Khmer or English |
| Anatomy | Current language, options |
| Variants | Menu, sheet |
| Properties | languages |
| Interaction states | Default, open |
| Accessibility | Language names in their own script with lang attribute |
| Responsive | — |
| Localization | Shows 'ខ្មែរ' and 'English' |
| Tokens | — |
| Usage | All interfaces |
| Misuse restrictions | — |
| Screens | SCR-CUS-002 |

### CMP-TREE — Category tree

| Field | Value |
|---|---|
| Purpose | Manage nested categories |
| Anatomy | Nodes, expand, reorder handle |
| Variants | Two levels (proposed) |
| Properties | nodes |
| Interaction states | Default, dragging, focus |
| Accessibility | Keyboard reordering via move up/down buttons |
| Responsive | List view on mobile |
| Localization | — |
| Tokens | space.* |
| Usage | Category management |
| Misuse restrictions | — |
| Screens | SCR-SEL-021 |

### CMP-COLOR — Color picker

| Field | Value |
|---|---|
| Purpose | Choose optional store theme colors |
| Anatomy | Swatch, hex field, contrast warning |
| Variants | Standard |
| Properties | value |
| Interaction states | Default, low-contrast warning |
| Accessibility | Contrast warning as text |
| Responsive | — |
| Localization | — |
| Tokens | — |
| Usage | Store branding |
| Misuse restrictions | Never apply store colors to status semantics or system controls |
| Screens | SCR-SEL-012 |

## Implemented shared components (`@telecart/ui`, TASK-008.1)

| Component | Use | Notes |
|---|---|---|
| `TextField`, `PasswordField` | Single-line input | Optional `leadingIcon`, in-field `action`, `optionalLabel`, hint and error |
| `TextArea` | Multi-line input | Same structure as TextField |
| `Select` | Choices | Native element, one chevron, label/hint/error |
| `Checkbox` | Boolean | Whole label clickable |
| `FileUpload` | Upload | Native input kept accessible and hidden; drag and drop; busy and error states; `preview` slot |
| `ImagePreview` | Image display | `square` or `wide` (3:1); empty state |
| `CopyField` | Read-only value with copy | Links, identifiers |
| `FormGrid`, `FormSection`, `FormActions`, `Toolbar` | Layout | Responsive columns; actions row; bottom-aligned field and buttons |
| `Button`, `IconButton` | Actions | primary, secondary, ghost, danger; sizes sm/md; loading; icon-only needs a label |
| `StatusBadge` + `toneFor()` | Status | One tone per status, text plus icon |
| `Card`, `PageHeader`, `Alert`, `EmptyState`, `LoadingIndicator`, `Skeleton` | Structure and feedback | Cards wrap headers on narrow screens |

Usage guidelines: use these components instead of raw elements; put related fields in `FormGrid`; end forms with `FormActions`; place search fields with their button in a `Toolbar`; never hide required information in placeholders; radios and switches are not used yet — add them to this package before first use.

## IM3 shared components (TASK-009)

| Component | Implementation | Notes |
|---|---|---|
| CMP-TABLE | `DataTable` (`@telecart/ui`) | Caption and column headers; on screens up to 720 px each row becomes a card with labelled cells; numbers align to the end and do not wrap |
| CMP-DIALOG | `Dialog` | Modal, labelled; focus moves inside, Tab is trapped, Escape closes, background does not scroll, focus returns to the opener |
| CMP-PAGE | `Pagination` | Previous/next over server cursors with a page label |
| CMP-GALLERY | `.tc-gallery` | Thumbnails with primary badge and actions that wrap on narrow screens |
| CMP-STOCK | `StatusBadge` + tones | IN_STOCK success, LOW_STOCK warning, OUT_OF_STOCK danger |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial draft. |
| 1.1.0 | 2026-12-18 | TASK-008.1 | Implemented shared components and usage guidelines. |
| 1.2.0 | 2026-12-18 | TASK-009 | DataTable, Dialog, Pagination, gallery and stock tones. |
