# TeleCart — Seller onboarding workflow

| Attribute | Value |
|---|---|
| Document ID | WF-01 |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Take a person from registration to a verified seller with a published store. |
| Scope | Release applicability: P0 |
| Related documents | [Workflow Index](WORKFLOW_INDEX.md), [State Machines](STATE_MACHINES.md), [Functional Requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md) |
| Source references | Requirement references below; RD decisions via the [Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) |

---

## 1. Definition

| Field | Value |
|---|---|
| Workflow ID | WF-01 |
| Name | Seller onboarding |
| Actors | Store owner (prospective seller); platform administrator; system; phone verification provider; email provider; Telegram |
| Trigger | A person opens seller registration. |
| Preconditions | The person has no seller account. Registration is open (A6). |
| Decision points | Approve or reject verification (administrator); publication requirements met (system). |
| Business rules | BR-B001, BR-B002, BR-B003, BR-B011, BR-B014 |
| Required data | DR-001, DR-002, DR-004, DR-005, DR-034 |
| State transitions | SM-01: Not submitted → Pending review → Approved / Rejected; SM-02: Draft → Published |
| Authorization boundaries | Only the account owner acts on their own account and stores; only administrators decide verification. |
| Tenant boundaries | Draft stores and catalogs are visible only to their owner. |
| Notifications | Recovery email verification; verification decision by bot where linked and dashboard (P1 email copy, RD-D13). |
| Audit events | Registration, verification submission, review decision, store creation, publication. |
| Postconditions | Seller Approved and Active; store Published and reachable by its link. |
| Release applicability | P0 |
| Requirement references | FR-AUTH-001, FR-AUTH-002, FR-AUTH-013, FR-AUTH-014, FR-ONB-001 to FR-ONB-010, FR-STORE-001, FR-STORE-009, FR-STORE-010, FR-NOTIF-002, FR-ADMIN-001 |

## 2. Diagram

```mermaid
flowchart TD
    A[Register: username, password, recovery email] --> B[Verify recovery email]
    B --> C[Verify Telegram identity via bot]
    C --> D[Verify phone]
    D --> E[Submit verification]
    E --> F{Administrator review}
    F -- Rejected with reason --> G[Correct and resubmit]
    G --> E
    F -- Approved --> H[Link bot notifications]
    H --> I{Publication requirements met?}
    I -- No --> J[Complete store setup]
    J --> I
    I -- Yes --> K[Store Published]
```

## 3. Main flow

1. Seller registers with a unique username, a password and a recovery email (FR-AUTH-001, FR-AUTH-013, FR-AUTH-014).
2. System sends a verification message to the recovery email; seller verifies it (FR-AUTH-002).
3. Seller verifies their Telegram identity through the TeleCart Bot (FR-ONB-002). This is verification, not a login method.
4. Seller verifies their phone number (FR-ONB-001; method and provider pending OI-004).
5. Seller submits verification; status becomes Pending review (SM-01).
6. Seller may create Draft stores and prepare catalogs while waiting (FR-ONB-006, FR-STORE-001).
7. Administrator reviews and approves with MFA re-authentication (FR-ONB-004, FR-ADMIN-001, FR-ADMIN-015).
8. Seller links the bot notification destination with a single-use code (FR-NOTIF-002).
9. Seller completes publication requirements and publishes the store (FR-STORE-009, FR-STORE-010).

## 4. Alternative flows

- A1 — Seller links the bot before approval: allowed; notifications start immediately.
- A2 — Seller has not verified the recovery email: onboarding continues, but password reset by email is unavailable until verified.

## 5. Exception flows

- E1 — Username taken: generic refusal (FR-AUTH-001).
- E2 — Verification code limit exceeded: throttled (NFR-SEC-010).
- E3 — Administrator rejects with a reason: status Rejected; seller corrects and resubmits (FR-ONB-005).
- E4 — Publication requirement missing: publish refused with the missing items listed (FR-STORE-009).
- E5 — Store limit reached: store creation refused unless an audited exception exists (FR-STORE-002, FR-ADMIN-017).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial workflow. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
