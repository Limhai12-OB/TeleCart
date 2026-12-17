# TeleCart — Repository Structure

| Attribute | Value |
|---|---|
| Document ID | IMP-003 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Proposed monorepo layout and ownership of code, contracts, migrations and configuration. |
| Related documents | [ADR-003, ADR-004](../04-technical-design/ARCHITECTURE_DECISION_RECORDS.md), [Development Standards](DEVELOPMENT_STANDARDS.md), [CI/CD Design](CI_CD_DESIGN.md) |
| Source references | PROMPT-005 §43 |

---

No application directory is created by this task; the structure is created in IM0.

```
TeleCart/
├── AGENTS.md, README.md, .gitignore
├── backend/
│   ├── pom.xml, mvnw, .mvn/
│   └── src/
│       ├── main/java/com/telecart/<module>/{api,web,application,domain,infrastructure}/
│       ├── main/resources/
│       │   ├── application.yml, application-<profile>.yml   # no secrets
│       │   ├── db/migration/V<yyyymmddhhmm>__<module>_<summary>.sql
│       │   └── i18n/messages_{km,en}.properties              # problems, bot and email templates
│       └── test/java/…  (unit, integration, architecture, contract tests; fixtures under test/resources)
├── frontend/
│   ├── package.json, pnpm-workspace.yaml, pnpm-lock.yaml
│   ├── apps/customer-miniapp/   apps/seller-dashboard/   apps/admin-dashboard/
│   └── packages/ui/   packages/api-client/   packages/i18n/   packages/telegram/   packages/config/ (eslint, tsconfig, tailwind preset)
├── infrastructure/
│   ├── docker/                 # Dockerfiles (app, migration job, caddy config)
│   ├── compose/                # compose.yaml (local), compose.staging.yaml, compose.production.yaml — no secrets
│   ├── caddy/                  # Caddyfile templates
│   └── runbooks/               # operational runbooks (markdown)
├── scripts/                    # dev helpers: generate test init data, seed synthetic data, openapi lint, secret scan
├── docs/
│   ├── 00-discovery … 03-product-design
│   ├── 04-technical-design/contracts/telecart-api-v1.openapi.yaml   # authoritative API contract
│   └── 05-implementation-planning/
├── .github/
│   ├── workflows/              # created in IM0 (designed in IMP-005)
│   ├── CODEOWNERS, pull_request_template.md, dependabot.yml (or renovate.json)
└── .env.example files          # per app/environment, placeholders only
```

| Concern | Location and owner |
|---|---|
| Backend modules | `backend/src/main/java/com/telecart/<module>` — module owner per TD-006 |
| Frontend apps | `frontend/apps/*`; shared design system `frontend/packages/ui` (owns CMP-* components and tokens) |
| Shared API types | `frontend/packages/api-client` generated from the contract (generated files committed or generated in CI — decide at IM0; recommendation: generate in CI and at install) |
| Contract ownership | `docs/04-technical-design/contracts/` — changed in the same PR as the backend change; CI diff against runtime OpenAPI |
| Database migrations | `backend/src/main/resources/db/migration` — forward-only, reviewed SQL |
| Test fixtures | Backend `src/test/resources/fixtures`; frontend `apps/*/test/fixtures`; synthetic only |
| Infrastructure configuration | `infrastructure/` — no secrets; environment values supplied by secret stores |
| Developer scripts | `scripts/` — POSIX shell or Node; no production credentials |
| Documentation | `docs/` — governed by AGENTS.md §11 |
| Environment examples | `.env.example` next to each consumer (backend, each frontend app, compose) with placeholders (IMP-004) |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
