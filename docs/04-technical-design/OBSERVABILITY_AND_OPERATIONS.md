# TeleCart — Observability and Operations

| Attribute | Value |
|---|---|
| Document ID | TD-026 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Define logs, metrics, health checks, alerts and operational runbook specifications. |
| Related documents | [Security Architecture §4](SECURITY_ARCHITECTURE.md#4-logging-and-redaction), [Event and Notification Architecture](EVENT_AND_NOTIFICATION_ARCHITECTURE.md), [Backup and Disaster Recovery](BACKUP_AND_DISASTER_RECOVERY.md) |
| Source references | PROMPT-005 §38; RD-D05, RD-D07, RD-D12; NFR-OBS-001 to NFR-OBS-008 |

---

> **Nothing is deployed.** No monitoring, alert or dashboard exists yet. Thresholds are proposals.

## 1. Signals

| Signal | Design |
|---|---|
| Structured logs | JSON (TD-018 §4); correlation id from `X-Correlation-Id` in MDC, propagated to outbox events, jobs and provider calls; 30-day retention (provisional) |
| Health | `/actuator/health/liveness` (process alive), `/actuator/health/readiness` (DB reachable, migrations applied, storage reachable — storage failure degrades but does not fail readiness for the web role) on the management port, private network only |
| Application metrics (Micrometer) | HTTP request rate/latency/errors per operation id; JVM; HikariCP pool (active, pending, timeouts); outbox backlog count and oldest age; notification states per channel; job run durations and failures; rate-limit hits |
| Business metrics | Checkout attempts/successes/failures by code (KPI-007); duplicate-order detector (should be 0, KPI-008); inventory conflicts (`INSUFFICIENT_STOCK`) and integrity mismatches (KPI-009); payment reconciliation backlog (Reconciliation required, escalated, mismatch) and age; refund overdue count; cancellation requests pending; uncollected pickups past deadline (informational) |
| Database metrics | Connections, locks/deadlocks, slow queries (`pg_stat_statements`), replication/backup status (managed provider), storage growth |
| Storage | Upload failures, presign failures, object counts by class |
| Security events | Login failures, lockdown events, invalid init data, webhook secret failures, CSRF failures, authorization refusals, MFA failures (NFR-OBS-004) |
| Uptime | External checks every 1 min on storefront page, public API and dashboard (NFR-AVAIL-001); monthly availability computed from these |

## 2. Alerts (proposed thresholds)

| Category | Condition | Severity | Channel |
|---|---|---|---|
| Availability | External check failing 3 consecutive minutes | Critical | On-call (email/Telegram ops chat/phone per OI-041) |
| Error rate | 5xx > 2% over 5 min (min 50 requests) | High | On-call |
| Latency | p95 > NFR target × 1.5 for 10 min on catalog or checkout | Medium | Ops |
| Checkout success | < 99% over 1 h with ≥ 20 attempts (KPI-007) | High | Ops |
| Database | Unreachable 1 min; pool pending > 0 for 2 min; deadlocks > 5/10 min | Critical/High | On-call |
| Outbox | Oldest PENDING > 2 min; FAILED > 0 | High / Medium | Ops |
| Notifications | Provider-accepted within 5 min < 99% over 1 h (RD-D07) | High | Ops |
| Payment reconciliation | Any escalated case older than 24 h; backlog > 20 (proposed) | Medium | Ops + seller notification |
| Inventory | Integrity mismatch > 0 | High | Ops |
| Jobs | Job failure or no successful run within 2× schedule | High | Ops |
| Storage | Upload failure rate > 5% over 15 min | Medium | Ops |
| Backups | Backup or WAL archiving failure; restore test overdue | Critical | On-call |
| Security | Spike in failed logins (> 50/5 min), webhook secret failures > 5/5 min, admin MFA failures > 5/15 min | High | Security owner |
| Certificates | TLS expiry < 14 days | Medium | Ops |

## 3. Service targets preserved

Availability 99.5% monthly (RD-D05), checkout success ≥ 99% (KPI-007), notification acceptance ≥ 99% within 5 min (RD-D07), latency targets (RD-D01), RPO 1 h / RTO 4 h (RD-D06). None demonstrated.

## 4. Operational runbook specifications

Each runbook will be written as a checklist before pilot (G-10, NFR-BDR-005) with: detection, impact assessment, immediate actions, communication, recovery, verification, post-incident review.

| Runbook | Detection | Key actions | Verification |
|---|---|---|---|
| Database unavailable | Readiness failing; DB alert | Confirm provider status; fail over/restore per TD-027; enable maintenance page (SCR-SHR-005) | Health green; post-recovery reconciliation (NFR-BDR-006) |
| Telegram unavailable | Notification failures; 5xx/timeouts from Bot API | Confirm via Telegram status channels; let outbox retry; inform sellers via dashboard banner | Backlog drains; acceptance rate recovers |
| Email unavailable | Email send failures | Queue retries; switch provider credentials if prolonged (pre-approved secondary optional) | Pending security emails delivered |
| Object storage unavailable | Upload/presign failures | Browsing continues with placeholders; disable evidence upload with clear message | Uploads succeed |
| Notification backlog | Outbox/notification age alerts | Check worker health, provider 429s, poison events; scale worker | Age < 2 min |
| Payment reconciliation backlog | Escalation alerts | Contact sellers; apply OI-051 procedure once approved | Backlog reduced |
| Inventory discrepancy | Integrity mismatch | Freeze affected SKU adjustments; compare ledger; correct with audited movement | Next check clean |
| Suspected account takeover | Security alerts, seller report | Lockdown account (SM-01b), revoke sessions, review payment config changes, notify seller | Resolution procedure FR-ADMIN-019 |
| Cross-tenant security incident | Report or detection | Contain (disable affected endpoint via feature flag), preserve evidence (audit, logs), assess scope, legal advice on notification, fix and regression test | KPI-010 incident recorded |
| Failed deployment | Health check failure after deploy | Automatic rollback to previous image; migrations are backward compatible (IMP-006) | Smoke tests pass |
| Backup failure | Backup alert | Re-run; check credentials/space; escalate if > 1 h RPO at risk | Successful backup + checksum |

## 5. Operations roles

Owner-only MVP has no staff roles in the product; operations are performed by the product team. On-call coverage and support hours depend on OI-041 (RD-E10 proposed Monday–Saturday 08:00–18:00 Cambodia time with automated critical alerts outside hours).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
