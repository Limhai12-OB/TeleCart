# TeleCart — Documentation Index

| Attribute | Value |
|---|---|
| Document ID | TC-GOV-002 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-16 |
| Related documents | [Project Status](PROJECT_STATUS.md), [Changelog](CHANGELOG.md), [README](../README.md) |

---

## 1. Documentation inventory

| Doc ID | Document | Path | Version | Approval status | Purpose |
|---|---|---|---|---|---|
| TC-ROOT-001 | README | [README.md](../README.md) | 1.0.0 | Draft — Pending Product Owner Review | Project entry point and overview |
| TC-ROOT-002 | Agent instructions | [AGENTS.md](../AGENTS.md) | 1.0.0 | Draft — Pending Product Owner Review | Mandatory rules for AI coding agents |
| TC-DISC-001 | Product Vision | [PRODUCT_VISION.md](00-discovery/PRODUCT_VISION.md) | 1.0.0 | Draft — Pending Product Owner Review | Vision, mission, principles, objectives, security principles, non-goals |
| TC-DISC-002 | Business Overview | [BUSINESS_OVERVIEW.md](00-discovery/BUSINESS_OVERVIEW.md) | 1.0.0 | Draft — Pending Product Owner Review | Actors, journeys, lifecycles, settlement, reconciliation, inventory model, responsibilities |
| TC-DISC-003 | Business Model | [BUSINESS_MODEL.md](00-discovery/BUSINESS_MODEL.md) | 1.0.0 | Draft — Pending Product Owner Review | B2B2C SaaS model, free launch, future subscriptions, costs |
| TC-DISC-004 | Target Market | [TARGET_MARKET.md](00-discovery/TARGET_MARKET.md) | 1.0.0 | Draft — Pending Product Owner Review | Market, segments, ideal customer profile, pain points |
| TC-DISC-005 | Market Validation Plan | [MARKET_VALIDATION_PLAN.md](00-discovery/MARKET_VALIDATION_PLAN.md) | 1.0.0 | Draft — Pending Product Owner Review | Research, interviews, pilot, beta criteria |
| TC-DISC-006 | Product Scope | [PRODUCT_SCOPE.md](00-discovery/PRODUCT_SCOPE.md) | 1.0.0 | Draft — Pending Product Owner Review | P0/P1/P2 scope, safety gate, scope control |
| TC-DISC-007 | Business Policies | [BUSINESS_POLICIES.md](00-discovery/BUSINESS_POLICIES.md) | 1.0.0 | Draft — Pending Product Owner Review | Policies and business rule catalog |
| TC-DISC-008 | Business Decisions | [BUSINESS_DECISIONS.md](00-discovery/BUSINESS_DECISIONS.md) | 1.0.0 | Draft — Pending Product Owner Review (decisions approved) | Register of confirmed decisions A–E |
| TC-DISC-009 | MVP Roadmap | [MVP_ROADMAP.md](00-discovery/MVP_ROADMAP.md) | 1.0.0 | Draft — Pending Product Owner Review | Phases, milestones, readiness gates |
| TC-DISC-010 | Success Metrics | [SUCCESS_METRICS.md](00-discovery/SUCCESS_METRICS.md) | 1.0.0 | Draft — Pending Product Owner Review | KPI definitions, targets, methodology |
| TC-DISC-011 | Risks and Assumptions | [RISKS_AND_ASSUMPTIONS.md](00-discovery/RISKS_AND_ASSUMPTIONS.md) | 1.0.0 | Draft — Pending Product Owner Review | Risks, assumptions, open issues, dependencies |
| TC-GOV-001 | Project Status | [PROJECT_STATUS.md](PROJECT_STATUS.md) | 1.0.0 | Draft — Pending Product Owner Review | Current phase and progress |
| TC-GOV-002 | Documentation Index | [DOCUMENTATION_INDEX.md](DOCUMENTATION_INDEX.md) | 1.0.0 | Draft — Pending Product Owner Review | This inventory |
| TC-GOV-003 | Changelog | [CHANGELOG.md](CHANGELOG.md) | 1.0.0 | Draft — Pending Product Owner Review | Documentation change history |

The repository also contains `.gitignore` (repository configuration, not a document).

## 2. Recommended reading order

