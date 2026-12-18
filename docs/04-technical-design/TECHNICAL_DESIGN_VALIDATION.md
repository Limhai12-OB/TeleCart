# TeleCart — Technical Design Validation

| Attribute | Value |
|---|---|
| Document ID | TD-030 |
| Version | 1.2.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-18 |
| Purpose | Record the validation of the technical design package: checks executed, results, findings, limitations and readiness. |
| Related documents | [Technical Design Index](TECHNICAL_DESIGN_INDEX.md), [Technical Traceability Matrix](TECHNICAL_TRACEABILITY_MATRIX.md), [Architecture Decision Records §2](ARCHITECTURE_DECISION_RECORDS.md#2-consolidated-register-of-unresolved-technical-and-owner-decisions), [Requirements Validation §10](../01-requirements/REQUIREMENTS_VALIDATION.md#10-task-005-validation-phase-a--checkpoint-g) |
| Source references | PROMPT-005 §47, §48 |

---

> **Self-validation by the design author, not an independent audit.** This is **design validation**: it checks documents and machine-readable artifacts for consistency. **No implementation validation exists** — no code, migration, test, load test, restore, penetration test or accessibility audit has been executed.

## 1. Deterministic checks executed (2026-12-17)

| # | Check | Method | Result |
|---|---|---|---|
| C-01 | Repository baseline | `git status`, `git rev-parse HEAD`, remote | `main` at `7a1557316ca456f7ef266d0456ac04303877f50b`, clean, in sync with `origin/main`; 71 tracked files (PROMPT-004 reported 70; the difference is `.gitignore`, which the earlier count excluded) |
| C-02 | Baseline link integrity (independent re-check of PROMPT-004 claim) | Script over the baseline tree: relative links and heading anchors | 804 links, 0 broken — claim confirmed |
| C-03 | Link and anchor integrity after this task | Same script over the working tree (code blocks and inline code excluded) | See §1.1 (final run) |
| C-04 | Document metadata | Script: every document has Document ID, Version, Status, Last updated; new documents carry the exact required status | 0 issues; 0 duplicate document IDs |
| C-05 | Document count | Directory listing | 30 documents in `docs/04-technical-design/` (TD-001 to TD-030) + 6 in `docs/05-implementation-planning/` (IMP-001 to IMP-006) = 36; plus 1 OpenAPI file |
| C-06 | Identifier uniqueness | Script over defining tables/headings | RD 78, FR 336, NFR 80, PAC 162, E2E 92, INV 48, BR 79, OI 51, SCR 95, ADR 30, TOD 20 — no duplicates. (OD-025 and six VF identifiers appear twice in Requirements Validation because §10.1 references them in its resolution table; they are defined once.) |
| C-07 | Cross-references from new documents | Script: every FR, PAC, E2E, INV, OI, RD, BR, ADR, SCR identifier cited in TD/IMP documents exists | 0 undefined references |
| C-08 | Historical decisions preserved | Count in Business Decisions; diff review | 111 decision rows; no original decision text changed (only §12 row added) |
| C-09 | Earlier review decisions preserved | Heading count RD-A01…RD-F08 | 68 (unchanged); 10 RD-G added |
| C-10 | KPI definitions | `git diff` of Success Metrics | Not modified (12 targets + KPI-P01) |
| C-11 | Product design statistics (independent recount) | Pattern counts | 95 screens (88 P0, 7 P1), 53 journeys, 60 components, 28 patterns, 16 bot templates, 19 wireframes — match PROMPT-004 |
| C-12 | OpenAPI syntax | Generated YAML parsed by Prettier 3 (YAML parser) with `--check` | Parsed successfully |
| C-13 | OpenAPI structure and references | Script: unique `operationId`s, every `$ref` resolves (schemas, parameters, responses), path parameters declared, no request bodies on GET/DELETE, status codes valid, security schemes defined, no unused schemas | 195 operations, 178 paths, 213 schemas, 0 issues. **No official OpenAPI 3.1 validator (Redocly, Spectral, swagger-cli) was available**; full specification-conformance validation is therefore *not claimed* |
| C-14 | Schema model consistency | Script over the table model: FK targets exist and reference a PK/unique key; tenant tables have `store_id`; tenant-to-tenant FKs include `store_id`; every table in a domain ERD | 72 tables, 96 FKs, 0 issues |
| C-15 | Traceability coverage | Script (TD-029 §1) | 508 of 508 requirements classified; 352 directly covered; 0 orphan references |
| C-16 | Mermaid diagrams | Script: balanced fences; first line is a known diagram type | 77 Mermaid blocks in the repository pass the structural check. **Rendering/syntax not machine-validated** (no Mermaid CLI available) |
| C-17 | Secrets and personal data in the diff | Pattern scan of added lines (cloud keys, private keys, Telegram token format, GitHub/Slack/Google tokens, JWTs, emails, Cambodian phone numbers) | 0 secrets; only synthetic `no-reply@example.test` and `+85512000000` examples. Gitleaks/TruffleHog not installed — pattern scan only |
| C-18 | Scope | `git status` file types | Only Markdown documents and one YAML contract changed or added; no source code, executable migration, workflow, Dockerfile or infrastructure file |

### 1.1 Final link check

Final run after all edits: 106 Markdown files, 1,119 relative links checked, **0 broken links or anchors**.

## 2. Design validation results (PROMPT-005 §47)

| Area | Result | Evidence |
|---|---|---|
| Requirements coverage | Pass (design-level) | TD-029: 508 classified; 10 deferred and 3 superseded excluded by design |
| Business invariant preservation | Pass | TD-029 §4 maps INV-001 to INV-048 to enforcement |
| State-machine consistency | Pass with findings F-04, F-06 | DB CHECKs and `OrderStateMachine` follow SM-04 to SM-08 incl. Checkpoint G rows |
| Database integrity | Pass | C-14; CHECK/unique/composite FK design (TD-009, TD-011) |
| Tenant isolation | Pass (design) | Composite FKs, RLS (ADR-007), ownership checks, identical 404 (TD-017) |
| Authorization completeness | Pass with finding F-05 | Matrix covers all capabilities in the catalog (TD-017 §4) |
| Authentication security | Pass with finding F-02 | TD-016 |
| Idle-lock correctness | Pass | Remembered-device cookie cannot authorize (TD-016 §2.2) |
| Inventory concurrency | Pass | Conditional updates, lock order, worked scenarios (TD-013 §4) |
| Payment reconciliation | Pass with finding F-06 | TD-013 §8, TD-021 §5 |
| Refund correctness | Pass | CHECK `refunded_total ≤ received_total`, allocations (TD-021 §7) |
| Cancellation/dispatch conflicts | Pass | Same order lock; sequence diagram (TD-013 §7) |
| Pickup deadline handling | Pass | Written once; seller-only cancellation (RD-G01) |
| Store quotas | Pass | Locks and generated columns (TD-013 §11) |
| Store closure security | Pass | CHECK on lifecycle events; re-authentication and confirmation (TD-013 §10) |
| Test-order isolation | Pass (design) | TD-024; DB-enforced constraints |
| Telegram integration feasibility | Partially verified | TD-020 §2: 24 items — 16 verified, 5 partially verified, 3 unverified |
| API consistency | Pass | Single generated source (C-13) |
| Module dependency direction | Pass with documented exceptions | TD-006; FK exceptions TD-010 §4 |
| Infrastructure affordability | Not verifiable | No quotes obtained; placeholders only (TD-025 §7) |
| Capacity planning | Planned, not demonstrated | TD-002 §8, TD-028 §6 |
| Backup and recovery feasibility | Plausible, not demonstrated | TD-027 |
| Testing completeness | Pass (plan) | 162 PACs mapped (TD-028 §7); all Not Executed |
| Implementation dependencies | Pass | IMP-001 with dependency graph |

## 3. Findings

| ID | Severity | Finding | Handling |
|---|---|---|---|
| F-01 | Medium | OD-025 candidate conditions differ between sources (2 vs 3 candidates) | OI-049; TOD-01; mechanism disabled |
| F-02 | Medium | Seller accounts have no second factor (RD-B01); account takeover remains the highest residual risk (T-02) | Throttling, notifications, session control; seller MFA would need owner approval |
| F-03 | Medium | A single application host cannot assure the 99.5% availability target | Documented SPOFs (TD-025 §5); owner decision TOD-20 |
| F-04 | Low | New SM-05 transitions *Reconciliation required/escalated → Mismatch reconciliation* and the MISMATCH escalation flag are derived from RD-F01 and RD-G09, not stated verbatim | Recorded in SM-05; owner confirmation requested |
| F-05 | Low | Two conservative proposals for restricted sellers (no activation of new products, no test orders) interpret "no new obligations" | TD-017 §4; technical owner confirmation |
| F-06 | Medium | Resolution authority for neglected escalated mismatch cases is undefined; reservations could stay held | OI-051, TOD-05 |
| F-07 | Low | Rounding rule HALF_UP per line is proposed; FR-PRICE-007 requires one documented rule | ADR-009; owner/technical approval |
| F-08 | Low | Applying the 5-minute handshake freshness of RD-B11 to Mini App session creation is an interpretation | TD-016 §6; OI-036 |
| F-09 | Low | Pre-gate behavior of the proposed `live_payments_enabled` switch needs an owner decision | IMP-006 §4 |
| F-10 | Low | Mermaid and OpenAPI validated structurally only | C-13, C-16; run official tools at IM0 |
| F-11 | Low | Java support dates, some Telegram behaviors (V-05, V-15, V-24) and all provider prices are unverified | TD-003 §2, TD-020 §2, TD-003 §7 |
| F-12 | Info | Implementation milestones renamed `IM0`–`IM10` because `M0`–`M10` already denote MVP Roadmap milestones | Documentation Index §5 |
| F-14 | Low | RD-G02 covers dispatch; the design also refuses pickup collection while a cancellation request is pending (handover equivalent) | Proposed extension; owner confirmation (TD-013 §7) |
| F-13 | Info | Inventory tables reference `customer_order` (lower→higher module FK) to enforce test isolation | TD-010 §4 |

No Critical or High finding is open.

## 4. Unresolved decisions and dependencies

The consolidated register is [ADR document §2](ARCHITECTURE_DECISION_RECORDS.md#2-consolidated-register-of-unresolved-technical-and-owner-decisions) (TOD-01 to TOD-20): OD-025 conditions, dispute window, closure-cancellation eligibility, pickup period bounds, escalated mismatch authority, legal and regulatory review, payment account ownership verification, provider selection, phone verification method, security configuration values, Telegram validation tests, data retention, customer directory export privacy, test-order architecture approval, visual design approval, Khmer review, client matrix, beta workload, exchange rate, hosting topology and budget.

## 5. Readiness

| Question | Assessment |
|---|---|
| Ready for technical owner review | **Yes** |
| Ready for product owner review | **Yes**, focusing on TOD items and findings F-01 to F-09 |
| Ready to start PROMPT-006 (IM0 project foundation) | **Conditionally**: after approval of ADR-001 to ADR-010, TD-003 baseline versions and IMP-001 to IMP-005; IM0 does not depend on open business decisions |
| Production readiness | **No.** No release gate has passed |

## 6. TASK-006 update — OpenAPI validation completed

| Check | Method | Result |
|---|---|---|
| OpenAPI 3.1 specification validation | Redocly CLI 2.94.1, `recommended` ruleset plus stricter rules (`frontend/redocly.yaml`) | **Valid; 0 errors, 0 warnings** after adding descriptions to the 8 tags (the only warnings; no semantic change) |
| Reference resolution, duplicate operation IDs, path parameters, security schemes | Redocly rules + `frontend/scripts/check-contract.mjs` | Pass |
| Catalog consistency | `check-contract.mjs`: every operation in API_ENDPOINT_CATALOG.md with identical method and path, and vice versa | 195 = 195 |
| Generated client types | `openapi-typescript` 7.13.0; CI fails if `schema.d.ts` is stale | Up to date |
| Repeatable command | `cd frontend && pnpm contract:validate && pnpm contract:check-types` (also `scripts/dev.sh contract`, CI job `contract`) | Available |

Finding F-10 is resolved for OpenAPI (Mermaid remains structurally checked only). Planned versus implemented operations: 195 planned; **1 implemented** (`getPlatformStatus`).

## 7. TASK-007 update — IM1 contract changes

| Check | Result |
|---|---|
| Redocly CLI 2.94.1 (same rules) | **Valid; 0 errors, 0 warnings** |
| Catalog consistency | 198 = 198 (3 operations added: `getAdministratorSession`, `regenerateRecoveryCodes`, `resendRecoveryEmailVerification`) |
| Generated client types | Up to date |
| Implemented operations | **28** (`getPlatformStatus` and 27 identity operations), listed in `check-contract.mjs`; request/response behaviour covered by backend integration tests and browser tests |

The contract was edited as a YAML document (formatting and tag descriptions preserved); the catalog rows were added by hand, so the earlier "generated from one operation list" note in TD-015 §1 no longer holds for these three rows — parity is enforced by the consistency check instead.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial validation record. |
| 1.1.0 | 2026-12-18 | TASK-006 | §6 full OpenAPI validation (Redocly) and repeatable command; contract tag descriptions added. |
| 1.2.0 | 2026-12-18 | TASK-007 | §7 IM1 contract changes validated. |
