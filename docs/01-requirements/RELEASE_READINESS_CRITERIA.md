# TeleCart — Release Readiness Criteria

| Attribute | Value |
|---|---|
| Document ID | RRC-001 |
| Version | 1.3.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-19 |
| Purpose | Define the evidence and approvals required at each release gate. |
| Scope | Gates 1 to 4. Commercial launch does not require P2 features (RD-E14). |
| Related documents | [Product Scope](../00-discovery/PRODUCT_SCOPE.md), [MVP Roadmap](../00-discovery/MVP_ROADMAP.md), [Acceptance Criteria](../02-workflows/ACCEPTANCE_CRITERIA.md), [Risks and Assumptions](../00-discovery/RISKS_AND_ASSUMPTIONS.md) |
| Source references | RD-E14, RD-E11, RD-E12, E4.1, G-01 to G-10 |

---

## 1. Rules

1. Every criterion needs documented evidence and the gate needs explicit product owner approval (RD-E14).
2. **No gate has been passed.** No implementation evidence exists.
3. No unresolved critical security, financial integrity or tenant isolation defect may be accepted for real transactions.
4. Dedicated P1 interfaces are not required at Gate 2 where safe, approved P0 operational handling exists.

## 2. Gate 1 — Internal development readiness

*When:* Before implementation starts.

| ID | Criterion | Evidence required | Current status |
|---|---|---|---|
| RG1-01 | Consistent requirements baseline | Requirements Validation §8 shows no open critical contradiction | Not passed — pending product owner review |
| RG1-02 | Approved business direction | Requirements Decision Register (78 decisions incl. Checkpoint G) | Business direction approved; documentation review pending |
| RG1-03 | Traceable workflows | Traceability Matrix §9 | Not passed — pending review |
| RG1-04 | Identified architecture dependencies | OI register: items blocking architecture; [Technical Design Validation](../04-technical-design/TECHNICAL_DESIGN_VALIDATION.md); unresolved decision register (TD-004 §2) | Identified; technical design drafted (TASK-005); not approved |
| RG1-05 | Defined acceptance criteria | ACCEPTANCE_CRITERIA (PAC) | Defined; pending review |
| RG1-06 | Product owner documentation review | Product owner approval record | Not passed |
| RG1-07 | Technical design review | Technical owner and product owner approval of TD-001 to TD-030 and IMP-001 to IMP-006 (ADRs, test-order architecture, hosting topology) | Not passed — drafted in TASK-005, pending review |

## 3. Gate 2 — P0 private pilot readiness

*When:* Before any real paid order.

| ID | Criterion | Evidence required | Current status |
|---|---|---|---|
| RG2-01 | Core commercial workflows operational | Executed acceptance tests for P0 PACs | Not passed |
| RG2-02 | Inventory concurrency verified | PAC-INV-001, E2E-010, E2E-011 | Not passed |
| RG2-03 | Payment verification and reconciliation verified | PAC-PAY-003 to PAC-PAY-012 | Not passed |
| RG2-04 | Tenant isolation verified | PAC-SEC-001 to PAC-SEC-004; KPI-010 | Not passed |
| RG2-05 | Authentication and authorization verified | PAC-AUTH-*, PAC-ADMIN-001, PAC-ADMIN-002 | Not passed |
| RG2-06 | Cancellation and refund handling operational (P0 operational handling acceptable where P1 interfaces are pending) | PAC-RET-001 to PAC-RET-010 | Not passed |
| RG2-07 | Return and failed-delivery handling operational | PAC-FUL-005, PAC-FUL-006, PAC-INV-007 | Not passed |
| RG2-08 | Applicable legal and privacy requirements resolved | OI-008, OI-017, OI-019, OI-021, OI-032 closed | Not passed — legal review not engaged |
| RG2-09 | Prohibited-products policy approved | OI-011 closed | Not passed |
| RG2-10 | Support arrangements operational | OI-041 closed; support runbook | Not passed |
| RG2-11 | Backup restoration demonstrated | OI-039 closed; restore record | Not passed |
| RG2-12 | No unresolved critical security, financial integrity or tenant isolation defect | Defect register | Not passed |
| RG2-13 | Commercial safety items G-01 to G-10 evidenced | FR-GOV-007 checklist | Not passed |
| RG2-14 | Explicit product owner approval | Approval record | Not passed |
| RG2-15 | Test order isolation verified (RD-F04) | PAC-GOV-006, E2E-081 | Not passed |

## 4. Gate 3 — P1 public beta readiness

*When:* Before public beta.

| ID | Criterion | Evidence required | Current status |
|---|---|---|---|
| RG3-01 | Private pilot evaluated | End-of-pilot evaluation (RD-E12) | Not passed |
| RG3-02 | Critical pilot defects resolved | Defect register | Not passed |
| RG3-03 | Complete MVP scope verified | P1 PACs executed | Not passed |
| RG3-04 | Accessibility verified | PAC-LOC-004 | Not passed |
| RG3-05 | Supported client compatibility verified | PAC-LOC-005; OI-037 | Not passed |
| RG3-06 | Beta capacity verified | PAC-PERF-006; OI-043 | Not passed |
| RG3-07 | Support capacity confirmed | OI-041 | Not passed |
| RG3-08 | Privacy conditions for enabled features resolved | OI-042 (customer export) and others as applicable | Not passed |
| RG3-09 | Explicit product owner approval | Approval record | Not passed |

## 5. Gate 4 — Commercial launch readiness

*When:* Before commercial launch.

| ID | Criterion | Evidence required | Current status |
|---|---|---|---|
| RG4-01 | Commercial and legal readiness | Legal review complete | Not passed |
| RG4-02 | Validated production infrastructure | Architecture and operations evidence | Not passed |
| RG4-03 | Assigned operational responsibilities | Operations roster | Not passed |
| RG4-04 | Monitoring and incident response readiness | PAC-OPS-002; incident drill | Not passed |
| RG4-05 | Production recovery readiness | PAC-OPS-003 in production | Not passed |
| RG4-06 | Approved pricing if monetization is enabled | OI-045 | Not applicable unless monetization is enabled |
| RG4-07 | Explicit product owner release approval | Approval record | Not passed |

## Release 1.0 additions (Checkpoint L, 2026-12-19)

| ID | Criterion | Evidence |
|---|---|---|
| RR-L01 | Telegram seller sessions pass NFR-SEC-021 security tests | Automated test report |
| RR-L02 | Every ordinary seller operation is available in the Seller Mini App (FR-STORE-025) | Acceptance suite and manual walk-through on Telegram Android, iOS, Desktop |
| RR-L03 | Product moderation, business profile review and dual-approval legal records implemented and verified (OI-070, FR-ADMIN-020 to 022) | Acceptance tests |
| RR-L04 | Legal approval of disclosures recorded from an actual legal review (OI-019); never from technical structure alone | Legal record and dual approval audit |
| RR-L05 | Usability design targets NFR-USE-007 to NFR-USE-011 measured with pilot sellers; results reported as measured | Usability study report |
| RR-L06 | Native Khmer review completed (RD-K07) | Review record |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial gate definitions. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
| 1.2.0 | 2026-12-17 | TASK-005 | RG1-07 technical design review added; RG1-02 and RG1-04 evidence updated for TASK-005. No gate passed. |
| 1.3.0 | 2026-12-19 | TASK-011 | Release 1.0 readiness additions (Checkpoint L). |
