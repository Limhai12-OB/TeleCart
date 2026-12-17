# TeleCart — MVP Roadmap

| Attribute | Value |
|---|---|
| Document ID | TC-DISC-009 |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-16 |
| Related documents | [Product Scope](PRODUCT_SCOPE.md), [Success Metrics](SUCCESS_METRICS.md), [Market Validation Plan](MARKET_VALIDATION_PLAN.md), [Project Status](../PROJECT_STATUS.md) |

---

> **No dates are committed.** This roadmap defines sequence, dependencies and gates. No delivery dates or completion schedules are guaranteed. Each phase starts only after the previous gate is approved by the product owner.

## 1. Development phases

```mermaid
flowchart LR
    P0D[Phase 0<br/>Discovery and business planning] --> P1R[Phase 1<br/>Business requirements]
    P1R --> P2D[Phase 2<br/>Product and UX design]
    P2D --> P3A[Phase 3<br/>Architecture and technical design]
    P3A --> P4F[Phase 4<br/>Foundation setup]
    P4F --> P5C[Phase 5<br/>P0 core implementation]
    P5C --> PG[P0 commercial safety gate]
    PG --> PIL[Private pilot]
    PIL --> P6[Phase 6<br/>P1 completion]
    P6 --> BETA[Controlled public beta]
    BETA --> COM[Commercial launch]
    COM --> FUT[P2 future releases]
```

Phase names after Phase 1 are proposed and may be refined at each gate.

| Phase | Objective | Key outputs | Gate to exit |
|---|---|---|---|
| Phase 0 — Discovery | Establish the business foundation | This documentation set | Product owner review (pending) |
| Phase 1 — Business requirements | Turn decisions and rules into FR, NFR, UC and AC; resolve Phase 1 open issues | Requirements documents | Requirements approved |
| Phase 2 — Product and UX design | Design Mini App, dashboard, bot and admin flows in Khmer and English | Flows, wireframes, copy | Design approved |
| Phase 3 — Architecture | Confirm technology choices (candidate: modular monolith, Java 21, Spring Boot, PostgreSQL, React, TypeScript, S3-compatible storage, Docker, GitHub Actions); data model; security design | Architecture decision records | Architecture approved |
| Phase 4 — Foundation | Repository structure, environments (local, staging, production), CI, authentication base, tenant isolation framework | Working skeleton with tests | Foundation acceptance criteria pass |
| Phase 5 — P0 implementation | Build P0 capabilities | P0 features with tests | P0 acceptance and safety gate |
| Pilot | Run 10-seller private pilot | Pilot results | Beta readiness approved |
| Phase 6 — P1 completion | Build P1 capabilities | Complete MVP | Commercial readiness approved |

## 2. Milestone objectives

| Milestone | Objective |
|---|---|
| M0 | Phase 0 documentation approved |
| M1 | Business requirements approved |
| M2 | Design and architecture approved |
| M3 | Foundation ready (environments, auth, isolation, audit base) |
| M4 | Seller onboarding and store publishing working end to end |
| M5 | Catalog and inventory working end to end |
| M6 | Order, payment and fulfillment flow working end to end in the Mini App, dashboard and bot |
| M7 | Commercial safety gate passed |
| M8 | Private pilot started |
| M9 | Pilot evaluated; public beta approved |
| M10 | P1 complete; commercial launch approved |

## 3. P0 delivery sequence (proposed)

The order reflects dependencies: identity and isolation first, then supply (stores and catalog), then demand (ordering), then operations.

| Step | Scope | Depends on |
|---|---|---|
| 1 | Platform foundation: environments, tenant isolation, audit logging, configurable limits, localization framework, backups | Architecture |
| 2 | Seller registration and authentication (Telegram, email); bot account linking | 1 |
| 3 | Seller verification and admin review | 2 |
| 4 | Store creation, ownership, customization, storefront links | 2 |
| 5 | Categories, products, variants, attributes, images | 4 |
| 6 | SKU inventory, stock movements, restocking | 5 |
| 7 | Payment method and delivery/pickup configuration | 4 |
| 8 | Store publishing rules | 3, 4, 7 |
| 9 | Customer Mini App: browse, search, product details, carts | 5, 6, 8 |
| 10 | Checkout with atomic reservation and idempotency | 6, 9 |
| 11 | Seller acceptance/rejection (dashboard and bot) | 10 |
| 12 | Payment instructions, evidence upload, manual verification | 11 |
| 13 | Fulfillment status and stock deduction | 12 |
| 14 | Notifications with retry, logs and fallback | 11–13 |
| 15 | Cancellation, reservation release, reconciliation, refund and return handling (safety gate) | 10–13 |
| 16 | Basic administration: suspension, complaints, product policy enforcement | 4, 5 |

