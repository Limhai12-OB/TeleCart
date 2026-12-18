# TeleCart — Development Standards

| Attribute | Value |
|---|---|
| Document ID | IMP-002 |
| Version | 1.3.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Coding, testing, Git and documentation standards for implementation tasks. |
| Related documents | [AGENTS.md](../../AGENTS.md), [Backend Architecture](../04-technical-design/BACKEND_ARCHITECTURE.md), [Frontend Architecture](../04-technical-design/FRONTEND_ARCHITECTURE.md), [API Design Standard](../04-technical-design/API_DESIGN_STANDARD.md), [Repository Structure](REPOSITORY_STRUCTURE.md) |
| Source references | PROMPT-005 §44 |

---

AGENTS.md remains authoritative; this document adds technical conventions.

## 1. Naming

| Area | Convention |
|---|---|
| Java | Packages `com.telecart.<module>.<layer>`; classes PascalCase; use-case services `<Noun>CommandService` / `<Noun>QueryService`; DTOs as records named after OpenAPI schemas; no `I`-prefixed interfaces; no generic `BaseService`/`BaseEntity` beyond a tiny `@MappedSuperclass` for `id`/`version` if justified |
| TypeScript | Files kebab-case; components PascalCase; hooks `useX`; API types from generated package only |
| Database | snake_case, singular tables, constraint prefixes `pk_`, `fk_`, `uq_`, `ck_`, `ix_` (TD-011 §1) |
| API | TD-014 |
| Events | `<context>.<aggregate>.<past_tense>` v1 |
| Error codes | UPPER_SNAKE, stable, registered in the contract |

## 2. Formatting and linting

Java: Spotless with Palantir or Google Java Format (decide at IM0), Error Prone or SpotBugs (candidate), compiler warnings as errors in CI. TypeScript: strict mode, ESLint (typescript-eslint, react-hooks, jsx-a11y), Prettier. SQL migrations: sqlfluff (candidate). Markdown: link check in CI.

## 3. Error handling, logging and transactions

- Throw typed business exceptions with problem codes; no catching and ignoring; no stack traces to clients (TD-007 §5).
- Log with structured fields and correlation id; never log secrets or personal data (TD-018 §4).
- `@Transactional` only on application services; no network calls inside transactions; lock aggregate roots first (TD-013).
- Money only via `Money`; no `double`/`float` for amounts (ArchUnit rule); time only via `Clock`/DB `now()`.

## 4. Authorization

Every store-scoped use case calls `requireOwnedStore` (or the customer/admin equivalent) before any read or write; every new endpoint ships with positive and negative authorization tests (TD-017 §7) and an isolation test.

## 5. Dependency management

Lockfiles committed (Maven wrapper + plugin versions pinned; `pnpm-lock.yaml`); weekly automated update PRs; license inventory generated in CI (NFR-MAINT-004); new dependencies need a short justification in the PR. **No open-source license is added to the repository** (AGENTS.md §8.1).

## 6. Testing

Tests accompany every change (AGENTS.md §9); acceptance criteria referenced by ID in test names or tags (`@Tag("PAC-ORD-003")`); concurrency and idempotency tests for every money/stock command; results reported truthfully.

## 7. Git and pull requests

- Conventional Commits `type(scope): summary`; short-lived feature branches when instructed; stage only intended files; secret scan of the staged diff before every commit; no force push or history rewriting without approval; never push without authorization (AGENTS.md §14).
- PR template: summary, linked requirement/ADR/milestone, acceptance criteria checklist with evidence, tests run (with output summary), security considerations, migration notes, documentation updated.

## 8. Documentation updates

Behavior, scope, API, schema or status changes update the affected documents in the same change (AGENTS.md §11): OpenAPI contract, schema specification, traceability matrix, PROJECT_STATUS, CHANGELOG, DOCUMENTATION_INDEX.

## 9. Definition of Done (every implementation task and milestone)

1. Working functionality for the task scope only.
2. Automated tests for its acceptance criteria, including authorization, isolation, idempotency and concurrency where relevant; all CI checks green.
3. Security checks: secret scan clean; dependency scan without unresolved critical findings; threat-model items for the feature addressed.
4. Migration validated (applies to empty DB and previous release DB; backward compatible).
5. OpenAPI contract and generated types consistent.
6. Documentation synchronized.
7. Acceptance criteria evidence recorded (Pass/Fail/Blocked).
8. Execution report delivered; stop for review.

## UI definition of done (from IM3)

A screen is complete only when it: reuses `@telecart/ui` components and tokens; follows the form structure (label, control, hint, error; `FormGrid`; `FormActions`); reserves space for icons; supports light and dark themes and English and Khmer; handles loading, empty and error states; works at the nine reference viewports; has accessible labels, keyboard access and visible focus; has functional tests; is added to `e2e/visual/screens.ts` so layout checks cover it; and, when it is high-risk, has a screenshot baseline. Backend tests passing is not enough.

## IM3 conventions (TASK-009)

- Money: exact decimal strings in the API; USD up to 2 decimals, KHR whole riel; refuse, never round. The client applies the same rule before sending.
- Stock: change balances only together with an insert into `inventory_movement`, in one transaction; lock balance rows in ascending variant id order.
- Lists: server-side filters and cursor pages; results in the UI are keyed by their request so stale data is never shown as current.
- Accessible names: when a visually hidden suffix completes a button name, tests match with a pattern (name computation may drop the separating space).

## Milestone quality standard (TASK-009.1, permanent)

Every implementation milestone delivers, before it is offered for acceptance:

1. Acceptance criteria with traceability to requirements and to the tests that verify them (coverage matrix updated).
2. Unit and integration tests for the new rules, including database behaviour on real PostgreSQL.
3. Browser acceptance tests for every new user-facing workflow, runnable with `scripts/dev.sh qa <suite>`.
4. Security and authorization tests: cross-store and cross-role denial, validation, CSRF where applicable.
5. Relevant accessibility checks (axe on new screens, keyboard focus) and layout checks at the reference viewports.
6. A regression test for every defect found, recorded in the QA defect register.
7. An automated verification report with actual executed counts by suite and CI results.
8. An explicit list of the remaining manual checks (real Telegram clients and devices, live providers, human visual and usability review, legal and commercial approvals).

Manual verification is never removed only to claim full automation.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
| 1.1.0 | 2026-12-18 | TASK-008.1 | UI definition of done from IM3. |
| 1.2.0 | 2026-12-18 | TASK-009 | IM3 conventions. |
| 1.3.0 | 2026-12-18 | TASK-009.1 | Permanent milestone quality standard. |
