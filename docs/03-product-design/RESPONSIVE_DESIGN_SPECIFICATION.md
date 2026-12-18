# TeleCart — Responsive Design Specification

| Attribute | Value |
|---|---|
| Document ID | PDS-013 |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Define responsive behavior and proposed breakpoints. |
| Related documents | [Product Design Index](PRODUCT_DESIGN_INDEX.md), [SRS](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Workflow Index](../02-workflows/WORKFLOW_INDEX.md), [State Machines](../02-workflows/STATE_MACHINES.md) |
| Source references | RD-D10; NFR-USE-002 |

---

> **Design status.** Everything in this document is a proposal pending product owner design review. Visual values, Khmer text and layouts are not approved and have not been usability-tested.

## 1. Breakpoint tokens (proposed design values)

| Token | Min width (CSS px) | Typical devices |
|---|---|---|
| bp.xs | 0 | Very small phones (reflow check only, below the 360 px target) |
| bp.sm | 360 | Standard phones (customer target, RD-D10) |
| bp.md | 600 | Large phones, small tablets |
| bp.lg | 900 | Tablets landscape, small laptops |
| bp.xl | 1200 | Laptops |
| bp.xxl | 1536 | Desktops |

## 2. Rules

| Topic | Rule |
|---|---|
| Telegram Mini App viewport | Content fits the viewport Telegram provides; viewport height changes (expanded or collapsed) must not hide the sticky action; exact behavior to be validated (OI-029) |
| Safe areas | Sticky bars respect device and Telegram safe-area insets (to be validated) |
| On-screen keyboard | Focused field scrolls into view; sticky bar moves above the keyboard or hides while typing |
| Touch targets | 44 × 44 CSS px design target (RD-D09) |
| Sticky actions | Customer primary action in CMP-STICKY on product, cart and checkout |
| Mobile checkout | Two steps; one column; numeric keyboards for phone and amounts |
| Tables | Stacked cards below bp.md; key column first; actions in a menu |
| Sidebars and drawers | Side navigation becomes a drawer below bp.lg |
| Forms | One column below bp.md; two columns allowed from bp.lg for short related fields |
| Modals | Full-screen dialogs below bp.md; bottom sheets in the Mini App |
| Overflow | No horizontal page scrolling at ≥ 360 px; long words and references wrap |
| Khmer strings | Allow 30–40% more width than English (proposed estimate); no fixed-width buttons; labels may wrap to two lines |
| Images | Product images in a 1:1 container with object-fit contain; thumbnails ≤ the optimized size (RD-C09) |
| Low bandwidth | Thumbnails first; lazy-load below the fold; skeletons; avoid autoplay media; retry on failure |

## Verified viewports (TASK-008.1)

Every implemented screen is checked automatically at 320×568, 360×800, 390×844, 430×932, 768×1024, 1024×768, 1280×800, 1440×900 and 1920×1080 in English and Khmer (`frontend/e2e/visual/visual.spec.ts`, `TELECART_VISUAL_VIEWPORTS=1`): no horizontal overflow, no control outside the viewport, consistent control heights, no overlapping icons, no distorted images.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial draft. |
| 1.1.0 | 2026-12-18 | TASK-008.1 | Verified viewport list and automated sweep. |
