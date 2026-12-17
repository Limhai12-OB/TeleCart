# TeleCart — Infrastructure and Deployment Architecture

| Attribute | Value |
|---|---|
| Document ID | TD-025 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Define local, staging and production environments, compare deployment approaches and recommend an initial topology. |
| Related documents | [System Architecture](SYSTEM_ARCHITECTURE.md), [Backup and Disaster Recovery](BACKUP_AND_DISASTER_RECOVERY.md), [Environment Configuration](../05-implementation-planning/ENVIRONMENT_CONFIGURATION.md), [CI/CD Design](../05-implementation-planning/CI_CD_DESIGN.md) |
| Source references | PROMPT-005 §35, §40; RD-D05, RD-D06, RD-D11 |

---

> Nothing was provisioned, purchased or deployed. Costs are unverified placeholders.

## 1. Local development (MacBook Pro §§IM4§§, 16 GB RAM)

| Component | How it runs | Profile | Memory budget (approx.) |
|---|---|---|---|
| PostgreSQL 18 | Docker container (official multi-arch image, ARM64) | default | 300–500 MB |
| S3 emulator | Docker container (MinIO or another S3-compatible emulator with ARM64 image; license to confirm at IM0) | default | 150–300 MB |
| Email capture | Docker container (Mailpit, ARM64 image to confirm) | `mail` (optional) | 50 MB |
| Backend | Runs on the host from the IDE or `./mvnw spring-boot:run` (JDK 21 ARM64) | — | 0.6–1.0 GB |
| Frontends | Vite dev servers on the host, started per app as needed | — | 200–400 MB each |
| Telegram | **No live bot required**: Mini App developed in a browser with a test-init-data generator signed by a local fake bot token; optional personal test bot via tunnel only when explicitly configured | `telegram-tunnel` (optional) | — |
| Redis | Not used | — | — |

Docker Compose profiles keep optional services off by default. Expected total under 3 GB with one frontend running, leaving headroom on 16 GB. No production data is ever used locally (RD-D11).

## 2. Staging

Production-like configuration on the same topology as production at smaller size; separate cloud account or project where the provider supports it; separate database, object storage buckets, secrets and **test Telegram bot** (own Mini App URL, V-22); synthetic data only; access restricted (basic auth or IP allow-list in front of the dashboards, plus normal authentication); deployment validation suite (smoke, migration check, contract test, E2E subset); used for load, restore and security testing.

## 3. Production options compared

| Criterion | A. Single VPS (everything in Docker Compose, self-managed PostgreSQL) | B. Managed PaaS for app + managed PostgreSQL | C. Hybrid: VM with Docker Compose for proxy + app; managed PostgreSQL; S3-compatible storage |
|---|---|---|---|
| Operational complexity | Highest DB burden (backups, WAL archiving, upgrades, tuning) | Lowest | Low–medium |
| Cost (unverified) | Lowest (one VM ~ low tens USD/month placeholder) | Highest | Medium (VM + managed DB) |
| Availability | One host for everything | Provider HA options | App host SPOF; DB HA optional |
| Security | Full control; full responsibility | Provider-hardened | DB patched by provider; app host hardened by us |
| Backups / PITR | Must build (pgBackRest/WAL-G to object storage) | Built-in PITR (verify) | Built-in PITR (verify) |
| Network isolation | Host firewall | Provider VPC | VPC/private networking between VM and DB (verify) |
| Scalability | Vertical only | Easy horizontal | Add a second app VM + load balancer later |
| Recovery | Rebuild VM + restore DB (hours) | Provider tooling | Rebuild VM from image/IaC; DB PITR |
| Docker/GitHub Actions direction | Yes | Partially (PaaS-specific deploy) | Yes |

**Recommendation (proposed, ADR-025): option C (hybrid)** for staging and the pilot, in a Singapore region of one provider for latency to Cambodia (to verify by measurement). Option A remains an acceptable lower-cost fallback if the owner rejects managed-database cost, provided WAL archiving and restore tests are implemented before pilot.

## 4. Production topology (option C)

