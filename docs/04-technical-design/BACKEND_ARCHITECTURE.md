# TeleCart — Backend Architecture

| Attribute | Value |
|---|---|
| Document ID | TD-007 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Define backend code organization, layer responsibilities and cross-cutting mechanisms. |
| Related documents | [Module Architecture](MODULE_ARCHITECTURE.md), [API Design Standard](API_DESIGN_STANDARD.md), [Data Integrity and Concurrency](DATA_INTEGRITY_AND_CONCURRENCY.md), [Development Standards](../05-implementation-planning/DEVELOPMENT_STANDARDS.md) |
| Source references | PROMPT-005 §15, §31 |

---

No Java source is created by this task. Package and class names below are conventions for PROMPT-006 onward.

## 1. Package structure (package by module, layered inside)

```
backend/src/main/java/com/telecart/
├── TeleCartApplication.java
├── platform/            # shared kernel (Money, Clock, TenantContext, problems, idempotency, storage, outbox writer)
├── audit/
├── identity/
│   ├── api/             # public interfaces + DTOs other modules may use
│   ├── web/             # controllers, request/response DTOs, mappers (HTTP only)
│   ├── application/     # use-case services, @Transactional boundaries, authorization checks
│   ├── domain/          # entities, value objects, state machines, domain services (no Spring web/JPA annotations except mapping)
│   └── infrastructure/  # JPA entities/repositories, JdbcClient queries, adapters (Telegram, email, S3)
├── seller/ … store/ … catalog/ … inventory/ … cart/ … ordering/ … payment/
├── fulfillment/ … aftersales/ … notification/ … telegram/ … reporting/ … administration/
```

Package-by-feature keeps each module cohesive; the four inner packages separate concerns without generic base classes. A module that needs no `domain` logic (for example `audit`) omits the package.

## 2. Layer responsibilities

| Layer | Responsibilities | Must not |
|---|---|---|
| `web` (controllers) | Map HTTP ↔ command/query; bind `Idempotency-Key`, `If-Match`; validate DTO shape (Bean Validation); call one application service method; map results to response DTOs | Contain business rules; open transactions; access repositories |
| Request/response DTOs | Java records per operation, named after the OpenAPI schema; explicit field lists (no entity exposure, prevents mass assignment) | Reuse JPA entities; accept unknown fields (`FAIL_ON_UNKNOWN_PROPERTIES` on) |
| `application` | Use-case orchestration; `@Transactional` boundary; resource-level authorization (`requireOwnedStore`, actor state); idempotency guard; locking order; audit record; outbox event; returns domain result | Call providers over the network inside a transaction |
| `domain` | Entities, value objects, state machines (`OrderStateMachine`), invariants, calculations | Depend on Spring web, HTTP or provider SDKs |
| `infrastructure` | JPA repositories (simple aggregates), `JdbcClient` for conditional updates and locks, provider adapters, mappers | Expose JPA entities outside the module |

## 3. Validation

1. **Syntactic** (DTO): types, lengths, formats, enum values, decimal pattern of money — Bean Validation; failure → `422 VALIDATION_FAILED` with field errors.
2. **Semantic** (application/domain): state preconditions, ownership, quotas, deadlines, currency equality — failure → business problem codes (`409`, `403`).
3. **Database** constraints are the final guard; a constraint violation that escapes the application checks maps to `409 INVALID_STATE_TRANSITION` or `500` with an alert (it indicates a bug).

## 4. Transaction management

- Boundaries live on application service methods (`@Transactional(isolation = READ_COMMITTED)`), never on controllers or repositories.
- Transactions begin by setting the tenant context (`set_config('app.store_id', …, true)`, `app.scope`) — see TD-017 §6.
- Commands lock the aggregate root first (order or store), then touch child rows in a fixed order (TD-013 §3).
- No remote call (Telegram, email, storage upload) inside a transaction; uploads are written to storage **before** the transaction and attached inside it (orphan cleanup handles failures, TD-023).
- Read-only queries use `@Transactional(readOnly = true)`; exports use `REPEATABLE READ` read-only snapshots.
- Deadlock (`40P01`) and serialization (`40001`) failures are retried up to 3 times with jitter by an `@Retryable`-style wrapper **outside** the transaction; commands are idempotent so retries are safe.
- Statement timeout 5 s and lock timeout 2 s for web transactions (proposed); jobs use their own limits.

## 5. Error mapping

A single `@RestControllerAdvice` maps exceptions to RFC 9457 problems (TD-014 §6): `BusinessRuleViolation(code, currentState)` → 409/403/422 per code catalog; `AccessDenied` → 403 (or 404 for cross-tenant access, TD-017 §5); `OptimisticLockException` → 412; validation → 422; unknown → 500 with correlation ID only (no stack traces, no SQL). Error codes are stable strings listed in the OpenAPI `x-telecart.errorCodes`.

