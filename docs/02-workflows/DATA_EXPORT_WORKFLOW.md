# TeleCart — Data export workflow

| Attribute | Value |
|---|---|
| Document ID | WF-15 |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Let owners export their own store's business data safely. |
| Scope | Release applicability: P1 (customer export conditional) |
| Related documents | [Workflow Index](WORKFLOW_INDEX.md), [State Machines](STATE_MACHINES.md), [Functional Requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md) |
| Source references | Requirement references below; RD decisions via the [Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) |

---

## 1. Definition

| Field | Value |
|---|---|
| Workflow ID | WF-15 |
| Name | Data export |
| Actors | Store owner; system |
| Trigger | Owner requests an export. |
| Preconditions | Owner signed in; owns the store. |
| Decision points | Data set allowed? Customer export enabled? |
| Business rules | BR-E008 |
| Required data | All store-scoped data domains |
| State transitions | — |
| Authorization boundaries | Owner for own stores; audited. |
| Tenant boundaries | Exports contain only the requesting store's data. |
| Notifications | — |
| Audit events | Every export with actor, store, data set and time. |
| Postconditions | Owner holds a file with only their store's data; audit event exists. |
| Release applicability | P1 (customer export conditional) |
| Requirement references | FR-DATA-007 to FR-DATA-013, FR-DATA-016, FR-DATA-017, FR-ANLY-008, NFR-PRIV-006 |

## 2. Diagram

```mermaid
flowchart TD
    A[Choose data set] --> B{Authorized for this store?}
    B -- No --> C[Refuse and log]
    B -- Yes --> D{Customer directory?}
    D -- Yes --> E{Privacy review done?}
    E -- No --> F[Not available]
    E -- Yes --> G[Generate]
    D -- No --> G
    G --> H[Neutralize formulas]
    H --> I[Audit event and download]
```

## 3. Main flow

1. Owner chooses product catalog, inventory balances, inventory movements, order history, sales report, or payment and refund records (FR-DATA-007 to FR-DATA-009, FR-DATA-016, FR-DATA-017).
2. System authorizes the request for the store (FR-DATA-011, FR-DATA-013).
3. System generates CSV or Excel with spreadsheet formula injection protection (FR-DATA-012).
4. System records an audit event and provides the file to the owner only.

## 4. Alternative flows

- A1 — Customer directory export only after the privacy and legal review (FR-DATA-010, OI-042).
- A2 — Test orders are excluded from commercial exports or clearly labelled (RD-F04; mechanism proposed in TEST_ORDER_ARCHITECTURE, OI-048).

## 5. Exception flows

- E1 — Request for another store: refused and logged.
- E2 — Generation failure: no partial file is offered.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial workflow. |
| 1.1.0 | 2026-12-17 | TASK-005 | OI-048 reference updated. |
