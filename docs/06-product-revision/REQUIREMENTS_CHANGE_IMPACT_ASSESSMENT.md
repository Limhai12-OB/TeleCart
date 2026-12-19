# TeleCart — Requirements Change Impact Assessment (PROPOSED)

| Attribute | Value |
|---|---|
| Document ID | PRV-008 |
| Version | 1.0.0 |
| Status | **Applied** — approved changes were written to the authoritative documents in TASK-011 ([traceability report](REQUIREMENTS_REVISION_AND_TRACEABILITY_REPORT.md)). |
| Last updated | 2026-12-19 |
| Task | TASK-010 (PROMPT-010) |
| Related documents | [Feature Disposition Matrix](FEATURE_DISPOSITION_MATRIX.md), [Decision Register](PRODUCT_REVISION_DECISION_REGISTER.md), [Business Decisions](../00-discovery/BUSINESS_DECISIONS.md), [Requirements Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) |

## 1. Changes that touch approved decisions

| Proposed change | Approved decision affected | Impact | Approval |
|---|---|---|---|
| Seller sign-in and account creation from validated Telegram identity in a seller Mini App | B1 as amended by B1-A1 / RD-B01 (username and password only); FR-AUTH-004 and FR-AUTH-011 superseded | Reinstates a Telegram seller login path (new amendment B1-A2); username and password remain for the web companion and recovery | PR-01 |
| Seller Mini App as the primary seller interface | Product Scope (seller dashboard as the seller interface) | New application shell and gateway route set | PR-02 |
| Product hide as everyday reversible action; archive permanent (or restorable) | SM-03, FR-CAT-015 | Language and UI only for option C; a new transition for restore options | PR-05 |
| Basic sales summary promoted to Release 1 | FR-ANLY-001 is P1 | Small backend read model; P1 → R1 | PR-04 |
| Deferral of P1 features (imports, exports, analytics, customer directory, reorder, converted prices) | P1 list in Product Scope | Release labels only; requirements preserved | PR-04 |
| Proposed removal of FR-PRICE-005, FR-DATA-002, FR-ANLY-008 | C3.x decisions on converted display; D-series data decisions | Requirements marked "proposed removal" until approved; then superseded with traceability | PR-04 |
| Minimal returns (manual, recorded) in Release 1 | RD-G series return rules | Rules stay; the interface is simplified; legal review OI-021, OI-046 | PR-06 |
| Low-stock alerts in R1.1 | FR-INV-015, FR-NOTIF-009 are P1 | No change to priority class (P1) | PR-04 |

## 2. Unchanged (KEEP) groups

| Group | Status |
|---|---|
| Non-functional requirements: security (NFR-SEC), privacy, integrity, performance, availability, accessibility, localization | KEEP all; accessibility and mobile-first gain weight |
| Business rules and invariants (BUSINESS_INVARIANTS, BR-*) | KEEP all; no rule is relaxed |
| Data requirements (DR-*) and retention (OI-008) | KEEP |
| Integration requirements (IR-TG, IR-PAY, …) | KEEP; IR-TG extended for the seller Mini App (initData seller sessions) |
| State machines SM-01 to SM-12 | KEEP; SM-03 presentation changes only (unless PR-05 B) |
| Release readiness criteria and commercial safety gates | KEEP; OI-019 gate unchanged |

## 3. Impact by artefact (if the recommended options are approved)

| Artefact | Change |
|---|---|
| BUSINESS_DECISIONS | Add amendment B1-A2 (seller Telegram sign-in); no renumbering |
| PRODUCT_SCOPE / MVP_ROADMAP | Release labels R1/R1.1/R2/R3; P0/P1/P2 classes preserved |
| FUNCTIONAL_REQUIREMENTS | New FRs for ADD-01 to ADD-09; reinstate FR-AUTH-004/011 as new FR IDs (old IDs stay superseded); disposition notes |
| Workflows | WF onboarding and catalog rewritten for the simplified journeys; order, payment, fulfillment workflows unchanged in rules |
| Product design (03) | Replaced by the UX audit, information architecture, Design System V2 and Figma outputs |
| Technical design | TD-020 and authentication architecture: seller Mini App sessions and linking; gateway; new ADR for option B |
| API contract | Additive operations (seller Telegram sessions, linking, quick create, batch variants, sales summary); nothing removed |
| Database | Additive only (session type, link metadata, KPI events); no table removed |
| Tests | New suites for seller Mini App identity and gateway; existing suites kept (permanent QA standard) |

## 4. What is preserved

All 336 functional requirements keep their IDs and history; no table, API operation, test or working feature is removed; IM0–IM3 implementations are reused (see the roadmap mapping).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 0.1.0 | 2026-12-18 | TASK-010 | Initial assessment. |
| 1.0.0 | 2026-12-19 | TASK-011 | Changes applied in TASK-011 (see the traceability report). |
