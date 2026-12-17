# TeleCart — Requirements Validation

| Attribute | Value |
|---|---|
| Document ID | RV-001 |
| Version | 1.3.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Record how the requirements baseline was validated, what was found, and which decisions remain open before the requirements can be approved. |
| Scope | BRD-001, STA-001, FRD-001, NFRD-001, DRD-001, IRD-001 and RTM-001, version 1.0.0. |
| Related documents | [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md), [Functional Requirements](FUNCTIONAL_REQUIREMENTS.md), [Non-Functional Requirements](NON_FUNCTIONAL_REQUIREMENTS.md), [Risks and Assumptions](../00-discovery/RISKS_AND_ASSUMPTIONS.md), [Business Decisions](../00-discovery/BUSINESS_DECISIONS.md) |
| Relevant decisions | All 111 (via the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md)) |

---

## 1. Validation status

> Sections 1 to 7 record the TASK-002 validation of requirements baseline 1.0.0 and are kept as history. The validation of baseline 1.1.0 is in [§8](#8-task-003-validation). Open decisions OD-001 to OD-021 are resolved (§5); OD-022 to OD-024 are new and open.

This is an **author's self-validation**. It does not replace product owner review. No requirement is approved by this document. Validation was carried out on 2026-12-17 by automated document checks and by manual review.

| Item | Result |
|---|---|
| Requirements validated | 453 (BREQ 32, FR 293, NFR 74, DR 33, IR 21) |
| Automated checks failed | 0 (see §2) |
| Consistency findings needing a decision | 8 (see §3.2) |
| Open decisions raised by this baseline | 21 (OD-001 to OD-021, see §5) |
| Open issues from discovery affecting requirements | 25 (see §6) |
| Recommendation | Ready for product owner review. **Not** ready for implementation of any requirement classified *Proposed* or *Derived — pending* until its decision is made. |

## 2. Validation dimensions

| Dimension | Question | Method | Result |
|---|---|---|---|
| Completeness | Does every confirmed decision have a documented disposition? | Automated parse of source fields (RTM §1) | 111 of 111 decisions dispositioned: 106 covered by requirements, 2 deferred (C3.5, C3.8), 3 covered by governance (A1, E4.3, E4.6) |
| Completeness | Does every business requirement have functional requirements, and every functional requirement a business requirement? | Automated cross-reference | 0 gaps in either direction |
| Completeness | Are all business rules referenced? | Automated cross-reference (RTM §5) | All 71 business rules referenced by at least one requirement |
| Traceability | Does every requirement name a source? | Automated orphan check | 0 orphans |
| Uniqueness | Are identifiers unique? | Automated duplicate check | 0 duplicate identifiers |
| Referential integrity | Does every referenced FR, NFR, DR, IR, BREQ, OD, OI, RISK, BR and XI identifier exist? | Automated check | 0 undefined references |
| Unambiguity | Are vague terms avoided? | Automated scan for a list of vague terms (for example *quickly*, *user-friendly*, *appropriate*, *several*, *etc.*), followed by manual rewrite | 16 occurrences found in the first draft and rewritten; 0 remain |
| Testability | Does every functional requirement have an acceptance condition? | Automated field check | 293 of 293 |
| Testability | Is every non-functional requirement measurable? | Manual review | Each has a measurable acceptance condition and measurement method; numbers not approved are marked *Proposed* |
| Scope compliance | Are P2 capabilities excluded from the MVP? | Manual review and keyword scan (employee, staff, billing, automated verification, marketplace, courier) | P2 items appear only as *Deferred* requirements (FR-PAY-025, FR-PAY-026, FR-FUL-014, FR-FUL-015, FR-NOTIF-021, FR-NOTIF-022, FR-PLAN-007, FR-PLAN-008, IR-PAY-003, IR-PAY-004) or as excluded actors (STA-001 §2.3) |
| Approval honesty | Are new proposals labeled as proposed? | Manual review | 15 FR, 16 NFR and 1 IR are *Proposed*; individual proposed values inside *Derived* requirements are marked "(proposed, OD-xxx)" |
| Security and privacy | Are tenant isolation, server-side validation, idempotency, audit and evidence handling covered? | Manual review against AGENTS.md §6–§7 and Product Vision §13 | Covered by XI-09 to XI-14, XI-19, XI-20, NFR-SEC-001 to NFR-SEC-015, NFR-PRIV-001 to NFR-PRIV-008 |
| Feasibility | Are external capabilities verified? | Manual review | No provider is selected. Telegram mechanisms must be confirmed in the architecture phase. Bakong/KHQR automation is unconfirmed and deferred (RISK-021). |
| Implementation neutrality | Do the documents avoid prescribing implementation? | Manual review | No SQL, schemas, column types, endpoints or code. Technical recommendations are labeled as such and require architecture approval. |

## 3. Consistency checks

### 3.1 Cross-domain checks

| # | Check | Domains | Result |
|---|---|---|---|
| CC-01 | Cart never reserves; order submission reserves atomically; dispatch or collection deducts | CART, CHK, INV, FUL | Consistent (XI-06, XI-07, XI-08) |
| CC-02 | Every path that ends an order before handover releases its reservation exactly once (reject, customer cancel, approved cancellation, confirmation expiry, payment reconciliation outcome) | ORDER, PAY, RET, INV | Consistent, except two paths that depend on open issues: confirmation expiry (OI-002) and failed delivery (OI-009) |
| CC-03 | Online payment verified before dispatch (delivery) or collection (pickup); cash due at handover | PAY, FUL, NOTIF | Consistent in dashboard (FR-FUL-007, FR-FUL-009) and bot (FR-NOTIF-012), and in the corrected fulfillment diagram (Business Overview §6.3) |
| CC-04 | Payment expiry leads to reconciliation, never to automatic "unpaid" | PAY, INV, NOTIF | Consistent (FR-PAY-015, FR-PAY-016, NFR-REL-005); window length pending OI-003 |
| CC-05 | Refunds never exceed received amounts; returned goods inspected before restock | RET, INV, PAY | Consistent (XI-16, XI-17) |
| CC-06 | Tenant isolation in every data-bearing domain, including exports, analytics, notifications and administrator access | All | Consistent (XI-11, XI-12, NFR-SEC-003, NFR-PRIV-002, DATA_REQUIREMENTS §3) |
| CC-07 | Order snapshots immutable while catalog, prices, zones and store settings change | CAT, PRICE, FUL, ORDER | Consistent (XI-10, DR-032) |
| CC-08 | Suspended, paused and closed stores accept no new orders; open orders continue | STORE, CHK, ADMIN | Consistent for new orders (XI-21); open-order handling on suspension pending OI-016 |
| CC-09 | Notification failure never loses order data; dashboard fallback exists | NOTIF, ORDER | Consistent (XI-18, FR-NOTIF-018, FR-NOTIF-019) |
| CC-10 | Owner-only roles across all domains | All | Consistent: no requirement grants access to a non-owner seller role; employee management only as FR-PLAN-008 (Deferred) |
| CC-11 | Free launch: no billing, no commission; limits configurable | PLAN, ADMIN | Consistent (FR-PLAN, FR-ADMIN-008, NFR-MAINT-005); billing only as FR-PLAN-007 (Deferred) |
| CC-12 | Khmer and English for all interfaces and notifications | LOC, NOTIF, SHOP | Consistent (FR-LOC, NFR-USE-003); default language pending OD-016 |
| CC-13 | Approved KPI targets used unchanged in NFRs and business acceptance conditions | NFR, BRD | Consistent: KPI-007 to KPI-011 targets used verbatim in NFR-PERF-004, NFR-PERF-007, NFR-REL-002, NFR-REL-003, NFR-SEC-003, NFR-AVAIL-001 and BAC-07, BAC-08 |
| CC-14 | Commercial safety gate covers G-01 to G-10 before real paid orders | GOV, RET, PAY | Consistent (XI-23, FR-GOV-007, BREQ-031) |

### 3.2 Findings needing a product owner decision

No direct contradiction between requirements and confirmed decisions was found. The following items are not contradictions, but each needs a decision before the affected requirements can be implemented.

| # | Finding | Affected requirements | Tracked as |
|---|---|---|---|
| VF-01 | What happens when the seller confirmation deadline passes is not decided. Requirements assume automatic expiry with reservation release (proposed). | FR-ORDER-008, FR-INV (release) | OI-002 |
| VF-02 | Missing stock discovered after confirmation: partial fulfillment is out of scope, so the order must be cancelled or rejected. No requirement defines this path yet. | FR-ORDER, FR-RET | OI-025 |
| VF-03 | Failed or refused delivery after dispatch has no confirmed stock movement. | FR-FUL, FR-INV | OI-009 |
| VF-04 | Order summaries are placed in P0 and receipts in P1 by proposal; the confirmed decision (D2.7) does not fix the release. | BREQ-019, FR-PAY | Recorded here; product owner to confirm |
| VF-05 | Several proposed numeric targets (performance, recovery, backup, retention, rate limits) have no approval. | NFRD-001 | OD-017 to OD-020, OI-008, OI-015 |
| VF-06 | Converted price display (C3.2) has no confirmed release; requirements treat it as P1 conditional. | FR-PRICE, IR-OPS-005 | OI-006 |
| VF-07 | Automated seller verification ("automation later", B4) is proposed as P2 but not in the confirmed P2 list. | FR-ONB | OI-026 |
| VF-08 | Storefront browsing without validated identity is undecided. | FR-SHOP, FR-AUTH | OD-002 |

## 4. Quality standard applied

Every requirement was written to these rules:

1. One mandatory behavior per requirement, using SHALL or SHALL NOT.
2. A measurable or observable acceptance condition, in Given/When/Then form for functional requirements.
3. A source: a confirmed decision, an approved business rule, a KPI, a security principle (SP), a safety gate item (G) or a named risk.
4. No unmeasurable adjectives. Numbers that are not approved are marked *proposed* and linked to an open decision.
5. Classification (§1.1 of FRD-001) states whether the requirement is approved in substance, pending, proposed, a technical recommendation or deferred.

## 5. Open decision register

Open decisions (OD) are new questions raised while writing the requirements. Questions raised during discovery remain open issues (OI) in [Risks and Assumptions](../00-discovery/RISKS_AND_ASSUMPTIONS.md#5-open-issues) and are not duplicated here. The recommended options are the author's proposals and are **not decisions**.

| Decision ID | Description | Context | Options | Recommended option | Business impact | Dependencies | Owner | Release impact | Status |
|---|---|---|---|---|---|---|---|---|---|
| OD-001 | Email login method for sellers | B1 allows email login; the method is not decided | (a) Password; (b) one-time email link or code; (c) both | (b) one-time link or code: avoids password storage and recovery effort | Onboarding speed; account security | OI-018, IR-VER-002 | Product Owner, Security Lead | P0 | Resolved — RD-B01 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-002 | Anonymous storefront browsing | Mini App identity data may be missing or invalid | (a) Allow read-only browsing; (b) require validated identity for all access | (a) read-only browsing; cart and checkout always require validated identity | Conversion from shared links | IR-TG-004 | Product Owner, Security Lead | P0 | Resolved — RD-B02 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-003 | Seller session parameters | Session length and idle timeout not decided | Values to be set | Proposed: 30 minutes of inactivity; 30 days maximum lifetime for remembered sessions; re-authentication for payment detail changes | Security vs convenience | NFR-SEC-005, OI-010 | Security Lead | P0 | Resolved — RD-B03, RD-B04 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-004 | Effect on stores when an approved seller's verification is withdrawn | B3 covers initial verification only | (a) Stores stop accepting new orders; (b) stores suspended; (c) no effect until review | (a) stop new orders; open orders continue | Fraud exposure; seller fairness | OI-004, OI-016 | Product Owner | P0 | Resolved — RD-B06 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-005 | Counting toward limits: closed stores and archived products | E2.1 and E2.2 set limits, not counting rules | (a) Count only open stores and active/draft products; (b) count all | (a) | Seller flexibility | E2.1, E2.2 | Product Owner | P0 | Resolved — RD-E02 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-006 | Store link (slug) change | B9 gives each store a unique link | (a) Not changeable after publication; (b) changeable with redirect; (c) changeable, old link stops working | (b) changeable with a redirect from the previous link for a proposed 90 days | Broken shared links | IR-TG-003 | Product Owner | P0 | Resolved — RD-C02 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-007 | Payment details on ownership transfer | B12 transfer; payment details belong to the previous owner | (a) Clear and require re-entry; (b) keep until changed | (a) clear: prevents payments going to the previous owner | Payment misdirection | OI-005 | Product Owner, Legal Advisor | P1 | Resolved — RD-B09 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-008 | Initial attribute template set | C1.3 confirms templates, not their content | List to be defined | Clothing sizes, shoe sizes, colors (to confirm with pilot sellers) | Setup speed | Market Validation Plan | Product Owner | P0 | Resolved — RD-C01 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-009 | Default low-stock threshold | C2.7 confirms configurable alerts | Value to be set | 5 units | Alert usefulness | — | Product Owner | P1 | Resolved — RD-C03 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-010 | Changing a store's primary currency | C3.2 sets one primary currency | (a) Allowed only before first order; (b) allowed with re-confirmation of all prices; (c) not allowed | (b) | Price consistency | OI-006 | Product Owner | P0 | Resolved — RD-C04 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-011 | Additional storefront filters | C1.1, C2.5 confirm categories and stock visibility | Price range, attributes, sort orders | Price range and in-stock filter in P0; attribute filters P1 | Findability | — | Product Owner | P0 / P1 | Resolved — RD-C06 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-012 | Paused store catalog visibility | B13 pause; customer view not decided | (a) Read-only catalog with notice; (b) closed notice only | (a) | Customer retention during pause | OI-016 | Product Owner | P0 | Resolved — RD-B07 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-013 | Sales definition in analytics and treatment of refunds | E3.1 analytics content | (a) Completed orders only, refunds subtracted in period recorded; (b) confirmed orders | (a) | Accuracy of seller reports | — | Product Owner | P1 | Resolved — RD-E04, RD-E13 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-014 | Combined analytics across a seller's stores | E3.1 is per store | (a) Per store only; (b) combined view | (a) for MVP; (b) later | Multi-store seller convenience | B5 | Product Owner | P1 | Resolved — RD-E05 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-015 | Administrator strong authentication method | Administrators have platform-wide access | Second factor type | Mandatory second factor for every administrator account | Platform security | NFR-SEC-015 | Security Lead | P0 | Resolved — RD-B10 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-016 | Default interface language | E4.5 Khmer and English | (a) Telegram client language, else Khmer; (b) always Khmer; (c) always English | (a) | First impression | — | Product Owner | P0 | Resolved — RD-C10 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-017 | Maximum accepted age of Telegram identity data | IR-TG-004 requires an age check | Values to be set | 24 hours for Mini App sessions; 5 minutes for login handshakes | Replay protection vs re-launch frequency | IR-TG-004 | Security Lead | P0 | Resolved — RD-B11 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-018 | Performance and load targets | No targets are confirmed beyond KPI-007 and KPI-011 | Values in NFR-PERF and NFR-SCAL | Approve the proposed values as pilot targets, to be revised after load testing | Customer experience; infrastructure cost | NFR-PERF, NFR-SCAL, NFR-REL-004 | Product Owner, Technical Lead | P0 | Resolved — RD-D01, RD-D02, RD-D07 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-019 | Accessibility target | No accessibility decision exists | WCAG 2.1 AA, partial AA, none | WCAG 2.1 AA for core flows, verified before beta | Inclusiveness; effort | NFR-USE-004 | Product Owner | P0 | Resolved — RD-D09 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-020 | Backup frequency, RPO and RTO | SP-19 requires backup and restore | Values to be set | Daily full plus hourly incremental, 30-day retention; RPO 1 hour, RTO 4 hours | Data loss exposure; cost | NFR-BDR, IR-OPS-004 | Product Owner, Technical Lead | P0 | Resolved — RD-D06 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-021 | Email copies of seller notifications | D5.5 requires fallbacks; email copies are optional | (a) None; (b) verification and security events only; (c) all events | (b) | Seller reach when Telegram fails | IR-OPS-001 | Product Owner | P1 | Resolved — RD-D13 (TASK-003; see [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md)) |
| OD-022 | Pickup not collected | A Ready-for-pickup order is not collected; no approved behavior exists for a no-show. | (a) Seller may cancel after a seller-set period with refund if paid; (b) automatic expiry after a platform period; (c) leave open | (a) — keeps control with the seller and preserves the payment gate | Orders and stock stay blocked | FR-FUL-008, SM-06 | Product Owner | P0 | Resolved — RD-G01 (TASK-005; see [Review Resolution Matrix §9](REVIEW_RESOLUTION_MATRIX.md#9-task-005-changes)) |
| OD-023 | Dispatch while a cancellation request is pending | A customer request may arrive while the seller is preparing dispatch. | (a) Refuse dispatch until the request is decided; (b) allow dispatch, which declines the request automatically | (a) — the customer's request is always answered | Customer trust | FR-RET-002, FR-FUL-007, SM-08 | Product Owner | P0 | Resolved — RD-G02 (TASK-005; see [Review Resolution Matrix §9](REVIEW_RESOLUTION_MATRIX.md#9-task-005-changes)) |
| OD-024 | Delivery fee in return refunds | Refund amount for returned items does not specify whether delivery fees are refunded. | (a) Merchandise only; (b) include delivery fee; (c) per store policy | (c) — stated in the store return policy, subject to legal minimum standards (OI-021) | Refund amounts and analytics | FR-RET-009, FR-RET-012, RD-E04 | Product Owner, Legal Advisor | P0 | Resolved — RD-G03 (TASK-005; see [Review Resolution Matrix §9](REVIEW_RESOLUTION_MATRIX.md#9-task-005-changes)) |
| OD-025 | Invalidation conditions for system withdrawal of cancellation requests | RD-F07 allows system withdrawal only under defined conditions; the candidate conditions were proposed by the requirements author. | (a) Confirm candidates: order Expired after reconciliation; order Cancelled through another approved path; (b) add or remove conditions | (a) — both candidates already end the order, so the request can no longer be acted on | Customer trust; auditability | FR-RET-021, SM-08 | Product Owner | P0 | Open — conditionally addressed by RD-G04 (mechanism designed and disabled until the conditions are approved; see §10.3) |

## 6. Open issues affecting requirements

These discovery open issues are referenced by requirements and must be resolved before the dependent requirements are implemented. Their full text is in [Risks and Assumptions §5](../00-discovery/RISKS_AND_ASSUMPTIONS.md#5-open-issues).

| Open issue | Affected requirements (examples) | Needed before |
|---|---|---|
| OI-002 | Confirmation deadline expiry | P0 |
| OI-003 | Payment reconciliation window | P0 |
| OI-004 | Seller verification method | P0 |
| OI-005 | Ownership transfer identity procedure | P1 |
| OI-006 | Exchange-rate display, KHR precision (DR-031) | P0 (precision) / P1 (display) |
| OI-007 | Customer messaging conditions | P0 |
| OI-008 | Retention and deletion | Commercial safety gate |
| OI-009 | Failed delivery | P0 |
| OI-010 | Payment detail change controls | P0 |
| OI-011 | Prohibited product list | P0 |
| OI-012 | Pilot measurement windows | Pilot |
| OI-013 | Support response targets | Commercial safety gate |
| OI-014 | Image limits and compression | P0 |
| OI-015 | Rate limits | P0 |
| OI-016 | Open orders on pause, suspension, closure | P0 |
| OI-017 | Cancellation after payment verification | Commercial safety gate |
| OI-018 | Telegram and email account linking | P0 |
| OI-019 | Legal disclosures | Commercial safety gate |
| OI-020 | Discount scope | P1 |
| OI-021 | Return policy minimum standards | Commercial safety gate |
| OI-022 | Cash collection recording | P0 |
| OI-023 | Adjustments below reserved | P0 |
| OI-024 | Required store setup for publication | P0 |
| OI-025 | Missing stock after confirmation (VF-02) | P0 |
| OI-027 | Free plan definition | P1 |

OI-001 is resolved (D-02). OI-026 affects only the release of automated verification (P2 proposal).

## 7. Approval required

The product owner is asked to:

1. Review and approve, amend or reject each document in this baseline.
2. Decide OD-001 to OD-021, or accept the recommended options.
3. Confirm or reject every requirement classified *Proposed*.
4. Confirm the release placements in VF-04 and VF-06.

Until approval, all requirements documents remain **Draft — Pending Product Owner Review**, and no implementation starts.

## 8. TASK-003 validation

Validation of requirements baseline 1.1.0 after applying the 60 review decisions. Self-validation by the requirements author on 2026-12-17; it does not replace product owner review.

### 8.1 Coverage counts

| Item | Before (cc53c24) | After (TASK-003) | Explanation |
|---|---|---|---|
| Original business decisions | 111 | 111 | Preserved; B1 amended by B1-A1 |
| Approved review decisions | 0 | 60 | RD-A01 to RD-E15 |
| Business requirements | 32 | 32 | 16 updated |
| Functional requirements | 293 | 330 | 37 new; 2 superseded (FR-AUTH-004, FR-AUTH-011) |
| Non-functional requirements | 74 | 80 | 6 new |
| Data requirements | 33 | 36 | 3 new |
| Integration requirements | 21 | 24 | 3 new; 1 superseded (IR-TG-005) |
| Total requirements | 453 | 502 | |
| Proposed requirements | 32 | 0 | All 32 classified ([Review Resolution Matrix §3](REVIEW_RESOLUTION_MATRIX.md#3-the-32-proposed-requirements)) |
| Derived — pending | 44 | 13 | Remaining items depend on open legal, provider or policy issues |
| Conditional requirements | 0 | 5 | Converted display, customer export, beta capacity |
| External validation pending | 0 | 12 | Telegram, providers |
| Deferred requirements | 10 | 10 | Unchanged |
| Superseded requirements | 0 | 3 | IDs retired, not reused |
| Business rules | 71 (5 proposed) | 71 (0 proposed) | BR-B013, BR-C018, BR-C019, BR-D025, BR-E012 approved |
| Workflows | 0 | 12 (+16 payment sub-workflows) | docs/02-workflows |
| State machines | 0 | 12 | SM-01, SM-01b, SM-02 to SM-11 |
| Business invariants | 23 (XI) | 23 (XI) + 37 (INV) | INV extends XI |
| Use cases | 0 | 78 | Including one P2 placeholder |
| Product acceptance criteria | 0 | 145 | All Not Executed |
| End-to-end scenarios | 0 | 78 | All Not Executed |
| Open decisions | 21 open | 24 (21 resolved, 3 open) | OD-022 to OD-024 new |
| Open issues | 27 (26 open) | 45 (30 open) | OI-028 to OI-045 new |

### 8.2 Semantic checks

| Check | Result |
|---|---|
| Seller authentication | Username and password only (FR-AUTH-001, FR-AUTH-003, RD-B01). Remaining mentions of Telegram or email login are in superseded requirements (FR-AUTH-004, FR-AUTH-011, IR-TG-005, marked as historical) or in historical sections (TASK-002 validation §1 to §7, changelog). |
| Customer authentication | Validated Telegram identity preserved (FR-AUTH-005, FR-AUTH-006). |
| Administrator MFA | Mandatory (FR-ADMIN-013, FR-ADMIN-015, NFR-SEC-015). |
| Store lifecycle | Six states used consistently in FR-STORE-019, SM-02, DR-005, WF-02 and Business Overview. |
| Product lifecycle | Draft, Active, Hidden, Archived in FR-CAT-014, SM-03, DR-008; out of stock is not a state. |
| Order, payment, fulfillment, reservation states | Canonical names defined in SM-04 to SM-07; requirements and workflows use them; Business Overview diagrams are marked conceptual and corrected. |
| Reservation release and deduction | Release exactly once on reject, expiry, cancellation before handover; hold during reconciliation; consumption once at dispatch or collection (SM-07, INV-005 to INV-007). |
| Duplicate checkout | Idempotency key (FR-CHK-012, INV-013). |
| Late payment | Never reactivates an ended order; creates refund obligation (FR-ORDER-018, FR-PAY-028). |
| Refund limits | Never exceed received amount (FR-RET-013, INV-022). |
| Historical price immutability | Snapshots immutable (FR-PRICE-010, FR-PAY-029, INV-012, DR-032). |
| Tenant authorization and privacy | Isolation extended to caches, files, jobs, exports, notifications, callbacks (NFR-SEC-016); customer records store-isolated (RD-E06). |
| Release scope | P0/P1/P2 consistent between Product Scope §9.2, SRS §33 and requirement priorities. |
| Legal and provider dependencies | Kept open (OI-008, OI-011, OI-017, OI-019, OI-021, OI-028 to OI-045); no compliance or provider capability claimed. |
| KPI definitions | 12 targets and KPI-P01 unchanged; windows and denominators approved (Success Metrics §6). |

### 8.3 New findings

| Finding | Description | Proposed handling | Status |
|---|---|---|---|
| VF-09 | Version numbering: the changelog already used version 1.1.0 for TASK-002. Requirement documents moved to 1.1.0 as targeted by PROMPT-003; new documents start at 1.0.0; the TASK-003 changelog entry and governance documents use 1.2.0 so that no version number is reused. | Product owner to confirm the numbering | Resolved — RD-G05 (TASK-005) |
| VF-10 | RD-E13 lists KPI targets with short names that differ from the canonical KPI names. | Canonical IDs and names kept; one-to-one mapping recorded in Success Metrics §6 | Resolved by reconciliation |
| VF-11 | RD-B06 blocks "new orders" for restricted sellers but does not say whether an already submitted order may be accepted. Interpreted as: a Restricted seller may reject but not accept (SM-04, PAC-ORD-003). | Product owner to confirm | Resolved — RD-G06 (TASK-005) |
| VF-12 | RD-E02 does not state whether Closed stores and Archived products count toward limits (former OD-005). FR-STORE-002 and FR-CAT-007 keep the proposed rule: Closed stores and Archived products do not count. | Product owner to confirm | Resolved — RD-G07 (TASK-005) |
| VF-13 | Pickup not collected has no approved behavior. | OD-022 | Resolved — RD-G01 (OD-022) (TASK-005) |
| VF-14 | Dispatch while a cancellation request is pending has no approved behavior. | OD-023 | Resolved — RD-G02 (OD-023) (TASK-005) |
| VF-15 | Refund of delivery fees on returns has no approved behavior. | OD-024 | Resolved — RD-G03 (OD-024) (TASK-005) |
| VF-16 | RD-B03 says remembered login must not bypass the idle lock. Interpreted as: after 30 minutes of inactivity the password is required again even within the 30-day remembered period; the 30-day value bounds device recognition. | Confirm in security architecture (OI-036) | Resolved — RD-G08 (TASK-005) |

### 8.4 Limitations

- All checks are documentation checks. No application, test, load test, restore test, accessibility audit, legal review or provider evaluation exists or was run.
- Traceability is computed from identifier references; a link shows declared coverage, not proof of semantic completeness.
- Product acceptance criteria and scenarios were written by the requirements author and have not been reviewed by QA or the product owner.

## 9. TASK-004 validation (Phase A)

Self-validation by the requirements author on 2026-12-17. It is **not** an independent audit (audit finding L6).

### 9.1 Remediation of PROMPT-003.1 findings

| Finding | Remediation | Evidence |
|---|---|---|
| M1 | Payment state names in FR-PAY-009 to FR-PAY-012 and FR-PAY-016 and the FRD conventions changed to *Pending verification* and *Reconciliation required*; BR-D009 aligned; Business Overview §6.2 mapped as historical | [Review Resolution Matrix §8.2](REVIEW_RESOLUTION_MATRIX.md#82-requirement-change-log-v110--v120); scan finds no non-canonical name outside historical text |
| M2 | Eight rules reconciled with RD-F01 to RD-F08; remaining author proposals labelled (store closure re-authentication; mismatch deadline behavior VF-17; withdrawal conditions OD-025) | [Review Resolution Matrix §8.1](REVIEW_RESOLUTION_MATRIX.md#81-audit-finding-m2--rules-reconciled-with-checkpoint-f) |
| M3 | WF-13 Authentication and session, WF-14 Analytics and reporting, WF-15 Data export added; functional requirements without a workflow reference reduced from 47 to 22, each justified; §7.2 claim corrected | [Traceability Matrix §9.2](REQUIREMENTS_TRACEABILITY_MATRIX.md#92-functional-requirements-without-a-workflow-reference) |
| L1 | Business Overview §6.2 canonical mapping; BR-D009 canonical name | Business Overview §6.2; Business Policies BR-D009 |
| L2 | Documentation index inventory regenerated from each document's metadata | Documentation Index §1 |
| L3 | Success Metrics §3 wording aligned with RD-E13 | Success Metrics §3 |
| L4 | Corrected statistics recorded; historical report unchanged | [Review Resolution Matrix §8.4](REVIEW_RESOLUTION_MATRIX.md#84-corrected-statistics-audit-findings-l4-and-l5) |
| L5 | Deliverable count corrected to 23 | Same |
| L6 | Audit independence limitation recorded | [Review Resolution Matrix §8.5](REVIEW_RESOLUTION_MATRIX.md#85-audit-independence-finding-l6) |

### 9.2 Counts after Phase A

| Item | After TASK-003 | After TASK-004 |
|---|---|---|
| Requirements | 502 | 507 (BREQ 32, FR 335, NFR 80, DR 36, IR 24) |
| Review decisions | 60 | 68 (RD-F01 to RD-F08 added) |
| Conditional requirements | 5 | 10 |
| Superseded requirements | 3 | 3 |
| Workflows | 12 | 15 |
| Use cases | 78 | 80 |
| Product acceptance criteria | 145 | 153 |
| End-to-end scenarios | 78 | 84 |
| Business invariants (INV) | 37 | 40 |
| Open decisions | 3 open | 4 open (OD-022 to OD-025) |
| Open issues | 30 open of 45 | 33 open of 48 (OI-046 to OI-048 added) |

### 9.3 New findings

| Finding | Description | Proposed handling | Status |
|---|---|---|---|
| VF-17 | RD-F01 does not say whether the payment deadline can expire an order whose payment is in *Mismatch reconciliation*. Proposed: it cannot; the mismatch is resolved manually (SM-05 timeout field). | Product owner to confirm | Resolved — RD-G09 (TASK-005) |
| VF-18 | RD-F05 does not list store closure. FR-AUTH-017 keeps store closure as a proposed additional sensitive operation. | Product owner to confirm | Resolved — RD-G10 (TASK-005) |

### 9.4 Unresolved owner items

Exact descriptions, affected requirements, workflows and screens, blocking assessment, options and recommendations for OD-022, OD-023, OD-024, VF-09, VF-11, VF-12 and VF-16 (plus OD-025, VF-17 and VF-18) are in [Product Design Validation §2](../03-product-design/PRODUCT_DESIGN_VALIDATION.md#2-unresolved-owner-items).

### 9.5 Phase A gate

Result: **passed for design work** — no Critical or High documentation inconsistency remains. Conditional design areas: pickup no-show (OD-022), dispatch with a pending cancellation request (OD-023), delivery fee refunds (OD-024), withdrawal conditions (OD-025), dispute window (OI-046), closure-cancellation eligibility (OI-047), test order mechanism (OI-048).

## 10. TASK-005 validation (Phase A — Checkpoint G)

Self-validation by the documentation author on 2026-12-17 using deterministic scripts. It is **not** an independent audit.

### 10.1 Resolution of open owner items

| Item | Decision | Result |
|---|---|---|
| OD-022 / VF-13 | RD-G01 | Resolved; FR-FUL-019 added; SM-04 and SM-06 transitions added; INV-042 |
| OD-023 / VF-14 | RD-G02 | Resolved; SM-06 dispatch guard confirmed; INV-041 |
| OD-024 / VF-15 | RD-G03 | Resolved; policy snapshot and refund breakdown; INV-044; legal dependency OI-021 kept |
| OD-025 | RD-G04 | **Still open** — conditionally addressed; mechanism designed and disabled |
| VF-09 | RD-G05 | Resolved; existing versioning scheme kept |
| VF-11 | RD-G06 | Resolved; INV-048 |
| VF-12 | RD-G07 | Resolved; INV-045 |
| VF-16 | RD-G08 | Resolved; INV-046 |
| VF-17 | RD-G09 | Resolved; SM-05 mismatch transitions and window; INV-043 |
| VF-18 | RD-G10 | Resolved; INV-047 |

### 10.2 Counts after Phase A of TASK-005

| Item | After TASK-004 | After TASK-005 Phase A |
|---|---|---|
| Original decisions | 111 | 111 (unchanged) |
| Review decisions | 68 | 78 (RD-G01 to RD-G10) |
| Requirements | 507 | 508 (FR 335 → 336: FR-FUL-019) |
| Business rules | 71 | 79 (BR-B016 to BR-B018, BR-D026 to BR-D029, BR-E013) |
| Business invariants (INV) | 40 | 48 (INV-041 to INV-048) |
| Product acceptance criteria | 153 | 162 |
| End-to-end scenarios | 84 | 92 |
| Open decisions | 4 open | 1 open (OD-025, conditional) |
| Open issues | 33 open of 48 | 36 open of 51 (OI-049 to OI-051 added) |
| KPI targets | 12 + KPI-P01 | Unchanged |

### 10.3 OD-025 candidate conditions

The candidate conditions exist in two documents with **different wording and number**. Neither is approved.

| Source | Exact wording |
|---|---|
| Requirements Validation §5, OD-025 options (two candidates) | "(a) Confirm candidates: order Expired after reconciliation; order Cancelled through another approved path" |
| State Machines SM-08, transition Submitted → Withdrawn by system (two candidates) | "Candidate conditions pending owner confirmation (OD-025): order Expired after reconciliation; order Cancelled through another approved path" |
| Functional Requirements FR-RET-021, expected behavior (three candidates) | "(1) the order is Expired after reconciliation; (2) the order is Cancelled through another approved path (for example missing stock or returned undelivered goods); (3) the store's final closure process cancels the order under an approved rule." |

The third candidate in FR-RET-021 is not present in the other sources. It is recorded as OI-049 for the product owner. Until a decision, no condition is enabled; a Submitted request on an order that ends through another path stays visible and the seller declines it with a reason (existing Decline transition), so the normal cancellation workflow works without system withdrawal.

### 10.4 Checks executed

| Check | Method | Result |
|---|---|---|
| 111 original decisions preserved | Count of decision rows in Business Decisions | 111 |
| 68 earlier review decisions preserved | Count of RD-A01 to RD-F08 headings in the register | 68 |
| Checkpoint G recorded | Count of RD-G headings | 10 |
| KPI definitions | Diff of Success Metrics | Not modified |
| State-machine consistency | Manual review of SM-02, SM-04 to SM-08 against RD-G01, RD-G02, RD-G06, RD-G09, RD-G10; compatibility matrix rows added | Consistent |
| Orphan requirements | Source-field parse (FR-FUL-019 sources D3.5, D3.7, RD-G01) | 0 |
| Affected screens | 17 screen specifications updated (dependencies fields) | No unresolved reference to OD-022 to OD-024 or the resolved VF items remains outside history |
| Legal and operational dependencies | OI-021, OI-032, OI-036, OI-046, OI-047 kept open | Visible |

### 10.5 Phase A gate

Result: **passed for technical design** — the nine fully approved items are reconciled; OD-025 remains conditional; no new business policy beyond the approved wording was introduced. Detailed values not stated by the owner (collection-period bounds, re-authentication window, escalated-mismatch authority) are open issues OI-050, OI-036 and OI-051.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-002 | Initial validation of the requirements baseline. |
| 1.1.0 | 2026-12-17 | TASK-003 | OD-001 to OD-021 resolved by review decisions; OD-022 to OD-024 added; §8 TASK-003 validation with new findings VF-09 to VF-16. |
| 1.2.0 | 2026-12-17 | TASK-004 | OD-025 added; §9 Phase A remediation, counts and findings VF-17 and VF-18. |
| 1.3.0 | 2026-12-17 | TASK-005 | Checkpoint G: OD-022 to OD-024 and VF-09, VF-11 to VF-18 resolved; OD-025 conditional; §10 TASK-005 validation and OD-025 candidate wording. |
