# TeleCart — Information Architecture

| Attribute | Value |
|---|---|
| Document ID | PDS-005 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Define the information architecture of the customer, seller and administrator interfaces. |
| Related documents | [Product Design Index](PRODUCT_DESIGN_INDEX.md), [SRS](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Workflow Index](../02-workflows/WORKFLOW_INDEX.md), [State Machines](../02-workflows/STATE_MACHINES.md) |
| Source references | Screen Inventory; Workflows |

---

> **Design status.** Everything in this document is a proposal pending product owner design review. Visual values, Khmer text and layouts are not approved and have not been usability-tested.

## 1. Customer Mini App

| Navigation group | Screens |
|---|---|
| Store | SCR-CUS-001, SCR-CUS-002, SCR-CUS-018, SCR-CUS-020 |
| Browse | SCR-CUS-003, SCR-CUS-004, SCR-CUS-005, SCR-CUS-022 |
| Buy | SCR-CUS-006, SCR-CUS-007, SCR-CUS-008, SCR-CUS-009, SCR-CUS-010 |
| Pay | SCR-CUS-011, SCR-CUS-012, SCR-CUS-021 |
| My orders | SCR-CUS-013, SCR-CUS-014, SCR-CUS-015, SCR-CUS-016, SCR-CUS-017 |
| Utility | SCR-CUS-019 |

```mermaid
flowchart LR
    ROOT[Customer Mini App]
    ROOT --> G0["Store"]
    ROOT --> G1["Browse"]
    ROOT --> G2["Buy"]
    ROOT --> G3["Pay"]
    ROOT --> G4["My orders"]
    ROOT --> G5["Utility"]
```

## 2. Seller dashboard

| Navigation group | Screens |
|---|---|
| Access | SCR-SEL-001 to SCR-SEL-005 |
| Onboarding | SCR-SEL-006 to SCR-SEL-008 |
| Overview | SCR-SEL-009, SCR-SEL-010, SCR-SEL-040 |
| Orders | SCR-SEL-027 to SCR-SEL-036 |
| Catalog | SCR-SEL-018 to SCR-SEL-021, SCR-SEL-026 |
| Inventory | SCR-SEL-022 to SCR-SEL-025 |
| Insights (P1) | SCR-SEL-037 to SCR-SEL-039 |
| Store settings | SCR-SEL-011 to SCR-SEL-017, SCR-SEL-045 |
| Account | SCR-SEL-041 to SCR-SEL-044, SCR-SEL-047 |
| Help | SCR-SEL-046 |

```mermaid
flowchart LR
    ROOT[Seller dashboard]
    ROOT --> G0["Access"]
    ROOT --> G1["Onboarding"]
    ROOT --> G2["Overview"]
    ROOT --> G3["Orders"]
    ROOT --> G4["Catalog"]
    ROOT --> G5["Inventory"]
    ROOT --> G6["Insights (P1)"]
    ROOT --> G7["Store settings"]
    ROOT --> G8["Account"]
    ROOT --> G9["Help"]
```

## 3. Administration dashboard

| Navigation group | Screens |
|---|---|
| Access | SCR-ADM-001, SCR-ADM-002 |
| Overview | SCR-ADM-003, SCR-ADM-017 |
| Sellers | SCR-ADM-004 to SCR-ADM-006 |
| Stores | SCR-ADM-007, SCR-ADM-008, SCR-ADM-021 |
| Trust and safety | SCR-ADM-009, SCR-ADM-010, SCR-ADM-014 |
| Cases | SCR-ADM-011 to SCR-ADM-013 |
| Governance | SCR-ADM-015, SCR-ADM-016, SCR-ADM-018 to SCR-ADM-020 |

```mermaid
flowchart LR
    ROOT[Administration dashboard]
    ROOT --> G0["Access"]
    ROOT --> G1["Overview"]
    ROOT --> G2["Sellers"]
    ROOT --> G3["Stores"]
    ROOT --> G4["Trust and safety"]
    ROOT --> G5["Cases"]
    ROOT --> G6["Governance"]
```

## 4. Shared surfaces

SCR-SHR-001 to SCR-SHR-005 (session expired, not found, access denied, connection problem, maintenance) are reachable from every interface.

## 5. Role-based visibility

| Content | Customer | Store owner | Administrator |
|---|---|---|---|
| Storefront | Published and Paused stores | Own stores (preview) | Read for investigation |
| Orders | Own orders | Own stores' orders | Case-based access, audited |
| Payment evidence | Own submissions | Own stores | Complaint handling, audited |
| Customer records | Own data | Own stores, minimized (P1 directory) | Case-based, audited |
| Test orders | Never | Own stores | Audit (read-only) |
| Employee or staff areas | — | Not in MVP | — |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial draft. |
