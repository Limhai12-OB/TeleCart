# TeleCart — Architecture Decision Records

| Attribute | Value |
|---|---|
| Document ID | TD-004 |
| Version | 1.6.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-23 |
| Purpose | Record architecture decisions, their alternatives and consequences, and the consolidated register of unresolved technical and owner decisions. |
| Related documents | [System Architecture](SYSTEM_ARCHITECTURE.md), [Technology Stack](TECHNOLOGY_STACK.md), [Technical Design Validation](TECHNICAL_DESIGN_VALIDATION.md) |
| Source references | PROMPT-005 §11, §48 |

---

> **Status (updated 2026-12-18):** ADR-001 to ADR-010 were adopted for implementation by product owner direction in PROMPT-006 and implemented in IM0. ADR-011 to ADR-014 were adopted for implementation by Checkpoint I (PROMPT-007) and implemented in IM1, with the refinements recorded in each ADR. ADR-028 was reviewed in IM1 and **remains Proposed** (OI-036 partially resolved). **ADR-015 to ADR-030 remain Proposed.** Original note:
>
> **Status of every ADR: Proposed.** None is approved by the technical owner or the product owner. Where an ADR implements an approved constraint (RD-D03, RD-D04, RD-D11) that constraint is named; the specific design remains proposed.

## 1. Index