## 4. P1 delivery sequence (proposed)

| Step | Scope |
|---|---|
| 1 | Dedicated cancellation, return, refund tracking and complaint interfaces |
| 2 | Digital payment receipts |
| 3 | External sales recording, low-stock alerts |
| 4 | CSV/Excel import, export, bulk product and stock updates |
| 5 | Discounts and sale prices; optional cost prices |
| 6 | Analytics: sales, orders, products, inventory, estimated gross profit |
| 7 | Customer directory and purchase history; reordering |
| 8 | Authorized business data exports |
| 9 | Controlled store ownership transfer |
| 10 | Plan and feature entitlement readiness (no billing) |

## 5. P2 future roadmap

P2 items are listed in [Product Scope §7](PRODUCT_SCOPE.md#7-p2--future-releases-out-of-mvp-scope). They are unscheduled and each requires product owner approval before planning. Likely early candidates, subject to pilot evidence: subscription billing, employee management, automatic order acceptance, automated KHQR verification (only if provider access and authority are confirmed).

## 6. Pilot readiness criteria

> **TASK-003:** gate criteria are now defined in [Release Readiness Criteria](../01-requirements/RELEASE_READINESS_CRITERIA.md) (Gates 1 to 4, RD-E14), which governs where it differs from this section. The private pilot is planned for four weeks with ten sellers (RD-E12); restore testing is required before the pilot and monthly thereafter (RD-D06).

The private pilot with real paid orders may start only when all of the following are verified:

1. All P0 capabilities pass their acceptance criteria.
2. Commercial safety gate items G-01 to G-10 are operationally effective ([Product Scope §5](PRODUCT_SCOPE.md#5-p0-commercial-safety-gate)).
3. Tenant isolation, overselling, duplicate checkout and authorization tests pass.
4. Telegram identity validation is server-side and tested.
5. Backups are configured and a restore has been tested.
6. Incident response procedure documented.
7. Legal review of required disclosures, terms, privacy notice and seller pilot terms completed.
8. Seller verification procedure (OI-004) and support targets (OI-013) approved.
9. Pilot measurement plan and period approved (OI-012).
10. No secrets in the repository; production secrets managed securely.
11. Product owner approves pilot start.

## 7. Public beta readiness criteria

1. Pilot evaluated against [Success Metrics](SUCCESS_METRICS.md) and the criteria in [Market Validation Plan §12](MARKET_VALIDATION_PLAN.md#12-criteria-for-proceeding-to-public-beta-proposed).
2. Zero unresolved critical security, data or payment incidents.
3. Critical pilot feedback addressed or consciously deferred by the product owner.
4. Verification and support capacity sized for the beta.
5. Abuse protection and rate limits tuned (OI-015).
6. Trademark, domain and bot username checks complete (RISK-041 to RISK-043).
7. Free-tier operating cost monitored and acceptable (RISK-007).
8. Product owner approves.

## 8. Commercial release readiness criteria

1. All P1 capabilities pass acceptance criteria.
2. All legal and compliance items required for commercial operation reviewed (RISK-031 to RISK-040).
3. Retention and deletion policies approved and implemented (OI-008).
4. Reliability targets met during beta (KPI-007, KPI-011).
5. Support model and help documentation in Khmer and English complete.
6. Entitlement readiness in place for future plans (E1.4).
7. Product owner approves.

## 9. Dependencies

| Dependency | Needed for |
|---|---|
| Product owner approvals at each gate | Every phase |
| Resolution of Phase 1 open issues | Requirements |
| Telegram Mini App and Bot platform terms | Implementation and pilot |
| Phone verification and email providers | P0 seller onboarding |
| Hosting and storage providers | Foundation |
| Qualified legal review | Safety gate, beta, commercial launch |
| Pilot sellers recruited | Pilot |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-16 | TASK-001 | Initial document. |
| 1.1.0 | 2026-12-17 | TASK-003 | Gates referenced to Release Readiness Criteria (RD-E14); pilot length and restore cadence (RD-E12, RD-D06). |
