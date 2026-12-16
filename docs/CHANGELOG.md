# TeleCart — Documentation Changelog

| Attribute | Value |
|---|---|
| Document ID | TC-GOV-003 |
| Version | 1.0.1 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Related documents | [Project Status](PROJECT_STATUS.md), [Documentation Index](DOCUMENTATION_INDEX.md) |

---

All notable changes to TeleCart documentation are recorded here. Versions follow semantic versioning for the documentation baseline: MAJOR for approved baseline changes, MINOR for added content, PATCH for corrections.

## [1.0.1] — 2026-12-17 — Discovery audit remediation

**Task:** TASK-002 Part A · **Prompt:** PROMPT-002 · **Audit:** PROMPT-001.1 (findings against commit `9567a3b`)
**Status:** Draft — Pending Product Owner Review

### Product owner amendments recorded

- **D-01:** decision E5.2 "Private repository initially" amended by **E5.2-A1**. The repository may remain temporarily public during development, stays proprietary, receives no open-source license, and must be reassessed before commercial deployment. The original decision text is preserved in the register.
- **D-02:** confirmed decision count is **111** (A 10, B 15, C 23, D 35, E 28). OI-001 is resolved. No identifier was removed, merged or renumbered.
- **D-03:** all **12** KPI targets retained.

### Audit findings resolved

| Finding | Resolution |
|---|---|
| C-1 Repository public | Resolved by amendment E5.2-A1: README notice, AGENTS.md §8.1 public repository rules, RISK-056 (public exposure, third-party copies), Project Status repository section. Visibility itself was not changed. |
| H-1 Decision count | Corrected to 111 everywhere; OI-001 resolved. |
| H-2 KPI count | 12 confirmed; names and targets verified word for word against the TASK-001 brief; confirmed vs proposed elements marked (Success Metrics §2.1). |
| M-1 Repository status | Project Status now records the URL, verified visibility, branch, baseline commit, remote and push state. |
| M-2 Risk likelihood | Ratings set for RISK-021, RISK-022 and RISK-044 to RISK-055: "Unknown" with a reason for RISK-021 and RISK-022, proposed ratings with justification for the others. |
| M-3 Pickup payment gate | Fulfillment diagram now requires verified online payment before both dispatch and pickup collection; cash at handover kept. |
| L-1 Rule classification | Proposed parts of BR-C009 and BR-C013 moved to new rules BR-C018 and BR-C019 (Proposed — derived). |
| L-2 Identifier prefixes | P, RH, RO, M, D, amendment, audit finding, TASK/PROMPT and document ID namespaces added to the Documentation Index. |
| L-3 Release assignments | Proposed releases recorded for B4 automation (P2, OI-026), converted display (P1 conditional, OI-006) and E1.5 free plan (OI-027). Not approved; nothing moved into the MVP. |
| L-4 Mermaid diagrams | All 11 diagrams rendered successfully with @mermaid-js/mermaid-cli 12.2.0 (Mermaid 12.4.1, installed in a scratch directory outside the repository); fulfillment diagram inspected visually. |

### Remaining unresolved

- Open issues OI-002 to OI-027 (except OI-001), including the proposed release assignments, await product owner decisions.
- Legal review (RISK-031 to RISK-040) not engaged.

### Note on history

Version 1.0.0 below is kept unchanged as a historical record. Its statement "private local repository, no remote" was accurate at the time it was written; the repository was later pushed to GitHub, where it is public.

## [1.0.0] — 2026-12-16

**Task:** TASK-001 · **Prompt:** PROMPT-001 · **Phase:** Phase 0 — Product Discovery and Business Planning
**Status:** Draft — Pending Product Owner Review

### Added

- Established the private local TeleCart Git repository (branch `main`, no remote).
- Initial project documentation baseline 1.0.0:
  - `README.md` — project overview, status and proprietary notice.
  - `AGENTS.md` — mandatory rules for AI coding agents.
  - `.gitignore` — rules excluding secrets, real data and local tooling files.
  - `docs/00-discovery/` — Product Vision, Business Overview, Business Model, Target Market, Market Validation Plan, Product Scope, Business Policies, Business Decisions, MVP Roadmap, Success Metrics, Risks and Assumptions.
  - `docs/PROJECT_STATUS.md`, `docs/DOCUMENTATION_INDEX.md`, `docs/CHANGELOG.md`.
- Recorded confirmed business decisions from Checkpoints A, B, C, D and E with their original identifiers (111 identifiers as supplied; see OI-001).
- Recorded the **owner-only MVP** clarification: roles are platform administrator, store owner and customer; employee management is deferred to P2.
- Business rule catalog (BR-B, BR-C, BR-D, BR-E) with source traceability and approval status.
- KPI definitions for the 12 approved targets and the primary success metric.
- Risk register (RISK-001 to RISK-055), assumption register (ASM-001 to ASM-016) and open issues (OI-001 to OI-025).
- Traceability convention (BD, BR, BO, KPI, RISK, ASM, OI; FR, NFR, UC, AC reserved).

### Notes

- Business decision planning: confirmed.
- Phase 0 documentation: pending product owner review.
- Application implementation: not started.
- Next planned task: Phase 1 — Business Requirements (not started; awaiting approval).
