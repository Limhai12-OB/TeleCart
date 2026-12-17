# TeleCart — Authentication and session management workflow

| Attribute | Value |
|---|---|
| Document ID | WF-13 |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Authenticate sellers, customers and administrators and manage sessions, recovery, password changes, re-authentication and Telegram linking. |
| Scope | Release applicability: P0 |
| Related documents | [Workflow Index](WORKFLOW_INDEX.md), [State Machines](STATE_MACHINES.md), [Functional Requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md) |
| Source references | Requirement references below; RD decisions via the [Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) |

---

## 1. Definition

| Field | Value |
|---|---|
| Workflow ID | WF-13 |
| Name | Authentication and session management |
| Actors | Store owner; customer; platform administrator; system; Telegram; email provider |
| Trigger | A user signs in, signs out, recovers access, changes credentials or performs a sensitive operation. |
| Preconditions | Account exists (except registration and customer first use). |
| Decision points | Credentials valid? Session idle or expired? Operation sensitive? Telegram data valid and fresh? |
| Business rules | BR-B002, BR-B010 |
| Required data | DR-001, DR-002, DR-034 |
| State transitions | SM-01b (lockdown blocks sign-in) |
| Authorization boundaries | Each actor authenticates only through its approved method (RD-B01, RD-B02, RD-B10). |
| Tenant boundaries | Sessions authorize only the owning account; store access is still checked per request (FR-AUTH-012). |
| Notifications | Security emails and bot notices for password, recovery email and payment changes, resets and lockdown. |
| Audit events | Logins, failures, resets, credential changes, logout-all, lockdown. |
| Postconditions | Authenticated session for the right actor, or a refused attempt with a security event. |
| Release applicability | P0 |
| Requirement references | FR-AUTH-001 to FR-AUTH-019, FR-ADMIN-013, FR-ADMIN-015, NFR-SEC-001, NFR-SEC-004, NFR-SEC-005, NFR-SEC-010, NFR-SEC-015, NFR-SEC-018 |

## 2. Diagram

```mermaid
flowchart TD
    A{Actor} -- Seller --> B[Username and password]
    A -- Customer --> C[Validate Telegram data]
    A -- Administrator --> D[Credentials + MFA]
    B --> E{Valid and not locked?}
    E -- No --> F[Refuse; throttle; security event]
    E -- Yes --> G[Session: 30 min idle, 30 days max]
    G --> H{Sensitive operation?}
    H -- Yes --> I[Recent re-authentication]
    C --> J{Signature, freshness, replay OK?}
    J -- No --> K[Read-only browsing only]
    J -- Yes --> L[Mini App session up to 24 h]
```

## 3. Main flow

1. Seller signs in with username and password only; failed attempts are throttled (FR-AUTH-003, FR-AUTH-018).
2. Seller session locks after 30 minutes idle; remembered login lasts at most 30 days and never bypasses the idle lock or re-authentication; unlocking an idle-locked session requires the password (FR-AUTH-007, RD-G08). Store closure is a sensitive operation (RD-G10).
3. Customer actions that need identity validate Telegram data server-side (signature, freshness, replay) and open a TeleCart Mini App session of at most 24 hours (FR-AUTH-005, FR-AUTH-006).
4. Administrator signs in with credentials and mandatory MFA; accounts are provisioned in a controlled way (FR-ADMIN-013).
5. Sensitive seller operations (password, recovery email, payment account, store ownership and other high-risk security changes) require recent re-authentication (FR-AUTH-017, RD-F05); sensitive administrator actions require recent MFA (FR-ADMIN-015).
6. Seller signs out, or signs out of all devices (FR-AUTH-007, FR-AUTH-016).

## 4. Alternative flows

- A1 — Forgotten password: single-use reset link to the verified recovery email; all sessions revoked; security email (FR-AUTH-009, FR-AUTH-019).
- A2 — Password change with current password and re-authentication; other sessions revoked (FR-AUTH-015, FR-AUTH-008).
- A3 — Telegram bot linking, unlinking and relinking is a notification setting, not a login (FR-NOTIF-002, FR-NOTIF-003).
- A4 — Recovery email verification (FR-AUTH-002).

## 5. Exception flows

- E1 — Account in security lockdown: sign-in refused (FR-AUTH-010).
- E2 — Reset token used or expired: refused, security event (NFR-SEC-018).
- E3 — Invalid, expired or replayed Telegram data: refused; read-only browsing continues (FR-AUTH-006).
- E4 — Missing MFA for an administrator: sign-in refused.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial workflow. |
| 1.1.0 | 2026-12-17 | TASK-005 | RD-G08 and RD-G10. |
