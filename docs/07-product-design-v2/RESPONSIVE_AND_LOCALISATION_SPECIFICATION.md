# TeleCart — Responsive and Localisation Design Specification

| Attribute | Value |
|---|---|
| Document ID | PDV2-016 |
| Version | 1.0.1 |
| Status | Approved as the implementation baseline at Checkpoint B (B-01, 2026-12-20). Implementation results: [PDV2-020](DESIGN_SYSTEM_V2_IMPLEMENTATION_RECORD.md) |
| Last updated | 2026-12-20 |
| Task | TASK-012.2 (PROMPT-012 Batches I and J) |
| Workspace | Canvas page "07 · Responsive and localisation" |

Adaptation rules are documented here instead of duplicating every screen at every size (PROMPT-012.2 §7).

## 1. Viewport coverage

| Class | Width | Representative artboards | Mode |
|---|---|---|---|
| Small mobile | 320 × 568 | SM-13 Orders, SM-07b Add product with errors | Compact |
| Small mobile | 360 × 800 | CM-05 Cart | Compact |
| Standard mobile | 390 × 844 | All Mini App screens (default) | Compact |
| Large mobile | 430 × 932 | CM-09 Review and place order | Compact |
| Tablet | 768 × 1024 | SW-02 Seller website Products (compact mode with bottom bar) | Compact (website) |
| Small desktop | 1024 × 768 | SW-04 Stock | Regular |
| Standard desktop | 1440 × 900 | All website and administrator screens (default) | Regular |
| Large desktop | 1920 × 1080 | SW-05 Orders with detail panel | Regular |

The audit's nine viewports (320, 360, 390, 430, 768, 1024, 1280, 1440, 1920) remain the implementation test set (AGENTS.md §14a). 1280 follows the 1440 layout with the detail panel at 360 px.

## 2. Adaptation rules

| Element | < 360 | 360–767 | 768–1023 | ≥ 1024 | ≥ 1280 |
|---|---|---|---|---|---|
| Page margin | 16 | 20 | 32 | Workspace inset 8, content padding 28 | same |
| Navigation | Tab bar (labels kept, 11 px) | Tab bar | Website: bottom bar, centred, max 488 px; Mini Apps unchanged | Sidebar 232 px | same |
| Product grid (customer) | 2 columns | 2 | 3 | 4 (website only) | 4 |
| Lists | Rows; meta wraps to a second line | Rows | Rows | Tables | Table + detail panel 360–400 px |
| Forms | Single column; paired fields (price + stock) stack below 340 px | Pairs side by side | Max 640 | Max 640, two columns for short pairs | Editor: content + 340 px side panel |
| Dialogs | Bottom sheet, full width, max 90 % height, internal scroll | Bottom sheet | Bottom sheet | Centred dialog 400–520 px | same |
| Primary action | Telegram bottom button / sticky footer | same | Sticky footer | Header buttons; sticky unsaved-changes bar on long forms | same |
| Images | 4:5 cards; gallery full width, 336 px high | same | same | 1:1 thumbnails in tables (36–40 px) | same |

## 3. Stress cases (designed)

| Case | Rule | Shown in |
|---|---|---|
| Long product names | Two lines in cards, then ellipsis; full name on the product page; one line with ellipsis in rows and tables plus full name in the detail panel | CM-02, SW-02 |
| Khmer labels | Tab labels 12 px with line height 1.5; buttons may wrap to 2 lines (min height kept); chips wrap to new lines | KM boards |
| Large prices | Tabular figures; totals right-aligned; price column min width 96 | CM-09, SW tables |
| Many variants | Option grid shows 4 rows, then "+ n more"; on the website a full table | SM-09, SW-03 |
| Large inventories | Search, filters and "Load more" (mobile); pagination of 20–50 on desktop | SM-06, SW-04 |
| Validation errors | Inline under the field with an icon; first error focused; bottom button stays enabled and reports errors on tap | SM-04c, SM-07b |
| Keyboard obstruction | The focused field scrolls above the keyboard; the bottom button rides above the keyboard (Telegram) | Specified (PDV2-015 §3); not drawn |
| Small-screen sheets | Max 90 % height, scroll inside; the primary action stays visible at the bottom of the sheet | SM-06b, SM-14d |

## 4. Localisation (English and Khmer)

| Coverage | English light | English dark | Khmer light | Khmer dark |
|---|---|---|---|---|
| SM-03 Home | ✓ | ✓ | ✓ | ✓ |
| SM-14a New order | ✓ | ✓ | ✓ | ✓ |
| SM-14c Prepare and send | ✓ | ✓ | ✓ | ✓ |
| CM-02 Store home | ✓ | ✓ | — | — |
| CM-09 Review and place order | ✓ | ✓ | ✓ | ✓ |
| CM-12a Order tracking | ✓ | ✓ | ✓ | ✓ |
| AD-02 Admin overview | ✓ | ✓ | — | — |

Rules:

1. The language defaults to Telegram's `language_code` (km → Khmer, otherwise English). It can be changed under Account (AUD-18).
2. Khmer typography follows PDV2-010 §4. Strings are about 10–30 % longer, and layouts must allow two-line buttons and wrapped chips.
3. Dates follow the shared `@telecart/i18n` formatter: "Thu 19 Dec, 14:02" and the Khmer equivalent. Never the browser default (AUD-22).
4. Prices stay `$12.00` in both languages. Counts use Khmer numerals only inside Khmer prose.
5. **All Khmer text on the artboards was drafted for layout testing and is provisional.** A native Khmer review (RD-K07) is still required before implementation copy is final. Weekday initials in Khmer charts are left blank until reviewed.

## 5. Accessibility checks performed in design (Batch J)

| Check | Result |
|---|---|
| Text contrast, light and dark | Computed for all token pairs; all text pairs ≥ 4.5:1 (PDV2-011 §2.4) |
| Non-text contrast | Control borders corrected to ≥ 3:1; light focus ring changed to brand blue (DD-10) |
| Touch targets | ≥ 44 px on all designed controls (steppers: 36 px buttons inside a 44 px area) |
| Status without colour | All tags carry words plus a dot or icon |
| Headings and landmarks | One `h1` per artboard; `main` and `nav` in the markup |
| Reduced motion | Defined for every motion (Foundations board) |
| Not done | Screen-reader pass, keyboard order on the real implementation, 200 % text resize, user testing. These are implementation acceptance items (PDV2-017) |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | TASK-012.2 | Initial responsive and localisation specification. |
| 1.0.1 | 2026-12-20 | TASK-013.2 | Status updated after Checkpoint B. |
