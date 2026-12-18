# TeleCart — CI/CD Design

| Attribute | Value |
|---|---|
| Document ID | IMP-005 |
| Version | 1.1.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Design GitHub Actions workflows, branch protection, artifacts and deployment controls. |
| Related documents | [Repository Structure](REPOSITORY_STRUCTURE.md), [Release and Migration Strategy](RELEASE_AND_MIGRATION_STRATEGY.md), [Testing Strategy](../04-technical-design/TESTING_STRATEGY.md) |
| Source references | PROMPT-005 §37; RD-D11, NFR-MAINT-006, NFR-MAINT-008, NFR-SEC-012, NFR-SEC-014 |

---

> **Design only.** No executable workflow file is created by this task (`.github/workflows/` is created in IM0 after approval).

## 1. Workflows

| Workflow | Trigger | Jobs (in order; parallel where independent) |
|---|---|---|
| `pr-validation` | Pull request to `main` | **changes** (path filter) → **backend**: compile, unit tests, integration tests (Testcontainers), architecture tests, migration validation (apply all migrations to empty PostgreSQL 18 and to the previous release schema), OpenAPI diff (runtime vs contract) → **frontend**: install (frozen lockfile), type check, lint, unit/component tests, build per app, bundle-size check, generated API types compile → **contract**: OpenAPI lint and reference validation → **security**: secret scan (gitleaks) on the diff, dependency scan (OWASP dependency-check / `pnpm audit` / GitHub dependency review), license inventory → **docs**: markdown link check |
| `main-build` | Push to `main` | All of the above + container image build (app, migration job), image scan (Trivy), SBOM generation, push to registry tagged with commit SHA |
| `deploy-staging` | After `main-build` success (automatic) | Pull image by digest → run migration job → rolling restart → smoke tests → E2E subset → ZAP baseline (scheduled weekly instead of every deploy) |
| `deploy-production` | Manual dispatch with release tag; **GitHub Environment `production` with required reviewers (product/technical owner)** | Verify image digest = staging-validated digest → backup checkpoint → migration job → deploy → smoke tests → automatic rollback on failure |
| `nightly` | Schedule | Full E2E, longer concurrency suites, dependency update check |
| `restore-drill` | Monthly schedule + manual | Restore latest backup into isolated environment and run verification (TD-027 §3) |

## 2. Branch protection (recommendation)

`main` protected: pull requests required; at least one approving review (product owner or designated technical reviewer); required status checks = `pr-validation` jobs; linear history; no force pushes; no deletions; signed commits optional; CODEOWNERS for `docs/04-technical-design/contracts/`, `db/migration/`, `infrastructure/`, `.github/`.

## 3. Artifacts and versioning

| Artifact | Naming |
|---|---|
| Backend image | `ghcr.io/<org>/telecart-app:<git-sha>` + release tag `vMAJOR.MINOR.PATCH` |
| Migration image | Same image, command `migrate` |
| Frontend bundles | `customer-<sha>.tar.gz`, `seller-<sha>`, `admin-<sha>` (or built into the Caddy image) |
| SBOM / scan reports | Attached to the workflow run and release |

Application version: SemVer tags on `main`; the API contract has its own `info.version` (v1 line).

## 4. Secrets and least privilege

- Secrets stored per **GitHub Environment** (`staging`, `production`), never in repository variables used by PR workflows; PRs from forks get no secrets.
- `GITHUB_TOKEN` permissions minimal per job (`contents: read` default; `packages: write` only in image push).
- Deployment uses a dedicated SSH key or provider OIDC role restricted to the deploy user/action; production key usable only by the `production` environment after approval.
- Third-party actions pinned by commit SHA; Dependabot/Renovate updates them.
- Build caching: Maven repository cache keyed by `pom.xml` hash; pnpm store cache keyed by lockfile; Docker layer cache via registry. Caches never contain secrets.

## 5. Rollback

Deployments keep the previous image digest; rollback = redeploy previous digest (migrations are backward compatible per IMP-006). Data rollbacks are never automatic (restore procedure TD-027).

## Quality gates (TASK-009.1)

| Gate | When | Contents |
|---|---|---|
| Backend | Every push and pull request | Build, unit, integration (Testcontainers), architecture and contract route conformance tests; reports uploaded on failure |
| Frontend | Every push and pull request | Lint, format, types, unit tests, builds |
| API contract | Every push and pull request | OpenAPI validation, catalog consistency, generated types |
| Security | Every push and pull request | Secret scan, dependency scan (OSV) |
| End-to-end | After the backend gate | Browser acceptance on the real backend, gateway security, layout, keyboard focus, axe accessibility and Linux screenshot comparison; the `acceptance-reports` artifact (HTML, JSON, JUnit; 7 days) is uploaded always and the QA summary is written to the job summary |
| Responsive sweep | Nightly (20:00 UTC) and on manual dispatch | Nine-viewport layout sweep of every screen |

No retries are configured and skipped tests are reported as skipped; a gate passes only if its tests pass. Workflow permissions stay `contents: read`.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
| 1.1.0 | 2026-12-18 | TASK-009.1 | Quality gates. |
