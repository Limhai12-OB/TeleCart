# TeleCart — Cancellation, returns and refunds workflow

| Attribute | Value |
|---|---|
| Document ID | WF-09 |
| Version | 1.6.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-23 |
| Purpose | Handle cancellations, returns, refund obligations and complaint escalation safely. |
| Scope | Release applicability: P0 (dedicated interfaces P1) |
| Related documents | [Workflow Index](WORKFLOW_INDEX.md), [State Machines](STATE_MACHINES.md), [Functional Requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md) |
| Source references | Requirement references below; RD decisions via the [Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) |

---

## 1. Definition

| Field | Value |
|---|---|
| Workflow ID | WF-09 |
| Name | Cancellation, returns and refunds |
| Actors | Customer; store owner; administrator; system |
| Trigger | Customer cancels or requests cancellation or return, or an order ends with a received payment. |
| Preconditions | Order exists. |
| Decision points | Before or after confirmation? Before or after handover? Item sellable? Refund within limit? |
| Business rules | BR-C006, BR-C012, BR-D013, BR-D014, BR-D021, BR-D022 |
| Required data | DR-023, DR-024, DR-025, DR-030 |
| State transitions | SM-08, SM-09, SM-10 |
| Authorization boundaries | Customer for own orders; owner for own store; administrators for complaints. |
| Tenant boundaries | Store-scoped. |
| Notifications | Request submitted, decided, refund status changes. |
| Audit events | Decisions, inspections, refunds. |
| Postconditions | Requests resolved; refund obligations tracked to Closed. |
| Release applicability | P0 (dedicated interfaces P1) |
| Requirement references | FR-RET-001 to FR-RET-020, FR-INV-021, FR-INV-024, FR-ADMIN-007 |

## 2. Diagram

```mermaid
flowchart TD
    A{Order stage} -- Pending confirmation --> B[Customer cancels: release]
    A -- Confirmed, before handover --> C[Cancellation request]
    C --> D{Seller decision}
    D -- Approve --> E[Cancel, release, refund if paid]
    D -- Decline --> F[Order continues]
    A -- After handover --> G[Return request]
    G --> H{Seller decision}
    H -- Approve --> I[Receive and inspect]
    I --> J[Restock sellable / record non-sellable]
    J --> K[Refund obligation]
    H -- Decline --> L[Complaint escalation possible]
```

## 3. Main flow

1. Before confirmation: customer cancels directly; reservations released (FR-RET-001).
2. After confirmation and before handover: customer submits a cancellation request; seller approves or declines with reason (FR-RET-002, FR-RET-003).
3. Approval cancels the order, releases reservations and creates a refund obligation if paid (FR-RET-004, FR-RET-005).
4. After delivery or collection: customer requests a return under the store policy (FR-RET-007 to FR-RET-009).
5. Seller reviews, receives goods, inspects each item, restocks sellable items (FR-RET-010, FR-RET-011, FR-INV-021).
6. Refund obligation tracked until Closed (WF-07.14, WF-07.15).

## 4. Alternative flows

- A1 — Automatic cancellation by expiry before confirmation (FR-ORDER-008).
- A2 — Non-sellable returned items recorded without restock (FR-INV-024).
- A3 — Complaint escalation by customer or seller (FR-RET-017, FR-ADMIN-007).
- A4 — System withdrawal of a pending cancellation request only under an approved invalidation condition, with reason, audit, notification and preserved history (FR-RET-021, RD-F07; conditions pending OD-025). The mechanism stays disabled until approval (RD-G04); meanwhile the seller declines such a request with a reason.
- A5 — Delivery fee refunds follow the refund policy snapshot taken when the order was placed; refunds may be split into merchandise and delivery fee within the received amount (FR-RET-009, FR-RET-013, RD-G03; legal minimums OI-021).
- A6 — While a cancellation request is Submitted, dispatch is refused (RD-G02).
- A5 — Refund completed but disputed: dispute handled and closed separately; dispute window is a policy dependency (FR-RET-022, RD-F08, OI-046).

