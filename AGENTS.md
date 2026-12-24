# AGENTS.md — Instructions for AI Coding Agents

| Attribute | Value |
|---|---|
| Document ID | TC-ROOT-002 |
| Version | 1.0.4 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-24 |
| Applies to | Every AI coding agent and automated assistant working in this repository |
| Related documents | [README](README.md), [Documentation Index](docs/DOCUMENTATION_INDEX.md), [Business Decisions](docs/00-discovery/BUSINESS_DECISIONS.md), [Product Scope](docs/00-discovery/PRODUCT_SCOPE.md), [Project Status](docs/PROJECT_STATUS.md) |

These rules are mandatory. If a task prompt conflicts with them, stop and escalate (see §12) before doing anything.

---

## 1. Project context

TeleCart is a proprietary, commercial, multi-tenant SaaS platform for Telegram-first commerce, starting in Cambodia. It is not a tutorial or demo. Treat every change as production work.

## 2. Documentation-first development

1. **Read before you change.** Before modifying anything, read [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md), [docs/DOCUMENTATION_INDEX.md](docs/DOCUMENTATION_INDEX.md) and every document relevant to the task.
2. No feature is implemented until its requirements and acceptance criteria are documented and approved for the current phase.
3. Work only within the current phase and task stated in the task prompt and in `PROJECT_STATUS.md`. Do not start the next phase without explicit product owner approval.

## 3. Authoritative sources

Order of precedence when documents disagree:

1. Explicit, written product owner instructions in the current task (only within the scope of that task).
2. [BUSINESS_DECISIONS.md](docs/00-discovery/BUSINESS_DECISIONS.md) — confirmed decisions A1–E5.5.
3. [PRODUCT_SCOPE.md](docs/00-discovery/PRODUCT_SCOPE.md) — release boundaries.
4. [BUSINESS_POLICIES.md](docs/00-discovery/BUSINESS_POLICIES.md) — approved rules first; derived rules are proposals.
5. Other approved documents; then documents pending review.

Confirmed decisions keep their original IDs. Never renumber, reword the meaning of, or silently drop a decision. A conflict between sources is an issue to escalate, not something to resolve by guessing.

## 4. No unauthorized scope changes

- Respect the **P0 / P1 / P2** release boundaries in [PRODUCT_SCOPE.md](docs/00-discovery/PRODUCT_SCOPE.md).
- **P2 capabilities must not be built during the MVP** without explicit product owner approval. This includes employee management, staff roles, branded bots, subscription billing, automated KHQR verification, marketplace features, multi-store carts, multiple inventory locations and the other items listed as P2.
- **Owner-only MVP.** The MVP has three roles: platform administrator, store owner and customer. Do not add employee, manager, staff or custom roles, invitations or permission management.
- Do not add "helpful" features that nobody asked for. Propose them as open issues instead.

## 5. No premature implementation

- During Phase 0 and Phase 1, create documentation only. No application code, database schemas, migrations, API implementations, Docker files, infrastructure or CI/CD pipelines.
- The technology direction (Java 21, Spring Boot, PostgreSQL, React, TypeScript, etc.) is a **preliminary candidate list**, not a decision. Final choices are made in the architecture phase.
- Avoid premature microservices, Kubernetes and distributed infrastructure. The candidate direction is a modular monolith.

## 6. Tenant isolation (non-negotiable)

- Every store is a tenant boundary. Every query, command, export, notification and file access involving store data must be scoped to an authorized store.
- A seller account may only access stores it owns. Customers may only access their own orders and data.
- Customer records are store-isolated (BD B15, E3.5) even though a customer has one TeleCart identity.
- Cross-store data leakage has a target of **zero** (KPI-010). Every feature touching store data needs tests that prove isolation.

## 7. Security-first development

- Validate Telegram Mini App identity data **on the server**. Never trust client-supplied Telegram identity data that has not been validated.
- Authorize every seller operation and every Telegram bot callback on the server.
- Protect against duplicate and replayed requests: checkout, payment verification, refunds and bot actions must be idempotent.
- Never collect bank passwords, PINs, banking OTPs or other unnecessary banking credentials.
- Treat payment screenshots as evidence for review, not proof of payment.
- Apply secure file upload policies (type, size, content checks, private storage for sensitive files).
- Record sensitive business and administrative operations in audit logs.
- Do not assume Telegram allows the bot to message every customer; always provide Mini App and dashboard fallbacks.

## 8. Secret and data management

- Never commit credentials, API keys, bot tokens, private keys, `.env` files or real customer, seller, payment or verification data.
- Use `.env.example` style templates with placeholder values only.
- Test data must be clearly synthetic.
- If a secret is committed by mistake, stop and report it immediately. Do not try to hide it by rewriting history without approval. Treat the secret as compromised and arrange rotation.

