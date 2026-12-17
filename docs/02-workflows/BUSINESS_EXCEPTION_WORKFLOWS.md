# TeleCart — Business exceptions and recovery workflow

| Attribute | Value |
|---|---|
| Document ID | WF-12 |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Define cross-cutting exception handling: concurrency, retries, outages, recovery and lifecycle conflicts. |
| Scope | Release applicability: P0 |
| Related documents | [Workflow Index](WORKFLOW_INDEX.md), [State Machines](STATE_MACHINES.md), [Functional Requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md) |
| Source references | Requirement references below; RD decisions via the [Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) |

---

## 1. Definition

| Field | Value |
|---|---|
| Workflow ID | WF-12 |
| Name | Business exceptions and recovery |
| Actors | System; store owner; administrator; operations role |
| Trigger | An exception condition occurs. |
| Preconditions | — |
| Decision points | See each exception. |
| Business rules | BR-C003, BR-D004, BR-D017 |
| Required data | All |
| State transitions | SM-04 to SM-11 |
| Authorization boundaries | As in the referenced workflows. |
| Tenant boundaries | Recovery and reconciliation preserve store boundaries. |
| Notifications | Operations alerts (NFR-OBS-007). |
| Audit events | Recovery actions and reconciliations. |
| Postconditions | No duplicated, lost or cross-store business effects. |
| Release applicability | P0 |
| Requirement references | NFR-REL-001 to NFR-REL-007, NFR-AVAIL-003, NFR-BDR-006, FR-INV-004, FR-CHK-012 |

## 2. Diagram

```mermaid
flowchart TD
    A[Exception detected] --> B{Type}
    B -- Concurrency or retry --> C[Atomic + idempotent handling]
    B -- Provider outage --> D[Commit business change, retry outbox]
    B -- Interruption --> E[Rollback or complete transaction]
    B -- Restore --> F[Reconcile before resuming]
    C --> G[Audit and monitor]
    D --> G
    E --> G
    F --> G
```

## 3. Main flow

1. EX-01 Concurrent purchase of the last unit: atomic reservation; exactly one success (INV-005).
2. EX-02 Checkout retry after timeout: idempotency key returns the original order (INV-013).
3. EX-03 Adjustment below reserved: refused; resolve orders first (RD-A06).
4. EX-04 Missing physical stock: WF-06 A4 and WF-04 A2 (RD-A04).
5. EX-05 Telegram unavailable: orders still commit; notifications retried; dashboard fallback (RD-D07).
6. EX-06 Application or database interruption during checkout: transaction rolls back or commits fully; no partial order (NFR-REL-001).
7. EX-07 Background worker interruption: events in Processing return to Pending; idempotent handling (SM-11).
8. EX-08 Backup restore: reconcile payments, orders, inventory and notification events before resuming (NFR-BDR-006).
9. EX-09 Store paused, suspended or closing with active orders: obligations continue through restricted access (RD-B06, RD-B07).
10. EX-10 Platform limit reduced below usage: non-destructive enforcement (RD-E02).
11. EX-11 Deletion request with retained records: delete or anonymize except legally retained and held records (RD-E07).
12. EX-12 Staging misconfiguration: separate credentials prevent access to production resources (RD-D11).

## 4. Alternative flows

- —

## 5. Exception flows

- —

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial workflow. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