## 5. Exception flows

- E1 — Cancellation after dispatch or collection: refused; customer directed to failed-delivery, return or complaint process (FR-RET-006).
- E2 — Refund larger than received amount: refused (FR-RET-013).
- E3 — Duplicate refund recording: refused (FR-RET-014).

## PROMPT-014B.1 revision: return preferences and the delivery fee rule

Approved by Checkpoint O (RD-O07, RD-O08). Store settings implemented in PROMPT-014B.1; refunds are processed in the ordering milestone.

- New return policy versions are one of: Returns within 7 days, Exchanges within 7 days, Standard platform rules only. Faulty, wrong or not-as-described items always follow the platform standard rules; there is no "no returns" option.
- Delivery fee refunds: refunded when the seller is at fault (faulty, wrong or missing item, or seller cancellation); otherwise not refunded (modifies A5/RD-G03).
- Orders keep the policy version in force when placed; earlier written versions remain valid for their orders and until replaced.
- Wording is test-only until legal review (OI-021, OI-019).

## PROMPT-014B.3 revision (Checkpoint P)

The 7-day return or exchange window starts at the server-recorded completion time (RD-P04, FR-RET-020), uses the policy version stored with the order, is never shortened by a later policy change, and never limits mandatory consumer rights or the standard rules for faulty, wrong or not-as-described items. Open interpretation (calendar days, Cambodia time, exceptions): OI-089. Subject to legal review (OI-021, OI-019). Refund, complaint and delivery fee rules (RD-O08) are unchanged. Approved, not implemented.

## PROMPT-017 note (implemented)

Built ([IMP-028](../05-implementation-planning/PROMPT_017_IMPLEMENTATION_RECORD.md)). Cancellation requests after confirmation (seller approves or declines with a reason; release once; CANCELLATION refund obligation when paid; a payment still being decided must be settled first; dispatch and collection refused while a request is open); missing-stock cancellation; return and exchange requests from the order's policy snapshot within the RD-Q03 period (text only, no photos, OI-076); seller review, receipt and inspection, with sellable units restocked once; refund obligations through Required → Acknowledged → Initiated → Completed / Failed → Disputed → Escalated → Closed, completion recorded by the seller for the exact amount and never presented as a bank confirmation. Delivery-fee deductions are disabled until legal approval (RD-U03). Open: exchange settlement and late standard-rule claims (OI-100), the delivery fee in partial returns (OI-099), holidays in business-day targets (OI-101), automatic dispute closure (OI-046), complaint channel (FR-RET-017/018).

## PROMPT-017.1 note (implemented, Checkpoint V)

See [IMP-029](../05-implementation-planning/PROMPT_0171_IMPLEMENTATION_RECORD.md). Partial returns refund a proportional share of the delivery fee (RD-V01). Exchanges are settled by a seller proposal that the customer accepts within 2 hours, creating a linked replacement order (RD-V02, RD-V04); replacement delivery is free for faulty items and stated in the proposal for change-of-mind exchanges (RD-V05). Faulty-product claims after the period are decided by the seller and every decline goes to an administrator (RD-V03). The refund initiation target excludes configured public holidays (RD-V06). Refund reductions need administrator approval (RD-V07).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial workflow. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
| 1.2.0 | 2026-12-17 | TASK-005 | A4 updated (RD-G04); A5 and A6 added (RD-G03, RD-G02). |
| 1.3.0 | 2026-12-22 | TASK-014B.1 | Return preferences and the platform delivery fee refund rule (Checkpoint O). |
| 1.4.0 | 2026-12-23 | TASK-014B.3 | Checkpoint P: return window from recorded completion. |
| 1.5.0 | 2026-12-25 | PROMPT-017 | PROMPT-017 implementation note (Checkpoint U). |
| 1.6.0 | 2026-12-25 | PROMPT-017.1 | PROMPT-017.1 implementation note (Checkpoint V). |
