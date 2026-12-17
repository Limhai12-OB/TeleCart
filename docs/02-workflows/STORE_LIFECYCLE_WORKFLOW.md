# TeleCart — Store lifecycle workflow

| Attribute | Value |
|---|---|
| Document ID | WF-02 |
| Version | 1.2.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Manage a store from creation to closure, including pause, suspension, slug changes, limits and transfer. |
| Scope | Release applicability: P0 (ownership transfer P1) |
| Related documents | [Workflow Index](WORKFLOW_INDEX.md), [State Machines](STATE_MACHINES.md), [Functional Requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md) |
| Source references | Requirement references below; RD decisions via the [Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) |

---

## 1. Definition

| Field | Value |
|---|---|
| Workflow ID | WF-02 |
| Name | Store lifecycle |
| Actors | Store owner; platform administrator; system |
| Trigger | Owner or administrator action on a store. |
| Preconditions | Seller account exists; administrator actions require MFA re-authentication. |
| Decision points | Publication requirements met; obligations resolved before closure; administrator approval of transfer. |
| Business rules | BR-B003, BR-B004, BR-B008, BR-B009, BR-B012, BR-B013 |
| Required data | DR-005, DR-006, DR-035 |
| State transitions | SM-02 (all transitions) |
| Authorization boundaries | Owner for own stores; administrators for suspension, reinstatement and transfer approval. |
| Tenant boundaries | Each store is a separate tenant; transfer moves the whole tenant without exposing previous owner's other stores. |
| Notifications | Owner notified of suspension, reinstatement and transfer outcome; customers see storefront notices. |
| Audit events | Every state change with actor and reason; slug changes; limit exceptions. |
| Postconditions | Store in its intended state; history retained per retention policy. |
| Release applicability | P0 (ownership transfer P1) |
| Requirement references | FR-STORE-001 to FR-STORE-020, FR-ADMIN-005, FR-ADMIN-008, FR-ADMIN-014, FR-ADMIN-017 |

## 2. Diagram

```mermaid
flowchart LR
    D[Draft] -->|publish: requirements met| P[Published]
    P -->|pause| PA[Paused]
    PA -->|resume| P
    P -->|admin suspend| S[Suspended]
    PA -->|admin suspend| S
    S -->|admin reinstate| P
    P -->|close request| C[Closing]
    PA -->|close request| C
    D -->|close request| C
    C -->|obligations resolved| X[Closed]
```

## 3. Main flow

1. Owner creates a Draft store within the store limit (FR-STORE-001, FR-STORE-002).
2. Owner configures name, slug, contact, currency, payment methods, fulfillment and policies (FR-STORE-003 to FR-STORE-009, FR-STORE-018).
3. Owner publishes when requirements are met (FR-STORE-010).
4. Owner may pause and resume (FR-STORE-012).
5. Owner requests closure after recent re-authentication and explicit confirmation; an audit event records the actor and outcome; store becomes Closing; outstanding obligations are listed (FR-STORE-014, RD-G10).
6. When no obligation remains, owner confirms final closure: store becomes Closed; slug retired permanently (FR-STORE-020).

## 4. Alternative flows

- A1 — Slug change: previous slug redirects for 90 days, then shows 'link no longer active'; never reassigned (FR-STORE-020).
- A2 — Administrator suspends and later reinstates with reasons (FR-ADMIN-005).
- A3 — Verification revoked: seller Restricted; stores stop accepting new orders; existing obligations resolved (FR-ONB-007, FR-AUTH-010).
- A4 — Ownership transfer (P1): request → both parties verified → obligations resolved → administrator approval → atomic owner change; previous owner's access, payment configuration and bot linkage removed; no new orders until new owner's payment configuration is verified (FR-STORE-015, FR-STORE-016, FR-ADMIN-014).
- A5 — Platform limit reduced below usage: existing stores and products are kept; only new creation above the limit is refused (FR-ADMIN-008).
- A6 — Cancel closure: Closing → Published subject to the eligibility policy (OI-047); restore Suspended → Paused by an authorized administrator; controlled closure of a Draft store (FR-STORE-021, FR-STORE-022, FR-ADMIN-005, RD-F06).

## 5. Exception flows

- E1 — Final closure requested with open obligations: refused, store stays Closing.
- E2 — Resume requested while suspended: refused (only administrators reinstate).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial workflow. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
| 1.2.0 | 2026-12-17 | TASK-005 | Closure security per RD-G10. |
