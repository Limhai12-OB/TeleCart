# TeleCart — Inventory management workflow

| Attribute | Value |
|---|---|
| Document ID | WF-04 |
| Version | 1.4.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-24 |
| Purpose | Keep SKU stock accurate: on-hand, reserved and available, with an auditable movement ledger. |
| Scope | Release applicability: P0 (external sales, low-stock alerts, bulk stock P1) |
| Related documents | [Workflow Index](WORKFLOW_INDEX.md), [State Machines](STATE_MACHINES.md), [Functional Requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md) |
| Source references | Requirement references below; RD decisions via the [Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) |

---

## 1. Definition

| Field | Value |
|---|---|
| Workflow ID | WF-04 |
| Name | Inventory management |
| Actors | Store owner; system |
| Trigger | Stock is set, changed, reserved, released, consumed or inspected. |
| Preconditions | SKU exists. |
| Decision points | Is available ≥ requested? Would the adjustment leave on-hand below reserved? Is the returned item sellable? |
| Business rules | BR-C003, BR-C004, BR-C005, BR-C011, BR-C012, BR-C015, BR-C016, BR-C017 |
| Required data | DR-012, DR-013, DR-014 |
| State transitions | SM-07 |
| Authorization boundaries | Owner for own store; system for reservations. |
| Tenant boundaries | Inventory is per store (FR-INV-020). |
| Notifications | Low-stock alerts (P1). |
| Audit events | Every movement with actor and reason. |
| Postconditions | Available = on-hand − reserved ≥ 0; balances equal movement history. |
| Release applicability | P0 (external sales, low-stock alerts, bulk stock P1) |
| Requirement references | FR-INV-001 to FR-INV-024, FR-ORDER-017 |

## 2. Diagram

```mermaid
flowchart TD
    A[Order submitted] --> B[Reserve atomically]
    B --> C{Order outcome}
    C -- Rejected / expired / cancelled before handover --> D[Release once]
    C -- Payment deadline passed --> E[Reconciliation hold]
    E -- Verified --> B2[Active again]
    E -- Not paid --> D
    C -- Dispatch / collection --> F[Consume once and deduct on-hand]
    F --> G{Goods returned?}
    G -- Yes --> H{Inspection}
    H -- Sellable --> I[Restock movement]
    H -- Not sellable --> J[Non-sellable record]
```

## 3. Main flow

1. Owner records initial stock and restocks (FR-INV-012).
2. Checkout reserves stock atomically (FR-INV-003 to FR-INV-005).
3. Rejection, expiry and pre-handover cancellation release reservations exactly once (FR-INV-006).
4. Payment deadline expiry places reservations on reconciliation hold (FR-INV-007).
5. Dispatch or collection consumes reservations and deducts on-hand exactly once (FR-INV-008).
6. Every change records a movement; a daily integrity check compares balances with movements (FR-INV-009, FR-INV-022).

## 4. Alternative flows

- A1 — Manual correction (FR-INV-010), refused if it would leave on-hand below reserved (FR-INV-011).
- A2 — Missing physical stock: cancel affected orders (FR-ORDER-017), then record the authorized correction (FR-INV-023).
- A3 — Returned or undelivered goods: inspection decides sellable restock (FR-INV-021) or non-sellable record (FR-INV-024).
- A4 — P1 external sales (FR-INV-013) and low-stock alerts at default 5 units with one alert per crossing (FR-INV-014, FR-INV-015).

## 5. Exception flows

- E1 — Concurrent checkouts for the last unit: exactly one succeeds (FR-INV-004).
- E2 — Integrity mismatch: alert to operations; no automatic correction (NFR-OBS-007).

## PROMPT-016A note: order reservations

An order request raises `reserved` for each line (movement `ORDER_RESERVATION`, on hand unchanged); expiry and customer cancellation lower it again (movement `RESERVATION_RELEASE`). Both appear in the seller's stock history. A seller adjustment can never bring on hand below reserved (`ADJUSTMENT_BELOW_RESERVED`); concurrent adjustments and submissions serialise on the stock row (scenario F). Deduction at dispatch or collection is PROMPT-016C. Low-stock alerts on reservation are not evaluated (alerts are deferred, FR-INV-015).

## PROMPT-017 note (implemented)

Built ([IMP-028](../05-implementation-planning/PROMPT_017_IMPLEMENTATION_RECORD.md)). Returned goods never become sellable on receipt: after inspection only the units marked sellable are added back to on hand, once per return line (movement `SELLABLE_RETURN`, unique per source line); damaged, unreceived and non-sellable units are not restocked. Undelivered goods returned to the seller are inspected once per order line in the same way. A missing-stock cancellation releases the reservation once and lowers on hand by the missing units (never below zero). Releases from approved cancellations and from the 48-hour maximum hold go through the same release-once path. Lock order stays order → reservations → stock rows by ascending variant id; available = on hand − reserved.

## PROMPT-017.1 note (implemented)

See [IMP-029](../05-implementation-planning/PROMPT_0171_IMPLEMENTATION_RECORD.md). Replacement stock is reserved atomically when the customer accepts an exchange proposal (never at proposal time), released once if the replacement ends before handover and deducted once at dispatch or collection; the returned original units are restocked once at inspection, separately. Missing-stock cancellations record the requested and actually removed units per line.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial workflow. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
| 1.2.0 | 2026-12-24 | PROMPT-016A | Order reservations and releases in the ledger and stock history. |
| 1.3.0 | 2026-12-25 | PROMPT-017 | PROMPT-017 implementation note (returned stock, missing stock). |
| 1.4.0 | 2026-12-25 | PROMPT-017.1 | PROMPT-017.1 implementation note (replacement reservations, missing-stock feedback). |
