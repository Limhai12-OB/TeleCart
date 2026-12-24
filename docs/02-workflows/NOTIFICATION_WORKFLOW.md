# TeleCart — Notifications and bot actions workflow

| Attribute | Value |
|---|---|
| Document ID | WF-10 |
| Version | 1.5.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-25 |
| Purpose | Deliver seller and customer notifications reliably and process authorized bot actions exactly once. |
| Scope | Release applicability: P0 |
| Related documents | [Workflow Index](WORKFLOW_INDEX.md), [State Machines](STATE_MACHINES.md), [Functional Requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md) |
| Source references | Requirement references below; RD decisions via the [Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) |

---

## 1. Definition

| Field | Value |
|---|---|
| Workflow ID | WF-10 |
| Name | Notifications and bot actions |
| Actors | System; store owner; customer; Telegram |
| Trigger | A business event commits, or a seller presses a bot action button. |
| Preconditions | Notification destination linked (sellers); messaging permitted (customers). |
| Decision points | Recipient linked and permitted? Callback authorized? Already processed? |
| Business rules | BR-D016, BR-D017 |
| Required data | DR-026 |
| State transitions | SM-11 |
| Authorization boundaries | Callbacks authorized against the seller's ownership of the store. |
| Tenant boundaries | Messages are store-labeled; callbacks are bound to one store. |
| Notifications | — |
| Audit events | Bot actions and linking changes. |
| Postconditions | Each eligible event accepted by the provider at most once, or visible in the dashboard. |
| Release applicability | P0 |
| Requirement references | FR-NOTIF-001 to FR-NOTIF-020, FR-NOTIF-023, NFR-REL-004 |

## 2. Diagram

```mermaid
sequenceDiagram
    participant S as TeleCart
    participant O as Outbox worker
    participant T as Telegram Bot API
    participant U as Seller
    S->>S: Commit order + outbox event
    O->>T: Send message
    T-->>O: Accepted or error
    O->>O: Retry with backoff on error
    U->>T: Press Accept
    T->>S: Callback
    S->>S: Verify, authorize, idempotency check
    S-->>U: Result
```

## 3. Main flow

1. The business change and its notification event are committed together (outbox) (FR-NOTIF-023).
2. A worker sends the message; provider acceptance is recorded (FR-NOTIF-016, FR-NOTIF-017).
3. Seller presses an inline action (accept, reject, fulfillment); the callback is authenticated, authorized for the seller and store, and processed idempotently (FR-NOTIF-010 to FR-NOTIF-014).

## 4. Alternative flows

- A1 — Customer messaging not permitted: Suppressed; Mini App shows the status (FR-NOTIF-015).
- A2 — Seller unlinks or relinks the bot (FR-NOTIF-003).

## 5. Exception flows

- E1 — Provider unavailable: retry with backoff; dashboard fallback (FR-NOTIF-018).
- E2 — Repeated callback: no second business effect.
- E3 — Unauthorized callback: refused and logged.
- E4 — Notification failure never rolls back the committed business change (FR-NOTIF-019).

## PROMPT-014B.1 revision: order request notification (design, ordering milestone)

Approved direction RD-O09; full design in the [implementation record §9](../05-implementation-planning/PROMPT_014B1_IMPLEMENTATION_RECORD.md#9-telegram-order-notification-design).

- Trigger: an order request is created (same transaction writes one outbox event; a retried submission never writes a second).
- Destination: the seller's verified bot notification link only (RD-N06 rules); none → audited, and the order is still listed in the Seller Mini App.
- Content: order reference, store name, items with variants and quantities, product subtotal, fulfillment method, preferred delivery service if any, "delivery fee to be quoted", the customer's first name. No phone, address or notes.
- Action: one **View order** button opening the authenticated Seller Mini App on the order. Accept and Decline are not bot buttons (a delivery fee must be entered; declining needs a reason); every action goes through the authorized API.
- Customer messages: "Your order request was sent", "The store confirmed: please accept the final amount" and expiry notices, where Telegram allows messaging; otherwise the Mini App shows them.

## PROMPT-014B.3 revision (Checkpoint P)

For the MVP, seller notifications carry only a **View order** action (RD-P03, D5.3-A1, FR-NOTIF-021): step 3 of the main flow above (inline accept, reject and fulfillment actions) is superseded. The customer receives a notice for each revised quote (RD-P02) and one reminder before the acceptance deadline (RD-P05), through the bot when allowed and always in the Mini App. Durable outbox, retries and audit are unchanged. Approved, not implemented.

## PROMPT-016A note: seller order notice

Built: on a committed order request the outbox event `ordering.order.requested` is turned into one Telegram message to the seller's verified bot link, in the seller's language: reference, store, up to 10 items with options and quantities, product subtotal, method, preferred app, "delivery fee to be confirmed", the customer's first name and the deadline in Cambodia time; no phone, address or note; no accept, decline, fee or payment button (RD-P03). A "View order" button opening the Seller Mini App is added only when an HTTPS Seller Mini App address is configured; otherwise the message says to open TeleCart from the bot menu. Without a verified bot link nothing is sent and the refusal is audited. Customer messages for expiry and cancellation are recorded events, not yet delivered (PROMPT-016B).

## PROMPT-016C note (implemented)

Built ([IMP-027](../05-implementation-planning/PROMPT_016C_IMPLEMENTATION_RECORD.md)): optional customer Telegram messages (RD-T01): write access asked once in the Mini App, destination from the validated Telegram identity, permission rechecked when sending, stale and obsolete notices dropped, a 403 or block stops sending, View order only, no bank details, addresses or pickup codes. Real delivery remains disabled until a live session is authorized.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial workflow. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
| 1.2.0 | 2026-12-22 | TASK-014B.1 | Order request notification design (Checkpoint O). |
| 1.3.0 | 2026-12-23 | TASK-014B.3 | Checkpoint P: View order only; revision notices and acceptance reminder. |
| 1.4.0 | 2026-12-24 | PROMPT-016A | Seller order-request notice built; customer notices pending. |
| 1.5.0 | 2026-12-25 | PROMPT-016C | PROMPT-016C implementation note. |