1. [README](../README.md)
2. [Product Vision](00-discovery/PRODUCT_VISION.md)
3. [Business Decisions](00-discovery/BUSINESS_DECISIONS.md)
4. [Product Scope](00-discovery/PRODUCT_SCOPE.md)
5. [Business Overview](00-discovery/BUSINESS_OVERVIEW.md)
6. [Business Policies](00-discovery/BUSINESS_POLICIES.md)
7. [Success Metrics](00-discovery/SUCCESS_METRICS.md) and [MVP Roadmap](00-discovery/MVP_ROADMAP.md)
8. [Risks and Assumptions](00-discovery/RISKS_AND_ASSUMPTIONS.md)
9. [Business Model](00-discovery/BUSINESS_MODEL.md), [Target Market](00-discovery/TARGET_MARKET.md), [Market Validation Plan](00-discovery/MARKET_VALIDATION_PLAN.md)

## 3. Authoritative source relationships

```mermaid
flowchart TD
    BD[TC-DISC-008<br/>Business Decisions<br/>authoritative inputs] --> SC[TC-DISC-006<br/>Product Scope]
    BD --> POL[TC-DISC-007<br/>Business Policies and rules]
    BD --> OV[TC-DISC-002<br/>Business Overview]
    BD --> BM[TC-DISC-003<br/>Business Model]
    BD --> SM[TC-DISC-010<br/>Success Metrics]
    PV[TC-DISC-001<br/>Product Vision] --> SC
    PV --> SM
    TM[TC-DISC-004<br/>Target Market] --> MV[TC-DISC-005<br/>Market Validation Plan]
    SC --> RM[TC-DISC-009<br/>MVP Roadmap]
    SM --> MV
    POL --> OV
    RA[TC-DISC-011<br/>Risks and Assumptions] -.-> SC
    RA -.-> POL
    RA -.-> RM
    AG[TC-ROOT-002<br/>AGENTS.md] -.governs.-> ALL[All future work]
```

| Topic | Authoritative document | Notes |
|---|---|---|
| Confirmed business decisions | Business Decisions | Overrides all other documents on decision content |
| Release boundaries (P0/P1/P2) | Product Scope | Must match Business Decisions |
| Business rules | Business Policies Part B | Approved vs proposed status per rule |
| Lifecycles and reconciliation | Business Overview | Conceptual; finalized in Phase 1 |
| KPI targets | Success Metrics | Targets from E4.7 |
| Open issues, risks, assumptions | Risks and Assumptions | Single register for OI, RISK, ASM |
| Current status | Project Status | Updated at every task |
| AI agent behavior | AGENTS.md | Mandatory |

## 4. Document dependencies

| Document | Depends on |
|---|---|
| Product Vision | Business Decisions |
| Business Overview | Business Decisions, Business Policies |
| Business Model | Business Decisions, Target Market |
| Target Market | Business Decisions |
| Market Validation Plan | Target Market, Success Metrics |
| Product Scope | Business Decisions |
| Business Policies | Business Decisions, Risks and Assumptions |
| MVP Roadmap | Product Scope, Success Metrics, Market Validation Plan |
| Success Metrics | Business Decisions (E4.7), Product Vision |
| Risks and Assumptions | All discovery documents |
| Project Status, Changelog, Index | All documents |

## 5. Traceability convention

| Prefix | Meaning | Format | Defined in | Status |
|---|---|---|---|---|
| BD | Business decision | `BD-` + original checkpoint ID, e.g. `BD-C2.3`; the bare ID (`C2.3`) is also accepted | Business Decisions | In use |
| BR | Business rule | `BR-B001`, `BR-C001`, `BR-D001`, `BR-E001` | Business Policies | In use |
| BO | Business objective | `BO-001` | Product Vision | In use |
| KPI | Success metric | `KPI-P01` (primary), `KPI-001` | Success Metrics | In use |
| RISK | Risk | `RISK-001` | Risks and Assumptions | In use |
| ASM | Assumption | `ASM-001` | Risks and Assumptions | In use |
| OI | Open issue | `OI-001` | Risks and Assumptions | In use |
| SP | Security, privacy and trust principle | `SP-01` | Product Vision | In use |
| G | Commercial safety gate item | `G-01` | Product Scope | In use |
| FR | Functional requirement | `FR-001` | Phase 1 | Reserved |
| NFR | Non-functional requirement | `NFR-001` | Phase 1 | Reserved |
| UC | Use case | `UC-001` | Phase 1 | Reserved |
| AC | Acceptance criterion | `AC-001` (task-level ACs are scoped by task ID) | Later phases | Reserved |

Rules:

1. Original checkpoint decision IDs are never replaced or renumbered.
2. Every derived rule and future requirement references its source decision or rule.
3. Identifiers are never reused after removal; removed items are marked as withdrawn.

## 6. Document metadata standard

Every document starts with a metadata table containing Document ID, title (the heading), Version, Status, Last updated date and Related documents. Allowed status values: *Draft — Pending Product Owner Review*, *Approved*, *Superseded*.
