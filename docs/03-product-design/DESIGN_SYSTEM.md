# TeleCart — Design System

| Attribute | Value |
|---|---|
| Document ID | PDS-016 |
| Version | 1.4.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Propose the TeleCart visual direction, design tokens, typography and theming. |
| Related documents | [Product Design Index](PRODUCT_DESIGN_INDEX.md), [SRS](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Workflow Index](../02-workflows/WORKFLOW_INDEX.md), [State Machines](../02-workflows/STATE_MACHINES.md) |
| Source references | PROMPT-004 §25; RD-D09 |

---

> **Design status.** Everything in this document is a proposal pending product owner design review. Visual values, Khmer text and layouts are not approved and have not been usability-tested.

## 1. Visual direction (proposed visual design)

Professional, calm and clear: a deep trustworthy blue for actions, warm saffron for small accents that suit Cambodian retail, generous white space, rounded but not playful shapes, and strong status semantics. The blue (#1E5AA8) is deliberately different from Telegram's brand colors; TeleCart does not copy Telegram branding or imply affiliation. **Not an approved brand decision.**

## 2. Color tokens (light)

| Token | Value | Use |
|---|---|---|
| color.brand.primary | `#1E5AA8` | Primary actions, links, focus |
| color.brand.primary.hover | `#174A8C` | Hover/pressed |
| color.brand.primary.subtle | `#E8F0FB` | Selected backgrounds |
| color.brand.accent | `#C77700` | Decorative highlights only (not text) |
| color.neutral.900 | `#111827` | Primary text |
| color.neutral.700 | `#374151` | Secondary text |
| color.neutral.600 | `#4B5563` | Tertiary text |
| color.neutral.500 | `#6B7280` | Placeholder, disabled text |
| color.neutral.300 | `#D1D5DB` | Borders |
| color.neutral.200 | `#E5E7EB` | Dividers |
| color.neutral.100 | `#F3F4F6` | Muted surface |
| color.neutral.50 | `#F9FAFB` | Page background |
| color.neutral.0 | `#FFFFFF` | Surface |
| color.status.success.fg | `#166534` | Success text/icon |
| color.status.success.bg | `#DCFCE7` | Success background |
| color.status.warning.fg | `#854D0E` | Warning text/icon |
| color.status.warning.bg | `#FEF9C3` | Warning background |
| color.status.danger.fg | `#B91C1C` | Danger text/icon |
| color.status.danger.bg | `#FEE2E2` | Danger background |
| color.status.info.fg | `#1E40AF` | Info text/icon |
| color.status.info.bg | `#DBEAFE` | Info background |
| color.status.test.fg | `#6B21A8` | Test mode text/icon |
| color.status.test.bg | `#F3E8FF` | Test mode background |
| color.focus.ring | `#1E5AA8` | Focus ring (2 px, 2 px offset) |

Dark appearance candidates: `color.dark.surface` #0F172A, `color.dark.surface.raised` #1E293B, `color.dark.text` #E5E7EB, `color.dark.text.secondary` #9CA3AF, `color.dark.primary` #7AA7E8, `color.dark.danger` #F87171, `color.dark.success` #4ADE80.

## 3. Contrast check (computed)

Ratios were computed with the WCAG relative-luminance formula by the documentation script; they are not a substitute for an audit.

| Pair | Foreground | Background | Ratio | Required | Result |
|---|---|---|---|---|---|
| Primary text on surface | `#111827` | `#FFFFFF` | 17.74:1 | 4.5:1 | Meets |
| Secondary text on surface | `#374151` | `#FFFFFF` | 10.31:1 | 4.5:1 | Meets |
| Tertiary text on page | `#4B5563` | `#F9FAFB` | 7.23:1 | 4.5:1 | Meets |
| Placeholder on surface | `#6B7280` | `#FFFFFF` | 4.83:1 | 4.5:1 | Meets |
| White on primary button | `#FFFFFF` | `#1E5AA8` | 6.81:1 | 4.5:1 | Meets |
| Primary link on surface | `#1E5AA8` | `#FFFFFF` | 6.81:1 | 4.5:1 | Meets |
| Success fg on success bg | `#166534` | `#DCFCE7` | 6.49:1 | 4.5:1 | Meets |
| Warning fg on warning bg | `#854D0E` | `#FEF9C3` | 6.38:1 | 4.5:1 | Meets |
| Danger fg on danger bg | `#B91C1C` | `#FEE2E2` | 5.30:1 | 4.5:1 | Meets |
| Info fg on info bg | `#1E40AF` | `#DBEAFE` | 7.15:1 | 4.5:1 | Meets |
| Test fg on test bg | `#6B21A8` | `#F3E8FF` | 7.39:1 | 4.5:1 | Meets |
| Border on surface (non-text) | `#D1D5DB` | `#FFFFFF` | 1.47:1 | 3.0:1 | **Below** — not for text |
| Input border (non-text) — use neutral.500 | `#6B7280` | `#FFFFFF` | 4.83:1 | 3.0:1 | Meets |
| Focus ring on surface (non-text) | `#1E5AA8` | `#FFFFFF` | 6.81:1 | 3.0:1 | Meets |
| Accent on surface (decorative) | `#C77700` | `#FFFFFF` | 3.46:1 | 3.0:1 | Meets |
| Dark: text on surface | `#E5E7EB` | `#0F172A` | 14.42:1 | 4.5:1 | Meets |
| Dark: secondary text | `#9CA3AF` | `#0F172A` | 7.03:1 | 4.5:1 | Meets |
| Dark: primary on surface | `#7AA7E8` | `#0F172A` | 7.24:1 | 4.5:1 | Meets |
| Dark: danger on surface | `#F87171` | `#0F172A` | 6.45:1 | 4.5:1 | Meets |

`color.brand.accent` is decorative only and must not carry text or meaning. Borders below 3:1 are decorative dividers; meaningful input borders use `color.neutral.500`.

## 4. Typography (proposed)

| Token | Latin | Khmer | Notes |
|---|---|---|---|
| font.family.latin | Inter, then system UI fonts | — | SIL Open Font License 1.1 (license to be confirmed at adoption) |
| font.family.khmer | — | Noto Sans Khmer, then Kantumruy Pro, then system Khmer fonts | Both SIL OFL 1.1 (to be confirmed); readability to be validated with native readers |
| font.family.mono | System monospace | — | References and codes |
| font.size.xs/sm/md/lg/xl/2xl/3xl | 12/14/16/18/20/24/30 px | Same sizes; Khmer body never below 16 px | — |
| font.weight.regular/medium/semibold | 400/500/600 | 400/500/600 where available | — |
| font.lineHeight.latin | 1.5 (body), 1.25 (headings) | — | — |
| font.lineHeight.khmer | — | 1.7 (body), 1.4 (headings) | Khmer stacked vowels and subscripts need extra height |

Font loading: subset and self-host candidates; `font-display: swap`; system fallback first on slow connections. No font files are added in this task.

## 5. Other tokens (proposed)

| Group | Tokens |
|---|---|
| Spacing | space.0 = 0, space.1 = 4, space.2 = 8, space.3 = 12, space.4 = 16, space.5 = 24, space.6 = 32, space.7 = 48 px |
| Radius | radius.sm = 4, radius.md = 8, radius.lg = 12, radius.full = 9999 px |
| Elevation | elevation.0 none; elevation.1 card; elevation.2 sticky bar; elevation.3 dialog/drawer |
| Icon size | icon.size.sm = 16, md = 20, lg = 24 px |
| Breakpoints | bp.xs 0, bp.sm 360, bp.md 600, bp.lg 900, bp.xl 1200, bp.xxl 1536 |
| Motion | motion.fast 100 ms, motion.base 200 ms, motion.slow 300 ms; easing standard; disabled under reduced motion |
| Layers | layer.base 0, layer.sticky 100, layer.drawer 200, layer.modal 300, layer.toast 400, layer.tooltip 500 |
| Status colors | color.status.* (see §2) |
| Chart colors | color.chart.1–6 chosen from brand and neutral ramps with patterns for color-independence (to be defined in high fidelity) |

## 6. Theming

- **Light appearance** is the P0 default.
- **Dark appearance** candidate tokens exist but dark mode is not promoted into P0 without a requirement.
- **Telegram theme integration** (using Telegram theme parameters in the Mini App) is a proposed enhancement that requires technical validation (OI-029); semantic tokens map to theme values so status colors keep their contrast.
- Store custom colors (optional branding) apply only to store header accents, never to status semantics or system controls.

## 7. Implemented tokens (TASK-007.1)

The provisional system is implemented in `frontend/packages/ui/src/tokens.css` (semantic tokens, light and dark) and `dashboard.css` (shared shell). Changes from §2–§5, by product owner direction in PROMPT-007.1:

| Area | Implemented |
|---|---|
| Brand | Primary `#1E5AA8` (unchanged); accent `#229ED9` replaces saffron `#C77700`, decorative only (brand mark and gradients, never text). **Review note:** `#229ED9` is very close to Telegram's own brand blue; together with the "not affiliated with Telegram" footer in the Mini App this is acceptable for a provisional identity, but the owner should confirm it before any public launch |
| Neutrals | Text `#0F172A`, muted `#475569` (7.6:1), subtle `#64748B` (4.8:1), background `#F8FAFC`, borders `#E2E8F0`, input borders `#7B8798` (3.6:1) |
| Status | Success `#15803D`, warning `#B45309`, danger `#B91C1C` on tinted backgrounds (all ≥ 4.8:1) |
| Dark | Background `#0B1220`, surface `#111A2E`, text `#E2E8F0` (15.2:1), links `#7FB2F5` (7.9:1), primary buttons `#2F6FD0` with white (4.9:1); follows `prefers-color-scheme` in the dashboards and Telegram's `colorScheme` in the Mini App |
| Typography | Inter (variable) and Noto Sans Khmer bundled locally (SIL OFL 1.1, fontsource), system fallbacks; Khmer line height 1.75; sizes 12–34 px |
| Other | Spacing 4-px scale, radii 8/12/16/24, three shadows, motion 120/200 ms with reduced-motion override, 44-px touch targets, breakpoints 480/768/1024/1280 |
| Icons | Lucide (ISC) |
| Brand mark | Local SVG shopping bag with forward arrow — not derived from Telegram's logo |

**Owner decision (2026-12-18):** the TASK-007.1 UX/UI is retained as the implementation baseline; further visual refinement is deferred. The accent-colour review note above remains open for a later brand decision.

Contrast values were computed with the WCAG formula; automated axe checks pass on the tested screens. No full accessibility audit has been performed.

## IM2 remediation tokens and rules (TASK-008.1)

Visual identity unchanged (brand mark, blue accent, Inter and Noto Sans Khmer, light and dark). Adopted values (`packages/ui/src/tokens.css`):

| Token | Value | Use |
|---|---|---|
| `--tc-control-sm` / `md` / `lg` | 36 / 44 / 48 px | Compact (header selector, small buttons) / standard inputs, selects and buttons / large actions |
| `--tc-touch-target` | 44 px | Minimum interactive size on touch screens |
| `--tc-control-icon-space` | 40 px | Room reserved for a leading icon or a select chevron |
| `--tc-control-action-space` | 52 px | Room reserved for an in-field action button (password toggle) |
| `--tc-icon-sm` / `md` / `lg` | 16 / 20 / 24 px | Inline, standard, prominent icons |
| Spacing | 4 px scale (`--tc-space-1` … `--tc-space-12`) | Field gap 8 px, form grid 16×20 px, card gap 20 px, card padding 24 px (16 px below 480 px) |
| `--tc-content-form` / `page` | 720 / 1120 px | Maximum widths |
| `--tc-z-header` / `nav` / `dialog` / `toast` | 10 / 20 / 50 / 60 | Stacking |

Rules: form fields never stretch to a taller grid neighbour; labels sit above controls with required markers drawn outside the accessible name; hints precede errors; selects are native with one drawn chevron; images use fixed preview shapes (square for logo and KHQR, 3:1 for banners) and are never distorted; statuses use `toneFor()` with text and icon; reduced motion is respected.

## IM3 additions (TASK-009)

Status tones: HIDDEN, LOW_STOCK, INCOMPLETE (warning); IN_STOCK, COMPLETE (success); OUT_OF_STOCK (danger); ARCHIVED, NOT_APPLICABLE (neutral); PENDING_LEGAL_APPROVAL (info). Prices are shown from the exact amount string ($12.50, 4,000 ៛) and never recomputed in the client.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial draft. |
| 1.1.0 | 2026-12-18 | TASK-007.1 | §7 implemented tokens (owner-directed palette, dark theme, bundled fonts, icons, brand mark). |
| 1.2.0 | 2026-12-18 | TASK-007.1 | Owner decision: current UX/UI retained as the implementation baseline. |
| 1.3.0 | 2026-12-18 | TASK-008.1 | IM2 remediation tokens (control sizes, icon space, widths, stacking) and form rules. |
| 1.4.0 | 2026-12-18 | TASK-009 | IM3 status tones and price display. |
