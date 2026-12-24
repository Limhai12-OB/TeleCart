# TeleCart — Fulfillment workflow

| Attribute | Value |
|---|---|
| Document ID | WF-08 |
| Version | 1.5.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-25 |
| Purpose | Deliver or hand over goods with the payment gate, stock deduction and failed-delivery handling. |
| Scope | Release applicability: P0 |
| Related documents | [Workflow Index](WORKFLOW_INDEX.md), [State Machines](STATE_MACHINES.md), [Functional Requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md) |
| Source references | Requirement references below; RD decisions via the [Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) |

---

## 1. Definition

| Field | Value |
|---|---|
| Workflow ID | WF-08 |
| Name | Fulfillment |
| Actors | Store owner; customer; system |
| Trigger | Order Confirmed. |
| Preconditions | Order Confirmed; payment not in reconciliation. |
| Decision points | Payment gate satisfied? Delivery succeeded? Goods sellable after return? |
| Business rules | BR-C016, BR-D007, BR-D024 |
| Required data | DR-021, DR-022 |
| State transitions | SM-06, SM-07 (Consumed) |
| Authorization boundaries | Owner of the store. |
| Tenant boundaries | Store-scoped. |
| Notifications | Customer notified of each fulfillment status. |
| Audit events | Dispatch, collection, failure, return to seller. |
| Postconditions | Fulfillment terminal state consistent with order and payment. |
| Release applicability | P0 |
| Requirement references | FR-FUL-001 to FR-FUL-018, FR-INV-008, FR-INV-021, FR-INV-024, FR-PAY-018 |

## 2. Diagram

```mermaid
flowchart TD
    A[Preparing] --> B{Method}
    B -- Delivery --> C{Online paid or cash on delivery?}
    C -- No --> X[Dispatch refused]
    C -- Yes --> D[Dispatched - stock deducted]
    D --> E[Out for delivery]
    E --> F[Delivered]
    E --> G[Delivery failed]
    G -->|retry| E
    G --> H[Returned to seller - inspect]
    B -- Pickup --> I[Ready for pickup]
    I -->|paid or cash collected| J[Collected - stock deducted]
```

## 3. Main flow

1. Seller marks Preparing (FR-FUL-006).
2. Delivery: seller dispatches when payment Verified or method is cash on delivery; reservations consumed and on-hand deducted once (FR-FUL-007, FR-INV-008).
3. Optional Out for delivery, then Delivered (FR-FUL-016, FR-FUL-010).
4. Pickup: Ready for pickup, then Collected when payment Verified or cash collected at handover (FR-FUL-008, FR-FUL-009).
5. Completion check (FR-ORDER-015).

## 4. Alternative flows

- A1 — Failed delivery or customer refusal: Delivery failed with reason; redelivery only with recorded customer agreement and recorded attempts; no second stock deduction or cash collection (FR-FUL-012, FR-FUL-017, RD-F03).
- A2 — Undelivered goods returned to seller: order Cancelled; refund obligation if paid; goods inspected before restock (FR-FUL-018, FR-INV-021, FR-INV-024).

## 5. Exception flows

- E1 — Dispatch or collection attempted without verified online payment: refused (FR-FUL-007, FR-FUL-009).
- E2 — Repeated dispatch: no further stock effect.
- E3 — Pickup not collected: the collection deadline recorded at Ready for pickup passes; no automatic action; the seller may cancel with customer notification, reservation release and a refund obligation if paid (FR-FUL-019, RD-G01).
- E4 — Dispatch while a cancellation request is pending: refused with a business conflict; the seller decides the request first (FR-FUL-007, RD-G02).

## PROMPT-014B.1 revision: three fulfillment methods

Approved by Checkpoint O (RD-O02, RD-O04, RD-O10). **Store settings are implemented** (PROMPT-014B.1 batch A); order handling is design for the ordering milestone.

| Method | Store setting | Customer gives | Seller does per order |
|---|---|---|---|
| Store pickup | Pickup location (required), collection instructions (optional), collection period (existing) | Contact; optional note | Confirms; marks Ready for pickup and Collected (SM-06 as before) |
| Delivery by app | On or off only | Contact, address, optional preferred service and instructions | Quotes the fee; books the outside service manually (no TeleCart booking, tracking or payment); marks Dispatched and Delivered |
| Delivery by store | On or off only | Contact, address, optional instructions | Quotes the fee; delivers; marks Dispatched and Delivered |

- At least one usable method is needed to publish; drafts may have none.
- Delivery zones, fees and bilingual delivery times are no longer configured; existing zone rows are kept, unused (FR-FUL-002 superseded).
- Earlier delivery settings were mapped to delivery by store; no store was switched to delivery by app.
- Each order keeps a snapshot of its method and quote, so later setting changes never alter existing obligations.

## PROMPT-014B.3 revision (Checkpoint P)

Fulfillment status updates (preparing, dispatched, ready, collected) are made in the Seller Mini App only; the bot no longer offers them as buttons for the MVP (RD-P03, D5.3-A1). The completion time recorded by the server starts the 7-day return window (RD-P04). Approved, not implemented.

## PROMPT-016C note (implemented)

Built ([IMP-027](../05-implementation-planning/PROMPT_016C_IMPLEMENTATION_RECORD.md)): preparation, ready for pickup with the customer's single-use code (RD-T03), collection with stock settlement, dispatch with stock settlement, out for delivery, delivered, delivery failure, redelivery, return to seller without restock, uncollected cancellation, and completion when payment and fulfillment conditions both hold. Ready before payment verification follows FR-FUL-008 (OI-094). No delivery-provider integration.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial workflow. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
| 1.2.0 | 2026-12-17 | TASK-005 | E3 resolved by RD-G01; E4 added for RD-G02. |
| 1.3.0 | 2026-12-22 | TASK-014B.1 | Three fulfillment methods (Checkpoint O); zones no longer configured; per-order quote design. |
| 1.4.0 | 2026-12-23 | TASK-014B.3 | Checkpoint P: fulfillment updates in the Seller Mini App only; completion time starts the return window. |
| 1.5.0 | 2026-12-25 | PROMPT-016C | PROMPT-016C implementation note. |
