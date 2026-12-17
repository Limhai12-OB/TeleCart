# TeleCart — Order management workflow

| Attribute | Value |
|---|---|
| Document ID | WF-06 |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Take a submitted order to completion or a recorded end state. |
| Scope | Release applicability: P0 |
| Related documents | [Workflow Index](WORKFLOW_INDEX.md), [State Machines](STATE_MACHINES.md), [Functional Requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md) |
| Source references | Requirement references below; RD decisions via the [Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) |

---

## 1. Definition

| Field | Value |
|---|---|
| Workflow ID | WF-06 |
| Name | Order management |
| Actors | Store owner; customer; system |
| Trigger | An order is submitted. |
| Preconditions | Order Pending confirmation with Active reservations. |
| Decision points | Accept or reject; payment method type; completion conditions met. |
| Business rules | BR-D001, BR-D005, BR-D015, BR-D023, BR-D025 |
| Required data | DR-016, DR-017 |
| State transitions | SM-04 (all transitions) |
| Authorization boundaries | Owner of the store; customer for own order. |
| Tenant boundaries | Orders are store-scoped. |
| Notifications | Order received, accepted, rejected, expired, completed. |
| Audit events | Every order state transition with actor. |
| Postconditions | Order in a terminal state with consistent payment, fulfillment and reservation states (see compatibility matrix). |
| Release applicability | P0 |
| Requirement references | FR-ORDER-001 to FR-ORDER-018, FR-PAY-006, FR-PAY-007 |

## 2. Diagram

```mermaid
flowchart TD
    A[Pending confirmation] -->|accept| B[Confirmed]
    A -->|reject| R[Rejected]
    A -->|deadline passed| E[Expired]
    A -->|customer cancels| C[Cancelled]
    B --> P{Payment method}
    P -- Online --> Q[Awaiting payment - WF-07]
    P -- Cash --> Z[Cash due]
    Q --> F[Fulfillment - WF-08]
    Z --> F
    F -->|delivered or collected and paid| D[Completed]
    B -->|approved cancellation / missing stock| C
    Q -->|reconciliation ends unpaid| E
```

## 3. Main flow

1. Seller is notified by bot and dashboard (FR-ORDER-004, FR-NOTIF-005).
2. Seller accepts within the deadline (default 24 h) (FR-ORDER-005, FR-ORDER-007).
3. System determines the payment requirement: online methods → Awaiting payment with deadline; cash → Cash due (FR-PAY-006, FR-PAY-007).
4. Payment is settled per WF-07.
5. Seller prepares and fulfills per WF-08.
6. System completes the order when fulfillment is Delivered or Collected and payment Verified or Cash collected (FR-ORDER-015).

## 4. Alternative flows

- A1 — Seller rejects with a reason: reservations released (FR-ORDER-006).
- A2 — Customer cancels before confirmation (FR-RET-001).
- A3 — Cancellation after confirmation through a request (WF-09).
- A4 — Missing stock after acceptance: cancel with reason, release, correction, refund obligation if paid (FR-ORDER-017).
- A6 — Seller test order: created only in the seller's own store, labelled Test, excluded from sales and KPIs, no real payment collection, fulfillment or customer notification; isolation mechanism pending PROMPT-005 (FR-GOV-005, FR-ORDER-019, RD-F04).
- A5 — Returns and refunds after completion (WF-09).

## 5. Exception flows

- E1 — Confirmation deadline passes: order Expired; reservations released; both notified (FR-ORDER-008).
- E2 — Late actions on ended orders are refused; no reactivation (FR-ORDER-018).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial workflow. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
