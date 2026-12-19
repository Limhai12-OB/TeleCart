# TeleCart — Product Design Index

| Attribute | Value |
|---|---|
| Document ID | PDS-001 |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-19 |
| Purpose | List the product design documents and how they relate. |
| Related documents | [Product Design Index](PRODUCT_DESIGN_INDEX.md), [SRS](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Workflow Index](../02-workflows/WORKFLOW_INDEX.md), [State Machines](../02-workflows/STATE_MACHINES.md) |
| Source references | PROMPT-004 §10 |

---

> **Design status.** Everything in this document is a proposal pending product owner design review. Visual values, Khmer text and layouts are not approved and have not been usability-tested.

## 1. Documents

| ID | Document | Content |
|---|---|---|
| PDS-001 | [Product Design Index](PRODUCT_DESIGN_INDEX.md) | This index |
| PDS-002 | [Product Experience Vision](PRODUCT_EXPERIENCE_VISION.md) | Objectives, principles, constraints, success measures |
| PDS-003 | [User Personas and Jobs to Be Done](USER_PERSONAS_AND_JOBS_TO_BE_DONE.md) | 7 provisional personas |
| PDS-004 | [User Journeys](USER_JOURNEYS.md) | 53 journeys |
| PDS-005 | [Information Architecture](INFORMATION_ARCHITECTURE.md) | Sitemaps for the three interfaces |
| PDS-006 | [Navigation Specification](NAVIGATION_SPECIFICATION.md) | Navigation, deep links, back, store context |
| PDS-007 | [Screen Inventory](SCREEN_INVENTORY.md) | 95 screens |
| PDS-008 | [Customer Mini App UX Specification](CUSTOMER_MINI_APP_UX_SPECIFICATION.md) | Screen specifications (customer) |
| PDS-009 | [Seller Dashboard UX Specification](SELLER_DASHBOARD_UX_SPECIFICATION.md) | Screen specifications (seller) |
| PDS-010 | [Administration Dashboard UX Specification](ADMIN_DASHBOARD_UX_SPECIFICATION.md) | Screen specifications (administrator) |
| PDS-011 | [Telegram Bot Experience](TELEGRAM_BOT_EXPERIENCE.md) | Bot entry points, messages, callbacks |
| PDS-012 | [Interaction and State Patterns](INTERACTION_AND_STATE_PATTERNS.md) | Patterns and the state presentation map |
| PDS-013 | [Responsive Design Specification](RESPONSIVE_DESIGN_SPECIFICATION.md) | Breakpoints and adaptive behavior |
| PDS-014 | [Localization and Content Guidelines](LOCALIZATION_AND_CONTENT_GUIDELINES.md) | Khmer and English content rules |
| PDS-015 | [Accessibility Specification](ACCESSIBILITY_SPECIFICATION.md) | WCAG 2.1 AA target and criteria |
| PDS-016 | [Design System](DESIGN_SYSTEM.md) | Visual direction and tokens |
| PDS-017 | [Component Catalog](COMPONENT_CATALOG.md) | 60 components |
| PDS-018 | [Wireframe and Prototype Specification](WIREFRAME_AND_PROTOTYPE_SPECIFICATION.md) | Low-fidelity wireframes and Figma brief |
| PDS-019 | [Design Traceability Matrix](DESIGN_TRACEABILITY_MATRIX.md) | Requirement to screen and component coverage |
| PDS-020 | [Product Design Validation](PRODUCT_DESIGN_VALIDATION.md) | Validation results and unresolved owner items |

## 2. Identifier namespaces

| Prefix | Meaning |
|---|---|
| PDS | Product design document |
| PER | Persona |
| JRN | User journey (`JRN-CUS-`, `JRN-SEL-`, `JRN-ADM-`) |
| SCR | Screen (`SCR-CUS-`, `SCR-SEL-`, `SCR-ADM-`, `SCR-SHR-`) |
| CMP | Component |
| PAT | Interaction pattern |
| BOT | Bot message template |
| WFR | Wireframe |
| A11Y | Accessibility acceptance criterion |

## 3. Status vocabulary used in design documents

| Label | Meaning |
|---|---|
| Approved business policy | From Business Decisions or the Requirements Decision Register |
| Derived requirement | From requirement documents |
| Proposed visual design | Colors, typography, layout — not approved |
| Proposed technical detail | Implementation assumption for PROMPT-005 |
| Conditional design | Depends on an open owner decision or issue |
| External dependency | Telegram, provider or legal validation pending |
| Deferred feature | P2 |
| Unexecuted validation | Usability, accessibility or performance test not run |

## Revision under Checkpoint L (2026-12-19)

The seller experience moves to the Seller Mini App (RD-L02). [Information Architecture V2](../06-product-revision/INFORMATION_ARCHITECTURE_V2.md), the [UI/UX audit](../06-product-revision/UI_UX_AUDIT_REPORT.md) and the [Figma design brief](../06-product-revision/FIGMA_DESIGN_BRIEF.md) govern the next design phase; the existing product design documents remain the historical baseline until the Figma designs are approved.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial draft. |
| 1.1.0 | 2026-12-19 | TASK-011 | Checkpoint L: IA V2 and the UX audit supersede the navigation of the seller dashboard pending Figma approval. |
