# TeleCart — Design Traceability Matrix

| Attribute | Value |
|---|---|
| Document ID | PDS-019 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Trace requirements to screens and components and classify design coverage. |
| Related documents | [Product Design Index](PRODUCT_DESIGN_INDEX.md), [SRS](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Workflow Index](../02-workflows/WORKFLOW_INDEX.md), [State Machines](../02-workflows/STATE_MACHINES.md) |
| Source references | All requirement documents; Screen Inventory; Component Catalog |

---

> **Design status.** Everything in this document is a proposal pending product owner design review. Visual values, Khmer text and layouts are not approved and have not been usability-tested.

## 1. Coverage summary

| Classification | Requirements |
|---|---|
| Direct UI coverage | 273 |
| Non-UI requirement | 101 |
| Indirect UI impact | 97 |
| Unresolved dependency | 13 |
| Conditional design | 10 |
| Deferred design | 10 |
| Not applicable (superseded) | 3 |
| **Total** | **507** |

Screens are not invented to raise coverage. Indirect and non-UI classifications are explained per requirement.

Active P0/P1 functional requirements without a dedicated screen: 41 (system rules such as atomic reservation, idempotency, audit immutability and retention jobs). They are listed in §2 with their explanation.

## 2. Requirement to design

| Requirement | Release | Classification | Screens | Components | Explanation |
|---|---|---|---|---|---|
| FR-AUTH-001 | P0 | Direct UI coverage | SCR-SEL-002 | CMP-BREAD, CMP-BTN, CMP-CHECK, CMP-ICONBTN, CMP-INPUT, CMP-PWD, CMP-SIDENAV, CMP-TIP … | — |
| FR-AUTH-002 | P0 | Direct UI coverage | SCR-SEL-002, SCR-SEL-005, SCR-SEL-041 | CMP-ALERT, CMP-AUDIT, CMP-BREAD, CMP-BTN, CMP-CHECK, CMP-ICONBTN, CMP-INPUT, CMP-PWD … | — |
| FR-AUTH-003 | P0 | Direct UI coverage | SCR-SEL-001 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-PWD, CMP-SIDENAV, CMP-TIP … | — |
| FR-AUTH-004 | — | Not applicable (superseded) | — | — | Retired requirement |
| FR-AUTH-005 | P0 | Direct UI coverage | SCR-CUS-001, SCR-CUS-007 | CMP-BTN, CMP-ERR, CMP-SHEET, CMP-SKL, CMP-TOAST | — |
| FR-AUTH-006 | P0 | Direct UI coverage | SCR-CUS-007 | CMP-BTN, CMP-SHEET, CMP-TOAST | — |
| FR-AUTH-007 | P0 | Unresolved dependency | SCR-SEL-042, SCR-SHR-001 | CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ERR, CMP-ICONBTN, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | Screen designed; part depends on an open owner decision or policy (see Product Design Validation §2) |
| FR-AUTH-008 | P0 | Direct UI coverage | SCR-SEL-042 | CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-SIDENAV, CMP-TABLE, CMP-TIP, CMP-TOAST | — |
| FR-AUTH-009 | P0 | Direct UI coverage | SCR-SEL-003, SCR-SEL-004 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-PWD, CMP-SIDENAV, CMP-TIP … | — |
| FR-AUTH-010 | P0 | Unresolved dependency | SCR-ADM-006, SCR-SEL-001, SCR-SEL-047 | CMP-ALERT, CMP-AUDIT, CMP-BADGE, CMP-BANNER, CMP-BREAD, CMP-BTN, CMP-CARD, CMP-DIALOG … | Screen designed; part depends on an open owner decision or policy (see Product Design Validation §2) |
| FR-AUTH-011 | — | Not applicable (superseded) | — | — | Retired requirement |
| FR-AUTH-012 | P0 | Direct UI coverage | SCR-CUS-013, SCR-SHR-002, SCR-SHR-003 | CMP-BADGE, CMP-ERR, CMP-LISTITEM, CMP-PAGE, CMP-TOAST | — |
| FR-AUTH-013 | P0 | Direct UI coverage | SCR-SEL-002 | CMP-BREAD, CMP-BTN, CMP-CHECK, CMP-ICONBTN, CMP-INPUT, CMP-PWD, CMP-SIDENAV, CMP-TIP … | — |
| FR-AUTH-014 | P0 | Direct UI coverage | SCR-SEL-002 | CMP-BREAD, CMP-BTN, CMP-CHECK, CMP-ICONBTN, CMP-INPUT, CMP-PWD, CMP-SIDENAV, CMP-TIP … | — |
| FR-AUTH-015 | P0 | Direct UI coverage | SCR-SEL-041 | CMP-AUDIT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-PWD, CMP-SIDENAV, CMP-TIP … | — |
| FR-AUTH-016 | P0 | Direct UI coverage | SCR-SEL-042 | CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-SIDENAV, CMP-TABLE, CMP-TIP, CMP-TOAST | — |
| FR-AUTH-017 | P0 | Unresolved dependency | SCR-SEL-015, SCR-SEL-041, SCR-SEL-044 | CMP-ALERT, CMP-AUDIT, CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-INPUT, CMP-PWD … | Screen designed; part depends on an open owner decision or policy (see Product Design Validation §2) |
| FR-AUTH-018 | P0 | Direct UI coverage | SCR-SEL-001, SCR-SEL-003, SCR-SEL-044 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-INPUT, CMP-PWD, CMP-SIDENAV … | — |
| FR-AUTH-019 | P0 | Direct UI coverage | SCR-SEL-041 | CMP-AUDIT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-PWD, CMP-SIDENAV, CMP-TIP … | — |
| FR-ONB-001 | P0 | Direct UI coverage | SCR-SEL-006, SCR-SEL-007 | CMP-ALERT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-ICONBTN, CMP-INPUT, CMP-OTP … | — |
| FR-ONB-002 | P0 | Direct UI coverage | SCR-SEL-006, SCR-SEL-008 | CMP-ALERT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP … | — |
| FR-ONB-003 | P0 | Direct UI coverage | SCR-SEL-006 | CMP-ALERT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP … | — |
| FR-ONB-004 | P0 | Direct UI coverage | SCR-ADM-005, SCR-SEL-006 | CMP-ALERT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-CARD, CMP-CHECKLIST, CMP-ICONBTN, CMP-REASON … | — |
| FR-ONB-005 | P0 | Direct UI coverage | SCR-ADM-005, SCR-SEL-006 | CMP-ALERT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-CARD, CMP-CHECKLIST, CMP-ICONBTN, CMP-REASON … | — |
| FR-ONB-006 | P0 | Direct UI coverage | SCR-SEL-006 | CMP-ALERT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP … | — |
| FR-ONB-007 | P0 | Direct UI coverage | SCR-SEL-006, SCR-SEL-047 | CMP-ALERT, CMP-BADGE, CMP-BANNER, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-ICONBTN, CMP-SIDENAV … | — |
| FR-ONB-008 | P0 | Direct UI coverage | SCR-SEL-006 | CMP-ALERT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP … | — |
| FR-ONB-009 | P0 | Direct UI coverage | SCR-SEL-006 | CMP-ALERT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP … | — |
| FR-ONB-010 | P0 | Direct UI coverage | SCR-ADM-005, SCR-SEL-006 | CMP-ALERT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-CARD, CMP-CHECKLIST, CMP-ICONBTN, CMP-REASON … | — |
| FR-STORE-001 | P0 | Direct UI coverage | SCR-SEL-010, SCR-SEL-011 | CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-LISTITEM, CMP-SELECT, CMP-SIDENAV … | — |
| FR-STORE-002 | P0 | Unresolved dependency | SCR-SEL-010, SCR-SEL-011 | CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-LISTITEM, CMP-SELECT, CMP-SIDENAV … | Screen designed; part depends on an open owner decision or policy (see Product Design Validation §2) |
| FR-STORE-003 | P0 | Direct UI coverage | SCR-SEL-011, SCR-SEL-012 | CMP-BREAD, CMP-BTN, CMP-COLOR, CMP-ICONBTN, CMP-INPUT, CMP-SELECT, CMP-SIDENAV, CMP-TIP … | — |
| FR-STORE-004 | P0 | Direct UI coverage | SCR-SEL-012 | CMP-BREAD, CMP-BTN, CMP-COLOR, CMP-ICONBTN, CMP-INPUT, CMP-SIDENAV, CMP-TIP, CMP-TOAST … | — |
| FR-STORE-005 | P0 | Direct UI coverage | SCR-SEL-012 | CMP-BREAD, CMP-BTN, CMP-COLOR, CMP-ICONBTN, CMP-INPUT, CMP-SIDENAV, CMP-TIP, CMP-TOAST … | — |
| FR-STORE-006 | P0 | Direct UI coverage | SCR-SEL-012 | CMP-BREAD, CMP-BTN, CMP-COLOR, CMP-ICONBTN, CMP-INPUT, CMP-SIDENAV, CMP-TIP, CMP-TOAST … | — |
| FR-STORE-007 | P0 | Direct UI coverage | SCR-SEL-012 | CMP-BREAD, CMP-BTN, CMP-COLOR, CMP-ICONBTN, CMP-INPUT, CMP-SIDENAV, CMP-TIP, CMP-TOAST … | — |
| FR-STORE-008 | P0 | Direct UI coverage | SCR-SEL-012 | CMP-BREAD, CMP-BTN, CMP-COLOR, CMP-ICONBTN, CMP-INPUT, CMP-SIDENAV, CMP-TIP, CMP-TOAST … | — |
| FR-STORE-009 | P0 | Direct UI coverage | SCR-SEL-013 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP, CMP-TOAST | — |
| FR-STORE-010 | P0 | Direct UI coverage | SCR-SEL-013 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP, CMP-TOAST | — |
| FR-STORE-011 | P0 | Direct UI coverage | SCR-SEL-013 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP, CMP-TOAST | — |
| FR-STORE-012 | P0 | Direct UI coverage | SCR-SEL-014 | CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-DIALOG, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP … | — |
| FR-STORE-013 | P0 | Direct UI coverage | SCR-ADM-008, SCR-SEL-014 | CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-CARD, CMP-CHECKLIST, CMP-DIALOG, CMP-ICONBTN … | — |
| FR-STORE-014 | P0 | Direct UI coverage | SCR-SEL-014 | CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-DIALOG, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP … | — |
| FR-STORE-015 | P1 | Direct UI coverage | SCR-SEL-045 | CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-DIALOG, CMP-ICONBTN, CMP-INPUT, CMP-SIDENAV, CMP-TIP … | — |
| FR-STORE-016 | P1 | Direct UI coverage | SCR-ADM-021, SCR-SEL-045 | CMP-BREAD, CMP-BTN, CMP-CARD, CMP-CHECKLIST, CMP-DIALOG, CMP-ICONBTN, CMP-INPUT, CMP-REASON … | — |
| FR-STORE-017 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-STORE-018 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-STORE-019 | P0 | Direct UI coverage | SCR-SEL-014 | CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-DIALOG, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP … | — |
| FR-STORE-020 | P0 | Direct UI coverage | SCR-CUS-001, SCR-CUS-020, SCR-SEL-012 | CMP-BREAD, CMP-BTN, CMP-COLOR, CMP-ERR, CMP-ICONBTN, CMP-INPUT, CMP-SIDENAV, CMP-SKL … | — |
| FR-STORE-021 | P0 | Conditional design | SCR-SEL-014 | CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-DIALOG, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP … | Screens designed with the condition shown |
| FR-STORE-022 | P0 | Direct UI coverage | SCR-SEL-014 | CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-DIALOG, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP … | — |
| FR-CAT-001 | P0 | Direct UI coverage | SCR-SEL-021 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-SIDENAV, CMP-TIP, CMP-TOAST, CMP-TREE | — |
| FR-CAT-002 | P0 | Direct UI coverage | SCR-SEL-019 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-NUM, CMP-SELECT, CMP-SIDENAV, CMP-SWITCH … | — |
| FR-CAT-003 | P0 | Direct UI coverage | SCR-SEL-019 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-NUM, CMP-SELECT, CMP-SIDENAV, CMP-SWITCH … | — |
| FR-CAT-004 | P0 | Direct UI coverage | SCR-SEL-019 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-NUM, CMP-SELECT, CMP-SIDENAV, CMP-SWITCH … | — |
| FR-CAT-005 | P0 | Direct UI coverage | SCR-SEL-019 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-NUM, CMP-SELECT, CMP-SIDENAV, CMP-SWITCH … | — |
| FR-CAT-006 | P0 | Direct UI coverage | SCR-SEL-019 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-NUM, CMP-SELECT, CMP-SIDENAV, CMP-SWITCH … | — |
| FR-CAT-007 | P0 | Unresolved dependency | SCR-SEL-019 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-NUM, CMP-SELECT, CMP-SIDENAV, CMP-SWITCH … | Screen designed; part depends on an open owner decision or policy (see Product Design Validation §2) |
| FR-CAT-008 | P0 | Direct UI coverage | SCR-SEL-019 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-NUM, CMP-SELECT, CMP-SIDENAV, CMP-SWITCH … | — |
| FR-CAT-009 | P0 | Direct UI coverage | SCR-SEL-019 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-NUM, CMP-SELECT, CMP-SIDENAV, CMP-SWITCH … | — |
| FR-CAT-010 | P0 | Direct UI coverage | SCR-SEL-020 | CMP-BREAD, CMP-GALLERY, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP, CMP-TOAST, CMP-UPLOAD | — |
| FR-CAT-011 | P0 | Direct UI coverage | SCR-SEL-020 | CMP-BREAD, CMP-GALLERY, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP, CMP-TOAST, CMP-UPLOAD | — |
| FR-CAT-012 | P0 | Direct UI coverage | SCR-SEL-020 | CMP-BREAD, CMP-GALLERY, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP, CMP-TOAST, CMP-UPLOAD | — |
| FR-CAT-013 | P0 | Direct UI coverage | SCR-CUS-005, SCR-SEL-019 | CMP-BREAD, CMP-BTN, CMP-GALLERY, CMP-ICONBTN, CMP-INPUT, CMP-NUM, CMP-PRICE, CMP-QTY … | — |
| FR-CAT-014 | P0 | Direct UI coverage | SCR-SEL-018 | CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-TABLE … | — |
| FR-CAT-015 | P0 | Direct UI coverage | SCR-SEL-018 | CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-TABLE … | — |
| FR-CAT-016 | P0 | Direct UI coverage | SCR-SEL-018 | CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-TABLE … | — |
| FR-CAT-017 | P0 | Direct UI coverage | SCR-ADM-010 | CMP-BREAD, CMP-BTN, CMP-CARD, CMP-ICONBTN, CMP-REASON, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-CAT-018 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-CAT-019 | P0 | Direct UI coverage | SCR-SEL-018 | CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-TABLE … | — |
| FR-INV-001 | P0 | Direct UI coverage | SCR-SEL-022 | CMP-BREAD, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-STOCK, CMP-TABLE, CMP-TIP … | — |
| FR-INV-002 | P0 | Direct UI coverage | SCR-SEL-022 | CMP-BREAD, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-STOCK, CMP-TABLE, CMP-TIP … | — |
| FR-INV-003 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-INV-004 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-INV-005 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-INV-006 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-INV-007 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-INV-008 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-INV-009 | P0 | Direct UI coverage | SCR-SEL-024 | CMP-BREAD, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-TABLE, CMP-TIP, CMP-TOAST | — |
| FR-INV-010 | P0 | Direct UI coverage | SCR-SEL-023 | CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-NUM, CMP-SELECT, CMP-SIDENAV, CMP-TEXTAREA … | — |
| FR-INV-011 | P0 | Direct UI coverage | SCR-SEL-023 | CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-NUM, CMP-SELECT, CMP-SIDENAV, CMP-TEXTAREA … | — |
| FR-INV-012 | P0 | Direct UI coverage | SCR-SEL-023 | CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-NUM, CMP-SELECT, CMP-SIDENAV, CMP-TEXTAREA … | — |
| FR-INV-013 | P1 | Direct UI coverage | SCR-SEL-023 | CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-NUM, CMP-SELECT, CMP-SIDENAV, CMP-TEXTAREA … | — |
| FR-INV-014 | P1 | Direct UI coverage | SCR-SEL-025 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-NUM, CMP-SIDENAV, CMP-TABLE, CMP-TIP, CMP-TOAST | — |
| FR-INV-015 | P1 | Direct UI coverage | SCR-SEL-025 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-NUM, CMP-SIDENAV, CMP-TABLE, CMP-TIP, CMP-TOAST | — |
| FR-INV-016 | P0 | Direct UI coverage | SCR-CUS-003, SCR-SEL-022 | CMP-BREAD, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-PCARD, CMP-SIDENAV, CMP-STOCK, CMP-TABLE … | — |
| FR-INV-017 | P0 | Direct UI coverage | SCR-CUS-003, SCR-SEL-022 | CMP-BREAD, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-PCARD, CMP-SIDENAV, CMP-STOCK, CMP-TABLE … | — |
| FR-INV-018 | P0 | Direct UI coverage | SCR-SEL-022, SCR-SEL-024 | CMP-BREAD, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-STOCK, CMP-TABLE, CMP-TIP … | — |
| FR-INV-019 | P1 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-INV-020 | P0 | Direct UI coverage | SCR-SEL-022 | CMP-BREAD, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-STOCK, CMP-TABLE, CMP-TIP … | — |
| FR-INV-021 | P0 | Direct UI coverage | SCR-SEL-034 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-RADIO, CMP-SIDENAV, CMP-TABLE, CMP-TEXTAREA, CMP-TIP … | — |
| FR-INV-022 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-INV-023 | P0 | Direct UI coverage | SCR-SEL-023 | CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-NUM, CMP-SELECT, CMP-SIDENAV, CMP-TEXTAREA … | — |
| FR-INV-024 | P0 | Direct UI coverage | SCR-SEL-034 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-RADIO, CMP-SIDENAV, CMP-TABLE, CMP-TEXTAREA, CMP-TIP … | — |
| FR-PRICE-001 | P0 | Direct UI coverage | SCR-SEL-019 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-NUM, CMP-SELECT, CMP-SIDENAV, CMP-SWITCH … | — |
| FR-PRICE-002 | P0 | Direct UI coverage | SCR-SEL-019 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-NUM, CMP-SELECT, CMP-SIDENAV, CMP-SWITCH … | — |
| FR-PRICE-003 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-PRICE-004 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-PRICE-005 | P1 | Conditional design | SCR-CUS-005 | CMP-BTN, CMP-GALLERY, CMP-PRICE, CMP-QTY, CMP-STICKY, CMP-STOCK, CMP-TOAST, CMP-VARSEL | Screens designed with the condition shown |
| FR-PRICE-006 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-PRICE-007 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-PRICE-008 | P1 | Direct UI coverage | SCR-SEL-019 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-NUM, CMP-SELECT, CMP-SIDENAV, CMP-SWITCH … | — |
| FR-PRICE-009 | P1 | Direct UI coverage | SCR-SEL-019 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-NUM, CMP-SELECT, CMP-SIDENAV, CMP-SWITCH … | — |
| FR-PRICE-010 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-SHOP-001 | P0 | Direct UI coverage | SCR-CUS-001 | CMP-ERR, CMP-SKL, CMP-TOAST | — |
| FR-SHOP-002 | P0 | Direct UI coverage | SCR-CUS-002 | CMP-ALERT, CMP-APPBAR, CMP-LANG, CMP-PCARD, CMP-SRCH, CMP-TOAST | — |
| FR-SHOP-003 | P0 | Direct UI coverage | SCR-CUS-002, SCR-CUS-003 | CMP-ALERT, CMP-APPBAR, CMP-FILTER, CMP-LANG, CMP-PAGE, CMP-PCARD, CMP-SRCH, CMP-STOCK … | — |
| FR-SHOP-004 | P0 | Direct UI coverage | SCR-CUS-003 | CMP-FILTER, CMP-PAGE, CMP-PCARD, CMP-STOCK, CMP-TOAST | — |
| FR-SHOP-005 | P0 | Direct UI coverage | SCR-CUS-004 | CMP-EMPTY, CMP-PCARD, CMP-SRCH, CMP-TOAST | — |
| FR-SHOP-006 | P0 | Direct UI coverage | SCR-CUS-003, SCR-CUS-004, SCR-CUS-022 | CMP-BTN, CMP-CHECK, CMP-EMPTY, CMP-FILTER, CMP-PAGE, CMP-PCARD, CMP-RANGE, CMP-SHEET … | — |
| FR-SHOP-007 | P0 | Direct UI coverage | SCR-CUS-005 | CMP-BTN, CMP-GALLERY, CMP-PRICE, CMP-QTY, CMP-STICKY, CMP-STOCK, CMP-TOAST, CMP-VARSEL | — |
| FR-SHOP-008 | P0 | Direct UI coverage | SCR-CUS-005 | CMP-BTN, CMP-GALLERY, CMP-PRICE, CMP-QTY, CMP-STICKY, CMP-STOCK, CMP-TOAST, CMP-VARSEL | — |
| FR-SHOP-009 | P0 | Direct UI coverage | SCR-CUS-002, SCR-CUS-005 | CMP-ALERT, CMP-APPBAR, CMP-BTN, CMP-GALLERY, CMP-LANG, CMP-PCARD, CMP-PRICE, CMP-QTY … | — |
| FR-SHOP-010 | P0 | Direct UI coverage | SCR-CUS-002, SCR-CUS-005 | CMP-ALERT, CMP-APPBAR, CMP-BTN, CMP-GALLERY, CMP-LANG, CMP-PCARD, CMP-PRICE, CMP-QTY … | — |
| FR-SHOP-011 | P0 | Direct UI coverage | SCR-CUS-005 | CMP-BTN, CMP-GALLERY, CMP-PRICE, CMP-QTY, CMP-STICKY, CMP-STOCK, CMP-TOAST, CMP-VARSEL | — |
| FR-SHOP-012 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-SHOP-013 | P0 | Direct UI coverage | SCR-CUS-002, SCR-CUS-020 | CMP-ALERT, CMP-APPBAR, CMP-ERR, CMP-LANG, CMP-PCARD, CMP-SRCH, CMP-TOAST | — |
| FR-SHOP-014 | P0 | Direct UI coverage | SCR-CUS-020 | CMP-ERR, CMP-TOAST | — |
| FR-SHOP-015 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-SHOP-016 | P0 | Direct UI coverage | SCR-CUS-018 | CMP-BTN, CMP-CARD, CMP-TOAST | — |
| FR-SHOP-017 | P0 | Direct UI coverage | SCR-CUS-002, SCR-CUS-007 | CMP-ALERT, CMP-APPBAR, CMP-BTN, CMP-LANG, CMP-PCARD, CMP-SHEET, CMP-SRCH, CMP-TOAST | — |
| FR-SHOP-018 | P1 | Direct UI coverage | SCR-CUS-022 | CMP-BTN, CMP-CHECK, CMP-RANGE, CMP-SHEET, CMP-TOAST | — |
| FR-CART-001 | P0 | Direct UI coverage | SCR-CUS-006 | CMP-ALERT, CMP-CARTLINE, CMP-PRICE, CMP-QTY, CMP-STICKY, CMP-TOAST | — |
| FR-CART-002 | P0 | Direct UI coverage | SCR-CUS-006 | CMP-ALERT, CMP-CARTLINE, CMP-PRICE, CMP-QTY, CMP-STICKY, CMP-TOAST | — |
| FR-CART-003 | P0 | Direct UI coverage | SCR-CUS-006 | CMP-ALERT, CMP-CARTLINE, CMP-PRICE, CMP-QTY, CMP-STICKY, CMP-TOAST | — |
| FR-CART-004 | P0 | Direct UI coverage | SCR-CUS-006 | CMP-ALERT, CMP-CARTLINE, CMP-PRICE, CMP-QTY, CMP-STICKY, CMP-TOAST | — |
| FR-CART-005 | P0 | Direct UI coverage | SCR-CUS-006 | CMP-ALERT, CMP-CARTLINE, CMP-PRICE, CMP-QTY, CMP-STICKY, CMP-TOAST | — |
| FR-CART-006 | P0 | Direct UI coverage | SCR-CUS-006 | CMP-ALERT, CMP-CARTLINE, CMP-PRICE, CMP-QTY, CMP-STICKY, CMP-TOAST | — |
| FR-CART-007 | P0 | Direct UI coverage | SCR-CUS-006 | CMP-ALERT, CMP-CARTLINE, CMP-PRICE, CMP-QTY, CMP-STICKY, CMP-TOAST | — |
| FR-CART-008 | P0 | Direct UI coverage | SCR-CUS-006 | CMP-ALERT, CMP-CARTLINE, CMP-PRICE, CMP-QTY, CMP-STICKY, CMP-TOAST | — |
| FR-CART-009 | P0 | Direct UI coverage | SCR-CUS-006 | CMP-ALERT, CMP-CARTLINE, CMP-PRICE, CMP-QTY, CMP-STICKY, CMP-TOAST | — |
| FR-CART-010 | P0 | Direct UI coverage | SCR-CUS-006 | CMP-ALERT, CMP-CARTLINE, CMP-PRICE, CMP-QTY, CMP-STICKY, CMP-TOAST | — |
| FR-CART-011 | P0 | Direct UI coverage | SCR-CUS-006 | CMP-ALERT, CMP-CARTLINE, CMP-PRICE, CMP-QTY, CMP-STICKY, CMP-TOAST | — |
| FR-CHK-001 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-CHK-002 | P0 | Direct UI coverage | SCR-CUS-008 | CMP-INPUT, CMP-MAPPIN, CMP-RADIO, CMP-STEPPER, CMP-STICKY, CMP-TEXTAREA, CMP-TOAST | — |
| FR-CHK-003 | P0 | Direct UI coverage | SCR-CUS-008 | CMP-INPUT, CMP-MAPPIN, CMP-RADIO, CMP-STEPPER, CMP-STICKY, CMP-TEXTAREA, CMP-TOAST | — |
| FR-CHK-004 | P0 | Direct UI coverage | SCR-CUS-008 | CMP-INPUT, CMP-MAPPIN, CMP-RADIO, CMP-STEPPER, CMP-STICKY, CMP-TEXTAREA, CMP-TOAST | — |
| FR-CHK-005 | P0 | Direct UI coverage | SCR-CUS-008 | CMP-INPUT, CMP-MAPPIN, CMP-RADIO, CMP-STEPPER, CMP-STICKY, CMP-TEXTAREA, CMP-TOAST | — |
| FR-CHK-006 | P0 | Direct UI coverage | SCR-CUS-008 | CMP-INPUT, CMP-MAPPIN, CMP-RADIO, CMP-STEPPER, CMP-STICKY, CMP-TEXTAREA, CMP-TOAST | — |
| FR-CHK-007 | P0 | Direct UI coverage | SCR-CUS-009 | CMP-ALERT, CMP-BTN, CMP-PRICE, CMP-RADIO, CMP-STEPPER, CMP-TOAST | — |
| FR-CHK-008 | P0 | Direct UI coverage | SCR-CUS-009 | CMP-ALERT, CMP-BTN, CMP-PRICE, CMP-RADIO, CMP-STEPPER, CMP-TOAST | — |
| FR-CHK-009 | P0 | Direct UI coverage | SCR-CUS-009 | CMP-ALERT, CMP-BTN, CMP-PRICE, CMP-RADIO, CMP-STEPPER, CMP-TOAST | — |
| FR-CHK-010 | P0 | Direct UI coverage | SCR-CUS-009 | CMP-ALERT, CMP-BTN, CMP-PRICE, CMP-RADIO, CMP-STEPPER, CMP-TOAST | — |
| FR-CHK-011 | P0 | Direct UI coverage | SCR-CUS-009, SCR-CUS-010 | CMP-ALERT, CMP-BTN, CMP-PRICE, CMP-RADIO, CMP-STEPPER, CMP-TIMELINE, CMP-TOAST | — |
| FR-CHK-012 | P0 | Direct UI coverage | SCR-CUS-009 | CMP-ALERT, CMP-BTN, CMP-PRICE, CMP-RADIO, CMP-STEPPER, CMP-TOAST | — |
| FR-CHK-013 | P0 | Direct UI coverage | SCR-CUS-009 | CMP-ALERT, CMP-BTN, CMP-PRICE, CMP-RADIO, CMP-STEPPER, CMP-TOAST | — |
| FR-CHK-014 | P0 | Direct UI coverage | SCR-CUS-009, SCR-CUS-018, SCR-SEL-017 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-CARD, CMP-ICONBTN, CMP-PRICE, CMP-RADIO, CMP-SIDENAV … | — |
| FR-ORDER-001 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-ORDER-002 | P0 | Direct UI coverage | SCR-CUS-010 | CMP-ALERT, CMP-BTN, CMP-TIMELINE, CMP-TOAST | — |
| FR-ORDER-003 | P0 | Direct UI coverage | SCR-CUS-014, SCR-SEL-028 | CMP-ALERT, CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-PRICE … | — |
| FR-ORDER-004 | P0 | Direct UI coverage | SCR-SEL-028 | CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-PRICE, CMP-SIDENAV … | — |
| FR-ORDER-005 | P0 | Unresolved dependency | SCR-SEL-028 | CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-PRICE, CMP-SIDENAV … | Screen designed; part depends on an open owner decision or policy (see Product Design Validation §2) |
| FR-ORDER-006 | P0 | Direct UI coverage | SCR-SEL-028 | CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-PRICE, CMP-SIDENAV … | — |
| FR-ORDER-007 | P0 | Direct UI coverage | SCR-SEL-028 | CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-PRICE, CMP-SIDENAV … | — |
| FR-ORDER-008 | P0 | Direct UI coverage | SCR-SEL-028 | CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-PRICE, CMP-SIDENAV … | — |
| FR-ORDER-009 | P0 | Direct UI coverage | SCR-SEL-028 | CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-PRICE, CMP-SIDENAV … | — |
| FR-ORDER-010 | P0 | Direct UI coverage | SCR-SEL-028 | CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-PRICE, CMP-SIDENAV … | — |
| FR-ORDER-011 | P0 | Direct UI coverage | SCR-SEL-028 | CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-PRICE, CMP-SIDENAV … | — |
| FR-ORDER-012 | P0 | Direct UI coverage | SCR-SEL-009, SCR-SEL-027, SCR-SEL-028 | CMP-ALERT, CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-FILTER, CMP-ICONBTN … | — |
| FR-ORDER-013 | P0 | Direct UI coverage | SCR-CUS-010, SCR-CUS-013, SCR-CUS-014 | CMP-ALERT, CMP-BADGE, CMP-BTN, CMP-LISTITEM, CMP-PAGE, CMP-PRICE, CMP-TIMELINE, CMP-TOAST | — |
| FR-ORDER-014 | P1 | Direct UI coverage | SCR-CUS-014 | CMP-ALERT, CMP-BADGE, CMP-BTN, CMP-PRICE, CMP-TIMELINE, CMP-TOAST | — |
| FR-ORDER-015 | P0 | Direct UI coverage | SCR-SEL-028 | CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-PRICE, CMP-SIDENAV … | — |
| FR-ORDER-016 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-ORDER-017 | P0 | Direct UI coverage | SCR-SEL-028 | CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-PRICE, CMP-SIDENAV … | — |
| FR-ORDER-018 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-ORDER-019 | P0 | Conditional design | SCR-ADM-014, SCR-SEL-028, SCR-SEL-036 | CMP-AUDIT, CMP-BADGE, CMP-BANNER, CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-FILTER, CMP-ICONBTN … | Screens designed with the condition shown |
| FR-PAY-001 | P0 | Direct UI coverage | SCR-CUS-009, SCR-SEL-015 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-PRICE, CMP-RADIO, CMP-SIDENAV … | — |
| FR-PAY-002 | P0 | Direct UI coverage | SCR-CUS-011, SCR-SEL-015 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-COUNTDOWN, CMP-ICONBTN, CMP-INPUT, CMP-PRICE, CMP-QRPANEL … | — |
| FR-PAY-003 | P0 | Direct UI coverage | SCR-CUS-011, SCR-SEL-015 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-COUNTDOWN, CMP-ICONBTN, CMP-INPUT, CMP-PRICE, CMP-QRPANEL … | — |
| FR-PAY-004 | P0 | Direct UI coverage | SCR-SEL-015 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-SIDENAV, CMP-SWITCH, CMP-TIP … | — |
| FR-PAY-005 | P0 | Direct UI coverage | SCR-SEL-015 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-SIDENAV, CMP-SWITCH, CMP-TIP … | — |
| FR-PAY-006 | P0 | Direct UI coverage | SCR-CUS-011 | CMP-ALERT, CMP-BTN, CMP-COUNTDOWN, CMP-PRICE, CMP-QRPANEL, CMP-TOAST | — |
| FR-PAY-007 | P0 | Direct UI coverage | SCR-CUS-011 | CMP-ALERT, CMP-BTN, CMP-COUNTDOWN, CMP-PRICE, CMP-QRPANEL, CMP-TOAST | — |
| FR-PAY-008 | P0 | Direct UI coverage | SCR-CUS-011 | CMP-ALERT, CMP-BTN, CMP-COUNTDOWN, CMP-PRICE, CMP-QRPANEL, CMP-TOAST | — |
| FR-PAY-009 | P0 | Direct UI coverage | SCR-CUS-012 | CMP-ALERT, CMP-BTN, CMP-INPUT, CMP-TOAST, CMP-UPLOAD | — |
| FR-PAY-010 | P0 | Direct UI coverage | SCR-CUS-012, SCR-SEL-029 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-DRAWER, CMP-EVIDENCE, CMP-ICONBTN, CMP-INPUT … | — |
| FR-PAY-011 | P0 | Direct UI coverage | SCR-SEL-029 | CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-DRAWER, CMP-EVIDENCE, CMP-ICONBTN, CMP-PRICE, CMP-SIDENAV … | — |
| FR-PAY-012 | P0 | Direct UI coverage | SCR-CUS-021, SCR-SEL-029 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-DRAWER, CMP-EVIDENCE, CMP-ICONBTN, CMP-PRICE … | — |
| FR-PAY-013 | P0 | Direct UI coverage | SCR-SEL-029 | CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-DRAWER, CMP-EVIDENCE, CMP-ICONBTN, CMP-PRICE, CMP-SIDENAV … | — |
| FR-PAY-014 | P0 | Direct UI coverage | SCR-SEL-029 | CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-DRAWER, CMP-EVIDENCE, CMP-ICONBTN, CMP-PRICE, CMP-SIDENAV … | — |
| FR-PAY-015 | P0 | Direct UI coverage | SCR-SEL-030 | CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-COUNTDOWN, CMP-ICONBTN, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-PAY-016 | P0 | Direct UI coverage | SCR-SEL-009, SCR-SEL-030 | CMP-ALERT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-COUNTDOWN, CMP-ICONBTN, CMP-LISTITEM, CMP-METRIC … | — |
| FR-PAY-017 | P0 | Direct UI coverage | SCR-SEL-029 | CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-DRAWER, CMP-EVIDENCE, CMP-ICONBTN, CMP-PRICE, CMP-SIDENAV … | — |
| FR-PAY-018 | P0 | Direct UI coverage | SCR-SEL-031, SCR-SEL-032 | CMP-BREAD, CMP-BTN, CMP-CHECK, CMP-DIALOG, CMP-ICONBTN, CMP-NUM, CMP-SIDENAV, CMP-TIMELINE … | — |
| FR-PAY-019 | P0 | Direct UI coverage | SCR-CUS-014 | CMP-ALERT, CMP-BADGE, CMP-BTN, CMP-PRICE, CMP-TIMELINE, CMP-TOAST | — |
| FR-PAY-020 | P0 | Direct UI coverage | SCR-CUS-014 | CMP-ALERT, CMP-BADGE, CMP-BTN, CMP-PRICE, CMP-TIMELINE, CMP-TOAST | — |
| FR-PAY-021 | P1 | Direct UI coverage | SCR-CUS-014 | CMP-ALERT, CMP-BADGE, CMP-BTN, CMP-PRICE, CMP-TIMELINE, CMP-TOAST | — |
| FR-PAY-022 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-PAY-023 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-PAY-024 | P0 | Direct UI coverage | SCR-CUS-012 | CMP-ALERT, CMP-BTN, CMP-INPUT, CMP-TOAST, CMP-UPLOAD | — |
| FR-PAY-025 | P2 | Deferred design | — | — | P2 |
| FR-PAY-026 | P2 | Deferred design | — | — | P2 |
| FR-PAY-027 | P0 | Direct UI coverage | SCR-SEL-030 | CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-COUNTDOWN, CMP-ICONBTN, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-PAY-028 | P0 | Direct UI coverage | SCR-SEL-030 | CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-COUNTDOWN, CMP-ICONBTN, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-PAY-029 | P0 | Direct UI coverage | SCR-CUS-011, SCR-SEL-015 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-COUNTDOWN, CMP-ICONBTN, CMP-INPUT, CMP-PRICE, CMP-QRPANEL … | — |
| FR-PAY-030 | P0 | Unresolved dependency | SCR-CUS-021, SCR-SEL-029, SCR-SEL-030 | CMP-ALERT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-COUNTDOWN, CMP-DRAWER, CMP-EVIDENCE … | Screen designed; part depends on an open owner decision or policy (see Product Design Validation §2) |
| FR-PAY-031 | P0 | Direct UI coverage | SCR-ADM-009, SCR-CUS-009, SCR-SEL-015 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-CARD, CMP-ICONBTN, CMP-INPUT, CMP-PRICE, CMP-RADIO … | — |
| FR-FUL-001 | P0 | Direct UI coverage | SCR-SEL-016 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-MAPPIN, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-FUL-002 | P0 | Direct UI coverage | SCR-CUS-008, SCR-SEL-016 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-MAPPIN, CMP-RADIO, CMP-SIDENAV, CMP-STEPPER … | — |
| FR-FUL-003 | P0 | Direct UI coverage | SCR-CUS-008, SCR-SEL-016 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-MAPPIN, CMP-RADIO, CMP-SIDENAV, CMP-STEPPER … | — |
| FR-FUL-004 | P0 | Direct UI coverage | SCR-CUS-008, SCR-SEL-016 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-MAPPIN, CMP-RADIO, CMP-SIDENAV, CMP-STEPPER … | — |
| FR-FUL-005 | P0 | Direct UI coverage | SCR-CUS-008, SCR-SEL-016 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-MAPPIN, CMP-RADIO, CMP-SIDENAV, CMP-STEPPER … | — |
| FR-FUL-006 | P0 | Direct UI coverage | SCR-SEL-031 | CMP-BREAD, CMP-BTN, CMP-CHECK, CMP-DIALOG, CMP-ICONBTN, CMP-SIDENAV, CMP-TIMELINE, CMP-TIP … | — |
| FR-FUL-007 | P0 | Unresolved dependency | SCR-SEL-031 | CMP-BREAD, CMP-BTN, CMP-CHECK, CMP-DIALOG, CMP-ICONBTN, CMP-SIDENAV, CMP-TIMELINE, CMP-TIP … | Screen designed; part depends on an open owner decision or policy (see Product Design Validation §2) |
| FR-FUL-008 | P0 | Unresolved dependency | SCR-SEL-032 | CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-NUM, CMP-SIDENAV, CMP-TIP, CMP-TOAST | Screen designed; part depends on an open owner decision or policy (see Product Design Validation §2) |
| FR-FUL-009 | P0 | Unresolved dependency | SCR-SEL-032 | CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-NUM, CMP-SIDENAV, CMP-TIP, CMP-TOAST | Screen designed; part depends on an open owner decision or policy (see Product Design Validation §2) |
| FR-FUL-010 | P0 | Direct UI coverage | SCR-SEL-031 | CMP-BREAD, CMP-BTN, CMP-CHECK, CMP-DIALOG, CMP-ICONBTN, CMP-SIDENAV, CMP-TIMELINE, CMP-TIP … | — |
| FR-FUL-011 | P0 | Direct UI coverage | SCR-SEL-032 | CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-NUM, CMP-SIDENAV, CMP-TIP, CMP-TOAST | — |
| FR-FUL-012 | P0 | Direct UI coverage | SCR-SEL-031 | CMP-BREAD, CMP-BTN, CMP-CHECK, CMP-DIALOG, CMP-ICONBTN, CMP-SIDENAV, CMP-TIMELINE, CMP-TIP … | — |
| FR-FUL-013 | P0 | Direct UI coverage | SCR-CUS-014 | CMP-ALERT, CMP-BADGE, CMP-BTN, CMP-PRICE, CMP-TIMELINE, CMP-TOAST | — |
| FR-FUL-014 | P2 | Deferred design | — | — | P2 |
| FR-FUL-015 | P2 | Deferred design | — | — | P2 |
| FR-FUL-016 | P0 | Direct UI coverage | SCR-SEL-031 | CMP-BREAD, CMP-BTN, CMP-CHECK, CMP-DIALOG, CMP-ICONBTN, CMP-SIDENAV, CMP-TIMELINE, CMP-TIP … | — |
| FR-FUL-017 | P0 | Direct UI coverage | SCR-SEL-031 | CMP-BREAD, CMP-BTN, CMP-CHECK, CMP-DIALOG, CMP-ICONBTN, CMP-SIDENAV, CMP-TIMELINE, CMP-TIP … | — |
| FR-FUL-018 | P0 | Direct UI coverage | SCR-SEL-031 | CMP-BREAD, CMP-BTN, CMP-CHECK, CMP-DIALOG, CMP-ICONBTN, CMP-SIDENAV, CMP-TIMELINE, CMP-TIP … | — |
| FR-RET-001 | P0 | Direct UI coverage | SCR-CUS-014, SCR-CUS-015 | CMP-ALERT, CMP-BADGE, CMP-BTN, CMP-PRICE, CMP-RADIO, CMP-SHEET, CMP-TEXTAREA, CMP-TIMELINE … | — |
| FR-RET-002 | P0 | Unresolved dependency | SCR-CUS-015, SCR-SEL-033 | CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-RADIO, CMP-SHEET, CMP-SIDENAV, CMP-TABLE … | Screen designed; part depends on an open owner decision or policy (see Product Design Validation §2) |
| FR-RET-003 | P0 | Direct UI coverage | SCR-CUS-015, SCR-SEL-033 | CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-RADIO, CMP-SHEET, CMP-SIDENAV, CMP-TABLE … | — |
| FR-RET-004 | P0 | Direct UI coverage | SCR-CUS-015, SCR-SEL-033 | CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-RADIO, CMP-SHEET, CMP-SIDENAV, CMP-TABLE … | — |
| FR-RET-005 | P0 | Direct UI coverage | SCR-CUS-015, SCR-SEL-033, SCR-SEL-035 | CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-INPUT, CMP-NUM, CMP-RADIO … | — |
| FR-RET-006 | P0 | Direct UI coverage | SCR-CUS-015, SCR-SEL-033 | CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-RADIO, CMP-SHEET, CMP-SIDENAV, CMP-TABLE … | — |
| FR-RET-007 | P0 | Direct UI coverage | SCR-CUS-016, SCR-SEL-034 | CMP-BREAD, CMP-BTN, CMP-CHECK, CMP-ICONBTN, CMP-QTY, CMP-RADIO, CMP-SIDENAV, CMP-TABLE … | — |
| FR-RET-008 | P0 | Direct UI coverage | SCR-CUS-016, SCR-SEL-034 | CMP-BREAD, CMP-BTN, CMP-CHECK, CMP-ICONBTN, CMP-QTY, CMP-RADIO, CMP-SIDENAV, CMP-TABLE … | — |
| FR-RET-009 | P0 | Unresolved dependency | SCR-CUS-016, SCR-CUS-018, SCR-SEL-017, SCR-SEL-034 | CMP-BREAD, CMP-BTN, CMP-CARD, CMP-CHECK, CMP-ICONBTN, CMP-QTY, CMP-RADIO, CMP-SIDENAV … | Screen designed; part depends on an open owner decision or policy (see Product Design Validation §2) |
| FR-RET-010 | P0 | Direct UI coverage | SCR-SEL-034 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-RADIO, CMP-SIDENAV, CMP-TABLE, CMP-TEXTAREA, CMP-TIP … | — |
| FR-RET-011 | P0 | Direct UI coverage | SCR-SEL-034 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-RADIO, CMP-SIDENAV, CMP-TABLE, CMP-TEXTAREA, CMP-TIP … | — |
| FR-RET-012 | P0 | Unresolved dependency | SCR-SEL-035 | CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-NUM, CMP-SIDENAV, CMP-TABLE … | Screen designed; part depends on an open owner decision or policy (see Product Design Validation §2) |
| FR-RET-013 | P0 | Direct UI coverage | SCR-SEL-035 | CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-NUM, CMP-SIDENAV, CMP-TABLE … | — |
| FR-RET-014 | P0 | Direct UI coverage | SCR-CUS-017, SCR-SEL-035 | CMP-ALERT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-NUM, CMP-PRICE … | — |
| FR-RET-015 | P1 | Direct UI coverage | SCR-CUS-016, SCR-SEL-033, SCR-SEL-034 | CMP-BREAD, CMP-BTN, CMP-CHECK, CMP-DIALOG, CMP-ICONBTN, CMP-QTY, CMP-RADIO, CMP-SIDENAV … | — |
| FR-RET-016 | P1 | Direct UI coverage | SCR-SEL-035 | CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-NUM, CMP-SIDENAV, CMP-TABLE … | — |
| FR-RET-017 | P0 | Direct UI coverage | SCR-ADM-011, SCR-CUS-018, SCR-SEL-046 | CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-CARD, CMP-COUNTDOWN, CMP-FILTER, CMP-ICONBTN, CMP-LISTITEM … | — |
| FR-RET-018 | P1 | Direct UI coverage | SCR-SEL-046 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-LISTITEM, CMP-SIDENAV, CMP-TEXTAREA, CMP-TIP, CMP-TOAST | — |
| FR-RET-019 | P0 | Direct UI coverage | SCR-CUS-017, SCR-SEL-035 | CMP-ALERT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-NUM, CMP-PRICE … | — |
| FR-RET-020 | P0 | Direct UI coverage | SCR-ADM-011, SCR-CUS-017, SCR-SEL-035 | CMP-ALERT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-COUNTDOWN, CMP-FILTER, CMP-ICONBTN, CMP-INPUT … | — |
| FR-RET-021 | P0 | Conditional design | SCR-CUS-015, SCR-SEL-033 | CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-RADIO, CMP-SHEET, CMP-SIDENAV, CMP-TABLE … | Screens designed with the condition shown |
| FR-RET-022 | P0 | Conditional design | SCR-ADM-011, SCR-ADM-012, SCR-CUS-017, SCR-SEL-035 | CMP-ALERT, CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-COUNTDOWN, CMP-FILTER, CMP-ICONBTN … | Screens designed with the condition shown |
| FR-NOTIF-001 | P0 | Direct UI coverage | SCR-SEL-043 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-CODE, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP, CMP-TOAST | — |
| FR-NOTIF-002 | P0 | Direct UI coverage | SCR-SEL-043 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-CODE, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP, CMP-TOAST | — |
| FR-NOTIF-003 | P0 | Direct UI coverage | SCR-SEL-043 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-CODE, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP, CMP-TOAST | — |
| FR-NOTIF-004 | P0 | Direct UI coverage | SCR-SEL-040 | CMP-BADGE, CMP-BREAD, CMP-ICONBTN, CMP-LISTITEM, CMP-PAGE, CMP-SIDENAV, CMP-TIP, CMP-TOAST | — |
| FR-NOTIF-005 | P0 | Direct UI coverage | SCR-SEL-040 | CMP-BADGE, CMP-BREAD, CMP-ICONBTN, CMP-LISTITEM, CMP-PAGE, CMP-SIDENAV, CMP-TIP, CMP-TOAST | — |
| FR-NOTIF-006 | P0 | Direct UI coverage | SCR-SEL-040 | CMP-BADGE, CMP-BREAD, CMP-ICONBTN, CMP-LISTITEM, CMP-PAGE, CMP-SIDENAV, CMP-TIP, CMP-TOAST | — |
| FR-NOTIF-007 | P0 | Direct UI coverage | SCR-SEL-040 | CMP-BADGE, CMP-BREAD, CMP-ICONBTN, CMP-LISTITEM, CMP-PAGE, CMP-SIDENAV, CMP-TIP, CMP-TOAST | — |
| FR-NOTIF-008 | P0 | Direct UI coverage | SCR-SEL-040 | CMP-BADGE, CMP-BREAD, CMP-ICONBTN, CMP-LISTITEM, CMP-PAGE, CMP-SIDENAV, CMP-TIP, CMP-TOAST | — |
| FR-NOTIF-009 | P1 | Direct UI coverage | SCR-SEL-040 | CMP-BADGE, CMP-BREAD, CMP-ICONBTN, CMP-LISTITEM, CMP-PAGE, CMP-SIDENAV, CMP-TIP, CMP-TOAST | — |
| FR-NOTIF-010 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-NOTIF-011 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-NOTIF-012 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-NOTIF-013 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-NOTIF-014 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-NOTIF-015 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-NOTIF-016 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-NOTIF-017 | P0 | Direct UI coverage | SCR-SEL-040 | CMP-BADGE, CMP-BREAD, CMP-ICONBTN, CMP-LISTITEM, CMP-PAGE, CMP-SIDENAV, CMP-TIP, CMP-TOAST | — |
| FR-NOTIF-018 | P0 | Direct UI coverage | SCR-SEL-009, SCR-SEL-040 | CMP-ALERT, CMP-BADGE, CMP-BREAD, CMP-ICONBTN, CMP-LISTITEM, CMP-METRIC, CMP-PAGE, CMP-SIDENAV … | — |
| FR-NOTIF-019 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-NOTIF-020 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-NOTIF-021 | P2 | Deferred design | — | — | P2 |
| FR-NOTIF-022 | P2 | Deferred design | — | — | P2 |
| FR-NOTIF-023 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-ANLY-001 | P1 | Direct UI coverage | SCR-SEL-038 | CMP-BREAD, CMP-CHART, CMP-DATE, CMP-ICONBTN, CMP-METRIC, CMP-SIDENAV, CMP-STORESEL, CMP-TABLE … | — |
| FR-ANLY-002 | P1 | Direct UI coverage | SCR-SEL-038 | CMP-BREAD, CMP-CHART, CMP-DATE, CMP-ICONBTN, CMP-METRIC, CMP-SIDENAV, CMP-STORESEL, CMP-TABLE … | — |
| FR-ANLY-003 | P1 | Direct UI coverage | SCR-SEL-038 | CMP-BREAD, CMP-CHART, CMP-DATE, CMP-ICONBTN, CMP-METRIC, CMP-SIDENAV, CMP-STORESEL, CMP-TABLE … | — |
| FR-ANLY-004 | P1 | Direct UI coverage | SCR-SEL-038 | CMP-BREAD, CMP-CHART, CMP-DATE, CMP-ICONBTN, CMP-METRIC, CMP-SIDENAV, CMP-STORESEL, CMP-TABLE … | — |
| FR-ANLY-005 | P1 | Direct UI coverage | SCR-SEL-038 | CMP-BREAD, CMP-CHART, CMP-DATE, CMP-ICONBTN, CMP-METRIC, CMP-SIDENAV, CMP-STORESEL, CMP-TABLE … | — |
| FR-ANLY-006 | P1 | Direct UI coverage | SCR-SEL-038 | CMP-BREAD, CMP-CHART, CMP-DATE, CMP-ICONBTN, CMP-METRIC, CMP-SIDENAV, CMP-STORESEL, CMP-TABLE … | — |
| FR-ANLY-007 | P1 | Direct UI coverage | SCR-SEL-010, SCR-SEL-038 | CMP-BADGE, CMP-BREAD, CMP-CHART, CMP-DATE, CMP-ICONBTN, CMP-LISTITEM, CMP-METRIC, CMP-SIDENAV … | — |
| FR-ANLY-008 | P1 | Direct UI coverage | SCR-SEL-039 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-DATE, CMP-ICONBTN, CMP-SELECT, CMP-SIDENAV, CMP-TIP … | — |
| FR-CUST-001 | P1 | Direct UI coverage | SCR-SEL-037 | CMP-BREAD, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-SRCH, CMP-TABLE, CMP-TIP, CMP-TOAST | — |
| FR-CUST-002 | P1 | Direct UI coverage | SCR-SEL-037 | CMP-BREAD, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-SRCH, CMP-TABLE, CMP-TIP, CMP-TOAST | — |
| FR-CUST-003 | P1 | Direct UI coverage | SCR-SEL-037 | CMP-BREAD, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-SRCH, CMP-TABLE, CMP-TIP, CMP-TOAST | — |
| FR-CUST-004 | P0 | Direct UI coverage | SCR-SEL-037 | CMP-BREAD, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-SRCH, CMP-TABLE, CMP-TIP, CMP-TOAST | — |
| FR-CUST-005 | P0 | Direct UI coverage | SCR-ADM-020 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-REASON, CMP-SIDENAV, CMP-TABLE, CMP-TIP, CMP-TOAST | — |
| FR-ADMIN-001 | P0 | Direct UI coverage | SCR-ADM-004 | CMP-BREAD, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-TABLE, CMP-TIP, CMP-TOAST | — |
| FR-ADMIN-002 | P0 | Direct UI coverage | SCR-ADM-006 | CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-CARD, CMP-DIALOG, CMP-ICONBTN, CMP-REASON, CMP-SIDENAV … | — |
| FR-ADMIN-003 | P0 | Direct UI coverage | SCR-ADM-007, SCR-ADM-008 | CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-CARD, CMP-DIALOG, CMP-FILTER, CMP-ICONBTN, CMP-PAGE … | — |
| FR-ADMIN-004 | P0 | Direct UI coverage | SCR-ADM-013 | CMP-ALERT, CMP-BREAD, CMP-CARD, CMP-ICONBTN, CMP-INPUT, CMP-SIDENAV, CMP-TIP, CMP-TOAST | — |
| FR-ADMIN-005 | P0 | Direct UI coverage | SCR-ADM-008 | CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-CARD, CMP-DIALOG, CMP-ICONBTN, CMP-REASON, CMP-SIDENAV … | — |
| FR-ADMIN-006 | P0 | Direct UI coverage | SCR-ADM-010 | CMP-BREAD, CMP-BTN, CMP-CARD, CMP-ICONBTN, CMP-REASON, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-ADMIN-007 | P0 | Direct UI coverage | SCR-ADM-011, SCR-ADM-012, SCR-SEL-046 | CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-COUNTDOWN, CMP-FILTER, CMP-ICONBTN, CMP-LISTITEM … | — |
| FR-ADMIN-008 | P0 | Direct UI coverage | SCR-ADM-016, SCR-SEL-009 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-LISTITEM, CMP-METRIC, CMP-NUM, CMP-REASON … | — |
| FR-ADMIN-009 | P0 | Direct UI coverage | SCR-ADM-016 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-NUM, CMP-REASON, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-ADMIN-010 | P0 | Direct UI coverage | SCR-ADM-015 | CMP-AUDIT, CMP-BREAD, CMP-DATE, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-TABLE … | — |
| FR-ADMIN-011 | P0 | Direct UI coverage | SCR-ADM-013 | CMP-ALERT, CMP-BREAD, CMP-CARD, CMP-ICONBTN, CMP-INPUT, CMP-SIDENAV, CMP-TIP, CMP-TOAST | — |
| FR-ADMIN-012 | P0 | Direct UI coverage | SCR-ADM-003, SCR-ADM-017 | CMP-ALERT, CMP-BREAD, CMP-CHART, CMP-ICONBTN, CMP-LISTITEM, CMP-METRIC, CMP-SIDENAV, CMP-TIP … | — |
| FR-ADMIN-013 | P0 | Direct UI coverage | SCR-ADM-001, SCR-ADM-002, SCR-ADM-019 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-OTP, CMP-PWD, CMP-QRPANEL, CMP-REASON … | — |
| FR-ADMIN-014 | P1 | Direct UI coverage | SCR-ADM-021 | CMP-BREAD, CMP-BTN, CMP-CARD, CMP-CHECKLIST, CMP-ICONBTN, CMP-REASON, CMP-SIDENAV, CMP-TIP … | — |
| FR-ADMIN-015 | P0 | Direct UI coverage | SCR-ADM-005, SCR-ADM-019 | CMP-BREAD, CMP-BTN, CMP-CARD, CMP-CHECKLIST, CMP-ICONBTN, CMP-INPUT, CMP-REASON, CMP-SIDENAV … | — |
| FR-ADMIN-016 | P0 | Direct UI coverage | SCR-ADM-012, SCR-ADM-013 | CMP-ALERT, CMP-AUDIT, CMP-BREAD, CMP-BTN, CMP-CARD, CMP-ICONBTN, CMP-INPUT, CMP-REASON … | — |
| FR-ADMIN-017 | P0 | Direct UI coverage | SCR-ADM-016 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-NUM, CMP-REASON, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-ADMIN-018 | P0 | Direct UI coverage | SCR-ADM-010 | CMP-BREAD, CMP-BTN, CMP-CARD, CMP-ICONBTN, CMP-REASON, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-ADMIN-019 | P0 | Direct UI coverage | SCR-ADM-006 | CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-CARD, CMP-DIALOG, CMP-ICONBTN, CMP-REASON, CMP-SIDENAV … | — |
| FR-GOV-001 | P0 | Direct UI coverage | SCR-ADM-015 | CMP-AUDIT, CMP-BREAD, CMP-DATE, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-TABLE … | — |
| FR-GOV-002 | P0 | Direct UI coverage | SCR-ADM-015 | CMP-AUDIT, CMP-BREAD, CMP-DATE, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-TABLE … | — |
| FR-GOV-003 | P0 | Direct UI coverage | SCR-ADM-020 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-REASON, CMP-SIDENAV, CMP-TABLE, CMP-TIP, CMP-TOAST | — |
| FR-GOV-004 | P0 | Direct UI coverage | SCR-ADM-020 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-REASON, CMP-SIDENAV, CMP-TABLE, CMP-TIP, CMP-TOAST | — |
| FR-GOV-005 | P0 | Conditional design | SCR-ADM-014, SCR-SEL-036 | CMP-BANNER, CMP-BREAD, CMP-BTN, CMP-FILTER, CMP-ICONBTN, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | Screens designed with the condition shown |
| FR-GOV-006 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-GOV-007 | P0 | Direct UI coverage | SCR-ADM-018 | CMP-BADGE, CMP-BREAD, CMP-CHECKLIST, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP, CMP-TOAST, CMP-UPLOAD | — |
| FR-GOV-008 | P0 | Direct UI coverage | SCR-ADM-012, SCR-ADM-020 | CMP-AUDIT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-REASON, CMP-SIDENAV, CMP-TABLE, CMP-TABS … | — |
| FR-GOV-009 | P0 | Direct UI coverage | SCR-ADM-018 | CMP-BADGE, CMP-BREAD, CMP-CHECKLIST, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP, CMP-TOAST, CMP-UPLOAD | — |
| FR-PLAN-001 | P1 | Direct UI coverage | SCR-ADM-016 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-NUM, CMP-REASON, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-PLAN-002 | P1 | Direct UI coverage | SCR-ADM-016 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-NUM, CMP-REASON, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-PLAN-003 | P1 | Direct UI coverage | SCR-ADM-016 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-NUM, CMP-REASON, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-PLAN-004 | P0 | Direct UI coverage | SCR-ADM-016 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-NUM, CMP-REASON, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-PLAN-005 | P0 | Direct UI coverage | SCR-ADM-016, SCR-CUS-002 | CMP-ALERT, CMP-APPBAR, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-LANG, CMP-NUM, CMP-PCARD … | — |
| FR-PLAN-006 | P0 | Direct UI coverage | SCR-ADM-016 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-NUM, CMP-REASON, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-PLAN-007 | P2 | Deferred design | — | — | P2 |
| FR-PLAN-008 | P2 | Deferred design | — | — | P2 |
| FR-LOC-001 | P0 | Direct UI coverage | SCR-CUS-019 | CMP-RADIO, CMP-SHEET, CMP-TOAST | — |
| FR-LOC-002 | P0 | Direct UI coverage | SCR-CUS-019 | CMP-RADIO, CMP-SHEET, CMP-TOAST | — |
| FR-LOC-003 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-LOC-004 | P0 | Direct UI coverage | SCR-CUS-005 | CMP-BTN, CMP-GALLERY, CMP-PRICE, CMP-QTY, CMP-STICKY, CMP-STOCK, CMP-TOAST, CMP-VARSEL | — |
| FR-LOC-005 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-LOC-006 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-LOC-007 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-LOC-008 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-LOC-009 | P0 | Indirect UI impact | — | — | System rule surfaced through states and messages on related screens |
| FR-DATA-001 | P1 | Direct UI coverage | SCR-SEL-026 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-PROGRESS, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-DATA-002 | P1 | Direct UI coverage | SCR-SEL-026 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-PROGRESS, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-DATA-003 | P1 | Direct UI coverage | SCR-SEL-026 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-PROGRESS, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-DATA-004 | P1 | Direct UI coverage | SCR-SEL-026 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-PROGRESS, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-DATA-005 | P1 | Direct UI coverage | SCR-SEL-026 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-PROGRESS, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-DATA-006 | P1 | Direct UI coverage | SCR-SEL-026 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-PROGRESS, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-DATA-007 | P1 | Direct UI coverage | SCR-SEL-039 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-DATE, CMP-ICONBTN, CMP-SELECT, CMP-SIDENAV, CMP-TIP … | — |
| FR-DATA-008 | P1 | Direct UI coverage | SCR-SEL-039 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-DATE, CMP-ICONBTN, CMP-SELECT, CMP-SIDENAV, CMP-TIP … | — |
| FR-DATA-009 | P1 | Direct UI coverage | SCR-SEL-039 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-DATE, CMP-ICONBTN, CMP-SELECT, CMP-SIDENAV, CMP-TIP … | — |
| FR-DATA-010 | P1 | Conditional design | SCR-SEL-039 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-DATE, CMP-ICONBTN, CMP-SELECT, CMP-SIDENAV, CMP-TIP … | Screens designed with the condition shown |
| FR-DATA-011 | P1 | Direct UI coverage | SCR-SEL-039 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-DATE, CMP-ICONBTN, CMP-SELECT, CMP-SIDENAV, CMP-TIP … | — |
| FR-DATA-012 | P1 | Direct UI coverage | SCR-SEL-039 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-DATE, CMP-ICONBTN, CMP-SELECT, CMP-SIDENAV, CMP-TIP … | — |
| FR-DATA-013 | P1 | Direct UI coverage | SCR-SEL-039 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-DATE, CMP-ICONBTN, CMP-SELECT, CMP-SIDENAV, CMP-TIP … | — |
| FR-DATA-014 | P1 | Direct UI coverage | SCR-SEL-018 | CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-TABLE … | — |
| FR-DATA-015 | P1 | Direct UI coverage | SCR-SEL-026 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-PROGRESS, CMP-SIDENAV, CMP-TABLE, CMP-TIP … | — |
| FR-DATA-016 | P1 | Direct UI coverage | SCR-SEL-039 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-DATE, CMP-ICONBTN, CMP-SELECT, CMP-SIDENAV, CMP-TIP … | — |
| FR-DATA-017 | P1 | Direct UI coverage | SCR-SEL-039 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-DATE, CMP-ICONBTN, CMP-SELECT, CMP-SIDENAV, CMP-TIP … | — |
| NFR-SEC-001 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-SEC-002 | P0 | Direct UI coverage | SCR-SHR-003 | CMP-ERR | — |
| NFR-SEC-003 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-SEC-004 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-SEC-005 | P0 | Direct UI coverage | SCR-SHR-001 | CMP-BTN, CMP-ERR | — |
| NFR-SEC-006 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-SEC-007 | P0 | Direct UI coverage | SCR-CUS-012 | CMP-ALERT, CMP-BTN, CMP-INPUT, CMP-TOAST, CMP-UPLOAD | — |
| NFR-SEC-008 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-SEC-009 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-SEC-010 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-SEC-011 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-SEC-012 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-SEC-013 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-SEC-014 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-SEC-015 | P0 | Direct UI coverage | SCR-ADM-001 | CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-OTP, CMP-PWD, CMP-SIDENAV, CMP-TIP … | — |
| NFR-PERF-001 | P0 | Indirect UI impact | — | — | Quality target shaping all screens |
| NFR-PERF-002 | P0 | Indirect UI impact | — | — | Quality target shaping all screens |
| NFR-PERF-003 | P0 | Indirect UI impact | — | — | Quality target shaping all screens |
| NFR-PERF-004 | P0 | Indirect UI impact | — | — | Quality target shaping all screens |
| NFR-PERF-005 | P0 | Indirect UI impact | — | — | Quality target shaping all screens |
| NFR-PERF-006 | P0 | Indirect UI impact | — | — | Quality target shaping all screens |
| NFR-PERF-007 | P0 | Indirect UI impact | — | — | Quality target shaping all screens |
| NFR-PERF-008 | P0 | Indirect UI impact | — | — | Quality target shaping all screens |
| NFR-PERF-009 | P1 | Indirect UI impact | — | — | Quality target shaping all screens |
| NFR-REL-001 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-REL-002 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-REL-003 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-REL-004 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-REL-005 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-REL-006 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-REL-007 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-AVAIL-001 | P0 | Indirect UI impact | — | — | Quality target shaping all screens |
| NFR-AVAIL-002 | P0 | Direct UI coverage | SCR-SHR-005 | CMP-BANNER, CMP-ERR | — |
| NFR-AVAIL-003 | P0 | Indirect UI impact | — | — | Quality target shaping all screens |
| NFR-AVAIL-004 | P0 | Direct UI coverage | SCR-SHR-004 | CMP-BTN, CMP-ERR | — |
| NFR-AVAIL-005 | P0 | Indirect UI impact | — | — | Quality target shaping all screens |
| NFR-SCAL-001 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-SCAL-002 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-SCAL-003 | P1 | Conditional design | — | — | No dedicated screen until the condition is met |
| NFR-SCAL-004 | P1 | Conditional design | — | — | No dedicated screen until the condition is met |
| NFR-SCAL-005 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-PRIV-001 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-PRIV-002 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-PRIV-003 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-PRIV-004 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-PRIV-005 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-PRIV-006 | P1 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-PRIV-007 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-PRIV-008 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-MAINT-001 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-MAINT-002 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-MAINT-003 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-MAINT-004 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-MAINT-005 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-MAINT-006 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-MAINT-007 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-USE-001 | P0 | Indirect UI impact | — | — | Quality target shaping all screens |
| NFR-USE-002 | P0 | Indirect UI impact | — | — | Quality target shaping all screens |
| NFR-USE-003 | P0 | Indirect UI impact | — | — | Quality target shaping all screens |
| NFR-USE-004 | P0 | Indirect UI impact | — | — | Quality target shaping all screens |
| NFR-USE-005 | P0 | Indirect UI impact | — | — | Quality target shaping all screens |
| NFR-USE-006 | P0 | Indirect UI impact | — | — | Quality target shaping all screens |
| NFR-BDR-001 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-BDR-002 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-BDR-003 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-BDR-004 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-BDR-005 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-OBS-001 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-OBS-002 | P0 | Direct UI coverage | SCR-ADM-017 | CMP-ALERT, CMP-BREAD, CMP-CHART, CMP-ICONBTN, CMP-METRIC, CMP-SIDENAV, CMP-TIP, CMP-TOAST | — |
| NFR-OBS-003 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-OBS-004 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-OBS-005 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-OBS-006 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-OBS-007 | P0 | Direct UI coverage | SCR-ADM-017 | CMP-ALERT, CMP-BREAD, CMP-CHART, CMP-ICONBTN, CMP-METRIC, CMP-SIDENAV, CMP-TIP, CMP-TOAST | — |
| NFR-SEC-016 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-SEC-017 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-SEC-018 | P0 | Direct UI coverage | SCR-SEL-004 | CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-PWD, CMP-SIDENAV, CMP-TIP, CMP-TOAST | — |
| NFR-BDR-006 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-OBS-008 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| NFR-MAINT-008 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-001 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-002 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-003 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-004 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-005 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-006 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-007 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-008 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-009 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-010 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-011 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-012 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-013 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-014 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-015 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-016 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-017 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-018 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-019 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-020 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-021 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-022 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-023 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-024 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-025 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-026 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-027 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-028 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-029 | P1 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-030 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-034 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-035 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-036 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-031 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-032 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| DR-033 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| IR-TG-001 | P0 | Indirect UI impact | — | — | Telegram behavior shaping Mini App and bot |
| IR-TG-002 | P0 | Indirect UI impact | — | — | Telegram behavior shaping Mini App and bot |
| IR-TG-003 | P0 | Indirect UI impact | — | — | Telegram behavior shaping Mini App and bot |
| IR-TG-004 | P0 | Indirect UI impact | — | — | Telegram behavior shaping Mini App and bot |
| IR-TG-005 | — | Not applicable (superseded) | — | — | Retired requirement |
| IR-TG-006 | P0 | Indirect UI impact | — | — | Telegram behavior shaping Mini App and bot |
| IR-TG-007 | P0 | Indirect UI impact | — | — | Telegram behavior shaping Mini App and bot |
| IR-PAY-001 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| IR-PAY-002 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| IR-PAY-003 | P2 | Deferred design | — | — | P2 |
| IR-PAY-004 | P2 | Deferred design | — | — | P2 |
| IR-VER-001 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| IR-VER-002 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| IR-FILE-001 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| IR-FILE-002 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| IR-MAP-001 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| IR-OPS-001 | P1 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| IR-OPS-002 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| IR-OPS-003 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| IR-OPS-004 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| IR-OPS-005 | P1 (proposed) | Conditional design | — | — | No dedicated screen until the condition is met |
| IR-PAY-005 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| IR-OPS-006 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| IR-OPS-007 | P0 | Non-UI requirement | — | — | Data, integration, security or operational requirement without a user interface |
| BREQ-001 | P0 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-002 | P0 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-003 | P0 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-004 | P0 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-005 | P0 (transfer P1) | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-006 | P0 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-007 | P0 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-008 | P0 (alerts P1) | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-009 | P0 (external sales P1) | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-010 | P1 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-011 | P0 (discounts, cost prices P1) | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-012 | P0 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-013 | P0 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-014 | P0 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-015 | P0 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-016 | P0 (reorder P1) | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-017 | P0 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-018 | P0 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-019 | P0 / P1 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-020 | P0 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-021 | P0 (safety gate) | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-022 | P0 (safety gate; interfaces P1) | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-023 | P0 (interface P1) | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-024 | P0 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-025 | P1 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-026 | P1 (isolation P0) | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-027 | P0 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-028 | P0 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-029 | P0 (entitlements P1) | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-030 | P0 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-031 | P0 | Indirect UI impact | — | — | Realized through functional requirements |
| BREQ-032 | P0 | Indirect UI impact | — | — | Realized through functional requirements |

