# TeleCart — Notifications and bot actions workflow

| Attribute | Value |
|---|---|
| Document ID | WF-10 |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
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

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial workflow. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
