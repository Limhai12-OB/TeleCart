# TeleCart — Administration Dashboard UX Specification

| Attribute | Value |
|---|---|
| Document ID | PDS-010 |
| Version | 1.2.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-23 |
| Purpose | Specify the screens of the Administration dashboard using the PROMPT-004 §20 screen standard. |
| Related documents | [Product Design Index](PRODUCT_DESIGN_INDEX.md), [SRS](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Workflow Index](../02-workflows/WORKFLOW_INDEX.md), [State Machines](../02-workflows/STATE_MACHINES.md) |
| Source references | Screen Inventory; requirements per screen |

---

> **Design status.** Everything in this document is a proposal pending product owner design review. Visual values, Khmer text and layouts are not approved and have not been usability-tested.

## 1. Scope

Administration dashboard. Every sensitive screen lists permissions, data visibility, audit, confirmation, reason capture and safeguards.

States use shared patterns: loading PAT-04, empty PAT-06, error PAT-02/PAT-03, success PAT-07, disabled PAT-15, unauthorized PAT-22, offline PAT-23, duplicate submission PAT-19, session expiry PAT-21, sensitive actions PAT-26 ([Interaction and State Patterns](INTERACTION_AND_STATE_PATTERNS.md)). Localization follows [Localization and Content Guidelines](LOCALIZATION_AND_CONTENT_GUIDELINES.md).

## 2. Screens

