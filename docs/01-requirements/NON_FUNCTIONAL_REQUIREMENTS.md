# TeleCart — Non-Functional Requirements

| Attribute | Value |
|---|---|
| Document ID | NFRD-001 |
| Version | 1.3.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-19 |
| Purpose | Define measurable quality requirements for TeleCart. |
| Scope | Security, performance, reliability, availability, scalability, privacy, maintainability, usability, backup and recovery, observability. |
| Related documents | [Functional Requirements](FUNCTIONAL_REQUIREMENTS.md), [Integration Requirements](INTEGRATION_REQUIREMENTS.md), [Success Metrics](../00-discovery/SUCCESS_METRICS.md), [Product Vision §13](../00-discovery/PRODUCT_VISION.md#13-security-privacy-and-trust-principles-mandatory) |
| Relevant decisions | B1, B2, B14, B15, D5.5, E2.4, E2.5, E3.4, E3.5, E4.7, E5.1–E5.5 |

---

## 1. Conventions

- Identifiers: `NFR-<CATEGORY>-<nnn>`.
- **Approved KPI targets** come from [Success Metrics](../00-discovery/SUCCESS_METRICS.md#2-approved-kpi-targets) (checkout success ≥ 99%, availability ≥ 99.5%, zero duplicates, overselling and leakage).
- **Provisional targets approved by the product owner** (RD-D01, RD-D02, RD-D05 to RD-D08, RD-E07) are labeled *provisional*. They are targets, not measured results (OI-038, OI-039).
- Values written by the requirements author and not approved are labeled *proposed* or *proposed technical detail*.
- No load test, security test, accessibility audit or certification has been performed. Acceptance conditions describe what must be shown later.

### 1.1 Approval classification

| Classification | Meaning |
|---|---|
| **Derived** | Derived requirement pending documentation review: derived from confirmed decisions (A1–E5.5), approved review decisions (RD-*) or approved business rules. The wording is pending product owner documentation review. |
| **Derived — pending &lt;ID&gt;** | Derived, but a parameter or detail depends on the named open issue (OI) or open decision (OD). The unresolved part must not be implemented until decided. |
| **Conditional** | Conditional requirement: approved only if the named condition is met (for example a reliable exchange-rate source or a privacy review). |
| **External validation pending** | Business direction approved, but the behavior depends on Telegram, a provider, a legal review or a measurement not yet obtained. |
| **Proposed** | New behavior not approved by the product owner. None remain after TASK-003; the label is kept for future use. |
| **Technical recommendation** | Engineering practice needed to meet confirmed goals; requires architecture approval. |
| **Deferred** | Deferred requirement: P2, recorded only to make the boundary explicit. Must not be implemented in the MVP. |
| **Superseded** | No longer applicable; replaced by an approved decision named in the source field. The ID is retired and never reused. |

Detailed values written by the requirements author and not approved by the product owner are marked *proposed technical detail* in the text.

## 2. Security (NFR-SEC)

| ID | Requirement | Measurable acceptance condition | Measurement method | Priority | Source | Dependencies | Classification |
|---|---|---|---|---|---|---|---|
| NFR-SEC-001 | **Seller password security.** Seller passwords SHALL be stored only as salted hashes from a slow adaptive or memory-hard algorithm, and authentication SHALL resist credential guessing. | No plain-text or reversible passwords exist; hashing algorithm and parameters approved in security architecture (OI-036); login limits per NFR-SEC-010 active. | Security review of the authentication design and storage; automated test of rate limiting. | P0 | B1, RD-B01 | OI-036 | Derived |
| NFR-SEC-002 | **Server-side authorization.** Every request touching store, order, customer or administration data SHALL be authorized on the server. | 100% of protected endpoints have automated authorization tests covering owner, other seller, customer and anonymous callers. | Automated test suite with endpoint coverage report. | P0 | B5, B15, SP-07 | — | Derived |
| NFR-SEC-003 | **Tenant isolation.** No request SHALL read or change data of a store the caller is not authorized for. | Cross-store data leakage incidents: 0 (KPI-010). Automated isolation tests exist for every store-scoped resource type. | Isolation test suite; incident log. | P0 | B15, E3.5, KPI-010, RD-D04 | — | Derived |
| NFR-SEC-004 | **Telegram identity validation.** Telegram Mini App and login data SHALL be validated server-side per Telegram's current method, with a maximum accepted age. | Tampered, replayed or expired identity data rejected in 100% of tests. Provisional approved settings: login handshake freshness ≤ 5 minutes; TeleCart Mini App session ≤ 24 hours; to be validated against current Telegram documentation (OI-029). | Automated tests with valid, tampered and expired payloads. | P0 | B2, RD-B11 | IR-TG-004, OI-029 | External validation pending |
| NFR-SEC-005 | **Session security.** Session tokens SHALL be unpredictable, transmitted only over encrypted connections, protected from script access in browsers, and invalidated on sign-out and expiry. | Idle timeout 30 minutes; remembered login ≤ 30 days; logout and logout-all invalidate sessions server-side; tokens unpredictable, HTTPS-only and not readable by scripts. | Security review; automated tests. | P0 | B1, RD-B03 | OD-003 | Derived |
| NFR-SEC-006 | **Input validation.** All external input SHALL be validated on the server for type, length, format and allowed values, and output SHALL be encoded for its context. | Automated tests for injection (SQL, script, header) on every input class pass; no high-severity findings in the pre-pilot security test. | Automated tests; pre-pilot security test. | P0 | SP-06 | — | Technical recommendation |
| NFR-SEC-007 | **File upload security.** Uploads SHALL be checked for allowed type by content (not by name), size limit, and image decodability; stored without execution permission; public images re-encoded; payment evidence stored privately. | Test files with wrong content type, oversized files and polyglot files are rejected; evidence URLs are not publicly accessible. | Automated upload tests. | P0 | SP-14, E2.4 | OI-014, IR-FILE-001, IR-FILE-002 | Derived |
| NFR-SEC-008 | **Payment configuration protection.** Changes to store payment details SHALL require the additional control in OI-010, notify the owner and be audited. | 100% of payment detail changes have an audit event and owner notification in tests. | Automated tests; audit review. | P0 | BR-B010, RD-B04 | OI-028 | Derived |
| NFR-SEC-009 | **Bot callback and webhook security.** Bot webhook requests SHALL be authenticated as coming from Telegram (for example with the Bot API webhook secret token), and callback actions SHALL be authorized and idempotent. | Requests without the valid secret are rejected; replayed callbacks change state at most once in tests. | Automated tests. | P0 | D5.3, BR-D016, RD-B11, RD-D07 | IR-TG-006 | Derived |
| NFR-SEC-010 | **Rate limiting and abuse prevention.** Authentication, verification, checkout, upload and export endpoints SHALL be rate-limited per identity and per network origin. | Provisional thresholds (validated in architecture and testing): failed logins 5 per 15 minutes; password resets 3 per hour per account; public catalog 120 per minute per IP; authenticated API 120 per minute per user; checkout 5 per minute per customer; verification codes 3 per 15 minutes; uploads 10 per minute per user. Shared mobile-network addresses considered. | Automated tests; configuration review. | P0 | E2.5, RD-D08 | OI-036 | Derived |
| NFR-SEC-011 | **Audit logging coverage.** Every operation in Business Policies §18 SHALL produce an audit event. | 100% of the listed operations have an automated test asserting the audit event. | Automated tests. | P0 | B14, SP-13 | — | Derived |
| NFR-SEC-012 | **Secret management.** Secrets (bot token, provider keys, database credentials) SHALL be stored outside the repository in an access-controlled secret store per environment and rotated on suspected exposure. | Secret scan of the repository finds no secrets; each environment uses distinct secrets. | Automated secret scanning on every commit; environment review. | P0 | SP-20, E5.2-A1 | RISK-056 | Derived |
| NFR-SEC-013 | **Secure communication.** All client–server and server–provider traffic SHALL use TLS 1.2 or later; plain HTTP SHALL redirect or be refused. | TLS scan shows no protocol below 1.2 and no plain-HTTP data endpoints. | External TLS scan before pilot. | P0 | SP-04 | — | Technical recommendation |
| NFR-SEC-014 | **Dependency security.** Third-party dependencies SHALL be inventoried with licenses and scanned for known vulnerabilities. | No known critical vulnerabilities unresolved for more than 14 days (proposed) in released builds; license inventory exists. | Automated dependency scanning in CI. | P0 | E5.3, RISK-040 | — | Technical recommendation |
| NFR-SEC-015 | **Administrator access security.** Administrator accounts SHALL use mandatory multi-factor authentication with authenticator application support, SHALL be individual and SHALL never be shared. | Administrator login without a second factor is refused in tests; every administrator action has an audit event naming the administrator. | Tests; audit review. | P0 | B14, RD-B10 | OD-015 | Derived |
| NFR-SEC-016 | **Isolation across supporting components.** Tenant isolation SHALL apply to cache keys, file storage paths and access, background jobs, exports, notifications, Telegram callbacks and administrative access. | Automated isolation tests cover each listed component. | Automated tests; design review. | P0 | B15, RD-D04 | — | Derived |
| NFR-SEC-017 | **Row-Level Security evaluation.** PostgreSQL Row-Level Security SHALL be evaluated as defense in depth for the shared-schema model. | Architecture decision record states whether and how RLS is used. | Architecture review. | P0 | RD-D04 | — | Technical recommendation |
| NFR-SEC-018 | **Session and token protection for password reset.** Password reset and verification tokens SHALL be single-use, time-limited, unguessable and invalidated after use. | Replay of a used token is refused in tests. | Automated tests. | P0 | RD-B01 | OI-036 | Derived |

## 3. Performance (NFR-PERF)

| ID | Requirement | Measurable acceptance condition | Measurement method | Priority | Source | Dependencies | Classification |
|---|---|---|---|---|---|---|---|
| NFR-PERF-001 | **Storefront load time.** The storefront home of a published store SHALL meet the load-time target in the acceptance condition on a simulated 4G mobile connection. | Provisional approved target: storefront initial load ≤ 3 seconds at the 95th percentile on a simulated 4G profile (proposed: 20 Mbps down, 100 ms latency), pilot catalog, excluding Telegram client start-up. Not yet measured (OI-038). | Synthetic monitoring from a Southeast Asia location; pre-pilot test. | P0 | BO-002, RD-D01 | OD-018 | Derived |
| NFR-PERF-002 | **Product browsing response.** Category and product list requests SHALL meet the response-time target in the acceptance condition. | Provisional approved target: standard API p95 ≤ 500 ms at the pilot load profile (NFR-SCAL-001), measured server-side in staging with production-like data. Not yet measured (OI-038). | Load test before pilot; production metrics. | P0 | BO-001, RD-D01 | OD-018 | Derived |
| NFR-PERF-003 | **Search response.** Store-scoped product search SHALL meet the response-time target for stores at the product limit. | Provisional approved target: search p95 ≤ 800 ms for a store at the 500-product limit. Not yet measured (OI-038). | Load test with seeded synthetic catalog. | P0 | E2.2, RD-D01 | OD-018 | Derived |
| NFR-PERF-004 | **Checkout response.** Checkout submission including reservation SHALL meet the response-time and success-rate targets in the acceptance condition. | Proposed: 95th percentile ≤ 2 seconds; checkout API success rate ≥ 99% (KPI-007, approved). | Load test; production metrics. | P0 | KPI-007, RD-D01 | OD-018 | Derived |
| NFR-PERF-005 | **Pagination.** Lists of products, orders, customers, movements and audit events SHALL be paginated. | No list endpoint returns more than 100 items per request (proposed maximum). | Code review; automated tests. | P0 | BO-004 | — | Technical recommendation |
| NFR-PERF-006 | **Seller dashboard response.** Dashboard pages SHALL meet the response-time target for stores at the platform limits. | Provisional approved target: dashboard p95 ≤ 1 second for order and product lists at the platform limits. Not yet measured (OI-038). | Load test. | P0 | BO-006, RD-D01 | OD-018 | Derived |
| NFR-PERF-007 | **Concurrent order handling.** Concurrent checkouts for the same SKU SHALL be serialized correctly without overselling. | In a test of 50 concurrent submissions for a SKU with 10 available, exactly 10 succeed and available ends at 0 (KPI-009 target 0 overselling). | Automated concurrency test. | P0 | C2.3, KPI-009 | — | Derived |
| NFR-PERF-008 | **Image optimization.** Display images SHALL be served compressed and resized for mobile. | Optimized images have a longest dimension of at most 1600 px; thumbnails are generated; EXIF metadata removed. Size targets validated later. | Automated check on processed images. | P0 | E2.4, RD-C09 | OI-014 | Derived |
| NFR-PERF-009 | **Bulk operations.** Imports and bulk updates SHALL complete within a bounded time and SHALL NOT degrade storefront performance. | Provisional approved target: validation of a 500-product import ≤ 60 seconds; storefront NFR-PERF-002 still met during the import. | Load test. | P1 | C2.10, RD-D01 | OD-018 | Derived |

## 4. Reliability (NFR-REL)

| ID | Requirement | Measurable acceptance condition | Measurement method | Priority | Source | Dependencies | Classification |
|---|---|---|---|---|---|---|---|
| NFR-REL-001 | **Transaction consistency.** Order creation with reservations, dispatch with deduction, and cancellation with release SHALL each be atomic. | Fault-injection tests interrupting each step leave no partial state. | Automated fault-injection tests. | P0 | C2.3, C2.4 | — | Derived |
| NFR-REL-002 | **Idempotency.** Checkout, payment verification, refund recording, bot actions and status changes SHALL be idempotent. | Duplicate orders caused by retries: 0 (KPI-008). Replay tests for each operation produce one effect. | Automated replay tests; production monitoring. | P0 | KPI-008, BR-D004, BR-D019 | — | Derived |
| NFR-REL-003 | **Inventory correctness.** Inventory balances SHALL always equal their movement history and never permit overselling. | Overselling caused by system errors: 0 (KPI-009); daily integrity check (FR-INV-022) reports 0 mismatches. | Integrity check; incident log. | P0 | KPI-009, BR-C015 | — | Derived |
| NFR-REL-004 | **Notification delivery reliability.** Notifications SHALL be queued durably and retried. | At least 99% of eligible notifications are accepted by the provider within five minutes of the business event (excluding provider outages). Provider acceptance is not proof of delivery or reading. | Notification delivery log metrics. | P0 | D5.5, RD-D07 | OD-018 | Derived |
| NFR-REL-005 | **Payment reconciliation completeness.** No order with expired payment SHALL be left without a visible reconciliation state. | 100% of orders past their payment deadline without verification show Reconciliation required within 5 minutes of the deadline; unresolved evidence at the end of the 24-hour window shows Reconciliation escalated. | Scheduled check; tests. | P0 | D2.5, BR-D010, RD-A02 | — | Derived |
| NFR-REL-006 | **Failure recovery.** Background work (deadline expiry, notifications, retention) SHALL resume after a restart without losing or duplicating work. | Restart test during processing shows no lost and no duplicated effects. | Automated restart test. | P0 | D5.5 | — | Technical recommendation |
| NFR-REL-007 | **Duplicate operation prevention.** Concurrent identical seller actions (for example double-tapping Accept) SHALL produce one effect. | Concurrent action tests produce one state change. | Automated tests. | P0 | BR-D019 | — | Derived |

## 5. Availability (NFR-AVAIL)

| ID | Requirement | Measurable acceptance condition | Measurement method | Priority | Source | Dependencies | Classification |
|---|---|---|---|---|---|---|---|
| NFR-AVAIL-001 | **Pilot availability.** The storefront, dashboard and checkout SHALL be available at least 99.5% of each pilot month (KPI-011). | Monthly availability ≥ 99.5%, planned downtime included; internal objective, not a contractual SLA. | External uptime monitoring. | P0 | KPI-011, RD-D05 | OI-012 | Derived |
| NFR-AVAIL-002 | **Planned maintenance.** Planned maintenance SHALL be announced to sellers in advance and scheduled in low-traffic hours. | Planned maintenance announced ≥ 48 hours ahead and counted against NFR-AVAIL-001; emergency security maintenance may be exempt from notice with a recorded justification. | Maintenance log. | P0 | KPI-011, RD-D05 | — | Derived |
| NFR-AVAIL-003 | **External outage handling.** When Telegram or a provider is unavailable, the system SHALL keep accepting and storing data it can and SHALL queue outbound work. | During a simulated Bot API outage, orders submitted through an already-open Mini App are stored and notifications are delivered after recovery. | Simulated outage test. | P0 | D5.5, RISK-011 | — | Derived |
| NFR-AVAIL-004 | **Graceful degradation.** Optional features (converted prices, map pins, images) failing SHALL NOT block browsing or checkout. | Fault tests show checkout succeeds with map and image services unavailable. | Fault-injection tests. | P0 | KPI-011 | — | Technical recommendation |
| NFR-AVAIL-005 | **Operational monitoring.** Availability, error rates and queue backlogs SHALL be monitored with alerts to the operations role. | Alerts fire in tests for downtime, error rate above threshold and notification backlog. | Alert tests. | P0 | KPI-011 | IR-OPS-002 | Derived |

## 6. Scalability (NFR-SCAL)

| ID | Requirement | Measurable acceptance condition | Measurement method | Priority | Source | Dependencies | Classification |
|---|---|---|---|---|---|---|---|
| NFR-SCAL-001 | **Pilot load profile.** The system SHALL support the pilot load with headroom. | Capacity test target: 10 stores, 5,000 SKUs, 200 concurrent users, 20 checkouts per minute with performance NFRs met. Not an adoption forecast. | Load test before pilot. | P0 | E4.2, RD-D02 | OD-018 | Derived |
| NFR-SCAL-002 | **Multiple independent stores.** Adding stores SHALL NOT require code or schema changes per store. | Creating a store requires no deployment. | Design review; test. | P0 | B5 | — | Derived |
| NFR-SCAL-003 | **Growth beyond pilot.** The design SHALL allow growth to the beta load without architectural change. | Provisional beta capacity target: 200 stores, 100,000 SKUs, 1,000 concurrent users; final workload confirmed before beta (OI-043). | Architecture review; load test before beta. | P1 | E4.1, RD-D02 | OI-043 | Conditional |
| NFR-SCAL-004 | **Order volume growth.** Order and movement history SHALL remain queryable within the performance targets as volume grows. | Historical queries evaluated with up to one million synthetic orders; workload confirmed before beta (OI-043). | Load test. | P1 | D1.7, RD-D02 | OI-043 | Conditional |
| NFR-SCAL-005 | **No premature distribution.** The architecture SHALL be a modular monolith (preliminary direction: Java 21, Spring Boot, PostgreSQL, React and TypeScript, S3-compatible storage, Redis where justified) and SHALL NOT introduce microservices without documented need and approval. | Architecture decision records justify any distributed component with measured need. | Architecture review. | P0 | AGENTS.md §5, RD-D03 | — | Derived |

## 7. Privacy and data protection (NFR-PRIV)

| ID | Requirement | Measurable acceptance condition | Measurement method | Priority | Source | Dependencies | Classification |
|---|---|---|---|---|---|---|---|
| NFR-PRIV-001 | **Data minimization.** Only data needed for a defined purpose SHALL be collected; each personal data field SHALL have a documented purpose. | DATA_REQUIREMENTS lists a purpose for every personal data element; no undocumented personal fields exist. | Data inventory review. | P0 | E3.5, SP-16 | — | Derived |
| NFR-PRIV-002 | **Store isolation of customer data.** Customer data SHALL be visible to a store only for that store's relationship with the customer. | Isolation tests for directory, orders, exports and analytics pass. | Automated tests. | P0 | B15, E3.5, RD-E06 | — | Derived |
| NFR-PRIV-003 | **Access restriction.** Sensitive data classes (verification, payment evidence, customer contact) SHALL be accessible only to the roles in DATA_REQUIREMENTS §3. | Authorization tests per class pass; administrator access audited. | Automated tests; audit review. | P0 | SP-10, SP-11, SP-12 | — | Derived |
| NFR-PRIV-004 | **Retention.** Each data category SHALL have an approved retention period enforced automatically. | Retention is configurable per category; provisional periods per FR-GOV-003; final periods approved after legal review before real paid orders (OI-008). | Automated tests. | P0 | E3.4, RD-E07 | OI-008 | Derived — pending OI-008 |
| NFR-PRIV-005 | **Deletion.** Deletion requests SHALL be completed within an approved period, preserving legally required records. | Proposed: completed within 30 days of a verified request (OI-008). | Request log. | P0 | E3.4, SP-18, RD-E07 | OI-008 | Derived — pending OI-008 |
| NFR-PRIV-006 | **Authorized exports.** Exports SHALL contain only the requesting store's data and be audited. | Export tests pass; audit event per export. | Automated tests. | P1 | E3.3, RD-E08 | — | Derived |
| NFR-PRIV-007 | **Sensitive data protection at rest.** Payment evidence, verification data and backups SHALL be encrypted at rest. | Storage configuration review confirms encryption. | Configuration review. | P0 | SP-11, SP-12 | — | Technical recommendation |
| NFR-PRIV-008 | **Legal dependency tracking.** Privacy requirements SHALL be updated when legal review concludes; until then the commercial safety gate blocks real paid orders. | FR-GOV-007 checklist includes privacy procedures (G-08) with evidence. | Gate checklist review. | P0 | RISK-036, RISK-037 | OI-008, OI-019 | Derived |

## 8. Maintainability (NFR-MAINT)

| ID | Requirement | Measurable acceptance condition | Measurement method | Priority | Source | Dependencies | Classification |
|---|---|---|---|---|---|---|---|
| NFR-MAINT-001 | **Modular organization.** The codebase SHALL be organized into modules matching the business domains of this document with explicit interfaces. | Architecture documentation maps each FR domain to a module. | Architecture review. | P0 | AGENTS.md §5 | — | Technical recommendation |
| NFR-MAINT-002 | **Documentation synchronization.** Requirement, rule or status changes SHALL update the affected documents in the same change. | Every merged change that alters behavior references updated documents. | Review checklist. | P0 | E5.1, AGENTS.md §11 | — | Derived |
| NFR-MAINT-003 | **Testability.** Every P0 and P1 functional requirement SHALL have automated tests for its acceptance conditions. | Traceability from FR to tests shows 100% of implemented P0/P1 FRs covered. | Test traceability report. | P0 | E5.5, AGENTS.md §9 | — | Derived |
| NFR-MAINT-004 | **Dependency management.** Dependencies SHALL be pinned, inventoried with licenses and updated on a schedule. | Lock files exist; license inventory exists. | CI checks. | P0 | E5.3 | — | Technical recommendation |
| NFR-MAINT-005 | **Configuration management.** Platform limits, deadlines, rate limits and feature flags SHALL be configuration, not code. | Changing any listed value requires no code change. | Tests. | P0 | E2.1–E2.5 | — | Derived |
| NFR-MAINT-006 | **Version control.** All code and documentation SHALL be version-controlled with Conventional Commits and no secrets. | Commit history follows the convention; secret scan clean. | Repository checks. | P0 | E5.5, E5.2-A1 | — | Derived |
| NFR-MAINT-007 | **Environment separation.** Local, staging and production SHALL be separate (Docker-based environments, GitHub Actions direction), each with its own credentials, database, object storage and Telegram bot configuration; production data SHALL NOT be used outside production without approved sanitization. | Environment review confirms separate data stores and secrets. | Review. | P0 | E5.4, RD-D11 | — | Derived |
| NFR-MAINT-008 | **Release approval and rollback.** Production releases SHALL pass release validation, require explicit approval and have a documented rollback procedure; Kubernetes is deferred. | Release checklist and rollback procedure exist and are used. | Process review. | P0 | RD-D11 | OI-034 | Derived |

## 9. Usability and accessibility (NFR-USE)

| ID | Requirement | Measurable acceptance condition | Measurement method | Priority | Source | Dependencies | Classification |
|---|---|---|---|---|---|---|---|
| NFR-USE-001 | **Seller onboarding simplicity.** A new seller SHALL be able to reach a publish-ready store within the KPI-002 target. | Seller onboarding time excluding verification review < 10 minutes (KPI-002), measured as median for pilot sellers. | Pilot measurement. | P0 | KPI-002 | — | Derived |
| NFR-USE-002 | **Mobile-first customer experience.** Customer flows SHALL be designed for phone screens. | Customer screens usable at 360 CSS px and wider without horizontal scrolling; reflow evaluated at narrower widths; touch target design goal 44 × 44 CSS px. | Design review; device testing. | P0 | B2, RD-D10, RD-D09 | — | Derived |
| NFR-USE-003 | **Bilingual completeness.** Both languages SHALL be complete for released features. | 0 untranslated interface strings in Khmer or English in a release build. | Automated string coverage check. | P0 | E4.5 | — | Derived |
| NFR-USE-004 | **Accessibility.** Core customer and seller flows SHALL meet an accessibility target. | WCAG 2.1 Level AA target for core workflows: contrast, keyboard navigation, visible focus, semantic elements, accessible form errors, alternative text, readable Khmer typography, status not conveyed by color alone. Designed in P0; verified before beta. No compliance claimed without verification. | Accessibility audit before beta. | P0 | BO-005, RD-D09 | OD-019 | Derived |
| NFR-USE-005 | **Understandable errors.** Error messages SHALL state the problem and next step in the user's language. | Review of all user-facing error messages finds none that are technical-only. | Content review. | P0 | E4.5 | — | Derived |
| NFR-USE-006 | **Telegram client compatibility.** The Mini App SHALL work on Telegram for Android, iOS and Desktop, and the dashboards SHALL work on Chrome, Safari, Edge and Firefox. | Core flows pass on each client in the supported version matrix (OI-037). | Manual and automated device testing. | P0 | RISK-012, RD-D10 | OI-037 | Derived |

## 10. Backup and disaster recovery (NFR-BDR)

| ID | Requirement | Measurable acceptance condition | Measurement method | Priority | Source | Dependencies | Classification |
|---|---|---|---|---|---|---|---|
| NFR-BDR-001 | **Backups.** Production data and stored files SHALL be backed up automatically and stored separately from the primary environment. | Daily full backups; hourly incremental backups or equivalent; 30-day retention; encrypted; stored in a separate location; database and essential files covered. | Backup job logs. | P0 | SP-19, RD-D06 | OD-020 | Derived |
| NFR-BDR-002 | **Restore validation.** Restores SHALL be tested before the pilot and periodically. | A full restore succeeds before pilot start and then monthly (OI-039). | Restore test record. | P0 | SP-19, RD-D06 | OD-020 | Derived |
| NFR-BDR-003 | **Recovery objectives.** Recovery point and time objectives SHALL be defined and met. | RPO ≤ 1 hour and RTO ≤ 4 hours, demonstrated by timed restore tests (OI-039). | Restore test timing. | P0 | SP-19, RD-D06 | OD-020 | Derived |
| NFR-BDR-004 | **Data integrity verification.** Restored data SHALL pass integrity checks before use. | After restore, inventory integrity check (FR-INV-022) and order count checks pass. | Restore test record. | P0 | BR-C015 | — | Derived |
| NFR-BDR-005 | **Incident response readiness.** An incident response procedure SHALL exist and be rehearsed before real paid orders (G-10). | Procedure documented; one tabletop exercise recorded before the pilot. | Gate checklist (FR-GOV-007). | P0 | G-10 | — | Derived |
| NFR-BDR-006 | **Post-recovery reconciliation.** After any restore, outstanding payments, orders, inventory and notification events SHALL be reconciled before normal processing resumes. | Restore runbook includes reconciliation steps; restore test record shows them executed. | Restore test record. | P0 | RD-D06 | OI-039 | Derived |

## 11. Observability (NFR-OBS)

| ID | Requirement | Measurable acceptance condition | Measurement method | Priority | Source | Dependencies | Classification |
|---|---|---|---|---|---|---|---|
| NFR-OBS-001 | **Structured logs.** Services SHALL emit structured logs with request correlation identifiers and without secrets or unnecessary personal data. | Logs are structured with correlation IDs and contain no passwords, tokens, payment evidence or unnecessary personal data. | Log review; automated redaction tests. | P0 | SP-16, SP-20, RD-D12 | IR-OPS-003 | Technical recommendation |
| NFR-OBS-002 | **Metrics.** The system SHALL record request rates, latencies, error rates and business counters (orders, verifications, notifications). | Metrics needed for KPI-007 and KPI-011 and the performance NFRs are available. | Dashboard review. | P0 | KPI-007, KPI-011 | IR-OPS-002 | Derived |
| NFR-OBS-003 | **Error monitoring.** Unhandled errors SHALL be captured with context and alert above a threshold. | Test error appears in error monitoring within 5 minutes. | Test. | P0 | KPI-011 | IR-OPS-002 | Technical recommendation |
| NFR-OBS-004 | **Security events.** Authentication failures, authorization refusals, identity validation failures and rate-limit events SHALL be logged as security events. | Each event class appears in logs in tests. | Automated tests. | P0 | SP-06 | — | Derived |
| NFR-OBS-005 | **Audit events.** Audit events SHALL be queryable by administrators (FR-ADMIN-010) and kept separate from operational logs. | Audit search returns events by store and date. | Test. | P0 | B14 | — | Derived |
| NFR-OBS-006 | **Notification delivery visibility.** Notification success, retries and failures SHALL be measurable per period. | Delivery rate for NFR-REL-004 can be computed from the delivery log. | Report. | P0 | D5.5 | — | Derived |
| NFR-OBS-007 | **Operational alerts.** Alerts SHALL notify the operations role for downtime, error spikes, backlog growth, backup failure and integrity mismatches. | Alerts fire in tests for downtime, error spikes, database health, inventory consistency mismatches, payment reconciliation backlog, notification backlog and backup failure. | Alert tests. | P0 | SP-19, RD-D12 | IR-OPS-002 | Derived |
| NFR-OBS-008 | **Health endpoints and correlation.** Each deployable component SHALL expose health endpoints and propagate correlation IDs across requests and background jobs. | Health checks and correlation IDs visible in staging. | Review. | P0 | RD-D12 | — | Derived |

## Product revision additions (Checkpoint L, 2026-12-19)

| ID | Requirement | Acceptance measure | Verification | Priority | Source | Open items | Classification |
|---|---|---|---|---|---|---|---|
| NFR-USE-007 | **Store setup effort.** A basic store (name, link, logo, one payment method, delivery or pickup) SHALL be set up with under 5 minutes of active interaction. | Median active time in moderated sessions; external review and legal waiting excluded | Usability test with pilot sellers | P0 | RD-L08 | Target to be confirmed | Design target (not measured) |
| NFR-USE-008 | **Simple product effort.** A simple product (photo, name, price, stock) SHALL be added in under 30 seconds of active interaction after the first product. | Median active time | Usability test; KPI events (FR-GOV-010) | P0 | RD-L08 | Target to be confirmed | Design target (not measured) |
| NFR-USE-009 | **Stock update effort.** A stock change SHALL take under 15 seconds of active interaction. | Median active time | Usability test | P0 | RD-L08 | Target to be confirmed | Design target (not measured) |
| NFR-USE-010 | **Sharing effort.** Sharing the store SHALL take 2–3 taps from the seller home or store screen. | Tap count | Design review and usability test | P0 | RD-L08 | — | Design target |
| NFR-USE-011 | **Checkout effort.** A returning customer SHALL complete checkout in under 2 minutes of active interaction. | Median active time | Usability test; KPI events | P0 | RD-L08 | Target to be confirmed | Design target (not measured) |
| NFR-SEC-021 | **Telegram seller sessions.** Seller Mini App sessions SHALL be created only from server-validated, fresh, non-replayed initData with an active seller link, SHALL be scoped to the Seller Mini App and SHALL never authorize administrator operations. | Automated tests for forged, stale, replayed, unlinked, revoked and cross-context requests | Automated security tests | P0 | RD-L01, RD-L02 | OI-029 | Derived |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-002 | Initial draft. |
| 1.1.0 | 2026-12-17 | TASK-003 | Updated for the 60 approved review decisions RD-A01 to RD-E15; changes listed in the [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md). |
| 1.2.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions RD-F01 to RD-F08 and audit remediation (PROMPT-003.1); changes listed in the [Review Resolution Matrix §8](REVIEW_RESOLUTION_MATRIX.md#8-task-004-changes). |
| 1.3.0 | 2026-12-19 | TASK-011 | NFR-USE-007 to NFR-USE-011 (design targets) and NFR-SEC-021 (Telegram seller sessions), Checkpoint L. |