```mermaid
flowchart TB
    Internet((Internet)) --> DNS[DNS + optional CDN/WAF for static media]
    DNS --> VM
    subgraph VPC["Provider private network (Singapore region, to verify)"]
        subgraph VM["App VM (2–4 vCPU, 4–8 GB RAM, proposed)"]
            CAD[Caddy reverse proxy :443\nstatic SPAs, TLS, headers]
            APP[TeleCart app container\nweb + worker roles]
            CAD --> APP
        end
        PG[(Managed PostgreSQL 18\nprivate endpoint, PITR)]
        APP --> PG
    end
    APP --> S3[(Object storage:\npublic-media, private)]
    APP --> TGAPI[[Telegram Bot API]]
    APP --> MAIL[[Email provider]]
    APP --> OBS[[Monitoring / error tracking]]
    PG -. automated backups + PITR .-> PGB[(Provider backup storage)]
    PG -. nightly logical dump .-> OFF[(Off-account encrypted backup bucket)]
    S3 -. daily replication .-> OFF
```

| Item | Design |
|---|---|
| TLS | Caddy automatic certificates (ACME); TLS 1.2+; HSTS |
| Containers | One app image (same artifact for web/worker), Caddy image, migration job image (same app image with `migrate` command) |
| Process management | Docker restart policies; health checks; `docker compose` deployment driven by CI over SSH with a restricted deploy user |
| Secrets | Provider secret manager or root-only env files on the VM populated by CI from GitHub Environment secrets; never in images |
| Firewall | Inbound 80/443 only; SSH from admin IPs or provider console; DB not publicly reachable |
| OS hardening | Automatic security updates, non-root containers, read-only root filesystem for the app container, minimal packages |
| Scaling path | 1) bigger VM; 2) separate worker container; 3) second app VM + provider load balancer (sessions in DB make this stateless); 4) read replica for reporting |

## 5. Single points of failure and availability

| SPOF | Impact | Mitigation | Residual |
|---|---|---|---|
| App VM | Full outage until restart/rebuild | Restart policy; image-based rebuild runbook (< 1 h target); snapshots | Outage minutes–hours |
| Managed PostgreSQL single instance | Outage during failure/maintenance | Provider HA standby (extra cost, owner decision); PITR | Depends on plan |
| Region | Regional outage | Off-account backups in another region; manual rebuild | Hours (RTO 4 h target) |
| Telegram | Bot/Mini App unavailable | Outside control; dashboard fallback | — |
| Deploy | Bad release | Health-checked rollout; rollback to previous image (IMP-006) | Minutes |

**A low-cost single-VM topology does not automatically satisfy the 99.5% monthly availability target (≈ 3.6 hours of downtime per month).** It may meet it if failures are rare and recovery is fast, but this is unproven. Planned maintenance counts against the target and needs 48 h notice (RD-D05).

## 6. Capacity planning (targets, not results)

| Target | Planning assumption |
|---|---|
| Pilot 200 concurrent users, 20 checkouts/min | One 2 vCPU/4 GB VM + small managed PostgreSQL expected to be sufficient — **must be confirmed by k6 load test** (TD-028 §6) |
| Beta 1,000 concurrent users, 100,000 SKUs | 4 vCPU/8 GB VM or two app VMs; larger DB tier; CDN for media — confirm with load test (OI-043) |
| Connection pool | Web 20, worker 10 (proposed) within DB tier connection limits |
| Load shedding | Proxy concurrency limits; rate limits; 503 with `Retry-After` when DB pool wait exceeds 2 s (proposed) |

## 7. Estimated operating costs (unverified)

| Item | Pilot placeholder | Status |
|---|---|---|
| App VM | Low tens of USD/month | Unverified — quote required |
| Managed PostgreSQL (small, PITR) | Tens of USD/month | Unverified |
| Object storage + egress | Single-digit to low tens USD/month at pilot volume | Unverified |
| Backup storage (second account/region) | Single-digit USD/month | Unverified |
| Email | Free tier or low cost at pilot volume | Unverified |
| Monitoring/error tracking | Free tiers may suffice | Unverified |
| Domain and DNS | Low | Unverified |

Assumptions: pilot of 10 sellers; < 10 GB database; < 50 GB objects; Singapore region. Owner approval of provider and budget is required (TOD-08, TOD-20).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