| ADR | Title | Status |
|---|---|---|
| [ADR-001](#adr-001--modular-monolith-instead-of-microservices) | Modular monolith instead of microservices | **Adopted for implementation (IM0)** |
| [ADR-002](#adr-002--backend-module-organization-and-build) | Backend module organization and build | **Adopted for implementation (IM0)** |
| [ADR-003](#adr-003--frontend-application-organization) | Frontend application organization | **Adopted for implementation (IM0)** |
| [ADR-004](#adr-004--monorepo) | Monorepo | **Adopted for implementation (IM0)** |
| [ADR-005](#adr-005--postgresql-as-the-only-system-of-record) | PostgreSQL as the only system of record | **Adopted for implementation (IM0)** |
| [ADR-006](#adr-006--tenant-isolation-strategy) | Tenant isolation strategy | **Adopted for implementation (IM0)** |
| [ADR-007](#adr-007--postgresql-row-level-security-as-defense-in-depth) | PostgreSQL Row-Level Security as defense in depth | **Adopted for implementation (IM0)** |
| [ADR-008](#adr-008--identifier-strategy) | Identifier strategy | **Adopted for implementation (IM0)** |
| [ADR-009](#adr-009--monetary-representation) | Monetary representation | **Adopted for implementation (IM0)** |
| [ADR-010](#adr-010--database-migration-strategy) | Database migration strategy | **Adopted for implementation (IM0)** |
| [ADR-011](#adr-011--session-and-authentication-architecture) | Session and authentication architecture | **Adopted for implementation (IM1)** |
| [ADR-012](#adr-012--remembered-device-design) | Remembered-device design | **Adopted for implementation (IM1)** |
| [ADR-013](#adr-013--administrator-mfa) | Administrator MFA | **Adopted for implementation (IM1)** |
| [ADR-014](#adr-014--telegram-identity-validation) | Telegram identity validation | **Adopted for implementation (IM1)** |
| [ADR-015](#adr-015--api-versioning) | API versioning | Proposed |
| [ADR-016](#adr-016--transaction-management) | Transaction management | Proposed |
| [ADR-017](#adr-017--inventory-concurrency) | Inventory concurrency | Proposed |
| [ADR-018](#adr-018--idempotency) | Idempotency | Proposed |
| [ADR-019](#adr-019--transactional-outbox-without-broker) | Transactional outbox without broker | Proposed |
| [ADR-020](#adr-020--background-processing) | Background processing | Proposed |
| [ADR-021](#adr-021--object-storage-layout) | Object storage layout | Proposed |
| [ADR-022](#adr-022--test-order-isolation) | Test-order isolation | Proposed |
| [ADR-023](#adr-023--redis-adoption) | Redis adoption | Proposed |
| [ADR-024](#adr-024--observability) | Observability | Proposed |
| [ADR-025](#adr-025--deployment-topology) | Deployment topology | Proposed |
| [ADR-026](#adr-026--backup-and-recovery) | Backup and recovery | Proposed |
| [ADR-027](#adr-027--localization-architecture) | Localization architecture | Proposed |
| [ADR-028](#adr-028--security-configuration-baseline) | Security configuration baseline | Proposed — reviewed in IM1 |
| [ADR-029](#adr-029--reporting-strategy) | Reporting strategy | Proposed |
| [ADR-030](#adr-030--cancellation-request-system-withdrawal-mechanism) | Cancellation-request system withdrawal mechanism | Proposed |

## ADR-001 — Modular monolith instead of microservices

| Field | Value |
|---|---|
| Status | Adopted for implementation by product owner direction (PROMPT-006, 2026-12-18); implemented in IM0 |
| Context | Small team, pilot scale (20 checkouts/min), strong consistency needs across order, payment and inventory. |
| Decision drivers | Consistency; cost; simplicity; RD-D03; NFR-SCAL-005 |
| Alternatives | Microservices; modular monolith; layered monolith |
| Proposed decision | One Spring Boot deployable with enforced module boundaries (16 modules) |
| Consequences | Local ACID transactions; one deployment; lower cost |
| Risks | Boundary erosion over time |
| Mitigations | Spring Modulith verification and ArchUnit rules in CI |
| Dependencies | — |
| Reversal or migration | Modules can be extracted later along event boundaries if measured need appears |
| Related requirements | NFR-SCAL-005, NFR-MAINT-001 |
| Validation criteria | Module verification test passes; no cyclic dependency |

## ADR-002 — Backend module organization and build

| Field | Value |
|---|---|
| Status | Adopted for implementation by product owner direction (PROMPT-006, 2026-12-18); implemented in IM0 |
| Context | Requirements span 21 FR domains; modules must map to domains (NFR-MAINT-001). |
| Decision drivers | Cohesion; testability; agent-friendly structure |
| Alternatives | Package by layer; package by feature with internal layers; Maven multi-module |
| Proposed decision | Single Maven module, package-by-module (`com.telecart.<module>`) with `api`/`application`/`domain`/`infrastructure` sub-packages; Spring Modulith verifies dependencies |
| Consequences | Fast builds; simple tooling |
| Risks | Packages are not compile-time isolated |
| Mitigations | Modulith `verify()`; ArchUnit forbids cross-module `internal` access |
| Dependencies | ADR-001 |
| Reversal or migration | Promote a module to a Maven module if build times grow |
| Related requirements | NFR-MAINT-001 |
| Validation criteria | Architecture tests in CI |

## ADR-003 — Frontend application organization

| Field | Value |
|---|---|
| Status | Adopted for implementation by product owner direction (PROMPT-006, 2026-12-18); implemented in IM0 |
| Context | Three audiences with different security, bundle and deployment needs. |
| Decision drivers | Admin isolation; Mini App bundle size; shared design system |
| Alternatives | One SPA with role routes; three apps in one workspace; separate repositories |
| Proposed decision | Three Vite apps (customer, seller, admin) in one pnpm workspace with shared packages (ui, api-client, i18n, tokens); admin served on its own origin |
| Consequences | Admin code never shipped to sellers/customers; independent builds |
| Risks | Duplicate routing boilerplate |
| Mitigations | Shared packages; templates |
| Dependencies | ADR-004 |
| Reversal or migration | Merge seller and admin later is not recommended |
| Related requirements | FR-ADMIN-013, NFR-PERF-001 |
| Validation criteria | Bundle analysis shows no admin code in other bundles |

## ADR-004 — Monorepo

| Field | Value |
|---|---|
| Status | Adopted for implementation by product owner direction (PROMPT-006, 2026-12-18); implemented in IM0 |
| Context | Contracts, migrations, frontends and backend change together. |
| Decision drivers | Atomic changes; traceability with docs |
| Alternatives | Multiple repositories; monorepo |
| Proposed decision | One repository: `backend/`, `frontend/`, `infrastructure/`, `docs/` |
| Consequences | Single PR for API + client + docs |
| Risks | Larger CI; path filters needed |
| Mitigations | Path-filtered workflows |
| Dependencies | — |
| Reversal or migration | Split repositories later with history filtering |
| Related requirements | NFR-MAINT-002 |
| Validation criteria | CI path filters exercised |

## ADR-005 — PostgreSQL as the only system of record

| Field | Value |
|---|---|
| Status | Adopted for implementation by product owner direction (PROMPT-006, 2026-12-18); implemented in IM0 |
| Context | Approved direction; needs transactions, constraints, JSON, search. |
| Decision drivers | RD-D03, RD-D04; integrity |
| Alternatives | PostgreSQL; MySQL; document DB |
| Proposed decision | PostgreSQL 18; outbox, sessions, idempotency and audit in the same database |
| Consequences | One transactional boundary; fewer components |
| Risks | DB is a SPOF and a scaling bottleneck |
| Mitigations | PITR; managed HA option; read replica and partitioning options |
| Dependencies | ADR-025, ADR-026 |
| Reversal or migration | Move cold history to partitions; add replica for reporting |
| Related requirements | NFR-REL-001, RD-D04 |
| Validation criteria | Restore and load tests |

## ADR-006 — Tenant isolation strategy

| Field | Value |
|---|---|
| Status | Adopted for implementation by product owner direction (PROMPT-006, 2026-12-18); implemented in IM0 |
| Context | Shared schema with strict store isolation (RD-D04); zero leakage (KPI-010). |
| Decision drivers | Isolation; cost; scalability |
| Alternatives | Database per tenant; schema per tenant; shared schema with tenant key |
| Proposed decision | Shared schema; `store_id` on all tenant rows; composite `(store_id, id)` foreign keys; tenant resolved from authenticated context and verified ownership; RLS as defense in depth (ADR-007) |
| Consequences | Cross-store references impossible at the DB level; per-store indexes |
| Risks | Every query must carry the tenant key |
| Mitigations | Repository conventions, RLS, isolation test suite per resource |
| Dependencies | ADR-007 |
| Reversal or migration | Schema-per-tenant migration would be costly; not foreseen |
| Related requirements | NFR-SEC-003, NFR-SEC-016, INV-025 to INV-030 |
| Validation criteria | Isolation tests for every tenant resource |

## ADR-007 — PostgreSQL Row-Level Security as defense in depth

| Field | Value |
|---|---|
| Status | Adopted for implementation by product owner direction (PROMPT-006, 2026-12-18); implemented in IM0 |
| Context | NFR-SEC-017 requires an RLS evaluation. |
| Decision drivers | Fail-closed safety net; pooling compatibility |
| Alternatives | No RLS; RLS on all tenant tables; RLS on sensitive tables only |
| Proposed decision | Enable and FORCE RLS on all tenant tables; policies read transaction-local settings `app.store_id` / `app.scope` set with `set_config(..., true)` at transaction start; app role is not table owner and has no BYPASSRLS; platform-scope jobs set `app.scope='platform'` explicitly; missing settings yield no rows |
| Consequences | Bugs that forget a tenant filter return nothing instead of another store's data |
| Risks | Performance overhead; complexity in jobs and admin queries; risk of false confidence |
| Mitigations | Spike in IM1 with benchmarks; application-layer checks remain mandatory; tests run with RLS on |
| Dependencies | ADR-006, ADR-016 |
| Reversal or migration | Policies can be disabled per table without data changes |
| Related requirements | NFR-SEC-017, KPI-010 |
| Validation criteria | IM1 spike: policy tests (fail-closed without context), p95 overhead < 10% (proposed) |

## ADR-008 — Identifier strategy

| Field | Value |
|---|---|
| Status | Adopted for implementation by product owner direction (PROMPT-006, 2026-12-18); implemented in IM0 |
| Context | Need non-enumerable public IDs, sortable keys, store-scoped references. |
| Decision drivers | Security; index locality; UX |
| Alternatives | Bigint sequences; UUIDv4; UUIDv7; ULID |
| Proposed decision | UUIDv7 primary keys generated in the application; random human order reference per store (e.g. `TC-7K3M9QX2`, Crockford base32, unique per store); slugs for stores; external IDs (Telegram) stored in typed columns |
| Consequences | No enumeration; time-ordered B-tree inserts |
| Risks | UUID width; references are guessable only by brute force |
| Mitigations | Authorization never relies on secrecy of IDs |
| Dependencies | — |
| Reversal or migration | — |
| Related requirements | FR-ORDER-002, FR-STORE-003 |
| Validation criteria | Uniqueness constraints; IDOR tests |

## ADR-009 — Monetary representation

| Field | Value |
|---|---|
| Status | Adopted for implementation by product owner direction (PROMPT-006, 2026-12-18); implemented in IM0 |
| Context | USD 2 decimals, KHR whole riel, exact arithmetic (DR-031). |
| Decision drivers | Exactness; simplicity; API clarity |
| Alternatives | Integer minor units; NUMERIC; floating point (rejected) |
| Proposed decision | `numeric(14,2)` + `char(3)` currency in DB; `Money(BigDecimal, Currency)` value object; API sends amount as decimal string; CHECK that KHR amounts are whole; no automatic conversion |
| Consequences | Readable SQL and reports; exact |
| Risks | Must enforce scale per currency |
| Mitigations | Value object validates scale; DB checks |
| Dependencies | — |
| Reversal or migration | Changing to minor units is a migration |
| Related requirements | DR-031, FR-PRICE-007 |
| Validation criteria | Unit tests for rounding; DB check tests |

## ADR-010 — Database migration strategy

| Field | Value |
|---|---|
| Status | Adopted for implementation by product owner direction (PROMPT-006, 2026-12-18); implemented in IM0 |
| Context | Schema evolves through milestones; zero-downtime preferred. |
| Decision drivers | Safety; reviewability |
| Alternatives | Flyway; Liquibase; Hibernate auto-DDL (rejected) |
| Proposed decision | Flyway versioned SQL; expand–migrate–contract; migrations run by a dedicated job with the owner role before app rollout |
| Consequences | Plain reviewed SQL |
| Risks | Long locks on big tables |
| Mitigations | Lock timeouts; concurrent index builds; migration review checklist |
| Dependencies | ADR-005 |
| Reversal or migration | Forward-fix only; restore for disasters |
| Related requirements | NFR-MAINT-008 |
| Validation criteria | CI applies all migrations to an empty DB and to the previous release's DB |

## ADR-011 — Session and authentication architecture

| Field | Value |
|---|---|
| Status | **Adopted for implementation (IM1)** — Checkpoint I1 |
| Context | Three realms; no requirement for JWT; idle lock must be server-enforced. |
| Decision drivers | Revocability; simplicity; XSS resistance |
| Alternatives | JWT access/refresh; server-side sessions; hybrid |
| Proposed decision | Opaque server-side sessions stored in PostgreSQL for sellers and admins (HttpOnly Secure SameSite=Strict `__Host-` cookies + CSRF token); opaque bearer tokens kept in memory for the Mini App; no JWT |
| Consequences | Immediate revocation; idle tracking; no token in storage |
| Risks | DB read per request |
| Mitigations | Session row cached per request; index on hash |
| Dependencies | ADR-012 |
| Reversal or migration | Could add a short-lived cache if needed |
| Related requirements | FR-AUTH-007, NFR-SEC-005 |
| Validation criteria | Session tests incl. revocation and fixation |
| Implementation (IM1) | `auth_session` rows resolved on every request (no cache); secrets rotated at login, unlock and MFA completion; seller absolute session 24 h (I5) instead of the 12 h proposal; credential version invalidates sessions after password change/reset; signed double-submit CSRF token (HMAC) kept by the SPA in memory; local cookie names without `__Host-` (enforced in non-local environments) |

## ADR-012 — Remembered-device design

| Field | Value |
|---|---|
| Status | **Adopted for implementation (IM1)** — Checkpoint I2 |
| Context | RD-G08: idle lock applies during 30-day remembered login. |
| Decision drivers | Security; convenience |
| Alternatives | Long-lived session cookie; separate device token |
| Proposed decision | Two secrets: session cookie (active auth) and remembered-device cookie (identifies a locked session only, cannot authorize API calls); unlock requires password and rotates the session secret; absolute expiry 30 days |
| Consequences | Remembered login never bypasses the idle lock |
| Risks | Users re-enter password frequently |
| Mitigations | Clear lock screen UX (SCR-SHR-001) |
| Dependencies | ADR-011 |
| Reversal or migration | — |
| Related requirements | FR-AUTH-007, RD-G08 |
| Validation criteria | Idle-lock bypass tests |
| Implementation (IM1) | Separate `remembered_device` table (device lifetime 30 days ≠ session lifetime 24 h); device cookie accepted only by `getSellerSession` and `unlockSellerSession`; unlock always requires the password and rotates the device secret; password change/reset, logout and logout-everywhere revoke devices |

## ADR-013 — Administrator MFA

| Field | Value |
|---|---|
| Status | **Adopted for implementation (IM1)** — Checkpoint I3 |
| Context | RD-B10 requires mandatory MFA with authenticator apps. |
| Decision drivers | Strength; availability |
| Alternatives | SMS; TOTP; WebAuthn |
| Proposed decision | TOTP (RFC 6238) mandatory at every sign-in and for step-up on sensitive actions; enrolment only for provisioned accounts; recovery by another administrator with audit; WebAuthn as a later enhancement |
| Consequences | Meets RD-B10 |
| Risks | TOTP phishable; single-admin lockout risk |
| Mitigations | At least two active administrators before pilot (proposed); bootstrap procedure |
| Dependencies | ADR-011 |
| Reversal or migration | Add WebAuthn later |
| Related requirements | FR-ADMIN-013, NFR-SEC-015 |
| Validation criteria | MFA bypass tests |
| Implementation (IM1) | Provisioning by operator command only (`scripts/dev.sh provision-admin`, password from the terminal); PROVISIONED accounts get a 10-minute enrolment-only session; TOTP SHA-1/6 digits/30 s, current and one previous step, step reuse refused; 10 recovery codes (decision I3); regeneration requires MFA step-up. Recovery by another administrator and administrator management APIs are **not implemented** (deferred, OI-054) |

## ADR-014 — Telegram identity validation

| Field | Value |
|---|---|
| Status | **Adopted for implementation (IM1)** — Checkpoint I4 |
| Context | Server-side validation of init data (RD-B11, OI-029). |
| Decision drivers | Correctness; replay protection |
| Alternatives | Trust initDataUnsafe (rejected); HMAC validation; Ed25519 third-party validation |
| Proposed decision | Validate the raw `initData` with the bot-token HMAC method documented by Telegram; enforce `auth_date` freshness (≤ 5 min for session creation, proposed per RD-B11) and store a hash of accepted payloads for replay protection; customer session ≤ 24 h |
| Consequences | No trust in client identity |
| Risks | Bot token compromise breaks validation |
| Mitigations | Secret management; rotation runbook |
| Dependencies | TD-020 |
| Reversal or migration | Ed25519 validation can be added without schema change |
| Related requirements | FR-AUTH-006, IR-TG-004 |
| Validation criteria | Tests with tampered, expired and replayed payloads |
| Implementation (IM1) | HMAC validation of raw `initData` per the Telegram documentation (all received fields except `hash`, including `signature`, sorted, LF-joined); duplicate fields and oversized payloads rejected; replay key = SHA-256 of the canonical data-check-string and hash (encoding-independent); Ed25519 third-party validation not implemented; live Telegram client compatibility **not yet tested** (OI-052) |

## ADR-015 — API versioning

| Field | Value |
|---|---|
| Status | Proposed |
| Context | Three clients plus bot; contract-first design. |
| Decision drivers | Stability; simplicity |
| Alternatives | URI versioning; header versioning |
| Proposed decision | `/api/v1` URI prefix; additive changes within v1; breaking changes require v2 and a deprecation window |
| Consequences | Explicit |
| Risks | Path duplication at v2 |
| Mitigations | Deprecation headers |
| Dependencies | — |
| Reversal or migration | — |
| Related requirements | NFR-MAINT-002 |
| Validation criteria | Contract diff in CI |

## ADR-016 — Transaction management

| Field | Value |
|---|---|
| Status | Proposed |
| Context | Commercial operations must be atomic (NFR-REL-001). |
| Decision drivers | Correctness; deadlock avoidance |
| Alternatives | Distributed transactions; sagas; local transactions |
| Proposed decision | Application services own `@Transactional` boundaries at READ COMMITTED; aggregate row locks (`SELECT … FOR UPDATE`) on the order row for every order-related command; conditional UPDATEs for inventory; fixed lock order; bounded retries on deadlock/serialization errors |
| Consequences | Simple, consistent |
| Risks | Lock contention on hot rows |
| Mitigations | Short transactions; no network calls inside transactions |
| Dependencies | ADR-005 |
| Reversal or migration | — |
| Related requirements | NFR-REL-001, NFR-REL-007 |
| Validation criteria | Concurrency tests (TD-013 §12) |

## ADR-017 — Inventory concurrency

| Field | Value |
|---|---|
| Status | Proposed |
| Context | No overselling (KPI-009). |
| Decision drivers | Correctness; throughput |
| Alternatives | Optimistic version retries; pessimistic row lock; conditional UPDATE |
| Proposed decision | Conditional `UPDATE inventory_balance SET reserved = reserved + :q WHERE … AND on_hand - reserved >= :q`; zero rows → INSUFFICIENT_STOCK; SKUs processed in ascending `variant_id` order; CHECK constraints as last line of defense |
| Consequences | Lock held only for the statement and transaction |
| Risks | Hot SKU contention |
| Mitigations | Short checkout transaction |
| Dependencies | ADR-016 |
| Reversal or migration | — |
| Related requirements | FR-INV-004, NFR-PERF-007 |
| Validation criteria | 50 concurrent submissions for 10 units → exactly 10 orders |

## ADR-018 — Idempotency

| Field | Value |
|---|---|
| Status | Proposed |
| Context | Retries from mobile networks and bot callbacks (KPI-008). |
| Decision drivers | No duplicates; correct replays |
| Alternatives | Natural keys only; idempotency keys |
| Proposed decision | `Idempotency-Key` header on commands; `idempotency_record` inserted first in the same transaction; replay returns stored response; key reuse with different payload → 422; plus state-conditional transitions and unique partial indexes |
| Consequences | Duplicate orders and payments prevented |
| Risks | Storage growth |
| Mitigations | 24 h retention (proposed) |
| Dependencies | ADR-016 |
| Reversal or migration | — |
| Related requirements | FR-CHK-012, NFR-REL-002 |
| Validation criteria | Replay tests |

## ADR-019 — Transactional outbox without broker

| Field | Value |
|---|---|
| Status | Proposed |
| Context | Notifications must not roll back commerce (INV-033). |
| Decision drivers | Reliability; simplicity |
| Alternatives | Spring Modulith event registry; Kafka/RabbitMQ; outbox table |
| Proposed decision | Custom `outbox_event` table written in the business transaction; worker claims with `FOR UPDATE SKIP LOCKED`; at-least-once; idempotent consumers |
| Consequences | No broker to operate |
| Risks | Polling latency; table bloat |
| Mitigations | Index on next_attempt_at; purge DONE rows |
| Dependencies | ADR-005 |
| Reversal or migration | Relay to a broker later without changing producers |
| Related requirements | FR-NOTIF-023, RD-D07 |
| Validation criteria | Restart and duplicate-delivery tests |

## ADR-020 — Background processing

| Field | Value |
|---|---|
| Status | Proposed |
| Context | Deadlines, retries, imports, exports, retention. |
| Decision drivers | Reliability; single execution |
| Alternatives | Quartz; Spring @Scheduled + ShedLock; external scheduler |
| Proposed decision | Spring scheduling in the worker role; ShedLock for singleton jobs; per-item claiming with SKIP LOCKED; jobs are idempotent and deadline-based (never act early) |
| Consequences | Works with one or many instances |
| Risks | Clock skew between app and DB |
| Mitigations | Use database `now()` for all deadline comparisons |
| Dependencies | ADR-019 |
| Reversal or migration | Move to a dedicated worker deployment |
| Related requirements | NFR-REL-005, NFR-REL-006 |
| Validation criteria | Restart tests; timing tests |

## ADR-021 — Object storage layout

| Field | Value |
|---|---|
| Status | Proposed |
| Context | Public images vs sensitive evidence (RD-C09). |
| Decision drivers | Least exposure; cost |
| Alternatives | Single bucket with prefixes; separate buckets |
| Proposed decision | Separate buckets: `public-media` (re-encoded derivatives only) and `private` (originals, evidence, verification, imports, exports) with random keys; presigned GET ≤ 5 min after authorization; uploads proxied through the API for validation |
| Consequences | Sensitive files never public |
| Risks | API bandwidth for uploads |
| Mitigations | Size limits; streaming |
| Dependencies | TD-023 |
| Reversal or migration | Presigned PUT with post-upload validation later |
| Related requirements | NFR-SEC-007, IR-FILE-001, IR-FILE-002 |
| Validation criteria | Access tests: anonymous fetch of private object fails |

## ADR-022 — Test-order isolation

| Field | Value |
|---|---|
| Status | Proposed |
| Context | RD-F04 / OI-048. |
| Decision drivers | Safety; usability; low complexity |
| Alternatives | Execution-mode flag with isolated effects; sandbox stores; separate sandbox database |
| Proposed decision | `mode = TEST` on the order, immutable, enforced by CHECK/composite FKs: no balance changes, no movements, simulated payment only, no customer notifications, excluded from analytics/KPIs/exports; seller-only test identity |
| Consequences | Seller tests real configuration safely |
| Risks | Shares tables with live data |
| Mitigations | DB constraints + service guards + negative tests |
| Dependencies | TD-024 |
| Reversal or migration | Could move test orders to separate tables later |
| Related requirements | FR-GOV-005, FR-ORDER-019, INV-038 |
| Validation criteria | Negative test suite (TD-024 §8) |

## ADR-023 — Redis adoption

| Field | Value |
|---|---|
| Status | Proposed |
| Context | RD-D03 allows Redis where justified. |
| Decision drivers | Cost; necessity |
| Alternatives | Adopt now; defer |
| Proposed decision | Not adopted for the pilot: sessions, idempotency, rate-limit state (single instance) and caching handled by PostgreSQL/in-process |
| Consequences | One less component |
| Risks | In-process limits reset on restart; not shared across instances |
| Mitigations | Re-evaluate when >1 web instance |
| Dependencies | ADR-011 |
| Reversal or migration | Introduce Redis behind existing interfaces |
| Related requirements | NFR-SCAL-005 |
| Validation criteria | Load test shows no need |

## ADR-024 — Observability

| Field | Value |
|---|---|
| Status | Proposed |
| Context | RD-D12 monitoring scope. |
| Decision drivers | Low cost; actionable alerts |
| Alternatives | Full self-hosted stack; SaaS free tiers; hybrid |
| Proposed decision | JSON logs with correlation IDs; Micrometer Prometheus metrics; error tracking SaaS (scrubbed); external uptime checks; provider chosen under OI-035 |
| Consequences | Fast setup |
| Risks | Vendor limits on free tiers |
| Mitigations | Export-friendly formats |
| Dependencies | — |
| Reversal or migration | Swap providers via configuration |
| Related requirements | NFR-OBS-001 to NFR-OBS-008 |
| Validation criteria | Alert tests in staging |

## ADR-025 — Deployment topology

| Field | Value |
|---|---|
| Status | Proposed |
| Context | Affordable, recoverable, approved Docker/GitHub direction; Kubernetes deferred. |
| Decision drivers | Cost; RPO/RTO; simplicity |
| Alternatives | Single VPS; managed PaaS + managed DB; hybrid |
| Proposed decision | Pilot: one VM running Docker Compose (proxy + app) + managed PostgreSQL with PITR + S3-compatible storage + off-account backups (hybrid). Alternative: all-in-one VM with self-managed WAL archiving if cost requires |
| Consequences | Reduces DB operations risk |
| Risks | Single app host SPOF |
| Mitigations | Documented SPOFs; restore and rebuild runbooks |
| Dependencies | ADR-026 |
| Reversal or migration | Move to two app hosts + load balancer |
| Related requirements | RD-D05, RD-D11 |
| Validation criteria | Restore drill meets RTO; uptime monitoring |

## ADR-026 — Backup and recovery

| Field | Value |
|---|---|
| Status | Proposed |
| Context | RPO 1 h, RTO 4 h, daily full + hourly incremental, 30-day retention (RD-D06). |
| Decision drivers | Recoverability |
| Alternatives | Logical dumps only; PITR (base + WAL); provider snapshots only |
| Proposed decision | PITR: daily base backup + continuous WAL archiving (RPO typically minutes); nightly logical dump to separate storage; object storage versioning + daily replication; monthly restore tests |
| Consequences | Meets targets if operated |
| Risks | Untested backups are worthless |
| Mitigations | Restore before pilot and monthly; post-restore reconciliation (NFR-BDR-006) |
| Dependencies | ADR-025 |
| Reversal or migration | — |
| Related requirements | NFR-BDR-001 to NFR-BDR-006 |
| Validation criteria | Timed restore drill evidence |

## ADR-027 — Localization architecture

| Field | Value |
|---|---|
| Status | Proposed |
| Context | Khmer and English from launch (RD-C10). |
| Decision drivers | Completeness; fallback |
| Alternatives | Server-rendered text; client bundles |
| Proposed decision | UI strings in per-app i18next namespaces with ICU messages; server returns codes plus localized titles for problems and bot templates (server-side bundles); content stored as `{km,en}` JSON with fallback; dates stored UTC, displayed Asia/Phnom_Penh |
| Consequences | Consistent fallback |
| Risks | Khmer text review needed |
| Mitigations | CI check: 0 missing keys (NFR-USE-003) |
| Dependencies | — |
| Reversal or migration | — |
| Related requirements | FR-LOC-001 to FR-LOC-007 |
| Validation criteria | Missing-key check in CI |

## ADR-028 — Security configuration baseline

| Field | Value |
|---|---|
| Status | Proposed — reviewed in IM1 (2026-12-18); values implemented as configuration and reconciled in TD-018 §3; remaining owner decisions listed there (OI-036 partially resolved) |
| Context | OI-036 requires exact parameters. |
| Decision drivers | Defensible defaults |
| Alternatives | Ad hoc; OWASP-aligned baseline |
| Proposed decision | Argon2id password hashing; length-based password policy; CSRF tokens; strict CSP; HSTS; rate limits per RD-D08; recent re-authentication window 10 min (proposed); all values configuration (NFR-MAINT-005) |
| Consequences | Consistent defaults |
| Risks | Parameters unapproved |
| Mitigations | Owner/technical review (OI-036) |
| Dependencies | TD-018 |
| Reversal or migration | Values are configuration |
| Related requirements | NFR-SEC-001 to NFR-SEC-018 |
| Validation criteria | Security tests; review sign-off |

## ADR-029 — Reporting strategy

| Field | Value |
|---|---|
| Status | Proposed |
| Context | P1 analytics on live completed orders (RD-E04). |
| Decision drivers | Simplicity; correctness |
| Alternatives | Warehouse; materialized views; direct queries |
| Proposed decision | Direct indexed PostgreSQL queries over live orders per store and currency; add a daily aggregate table only if measured p95 exceeds targets |
| Consequences | No extra infrastructure |
| Risks | Heavy queries on primary |
| Mitigations | Limit periods; statement timeouts; replica later |
| Dependencies | ADR-005 |
| Reversal or migration | Add aggregates or replica |
| Related requirements | FR-ANLY-001 to FR-ANLY-008, RD-E04, RD-E05 |
| Validation criteria | Report correctness tests; load test |

## ADR-030 — Cancellation-request system withdrawal mechanism

| Field | Value |
|---|---|
| Status | Proposed |
| Context | RD-G04: mechanism designed, disabled until OD-025. |
| Decision drivers | Safety; extensibility |
| Alternatives | Hard-code candidate conditions; rule registry disabled by default |
| Proposed decision | Rule registry of named withdrawal conditions; enabled set read from configuration (empty by default); every withdrawal records reason, audit, notification and keeps history |
| Consequences | No unapproved behavior |
| Risks | Dead code until approval |
| Mitigations | Tests cover disabled-by-default behavior |
| Dependencies | TD-022 |
| Reversal or migration | Remove if owner rejects |
| Related requirements | FR-RET-021, RD-G04 |
| Validation criteria | Test: with empty configuration no request is withdrawn |

## ADR-031 — Anonymous store resolution through narrow definer functions

| Field | Value |
|---|---|
| Status | Adopted for implementation in IM2 (2026-12-18) — pending owner review |
| Context | Anonymous storefront requests know only a slug or a media id, but every store row is protected by forced row-level security. |
| Decision | Two read-only SECURITY DEFINER functions (`resolve_public_store`, `resolve_public_media`) return only the store id of a readable (Published or Paused) store; owner-only SELECT policies let just these functions read across tenants. All further reads run in that store's tenant context. |
| Alternatives | Platform scope in the public endpoint (too broad); a public slug table outside RLS (duplicated data) |
| Consequences | The runtime role never bypasses RLS; drafts, suspended and closed stores are not found |
| Dependencies | ADR-007, TD-017 |

## ADR-032 — Manual ownership review of online payment details

| Field | Value |
|---|---|
| Status | Adopted for implementation in IM2 (2026-12-18, RD-J08) — pending owner review |
| Context | TOD-07: no automated way to prove that a KHQR or bank account belongs to the seller. |
| Decision | Every new or changed online payment detail is stored encrypted, versioned, kept PENDING_REVIEW and flagged with its triggers; the seller uploads ownership evidence; an administrator with fresh MFA verifies, keeps it disabled or reverts it. A database CHECK prevents ACTIVE online methods without verified details. |
| Consequences | Online methods need administrator work before use; cash methods do not |
| Dependencies | TD-018 §3.1, TD-021, RD-J01 to RD-J03 |

## ADR-033 — Separate Seller and Customer Mini Apps on one central bot

| Field | Value |
|---|---|
| Status | Approved direction (RD-L02, 2026-12-19); **shell implemented** in PROMPT-014A (`apps/seller-miniapp`, seller gateway); BotFather registration and device verification pending |
| Context | Telegram-first selling needs a seller workspace inside Telegram; Telegram supports a main Mini App and named direct-link Mini Apps per bot (TELEGRAM_SELLER_ARCHITECTURE_PROPOSAL). |
| Decision | One bot; the customer storefront stays the main Mini App; the seller workspace is a named direct-link Mini App with its own application shell and gateway route set; shared frontend packages; the seller website stays optional; the administrator website stays private. |
| Consequences | Seller code never ships to customers; one bot chat per user for notifications; new gateway route set and BotFather registration |
| Dependencies | TD-020, ADR-034, OI-076 |

## ADR-034 — Telegram seller sessions through explicit account linking

| Field | Value |
|---|---|
| Status | Approved direction (RD-L01, 2026-12-19); **implemented** in PROMPT-014A with owner decisions RD-M01 to RD-M10 (IMP-016) |
| Context | RD-B01 limited seller login to username and password; RD-L01 allows Telegram sign-in without weakening safeguards. |
| Decision | Seller sessions are created from server-validated, fresh, non-replayed initData only when an active one-to-one seller–Telegram link exists; links are created through account creation in the Seller Mini App or by proving ownership of an existing account; recovery email before publication; password plus re-authentication for payment details. |
| Consequences | New session type and endpoints; security tests (NFR-SEC-021); recovery procedures documented |
| Dependencies | FR-AUTH-020 to FR-AUTH-026, ADR-033 |

## ADR-035 — Seller Mini App credential: memory-only bearer, cookie-free requests

| Field | Value |
|---|---|
| Status | Implemented (PROMPT-014A, RD-M03); pending technical and product owner review |
| Context | Telegram Mini Apps run in embedded browsers where third-party cookies may be blocked and where the website's cookie session must never be usable. Launch data is accepted only once (replay protection). |
| Decision | The seller app receives a separate session of type `MINI_APP` (30 minutes idle, 24 hours maximum, enforced by database checks) and keeps the credential in JavaScript memory only. On seller paths a `Bearer` header selects only this session type. CSRF protection is skipped only when the request has no cookie at all; such responses never set a CSRF cookie. The app sends requests with `credentials: 'omit'`. Telegram sign-in never counts as recent authentication. |
| Consequences | A reload or expiry needs the app to be reopened from Telegram (OI-060). Customer, administrator and website credentials are never interchangeable with it. Sensitive operations still need a password. |
| Dependencies | ADR-034, FR-AUTH-026, NFR-SEC-021 |

## ADR-036 — Seller-only Telegram gateway

| Field | Value |
|---|---|
| Status | Implemented for development (PROMPT-014A, D-23); pending technical and product owner review |
| Context | The customer gateway is the only service a temporary tunnel may reach; seller traffic must not widen it. |
| Decision | A second gateway (`infrastructure/telegram/seller.Caddyfile`, loopback port 3200) serves only the Seller Mini App and an allowlist of seller routes with methods. Website-only, customer, administrator, webhook and management routes return 404. Cookies are removed in both directions, bodies are bounded per route, there is no access log, and no tunnel points at it automatically. The customer gateway is unchanged. |
| Consequences | Every new seller app route must be added to the allowlist and to `e2e/seller-gateway.spec.ts`. A public seller tunnel needs the owner's confirmation (RD-M09) and, before release, an independent security review. **PROMPT-014B (2026-12-21):** store, verification and business-profile routes added as separate method and path groups (UUID-only store paths, 64 KB); the bot webhook route exists only when `TELECART_SELLER_WEBHOOK=on`, set by the isolated environment's messaging mode for an owner-confirmed session (RD-N02); uploads, evidence, closure, catalogue and inventory stay closed. No new ADR: the decision is unchanged. **PROMPT-014C (2026-12-23):** catalogue and inventory routes added per path and method (GET reads; POST, PATCH with `Content-Type: application/json` only; DELETE for categories), 1 KB bodies for reads and deletion and 64 KB for writes; image routes, multipart bodies, product deletion, bulk stock and low-stock settings stay closed (OI-076, PR-04). No new ADR. |
| Dependencies | ADR-033, TD-020 |

## 2. Consolidated register of unresolved technical and owner decisions

Identifiers `TOD-nn` are local to this register; each links to the governing open item. None is decided by this document. Unaffected implementation may proceed; blocking milestones refer to the [Implementation Roadmap](../05-implementation-planning/IMPLEMENTATION_ROADMAP.md).

| ID | Description | Source | Affected requirements | Affected modules | Affected entities | Affected API operations | Alternatives | Recommendation (not approved) | Risks | Owner | Required decision | Blocking milestone | Release impact |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TOD-01 | OD-025 system-withdrawal conditions. Exact candidate wording: RV §5 / SM-08 — "order Expired after reconciliation; order Cancelled through another approved path"; FR-RET-021 adds "(3) the store's final closure process cancels the order under an approved rule" (see [RV §10.3](../01-requirements/REQUIREMENTS_VALIDATION.md#103-od-025-candidate-conditions)) | OD-025, RD-G04, OI-049 | FR-RET-021 | aftersales | cancellation_request | — (system behavior; affects `approveCancellationRequest`, `declineCancellationRequest`) | Approve two; approve three; approve none | Approve the two common candidates; decide the third with the closure policy (OI-047) | Without approval, stale Submitted requests rely on seller decline | Product owner | Confirm conditions | IM7 (feature stays disabled otherwise) | None for pilot if disabled |
| TOD-02 | Refund dispute window | OI-046, RD-F08 | FR-RET-022, FR-RET-014 | aftersales, administration | refund, support_case | `acknowledgeRefund`, `disputeRefund`, `resolveRefundDispute` | Fixed window; no window | No automatic closure until decided; customer acknowledgment or dispute resolution only | Refunds stay Completed (not Closed) | Product owner, legal | Duration or no-window policy | Before real paid orders | Commercial safety gate |
| TOD-03 | Store closure-cancellation eligibility | OI-047, RD-F06 | FR-STORE-021 | store | store, store_lifecycle_event | `cancelStoreClosure` | Allow while no final closure; time-limited; never after obligations resolved | Allow while Closing and seller Approved and Active and publication requirements met | Abuse of pause/close cycles | Product owner | Eligibility rules | IM2 (endpoint conditional) | P0 behavior conditional |
| TOD-04 | Pickup collection-period bounds | OI-050, RD-G01 | FR-FUL-019 | store, fulfillment | fulfillment_config | `updateFulfillmentSettings`, `cancelUncollectedPickup` | No bounds; platform min/max | No bounds (as approved); validation only > 0 hours | Very short periods could surprise customers | Product owner | Confirm no bounds or approve bounds | None (design proceeds) | None |
| TOD-05 | Escalated mismatch reconciliation authority | OI-051, RD-G09 | FR-PAY-027, FR-PAY-030 | payment, administration | reconciliation_case, inventory_reservation | `recordReconciliationOutcome`, `listReconciliationEscalations` | Seller only; administrator may close with refund obligation; time-boxed | Administrator may record "cancel with refund obligation" after a documented contact attempt | Indefinite reservation holds | Product owner, operations | Authority and procedure | Before real paid orders | Commercial safety |
| TOD-06 | Legal and regulatory review (terms, privacy, disclosures, refunds, tax, licensing) | OI-008, OI-011, OI-017, OI-019, OI-021, OI-032, OI-042 | FR-GOV-007 and dependents | all | retention settings, policy versions | — | — | Engage legal advisor before pilot | Real paid orders blocked | Product owner, legal | Legal review record | Before real paid orders | Blocks commercial safety gate |
| TOD-07 | Payment account ownership verification method | OI-028, OI-010 | FR-PAY-005, FR-PAY-031, IR-PAY-005 | store, administration | payment_method_config, payment_config_review | `updatePaymentMethod`, `decidePaymentConfigurationReview` | Manual admin review of evidence; micro-transfer test; none | Manual administrator review with seller-provided evidence for flagged changes (procedure to approve) | Misdirected payments | Security lead, product owner | Approved manual procedure | IM2 | P0 |
| TOD-08 | Provider selection (hosting, DB, storage, email, monitoring, map, phone verification) | OI-004, OI-031, OI-033, OI-034, OI-035, OI-040 | IR-* | platform, notification, seller | — | `startPhoneVerification` and file/email paths | See TD-003 §7 | Hybrid hosting (VM + managed PostgreSQL), S3-compatible storage in Singapore region, low-volume email provider with DPA | Cost and data-location exposure | Technical lead, product owner | Select providers, obtain quotes | IM0 (dev uses emulators); before staging | Staging/pilot |
| TOD-09 | Phone verification method | OI-004 | FR-ONB-001, IR-VER-001 | seller | phone_verification_challenge | `startPhoneVerification`, `confirmPhoneVerification` | Telegram contact sharing via bot; SMS OTP | Evaluate Telegram contact sharing (no SMS cost); confirm it proves control | Weak verification | Technical lead, operations | Method | IM2 | P0 onboarding |
| TOD-10 | Security configuration values (hash parameters, password policy, username normalization, re-auth window, rate limits, suspicious-change rules, admin session limits) | OI-036, OI-015 | FR-AUTH-*, NFR-SEC-* | identity, store | auth_session, platform_setting | auth operations | See TD-018 §3 | Proposed values in TD-018 §3 | Weak or unusable settings | Security lead | Approve values | IM1 | P0 |
| TOD-11 | Telegram technical validation (remaining unverified items) | OI-029, OI-007 | FR-AUTH-006, IR-TG-004, IR-TG-006, IR-TG-007, FR-NOTIF-015 | telegram, identity, notification | telegram_init_data_receipt, telegram_update_receipt | `createCustomerSession`, `receiveTelegramUpdate` | — | Execute TD-020 §2 implementation tests in staging with a test bot | Platform behavior differs from documentation | Technical lead | Test evidence | IM1/IM4 | P0 |
| TOD-12 | Data retention periods and deletion procedure | OI-008, RD-E07 | FR-GOV-003, FR-GOV-004, NFR-PRIV-004 | administration, all | all retention-bearing tables | `decideDataRequest` | — | Implement configurable retention with provisional values disabled for destructive jobs until approval | Over- or under-retention | Product owner, legal | Final periods | Before real paid orders | Safety gate |
| TOD-13 | Customer directory export privacy | OI-042 | FR-DATA-010 | reporting | export_job | `createExport` (CUSTOMER_DIRECTORY) | Allow; minimized; reject | Keep the export type disabled by feature flag until legal review | Privacy exposure | Legal | Approve/modify/reject | IM9 | P1 conditional |
| TOD-14 | Test-order architecture approval | OI-048, ADR-022 | FR-GOV-005, FR-ORDER-019 | ordering, inventory, payment, notification, reporting | customer_order and related | `createTestOrder`, `simulateTestCustomerAction`, `discardTestOrder` | TD-024 §2 | Execution mode with DB-enforced isolation | Contamination of real data | Technical owner, product owner | Approve ADR-022 | IM5 | P0 |
| TOD-15 | Visual design approval | PDS documents | FR-LOC-008, NFR-USE-* | frontend | — | — | — | Approve tokens and wireframes before IM4 UI work | Rework | Product owner | Design approval | IM4 (customer UI) | — |
| TOD-16 | Khmer translation review | NFR-USE-003, RD-C10 | FR-LOC-001 to FR-LOC-007 | frontend, notification | — | — | — | Native-speaker review of UI and bot templates | Misleading text | Product owner | Reviewed strings | IM10 (pilot readiness) | P0 |
| TOD-17 | Supported client version matrix | OI-037 | NFR-USE-006 | frontend | — | — | — | Define with first device test round | Unsupported clients | QA lead | Matrix | IM4 | P0 |
| TOD-18 | Beta workload confirmation | OI-043 | NFR-SCAL-003, NFR-SCAL-004 | all | customer_order and history | — | — | Confirm before beta load tests | Over/under-provisioning | Product owner, technical lead | Workload | Before P1 beta | P1 |
| TOD-19 | Exchange-rate source | OI-030, OI-006 | FR-PRICE-005, IR-OPS-005 | catalog | platform_setting | — | — | Keep converted display disabled | — | Product owner | Source and policy | Before P1 beta | P1 conditional |
| TOD-20 | Hosting topology and budget approval (single-host SPOFs accepted for pilot?) | TD-025 | NFR-AVAIL-001, NFR-BDR-003 | infrastructure | — | — | TD-025 §5 | Hybrid with managed PostgreSQL | Availability shortfall | Product owner | Accept SPOFs and budget | Before staging | Pilot |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft: ADR-001 to ADR-030 and unresolved decision register TOD-01 to TOD-20. |
| 1.1.0 | 2026-12-18 | TASK-006 | ADR-001 to ADR-010 adopted for implementation (product owner direction, PROMPT-006) and implemented in IM0; others unchanged. |
| 1.2.0 | 2026-12-18 | TASK-007 | ADR-011 to ADR-014 adopted for implementation (Checkpoint I) with IM1 implementation notes; ADR-028 reviewed, remains Proposed; others unchanged. |
| 1.3.0 | 2026-12-18 | TASK-008 | ADR-031 (anonymous store resolution) and ADR-032 (manual payment ownership review) added for IM2. |
| 1.4.0 | 2026-12-19 | TASK-011 | ADR-033 (Seller and Customer Mini Apps on one bot) and ADR-034 (Telegram seller sessions with explicit linking), approved direction (RD-L01, RD-L02). |
| 1.5.0 | 2026-12-21 | TASK-014A | ADR-033 and ADR-034 implementation status; ADR-035 (Seller Mini App credential) and ADR-036 (seller-only gateway) added. |
| 1.5.1 | 2026-12-21 | PROMPT-014B | ADR-036 consequences: PROMPT-014B route groups and the messaging-mode webhook route. |
| 1.6.0 | 2026-12-23 | PROMPT-014C | ADR-036 consequences: catalogue and inventory routes in the seller gateway; uploads stay closed. |
