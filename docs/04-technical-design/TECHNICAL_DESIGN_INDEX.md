# TeleCart — Technical Design Index

| Attribute | Value |
|---|---|
| Document ID | TD-001 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Entry point to the technical design and implementation planning packages. |
| Related documents | [Documentation Index](../DOCUMENTATION_INDEX.md), [Project Status](../PROJECT_STATUS.md), [Technical Design Validation](TECHNICAL_DESIGN_VALIDATION.md) |
| Source references | PROMPT-005 (TASK-005) |

---

> **Status.** Every document here is a proposal pending technical owner and product owner review. No application code, executable migration, workflow or infrastructure exists. Approved inputs: business decisions A1–E5.5, review decisions RD-A01 to RD-G10 (RD-G04 conditional), approved technology constraints (RD-D03, RD-D04, RD-D11).

## 1. Classification vocabulary used in the technical documents

| Label | Meaning |
|---|---|
| Approved business policy | Business decision, review decision or approved business rule |
| Approved technology constraint | Java 21, Spring Boot, modular monolith, PostgreSQL shared schema, Docker, GitHub Actions, separate environments, Kubernetes deferred |
| Proposed architecture decision | ADR-001 to ADR-030 |
| Proposed implementation detail | Values and mechanisms marked *proposed* |
| Verified external capability | Read verbatim on an official page on 2026-12-17 (TD-003 §2, TD-020 §2) |
| Unverified external capability | Not confirmed; must be tested |
| Conditional design | Built behind a flag or pending decision (OD-025, OI-042, OI-047, …) |
| Deferred feature | P2 |
| Unexecuted test | Every test (all Not Executed) |
| Release blocker | Items blocking a release gate (legal review, restore drill, load tests, …) |

## 2. Technical design documents (`docs/04-technical-design/`)

| ID | Document | Content |
|---|---|---|
| TD-001 | Technical Design Index | This index |
| TD-002 | [System Architecture](SYSTEM_ARCHITECTURE.md) | Context, containers, trust/network/tenant boundaries, data flows, failure domains, capacity approach |
| TD-003 | [Technology Stack](TECHNOLOGY_STACK.md) | Technology evaluation, verified versions, provider dependencies |
| TD-004 | [Architecture Decision Records](ARCHITECTURE_DECISION_RECORDS.md) | ADR-001 to ADR-030; unresolved decision register TOD-01 to TOD-20 |
| TD-005 | [Domain Model](DOMAIN_MODEL.md) | Bounded contexts, aggregates, invariants, services, events |
| TD-006 | [Module Architecture](MODULE_ARCHITECTURE.md) | 16 modules, ownership, dependency rules |
| TD-007 | [Backend Architecture](BACKEND_ARCHITECTURE.md) | Package structure, layers, transactions, errors, jobs |
| TD-008 | [Frontend Architecture](FRONTEND_ARCHITECTURE.md) | Three apps, shared packages, auth state, API client |
| TD-009 | [Database Architecture](DATABASE_ARCHITECTURE.md) | Tenancy, RLS, constraints, money, time, retention, migrations |
| TD-010 | [Entity Relationship Diagram](ENTITY_RELATIONSHIP_DIAGRAM.md) | Conceptual, logical, domain and cross-module ERDs |
| TD-011 | [Database Schema Specification](DATABASE_SCHEMA_SPECIFICATION.md) | 72 tables, columns, keys, constraints, indexes |
| TD-012 | [Data Dictionary](DATA_DICTIONARY.md) | Canonical terms and material fields |
| TD-013 | [Data Integrity and Concurrency](DATA_INTEGRITY_AND_CONCURRENCY.md) | Locking, idempotency, races, worked scenarios |
| TD-014 | [API Design Standard](API_DESIGN_STANDARD.md) | REST conventions, RFC 9457 problems |
| TD-015 | [API Endpoint Catalog](API_ENDPOINT_CATALOG.md) | 195 operations |
| TD-016 | [Authentication Architecture](AUTHENTICATION_ARCHITECTURE.md) | Sellers, customers, administrators; idle lock and remembered device |
| TD-017 | [Authorization and Tenant Isolation](AUTHORIZATION_AND_TENANT_ISOLATION.md) | Authorization matrix and tests |
| TD-018 | [Security Architecture](SECURITY_ARCHITECTURE.md) | Controls, proposed parameters, logging rules |
| TD-019 | [Threat Model](THREAT_MODEL.md) | STRIDE register |
| TD-020 | [Telegram Integration Architecture](TELEGRAM_INTEGRATION_ARCHITECTURE.md) | OI-029 verification record, bot and Mini App design |
| TD-021 | [Payment Integration Architecture](PAYMENT_INTEGRATION_ARCHITECTURE.md) | Manual KHQR/bank, COD, reconciliation, refunds |
| TD-022 | [Event and Notification Architecture](EVENT_AND_NOTIFICATION_ARCHITECTURE.md) | Outbox, notifications, job coordination |
| TD-023 | [File Storage Architecture](FILE_STORAGE_ARCHITECTURE.md) | Buckets, keys, upload pipeline |
| TD-024 | [Test Order Architecture](TEST_ORDER_ARCHITECTURE.md) | OI-048 options and recommendation |
| TD-025 | [Infrastructure and Deployment Architecture](INFRASTRUCTURE_AND_DEPLOYMENT_ARCHITECTURE.md) | Environments, topology options, SPOFs, cost placeholders |
| TD-026 | [Observability and Operations](OBSERVABILITY_AND_OPERATIONS.md) | Signals, alerts, runbook specifications |
| TD-027 | [Backup and Disaster Recovery](BACKUP_AND_DISASTER_RECOVERY.md) | PITR, restore sequencing, drills |
| TD-028 | [Testing Strategy](TESTING_STRATEGY.md) | Layers, performance scenarios, PAC mapping |
| TD-029 | [Technical Traceability Matrix](TECHNICAL_TRACEABILITY_MATRIX.md) | 508 requirements traced |
| TD-030 | [Technical Design Validation](TECHNICAL_DESIGN_VALIDATION.md) | Checks executed, findings, readiness |
| — | [OpenAPI contract](contracts/telecart-api-v1.openapi.yaml) | Machine-readable API contract (OpenAPI 3.1, generated) |

## 3. Implementation planning documents (`docs/05-implementation-planning/`)

| ID | Document | Content |
|---|---|---|
| IMP-001 | [Implementation Roadmap](../05-implementation-planning/IMPLEMENTATION_ROADMAP.md) | Milestones IM0–IM10 |
| IMP-002 | [Development Standards](../05-implementation-planning/DEVELOPMENT_STANDARDS.md) | Conventions and Definition of Done |
| IMP-003 | [Repository Structure](../05-implementation-planning/REPOSITORY_STRUCTURE.md) | Monorepo layout |
| IMP-004 | [Environment Configuration](../05-implementation-planning/ENVIRONMENT_CONFIGURATION.md) | Variable catalog, settings, fail-fast rules |
| IMP-005 | [CI/CD Design](../05-implementation-planning/CI_CD_DESIGN.md) | GitHub Actions design |
| IMP-006 | [Release and Migration Strategy](../05-implementation-planning/RELEASE_AND_MIGRATION_STRATEGY.md) | Versioning, migrations, rollout |

## 4. Reading order

Owners: TD-030 (findings and decisions needed) → TD-004 §2 (unresolved decisions) → TD-002 → TD-024 → TD-025 → IMP-001. Implementers: TD-006, TD-007, TD-009, TD-011, TD-013, TD-014 and the OpenAPI contract, then the milestone in IMP-001.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial index of 30 technical design and 6 implementation planning documents. |
