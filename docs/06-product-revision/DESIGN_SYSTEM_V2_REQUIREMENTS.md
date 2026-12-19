# TeleCart — Design System V2 Requirements and Component Inventory

| Attribute | Value |
|---|---|
| Document ID | PRV-015 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review. **Requirements only; nothing implemented. No new brand identity without owner approval.** |
| Last updated | 2026-12-19 |
| Task | TASK-011 (PROMPT-011, Batch K) |
| Related | [Design System](../03-product-design/DESIGN_SYSTEM.md) (V1), [Development Standards](../05-implementation-planning/DEVELOPMENT_STANDARDS.md) §UI definition of done, [UI/UX audit](UI_UX_AUDIT_REPORT.md), [Figma brief](FIGMA_DESIGN_BRIEF.md) |

## 1. Scope

V1 (`@telecart/ui`: 31 components, 119 tokens, light and dark, English and Khmer) was built for a desktop-first web dashboard. V2 serves three Telegram-first surfaces (Seller Mini App, Customer Mini App, seller website) plus the administrator website, from one package. The brand (name, mark, primary blue, Inter + Noto Sans Khmer) is kept.

## 2. Requirements

| ID | Requirement | Reason (audit) |
|---|---|---|
| DS2-01 | Two layout modes: **compact** (Mini Apps and < 768 px: single column, full-width rows, no card nesting, 16 px side padding) and **regular** (≥ 1024 px: navigation rail, list + detail). | UX-02, UX-07, UX-08, UX-15 |
| DS2-02 | Telegram integration layer: theme parameters mapped to tokens; safe-area insets as CSS variables; bottom button, secondary button, back button and settings button wrapped as components with a web fallback for the seller website. | UX-09, UX-16 |
| DS2-03 | Mobile list row component (image, title, one or two meta values, trailing value or stepper, chevron); replaces label/value cards on phones. | UX-07, AUD-04 |
| DS2-04 | Bottom sheet component (filters, share, set stock, confirmations) replacing desktop dialogs in compact mode. | UX-06, UX-16 |
| DS2-05 | Chips (filters, option values) and segmented control (status segments, two-option choices) replacing selects with ≤ 5 options. | UX-11, AUD-03 |
| DS2-06 | Stepper (quantity) with direct entry; minimum target 44 × 44 px. | J08 |
| DS2-07 | Photo picker tile: choose or take photo, multiple, progress, retry, reorder; follows the feasibility results (OI-076). | J05, J06 |
| DS2-08 | Progressive disclosure section ("More details"), collapsed by default, remembers state per form. | UX-02, UX-03 |
| DS2-09 | Language-pair field: one language visible, "Add Khmer / Add English" toggle reveals the second; validation per language. | UX-03 |
| DS2-10 | Card header layout: actions wrap below the heading when the heading would be narrower than 12 rem; headings never shrink below that. | AUD-01 (overlap at 320 px) |
| DS2-11 | Setup progress component (steps with To do / Done / Waiting for TeleCart). | J04, FR-STORE-023 |
| DS2-12 | Status vocabulary: one badge style per meaning (success, warning, danger, info, neutral) with icon + text; product and stock states use the terminology guide. | UX-05 |
| DS2-13 | Typography scale for compact screens: title 20/28, body 16/24, small 14/20; Khmer line height ≥ 1.6. | UX-19 |
| DS2-14 | Spacing scale 4/8/12/16/24/32 only; remove ad-hoc margins. | UX-08, UX-15 |
| DS2-15 | Accessibility: WCAG 2.1 AA contrast in both themes, visible focus, 44 px targets, reduced motion, screen-reader names on icon buttons. | Axe results |
| DS2-16 | Empty, loading (skeleton) and error states for every list and form; offline/retry message. | DoD |
| DS2-17 | Content rules from the terminology guide baked into component defaults (button labels, confirmation copy). | UX-05 |
| DS2-18 | Visual regression coverage at 320, 390 and 1440 for every component story in light, dark, English and Khmer. | DoD |

## 3. Component inventory

Disposition: **Keep** (as is), **Refine** (same role, changes), **Redesign** (new form), **Consolidate** (merge), **Add** (new), **Deprecate** (remove in Mini Apps).

| Component (V1) | Disposition | Notes |
|---|---|---|
| Button | Refine | Sizes for compact mode; full-width variant; loading state kept |
| IconButton | Keep | Require accessible name (already enforced) |
| TextField | Refine | Larger touch height in compact mode; inline help below |
| PasswordField | Keep | Website and sensitive operations only |
| TextArea | Keep | Auto-grow |
| Select | Refine | Native select for long lists only; ≤ 5 options → chips or segmented control (DS2-05); fix label truncation |
| Checkbox | Refine | Switch variant for settings toggles |
| FileUpload | Redesign | Photo picker tile (DS2-07) |
| ImagePreview | Consolidate | Into the photo picker and gallery |
| CopyField | Consolidate | Into the share sheet |
| FormSection | Refine | Flat in compact mode (no card) |
| FormGrid | Refine | Single column in compact mode |
| FormActions | Redesign | Telegram bottom button in Mini Apps; sticky footer on the website |
| Toolbar | Redesign | Search + filter chip row + filter sheet |
| Requirements | Refine | Used by setup progress |
| Card | Refine | No nested cards; header wrapping (DS2-10); compact mode without border |
| PageHeader | Redesign | One-line title; no eyebrow in compact mode |
| StatusBadge | Refine | Vocabulary per DS2-12 |
| LoadingIndicator | Keep | — |
| Skeleton | Keep | Add list-row skeleton |
| Alert | Keep | — |
| ErrorMessage | Refine | Plain-language messages; never codes |
| EmptyState | Keep | Add primary action slot |
| Avatar | Keep | — |
| Brand, BrandMark | Keep | Website and admin only; not in Mini App header |
| AuthLayout | Keep | Website and admin only |
| DataTable | Refine | Regular mode only; compact mode uses list rows |
| Dialog | Refine | Regular mode; compact uses bottom sheet |
| Pagination | Refine | Infinite list with "Load more" in compact mode |
| `dash-tabs` (dashboard.css) | Deprecate | Replaced by store settings list and bottom tabs (UX-01) |
| Dashboard header (dashboard.css) | Redesign | One row on the website; absent in Mini Apps |
| — | Add | List row, bottom sheet, chips, segmented control, stepper, photo picker, setup progress, share sheet, QR code, bottom tab bar, Telegram button bindings, option matrix (variant grid), "More details" disclosure, language-pair field |

## 4. Tokens

Keep the V1 token names (119 custom properties). Add: `--tc-safe-top/bottom` from Telegram, `--tc-bottom-button-height`, compact spacing aliases, and a mapping table from Telegram theme parameters (`bg_color`, `text_color`, `hint_color`, `link_color`, `button_color`, `button_text_color`, `secondary_bg_color`) to TeleCart tokens. Brand colour stays for primary actions on the website; inside Telegram the button colour follows the Telegram theme unless the owner decides otherwise (open design question for PROMPT-012).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-19 | TASK-011 | Initial requirements and inventory. |
