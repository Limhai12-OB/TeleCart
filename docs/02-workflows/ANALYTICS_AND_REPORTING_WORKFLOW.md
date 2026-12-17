# TeleCart — Analytics and reporting workflow

| Attribute | Value |
|---|---|
| Document ID | WF-14 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Give owners per-store sales, order, product, inventory and estimated profit reports using the approved definitions. |
| Scope | Release applicability: P1 |
| Related documents | [Workflow Index](WORKFLOW_INDEX.md), [State Machines](STATE_MACHINES.md), [Functional Requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md) |
| Source references | Requirement references below; RD decisions via the [Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) |

---

## 1. Definition

| Field | Value |
|---|---|
| Workflow ID | WF-14 |
| Name | Analytics and reporting |
| Actors | Store owner; system |
| Trigger | Owner opens analytics or a report. |
| Preconditions | Owner signed in; owns the selected store. |
| Decision points | Which store and period? Are cost prices available? |
| Business rules | BR-E010 |
| Required data | DR-016, DR-017, DR-025, DR-010 |
| State transitions | Uses SM-04 Completed and SM-10 refunds |
| Authorization boundaries | Owner for own stores only. |
| Tenant boundaries | Per-store computation; no cross-store or cross-currency aggregation. |
| Notifications | — |
| Audit events | Report exports (WF-15). |
| Postconditions | Report reflects only real Completed orders; test orders excluded (FR-GOV-005, RD-F04). |
| Release applicability | P1 |
| Requirement references | FR-ANLY-001 to FR-ANLY-008, FR-GOV-005, FR-GOV-006, FR-CUST-001 to FR-CUST-003 |

## 2. Diagram

```mermaid
flowchart LR
    A[Select owned store and period] --> B[Real Completed orders only]
    B --> C[Gross sales]
    C --> D[Minus refunds recorded in period = Net sales]
    D --> E{Cost data complete?}
    E -- Yes --> F[Estimated gross profit]
    E -- Partly --> G[Profit on costed sales + uncosted share shown]
```

## 3. Main flow

1. Owner selects one owned store and a period (FR-ANLY-006, FR-ANLY-007).
2. System computes gross sales (completed merchandise after discounts, before refunds), net sales (minus merchandise refunds recorded in the period), completed orders and average order value; delivery fees shown separately (FR-ANLY-001, RD-E04).
3. System shows order, product and inventory summaries (FR-ANLY-002 to FR-ANLY-004).
4. System shows estimated gross profit (net sales minus adjusted cost of goods sold), labelled an estimate, with uncosted sales shown separately (FR-ANLY-005).

## 4. Alternative flows

- A1 — Switch to another owned store; figures never combine stores or currencies (RD-E05).
- A2 — Export the report (WF-15).

## 5. Exception flows

- E1 — No completed orders in the period: empty state.
- E2 — Missing cost prices: uncosted share shown; never treated as zero.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial workflow. |
