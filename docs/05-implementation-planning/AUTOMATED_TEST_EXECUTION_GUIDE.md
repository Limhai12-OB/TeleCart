# TeleCart — Automated Test Execution Guide

| Attribute | Value |
|---|---|
| Document ID | IMP-012 |
| Version | 1.2.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-21 |
| Task | TASK-009.1 (PROMPT-009.1) |
| Related documents | [Testing Strategy](../04-technical-design/TESTING_STRATEGY.md) §IM3.1, [Acceptance Test Coverage Matrix](ACCEPTANCE_TEST_COVERAGE_MATRIX.md), [IM3 Automated Verification Report](IM3_AUTOMATED_VERIFICATION_REPORT.md), [Manual Verification Requirements](MANUAL_VERIFICATION_REQUIREMENTS.md), [CI/CD Design](CI_CD_DESIGN.md) |

## 1. One command per suite

Run from the repository root. Prerequisites: Docker Desktop running, Java 21, Node 24 and pnpm (as for development), `frontend/` dependencies installed (`scripts/dev.sh setup` once).

| Purpose | Command |
|---|---|
| All browser acceptance suites (seller, administrator, customer, catalog, layout, focus, accessibility) | `scripts/dev.sh qa all` |
| Seller acceptance | `scripts/dev.sh qa seller` |
| Administrator acceptance | `scripts/dev.sh qa admin` |
| Customer acceptance | `scripts/dev.sh qa customer` |
| Catalog and inventory | `scripts/dev.sh qa catalog` |
| Visual and responsive (layout, focus, accessibility, nine viewports; screenshot comparison on Linux only) | `scripts/dev.sh qa visual` |
| Accessibility (axe-core) and keyboard focus | `scripts/dev.sh qa a11y` |
| Backend unit, integration, database and architecture tests | `scripts/dev.sh qa backend` |
| UX audit capture: journeys J01–J14 with interaction counts, 33 routes × 15 variants, axe (≈ 16 min; not part of `all`; output in `qa-reports/audit/`) | `scripts/dev.sh qa audit` |
| Photo-input feasibility harness (browser engines; no servers) | `cd frontend && TELECART_FEASIBILITY=1 pnpm exec playwright test --config e2e/feasibility/playwright.feasibility.config.ts` |
| Open the latest browser report | `scripts/dev.sh qa report` |
| Frontend unit tests, lint, types | `cd frontend && pnpm test && pnpm lint && pnpm typecheck` |
| API contract | `scripts/dev.sh contract` |

Options: `QA_KEEP=1` keeps the isolated stack running afterwards (for debugging; remove it later with another run or `docker compose -p telecart-qa down --volumes`); `QA_SKIP_BUILD=1` reuses the last backend jar; `TELECART_E2E_WORKERS=2` runs two browser workers (default 1, suitable for 16 GB).

## 2. Reports

| Report | Location (git-ignored) |
|---|---|
| Playwright HTML (screenshots, traces and videos of failures) | `frontend/qa-reports/playwright-html/index.html` |
| Machine-readable results | `frontend/qa-reports/playwright-results.json`, `frontend/qa-reports/playwright-junit.xml` |
| Consolidated Markdown summary | `frontend/qa-reports/QA_SUMMARY.md` (counts read from the result files only) |
| Backend reports | `backend/target/surefire-reports/` (JUnit XML and text) |
| Acceptance criteria coverage | [ACCEPTANCE_TEST_COVERAGE_MATRIX.md](ACCEPTANCE_TEST_COVERAGE_MATRIX.md) |

In CI the same browser reports are uploaded as the `acceptance-reports` artifact (7 days) and the summary appears on the job summary page.

## 3. Environment isolation (what the runner guarantees)

| Resource | Developer environment | Automated acceptance run |
|---|---|---|
| Docker Compose project | `telecart` (default) | `telecart-qa` |
| PostgreSQL | 5432, volume of the dev project | 55440, volume of `telecart-qa`, removed after the run |
| Mailpit | 1025 / 8025 | 11030 / 18030 |
| Backend | 8080 / 8081 | 18180 / 18181, started and stopped by the runner |
| Customer gateway | 3100 | 13110 |
| Seller gateway | 3200 | 13120 |
| Browser apps | 3000–3003 | 14100–14103 |
| Object storage | `~/.telecart/storage` (default) | `.qa/storage`, removed after the run |
| Secrets | `.env` | `.qa/qa.env`: new random database passwords, encryption key, webhook secret, synthetic bot token and administrator password per run; never printed |
| Accounts and data | the owner's | synthetic sellers, stores, products and images created by the tests |

The runner clears every inherited `TELECART_*` variable before loading its own environment, never reads `.env`, never sends Telegram messages (synthetic token; the Bot API is not called) and never touches the owner's containers, volumes or storage. Backend tests (`qa backend`) use Testcontainers, which create and remove their own PostgreSQL containers.

## 4. Writing tests

- Browser acceptance tests live in `frontend/e2e/acceptance/`; use the fixtures in `fixtures.ts`: `seller` (a new signed-in synthetic seller with API factories for stores, categories, products, variants, transitions and stock) and `app` (seller page object, axe check).
- Locate elements by role, label and visible text; wait with `expect(...)` assertions, never fixed sleeps.
- Every test creates its own data; never depend on another test or on data left behind.
- Retries are disabled (`retries: 0`): a flaky test must fail and be fixed, not pass on a second attempt.
- Visual baselines are Linux images generated in the official Playwright container and are adopted only after the differences are inspected (see the Testing Strategy).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-18 | TASK-009.1 | Initial guide. |
| 1.1.0 | 2026-12-19 | TASK-011 | UX audit capture suite and photo-input feasibility harness (test-only). |
| 1.2.0 | 2026-12-21 | TASK-014A | Seller gateway and Seller Mini App ports; the `customer` suite includes `e2e/seller-gateway.spec.ts`. |
