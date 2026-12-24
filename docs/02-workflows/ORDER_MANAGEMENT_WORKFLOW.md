# TeleCart — Order management workflow

| Attribute | Value |
|---|---|
| Document ID | WF-06 |
| Version | 1.5.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-24 |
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

## PROMPT-014B.1 revision: seller confirmation with a final amount (design, ordering milestone)

Approved by Checkpoint O (RD-O04 to RD-O06, RD-O09, RD-O11); state changes in [SM-04 §5a](STATE_MACHINES.md#5a-sm-04-revision-for-order-requests-prompt-014b1-design-for-the-ordering-milestone). Not implemented in PROMPT-014B.1.

- The seller opens the order request from the bot's **View order** button or the Seller Mini App, within the confirmation deadline (D1.5, default 24 h).
- **Confirm**: all items available (no partial editing, D1.6), the fulfillment method the customer chose, the delivery fee (≥ 0) and an optional estimate; the final amount is computed by the server. Each quote is an immutable version on the order.
- **Decline**: with a reason; stock released; customer told.
- Pickup confirmed without a change → Confirmed immediately. Any other confirmation → Awaiting customer acceptance (2 h).
- The seller sees "Waiting for the customer to accept" and may withdraw with a reason before acceptance.

## PROMPT-014B.3 revision (Checkpoint P, approved, not implemented)

- **Quote revisions (RD-P02, FR-ORDER-023):** before the customer accepts, the seller may revise the delivery fee, estimate and final amount twice (versions 2 and 3); items stay unchanged; each version is kept; only the latest can be accepted; the customer is told of each change. Whether a revision restarts the 2-hour window is open (OI-087).
- **Deadline (RD-P05, FR-ORDER-024):** expiry time shown to the customer; one reminder before expiry (timing open, OI-088); no administrator extension; expiry releases the reservation once.
- **Seller actions (RD-P03):** accept, decline, quote and fulfillment updates happen only in the Seller Mini App; the bot notification opens the order with View order.
- **Unchanged:** seller confirmation deadline D1.5 (default 24 hours) and no partial editing (D1.6).

## PROMPT-016A revision: order requests (implemented part)

Implemented ([IMP-025](../05-implementation-planning/PROMPT_016A_IMPLEMENTATION_RECORD.md)): creation of an order request in **Pending confirmation** with immutable line snapshots, reference `TC-XXXXXXXX`, stored seller confirmation deadline (24 hours, platform setting `orders.confirmation_deadline_hours`); expiry to **Expired** by a durable job (every 30 seconds, survives restarts, row lock and recheck, one transition); customer cancellation to **Cancelled** (end reason `CUSTOMER_CANCELLED`, optional reason code); read-only seller list and detail; the seller notice through the outbox after commit.

Transaction boundary of a submission: validation of the body before any transaction; then one database transaction locks the customer's cart for the store, re-reads the store's terms, the products and prices, locks the stock rows in a fixed order (by SKU id), checks availability, writes the order, lines, reservations, ledger rows, status history, audit and outbox events, removes the submitted cart lines and stores the idempotent answer. Any refusal rolls all of it back. No external call happens inside the transaction; the Telegram message is sent later by the outbox worker.

Not implemented: accept, reject, quotes, revisions, acceptance, quote expiry and reminders (PROMPT-016B; RD-Q01, RD-Q02, RD-R01), payments and fulfilment (PROMPT-016C).

## PROMPT-016B revision: seller confirmation and delivery quotes (implemented part)

Implemented ([IMP-026](../05-implementation-planning/PROMPT_016B_IMPLEMENTATION_RECORD.md)) in the Seller Mini App Orders tab (Home, Products, Orders, Stock; store settings under Home, RD-Q05) and the shared seller API: the seller confirms a pickup request, or sends a delivery fee for a delivery request (the customer must accept it), revises the fee at most twice before acceptance, or rejects with a reason (out of stock, cannot deliver to the area, or another reason with a note). Each action sends the order version it was based on (`ORDER_CHANGED` when stale) and an idempotency key. The customer sees the latest fee, the total and the exact expiry (Cambodia time) under My orders and accepts or declines it; an older version is refused (`QUOTE_SUPERSEDED`). Unanswered quotes expire and release stock (durable job, row lock and recheck). At most 5 open requests per customer per store (RD-S01), checked under a lock with order creation. Seller Telegram notices (View order only, RD-P03) now also cover quote accepted, declined and expired. Customer status messages and reminders are recorded in the outbox and completed without sending, because no customer Telegram destination exists (FR-NOTIF-015 fallback: the Mini App shows the status and deadline).

Not implemented (PROMPT-016C): payment instructions and deadlines, payment verification, cash handling, preparation, dispatch, pickup, completion; returns and refunds later.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial workflow. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
| 1.2.0 | 2026-12-22 | TASK-014B.1 | Seller confirmation with a per-order delivery quote and customer acceptance (Checkpoint O), design only. |
| 1.3.0 | 2026-12-23 | TASK-014B.3 | Checkpoint P: quote revisions, deadline, actions in the Seller Mini App only. |
| 1.4.0 | 2026-12-24 | PROMPT-016A | Order request creation, expiry, customer cancellation and read-only seller view implemented; transaction boundary recorded. |
| 1.5.0 | 2026-12-24 | PROMPT-016B | Seller confirmation, rejection, delivery quotes and revisions, customer acceptance and decline, quote expiry, reminders and the open-request limit implemented. |
