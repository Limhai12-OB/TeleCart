# TeleCart — Testing Strategy

| Attribute | Value |
|---|---|
| Document ID | TD-028 |
| Version | 1.3.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Define layered testing, mandatory test areas, performance scenarios and the mapping of product acceptance criteria to future tests. |
| Related documents | [Acceptance Criteria](../02-workflows/ACCEPTANCE_CRITERIA.md), [End-to-End Scenarios](../02-workflows/END_TO_END_SCENARIOS.md), [Authorization and Tenant Isolation §7](AUTHORIZATION_AND_TENANT_ISOLATION.md#7-authorization-test-scenarios), [Test Order Architecture §5](TEST_ORDER_ARCHITECTURE.md#5-negative-test-cases-all-not-executed), [CI/CD Design](../05-implementation-planning/CI_CD_DESIGN.md) |
| Source references | PROMPT-005 §40, §41; AGENTS.md §9; NFR-MAINT-003 |

---

> **No test has been executed.** Every test below is *Not Executed* until it runs in CI or a recorded drill.

## 1. Test layers

| Layer | Scope | Tools | Runs |
|---|---|---|---|
| Unit | Domain invariants, Money and rounding, state machines (every allowed and forbidden transition of SM-01 to SM-11), compatibility matrix, authorization rules, validation, deadline calculations, init-data validator (known-answer vectors), redaction filters | JUnit 5, AssertJ; Vitest | Every PR |
| Integration | PostgreSQL persistence and constraints, transactions, locks, RLS policies, idempotency, outbox, jobs with DB time, object storage authorization, authentication and sessions | Testcontainers (PostgreSQL 18, S3 emulator), MockMvc | Every PR |
| Architecture | Module dependencies, no cross-module repository access, reporting reads views only | Spring Modulith, ArchUnit | Every PR |
| Contract | Runtime OpenAPI vs design contract; problem responses; frontend generated types compile; provider adapters vs recorded fixtures (Telegram, email, storage) | springdoc/OpenAPI diff, tsc, adapter tests | Every PR |
| End-to-end | Customer shopping, COD and manual KHQR checkout, seller onboarding, store publication, order processing, delivery, pickup (incl. uncollected cancellation), redelivery, cancellation, returns, refunds, administrative approval, store suspension, test-order isolation | Playwright against a composed environment | Nightly + before release |
| Security | Cross-tenant access, BOLA, privilege escalation, session fixation, idle-lock bypass, replay (init data, webhooks, callbacks), CSRF, malicious uploads, webhook authentication, sensitive-data leakage in logs and responses | Integration suites + OWASP ZAP baseline in staging + manual review | PR (suites), weekly (scan), before pilot (review) |
| Operational | Load, backup restore, provider failure, retry behavior, job recovery after restart, deployment rollback, alert firing | k6, restore drills, fault injection, chaos-lite restarts | Before pilot, monthly (restore) |
| Frontend quality | Responsive layouts (360 px+), accessibility (axe + keyboard), Khmer/English completeness, Telegram host compatibility (Android, iOS, Desktop), loading/error/empty states | Playwright, axe, manual device matrix (OI-037) | Per release; manual audit before beta |

## 2. Mandatory test areas (AGENTS.md §9) and where they are covered

| Area | Key tests |
|---|---|
| Tenant isolation | TD-017 §7 N1–N17 for every tenant resource type; RLS fail-closed tests; export and storage isolation |
| Authorization | Matrix-driven tests (TD-017 §4) per operation: owner, other seller, restricted seller, customer, anonymous, administrator with/without step-up |
| Inventory reservation concurrency | 50 parallel checkouts on 10 units → exactly 10 orders; multi-SKU deadlock retry; adjustment below reserved refused; double release/consume impossible |
| Checkout idempotency | Same key ×3 → one order, identical responses; key reuse with different payload → 422 |
| Payment and refund idempotency | Double verify, double cash, duplicate reference, refund over limit, allocation over delivery fee |
| State transition validity | Generated tests from state-machine tables: every listed transition allowed with its guard, every other pair refused |
| Telegram identity validation | Valid, tampered, expired, replayed init data; missing hash; wrong bot token |
| Checkpoint G | Pickup deadline immutability and seller-only cancellation (RD-G01); dispatch vs cancellation race (RD-G02); policy snapshot refunds (RD-G03); withdrawal disabled (RD-G04); restricted reject-only (RD-G06); quota concurrency (RD-G07); idle lock with remembered device (RD-G08); mismatch not expired and escalated (RD-G09); closure re-authentication and confirmation (RD-G10) |
| Test orders | TD-024 §5 TO-01 to TO-14 |

## 3. Concurrency test technique

Integration tests open N real connections, align them with a `CyclicBarrier`, and execute the command concurrently against PostgreSQL in Testcontainers; assertions check final balances, row counts and ledger equality. Dispatch-versus-cancellation tests interleave with explicit `pg_advisory_lock` checkpoints to force both orderings.

## 4. Time-dependent tests

Deadline logic uses database time; tests set deadlines in the past relative to `now()` (no mocking of the DB clock) and invoke job steps directly; scheduler wiring tested separately.

## 5. Test data

Synthetic only (`example.test` emails, reserved phone ranges, fake Telegram ids from a test generator, a dedicated test bot token in staging). No production data in any non-production environment (RD-D11).

## 6. Performance scenarios (targets from RD-D01/RD-D02; none measured)

| Scenario | Load profile | Pass criteria |
|---|---|---|
| PERF-01 Storefront browse | Pilot: 200 virtual users browsing 10 stores, 5,000 SKUs | Catalog API p95 ≤ 500 ms; search p95 ≤ 800 ms at a 500-product store; error rate < 1% |
| PERF-02 Checkout | 20 checkouts/min sustained 30 min + bursts of 50 concurrent on one SKU | Checkout p95 ≤ 2 s (proposed); success ≥ 99% excluding legitimate stock refusals; zero oversell; zero duplicates |
| PERF-03 Seller dashboard | 10 sellers × order lists, verification queue | p95 ≤ 1 s |
| PERF-04 Storefront initial load | Simulated 4G (20 Mbps, 100 ms) on mid-range device profile | ≤ 3 s p95 excluding Telegram start-up |
| PERF-05 Import validation (P1) | 500-product file | ≤ 60 s; storefront targets still met |
| PERF-06 Beta capacity (before beta) | 1,000 VUs, 200 stores, 100,000 SKUs, 1,000,000 synthetic orders (OI-043) | Same latency targets; history queries within dashboard target |
| PERF-07 Notification throughput | Burst of 500 events | ≥ 99% provider-accepted (stub with Telegram-like limits) within 5 min |

## 7. Mapping of product acceptance criteria to future tests

All 162 product acceptance criteria are mapped below. The *existing verification method* column is copied from the Acceptance Criteria document; the planned layer and milestone are proposals.

| Criterion | Category | Existing verification method | Planned test layer | First milestone | Status |
|---|---|---|---|---|---|
| PAC-AUTH-001 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM1 | Not Executed |
| PAC-AUTH-002 | Validation failure | Automated test; security review | Unit + API integration | IM1 | Not Executed |
| PAC-AUTH-003 | Validation failure | Automated test | Unit + API integration | IM1 | Not Executed |
| PAC-AUTH-004 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM1 | Not Executed |
| PAC-AUTH-005 | Security | Automated test | Security integration + security review/scan | IM1 | Not Executed |
| PAC-AUTH-006 | Security | Automated test | Security integration + security review/scan | IM1 | Not Executed |
| PAC-AUTH-007 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM1 | Not Executed |
| PAC-AUTH-008 | Security | Automated test | Security integration + security review/scan | IM1 | Not Executed |
| PAC-AUTH-009 | Security | Automated test | Security integration + security review/scan | IM1 | Not Executed |
| PAC-AUTH-010 | Timeout | Automated test | Job integration with controlled clock (DB time) | IM1 | Not Executed |
| PAC-AUTH-011 | Duplicate requests | Automated test | Idempotency/replay integration | IM1 | Not Executed |
| PAC-ONB-001 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM2 | Not Executed |
| PAC-ONB-002 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM2 | Not Executed |
| PAC-ONB-003 | Unauthorized access | Automated test | Security integration (authorization suite) | IM2 | Not Executed |
| PAC-ONB-004 | Commercial safety | Review | Integration + E2E + gate review | IM2 | Not Executed |
| PAC-STORE-001 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM2 | Not Executed |
| PAC-STORE-002 | Validation failure | Automated test | Unit + API integration | IM2 | Not Executed |
| PAC-STORE-003 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM2 | Not Executed |
| PAC-STORE-004 | Commercial safety | Automated test | Integration + E2E + gate review | IM2 | Not Executed |
| PAC-STORE-005 | Commercial safety | Automated test | Integration + E2E + gate review | IM2 | Not Executed |
| PAC-STORE-006 | Unauthorized access | Automated test | Security integration (authorization suite) | IM2 | Not Executed |
| PAC-STORE-007 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM2 | Not Executed |
| PAC-STORE-008 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM2 | Not Executed |
| PAC-CAT-001 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM3 | Not Executed |
| PAC-CAT-002 | Validation failure | Automated test | Unit + API integration | IM3 | Not Executed |
| PAC-CAT-003 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM3 | Not Executed |
| PAC-CAT-004 | Validation failure | Automated test | Unit + API integration | IM3 | Not Executed |
| PAC-CAT-005 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM3 | Not Executed |
| PAC-CAT-006 | Commercial safety | Automated test | Integration + E2E + gate review | IM3 | Not Executed |
| PAC-INV-001 | Concurrent requests | Automated concurrency test | Concurrency integration (parallel transactions) | IM3 | Not Executed |
| PAC-INV-002 | Duplicate requests | Automated test | Idempotency/replay integration | IM3 | Not Executed |
| PAC-INV-003 | Duplicate requests | Automated test | Idempotency/replay integration | IM3 | Not Executed |
| PAC-INV-004 | Validation failure | Automated test | Unit + API integration | IM3 | Not Executed |
| PAC-INV-005 | Validation failure | Automated test | Unit + API integration | IM3 | Not Executed |
| PAC-INV-006 | Commercial safety | Automated test | Integration + E2E + gate review | IM3 | Not Executed |
| PAC-INV-007 | Commercial safety | Automated test | Integration + E2E + gate review | IM3 | Not Executed |
| PAC-INV-008 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM3 | Not Executed |
| PAC-INV-009 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM3 | Not Executed |
| PAC-PRICE-001 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM3 | Not Executed |
| PAC-PRICE-002 | Commercial safety | Automated test | Integration + E2E + gate review | IM3 | Not Executed |
| PAC-PRICE-003 | Provider failure | Automated test | Fault-injection integration (provider stubs) | IM3 | Not Executed |
| PAC-PRICE-004 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM3 | Not Executed |
| PAC-SHOP-001 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM4 | Not Executed |
| PAC-SHOP-002 | Unauthorized access | Automated test | Security integration (authorization suite) | IM4 | Not Executed |
| PAC-SHOP-003 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM4 | Not Executed |
| PAC-SHOP-004 | Validation failure | Automated test | Unit + API integration | IM4 | Not Executed |
| PAC-SHOP-005 | Duplicate requests | Automated test | Idempotency/replay integration | IM4 | Not Executed |
| PAC-SHOP-006 | Functional success | Review and test | Integration (API, Testcontainers) + E2E journey | IM4 | Not Executed |
| PAC-SHOP-007 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM4 | Not Executed |
| PAC-ORD-001 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM5 | Not Executed |
| PAC-ORD-002 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM5 | Not Executed |
| PAC-ORD-003 | Unauthorized access | Automated test | Security integration (authorization suite) | IM5 | Not Executed |
| PAC-ORD-004 | Timeout | Automated test | Job integration with controlled clock (DB time) | IM5 | Not Executed |
| PAC-ORD-005 | Commercial safety | Automated test | Integration + E2E + gate review | IM5 | Not Executed |
| PAC-ORD-006 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM5 | Not Executed |
| PAC-PAY-001 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM6 | Not Executed |
| PAC-PAY-002 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM6 | Not Executed |
| PAC-PAY-003 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM6 | Not Executed |
| PAC-PAY-004 | Validation failure | Automated test | Unit + API integration | IM6 | Not Executed |
| PAC-PAY-005 | Commercial safety | Automated test | Integration + E2E + gate review | IM6 | Not Executed |
| PAC-PAY-006 | Duplicate requests | Automated test | Idempotency/replay integration | IM6 | Not Executed |
| PAC-PAY-007 | Validation failure | Automated test | Unit + API integration | IM6 | Not Executed |
| PAC-PAY-008 | Timeout | Automated test | Job integration with controlled clock (DB time) | IM6 | Not Executed |
| PAC-PAY-009 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM6 | Not Executed |
| PAC-PAY-010 | Timeout | Automated test | Job integration with controlled clock (DB time) | IM6 | Not Executed |
| PAC-PAY-011 | Commercial safety | Automated test | Integration + E2E + gate review | IM6 | Not Executed |
| PAC-PAY-012 | Audit logging | Automated test | Integration asserting audit events | IM6 | Not Executed |
| PAC-PAY-013 | Functional success | Review and test | Integration (API, Testcontainers) + E2E journey | IM6 | Not Executed |
| PAC-PAY-014 | Commercial safety | Automated test | Integration + E2E + gate review | IM6 | Not Executed |
| PAC-PAY-015 | Validation failure | Automated test | Unit + API integration | IM6 | Not Executed |
| PAC-PAY-016 | Functional success | Review and test | Integration (API, Testcontainers) + E2E journey | IM6 | Not Executed |
| PAC-PAY-017 | Commercial safety | Automated test | Integration + E2E + gate review | IM6 | Not Executed |
| PAC-PAY-018 | Audit logging | Automated test | Integration asserting audit events | IM6 | Not Executed |
| PAC-PAY-019 | Commercial safety | Design review | Integration + E2E + gate review | IM6 | Not Executed |
| PAC-FUL-001 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM7 | Not Executed |
| PAC-FUL-002 | Commercial safety | Automated test | Integration + E2E + gate review | IM7 | Not Executed |
| PAC-FUL-003 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM7 | Not Executed |
| PAC-FUL-004 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM7 | Not Executed |
| PAC-FUL-005 | Exception | Automated test | Integration | IM7 | Not Executed |
| PAC-FUL-006 | Commercial safety | Automated test | Integration + E2E + gate review | IM7 | Not Executed |
| PAC-RET-001 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM7 | Not Executed |
| PAC-RET-002 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM7 | Not Executed |
| PAC-RET-003 | Validation failure | Automated test | Unit + API integration | IM7 | Not Executed |
| PAC-RET-004 | Commercial safety | Automated test | Integration + E2E + gate review | IM7 | Not Executed |
| PAC-RET-005 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM7 | Not Executed |
| PAC-RET-006 | Validation failure | Automated test | Unit + API integration | IM7 | Not Executed |
| PAC-RET-007 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM7 | Not Executed |
| PAC-RET-008 | Validation failure | Automated test | Unit + API integration | IM7 | Not Executed |
| PAC-RET-009 | Timeout | Automated test | Job integration with controlled clock (DB time) | IM7 | Not Executed |
| PAC-RET-010 | Exception | Automated test | Integration | IM7 | Not Executed |
| PAC-NOTIF-001 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM8 | Not Executed |
| PAC-NOTIF-002 | Validation failure | Automated test | Unit + API integration | IM8 | Not Executed |
| PAC-NOTIF-003 | Provider failure | Automated test | Fault-injection integration (provider stubs) | IM8 | Not Executed |
| PAC-NOTIF-004 | Cross-tenant access | Automated test | Security integration (isolation suite) | IM8 | Not Executed |
| PAC-NOTIF-005 | Duplicate requests | Automated test | Idempotency/replay integration | IM8 | Not Executed |
| PAC-NOTIF-006 | Performance | Measurement | Load test (k6) in staging | IM8 | Not Executed |
| PAC-NOTIF-007 | Data privacy | Automated test | Security integration + review | IM8 | Not Executed |
| PAC-ADMIN-001 | Security | Automated test; review | Security integration + security review/scan | IM8 | Not Executed |
| PAC-ADMIN-002 | Security | Automated test | Security integration + security review/scan | IM8 | Not Executed |
| PAC-ADMIN-003 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM8 | Not Executed |
| PAC-ADMIN-004 | Security | Automated test | Security integration + security review/scan | IM8 | Not Executed |
| PAC-ADMIN-005 | Commercial safety | Automated test | Integration + E2E + gate review | IM8 | Not Executed |
| PAC-ADMIN-006 | Functional success | Process review and test | Integration (API, Testcontainers) + E2E journey | IM8 | Not Executed |
| PAC-ADMIN-007 | Data privacy | Automated test | Security integration + review | IM8 | Not Executed |
| PAC-ADMIN-008 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM8 | Not Executed |
| PAC-ADMIN-009 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM8 | Not Executed |
| PAC-SEC-001 | Cross-tenant access | Automated isolation test | Security integration (isolation suite) | IM1–IM9 | Not Executed |
| PAC-SEC-002 | Cross-tenant access | Automated isolation test | Security integration (isolation suite) | IM1–IM9 | Not Executed |
| PAC-SEC-003 | Unauthorized access | Automated test | Security integration (authorization suite) | IM1–IM9 | Not Executed |
| PAC-SEC-004 | Cross-tenant access | Automated isolation test | Security integration (isolation suite) | IM1–IM9 | Not Executed |
| PAC-SEC-005 | Data privacy | Automated test | Security integration + review | IM1–IM9 | Not Executed |
| PAC-SEC-006 | Security | Automated test | Security integration + security review/scan | IM1–IM9 | Not Executed |
| PAC-SEC-007 | Data privacy | Log review | Security integration + review | IM1–IM9 | Not Executed |
| PAC-LOC-001 | Localization | Automated test | Frontend unit + string coverage check | IM4 | Not Executed |
| PAC-LOC-002 | Localization | Automated test | Frontend unit + string coverage check | IM4 | Not Executed |
| PAC-LOC-003 | Localization | Automated test | Frontend unit + string coverage check | IM4 | Not Executed |
| PAC-LOC-004 | Accessibility | Accessibility audit | Automated axe + manual audit | IM4 | Not Executed |
| PAC-LOC-005 | Accessibility | Device testing | Automated axe + manual audit | IM4 | Not Executed |
| PAC-PERF-001 | Performance | Load test | Load test (k6) in staging | IM10 | Not Executed |
| PAC-PERF-002 | Performance | Load test | Load test (k6) in staging | IM10 | Not Executed |
| PAC-PERF-003 | Performance | Load test | Load test (k6) in staging | IM10 | Not Executed |
| PAC-PERF-004 | Performance | Load test | Load test (k6) in staging | IM10 | Not Executed |
| PAC-PERF-005 | Performance | Load test | Load test (k6) in staging | IM10 | Not Executed |
| PAC-PERF-006 | Performance | Load test | Load test (k6) in staging | IM10 | Not Executed |
| PAC-OPS-001 | Recovery | Measurement | Operational test (restore/restart drill) | IM10 | Not Executed |
| PAC-OPS-002 | Audit logging | Alert test | Integration asserting audit events | IM10 | Not Executed |
| PAC-OPS-003 | Recovery | Restore test | Operational test (restore/restart drill) | IM10 | Not Executed |
| PAC-OPS-004 | Security | Configuration review | Security integration + security review/scan | IM10 | Not Executed |
| PAC-GOV-001 | Audit logging | Automated test | Integration asserting audit events | IM5/IM8 | Not Executed |
| PAC-GOV-002 | Data privacy | Automated test | Security integration + review | IM5/IM8 | Not Executed |
| PAC-GOV-003 | Data privacy | Automated test | Security integration + review | IM5/IM8 | Not Executed |
| PAC-GOV-004 | Commercial safety | Process review | Integration + E2E + gate review | IM5/IM8 | Not Executed |
| PAC-GOV-005 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM5/IM8 | Not Executed |
| PAC-PLAN-001 | Commercial safety | Review and test | Integration + E2E + gate review | IM2 | Not Executed |
| PAC-PLAN-002 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM2 | Not Executed |
| PAC-ANLY-001 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM9 | Not Executed |
| PAC-ANLY-002 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM9 | Not Executed |
| PAC-ANLY-003 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM9 | Not Executed |
| PAC-ANLY-004 | Cross-tenant access | Automated test | Security integration (isolation suite) | IM9 | Not Executed |
| PAC-DATA-001 | Validation failure | Automated test | Unit + API integration | IM9 | Not Executed |
| PAC-DATA-002 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM9 | Not Executed |
| PAC-DATA-003 | Recovery | Automated test | Operational test (restore/restart drill) | IM9 | Not Executed |
| PAC-DATA-004 | Validation failure | Automated test | Unit + API integration | IM9 | Not Executed |
| PAC-DATA-005 | Security | Automated test | Security integration + security review/scan | IM9 | Not Executed |
| PAC-DATA-006 | Cross-tenant access | Automated test | Security integration (isolation suite) | IM9 | Not Executed |
| PAC-PAY-020 | Commercial safety | Automated test | Integration + E2E + gate review | IM6 | Not Executed |
| PAC-PAY-021 | Security | Automated test | Security integration + security review/scan | IM6 | Not Executed |
| PAC-FUL-007 | Duplicate requests | Automated test | Idempotency/replay integration | IM7 | Not Executed |
| PAC-GOV-006 | Commercial safety | Automated test | Integration + E2E + gate review | IM5/IM8 | Not Executed |
| PAC-AUTH-012 | Security | Automated test | Security integration + security review/scan | IM1 | Not Executed |
| PAC-STORE-009 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM2 | Not Executed |
| PAC-RET-011 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM7 | Not Executed |
| PAC-RET-012 | Commercial safety | Automated test | Integration + E2E + gate review | IM7 | Not Executed |
| PAC-FUL-008 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM7 | Not Executed |
| PAC-FUL-009 | Validation failure | Automated test | Unit + API integration | IM7 | Not Executed |
| PAC-FUL-010 | Concurrent requests | Automated concurrency test | Concurrency integration (parallel transactions) | IM7 | Not Executed |
| PAC-RET-013 | Commercial safety | Automated test | Integration + E2E + gate review | IM7 | Not Executed |
| PAC-STORE-010 | Security | Automated test | Security integration + security review/scan | IM2 | Not Executed |
| PAC-STORE-011 | Concurrent requests | Automated concurrency test | Concurrency integration (parallel transactions) | IM2 | Not Executed |
| PAC-CAT-007 | Functional success | Automated test | Integration (API, Testcontainers) + E2E journey | IM3 | Not Executed |
| PAC-AUTH-013 | Security | Automated test | Security integration + security review/scan | IM1 | Not Executed |
| PAC-PAY-022 | Timeout | Automated test | Job integration with controlled clock (DB time) | IM6 | Not Executed |

Summary of planned layers: integration + E2E 51; integration + E2E + gate review 23; unit + API integration 18; security suites and reviews 31; idempotency 7; load 7; job/clock 6; audit 4; concurrency 3; localization 3; operational drills 3; fault injection 2; other integration 2; accessibility 2 (total 162).

## 8. Reporting

Test results are reported per PR (CI summary), per milestone (traceability from FR → tests, NFR-MAINT-003) and per release gate. Coverage targets (proposed): domain and application layers ≥ 80% line coverage; 100% of operations with authorization tests; 100% of state-machine transitions with tests.

## Visual regression and layout testing (TASK-008.1)

- **Fixtures:** synthetic API responses in the browser (`frontend/e2e/visual/fixtures.ts`), no backend, no personal data, fixed dates and time zone.
- **Layout assertions** (always on): every screen in both browser projects (light/English and dark/Khmer) must have no overflow, overlapping input icons, duplicate select arrows, inconsistent control heights, unlabeled controls, native file inputs, or broken or distorted images.
- **Screenshots** (`TELECART_VISUAL_SNAPSHOTS=1`, on in CI): a risk-based matrix of 16 screens; Linux baselines in `frontend/e2e/visual/__screenshots__`, generated in the official Playwright container of the pinned version; tolerance `maxDiffPixelRatio` 0.01; animations disabled; fonts loaded.
- **Responsive sweep** (`TELECART_VISUAL_VIEWPORTS=1`): nine viewports, two languages.
- **Audit capture** (`TELECART_UI_CAPTURE_DIR=<dir>`): screenshots and findings of every screen for UI audits.
- Baselines are updated only after inspecting the differences, never to make a test pass.

## IM3 test additions (TASK-009)

- Backend: catalog (categories, lifecycle, variants, SKU uniqueness under concurrency, prices, quotas under concurrency, images and public visibility, moderation, cross-store and RLS), inventory (ledger, constraints, below-reserved refusal with a synthetic reservation fixture, concurrent removals, deadlock-free bulk, idempotency, low-stock crossing), disclosures and the publication gate, IM2→IM3 upgrade, image processing unit tests.
- Opt-in performance probe `CatalogPerformanceProbe` (`-Dtelecart.perf=true`): median/p95 on one full synthetic store; local indication only.
- Frontend: variant generation and price rules, DataTable and Dialog, seller catalog/inventory/disclosure flows; keyboard focus checks on every screen; IM3 screens in layout, viewport and screenshot suites.
- Browser: `e2e/catalog.spec.ts` — a 17-step catalog and inventory workflow on the real backend, including tenant isolation.

## IM3.1 Automated acceptance testing (TASK-009.1)

Layers and responsibilities:

| Layer | Tooling | Proves |
|---|---|---|
| Backend unit, integration and database | JUnit 5, Spring MockMvc, Testcontainers PostgreSQL 18 | Business rules, authorization, tenant isolation (API and RLS), constraints, concurrency, idempotency, ledger immutability, migrations, contract route conformance |
| Frontend unit | Vitest, Testing Library | Component behaviour, client rules (prices, variant generation), state handling |
| Browser acceptance | Playwright on the real backend and PostgreSQL (isolated stack, `scripts/dev.sh qa`) | User workflows per role: seller, administrator boundaries, customer privacy, catalog and inventory |
| Visual and accessibility | Playwright with synthetic fixtures; axe-core | Layout findings, focus visibility, WCAG 2.1 A/AA rule checks (serious/critical fail), nine-viewport sweep (nightly), Linux screenshot baselines |

Rules: synthetic data only; each test creates its own data; setup through the API, assertions through the UI; no fixed sleeps; no retries; skipped tests are reported as skipped; changed screenshot baselines are adopted only after inspection; automated accessibility checks are not a WCAG conformance claim. Execution: [Automated Test Execution Guide](../05-implementation-planning/AUTOMATED_TEST_EXECUTION_GUIDE.md); coverage: [Acceptance Test Coverage Matrix](../05-implementation-planning/ACCEPTANCE_TEST_COVERAGE_MATRIX.md).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
| 1.1.0 | 2026-12-18 | TASK-008.1 | Visual regression and layout testing strategy. |
| 1.2.0 | 2026-12-18 | TASK-009 | IM3 test additions. |
| 1.3.0 | 2026-12-18 | TASK-009.1 | Automated acceptance testing strategy (IM3.1). |