## 6. Authorization enforcement

- URL-level rules in Spring Security distinguish realms (`/api/v1/public/**` anonymous, `/customer/**` customer bearer, `/seller/**` seller session, `/admin/**` admin session with MFA, `/integrations/telegram/**` webhook secret).
- **Object-level authorization in application services**: every store-scoped command starts with `store.api.StoreAccess.requireOwnedStore(actor, storeId, Capability.X)` which checks ownership, seller restriction (RD-B06, RD-G06), store lifecycle permissions and recent authentication when required; customer commands check `order.customer_id = actor`.
- Method security annotations are used only as a secondary declaration; the capability matrix in TD-017 is the source.

## 7. Audit generation

Application services call `AuditRecorder.record(action, target, outcome, reason)` for every operation listed in Business Policies §18 and every `Audit` flag in the API catalog. Refused sensitive attempts (for example closure without re-authentication) are audited with outcome `REFUSED` in a separate short transaction so that the refusal is recorded even though the command rolls back.

## 8. Domain event publication

`OutboxWriter.append(event)` inserts into `outbox_event` in the current transaction. Events carry ids and minimal data; consumers re-read what they need. No in-memory `ApplicationEventPublisher` is used for cross-module side effects (they would be lost on crash).

## 9. Configuration

- Typed `@ConfigurationProperties` classes per module, validated at startup (`@Validated`); production profile fails fast on missing secrets (IMP-004 §4).
- Business settings that administrators may change (limits, deadline bounds, feature flags, rate limits) live in `platform_setting` with per-key JSON schema validation and cache invalidation on change (NFR-MAINT-005).
- Profiles: `local`, `test`, `staging`, `production`; roles `web`, `worker` (both enabled in the pilot single process).

## 10. Background processing

| Job | Owner module | Schedule (proposed) | Selection | Effect | Idempotency |
|---|---|---|---|---|---|
| Outbox relay | platform | every 1 s | `outbox_event` PENDING/expired PROCESSING, `FOR UPDATE SKIP LOCKED LIMIT 50` | Dispatch to consumers | Consumer unique keys |
| Notification sender | notification | every 2 s | due `notification` rows | Telegram/email send, SM-11 | Unique (event, recipient, channel); never resend after accepted |
| Confirmation expiry | ordering | every 30 s | `status='PENDING_CONFIRMATION' AND confirmation_deadline <= now()` | Order → Expired, release reservations | Conditional on status |
| Payment deadline | payment | every 30 s | payment in Awaiting payment / Pending verification / Verification failed and `payment_deadline <= now()` | → Reconciliation required; reservations → hold; case opened | Conditional on status; **Mismatch reconciliation excluded** (RD-G09) |
| Mismatch deadline marker | payment | every 30 s | Mismatch reconciliation and `payment_deadline <= now()` and reservations Active | Reservations → Reconciliation hold; case window set; **no expiry** | Conditional |
| Reconciliation window end | payment | every 60 s | open case with `window_ends_at <= now()` | DEADLINE case without evidence → Expired + release; with evidence → Escalated; MISMATCH → escalation flag only | Conditional on case status and `escalated_at IS NULL` |
| Pickup collection deadline | fulfillment | none | — | No automatic action (RD-G01); deadline only enables the seller action and an informational seller notification at the deadline (proposed) | — |
| Session cleanup | identity | hourly | expired/revoked sessions, tokens, init-data receipts | Delete | Naturally idempotent |
| Cart expiry | cart | daily | `expires_at <= now()` | Delete carts | Idempotent |
| Image processing | catalog | on event | `product_media` PROCESSING | Derivatives | Keyed by media id |
| Import validation/apply (P1) | catalog | on request | `catalog_import` | Validate/apply | Status-conditional |
| Export generation (P1) | reporting | on request | `export_job` QUEUED | File | Status-conditional |
| Inventory integrity check | inventory | daily 02:00 Asia/Phnom_Penh | all LIVE SKUs per store | Store mismatches, alert | Read-only |
| Orphan object cleanup | platform | daily | `stored_object` PENDING > 24 h, DELETED due | Delete objects | Idempotent |
| Retention | administration | daily | per category, respecting legal holds | Delete/anonymize — **disabled for destructive categories until OI-008 approval** | Idempotent |
| Overdue refund escalation | aftersales | hourly | refunds past provisional targets | Admin visibility/case (SM-10 Required → Escalated) | Conditional |

All deadline comparisons use the database clock (`now()`), never the application clock, and jobs never act before a deadline. Every job sets `app.scope='platform'` only for the selection query and processes each item in its own transaction with that item's `store_id` as tenant context.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