## 3. Decisions, workflows and state machines to screens

| Workflow | Screens |
|---|---|
| WF-01 | SCR-ADM-004, SCR-ADM-005, SCR-SEL-002, SCR-SEL-005, SCR-SEL-006, SCR-SEL-007, SCR-SEL-008, SCR-SEL-013 |
| WF-02 | SCR-ADM-008, SCR-ADM-021, SCR-SEL-010, SCR-SEL-011, SCR-SEL-012, SCR-SEL-013, SCR-SEL-014, SCR-SEL-016, SCR-SEL-017, SCR-SEL-045 |
| WF-03 | SCR-SEL-018, SCR-SEL-019, SCR-SEL-020, SCR-SEL-021, SCR-SEL-026 |
| WF-04 | SCR-SEL-022, SCR-SEL-023, SCR-SEL-024, SCR-SEL-025, SCR-SEL-034 |
| WF-05 | SCR-CUS-001, SCR-CUS-002, SCR-CUS-003, SCR-CUS-004, SCR-CUS-005, SCR-CUS-006, SCR-CUS-007, SCR-CUS-008, SCR-CUS-009, SCR-CUS-010, SCR-CUS-013, SCR-CUS-018, SCR-CUS-020, SCR-CUS-022 |
| WF-06 | SCR-CUS-010, SCR-CUS-013, SCR-CUS-014, SCR-SEL-009, SCR-SEL-027, SCR-SEL-028, SCR-SEL-036 |
| WF-07 | SCR-ADM-009, SCR-CUS-009, SCR-CUS-011, SCR-CUS-012, SCR-CUS-014, SCR-CUS-021, SCR-SEL-009, SCR-SEL-015, SCR-SEL-028, SCR-SEL-029, SCR-SEL-030 |
| WF-08 | SCR-CUS-014, SCR-SEL-016, SCR-SEL-028, SCR-SEL-031, SCR-SEL-032 |
| WF-09 | SCR-ADM-011, SCR-ADM-012, SCR-CUS-014, SCR-CUS-015, SCR-CUS-016, SCR-CUS-017, SCR-CUS-018, SCR-SEL-017, SCR-SEL-033, SCR-SEL-034, SCR-SEL-035, SCR-SEL-046 |
| WF-10 | SCR-SEL-040, SCR-SEL-043 |
| WF-11 | SCR-ADM-002, SCR-ADM-003, SCR-ADM-004, SCR-ADM-005, SCR-ADM-006, SCR-ADM-007, SCR-ADM-008, SCR-ADM-009, SCR-ADM-010, SCR-ADM-011, SCR-ADM-012, SCR-ADM-013, SCR-ADM-014, SCR-ADM-015, SCR-ADM-016, SCR-ADM-018, SCR-ADM-019, SCR-ADM-020, SCR-ADM-021, SCR-SEL-046, SCR-SEL-047 |
| WF-12 | SCR-ADM-017, SCR-SHR-004, SCR-SHR-005 |
| WF-13 | SCR-ADM-001, SCR-ADM-002, SCR-CUS-007, SCR-CUS-019, SCR-SEL-001, SCR-SEL-002, SCR-SEL-003, SCR-SEL-004, SCR-SEL-005, SCR-SEL-041, SCR-SEL-042, SCR-SEL-043, SCR-SEL-044, SCR-SEL-047, SCR-SHR-001, SCR-SHR-003 |
| WF-14 | SCR-SEL-037, SCR-SEL-038 |
| WF-15 | SCR-SEL-039 |

State machines are presented through the state presentation map; every canonical order, payment, fulfillment, store, product and refund state has a display label and treatment ([Interaction and State Patterns](INTERACTION_AND_STATE_PATTERNS.md#2-state-presentation-map)).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial draft. |
