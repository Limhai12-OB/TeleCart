# TeleCart — Backup and Disaster Recovery

| Attribute | Value |
|---|---|
| Document ID | TD-027 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Design backups, point-in-time recovery, restore testing and the disaster recovery runbook. |
| Related documents | [Infrastructure and Deployment](INFRASTRUCTURE_AND_DEPLOYMENT_ARCHITECTURE.md), [Observability and Operations](OBSERVABILITY_AND_OPERATIONS.md), [ADR-026](ARCHITECTURE_DECISION_RECORDS.md) |
| Source references | PROMPT-005 §39; RD-D06; NFR-BDR-001 to NFR-BDR-006; OI-039 |

---

> **Approved requirements preserved (RD-D06):** daily full backup; hourly incremental backup or equivalent recoverability; 30-day retention; RPO ≤ 1 hour; RTO ≤ 4 hours; separate encrypted backup storage; restore verification before pilot; monthly restore testing; post-recovery reconciliation. **None has been demonstrated** (OI-039).

## 1. Strategy

| Data | Mechanism | Frequency | Retention | Location | Encryption |
|---|---|---|---|---|---|
| PostgreSQL | Point-in-time recovery: daily base backup + continuous WAL archiving (managed provider PITR, or pgBackRest/WAL-G in option A) | Base daily; WAL continuous (archive timeout ≤ 5 min, proposed) — exceeds the hourly-incremental requirement | 30 days | Provider backup storage | Provider-managed |
| PostgreSQL (independent copy) | Nightly logical dump (`pg_dump -Fc`) | Daily | 30 days | Separate account/region bucket | Encrypted before upload (age/GPG key held offline) |
| Object storage (private) | Bucket versioning + daily replication/sync of new objects | Daily | 30 days of noncurrent versions; replicated copies 30 days after deletion | Separate account/region bucket | Server-side + client-side for evidence (proposed) |
| Object storage (public media) | Derivatives rebuildable from private originals | — | — | — | — |
| Configuration | Infrastructure files and Compose files in Git; secrets in the secret store with documented recreation procedure; platform settings in DB | On change | Git history | Git + secret store | — |
| Audit chain anchor | Daily hash of the last audit row exported with the dump | Daily | 30 days | Backup bucket | Encrypted |

**How the targets could be met.** With WAL archived at least every 5 minutes, the recoverable point after a primary loss is within minutes (RPO ≤ 1 h with margin), provided archiving is monitored. RTO ≤ 4 h assumes: provisioning a new DB from PITR (provider-dependent, typically tens of minutes for pilot-size data — unverified), redeploying the app image (< 30 min), restoring objects (only if the bucket itself is lost), and running post-recovery reconciliation (< 1 h). These durations are estimates to be **measured** in restore drills.

## 2. Key management

Backup encryption keys are separate from production credentials, stored in the secret store and an offline sealed copy held by the product owner (procedure to approve). Production hosts have write-only credentials to the backup bucket (no read/delete); deletion protection/object lock enabled where the provider supports it (to verify).

## 3. Integrity verification

- Checksums recorded for every dump and verified on upload.
- Weekly automated restore of the latest dump into an isolated database, followed by: schema version check, row counts per table, inventory integrity check (FR-INV-022), audit hash-chain verification, sample object fetch.
- Results recorded in `job_run` and reported; failure alerts (TD-026).

## 4. Restore sequencing (disaster recovery runbook outline)

1. **Declare** incident; freeze deployments; enable maintenance page; record start time.
2. **Choose recovery point** (latest consistent time before the incident; for data corruption, the last known good time).
3. **Restore database** via PITR to a new instance (or restore the latest dump if PITR unavailable).
4. **Verify** schema version, counts, integrity checks.
5. **Restore objects** if needed (replicated bucket → new bucket; update configuration).
6. **Deploy application** pointing to restored resources in **maintenance mode**: workers paused (outbox relay, deadline jobs, notifications disabled by feature flag).
7. **Post-recovery reconciliation (NFR-BDR-006):** list orders in Awaiting payment, Pending verification, reconciliation states and Mismatch reconciliation; compare with evidence and seller confirmations made after the recovery point (sellers may have verified payments that the restored DB no longer shows); re-run inventory integrity; review outbox events created after the recovery point (they are lost; regenerate notifications by re-emitting current-state events where needed); communicate deadlines extended where the outage prevented customer action (requires owner decision per incident — no automatic extension policy exists).
8. **Resume** workers; monitor backlog; lift maintenance mode.
9. **Report** RPO/RTO achieved; post-incident review.

## 5. Recovery environment

Restores are practiced in staging's account (isolated network, no outbound Telegram/email: provider credentials replaced with sinks) using production backups only when approved and with access restricted; otherwise drills use staging backups. Production personal data must not be copied to developer machines (RD-D11).

## 6. Testing schedule

| Test | When | Evidence |
|---|---|---|
| Full restore drill with timing | Before pilot (gate) and monthly | Drill record: recovery point, timings per step, verification results |
| Weekly automated dump restore | Weekly | `job_run` |
| Object restore sample | Monthly | Drill record |
| Tabletop incident exercise | Before pilot (NFR-BDR-005) | Exercise record |

## 7. Dependencies

Provider PITR capabilities, restore times and object-lock support are **unverified** (OI-034, OI-033). Backup cost and second-account setup require owner approval.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
