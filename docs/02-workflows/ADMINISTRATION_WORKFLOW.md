# TeleCart — Platform administration workflow

| Attribute | Value |
|---|---|
| Document ID | WF-11 |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Run verification, enforcement, support and configuration with attributable, audited administrator actions. |
| Scope | Release applicability: P0 |
| Related documents | [Workflow Index](WORKFLOW_INDEX.md), [State Machines](STATE_MACHINES.md), [Functional Requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md) |
| Source references | Requirement references below; RD decisions via the [Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) |

---

## 1. Definition

| Field | Value |
|---|---|
| Workflow ID | WF-11 |
| Name | Platform administration |
| Actors | Platform administrator; system |
| Trigger | Administrative task or alert. |
| Preconditions | Administrator signed in with MFA. |
| Decision points | Approve, reject, restrict, lock down, reinstate, hold or revert. |
| Business rules | BR-B007, BR-B008, BR-B011, BR-E007 |
| Required data | DR-027, DR-028, DR-030, DR-036 |
| State transitions | SM-01, SM-01b, SM-02, SM-03 |
| Authorization boundaries | Administrator role only; every action attributable. |
| Tenant boundaries | Cross-store access only for a recorded purpose. |
| Notifications | Affected sellers notified of decisions. |
| Audit events | Every administrator action. |
| Postconditions | Decisions recorded with reasons; affected parties notified. |
| Release applicability | P0 |
| Requirement references | FR-ADMIN-001 to FR-ADMIN-019, FR-GOV-001 to FR-GOV-009, FR-PAY-031 |

## 2. Diagram

```mermaid
flowchart TD
    A[Administrator login with MFA] --> B{Task}
    B --> C[Verification review]
    B --> D[Restrict / lockdown / reinstate]
    B --> E[Store suspension]
    B --> F[Product moderation]
    B --> G[Payment configuration review]
    B --> H[Complaints]
    B --> I[Limits and exceptions]
    D --> J{Recent MFA re-authentication?}
    J -- No --> K[Refused]
    J -- Yes --> L[Action + reason + audit]
```

## 3. Main flow

1. Controlled provisioning of administrator accounts; no public registration; no shared accounts (FR-ADMIN-013).
2. Seller verification review (FR-ADMIN-001).
3. Seller restriction, security lockdown and reinstatement with reasons (FR-AUTH-010, FR-ADMIN-019).
4. Store suspension and reinstatement (FR-ADMIN-005).
5. Product moderation: listing removal, seller restriction, reason recorded (FR-ADMIN-018).
6. Payment configuration investigation of flagged changes (FR-PAY-031).
7. Complaint management with acknowledgment targets (FR-ADMIN-007).
8. Platform limits, deadline bounds and audited exceptions (FR-ADMIN-008, FR-ADMIN-009, FR-ADMIN-017).
9. Support-purpose data access with case reference (FR-ADMIN-016).
10. Audit review (FR-ADMIN-010).

## 4. Alternative flows

- A1 — Legal hold placement (FR-GOV-008).
- A2 — Test order flagging (FR-GOV-005).

## 5. Exception flows

- E1 — Sensitive action without recent MFA re-authentication: refused (FR-ADMIN-015).
- E2 — Data access without case reference: refused (FR-ADMIN-016).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial workflow. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
