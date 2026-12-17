# TeleCart — Event and Notification Architecture

| Attribute | Value |
|---|---|
| Document ID | TD-022 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Design the transactional outbox, consumers, notification delivery and background-job coordination. |
| Related documents | [Notification Workflow](../02-workflows/NOTIFICATION_WORKFLOW.md), [State Machines SM-11](../02-workflows/STATE_MACHINES.md), [Telegram Integration](TELEGRAM_INTEGRATION_ARCHITECTURE.md), [Backend Architecture §10](BACKEND_ARCHITECTURE.md#10-background-processing) |
| Source references | PROMPT-005 §30, §31; RD-D07, FR-NOTIF-016 to FR-NOTIF-023 |

---

## 1. Outbox design (ADR-019)

```mermaid
flowchart LR
    CMD[Application service] -->|same transaction| BIZ[(business rows)]
    CMD -->|same transaction| OB[(outbox_event PENDING)]
    REL[Outbox relay\nworker, 1 s poll] -->|claim FOR UPDATE SKIP LOCKED| OB
    REL --> C1[Notification consumer]
    REL --> C2[KPI consumer]
    REL --> C3[Image processing consumer]
    REL --> C4[Admin escalation consumer]
    C1 --> NT[(notification rows)]
    SND[Notification sender] --> NT
    SND --> TG[[Telegram]]
    SND --> EM[[Email provider]]
```

| Aspect | Design |
|---|---|
| Creation | `OutboxWriter.append()` inserts in the caller's transaction; rollback removes the event (no ghost notifications) |
| Envelope | `id` (event id, UUIDv7), `event_type`, `event_version`, `aggregate_type`, `aggregate_id`, `store_id` (tenant scope), `order_mode` (LIVE/TEST), `occurred_at`, `correlation_id`, `causation_id` (id of the event or command that caused it, where useful), `payload` (ids and minimal facts; no secrets; minimal PII) |
| Claiming | `UPDATE outbox_event SET status='PROCESSING', claimed_by=:worker, claimed_until=now()+interval '60 s', attempts=attempts+1 WHERE id IN (SELECT id FROM outbox_event WHERE (status = 'PENDING' OR (status = 'PROCESSING' AND claimed_until < now())) AND next_attempt_at <= now() ORDER BY occurred_at FOR UPDATE SKIP LOCKED LIMIT 50) RETURNING …` |
| Concurrent workers | SKIP LOCKED ensures disjoint batches; expired claims are reclaimed (crash recovery, SM-11) |
| Ordering | Per aggregate: the relay does not dispatch an event while an earlier event of the same `aggregate_id` is PENDING/PROCESSING (checked in the claim query with `NOT EXISTS` on older unfinished events). Global ordering is not required |
| Delivery semantics | At-least-once to consumers; consumers are idempotent; **exactly-once across external systems is not promised** |
| Retry | Exponential backoff with jitter: 1 s, 5 s, 30 s, 2 min, 10 min, 1 h; max 8 attempts (proposed) then `FAILED` |
| Terminal failure | `FAILED` with sanitized `last_error`; alert; visible in admin operations (`listFailedOutboxEvents`); manual `retryOutboxEvent` (MFA, audit) |
| Monitoring | Backlog size and age, failures per type, relay lag (TD-026) |
| Retention | DONE purged after 14 days; FAILED kept 90 days (proposed) |

## 2. Consumers and idempotency

| Consumer | Idempotency mechanism |
|---|---|
| Notification fan-out | Unique `(event_id, recipient_type, recipient_id, channel)` on `notification` |
| KPI recorder | Unique `(event_id)` stored in `kpi_event.attributes` key or a dedicated column (implementation choice); LIVE only (CHECK) |
| Image processing | Keyed by `media_id`; status-conditional |
| Admin escalation views | Read models recomputed from source tables |
| Security email | Notification uniqueness as above |

## 3. Notification model

| Topic | Design |
|---|---|
| Channels | Telegram (primary), email (recovery, security and P1 verification copies, RD-D13), dashboard feed (every seller notification; fallback, FR-NOTIF-018) |
| Templates | 16 bot templates (Telegram Bot Experience) + email templates; server-side km/en bundles; store label in every seller message (FR-NOTIF-004) |
| Recipient resolution | Seller: active `bot_link` → TELEGRAM, always DASHBOARD; customer: Telegram user id when permitted (OI-007) else SUPPRESSED (Mini App shows status) |
| Test orders | Events carry `order_mode`; fan-out creates seller DASHBOARD/TELEGRAM notifications labelled **Test**; customer notifications are never created (DB CHECK) |
| Failure isolation | Notification failures never roll back or alter business state (INV-033) |
| Reliability target | ≥ 99% of eligible notifications provider-accepted within 5 minutes (RD-D07), measured from `outbox_event.occurred_at` to `notification.accepted_at`, excluding provider outages; **not demonstrated** |
| Sender | Separate loop claiming due `notification` rows with SKIP LOCKED; per-chat 1 msg/s and global throttle (TD-020 §7) |

## 4. Event catalog and ordering

See [Domain Model §5](DOMAIN_MODEL.md#5-domain-events). Events requiring per-aggregate ordering: all `ordering.*`, `payment.*`, `fulfillment.*`, `aftersales.*` for the same order (customer-visible sequence). Store and security events require per-aggregate ordering for messages only. Image, KPI and low-stock events do not.

## 5. Background job coordination

Jobs are described in [Backend Architecture §10](BACKEND_ARCHITECTURE.md#10-background-processing). Coordination rules:

1. Singleton jobs (integrity check, retention, cleanup) use ShedLock with a lock-at-most duration.
2. Item jobs (deadlines, outbox, notifications) claim items with SKIP LOCKED and may run on several workers.
3. Every item is processed in its own transaction with its tenant context; failures of one item do not stop others.
4. Jobs use database time; they never act before a deadline; repeated runs are harmless (state-conditional updates).
5. Each run writes `job_run` (status, counts) and metrics; failures alert.
6. **Disabled by design**: automatic cancellation-request withdrawal (RD-G04, configuration empty) and automatic cancellation of uncollected pickup orders (RD-G01 approves seller cancellation only).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
