# TeleCart — Design System V2 Specification

| Attribute | Value |
|---|---|
| Document ID | PDV2-010 |
| Version | 1.0.2 |
| Status | Approved as the implementation baseline at Checkpoint B (B-01, 2026-12-20). Implementation results: [PDV2-020](DESIGN_SYSTEM_V2_IMPLEMENTATION_RECORD.md) |
| Last updated | 2026-12-20 |
| Task | TASK-012.2 (PROMPT-012.2; PROMPT-012 Batches B, C, H, I, J) |
| Visual direction | Concept C — Modern Premium Commerce, **approved by the owner 2026-12-20** (DD-01) |
| Related | [Tokens](DESIGN_TOKEN_SPECIFICATION.md) · [Components](COMPONENT_LIBRARY_SPECIFICATION.md) · [Responsive and localisation](RESPONSIVE_AND_LOCALISATION_SPECIFICATION.md) · [DS2 requirements](../06-product-revision/DESIGN_SYSTEM_V2_REQUIREMENTS.md) (DS2-01 to DS2-18) |

## 1. Purpose and principles

One design system serves four experiences: the Seller Mini App, the Customer Mini App, the optional seller website and the private administrator website. It evolves `@telecart/ui` (31 components, 113 custom properties today). It does not replace that package.

| # | Principle | Rule |
|---|---|---|
| P1 | Task first | Every screen has one purpose and one primary action. Home screens lead with what needs attention, not metrics. |
| P2 | Photography carries the store | The TeleCart frame is neutral. Colour comes from the seller's product images. |
| P3 | Blue means "act here" | Brand blue only on primary actions, active navigation, selection and links. No large blue surfaces. |
| P4 | Hierarchy through type and space | Groups are separated by space and hairlines. A card is used only when the whole object is one tap target. No nested cards (UX-08). |
| P5 | Native inside Telegram | Use Telegram's header, Back, BottomButton, SecondaryButton and SettingsButton. Never draw a custom header in a Mini App. |
| P6 | Plain words | Terminology guide (PRV-014). No internal identifiers, state-machine names or technical terms for sellers or customers. |
| P7 | Never colour alone | Every status combines words with a dot or icon. |
| P8 | Calm motion | Motion confirms an action. It never decorates. Everything has a reduced-motion alternative. |

## 2. Brand (unchanged, DD-05)

The name TeleCart, the shopping-bag mark with the gradient `#1E5AA8 → #229ED9`, primary blue `#1E5AA8`, Inter and Noto Sans Khmer, and the Lucide-style icon set are all kept. The mark appears on the seller website, the administrator website and the sign-in pages. It does not appear in Mini App content, because Telegram shows the bot name in its header.

## 3. Colour

