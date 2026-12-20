# TeleCart — Design Token Specification (V2)

| Attribute | Value |
|---|---|
| Document ID | PDV2-011 |
| Version | 1.0.2 |
| Status | Approved as the implementation baseline at Checkpoint B (B-01, 2026-12-20). Implementation results: [PDV2-020](DESIGN_SYSTEM_V2_IMPLEMENTATION_RECORD.md) |
| Last updated | 2026-12-20 |
| Task | TASK-012.2 |
| Source of current values | `frontend/packages/ui/src/tokens.css` (read, not changed) |

## 1. Approach

The existing `--tc-*` names are kept, so components and tests keep working (DS2 requirements §4). V2 changes **values** and adds a small number of new tokens. Nothing in `tokens.css` was changed in this task. The change is planned for PROMPT-013 stage 1 (PDV2-019).

## 2. Colour

### 2.1 Light

| Token (existing name unless marked new) | V1 value | **V2 value** | Use |
|---|---|---|---|
| `--tc-color-bg` | `#f8fafc` | **`#F6F6F4`** | App canvas (warm neutral) |
| `--tc-color-surface` | `#ffffff` | `#FFFFFF` | Sheets, fields, workspace |
| `--tc-color-raised` *(new)* | — | `#FFFFFF` | Floating tab bar, popovers (with shadow) |
| `--tc-color-surface-muted` | `#f1f5f9` | **`#EFEFEC`** | Neutral icon tiles, hover |
| `--tc-color-border` | `#e2e8f0` | **`#E7E7E4`** | Dividers and hairlines only |
| `--tc-color-control-border` *(new)* | — | **`#86868F`** | Input, stepper, switch-off boundaries (3.61:1 on white, 3.13:1 on the muted surface) |
| `--tc-color-border-strong` | `#7b8798` | `#86868F` (alias of control border) | — |
| `--tc-color-text` | `#0f172a` | **`#111113`** | Primary text |
| `--tc-color-text-muted` | `#475569` | **`#5B5B63`** | Secondary text |
| `--tc-color-text-subtle` | `#64748b` | **`#6E6E77`** | Muted text, placeholders |
| `--tc-color-primary` | `#1e5aa8` | `#1E5AA8` | Primary actions |
| `--tc-color-primary-hover` / `-active` | `#174a8c` / `#123b70` | unchanged | — |
| `--tc-color-primary-subtle` | `#e8f0fb` | **`#EAF1FB`** | Active navigation pill, selected background |
| `--tc-color-on-primary` | — | `#FFFFFF` | — |
| `--tc-color-link` | — | `#1E5AA8` | Links, quiet buttons |
| `--tc-color-selected` *(new)* | — | `#111113` | Selected chip background |
| `--tc-color-on-selected` *(new)* | — | `#FFFFFF` | — |
| `--tc-color-focus` | `#1e5aa8` | `#1E5AA8` (DD-10) | Focus ring |
| `--tc-color-success` / `-bg` | — | `#127A3D` / `#E9F6EE` | — |
| `--tc-color-warning` / `-bg` | — | `#A65A00` / `#FDF3E3` | — |
| `--tc-color-danger` / `-bg` | — | `#B42318` / `#FDECEA` | — |
| `--tc-color-info` / `-bg` | — | `#1E5AA8` / `#EAF1FB` | — |
| `--tc-color-disabled-bg` / `-text` | — | `#E7E7E4` / `#6E6E77` | — |
| `--tc-color-skeleton` | — | `#E7E7E4` | — |

### 2.2 Dark

| Token | **V2 value** |
|---|---|
| bg / surface / raised / surface-muted | `#0C0C0F` / `#15151A` / `#1D1D24` / `#1D1D24` |
| border / control-border | `#2A2A33` / `#6A6A76` |
| text / text-muted / text-subtle | `#F2F2F4` / `#A6A6B0` / `#8A8A95` |
| primary (button fill) / link / primary-subtle | `#2D6CD2` / `#8CB6FF` / `#1A2236` |
| selected / on-selected | `#F2F2F4` / `#0C0C0F` |
| focus | `#229ED9` |
| success / warning / danger (+ bg) | `#6EE7A0` (`#14231A`) · `#F5C451` (`#2A2112`) · `#F87171` (`#2A1517`) |

### 2.3 Telegram theme mapping (Mini Apps only, DD-06)

| Telegram parameter | TeleCart token | Rule |
|---|---|---|
| `bg_color` | `--tc-color-bg` | Used when present |
| `secondary_bg_color` | `--tc-color-surface` | Used when present |
| `text_color` | `--tc-color-text` | Used when present |
| `hint_color` | — | **Not used** (`#999999` measured 2.85:1). TeleCart muted tokens apply |
| `button_color`, `button_text_color` | — | **Not used** for TeleCart primary (DD-02 applied). The BottomButton colour is set with `setParams` (documented by Telegram, not verified on devices) |
| `link_color` | — | Not used |
| `header_bg_color` | — | Header set to `--tc-color-bg` with `setHeaderColor` (documented, not verified) |
| `colorScheme` | `data-theme` | Selects the light or dark palette |

