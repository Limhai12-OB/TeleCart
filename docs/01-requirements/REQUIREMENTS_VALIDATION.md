# TeleCart — Requirements Validation

| Attribute | Value |
|---|---|
| Document ID | RV-001 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Record how the requirements baseline was validated, what was found, and which decisions remain open before the requirements can be approved. |
| Scope | BRD-001, STA-001, FRD-001, NFRD-001, DRD-001, IRD-001 and RTM-001, version 1.0.0. |
| Related documents | [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md), [Functional Requirements](FUNCTIONAL_REQUIREMENTS.md), [Non-Functional Requirements](NON_FUNCTIONAL_REQUIREMENTS.md), [Risks and Assumptions](../00-discovery/RISKS_AND_ASSUMPTIONS.md), [Business Decisions](../00-discovery/BUSINESS_DECISIONS.md) |
| Relevant decisions | All 111 (via the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md)) |

---

## 1. Validation status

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
| OD-001 | Email login method for sellers | B1 allows email login; the method is not decided | (a) Password; (b) one-time email link or code; (c) both | (b) one-time link or code: avoids password storage and recovery effort | Onboarding speed; account security | OI-018, IR-VER-002 | Product Owner, Security Lead | P0 | Open |
| OD-002 | Anonymous storefront browsing | Mini App identity data may be missing or invalid | (a) Allow read-only browsing; (b) require validated identity for all access | (a) read-only browsing; cart and checkout always require validated identity | Conversion from shared links | IR-TG-004 | Product Owner, Security Lead | P0 | Open |
| OD-003 | Seller session parameters | Session length and idle timeout not decided | Values to be set | Proposed: 30 minutes of inactivity; 30 days maximum lifetime for remembered sessions; re-authentication for payment detail changes | Security vs convenience | NFR-SEC-005, OI-010 | Security Lead | P0 | Open |
| OD-004 | Effect on stores when an approved seller's verification is withdrawn | B3 covers initial verification only | (a) Stores stop accepting new orders; (b) stores suspended; (c) no effect until review | (a) stop new orders; open orders continue | Fraud exposure; seller fairness | OI-004, OI-016 | Product Owner | P0 | Open |
| OD-005 | Counting toward limits: closed stores and archived products | E2.1 and E2.2 set limits, not counting rules | (a) Count only open stores and active/draft products; (b) count all | (a) | Seller flexibility | E2.1, E2.2 | Product Owner | P0 | Open |
| OD-006 | Store link (slug) change | B9 gives each store a unique link | (a) Not changeable after publication; (b) changeable with redirect; (c) changeable, old link stops working | (b) changeable with a redirect from the previous link for a proposed 90 days | Broken shared links | IR-TG-003 | Product Owner | P0 | Open |
| OD-007 | Payment details on ownership transfer | B12 transfer; payment details belong to the previous owner | (a) Clear and require re-entry; (b) keep until changed | (a) clear: prevents payments going to the previous owner | Payment misdirection | OI-005 | Product Owner, Legal Advisor | P1 | Open |
| OD-008 | Initial attribute template set | C1.3 confirms templates, not their content | List to be defined | Clothing sizes, shoe sizes, colors (to confirm with pilot sellers) | Setup speed | Market Validation Plan | Product Owner | P0 | Open |
| OD-009 | Default low-stock threshold | C2.7 confirms configurable alerts | Value to be set | 5 units | Alert usefulness | — | Product Owner | P1 | Open |
| OD-010 | Changing a store's primary currency | C3.2 sets one primary currency | (a) Allowed only before first order; (b) allowed with re-confirmation of all prices; (c) not allowed | (b) | Price consistency | OI-006 | Product Owner | P0 | Open |
| OD-011 | Additional storefront filters | C1.1, C2.5 confirm categories and stock visibility | Price range, attributes, sort orders | Price range and in-stock filter in P0; attribute filters P1 | Findability | — | Product Owner | P0 / P1 | Open |
| OD-012 | Paused store catalog visibility | B13 pause; customer view not decided | (a) Read-only catalog with notice; (b) closed notice only | (a) | Customer retention during pause | OI-016 | Product Owner | P0 | Open |
| OD-013 | Sales definition in analytics and treatment of refunds | E3.1 analytics content | (a) Completed orders only, refunds subtracted in period recorded; (b) confirmed orders | (a) | Accuracy of seller reports | — | Product Owner | P1 | Open |
| OD-014 | Combined analytics across a seller's stores | E3.1 is per store | (a) Per store only; (b) combined view | (a) for MVP; (b) later | Multi-store seller convenience | B5 | Product Owner | P1 | Open |
| OD-015 | Administrator strong authentication method | Administrators have platform-wide access | Second factor type | Mandatory second factor for every administrator account | Platform security | NFR-SEC-015 | Security Lead | P0 | Open |
| OD-016 | Default interface language | E4.5 Khmer and English | (a) Telegram client language, else Khmer; (b) always Khmer; (c) always English | (a) | First impression | — | Product Owner | P0 | Open |
| OD-017 | Maximum accepted age of Telegram identity data | IR-TG-004 requires an age check | Values to be set | 24 hours for Mini App sessions; 5 minutes for login handshakes | Replay protection vs re-launch frequency | IR-TG-004 | Security Lead | P0 | Open |
| OD-018 | Performance and load targets | No targets are confirmed beyond KPI-007 and KPI-011 | Values in NFR-PERF and NFR-SCAL | Approve the proposed values as pilot targets, to be revised after load testing | Customer experience; infrastructure cost | NFR-PERF, NFR-SCAL, NFR-REL-004 | Product Owner, Technical Lead | P0 | Open |
| OD-019 | Accessibility target | No accessibility decision exists | WCAG 2.1 AA, partial AA, none | WCAG 2.1 AA for core flows, verified before beta | Inclusiveness; effort | NFR-USE-004 | Product Owner | P0 | Open |
| OD-020 | Backup frequency, RPO and RTO | SP-19 requires backup and restore | Values to be set | Daily full plus hourly incremental, 30-day retention; RPO 1 hour, RTO 4 hours | Data loss exposure; cost | NFR-BDR, IR-OPS-004 | Product Owner, Technical Lead | P0 | Open |
| OD-021 | Email copies of seller notifications | D5.5 requires fallbacks; email copies are optional | (a) None; (b) verification and security events only; (c) all events | (b) | Seller reach when Telegram fails | IR-OPS-001 | Product Owner | P1 | Open |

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

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-002 | Initial validation of the requirements baseline. |