### SCR-ADM-001 — Administrator sign-in

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Sign in with credentials and MFA |
| 2 | User and permissions | Administrator |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-OTP, CMP-PWD → actions |
| 5 | Primary action | Sign in |
| 6 | Secondary actions | — |
| 7–8 | Form fields and validation | Credentials; MFA code |
| 9 | Required data | — |
| 10 | Business constraints | No public registration; MFA mandatory |
| 11 | Navigation | Entry: Admin URL. Related: SCR-ADM-002, SCR-ADM-003 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Generic failure; throttling |
| 15 | Success | PAT-07; result of 'Sign in' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ADMIN-013, NFR-SEC-015 |
| 23 | Workflows | WF-13 |
| 24 | Acceptance criteria | PAC-ADMIN-001 |
| 25 | Unresolved dependencies | — |
| Sensitive-action controls | Permission: Administrator. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-ADM-002 — MFA enrolment

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Enrol an authenticator application on first sign-in |
| 2 | User and permissions | Newly provisioned administrator |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-OTP, CMP-QRPANEL, CMP-SIDENAV → actions |
| 5 | Primary action | Confirm enrolment |
| 6 | Secondary actions | — |
| 7–8 | Form fields and validation | Code required |
| 9 | Required data | Enrolment secret (shown once) |
| 10 | Business constraints | Cannot be skipped |
| 11 | Navigation | Entry: First sign-in. Related: SCR-ADM-003 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Wrong code |
| 15 | Success | PAT-07; result of 'Confirm enrolment' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-OTP…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ADMIN-013 |
| 23 | Workflows | WF-11, WF-13 |
| 24 | Acceptance criteria | PAC-ADMIN-001 |
| 25 | Unresolved dependencies | — |
| Sensitive-action controls | Permission: Newly provisioned administrator. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-ADM-003 — Operations overview

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Show queues and operational indicators |
| 2 | User and permissions | Administrator |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BREAD, CMP-ICONBTN, CMP-LISTITEM, CMP-METRIC, CMP-SIDENAV → actions |
| 5 | Primary action | Open queue |
| 6 | Secondary actions | — |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Queue counts, alerts |
| 10 | Business constraints | No personal data on the overview |
| 11 | Navigation | Entry: Sign-in. Related: SCR-ADM-004, SCR-ADM-009, SCR-ADM-011, SCR-ADM-017 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Open queue' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BREAD, CMP-ICONBTN, CMP-LISTITEM…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ADMIN-012 |
| 23 | Workflows | WF-11 |
| 24 | Acceptance criteria | Requirement acceptance conditions |
| 25 | Unresolved dependencies | — |
| Sensitive-action controls | Permission: Administrator. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-ADM-004 — Seller verification queue

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | List pending verification submissions |
| 2 | User and permissions | Administrator |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-TABLE → actions |
| 5 | Primary action | Open submission |
| 6 | Secondary actions | Filter |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Submissions |
| 10 | Business constraints | — |
| 11 | Navigation | Entry: Overview. Related: SCR-ADM-005 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Queue empty |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Open submission' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-FILTER, CMP-ICONBTN, CMP-PAGE…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ADMIN-001 |
| 23 | Workflows | WF-01, WF-11 |
| 24 | Acceptance criteria | Requirement acceptance conditions |
| 25 | Unresolved dependencies | — |
| Sensitive-action controls | Permission: Administrator. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-ADM-005 — Verification review

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Review a submission and approve or reject with reason |
| 2 | User and permissions | Administrator; recent MFA |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-CARD, CMP-CHECKLIST, CMP-ICONBTN, CMP-REASON → actions |
| 5 | Primary action | Approve |
| 6 | Secondary actions | Reject with reason |
| 7–8 | Form fields and validation | Reason required for rejection |
| 9 | Required data | Submission details (minimized) |
| 10 | Business constraints | Verification is not legal identity; decisions audited |
| 11 | Navigation | Entry: Queue. Related: SCR-ADM-006 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | MFA re-authentication required |
| 15 | Success | PAT-07; result of 'Approve' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-CARD, CMP-CHECKLIST…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ONB-004, FR-ONB-005, FR-ONB-010, FR-ADMIN-015 |
| 23 | Workflows | WF-01, WF-11 |
| 24 | Acceptance criteria | PAC-ADMIN-002, PAC-ONB-002, PAC-ONB-004 |
| 25 | Unresolved dependencies | OI-004 |
| Sensitive-action controls | Permission: Administrator; recent MFA. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-ADM-006 — Seller details

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Show seller status and history; restrict, lock down or reinstate |
| 2 | User and permissions | Administrator; recent MFA for actions |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-CARD, CMP-DIALOG, CMP-ICONBTN → actions |
| 5 | Primary action | Restrict / lock down / reinstate |
| 6 | Secondary actions | View stores |
| 7–8 | Form fields and validation | Reason required |
| 9 | Required data | Seller account, stores, history |
| 10 | Business constraints | Lockdown revokes sessions; reinstatement after recorded procedure |
| 11 | Navigation | Entry: Queues; search. Related: SCR-ADM-008 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Restrict / lock down / reinstate' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-CARD…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ADMIN-002, FR-AUTH-010, FR-ADMIN-019 |
| 23 | Workflows | WF-11 |
| 24 | Acceptance criteria | PAC-ADMIN-003, PAC-ADMIN-004, PAC-ORD-003 |
| 25 | Unresolved dependencies | — |
| Sensitive-action controls | Permission: Administrator; recent MFA for actions. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-ADM-007 — Store oversight list

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Search and filter stores by state |
| 2 | User and permissions | Administrator |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-SRCH → actions |
| 5 | Primary action | Open store |
| 6 | Secondary actions | Filter by state |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Stores |
| 10 | Business constraints | — |
| 11 | Navigation | Entry: Navigation. Related: SCR-ADM-008 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No results |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Open store' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-FILTER, CMP-ICONBTN, CMP-PAGE…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ADMIN-003 |
| 23 | Workflows | WF-11 |
| 24 | Acceptance criteria | Requirement acceptance conditions |
| 25 | Unresolved dependencies | — |
| Sensitive-action controls | Permission: Administrator. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-ADM-008 — Store details

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Suspend, reinstate to Published or restore to Paused |
| 2 | User and permissions | Administrator; recent MFA for actions |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-CARD, CMP-DIALOG, CMP-ICONBTN → actions |
| 5 | Primary action | Suspend / reinstate / restore to Paused |
| 6 | Secondary actions | View audit |
| 7–8 | Form fields and validation | Reason required |
| 9 | Required data | Store profile, state, obligations summary |
| 10 | Business constraints | Customer data not shown here |
| 11 | Navigation | Entry: Store list; complaint. Related: SCR-ADM-010, SCR-ADM-015 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Suspend / reinstate / restore to Paused' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-CARD…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ADMIN-003, FR-ADMIN-005, FR-STORE-013 |
| 23 | Workflows | WF-02, WF-11 |
| 24 | Acceptance criteria | PAC-STORE-006, PAC-STORE-009 |
| 25 | Unresolved dependencies | — |
| Sensitive-action controls | Permission: Administrator; recent MFA for actions. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-ADM-009 — Payment configuration review

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Review suspicious payment configuration changes |
| 2 | User and permissions | Administrator; recent MFA |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-CARD, CMP-ICONBTN, CMP-REASON, CMP-SIDENAV → actions |
| 5 | Primary action | Verify change |
| 6 | Secondary actions | Keep methods disabled; revert |
| 7–8 | Form fields and validation | Reason required |
| 9 | Required data | Flagged changes with masked account details |
| 10 | Business constraints | Only affected online methods disabled; cash methods stay available if eligible |
| 11 | Navigation | Entry: Overview. Related: SCR-ADM-008 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No flagged changes |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Verify change' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-CARD, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-PAY-031 |
| 23 | Workflows | WF-07, WF-11 |
| 24 | Acceptance criteria | PAC-ADMIN-009, PAC-PAY-021 |
| 25 | Unresolved dependencies | OI-028 |
| Sensitive-action controls | Permission: Administrator; recent MFA. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-ADM-010 — Product moderation

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Review reported listings and take moderation action |
| 2 | User and permissions | Administrator |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-CARD, CMP-ICONBTN, CMP-REASON, CMP-SIDENAV → actions |
| 5 | Primary action | Hide listing |
| 6 | Secondary actions | Restrict seller; dismiss report |
| 7–8 | Form fields and validation | Reason required |
| 9 | Required data | Listings, reports |
| 10 | Business constraints | Prohibited-products policy pending legal review (OI-011) |
| 11 | Navigation | Entry: Overview; complaint. Related: SCR-ADM-012 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No reports |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Hide listing' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-CARD, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ADMIN-006, FR-ADMIN-018, FR-CAT-017 |
| 23 | Workflows | WF-11 |
| 24 | Acceptance criteria | PAC-ADMIN-005 |
| 25 | Unresolved dependencies | OI-011 |
| Sensitive-action controls | Permission: Administrator. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-ADM-011 — Complaints and disputes

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | List complaint and dispute cases with acknowledgment targets |
| 2 | User and permissions | Administrator |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-BADGE, CMP-BREAD, CMP-COUNTDOWN, CMP-FILTER, CMP-ICONBTN, CMP-SIDENAV → actions |
| 5 | Primary action | Open case |
| 6 | Secondary actions | Filter by severity |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Cases |
| 10 | Business constraints | Acknowledgment targets are not resolution guarantees |
| 11 | Navigation | Entry: Overview. Related: SCR-ADM-012 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No open cases |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Open case' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-BADGE, CMP-BREAD, CMP-COUNTDOWN, CMP-FILTER…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ADMIN-007, FR-RET-017, FR-RET-020, FR-RET-022 |
| 23 | Workflows | WF-09, WF-11 |
| 24 | Acceptance criteria | PAC-ADMIN-006, PAC-RET-010, PAC-RET-012 |
| 25 | Unresolved dependencies | OI-041, OI-046 |
| Sensitive-action controls | Permission: Administrator. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-ADM-012 — Case detail

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Investigate a complaint or dispute and record actions and resolution |
| 2 | User and permissions | Administrator; case-based access |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-AUDIT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-REASON, CMP-SIDENAV → actions |
| 5 | Primary action | Record resolution |
| 6 | Secondary actions | Escalate; place legal hold |
| 7–8 | Form fields and validation | Resolution note required |
| 9 | Required data | Case, linked order (minimized) |
| 10 | Business constraints | Dispute closure recorded separately from refund completion |
| 11 | Navigation | Entry: Case list. Related: SCR-ADM-013 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Record resolution' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-AUDIT, CMP-BREAD, CMP-BTN, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ADMIN-007, FR-ADMIN-016, FR-RET-022, FR-GOV-008 |
| 23 | Workflows | WF-09, WF-11 |
| 24 | Acceptance criteria | PAC-ADMIN-006, PAC-ADMIN-007, PAC-GOV-003, PAC-RET-012 |
| 25 | Unresolved dependencies | OI-046 |
| Sensitive-action controls | Permission: Administrator; case-based access. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-ADM-013 — Support data access

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Look up an order or customer for a case |
| 2 | User and permissions | Administrator; case reference required |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BREAD, CMP-CARD, CMP-ICONBTN, CMP-INPUT, CMP-SIDENAV → actions |
| 5 | Primary action | Look up |
| 6 | Secondary actions | — |
| 7–8 | Form fields and validation | Case reference and purpose required |
| 9 | Required data | Order or customer data (case-scoped) |
| 10 | Business constraints | Every access audited |
| 11 | Navigation | Entry: Case detail. Related: SCR-ADM-012 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | No case reference: refused |
| 15 | Success | PAT-07; result of 'Look up' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BREAD, CMP-CARD, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ADMIN-004, FR-ADMIN-011, FR-ADMIN-016 |
| 23 | Workflows | WF-11 |
| 24 | Acceptance criteria | PAC-ADMIN-007 |
| 25 | Unresolved dependencies | — |
| Sensitive-action controls | Permission: Administrator; case reference required. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-ADM-014 — Test order audit

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Review test orders across stores (read-only) |
| 2 | User and permissions | Administrator |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-BANNER, CMP-BREAD, CMP-FILTER, CMP-ICONBTN, CMP-SIDENAV, CMP-TABLE → actions |
| 5 | Primary action | Open |
| 6 | Secondary actions | Filter by store |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Test orders |
| 10 | Business constraints | Read-only audit |
| 11 | Navigation | Entry: Navigation. Related: SCR-ADM-015 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No test orders |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Open' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-BANNER, CMP-BREAD, CMP-FILTER, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-GOV-005, FR-ORDER-019 |
| 23 | Workflows | WF-11 |
| 24 | Acceptance criteria | PAC-GOV-005, PAC-GOV-006 |
| 25 | Unresolved dependencies | — (mechanism proposed in TEST_ORDER_ARCHITECTURE, OI-048; pending review) |
| Sensitive-action controls | Permission: Administrator. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-ADM-015 — Audit log

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Search immutable audit events |
| 2 | User and permissions | Administrator |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-AUDIT, CMP-BREAD, CMP-DATE, CMP-FILTER, CMP-ICONBTN, CMP-PAGE → actions |
| 5 | Primary action | Search |
| 6 | Secondary actions | Export (proposed) |
| 7–8 | Form fields and validation | Date range |
| 9 | Required data | Audit events |
| 10 | Business constraints | Read-only; immutable |
| 11 | Navigation | Entry: Navigation; detail screens. Related: — |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No events |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Search' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-AUDIT, CMP-BREAD, CMP-DATE, CMP-FILTER…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ADMIN-010, FR-GOV-001, FR-GOV-002 |
| 23 | Workflows | WF-11 |
| 24 | Acceptance criteria | PAC-GOV-001, PAC-PAY-012 |
| 25 | Unresolved dependencies | — |
| Sensitive-action controls | Permission: Administrator. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-ADM-016 — Platform settings and limits

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Configure limits, deadline bounds and per-seller exceptions |
| 2 | User and permissions | Administrator; recent MFA |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-NUM, CMP-REASON, CMP-SIDENAV → actions |
| 5 | Primary action | Save |
| 6 | Secondary actions | Grant exception |
| 7–8 | Form fields and validation | Values within allowed ranges; reason for exceptions |
| 9 | Required data | Settings |
| 10 | Business constraints | Reducing limits never deletes resources |
| 11 | Navigation | Entry: Navigation. Related: SCR-ADM-006 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Invalid range |
| 15 | Success | PAT-07; result of 'Save' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-NUM…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ADMIN-008, FR-ADMIN-009, FR-ADMIN-017, FR-PLAN-001 to FR-PLAN-006 |
| 23 | Workflows | WF-11 |
| 24 | Acceptance criteria | PAC-ADMIN-008, PAC-CAT-002, PAC-PLAN-001, PAC-PLAN-002 |
| 25 | Unresolved dependencies | — (VF-12 resolved by RD-G07) |
| Sensitive-action controls | Permission: Administrator; recent MFA. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-ADM-017 — Operational health

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Show availability, error, backlog, reconciliation and backup indicators |
| 2 | User and permissions | Administrator; operations role |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BREAD, CMP-CHART, CMP-ICONBTN, CMP-METRIC, CMP-SIDENAV → actions |
| 5 | Primary action | — |
| 6 | Secondary actions | Open monitoring tool |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Monitoring summary |
| 10 | Business constraints | Summary only; detailed tooling external (OI-035) |
| 11 | Navigation | Entry: Overview. Related: — |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of '—' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BREAD, CMP-CHART, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ADMIN-012, NFR-OBS-002, NFR-OBS-007 |
| 23 | Workflows | WF-12 |
| 24 | Acceptance criteria | PAC-OPS-002 |
| 25 | Unresolved dependencies | OI-035 |
| Sensitive-action controls | Permission: Administrator; operations role. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-ADM-018 — Release gate checklist

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Record evidence and product owner approval per gate |
| 2 | User and permissions | Administrator; product owner approves |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-BADGE, CMP-BREAD, CMP-CHECKLIST, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP → actions |
| 5 | Primary action | Record evidence |
| 6 | Secondary actions | — |
| 7–8 | Form fields and validation | Evidence reference required |
| 9 | Required data | Gate criteria |
| 10 | Business constraints | No gate passes without evidence and approval |
| 11 | Navigation | Entry: Navigation. Related: — |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Record evidence' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-BADGE, CMP-BREAD, CMP-CHECKLIST, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-GOV-007, FR-GOV-009 |
| 23 | Workflows | WF-11 |
| 24 | Acceptance criteria | PAC-GOV-004 |
| 25 | Unresolved dependencies | — |
| Sensitive-action controls | Permission: Administrator; product owner approves. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-ADM-019 — Administrator accounts

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Provision administrators and manage MFA resets |
| 2 | User and permissions | Administrator; recent MFA |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-REASON, CMP-SIDENAV → actions |
| 5 | Primary action | Provision administrator |
| 6 | Secondary actions | Disable account |
| 7–8 | Form fields and validation | Individual identity required |
| 9 | Required data | Administrator list |
| 10 | Business constraints | No shared accounts |
| 11 | Navigation | Entry: Navigation. Related: SCR-ADM-002 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Provision administrator' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ADMIN-013, FR-ADMIN-015 |
| 23 | Workflows | WF-11 |
| 24 | Acceptance criteria | PAC-ADMIN-001, PAC-ADMIN-002 |
| 25 | Unresolved dependencies | — |
| Sensitive-action controls | Permission: Administrator; recent MFA. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-ADM-020 — Legal holds and deletion requests

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Place and lift holds; process deletion requests |
| 2 | User and permissions | Administrator; recent MFA |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-REASON, CMP-SIDENAV, CMP-TABLE → actions |
| 5 | Primary action | Process request |
| 6 | Secondary actions | Place hold; lift hold |
| 7–8 | Form fields and validation | Reason required |
| 9 | Required data | Holds; requests with blocking obligations |
| 10 | Business constraints | Deletion waits for open obligations; holds block deletion |
| 11 | Navigation | Entry: Navigation; case detail. Related: SCR-ADM-012 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No requests |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Process request' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-REASON…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-GOV-003, FR-GOV-004, FR-GOV-008, FR-CUST-005 |
| 23 | Workflows | WF-11 |
| 24 | Acceptance criteria | PAC-GOV-002, PAC-GOV-003 |
| 25 | Unresolved dependencies | OI-008 |
| Sensitive-action controls | Permission: Administrator; recent MFA. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-ADM-021 — Ownership transfer review

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Approve or reject store transfers |
| 2 | User and permissions | Administrator; recent MFA |
| 3 | Layout regions | Header (environment, administrator, sign-out) → side navigation → content; case and audit panels |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-CARD, CMP-CHECKLIST, CMP-ICONBTN, CMP-REASON → actions |
| 5 | Primary action | Approve |
| 6 | Secondary actions | Reject |
| 7–8 | Form fields and validation | Reason required |
| 9 | Required data | Transfer request, obligations |
| 10 | Business constraints | Obligations resolved; both parties verified |
| 11 | Navigation | Entry: Overview. Related: SCR-ADM-008 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No requests |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Approve' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Desktop-first but usable at bp.md; tables become stacked cards below bp.md |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-CARD, CMP-CHECKLIST…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ADMIN-014, FR-STORE-016 |
| 23 | Workflows | WF-02, WF-11 |
| 24 | Acceptance criteria | PAC-STORE-008 |
| 25 | Unresolved dependencies | OI-005 |
| Sensitive-action controls | Permission: Administrator; recent MFA. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

## PROMPT-014B.3 addition: platform policies (RD-P01, design only)

Screen group for the administration milestone; not built.

| Screen | Content | Rules |
|---|---|---|
| Platform policies — list | Policy code, version in force, drafts, effective date, synthetic flag | Platform administrators only |
| Draft editor | Title and body in Khmer and English side by side; reason for the change; effective date | Author cannot approve their own draft |
| Review and approve | Difference from the version in force; author; reason; approve or return with comment | Different administrator; MFA and recent re-authentication; audited |
| Publish | Effective version and time; notice that stores must accept again | Published versions are read-only |
| History | Every version with author, reviewer, approval time and reason | Read-only |

Legal approval of the content (OI-019, FR-ADMIN-022) is a separate step and gate.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial draft. |
| 1.1.0 | 2026-12-17 | TASK-005 | Checkpoint G reconciliation: SCR-ADM-014, SCR-ADM-016. |
| 1.2.0 | 2026-12-23 | TASK-014B.3 | Platform policy administration screens (RD-P01, design only). |