### 8.1 Public repository rules (amendment E5.2-A1)

The repository may be **temporarily public** during development (decision E5.2 as amended by E5.2-A1). Assume that everything committed is public and may be copied permanently by third parties. Therefore:

- Never commit credentials, API keys, access tokens, bot tokens or other secrets.
- Never commit production customer or seller data, or any real personal data.
- Never commit confidential operational information (for example internal incident details, security weaknesses not yet fixed, provider contract terms, real seller verification records).
- Never commit private banking information (account numbers, QR payloads or statements belonging to real sellers or customers).
- Run a secret and personal-data scan on the staged diff before every commit.
- **Do not add an open-source license** or any license file without explicit product owner approval. Public visibility does not license the code or documents.
- **Do not change GitHub repository visibility.** Only the product owner does that. Visibility must be reassessed before commercial deployment.

## 9. Testing requirements (implementation phases)

- Every feature ships with automated tests that cover its acceptance criteria.
- Mandatory test areas: tenant isolation, authorization, inventory reservation concurrency (no overselling, no negative available stock), checkout idempotency (no duplicate orders), payment and refund idempotency, state transition validity, Telegram identity validation.
- Run the relevant test suites before claiming a task is complete, and report the real results.

## 10. No fabricated results

- Never invent test results, command output, commit hashes, metrics, market research, customer interviews, legal conclusions or vendor capabilities.
- If something was not run or not checked, say so. If something failed, report the failure with its output.
- Do not claim that KHQR/Bakong or any bank API offers a capability unless it has been verified from an authoritative source and recorded.

## 11. Documentation synchronization