### 2.4 Measured contrast (WCAG 2.x formula)

| Pair | Ratio | Requirement |
|---|---|---|
| Light: text on bg | 17.4 | 4.5 ✓ |
| text-muted on bg / on surface | 6.22 / 6.73 | 4.5 ✓ |
| text-subtle on bg / on surface | 4.67 / 5.05 | 4.5 ✓ |
| white on primary | 6.81 | 4.5 ✓ |
| primary on primary-subtle | 5.99 | 4.5 ✓ |
| white on danger / success | 6.57 / 5.42 | 4.5 ✓ |
| success, warning, danger on their backgrounds | 4.87 / 4.68 / 5.75 | 4.5 ✓ |
| control border on white / on bg | 3.42 / 3.16 | 3 ✓ (non-text) |
| focus `#1E5AA8` on bg | 6.29 | 3 ✓ |
| sky `#229ED9` on light bg | **2.79** | 3 ✗ → not used in light (DD-10) |
| hairline `#E7E7E4` on white | **1.24** | Dividers only; never a control boundary |
| Dark: text on bg | 17.47 | ✓ |
| text-muted on bg / text-subtle on surface | 8.09 / 5.33 | ✓ |
| white on primary `#2D6CD2` | 5.02 | ✓ |
| link on surface / on primary-subtle | 8.88 / 7.73 | ✓ |
| success / warning / danger on their backgrounds | 10.58 / 9.74 / 6.23 | ✓ |
| control border on surface | 3.41 | 3 ✓ |
| focus `#229ED9` on bg | 6.47 | 3 ✓ |

Computed from the hex values with the WCAG relative-luminance formula. Real rendering, Telegram-supplied colours and anti-aliasing can differ. These ratios must be re-checked in the implementation with axe (PDV2-017).

## 3. Typography tokens

| Token | V1 | **V2** |
|---|---|---|
| `--tc-font-sans` | Inter, Noto Sans Khmer | unchanged |
| `--tc-font-size-xs / sm / md / lg / xl / 2xl / 3xl` | 12 / 14 / 16 / 18 / 22 / 28 / 34 | **12 / 13 / 16 / 18 / 22 / 26 / 30** |
| `--tc-font-size-row` *(new)* | — | 15 |
| `--tc-line-height` / `-heading` / `-khmer` | 1.55 / 1.25 / 1.75 | 1.5 / 1.2 / **1.6 minimum** (1.75 kept for long Khmer prose) |
| `--tc-tracking-title` *(new)* | — | −0.025em (0 for `:lang(km)`) |
| `--tc-font-feature-numeric` *(new)* | — | `tabular-nums` for prices and quantities |

## 4. Space, size, radius, motion

| Token | V1 | **V2** |
|---|---|---|
| `--tc-space-1…12` | 4…48 | unchanged |
| `--tc-page-margin-compact` *(new)* | — | 20 px |
| `--tc-radius-sm / md / lg / xl / full` | 8 / 12 / 16 / 24 / 999 | 8 / **14** / 16 / **22** / 999 |
| `--tc-radius-control-desktop` *(new)* | — | 10 px |
| `--tc-control-sm / md / lg` | 36 / 44 / 48 | 36 / 44 / **50** (form fields in compact mode) |
| `--tc-bottom-button-height` *(new)* | — | 50 px (drawn by Telegram; web fallback uses the same) |
| `--tc-tabbar-height` *(new)* | — | 66 px plus 20 px inset plus `--tc-safe-bottom` |
| `--tc-safe-top` / `--tc-safe-bottom` *(new)* | — | From Telegram `safeAreaInset` plus `contentSafeAreaInset`; 0 on the web |
| `--tc-motion-fast / base` | 120 / 200 ms | unchanged; add `--tc-motion-sheet` 240 ms |
| `--tc-easing` | (0.2, 0, 0, 1) | unchanged; add `--tc-easing-decelerate` (0, 0, 0, 1) |
| `--tc-shadow-raised` | — | `0 10px 30px rgb(17 17 19 / 10%), 0 0 0 1px rgb(17 17 19 / 6%)`; dark `0 10px 30px rgb(0 0 0 / 55%), 0 0 0 1px rgb(255 255 255 / 7%)` |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | TASK-012.2 | Initial token specification with V1 → V2 mapping and contrast measurements. |
| 1.0.1 | 2026-12-20 | TASK-013 | Light control border corrected to `#86868F` (RF-04). |
| 1.0.2 | 2026-12-20 | TASK-013.2 | Status updated after Checkpoint B. |
