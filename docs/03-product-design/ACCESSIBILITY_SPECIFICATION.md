# TeleCart — Accessibility Specification

| Attribute | Value |
|---|---|
| Document ID | PDS-015 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Specify accessibility requirements and acceptance criteria for core experiences. |
| Related documents | [Product Design Index](PRODUCT_DESIGN_INDEX.md), [SRS](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Workflow Index](../02-workflows/WORKFLOW_INDEX.md), [State Machines](../02-workflows/STATE_MACHINES.md) |
| Source references | RD-D09; NFR-USE-004; FR-LOC-008 |

---

> **Design status.** Everything in this document is a proposal pending product owner design review. Visual values, Khmer text and layouts are not approved and have not been usability-tested.

Target: WCAG 2.1 Level AA for core workflows (storefront, checkout, payment, order tracking, seller orders, payment verification, inventory, administration queues). Designed in P0, formally verified before beta. **No compliance is claimed.**

## 1. Acceptance criteria

| ID | Area | Criterion | Verification | Status |
|---|---|---|---|---|
| A11Y-01 | Text contrast | Body text ≥ 4.5:1; large text ≥ 3:1 (see Design System §3) | Accessibility audit and assistive-technology testing | Not Executed |
| A11Y-02 | Non-text contrast | Input borders, focus rings and icons conveying meaning ≥ 3:1 | Accessibility audit and assistive-technology testing | Not Executed |
| A11Y-03 | Keyboard | All dashboard functions operable by keyboard; no traps | Accessibility audit and assistive-technology testing | Not Executed |
| A11Y-04 | Focus visibility | 2 px focus ring with 2 px offset on every interactive element | Accessibility audit and assistive-technology testing | Not Executed |
| A11Y-05 | Screen readers | Landmarks, headings and accessible names on all screens | Accessibility audit and assistive-technology testing | Not Executed |
| A11Y-06 | Form labels | Visible labels; errors linked to fields | Accessibility audit and assistive-technology testing | Not Executed |
| A11Y-07 | Error announcements | Error summary receives focus; inline errors announced | Accessibility audit and assistive-technology testing | Not Executed |
| A11Y-08 | Status announcements | State changes announced politely (role=status) | Accessibility audit and assistive-technology testing | Not Executed |
| A11Y-09 | Touch targets | 44 × 44 CSS px target | Accessibility audit and assistive-technology testing | Not Executed |
| A11Y-10 | Reduced motion | Animations disabled when reduced motion is requested | Accessibility audit and assistive-technology testing | Not Executed |
| A11Y-11 | Text scaling and zoom | Usable at 200% zoom and with large system text; reflow at 320 CSS px evaluated | Accessibility audit and assistive-technology testing | Not Executed |
| A11Y-12 | Modals | Focus trapped and returned; Escape closes | Accessibility audit and assistive-technology testing | Not Executed |
| A11Y-13 | Tables | Header cells and captions; sortable state announced | Accessibility audit and assistive-technology testing | Not Executed |
| A11Y-14 | Charts | Data table alternative | Accessibility audit and assistive-technology testing | Not Executed |
| A11Y-15 | Non-color status | Icon + text for every status | Accessibility audit and assistive-technology testing | Not Executed |
| A11Y-16 | Khmer typography | Khmer text ≥ 16 px body, line height ≥ 1.6; correct `lang` attributes | Accessibility audit and assistive-technology testing | Not Executed |

## 2. Relationship to product acceptance criteria

PAC-LOC-004 and PAC-LOC-005 in [Acceptance Criteria](../02-workflows/ACCEPTANCE_CRITERIA.md) cover the audit and device testing; status Not Executed.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial draft. |
