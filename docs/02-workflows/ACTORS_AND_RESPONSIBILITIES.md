# TeleCart — Actors and Responsibilities

| Attribute | Value |
|---|---|
| Document ID | WF-ACT |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Assign responsibilities per workflow. Actor definitions and the authorization matrix are in Stakeholders and Actors (STA-001) and are not duplicated. |
| Scope | All workflows |
| Related documents | [Stakeholders and Actors](../01-requirements/STAKEHOLDERS_AND_ACTORS.md), [Workflow Index](WORKFLOW_INDEX.md) |
| Source references | B6, B7, RD-B01, RD-B06, RD-B10 |

---

## 1. Roles

| Code | Actor | Authentication |
|---|---|---|
| SO | Store owner (ACT-H02) | Username and password (RD-B01) |
| CU | Customer (ACT-H03) | Validated Telegram identity (RD-B02, RD-B11) |
| AD | Platform administrator (ACT-H01) | Controlled provisioning, mandatory MFA (RD-B10) |
| SY | TeleCart system | — |

The MVP has no employee, manager or staff role (P2).

## 2. Responsibility by workflow

R = responsible, A = accountable.

| Workflow | Store owner | Customer | Administrator | System |
|---|---|---|---|---|
| WF-01 Seller onboarding | R/A for registration, verification steps, store setup | — | R/A for verification decision | Validation, notifications, audit |
| WF-02 Store lifecycle | R/A for setup, publish, pause, close, slug | — | R/A for suspension, reinstatement, transfer approval, limit exceptions | Guards, notices, audit |
| WF-03 Catalog management | R/A | — | R/A for moderation | Validation, SKU generation, image processing |
| WF-04 Inventory management | R/A for stock changes and inspections | — | — | R for reservations, release, consumption, integrity checks |
| WF-05 Customer shopping and checkout | — | R/A | — | Validation, idempotency, reservation |
| WF-06 Order management | R/A for accept, reject, fulfillment | R for cancellation before confirmation | — | Deadlines, completion, notifications |
| WF-07 Payment management | R/A for verification, reconciliation, refunds | R for paying the seller and submitting evidence | Escalations and suspicious configuration review | Deadlines, holds, duplicate detection |
| WF-08 Fulfillment | R/A | Receives or collects goods | — | Payment gate, stock deduction, completion |
| WF-09 Cancellation, returns and refunds | R/A for decisions, inspection, refunds | R for requests and acknowledgments | R/A for complaint escalations | Limits, notifications |
| WF-10 Notifications and bot actions | R for linking and bot actions | — | Monitoring of backlog | R/A |
| WF-11 Platform administration | Affected party | Affected party | R/A | Enforcement and audit |
| WF-12 Business exceptions and recovery | Resolves own store's obligations | — | A for operational recovery | R |
| WF-13 Authentication and session management | R for own credentials and sessions | Opens Mini App | R/A for own MFA; provisioning | Validation, throttling, revocation, audit |
| WF-14 Analytics and reporting | R/A | — | — | Computation |
| WF-15 Data export | R/A | — | — | Authorization, generation, audit |

## 3. Responsibilities that never belong to TeleCart

- Receiving, holding or transferring customer funds (A10).
- Verifying payments on a seller's behalf (D2.3).
- Delivering goods (A7).
- Certifying legal business identity of sellers (RD-B05).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial responsibilities. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