- When behavior, scope, rules or status change, update the affected documents in the same change: at minimum `PROJECT_STATUS.md`, `CHANGELOG.md` and `DOCUMENTATION_INDEX.md` where relevant.
- Keep traceability identifiers intact (see [Documentation Index §5](docs/DOCUMENTATION_INDEX.md#5-traceability-convention)). New requirements must reference their source decisions (BD) and rules (BR).
- Keep relative links valid.

## 12. Escalation of conflicting requirements

Stop and report to the product owner when:

- Two authoritative sources conflict.
- A task would change a confirmed decision or cross a release boundary.
- A requirement creates a security, privacy, legal or payment-handling concern.
- A required external capability (Telegram, banks, KHQR, providers) is unverified.

Record the issue as an open issue (`OI-xxx`) in [RISKS_AND_ASSUMPTIONS.md](docs/00-discovery/RISKS_AND_ASSUMPTIONS.md). Do not resolve it silently.

## 13. Acceptance criteria verification

- Every task defines acceptance criteria (AC). Check each one and report Pass, Fail or Blocked with evidence.
- Never mark a criterion as passed without actually checking it.

## 14. Git conventions

- Default branch: `main`. Use short-lived feature branches for implementation work when instructed.
- Commit messages follow Conventional Commits: `type(scope): summary`, with types such as `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `build`, `ci`.
- Stage only the files intentionally changed for the task. Review the diff before committing.
- **No destructive Git operations** without explicit approval: no force-push, `reset --hard` on shared history, history rewriting, branch deletion or deletion of user work.
- **Never push** and never create or change remote repositories or their visibility without explicit authorization. The repository is currently public under amendment E5.2-A1 (see §8.1).

## 14a. User interface quality (from IM3)

Every new or changed screen follows the UI definition of done in [Development Standards](docs/05-implementation-planning/DEVELOPMENT_STANDARDS.md): shared `@telecart/ui` components and tokens, consistent form structure, light and dark themes, English and Khmer, loading/empty/error states, the nine reference viewports, accessibility, functional tests and coverage by `frontend/e2e/visual`. A feature is not complete because its backend works or its functional tests pass. Never update screenshot baselines without inspecting the differences.

## 14b. Background processes and environment lifecycle

Applies to every implementation milestone and session (owner direction 2026-12-22, PROMPT-014B.1). The machine has 16 GB of memory and runs the owner's own services; leave it as you found it, minus everything you started and no longer need.

**Before starting work**

1. Inventory TeleCart background shells, development servers, Docker containers, isolated test environments and tunnels (`docker ps`, `docker stats --no-stream`, listening ports, your own task list).
2. Classify each one as **owner-managed** (started by the owner, or by an agent in an earlier session for the owner's use) or **agent-managed** (started by you in this session). When in doubt, treat it as owner-managed.
3. Reuse a healthy service instead of starting a second copy. Never start a server on a port that is already in use.

**While working**

4. Track every long-running process you start: purpose, command, PID or task id, and environment (development, `telecart-qa`, cross-browser, seller test).
5. Start background processes only when needed. Use the isolated QA environments for automated tests; run only one intensive suite (backend suite, browser suite, Docker QA stack) at a time and check memory and CPU with `docker stats` during long runs.
6. Stop processes by their own PID or task id. Never stop by name or pattern (`pkill`, `killall`), which can hit owner processes.

**Before the completion report**

7. Confirm that every required test and build has finished.
8. Stop the agent-managed shells, test servers and log watchers that are no longer needed.
9. Remove isolated QA containers and their temporary networks (the QA scripts do this; verify with `docker ps -a`).
10. Close temporary tunnels and turn off isolated test-bot messaging that you opened (`scripts/seller-test.sh messaging-off`, `tunnel-stop`).
11. Keep every development and seller-test database volume, uploaded file, credential and persistent test data set. No `docker volume rm`, `docker system prune`, `down -v` or other destructive clean-up on them. The only exception is the throwaway, synthetic `telecart-qa` stack, whose volumes the QA scripts remove by design.
12. Leave owner-managed services, unrelated projects and their containers untouched unless the owner explicitly authorizes otherwise; if one looks risky (for example a public tunnel left open), report it and ask.
13. If an agent-managed process must keep running (for example a CI watcher), say why.

**Every milestone completion report** contains a *Background process and environment status* section listing: processes running before the work; processes started during it; processes stopped; processes still running and why; Docker container status; tunnel status; test-bot messaging status; resource concerns; clean-up failures. Report it from an actual check of processes and containers, never from memory. The expected end state is zero unnecessary agent-managed background processes. Commands: [Environment Configuration §11](docs/05-implementation-planning/ENVIRONMENT_CONFIGURATION.md#11-background-process-and-environment-lifecycle).

## 14c. Execution modes and agent coordination

Applies to every implementation milestone (owner direction 2026-12-24, PROMPT-016A.1). The aim is to build efficiently without weakening security or transactional correctness. A task prompt may name a mode; otherwise use the default below.

| Mode | Use for | Verification |
|---|---|---|
| **FAST_DEVELOPMENT** (default) | Ordinary features | Implementation plus targeted verification: compilation, type checking, lint, the unit and integration tests of the changed areas, and the browser journeys of the changed screens |
| **INTEGRATION_VERIFICATION** | Ordering, inventory, payments, authentication, authorization and other security-sensitive functionality | Everything in FAST_DEVELOPMENT plus the full backend suite, architectural (module) verification, and the critical integration, transaction, concurrency, idempotency, isolation and authorization tests on real PostgreSQL |
| **FULL_VERIFICATION** | Explicitly authorized checkpoints only | Release-level testing: all suites, Firefox and WebKit, accessibility, the nine-viewport and Linux screenshot suites, security scans, real-device checklists |

Rules for every mode:

- Reuse valid results already obtained; rerun a suite only when later changes can invalidate it.
- Record deferred verification honestly in the implementation record. A deferred check is never reported as passed.
- Mandatory CI workflows and existing tests stay in place. Never weaken an assertion or a security control to save time.
- Check CI once after pushing. If it is still pending, report it as pending; do not start a background CI watcher unless the task asks for one.
- Changed screenshots are inspected before any baseline is updated (§14a), whatever the mode.

**Multi-agent milestones**

- One Lead Agent coordinates the work, owns integration, commits and the completion report.
- At most two concurrent implementation agents by default; temporary independent review agents when needed.
- Exclusive file ownership per agent; contracts (API, types, database) are agreed first, then implemented.
- One resource-intensive test suite at a time across all agents (§14b).
- Each agent cleans up its processes as soon as its assigned task finishes.
- Do not spawn agents a milestone does not need.

## 15. Definition of done for any task

1. Relevant documentation read before changes.
2. Changes stay within the task scope and release boundaries.
3. Acceptance criteria verified with evidence.
4. Tests run and reported truthfully (implementation phases).
5. Documentation synchronized.
6. No secrets or real personal data in the diff.
7. Local commit created, or the blocker reported.
8. Agent-managed background processes, QA containers, tunnels and test-bot messaging cleaned up and verified (§14b).
9. Execution report delivered, including the background process and environment status. Then stop and wait for review.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-16 | TASK-001 | Initial agent instructions. |
| 1.0.1 | 2026-12-17 | TASK-002 | Public repository rules added (§8.1) under amendment E5.2-A1; repository visibility statement corrected. |
| 1.0.2 | 2026-12-18 | TASK-008.1 | §14a user interface quality (owner direction PROMPT-008.1 §17). |
| 1.0.3 | 2026-12-22 | PROMPT-014B.1 | §14b background process and environment lifecycle (owner direction); definition of done items 8 and 9. |
| 1.0.4 | 2026-12-24 | PROMPT-016A.1 | §14c execution modes (FAST_DEVELOPMENT default, INTEGRATION_VERIFICATION, FULL_VERIFICATION) and multi-agent coordination (owner direction). |
