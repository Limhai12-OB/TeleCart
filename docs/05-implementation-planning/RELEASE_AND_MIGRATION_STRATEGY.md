# TeleCart — Release and Migration Strategy

| Attribute | Value |
|---|---|
| Document ID | IMP-006 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Define versioning, migration sequencing, deployment, feature flags, rollback and pilot/beta rollout. |
| Related documents | [Release Readiness Criteria](../01-requirements/RELEASE_READINESS_CRITERIA.md), [CI/CD Design](CI_CD_DESIGN.md), [Database Architecture §11](../04-technical-design/DATABASE_ARCHITECTURE.md#11-migration-strategy), [Backup and Disaster Recovery](../04-technical-design/BACKUP_AND_DISASTER_RECOVERY.md) |
| Source references | PROMPT-005 §46; RD-D11, RD-E12, RD-E14 |

---

> **A successful deployment is not a release approval.** Release gates in the Release Readiness Criteria remain unchanged; none has passed. No real paid order is enabled before the mandatory legal and operational requirements of the commercial safety gate are satisfied and the product owner approves (RD-E11, RD-E14).

## 1. Versioning

Application SemVer (`vMAJOR.MINOR.PATCH`); API `/api/v1` with additive evolution (TD-014 §1); database schema versioned by Flyway; documentation versions per the existing scheme (RD-G05).

## 2. Database migration sequencing

1. Migrations are forward-only SQL, reviewed, idempotent where possible, each with `SET lock_timeout`.
2. **Expand → migrate → contract** for breaking changes: (a) add nullable column/table and dual-write code; (b) backfill in batches by a job; (c) switch reads; (d) add constraints (`NOT VALID` then `VALIDATE CONSTRAINT`); (e) remove old column in a later release.
3. Large indexes with `CREATE INDEX CONCURRENTLY` (separate migration, non-transactional).
4. Migration job runs **before** the new application version; the previous application version must keep working against the migrated schema (backward-compatible migrations).
5. CI validates migrations against an empty database and against the previous release's schema with synthetic data.

## 3. Deployment sequencing

Backup checkpoint (verify last PITR/backup age) → migration job → backend deploy (health-checked) → frontend assets (immutable, content-hashed; old assets kept for one release so open Mini Apps keep working) → smoke tests → enable features by flag if planned.

Frontend/backend compatibility: backend supports the current and previous frontend release (additive API); frontends tolerate unknown response fields; closed enums change only with coordinated releases.

## 4. Feature flags

Stored in `platform_setting` (`features.*`); used for conditional or unapproved capabilities (converted prices, customer directory export, map pin, system withdrawal conditions, real paid orders gate) and for dark launches. Flags never bypass authorization. Flag changes are audited and require administrator MFA step-up.

**Commercial safety switch (proposed):** `features.live_payments_enabled = false` until the commercial safety gate is approved; while false, stores may be published only for invited pilot testers and checkout shows the pilot notice (exact pre-gate behavior requires owner decision — recorded in TOD-06/TOD-20 discussions).

## 5. Staging validation and production approval

Staging must pass: migrations, smoke, E2E subset, contract diff, security scan (weekly), and — before the first production release — load tests, restore drill and accessibility checks. Production deployment requires approval in the GitHub `production` environment by the product owner or delegate (RD-D11).

## 6. Rollback and data recovery

| Situation | Action |
|---|---|
| Application defect, schema compatible | Redeploy previous image digest |
| Migration failure | Migration runs in a transaction where possible → automatic rollback; non-transactional steps written to be re-runnable |
| Data corruption | Stop writes (maintenance mode), PITR to a point before the defect, reconcile (TD-027 §4), owner communication |
| Bad feature flag | Revert flag (audited) |

## 7. Release documentation

Each release: changelog entry (CHANGELOG.md), migration notes, API contract diff summary, known issues, test evidence summary, rollback notes, gate checklist references.

## 8. Rollout

| Phase | Entry | Scope | Exit |
|---|---|---|---|
| Internal staging | IM5+ | Team only, synthetic data | Milestone exit criteria |
| Pilot preparation (IM10) | All P0 milestones | Production environment, pilot sellers onboarded with test orders only | Gate 1 evidence, owner approval |
| Private pilot (P0) | Commercial safety gate approved (legal review, restore drill, security tests, runbooks) | 10 sellers, 4 weeks (RD-E12), real orders | End-of-pilot evaluation |
| Public beta (P1) | P1 gate approved (beta workload confirmed OI-043, accessibility audit, load tests) | Controlled expansion | Beta gate |
| Commercial launch | Launch gate | — | — |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