Semantic tokens, light and dark, are defined in [PDV2-011 §2](DESIGN_TOKEN_SPECIFICATION.md#2-colour). Rules:

- Dark is its own palette, not an inversion. Surfaces step up in lightness: canvas → surface → raised.
- Inside the Mini Apps, Telegram supplies `bg_color`, `secondary_bg_color` and `text_color`, mapped to canvas, surface and ink (DD-06). TeleCart keeps its own muted text, borders, status and primary colours, because Telegram's illustrative hint and button colours measured below 4.5:1 (PDV2-001).
- Form controls use the **control border** token (`#86868F` light, `#6A6A76` dark), which meets the 3:1 non-text contrast required by WCAG 1.4.11. The hairline (`#E7E7E4`) is reserved for dividers. This correction was made during TASK-012.2 after the hairline measured 1.24:1 on white.
- Focus ring: **`#1E5AA8` in light themes (6.29:1 on canvas)** and `#229ED9` in dark themes (6.47:1). The Concept C sky focus ring measured 2.79:1 on the light canvas, so it is used only in dark themes (DD-10). The artboards' shared CSS still shows the sky ring. The token value above is authoritative.

## 4. Typography

| Style | Size / line height | Weight | Use |
|---|---|---|---|
| Display | 30/36 (Khmer 26/42) | 700, −2.5 % | Mini App home attention line |
| Title | 26/31 mobile, 22/28 desktop (Khmer −3 px, line height 1.6) | 700, −2.5 % (Khmer 0) | One per screen (`h1`) |
| Heading | 18/24 desktop, 16/22 panel | 700 | Section headings |
| Overline label | 13/18, uppercase, +4 % (Khmer: no uppercase, no tracking) | 600 | Groups inside forms and sheets |
| Body | 16/24 | 400 | Inputs, descriptions |
| Row title | 15/21 | 600 | List rows |
| Small | 13/19 | 400–500 | Meta lines, help |
| Caption | 12/17 | 500 | Badges, field help |
| Price | 16–34, tabular | 700 | Prices, totals, quantities |
| Table | 14/20 (admin 13/18) | 400 / 600 for keys | Website and administrator tables |

Khmer: Noto Sans Khmer, line height at least 1.6, no negative tracking, no uppercase transforms, and headings 2–4 px smaller where space is tight. Links use `text-underline-offset: 0.25em` with skip-ink, or no underline (AUD-06). Khmer numerals appear only in prose. Prices stay in Latin digits with the `$` sign.

## 5. Spacing, layout, radius, elevation

- **Spacing scale:** 4, 8, 12, 16, 20, 24, 32, 40 (DS2-14). Mobile page margin 20, section gap 14–22, field gap 14–18.
- **Layout modes (DS2-01):**
  - *Compact* (Mini Apps, and the website below 1024 px): a single column, full-width rows, no cards around forms, a floating tab bar.
  - *Regular* (1024 px and wider): a 232 px sidebar on the canvas colour and an inset workspace (8 px from the window, radius 16), list plus detail panel from 1280 px (DD-08).
- **Grids:**
  - Customer product grid: 2 columns at < 600 px, 3 at 600–1023, 4 at ≥ 1024. Gap 12 horizontal and 14 vertical.
  - Website content: max 1200 px; forms max 640 px.
- **Radius:**
  - 8: small marks.
  - 10: desktop controls.
  - 12: chips containers, segmented control.
  - 14: fields and the Telegram bottom button.
  - 16: images and workspace.
  - 18–20: tiles.
  - 22: sheets.
  - Full: pills.
- **Elevation:** flat plus hairline by default. Shadows only on floating elements: tab bar, toast, popover and dialog. There are no elevation-based cards.
- **Touch targets:** at least 44 × 44. Steppers are 36 px buttons inside a 44 px hit area.

## 6. Iconography

Lucide-style 24 px grid, 1.75 stroke, 2 for active or emphasised. Sizes:

- 16: inline meta.
- 18: list trailing, desktop navigation.
- 20–22: tab bar, buttons.
- 26–28: empty states.

Icon buttons are at least 40 px (44 px hit area) and always have an `aria-label`. Icons inside fields sit in reserved padding (`--tc-control-icon-space` 40 px), so they never overlap text, select arrows or adjacent controls. Decorative icons are `aria-hidden`.

## 7. Components

The full inventory, variants and states are in [PDV2-012](COMPONENT_LIBRARY_SPECIFICATION.md). Shown on the canvas: "Foundations" (tokens, buttons, inputs, feedback, motion) and "Component library" (navigation, lists, commerce, desktop management).

## 8. Interaction states

| State | Treatment |
|---|---|
| Hover (pointer only) | Surface tint 4 % ink; no movement |
| Focus | 2 px ring, focus token, 2 px offset; never removed |
| Pressed | Scale 0.97 and darken 8 %, 120 ms; colour only with reduced motion |
| Selected | Chips: inverted (ink background); options: 2 px ink border; navigation: tinted pill and coloured label |
| Disabled | Line fill and muted text; never the only way to explain why — add a note ("6 of 7 ready") |
| Loading | Button keeps its width with a spinner; lists use skeleton rows |
| Error | 2 px error ring, icon and message below; message names the fix |
| Success | Toast (2 s) or inline "Saved" for 2 s; no modal |

## 9. Accessibility requirements (WCAG 2.1 AA objective)

1. Text contrast at least 4.5:1, and control boundaries and focus indicators at least 3:1. All token pairs are measured in PDV2-011 §2.4.
2. One `h1` per screen. Sections use `h2`. Landmarks: `main` and `nav`, with a `header` on the website (AUD-20, AUD-21).
3. Every input has a visible label. Errors use `role="alert"` and are linked with `aria-describedby`. A placeholder is never the label.
4. Status always uses text plus a symbol. Badges never rely on hue alone.
5. Icon-only controls have accessible names. Steppers announce their value (`aria-live="polite"`).
6. Bottom sheets and dialogs trap focus, close with Escape or Back, and return focus to the trigger.
7. Reduced motion: no scale, slide or bump; instant state changes.
8. Text resize to 200 %: no horizontal scrolling in compact mode, and rows wrap instead of truncating important text.
9. **Not claimed:** compliance. The designs were checked only by computed contrast and visual review. Screen-reader, keyboard, zoom and user testing happen during implementation (PDV2-017).

## 10. Telegram-specific rules (Batch H)

The interaction rules are in [PDV2-015 §3](INTERACTION_AND_PROTOTYPE_SPECIFICATION.md#3-telegram-platform-behaviour). Each item is either *documented by Telegram* or *verified on devices*. **Nothing has been verified on devices yet** (OI-076).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | TASK-012.2 | Initial specification based on approved Concept C; control-border and focus corrections. |
| 1.0.1 | 2026-12-20 | TASK-013 | Light control border corrected to `#86868F` (RF-04). |
| 1.0.2 | 2026-12-20 | TASK-013.2 | Status updated after Checkpoint B. |
