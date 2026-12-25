# TeleCart — Requirements Decision Register

| Attribute | Value |
|---|---|
| Document ID | RDR-001 |
| Version | 1.16.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-25 |
| Purpose | Record the 78 product owner review decisions (60 approved in PROMPT-003, 8 in PROMPT-004, 10 in PROMPT-005) and their effect on requirements. |
| Scope | Review decisions RD-A01 to RD-G10. Original discovery decisions (A1–E5.5) remain in Business Decisions and are not renumbered. |
| Related documents | [Business Decisions](../00-discovery/BUSINESS_DECISIONS.md), [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |
| Source references | PROMPT-003 §5 (Checkpoints A–E, 60 items); PROMPT-004 §5 (Checkpoint F, 8 items); PROMPT-005 §5 (Checkpoint G, 10 items) |

---

## 1. Status vocabulary

| Status | Meaning |
|---|---|
| Approved | Approved by the product owner as written. |
| Approved with modification | Approved and explicitly modifies an earlier confirmed decision (the earlier wording is preserved as superseded). |
| Approved conditionally | Business direction approved; part of it depends on an external validation, legal review or measurement that is still open. The open part is named under *External dependencies*. |
| Superseded | Earlier wording replaced by a later approved decision. Shown in the *Superseded wording* field. |
| Deferred | Approved for a later release (P2). |
| Proposed technical detail | A detailed value or mechanism written by the requirements author, not approved by the product owner. |
| External validation pending | Depends on a provider, Telegram, legal or test result that has not been obtained. |

Approval source: Checkpoints A–E approved by the product owner in PROMPT-003 (TASK-003); Checkpoint F approved in PROMPT-004 (TASK-004); Checkpoint G approved in PROMPT-005 (TASK-005); all 2026-12-17.

Provisional performance, operational and retention values are **targets**, not measured results. None has been measured.

## 2. Summary

| Checkpoint | Records |
|---|---|
| Checkpoint A — Order, payment, inventory and fulfillment | 10 |
| Checkpoint B — Authentication, security and store lifecycle | 12 |
| Checkpoint C — Catalog, pricing and seller operations | 10 |
| Checkpoint D — Performance, infrastructure and accessibility | 13 |
| Checkpoint E — Commercial governance, privacy and release readiness | 15 |
| Checkpoint F — Audit remediation decisions (PROMPT-004) | 8 |
| Checkpoint G — Open decision and finding resolution (PROMPT-005) | 10 |
| **Total** | **78** |

| Status | Records |
|---|---|
| Approved | 59 |
| Approved conditionally | 18 |
| Approved with modification | 1 |

The only approved modification of an earlier decision is RD-B01, which supersedes the seller login methods in B1.

## 3. Checkpoint A — Order, payment, inventory and fulfillment

### RD-A01 — Expired seller confirmation

| Field | Value |
|---|---|
| Checkpoint | A |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | D1.5, C2.3 |
| Affected open decisions | — |
| Affected open issues | OI-002 |
| Affected requirements | DR-016, FR-INV-006, FR-ORDER-008 |
| Affected business rules | BR-D025 |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-INV-002, PAC-ORD-004; scenarios E2E-015, E2E-019 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Orders that exceed the seller confirmation deadline expire automatically. Eligible reservations are released atomically and both parties are notified where messaging permissions allow. Default deadline 24 hours, configurable within administrator-approved bounds.

### RD-A02 — Expired online payment

| Field | Value |
|---|---|
| Checkpoint | A |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | D2.5, D2.6, C2.3 |
| Affected open decisions | — |
| Affected open issues | OI-003 |
| Affected requirements | BREQ-018, DR-013, DR-016, DR-020, FR-FUL-007, FR-INV-007, FR-ORDER-010, FR-ORDER-018, FR-PAY-007, FR-PAY-015, FR-PAY-016, FR-PAY-027, FR-PAY-028, FR-PAY-030, NFR-REL-005 |
| Affected business rules | BR-D010 |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-FUL-002, PAC-ORD-005, PAC-ORD-006, PAC-PAY-007, PAC-PAY-008, PAC-PAY-009, PAC-PAY-010, PAC-PAY-011, PAC-PAY-012, PAC-PAY-020; scenarios E2E-003, E2E-020, E2E-021, E2E-022, E2E-025, E2E-026, E2E-027, E2E-078 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Default online payment deadline 30 minutes after seller confirmation. On expiry: normal fulfillment is prevented; a controlled reconciliation workflow starts; up to 24 hours are allowed for reconciliation; reservations are preserved while payment status is uncertain; stock is released only when reconciliation rules permit; late payments are handled explicitly; screenshots are never automatically treated as verified; expired orders are never silently reactivated; unresolved evidence at the end of the window is escalated for controlled resolution, not discarded.

### RD-A03 — Failed delivery

| Field | Value |
|---|---|
| Checkpoint | A |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | D3.4, C2.4 |
| Affected open decisions | — |
| Affected open issues | OI-009 |
| Affected requirements | BREQ-020, DR-022, FR-FUL-006, FR-FUL-012, FR-FUL-016, FR-FUL-017, FR-FUL-018, FR-INV-021, FR-INV-024 |
| Affected business rules | BR-C012 |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-FUL-003, PAC-FUL-005, PAC-FUL-006, PAC-FUL-007, PAC-INV-007; scenarios E2E-007, E2E-017, E2E-018, E2E-080 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** A separate failed-delivery workflow covers failed delivery, customer refusal and undelivered goods. Returned physical goods are inspected before being restored to sellable stock.

### RD-A04 — Missing physical stock

| Field | Value |
|---|---|
| Checkpoint | A |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | D1.6, C2.8 |
| Affected open decisions | — |
| Affected open issues | OI-025 |
| Affected requirements | BREQ-007, FR-INV-006, FR-INV-023, FR-ORDER-017 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-INV-002, PAC-INV-006; scenarios E2E-013, E2E-015 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** If stock is found missing after acceptance: cancel the affected order, record the reason, release eligible reservations, record an authorized inventory correction, start seller-managed refund handling if payment was received, and notify the parties. Partial fulfillment remains outside the MVP.

### RD-A05 — Cash collection

| Field | Value |
|---|---|
| Checkpoint | A |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | D2.1 |
| Affected open decisions | — |
| Affected open issues | OI-022 |
| Affected requirements | BREQ-020, DR-020, FR-ORDER-015, FR-PAY-018 |
| Affected business rules | BR-D012 |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-PAY-014; scenarios E2E-002, E2E-004, E2E-005 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** A cash-on-delivery or cash-on-pickup order is not completed until both payment collection and fulfillment are recorded. Actor, amount, currency, timestamp and order reference are recorded.

### RD-A06 — Inventory adjustment conflict

| Field | Value |
|---|---|
| Checkpoint | A |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | C2.1, C2.8 |
| Affected open decisions | — |
| Affected open issues | OI-023 |
| Affected requirements | BREQ-007, FR-INV-011 |
| Affected business rules | BR-C017 |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-INV-005; scenarios E2E-012 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Ordinary inventory adjustments that would reduce on-hand below reserved are rejected. Affected orders and reservations are resolved before the correction is applied.

### RD-A07 — Product archival

| Field | Value |
|---|---|
| Checkpoint | A |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | C3.6 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | BREQ-007, DR-008, FR-CAT-014, FR-CAT-015, FR-CAT-019 |
| Affected business rules | BR-C009, BR-C018 |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-CAT-005, PAC-CAT-006; scenarios E2E-014 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Archiving a product prevents new purchases but preserves existing orders, historical snapshots and active reservations. Existing fulfillment obligations remain valid.

### RD-A08 — Post-dispatch cancellation

| Field | Value |
|---|---|
| Checkpoint | A |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | D4.2 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | FR-RET-003, FR-RET-006 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-RET-002, PAC-RET-003, PAC-RET-004 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Ordinary cancellation is not permitted after dispatch or collection. The failed-delivery, return, refund or complaint workflow applies instead.

### RD-A09 — Transaction documents

| Field | Value |
|---|---|
| Checkpoint | A |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | D2.7 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | BREQ-019, FR-PAY-020, FR-PAY-021 |
| Affected business rules | — |
| Release applicability | P0 / P1 |
| External dependencies | Legal review of tax and invoice obligations (OI-019, OI-032) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-PAY-013, PAC-PAY-016 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** P0 provides essential order and payment information. Dedicated verified payment receipts are P1, subject to legal requirements. No order summary or receipt is represented as a tax invoice unless legally supported.

### RD-A10 — Refund timeframe

| Field | Value |
|---|---|
| Checkpoint | A |
| Approval status | Approved conditionally |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | D4.5 |
| Affected open decisions | — |
| Affected open issues | OI-017 |
| Affected requirements | BREQ-022, DR-025, FR-RET-005, FR-RET-014, FR-RET-019, FR-RET-020 |
| Affected business rules | BR-D013 |
| Release applicability | P0 |
| External dependencies | Legal review of refund obligations (OI-017) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-RET-007, PAC-RET-009, PAC-RET-010, PAC-RET-012; scenarios E2E-013, E2E-028, E2E-029, E2E-030 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Provisional seller refund targets: acknowledge within 24 hours; initiate within three business days; subject to legal review. TeleCart records and tracks refunds; the seller transfers funds directly.

## 4. Checkpoint B — Authentication, security and store lifecycle

### RD-B01 — Seller authentication (modified)

| Field | Value |
|---|---|
| Checkpoint | B |
| Approval status | Approved with modification |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | B1 |
| Affected open decisions | OD-001 |
| Affected open issues | OI-018 |
| Affected requirements | BREQ-001, DR-001, DR-002, DR-034, FR-AUTH-001, FR-AUTH-002, FR-AUTH-003, FR-AUTH-004, FR-AUTH-009, FR-AUTH-011, FR-AUTH-013, FR-AUTH-014, FR-AUTH-015, FR-AUTH-018, IR-VER-002, NFR-SEC-001, NFR-SEC-018 |
| Affected business rules | BR-B002 |
| Release applicability | P0 |
| External dependencies | Security architecture (OI-036) |
| Superseded wording | B1: "Seller authentication supports Telegram authentication and email-based login." |
| Verification method | Acceptance criteria PAC-AUTH-001, PAC-AUTH-002, PAC-AUTH-003, PAC-AUTH-005, PAC-AUTH-007, PAC-AUTH-008, PAC-SEC-007; scenarios E2E-001, E2E-046, E2E-047, E2E-050 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Seller dashboard authentication uses username and password only. Customer login: validated Telegram identity. Administrator login: controlled provisioning and mandatory MFA. Seller Telegram verification remains required. Telegram bot linking is separate from authentication. Email is used for account recovery and security communication only. Telegram login, email OTP login and magic-link login are not seller authentication methods. Supporting requirements: unique normalized usernames, secure password hashing, password reset and recovery, verified recovery email, credential abuse protection, session revocation, secure password changes. Hashing parameters, password policy and recovery token design are finalized in security architecture.

### RD-B02 — Guest browsing

| Field | Value |
|---|---|
| Checkpoint | B |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | B2 |
| Affected open decisions | OD-002 |
| Affected open issues | — |
| Affected requirements | BREQ-012, FR-AUTH-005, FR-SHOP-017 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-SHOP-001, PAC-SHOP-002 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Public read-only browsing of published storefronts is allowed. Validated Telegram identity is required for persistent cart, checkout, order history, returns and other customer-specific transactional operations.

### RD-B03 — Session management

| Field | Value |
|---|---|
| Checkpoint | B |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | B1 |
| Affected open decisions | OD-003 |
| Affected open issues | — |
| Affected requirements | DR-034, FR-AUTH-007, FR-AUTH-008, FR-AUTH-015, FR-AUTH-016, FR-AUTH-017, FR-AUTH-019, NFR-SEC-005 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-AUTH-004, PAC-AUTH-005, PAC-AUTH-006, PAC-AUTH-007, PAC-AUTH-012, PAC-PAY-018; scenarios E2E-032 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Seller idle timeout 30 minutes; maximum remembered login 30 days; current-session logout; logout from all devices; revocable sessions; recent re-authentication for sensitive operations; revoke other sessions after credential or payment configuration changes; revoke ordinary sessions on suspension. Remembered login does not bypass idle-lock or sensitive-operation policy.

### RD-B04 — Payment account protection

| Field | Value |
|---|---|
| Checkpoint | B |
| Approval status | Approved conditionally |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | B14, D2.4 |
| Affected open decisions | OD-003 |
| Affected open issues | OI-010 |
| Affected requirements | BREQ-018, DR-016, FR-AUTH-008, FR-AUTH-017, FR-AUTH-019, FR-PAY-005, FR-PAY-029, FR-PAY-031, IR-PAY-005, NFR-SEC-008 |
| Affected business rules | BR-B010 |
| Release applicability | P0 |
| External dependencies | Payment account ownership verification capability (OI-028) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-ADMIN-009, PAC-AUTH-005, PAC-AUTH-006, PAC-AUTH-007, PAC-AUTH-012, PAC-ORD-001, PAC-PAY-017, PAC-PAY-018, PAC-PAY-021; scenarios E2E-031, E2E-032, E2E-079 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Payment configuration changes require recent re-authentication, applicable payment account ownership verification, audit logging, a seller security notification, revocation of other sessions and controlled review of suspicious changes. Existing orders keep their original payment instruction snapshots; existing payments are never silently redirected. Ownership verification capability is an external dependency.

### RD-B05 — Seller verification

| Field | Value |
|---|---|
| Checkpoint | B |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | B3, B4 |
| Affected open decisions | — |
| Affected open issues | OI-004, OI-026 |
| Affected requirements | BREQ-002, FR-ONB-001, FR-ONB-002, FR-ONB-008, FR-ONB-010, IR-VER-001 |
| Affected business rules | BR-B001, BR-B011, BR-B014 |
| Release applicability | P0 (automation P2) |
| External dependencies | Phone verification provider (OI-004) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-ONB-001, PAC-ONB-004; scenarios E2E-001 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** P0: Telegram identity verification, phone verification, manual administrator approval, rejection reasons and resubmission. Phone verification methods are evaluated in architecture. Automated seller approval is P2. Phone and Telegram verification do not establish legal business identity.

### RD-B06 — Seller suspension

| Field | Value |
|---|---|
| Checkpoint | B |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | B13, B3 |
| Affected open decisions | OD-004 |
| Affected open issues | OI-016 |
| Affected requirements | BREQ-005, DR-002, FR-ADMIN-005, FR-ADMIN-019, FR-AUTH-008, FR-AUTH-010, FR-ONB-007, FR-STORE-013 |
| Affected business rules | BR-B008 |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-ADMIN-003, PAC-ADMIN-004, PAC-AUTH-005, PAC-ONB-003, PAC-ORD-003, PAC-STORE-006, PAC-STORE-009; scenarios E2E-043, E2E-044, E2E-045, E2E-060, E2E-082 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Ordinary suspension or verification loss: block new orders, new store publication and payment account changes; allow restricted access to resolve existing orders and refunds. Suspected compromise, fraud or serious incidents: full security lockdown, session revocation and controlled administrative resolution. All suspension and reinstatement actions require reasons and audit records.

### RD-B07 — Store lifecycle

| Field | Value |
|---|---|
| Checkpoint | B |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | B13, B9 |
| Affected open decisions | OD-012 |
| Affected open issues | OI-016 |
| Affected requirements | BREQ-005, DR-005, FR-ADMIN-005, FR-SHOP-013, FR-STORE-012, FR-STORE-013, FR-STORE-014, FR-STORE-019 |
| Affected business rules | BR-B008, BR-B009, BR-B013 |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-STORE-003, PAC-STORE-004, PAC-STORE-005, PAC-STORE-006, PAC-STORE-009; scenarios E2E-043, E2E-059, E2E-060, E2E-061, E2E-082 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Store states: Draft, Published, Paused, Suspended, Closing, Closed. Paused stores remain publicly readable but accept no new orders. Suspended, Closing and Closed stores accept no new orders. Existing obligations are resolved through authorized workflows. Final closure requires resolution of outstanding orders, payments, returns, disputes and refund obligations. Historical records are preserved per retention policy.

### RD-B08 — Store publication

| Field | Value |
|---|---|
| Checkpoint | B |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | B9, B3 |
| Affected open decisions | — |
| Affected open issues | OI-024 |
| Affected requirements | BREQ-004, FR-STORE-009, FR-STORE-010 |
| Affected business rules | BR-B003 |
| Release applicability | P0 |
| External dependencies | Required disclosures (OI-019) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-STORE-002; scenarios E2E-001 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Publication requires approved seller verification, valid store name, unique store identifier and slug, valid contact information, at least one active valid product, at least one enabled payment method, at least one configured fulfillment method and applicable policies and disclosures. Logo, banner and custom colors are optional.

### RD-B09 — Ownership transfer

| Field | Value |
|---|---|
| Checkpoint | B |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | B12 |
| Affected open decisions | OD-007 |
| Affected open issues | OI-005 |
| Affected requirements | BREQ-005, FR-STORE-015, FR-STORE-016 |
| Affected business rules | BR-B012 |
| Release applicability | P1 |
| External dependencies | Legal input on identity evidence (OI-005) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-STORE-008; scenarios E2E-063 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** P1. Requires verification of both parties, administrator approval, resolution of outstanding financial obligations, audited transition, revocation of previous owner access, removal of previous owner payment configuration and store-specific bot linkage, and verified payment configuration for the new owner before new orders. Authorized business history is preserved subject to privacy and legal requirements.

### RD-B10 — Administrator security

| Field | Value |
|---|---|
| Checkpoint | B |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | B14, D1.5, D2.5 |
| Affected open decisions | OD-015 |
| Affected open issues | — |
| Affected requirements | BREQ-027, DR-034, FR-ADMIN-004, FR-ADMIN-009, FR-ADMIN-011, FR-ADMIN-013, FR-ADMIN-015, FR-ADMIN-016, NFR-SEC-015 |
| Affected business rules | BR-B007 |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-ADMIN-001, PAC-ADMIN-002, PAC-ADMIN-007; scenarios E2E-048, E2E-051 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** No public administrator registration; controlled first-administrator provisioning; individually attributable accounts; mandatory MFA with authenticator application support; no shared accounts; recent re-authentication for sensitive actions; audit logging; authorized support-purpose access to customer information; configurable allowed bounds for seller confirmation and payment deadlines.

### RD-B11 — Telegram identity validation

| Field | Value |
|---|---|
| Checkpoint | B |
| Approval status | Approved conditionally |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | B2 |
| Affected open decisions | OD-017 |
| Affected open issues | OI-007 |
| Affected requirements | FR-AUTH-005, FR-AUTH-006, IR-TG-004, IR-TG-006, NFR-SEC-004, NFR-SEC-009 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | Telegram technical validation (OI-029) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-AUTH-009, PAC-AUTH-010, PAC-AUTH-011, PAC-NOTIF-004; scenarios E2E-038, E2E-039, E2E-040, E2E-041 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Backend validation of Telegram identity data. Provisional settings: login handshake freshness at most 5 minutes; TeleCart authenticated Mini App session at most 24 hours; signature validation; replay protection; rejection of invalid or expired data; authorized bot callbacks. Exact behavior is validated against current official Telegram documentation in architecture. Payload freshness is distinct from session lifetime.

### RD-B12 — Telegram bot linking

| Field | Value |
|---|---|
| Checkpoint | B |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | B10, B11 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | FR-NOTIF-002, FR-NOTIF-003 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-NOTIF-001, PAC-NOTIF-002 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Secure seller-controlled linking, unlinking and relinking of the central bot notification destination, with ownership validation and audit logging. Unlinking does not delete orders, disconnect the storefront or remove dashboard access. The dashboard remains the fallback.

## 5. Checkpoint C — Catalog, pricing and seller operations

### RD-C01 — Product attribute templates

| Field | Value |
|---|---|
| Checkpoint | C |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | C1.3 |
| Affected open decisions | OD-008 |
| Affected open issues | — |
| Affected requirements | FR-CAT-005 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-CAT-003 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Seller-defined attributes and optional predefined templates in P0: Fashion, Footwear, Electronics, Beauty, Groceries. Templates do not restrict custom attributes or seller-defined categories.

### RD-C02 — Storefront link changes

| Field | Value |
|---|---|
| Checkpoint | C |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | B9 |
| Affected open decisions | OD-006 |
| Affected open issues | — |
| Affected requirements | BREQ-004, DR-005, DR-035, FR-STORE-004, FR-STORE-020 |
| Affected business rules | BR-B003 |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-STORE-007; scenarios E2E-062 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Store slugs may change. Old slugs redirect for 90 days; previously published slugs are never reassigned to another store; internal store identifiers are immutable; historical order and store references remain valid.

### RD-C03 — Low-stock threshold

| Field | Value |
|---|---|
| Checkpoint | C |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | C2.7 |
| Affected open decisions | OD-009 |
| Affected open issues | — |
| Affected requirements | FR-INV-014, FR-INV-015 |
| Affected business rules | — |
| Release applicability | P1 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-INV-009; scenarios E2E-071 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** P1: default threshold 5 available units; configurable store default and SKU override; alert when stock crosses the threshold; no repeated duplicate alerts while stock remains below it.

### RD-C04 — Store currency changes

| Field | Value |
|---|---|
| Checkpoint | C |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | C3.2 |
| Affected open decisions | OD-010 |
| Affected open issues | — |
| Affected requirements | BREQ-011, FR-PRICE-004 |
| Affected business rules | BR-E011 |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-PRICE-002; scenarios E2E-072 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Primary currency changes are allowed only when outstanding transactions and financial obligations are resolved, with review and reconfirmation of product prices, variant prices, discounts, delivery fees and payment configurations. Historical transaction currencies and amounts are preserved.

### RD-C05 — Converted currency display

| Field | Value |
|---|---|
| Checkpoint | C |
| Approval status | Approved conditionally |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | C3.2 |
| Affected open decisions | — |
| Affected open issues | OI-006 |
| Affected requirements | BREQ-011, DR-031, FR-PRICE-005, FR-PRICE-007, IR-OPS-005 |
| Affected business rules | BR-E011 |
| Release applicability | P1 (conditional) |
| External dependencies | Exchange-rate source and freshness policy (OI-030) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-PRICE-003 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** USD two decimal places; KHR whole riel. Checkout uses the store's primary currency. Converted display is approximate and conditional P1; requires a reliable exchange-rate source and is disabled when no reliable rate is available. Historical amounts are immutable. Rate freshness and rounding require technical validation.

### RD-C06 — Search and filters

| Field | Value |
|---|---|
| Checkpoint | C |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | C1.1, C2.5 |
| Affected open decisions | OD-011 |
| Affected open issues | — |
| Affected requirements | BREQ-012, FR-SHOP-005, FR-SHOP-006, FR-SHOP-018 |
| Affected business rules | — |
| Release applicability | P0 / P1 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-SHOP-003 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** P0: product search, category filtering, availability filtering. P1: price-range filters, attribute filters, advanced sorting. AI search is outside the MVP.

### RD-C07 — Bulk import policy

| Field | Value |
|---|---|
| Checkpoint | C |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | C2.10 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | FR-DATA-004, FR-DATA-005 |
| Affected business rules | BR-C013, BR-C019 |
| Release applicability | P1 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-DATA-001, PAC-DATA-002, PAC-DATA-003; scenarios E2E-067, E2E-069 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** P1 CSV and Excel imports are all-or-nothing, with validation preview, row-level errors, downloadable error report, explicit confirmation, and no applied changes when validation or atomic application fails.

### RD-C08 — Duplicate SKU handling

| Field | Value |
|---|---|
| Checkpoint | C |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | C2.10, C2.2 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | FR-DATA-006 |
| Affected business rules | BR-C002 |
| Release applicability | P1 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-DATA-004; scenarios E2E-068, E2E-069, E2E-070 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** During import: new SKU is created; existing SKU in the same store is updated; duplicate SKU within the file is rejected; a matching SKU in another store has no effect. Preview, confirmation, atomic validation and auditable inventory movements are required; existing reservations remain protected.

### RD-C09 — Product images

| Field | Value |
|---|---|
| Checkpoint | C |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | C1.4, E2.4 |
| Affected open decisions | — |
| Affected open issues | OI-014 |
| Affected requirements | FR-CAT-010, FR-CAT-012, FR-PAY-024, IR-FILE-001, IR-FILE-002, NFR-PERF-008 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | Storage provider (OI-033) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-CAT-004, PAC-PAY-002 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Configurable defaults: at most 10 images per product; at most 10 MB per original upload; optimized longest dimension 1600 px; JPEG, PNG, WebP; automatic compression; thumbnails; file validation; removal of unnecessary EXIF metadata. Payment evidence uses separate private storage and upload policies. Performance and storage assumptions are validated later.

### RD-C10 — Localization

| Field | Value |
|---|---|
| Checkpoint | C |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | C1.5, E4.5 |
| Affected open decisions | OD-016 |
| Affected open issues | — |
| Affected requirements | DR-033, FR-LOC-002, FR-LOC-006 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-LOC-001, PAC-LOC-002; scenarios E2E-009 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Khmer and English from launch. Language selection order: saved preference, supported Telegram or browser language, Khmer fallback. Manual switching. Product content falls back to available seller content. Timestamps stored in UTC and displayed in Cambodia local time using the appropriate time zone identifier.

## 6. Checkpoint D — Performance, infrastructure and accessibility

### RD-D01 — Performance targets

| Field | Value |
|---|---|
| Checkpoint | D |
| Approval status | Approved conditionally |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | E4.7 |
| Affected open decisions | OD-018 |
| Affected open issues | — |
| Affected requirements | NFR-PERF-001, NFR-PERF-002, NFR-PERF-003, NFR-PERF-004, NFR-PERF-006, NFR-PERF-009 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | Performance verification (OI-038) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-PERF-001, PAC-PERF-002, PAC-PERF-003, PAC-PERF-004, PAC-PERF-005 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Provisional targets: storefront initial load at most 3 s; standard API p95 at most 500 ms; product search p95 at most 800 ms; dashboard p95 at most 1 s; validation of a 500-product import at most 60 s; checkout API success at least 99%. Measurement conditions, workload, environment, network profile and exclusions must be defined. Targets are not claimed as achieved.

### RD-D02 — Scalability

| Field | Value |
|---|---|
| Checkpoint | D |
| Approval status | Approved conditionally |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | E4.2 |
| Affected open decisions | OD-018 |
| Affected open issues | — |
| Affected requirements | NFR-SCAL-001, NFR-SCAL-003, NFR-SCAL-004 |
| Affected business rules | — |
| Release applicability | P0 / P1 |
| External dependencies | Beta workload confirmation (OI-043) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-PERF-006 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Pilot capacity targets: 10 stores, 5,000 SKUs, 200 concurrent users, 20 checkouts per minute. Provisional beta targets: 200 stores, 100,000 SKUs, 1,000 concurrent users. Historical query performance evaluated with up to one million synthetic orders; final workload confirmed before beta. These are capacity test targets, not adoption forecasts. Zero system-caused overselling, duplicate orders and cross-store leakage remain mandatory.

### RD-D03 — Architecture direction

| Field | Value |
|---|---|
| Checkpoint | D |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | E5.5 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | NFR-SCAL-005 |
| Affected business rules | — |
| Release applicability | All |
| External dependencies | Architecture task |
| Superseded wording | — |
| Verification method | Requirement acceptance conditions |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Preliminary direction: Java 21, Spring Boot, modular monolith with clear business module boundaries, PostgreSQL, React and TypeScript, Telegram Bot and Mini App integration, S3-compatible object storage, Redis where justified. No microservices without documented need and approval. Detailed architecture and versions belong to a later task.

### RD-D04 — Multi-tenancy

| Field | Value |
|---|---|
| Checkpoint | D |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | B15, E3.5 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | BREQ-028, FR-AUTH-012, NFR-SEC-003, NFR-SEC-016, NFR-SEC-017 |
| Affected business rules | BR-B006 |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-SEC-001, PAC-SEC-003, PAC-SEC-004; scenarios E2E-006, E2E-035, E2E-037, E2E-049 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Shared PostgreSQL database and shared schema with strict store-level isolation; tenant-aware authorization, queries, constraints and automated isolation tests. Isolation extends to cache, file storage, background jobs, exports, notifications, Telegram callbacks and administrative access. PostgreSQL Row-Level Security is evaluated as defense in depth during architecture.

### RD-D05 — Availability

| Field | Value |
|---|---|
| Checkpoint | D |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | E4.7 |
| Affected open decisions | — |
| Affected open issues | OI-012 |
| Affected requirements | NFR-AVAIL-001, NFR-AVAIL-002 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-OPS-001 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Monthly availability target 99.5%. Planned downtime counts toward the target. Planned maintenance notice at least 48 hours; emergency security maintenance may require exceptions. Internal service-level objective, not a contractual SLA.

### RD-D06 — Backup and recovery

| Field | Value |
|---|---|
| Checkpoint | D |
| Approval status | Approved conditionally |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | E5.4 |
| Affected open decisions | OD-020 |
| Affected open issues | — |
| Affected requirements | IR-OPS-004, NFR-BDR-001, NFR-BDR-002, NFR-BDR-003, NFR-BDR-006 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | Backup restoration verification (OI-039) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-OPS-003; scenarios E2E-057 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Daily full backups; hourly incremental backups or equivalent; 30-day retention; RPO at most 1 hour; RTO at most 4 hours; encryption; separate backup location; database and essential file coverage; restore testing before the pilot and monthly thereafter. After recovery, outstanding payments, orders, inventory and notification events are reconciled before normal processing resumes.

### RD-D07 — Notification reliability

| Field | Value |
|---|---|
| Checkpoint | D |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | D5.5, D5.3 |
| Affected open decisions | OD-018 |
| Affected open issues | OI-007 |
| Affected requirements | FR-NOTIF-015, FR-NOTIF-016, FR-NOTIF-023, IR-TG-007, NFR-REL-004, NFR-SEC-009 |
| Affected business rules | BR-D016, BR-D017 |
| Release applicability | P0 |
| External dependencies | Telegram messaging permissions (OI-007) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-NOTIF-003, PAC-NOTIF-004, PAC-NOTIF-006, PAC-NOTIF-007; scenarios E2E-041, E2E-053 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Durable notification processing; transactional outbox or equivalent; automatic retry with controlled backoff; failure logs; dashboard fallback; authorized callback handling; duplicate business action prevention. Target: at least 99% of eligible notifications successfully submitted to the provider within five minutes. Provider acceptance is distinct from delivery or read status.

### RD-D08 — Rate limiting

| Field | Value |
|---|---|
| Checkpoint | D |
| Approval status | Approved conditionally |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | E2.5 |
| Affected open decisions | — |
| Affected open issues | OI-015 |
| Affected requirements | FR-AUTH-018, NFR-SEC-010 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | Exact security configuration (OI-036) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-AUTH-008, PAC-SEC-006; scenarios E2E-047 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Configurable layered abuse protection. Provisional thresholds: failed logins 5 per 15 minutes; password reset requests 3 per hour per account; public catalog 120 per minute per IP; authenticated API 120 per minute per user; checkout attempts 5 per minute per customer; verification codes 3 per 15 minutes; file uploads 10 per minute per user. Validated during architecture and testing, considering shared mobile IPs, credential stuffing, account enumeration and denial-of-service risk.

### RD-D09 — Accessibility

| Field | Value |
|---|---|
| Checkpoint | D |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | E4.5 |
| Affected open decisions | OD-019 |
| Affected open issues | — |
| Affected requirements | FR-LOC-008, NFR-USE-002, NFR-USE-004 |
| Affected business rules | — |
| Release applicability | P0 design / P1 verification |
| External dependencies | Accessibility verification (Gate 3) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-LOC-004, PAC-LOC-005 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Target WCAG 2.1 Level AA for core workflows; design for accessibility in P0 and verify formally before beta. Includes readable contrast, keyboard navigation, visible focus, semantic elements, accessible form errors, meaningful alternative text, readable Khmer typography, 44 by 44 CSS pixel touch target design goal, and status indicators not relying on color alone. No compliance claim without verification.

### RD-D10 — Compatibility

| Field | Value |
|---|---|
| Checkpoint | D |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | B2, A9 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | FR-LOC-009, NFR-USE-002, NFR-USE-006 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | Supported client version matrix (OI-037) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-LOC-005 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Mobile-first customer Mini App; responsive seller and administrator dashboards. Test Telegram Android, iOS and Desktop, and Chrome, Safari, Edge and Firefox. Exact versions defined in architecture and testing. Mobile viewport target 360 CSS pixels and above, evaluating reflow at narrower widths.

### RD-D11 — Deployment environments

| Field | Value |
|---|---|
| Checkpoint | D |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | E5.4 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | IR-OPS-006, IR-OPS-007, NFR-MAINT-007, NFR-MAINT-008 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | Hosting provider (OI-034) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-OPS-004; scenarios E2E-058 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Separate local development, staging and production; Docker-based environments; GitHub Actions direction; separate credentials, databases, object storage and Telegram bot configurations; release validation, explicit production approval and rollback procedures; no production customer data in development without approved sanitization. Kubernetes deferred.

### RD-D12 — Monitoring

| Field | Value |
|---|---|
| Checkpoint | D |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | E4.7 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | IR-OPS-002, NFR-OBS-001, NFR-OBS-007, NFR-OBS-008 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | Monitoring provider (OI-035) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-OPS-002, PAC-SEC-007 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** P0: structured logs, correlation IDs, health endpoints, application and infrastructure metrics, error tracking, critical incident alerts, database monitoring, inventory consistency monitoring, payment reconciliation monitoring, notification backlog monitoring, backup failure monitoring. Passwords, tokens, payment evidence and unnecessary personal information are never logged.

### RD-D13 — Email strategy

| Field | Value |
|---|---|
| Checkpoint | D |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | D5.5, B1 |
| Affected open decisions | OD-021 |
| Affected open issues | OI-018 |
| Affected requirements | BREQ-001, FR-AUTH-002, FR-AUTH-009, FR-AUTH-019, IR-OPS-001, IR-VER-002 |
| Affected business rules | — |
| Release applicability | P0 / P1 |
| External dependencies | Email provider (OI-031) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-AUTH-007, PAC-PAY-018; scenarios E2E-001, E2E-046 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** P0: recovery email verification, password reset, critical account security notifications. P1: seller verification decision copies. Routine order emails deferred; marketing emails outside the MVP. Telegram remains the primary business notification channel. Email is not a seller login method.

## 7. Checkpoint E — Commercial governance, privacy and release readiness

### RD-E01 — Commercial model

| Field | Value |
|---|---|
| Checkpoint | E |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | A8, E1.1, E1.2, E1.3, E1.4, E1.5 |
| Affected open decisions | — |
| Affected open issues | OI-027 |
| Affected requirements | BREQ-029, DR-029, FR-PLAN-002, FR-PLAN-007 |
| Affected business rules | BR-E001, BR-E002 |
| Release applicability | P0 / P1 / P2 |
| External dependencies | Future subscription pricing (OI-045) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-PLAN-001 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Free private pilot and early adoption; no initial transaction commission; permanent basic free plan; P1 feature entitlement architecture; P2 subscription pricing and billing; future monthly and annual subscriptions. No subscription prices are invented or finalized.

### RD-E02 — Platform limits

| Field | Value |
|---|---|
| Checkpoint | E |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | E2.1, E2.2, E2.3, E2.4 |
| Affected open decisions | OD-005 |
| Affected open issues | OI-027 |
| Affected requirements | BREQ-029, DR-029, FR-ADMIN-008, FR-ADMIN-017, FR-CAT-007, FR-STORE-002 |
| Affected business rules | BR-E003, BR-E004, BR-E005 |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-ADMIN-008, PAC-CAT-002, PAC-PLAN-002, PAC-STORE-001; scenarios E2E-008, E2E-064 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Configurable defaults: 3 stores per seller; 500 products per store; 100 variants per product; 10 images per product; no commercial monthly order quota during the pilot. Audited administrator exceptions; non-destructive enforcement: reducing limits never deletes existing resources or prevents resolution of outstanding orders.

### RD-E03 — Discounts

| Field | Value |
|---|---|
| Checkpoint | E |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | C3.4 |
| Affected open decisions | — |
| Affected open issues | OI-020 |
| Affected requirements | BREQ-011, FR-PRICE-009 |
| Affected business rules | BR-C008 |
| Release applicability | P1 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-PRICE-004; scenarios E2E-073 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** P1: percentage discounts, fixed-amount discounts, manual sale activation. P2 or later: scheduled promotions, coupon codes, stacked discounts, buy-one-get-one, loyalty points. Discounts are validated and historical order price snapshots preserved.

### RD-E04 — Financial analytics

| Field | Value |
|---|---|
| Checkpoint | E |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | E3.1 |
| Affected open decisions | OD-013 |
| Affected open issues | — |
| Affected requirements | BREQ-025, FR-ANLY-001, FR-ANLY-005 |
| Affected business rules | BR-E010 |
| Release applicability | P1 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-ANLY-001, PAC-ANLY-002, PAC-ANLY-003; scenarios E2E-074, E2E-075 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Completed orders count as sales. Gross sales: completed merchandise sales after discounts, before refunds. Net sales: gross sales minus recorded merchandise refunds. Estimated gross profit: net sales minus adjusted cost of goods sold. Average order value: gross sales divided by completed orders. Delivery fees and other charges tracked separately. Refunds reflected in the period recorded. Missing cost data never treated as zero. Analytics are operational estimates, not accounting or tax statements.

### RD-E05 — Multi-store analytics

| Field | Value |
|---|---|
| Checkpoint | E |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | E3.1, B5 |
| Affected open decisions | OD-014 |
| Affected open issues | — |
| Affected requirements | BREQ-025, FR-ANLY-007 |
| Affected business rules | — |
| Release applicability | P1 (combined P2) |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-ANLY-004; scenarios E2E-008 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** P1 per-store analytics with switching between owned stores. Combined multi-store reporting deferred to P2 or later. Different currencies are never aggregated without an approved conversion policy.

### RD-E06 — Customer privacy

| Field | Value |
|---|---|
| Checkpoint | E |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | B15, E3.2, E3.5 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | BREQ-028, FR-ADMIN-004, FR-ADMIN-011, FR-ADMIN-016, FR-AUTH-012, FR-CUST-003, NFR-PRIV-002 |
| Affected business rules | BR-E007 |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-ADMIN-007, PAC-SEC-001, PAC-SEC-002, PAC-SEC-003, PAC-SEC-005; scenarios E2E-006, E2E-035, E2E-037, E2E-051 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** One platform customer identity with store-isolated customer records; data minimization; necessary business-purpose access; store-level authorization; no unauthorized resale or sharing; audited administrative access; protection of personal information. Sellers cannot access another store's customer records or platform-wide purchase history.

### RD-E07 — Data retention

| Field | Value |
|---|---|
| Checkpoint | E |
| Approval status | Approved conditionally |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | E3.4, D1.7 |
| Affected open decisions | — |
| Affected open issues | OI-008 |
| Affected requirements | BREQ-028, DR-036, FR-GOV-003, FR-GOV-004, FR-GOV-008, NFR-PRIV-004, NFR-PRIV-005 |
| Affected business rules | BR-E009 |
| Release applicability | P0 |
| External dependencies | Legal retention review (OI-008) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-GOV-002, PAC-GOV-003; scenarios E2E-066 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Configurable retention, deletion, anonymization and legal holds. Provisional proposals: abandoned carts 90 days inactivity; application logs 30 days; notification delivery logs 90 days; security and audit records 12 months; backups 30 days; payment evidence minimum necessary legally reviewed period; order and financial records legally required period. Not final legal periods; resolved before real paid orders. Account deletion never erases records required for unresolved transactions, refunds, disputes or legal obligations.

### RD-E08 — Business exports

| Field | Value |
|---|---|
| Checkpoint | E |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | E3.3 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | FR-DATA-008, FR-DATA-010, FR-DATA-012, FR-DATA-016, FR-DATA-017, NFR-PRIV-006 |
| Affected business rules | BR-E008 |
| Release applicability | P1 (customer export conditional) |
| External dependencies | Customer export privacy review (OI-042) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-DATA-005, PAC-DATA-006; scenarios E2E-036, E2E-076 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** P1 authorized CSV and Excel exports: product catalog, inventory balances, inventory movements, order history, sales reports, payment and refund records. Customer directory export conditional on privacy and legal review. Tenant isolation, authorization, audit logging and spreadsheet formula injection protection required.

### RD-E09 — Product moderation

| Field | Value |
|---|---|
| Checkpoint | E |
| Approval status | Approved conditionally |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | C3.7 |
| Affected open decisions | — |
| Affected open issues | OI-011 |
| Affected requirements | BREQ-027, DR-008, FR-ADMIN-006, FR-ADMIN-018, FR-CAT-017 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | Prohibited-products legal review (OI-011) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-ADMIN-005; scenarios E2E-065 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Pilot scope is ordinary retail products; illegal, prohibited, regulated and high-risk categories are excluded. Requires a legally reviewed prohibited-products policy, listing removal, seller restrictions, complaint investigation, recorded moderation reasons and audit history. A preliminary list is not presented as legally exhaustive.

### RD-E10 — Support

| Field | Value |
|---|---|
| Checkpoint | E |
| Approval status | Approved conditionally |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | E4.4, D4.7 |
| Affected open decisions | — |
| Affected open issues | OI-013 |
| Affected requirements | BREQ-027, FR-ADMIN-007, FR-RET-017 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | Support staffing feasibility (OI-041) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-ADMIN-006, PAC-RET-010; scenarios E2E-065 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Telegram-first support with recorded complaint cases and escalation. Provisional acknowledgment targets: critical within 1 hour during monitored hours; high within 4 business hours; normal within 1 business day; low within 3 business days. Proposed hours Monday–Saturday 08:00–18:00 Cambodia time; automated critical incident alerts outside monitored hours. Acknowledgment targets, not resolution guarantees; staffing feasibility validated before launch.

### RD-E11 — Legal readiness

| Field | Value |
|---|---|
| Checkpoint | E |
| Approval status | Approved conditionally |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | E4.1 |
| Affected open decisions | — |
| Affected open issues | OI-019, OI-021 |
| Affected requirements | BREQ-031, FR-GOV-007, FR-RET-008 |
| Affected business rules | — |
| Release applicability | P0 gate |
| External dependencies | Legal review (OI-019, OI-021, OI-032) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-GOV-004, PAC-RET-005 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Mandatory applicable legal and regulatory review before real paid orders, tracking terms of service, seller agreement, privacy policy, prohibited-products policy, cancellation/return/refund standards, seller and product disclosures, retention and deletion, Cambodian e-commerce registration and licensing, tax and invoice obligations, payment integration and regulatory obligations, third-party software licensing. No legal compliance is claimed and no legal advice, approvals or authorizations are fabricated.

### RD-E12 — Pilot strategy

| Field | Value |
|---|---|
| Checkpoint | E |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | E4.2, E4.3 |
| Affected open decisions | — |
| Affected open issues | OI-012 |
| Affected requirements | BREQ-032 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Requirement acceptance conditions |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Four-week private pilot; ten initial sellers; direct recruitment; baseline measurement before the pilot; controlled onboarding; real usage only after commercial safety gate approval; continuous monitoring; seller interviews; end-of-pilot evaluation; controlled expansion or extension. Suggested distribution (planning assumption only): 3 fashion, 2 beauty, 2 electronics, 2 household, 1 general retailer.

### RD-E13 — Success metrics

| Field | Value |
|---|---|
| Checkpoint | E |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | E4.7 |
| Affected open decisions | OD-013 |
| Affected open issues | OI-012 |
| Affected requirements | BREQ-032, FR-GOV-006 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-GOV-005 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** All 12 KPI targets and the primary metric retained. Measurement windows: onboarding per session; activation within 7 days of approval; active sellers weekly; successful orders over the entire pilot; repetitive messages baseline versus pilot; reliability and security continuously; availability monthly; satisfaction at end of pilot. Denominators, data sources, eligibility, exclusions and responsibilities defined; no measurements fabricated.

### RD-E14 — Release gates

| Field | Value |
|---|---|
| Checkpoint | E |
| Approval status | Approved |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | E4.1, E4.6 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | BREQ-031, FR-GOV-007, FR-GOV-009 |
| Affected business rules | — |
| Release applicability | All |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-GOV-004 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Documented evidence and explicit product owner approval are required for P0 private pilot, P1 public beta and commercial launch. Commercial launch does not require every P2 feature. No unresolved critical security, financial integrity or tenant isolation defect is accepted for real transactions.

### RD-E15 — External integrations

| Field | Value |
|---|---|
| Checkpoint | E |
| Approval status | Approved conditionally |
| Approval source | PROMPT-003 §5 (2026-12-17) |
| Original business decisions | A9, A10, D2.3, D3.3 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | FR-PAY-025, IR-FILE-001, IR-FILE-002, IR-MAP-001, IR-OPS-002, IR-OPS-005, IR-OPS-006, IR-PAY-003 |
| Affected business rules | — |
| Release applicability | P0 / P1 / P2 |
| External dependencies | All provider selections (OI-031 to OI-035, OI-044) |
| Superseded wording | — |
| Verification method | Requirement acceptance conditions |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Official Telegram Bot and Mini App APIs; manual KHQR verification initially; automated Bakong verification P2 and conditional on approved access; phone verification, email and hosting providers evaluated in architecture; S3-compatible object storage; reliable exchange-rate source before the conditional P1 feature; optional map pin with provider evaluation; cost-effective monitoring. Provider-independent interfaces preferred. No provider commitments, credentials, production access or contracts are assumed.

## 8. Checkpoint F — Audit remediation decisions (PROMPT-004)

### RD-F01 — Payment mismatch reconciliation

| Field | Value |
|---|---|
| Checkpoint | F |
| Approval status | Approved |
| Approval source | PROMPT-004 §5 (2026-12-17) |
| Original business decisions | D2.6, D2.8 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | FR-PAY-030 |
| Affected business rules | BR-D009 |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-PAY-007, PAC-PAY-020; scenarios E2E-020, E2E-021, E2E-022 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Orders with payment amount, currency or recipient mismatches are held for manual reconciliation. A verified balance payment or a refund is allowed where appropriate. Mismatched payments are never accepted automatically. Original evidence is preserved, reconciliation decisions are recorded, payment verification and fulfillment are not allowed prematurely, payment account snapshots are preserved, and incorrect recipients are handled without assuming TeleCart controls funds. No exchange-rate, tolerance or automatic refund policy is introduced.

### RD-F02 — Suspicious payment account changes

| Field | Value |
|---|---|
| Checkpoint | F |
| Approval status | Approved |
| Approval source | PROMPT-004 §5 (2026-12-17) |
| Original business decisions | B14, D2.4 |
| Affected open decisions | — |
| Affected open issues | OI-028 |
| Affected requirements | FR-PAY-005, FR-PAY-031 |
| Affected business rules | BR-B010 |
| Release applicability | P0 |
| External dependencies | Payment account ownership verification capability (OI-028) |
| Superseded wording | RD-B04 'controlled review of suspicious changes' detailed |
| Verification method | Acceptance criteria PAC-ADMIN-009, PAC-PAY-017, PAC-PAY-018, PAC-PAY-021; scenarios E2E-031, E2E-032, E2E-079 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Affected online payment methods are temporarily disabled until verification is complete; cash on delivery and cash on pickup stay available if otherwise eligible. The restriction applies only to the affected methods unless a separately approved security restriction requires more. Existing order instructions and snapshots are preserved; sellers and customers see clear status messages; security-sensitive changes are audited; unverified replacement instructions are never shown.

### RD-F03 — Failed delivery and redelivery

| Field | Value |
|---|---|
| Checkpoint | F |
| Approval status | Approved |
| Approval source | PROMPT-004 §5 (2026-12-17) |
| Original business decisions | D3.4 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | FR-FUL-017 |
| Affected business rules | BR-C012 |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-FUL-005, PAC-FUL-007; scenarios E2E-017, E2E-080 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Seller-managed redelivery is allowed with customer agreement, recorded attempts and inventory reconciliation. Attempt history is preserved; duplicate inventory deduction and duplicate payment collection are prevented; approved failed-delivery and inspection rules remain. No maximum attempts, fees or time limits are introduced.

### RD-F04 — Isolated test orders

| Field | Value |
|---|---|
| Checkpoint | F |
| Approval status | Approved conditionally |
| Approval source | PROMPT-004 §5 (2026-12-17) |
| Original business decisions | E4.7 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | FR-ANLY-001, FR-GOV-005, FR-ORDER-019 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | Isolation mechanism (OI-048, PROMPT-005) |
| Superseded wording | FR-GOV-005 'only administrators can flag test orders' superseded |
| Verification method | Acceptance criteria PAC-ANLY-001, PAC-ANLY-002, PAC-GOV-005, PAC-GOV-006; scenarios E2E-074, E2E-081 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Sellers may create isolated test orders for their own stores; administrators may audit them; test orders are excluded from real sales and KPIs. Test orders are clearly distinguished, cannot be created across stores, never trigger real payment collection or fulfillment and never corrupt real inventory or reporting. The simulation and inventory-isolation mechanism is a proposed technical design for PROMPT-005.

### RD-F05 — Sensitive operations

| Field | Value |
|---|---|
| Checkpoint | F |
| Approval status | Approved |
| Approval source | PROMPT-004 §5 (2026-12-17) |
| Original business decisions | B1, B14 |
| Affected open decisions | — |
| Affected open issues | OI-036 |
| Affected requirements | FR-AUTH-017 |
| Affected business rules | BR-B010 |
| Release applicability | P0 |
| External dependencies | Re-authentication window (OI-036) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-AUTH-006, PAC-AUTH-012; scenarios E2E-032 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Recent re-authentication is required for password changes, recovery email changes, payment account changes, store ownership changes and other high-risk security changes. Existing session, security and administrator MFA requirements are preserved. Exact validity periods and any further mandatory operations are proposed until approved.

### RD-F06 — Additional store lifecycle transitions

| Field | Value |
|---|---|
| Checkpoint | F |
| Approval status | Approved conditionally |
| Approval source | PROMPT-004 §5 (2026-12-17) |
| Original business decisions | B13 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | FR-ADMIN-005, FR-STORE-014, FR-STORE-021, FR-STORE-022 |
| Affected business rules | BR-B008, BR-B009 |
| Release applicability | P0 |
| External dependencies | Closure-cancellation eligibility policy (OI-047) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-STORE-005, PAC-STORE-006, PAC-STORE-009; scenarios E2E-060, E2E-061, E2E-082 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Cancellation of store closure subject to eligibility; restoration from Suspended to Paused by authorized administrators; controlled closure of Draft stores. Permissions, preconditions, audit events and visible states are defined; unapproved closure eligibility rules remain explicit policy dependencies.

### RD-F07 — System withdrawal of cancellation requests

| Field | Value |
|---|---|
| Checkpoint | F |
| Approval status | Approved conditionally |
| Approval source | PROMPT-004 §5 (2026-12-17) |
| Original business decisions | D4.2 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | FR-RET-021 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | Owner confirmation of invalidation conditions (OD-025) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-RET-011; scenarios E2E-083 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** The system may withdraw a cancellation request only under defined invalidation conditions, with recorded reason, audit event, appropriate notification and preserved request history. Candidate conditions require owner confirmation.

### RD-F08 — Refund completion and dispute closure

| Field | Value |
|---|---|
| Checkpoint | F |
| Approval status | Approved conditionally |
| Approval source | PROMPT-004 §5 (2026-12-17) |
| Original business decisions | D4.5, D4.7 |
| Affected open decisions | — |
| Affected open issues | OI-017 |
| Affected requirements | FR-RET-014, FR-RET-022 |
| Affected business rules | BR-D013 |
| Release applicability | P0 |
| External dependencies | Dispute window duration (OI-046) |
| Superseded wording | — |
| Verification method | Acceptance criteria PAC-RET-007, PAC-RET-012; scenarios E2E-030, E2E-084 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md) |

**Approved wording.** Refund completion is separate from dispute closure. A completed refund does not automatically resolve disputes. The dispute window duration is deferred to legal and business policy review and is a configurable policy dependency, not an approved default.

## 9. Checkpoint G — Open decision and finding resolution (PROMPT-005)

These ten decisions resolve open decisions OD-022 to OD-024, findings VF-09, VF-11, VF-12 and VF-16 to VF-18 (and VF-13 to VF-15, which restated OD-022 to OD-024), and conditionally address OD-025. The approval scope is recorded exactly; design requirements listed by PROMPT-005 are implemented in the technical design and are not additional business policy.

### RD-G01 — Uncollected pickup orders

| Field | Value |
|---|---|
| Checkpoint | G |
| Approval status | Approved |
| Approval source | PROMPT-005 §5 (2026-12-17) |
| Original business decisions | D3.5, D3.7, D4.5 |
| Affected open decisions | OD-022 (resolved) |
| Affected open issues | OI-050 (collection-period bounds, only if required) |
| Affected requirements | FR-FUL-008, FR-FUL-009, FR-FUL-019 (new) |
| Affected business rules | BR-D026 (new) |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | OD-022 option (a) adopted; FR-FUL-008 'no-show handling pending' wording superseded |
| Verification method | PAC-FUL-008, PAC-FUL-009; scenarios E2E-077 (revised), E2E-085 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Technical Traceability Matrix](../04-technical-design/TECHNICAL_TRACEABILITY_MATRIX.md) |

**Approved wording.** Sellers may configure and disclose a pickup collection period. After the period expires, the seller may cancel the order with notification, inventory reconciliation and a refund if paid. The deadline applicable to each order is preserved and is not changed retroactively when settings change; the time the order became ready for pickup and its collection deadline are recorded; an already collected order cannot be cancelled; cancellation is coordinated with reservation release and preserves payment reconciliation and refund obligations; expiry and cancellation processing are idempotent. No minimum or maximum collection period is introduced, and automatic cancellation is not approved — cancellation after expiry is a seller action.

**Linked artifacts.** SM-04, SM-06; WF-08 E3; INV-042; screens SCR-SEL-016, SCR-SEL-032, SCR-CUS-014, SCR-CUS-018; TD-013 §6, TD-011 (fulfillment), API `cancelUncollectedPickup`.

### RD-G02 — Dispatch during pending cancellation

| Field | Value |
|---|---|
| Checkpoint | G |
| Approval status | Approved |
| Approval source | PROMPT-005 §5 (2026-12-17) |
| Original business decisions | D3.4, D4.2 |
| Affected open decisions | OD-023 (resolved) |
| Affected open issues | — |
| Affected requirements | FR-FUL-007, FR-RET-002, FR-RET-003 |
| Affected business rules | BR-D027 (new) |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | OD-023 'proposed' guard confirmed |
| Verification method | PAC-FUL-010; scenario E2E-086 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Technical Traceability Matrix](../04-technical-design/TECHNICAL_TRACEABILITY_MATRIX.md) |

**Approved wording.** Dispatch is not allowed while a cancellation request is pending; the seller must resolve the request first. The rule is enforced in the backend, not only by disabled interface controls; concurrent cancellation and dispatch operations are serialized with defined transaction boundaries and locking; a blocked dispatch returns a meaningful business conflict; order, cancellation and fulfillment histories are preserved.

**Linked artifacts.** SM-06 dispatch guard, SM-08; INV-041; screens SCR-SEL-028, SCR-SEL-031, SCR-SEL-033, SCR-CUS-015; TD-013 §7; API `dispatchOrder` error `CANCELLATION_REQUEST_PENDING`.

### RD-G03 — Delivery fee refunds

| Field | Value |
|---|---|
| Checkpoint | G |
| Approval status | Approved |
| Approval source | PROMPT-005 §5 (2026-12-17) |
| Original business decisions | D4.4, D4.5 |
| Affected open decisions | OD-024 (resolved) |
| Affected open issues | OI-021, OI-032 (legal validation) |
| Affected requirements | FR-RET-009, FR-RET-012, FR-RET-013, FR-CHK-014 |
| Affected business rules | BR-D028 (new) |
| Release applicability | P0 |
| External dependencies | Legal validation of refund standards (OI-021, OI-032) — release dependency |
| Superseded wording | OD-024 option (c) adopted |
| Verification method | PAC-RET-013; scenario E2E-087 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Technical Traceability Matrix](../04-technical-design/TECHNICAL_TRACEABILITY_MATRIX.md) |

**Approved wording.** Delivery fee refunds follow the store's disclosed refund policy, subject to applicable legal requirements. The policy applicable when the order was placed is preserved: an immutable policy snapshot is stored with the order, original delivery fee amounts are preserved, refund breakdowns (merchandise and delivery fee) are supported where permitted, refund totals never exceed the verified refundable amount, and historical policy versions are retained. Legal validation remains a release dependency. No mandatory refund percentage or exception is introduced.

**Linked artifacts.** SM-10; INV-022, INV-044; screens SCR-SEL-017, SCR-SEL-034, SCR-SEL-035, SCR-CUS-016, SCR-CUS-017, SCR-CUS-018; TD-011 `store_policy_version`, `order_policy_snapshot`, `refund_allocation`.

### RD-G04 — Automatic cancellation withdrawal

| Field | Value |
|---|---|
| Checkpoint | G |
| Approval status | Approved conditionally |
| Approval source | PROMPT-005 §5 (2026-12-17) |
| Original business decisions | D4.2 |
| Affected open decisions | OD-025 (remains open — conditionally addressed) |
| Affected open issues | OI-049 (candidate list discrepancy) |
| Affected requirements | FR-RET-021 |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | Owner approval of the exact invalidation conditions (OD-025) |
| Superseded wording | — |
| Verification method | PAC-RET-011 (revised); scenario E2E-083 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Technical Traceability Matrix](../04-technical-design/TECHNICAL_TRACEABILITY_MATRIX.md) |

**Approved wording.** Exact invalidation conditions stay pending until retrieved and approved. A controlled, extensible withdrawal mechanism is designed but automatic withdrawal stays disabled until explicit owner approval. Every withdrawal requires a recorded reason, an audit event and a notification, and request history is preserved. The normal cancellation workflow operates without this mechanism.

**Linked artifacts.** SM-08; TD-013 §9; TD-022 (rule registry disabled by default, configuration key `cancellation.system-withdrawal.enabled-conditions` empty); exact candidate wording in [Requirements Validation §10.3](REQUIREMENTS_VALIDATION.md#103-od-025-candidate-conditions).

### RD-G05 — Documentation versioning

| Field | Value |
|---|---|
| Checkpoint | G |
| Approval status | Approved |
| Approval source | PROMPT-005 §5 (2026-12-17) |
| Original business decisions | E5.1 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | — (documentation governance) |
| Affected business rules | — |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | — |
| Verification method | Documentation index and changelog review |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Technical Traceability Matrix](../04-technical-design/TECHNICAL_TRACEABILITY_MATRIX.md) |

**Approved wording.** The existing documentation versioning scheme is preserved (requirements documents 1.x, governance documents and changelog entries 1.y, new documents starting at 1.0.0; no version number reused). No incompatible versioning convention is introduced.

**Linked artifacts.** VF-09 resolved; [Documentation Index](../DOCUMENTATION_INDEX.md); TD-001.

### RD-G06 — Restricted seller permissions

| Field | Value |
|---|---|
| Checkpoint | G |
| Approval status | Approved |
| Approval source | PROMPT-005 §5 (2026-12-17) |
| Original business decisions | B13, B14 |
| Affected open decisions | — |
| Affected open issues | — |
| Affected requirements | FR-ORDER-005, FR-ORDER-006, FR-AUTH-010, FR-NOTIF-010, FR-NOTIF-011 |
| Affected business rules | BR-B016 (new), BR-B008 |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | VF-11 interpretation confirmed |
| Verification method | PAC-ORD-003; scenario E2E-088 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Technical Traceability Matrix](../04-technical-design/TECHNICAL_TRACEABILITY_MATRIX.md) |

**Approved wording.** A restricted seller may reject pending orders but may not accept new obligations, subject to existing security restrictions. Restricted operation is distinct from full security lockdown; permitted existing obligations are preserved; acceptance of new obligations is prevented; permissions are enforced in the service layer with explicit authorization rules; sensitive actions are audited; the exception never bypasses stronger account or store restrictions.

**Linked artifacts.** SM-01b, SM-04; INV-048; screens SCR-SEL-028, SCR-SEL-047; bot template actions; TD-017 §4 authorization matrix.

### RD-G07 — Store and product quotas

| Field | Value |
|---|---|
| Checkpoint | G |
| Approval status | Approved |
| Approval source | PROMPT-005 §5 (2026-12-17) |
| Original business decisions | E2.1, E2.2 |
| Affected open decisions | OD-005 (historical) |
| Affected open issues | — |
| Affected requirements | FR-STORE-002, FR-CAT-007, FR-ADMIN-008, FR-ADMIN-017 |
| Affected business rules | BR-E013 (new), BR-E003 |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | VF-12 proposed counting rule confirmed |
| Verification method | PAC-STORE-001, PAC-STORE-011, PAC-CAT-002, PAC-CAT-007; scenario E2E-092 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Technical Traceability Matrix](../04-technical-design/TECHNICAL_TRACEABILITY_MATRIX.md) |

**Approved wording.** Closed stores and archived products are excluded from active quotas. Quotas are rechecked before any store or product is restored or reactivated. Quota calculations are authoritative and protected against concurrent bypass; historical records are preserved and never deleted solely to enforce limits; approved configurable limits apply; authorized limit overrides are audited; no unapproved billing entitlement is introduced.

**Linked artifacts.** INV-045; screens SCR-SEL-010, SCR-SEL-011, SCR-SEL-018, SCR-ADM-016; TD-013 §11.

### RD-G08 — Remembered login and idle lock

| Field | Value |
|---|---|
| Checkpoint | G |
| Approval status | Approved |
| Approval source | PROMPT-005 §5 (2026-12-17) |
| Original business decisions | B1 |
| Affected open decisions | — |
| Affected open issues | OI-036 (exact security parameters) |
| Affected requirements | FR-AUTH-007, FR-AUTH-016, FR-AUTH-008, NFR-SEC-005 |
| Affected business rules | BR-B017 (new) |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | VF-16 interpretation confirmed |
| Verification method | PAC-AUTH-004, PAC-AUTH-013; scenario E2E-089 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Technical Traceability Matrix](../04-technical-design/TECHNICAL_TRACEABILITY_MATRIX.md) |

**Approved wording.** The 30-minute idle lock applies even during a remembered login of up to 30 days; unlocking requires secure re-authentication. Active authentication is distinguished from remembered-device credentials; a remembered credential never silently bypasses the idle lock; inactivity is enforced on the server; unlock, renewal, absolute expiry, revocation and logout from one or all sessions are defined; session fixation and replay are prevented; reusable credentials are never stored in unsafe browser storage; exact parameters stay consistent with approved requirements or are explicitly proposed.

**Linked artifacts.** WF-13; INV-046; screens SCR-SEL-001, SCR-SEL-041, SCR-SEL-042, SCR-SEL-044, SCR-SHR-001; TD-016.

### RD-G09 — Payment deadline during reconciliation

| Field | Value |
|---|---|
| Checkpoint | G |
| Approval status | Approved |
| Approval source | PROMPT-005 §5 (2026-12-17) |
| Original business decisions | D2.5, D2.6, D2.8 |
| Affected open decisions | — |
| Affected open issues | OI-051 (escalated mismatch resolution authority) |
| Affected requirements | FR-PAY-015, FR-PAY-016, FR-PAY-027, FR-PAY-030, FR-INV-007, NFR-REL-005 |
| Affected business rules | BR-D029 (new) |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | VF-17 'resolved manually, not expired' wording refined: the approved reconciliation window and escalation apply |
| Verification method | PAC-PAY-022; scenario E2E-090 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Technical Traceability Matrix](../04-technical-design/TECHNICAL_TRACEABILITY_MATRIX.md) |

**Approved wording.** Mismatched payments are not automatically expired at the ordinary payment deadline; the approved controlled reconciliation period (24 hours, RD-A02) and escalation rules apply. Ordinary payment expiry is distinguished from reconciliation expiry; evidence and verified payment facts are preserved; inventory is not released prematurely while funds may have been transferred; scheduled jobs cannot expire reconciliation cases incorrectly; indefinite reservation holds are prevented through escalation, monitoring and recorded resolution; late-payment handling is preserved (no re-reservation of an ended order); no automatic fund recovery capability is assumed.

**Linked artifacts.** SM-05, SM-07; INV-043; screens SCR-CUS-021, SCR-SEL-029, SCR-SEL-030; TD-013 §8, TD-021.

### RD-G10 — Store closure security

| Field | Value |
|---|---|
| Checkpoint | G |
| Approval status | Approved |
| Approval source | PROMPT-005 §5 (2026-12-17) |
| Original business decisions | B13, B14 |
| Affected open decisions | — |
| Affected open issues | OI-036 (re-authentication window), OI-047 |
| Affected requirements | FR-AUTH-017, FR-STORE-014, FR-STORE-022 |
| Affected business rules | BR-B018 (new), BR-B009 |
| Release applicability | P0 |
| External dependencies | — |
| Superseded wording | VF-18 proposed operation confirmed |
| Verification method | PAC-STORE-010; scenario E2E-091 |
| Related documents | [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md), [SRS](SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Technical Traceability Matrix](../04-technical-design/TECHNICAL_TRACEABILITY_MATRIX.md) |

**Approved wording.** Store closure requires recent re-authentication, explicit confirmation and an audit event. Closure eligibility is enforced; a valid recent authentication event is required; explicit confirmation is captured; existing order and refund obligations are preserved; unauthorized closure is prevented; the initiating actor and outcome are recorded; closure history is preserved; closure is never physical data deletion.

**Linked artifacts.** SM-02; INV-047; screens SCR-SEL-014, SCR-SEL-044; TD-013 §10; API `requestStoreClosure`, `finalizeStoreClosure`.

### RD-J01 — Suspicious payment account changes

| Field | Value |
|---|---|
| Checkpoint | J |
| Approval status | Approved |
| Approval source | PROMPT-008 §4 (2026-12-18) |
| Affected open issues | OI-036 |
| Affected requirements | FR-PAY-005, FR-PAY-031 |
| Release applicability | P0 |

**Approved wording.** The four suspicious-payment-change triggers in TD-018 §3.1 were retrieved and reviewed. They are implemented only as review flags where the data exists (recent password change or reset within 24 h; account holder name change; more than 2 changes in 7 days). The "new-device login" and "unverified online orders open" conditions are not evaluated until device recognition and orders exist (extension boundary). Every online payment change already requires manual review (RD-J08), so flags add reasons; they never auto-approve or auto-withdraw a store.

### RD-J02 — Evidence access

| Field | Value |
|---|---|
| Checkpoint | J |
| Approval status | Approved |
| Approval source | PROMPT-008 §4 (2026-12-18) |
| Affected open issues | OI-036 |
| Affected requirements | NFR-SEC-007, FR-ONB-009 |
| Release applicability | P0 |

**Approved wording.** Temporary evidence access links last five minutes, are issued only after authorization, are bound to the requesting administrator and object, and are audited.

### RD-J03 — Upload limits

| Field | Value |
|---|---|
| Checkpoint | J |
| Approval status | Approved |
| Approval source | PROMPT-008 §4 (2026-12-18) |
| Affected open issues | OI-036 |
| Affected requirements | NFR-SEC-007 |
| Release applicability | P0 |

**Approved wording.** Evidence files: 10 MB. Imports: 5 MB and 5,000 rows (recorded; imports are not implemented in IM2). Operation-specific limits may be stricter (store branding 5 MB per FR-STORE-005).

### RD-J04 — Rate limiting

| Field | Value |
|---|---|
| Checkpoint | J |
| Approval status | Approved |
| Approval source | PROMPT-008 §4 (2026-12-18) |
| Affected open issues | OI-015, OI-036 |
| Affected requirements | NFR-SEC-010 |
| Release applicability | P0 |

**Approved wording.** Existing proposed rate limits stay configurable values. Behaviour behind shared mobile networks is validated during later load testing; the development tunnel's shared bucket is not a production model.

### RD-J05 — Administrator MFA windows

| Field | Value |
|---|---|
| Checkpoint | J |
| Approval status | Approved |
| Approval source | PROMPT-008 §4 (2026-12-18) |
| Affected open issues | OI-036 |
| Affected requirements | FR-ADMIN-013, NFR-SEC-015 |
| Release applicability | P0 |

**Approved wording.** MFA challenge window five minutes; MFA step-up freshness five minutes (approved). The separate ten-minute enrolment-only session is unchanged.

### RD-J06 — Administrator lifecycle

| Field | Value |
|---|---|
| Checkpoint | J |
| Approval status | Approved |
| Approval source | PROMPT-008 §4 (2026-12-18) |
| Affected open issues | OI-054 |
| Affected requirements | FR-ADMIN-013 |
| Release applicability | P0 |

**Approved wording.** Administrator management APIs, deactivation and controlled MFA recovery are deferred to IM8. At least two active administrators are required before the pilot; this is not a prerequisite for local development.

### RD-J07 — Seller verification

| Field | Value |
|---|---|
| Checkpoint | J |
| Approval status | Approved |
| Approval source | PROMPT-008 §4 (2026-12-18) |
| Affected open issues | OI-004 |
| Affected requirements | FR-ONB-001 to FR-ONB-010 |
| Release applicability | P0 |

**Approved wording.** Manual administrator review, verified Telegram account linking and the approved phone verification requirements are retained. Successful verification is never simulated.

### RD-J08 — Payment account ownership

| Field | Value |
|---|---|
| Checkpoint | J |
| Approval status | Approved |
| Approval source | PROMPT-008 §4 (2026-12-18) |
| Affected open issues | OI-028 |
| Affected requirements | FR-PAY-005, FR-PAY-031 |
| Release applicability | P0 |

**Approved wording.** Payment configuration and ownership verification workflows are implemented (manual administrator review of seller-provided evidence, TOD-07). Unverified online payment accounts are never enabled. No real payment processing.

### RD-J09 — Store limits

| Field | Value |
|---|---|
| Checkpoint | J |
| Approval status | Approved |
| Approval source | PROMPT-008 §4 (2026-12-18) |
| Affected open issues | — |
| Affected requirements | FR-STORE-002, FR-ADMIN-017 |
| Release applicability | P0 |

**Approved wording.** Default three stores per seller, with configurable and audited per-seller exceptions.

### RD-J10 — Development scope

| Field | Value |
|---|---|
| Checkpoint | J |
| Approval status | Approved |
| Approval source | PROMPT-008 §4 (2026-12-18) |
| Affected open issues | — |
| Affected requirements | IMP-001 |
| Release applicability | P0 |

**Approved wording.** Seller onboarding, store management, Telegram linking, tenant isolation and associated testing are combined in IM2. The current UX/UI design and local infrastructure are retained.

### Checkpoint K — IM2 remediation decisions (PROMPT-008.1, 2026-12-18)

| ID | Decision | Approval source | Affected requirements | Notes |
|---|---|---|---|---|
| RD-K01 | Seller phone verification uses **Telegram contact sharing** for the pilot: the seller enters a number in the dashboard, opens a one-time bot link (10 minutes) and shares the contact with the bot's request-contact button. The server accepts it only from the seller's verified Telegram account in a private chat, when the contact's `user_id` equals the sender, the message is not forwarded, the number equals the entered number and the challenge is open (five attempts). Recorded limitation: Telegram does not formally guarantee that the shared number is the user's own current number; it is the number registered to the Telegram account. SMS OTP may be added later. Not proof of legal identity (B3). | Product owner answer in the PROMPT-008.1 session, 2026-12-18 | FR-ONB-001, IR-VER-001, OI-004, OI-061, TOD-09 | Resolves the method part of OI-004/OI-061; no SMS provider selected |
| RD-K02 | Seller business profile: **proposal only** for owner review (no new personal or business data collected in IM2). | Product owner answer in the PROMPT-008.1 session, 2026-12-18 | AC-T008-025 to AC-T008-028 | See IMP-008 §5 |
| RD-K03 | (Owner K1) Seller business profile: private seller identity is separate from public store information; seller types INDIVIDUAL and BUSINESS; legal name or business name; registration number and business address are conditional and stay behind explicit policy gates (platform settings, off by default) because the legal conditions are uncertain; verified phone and Telegram identity are reused, never duplicated; individuals are never required to register a company. Existing approved sellers are not downgraded: the profile is not a verification prerequisite in IM3 (transition policy recorded in IMP-009). Supersedes RD-K02 (proposal only). | Product owner, PROMPT-009 §5 K1, 2026-12-18 | FR-ONB, AC-T008-025 to 028 | IMP-009 §4 |
| RD-K04 | (Owner K2) Required store disclosures: standardized structure (seller identity, support contact, delivery and pickup, payment methods and currency, returns and refunds, privacy notice, terms, registration where legally applicable) reusing existing store, fulfillment, payment and policy data; bilingual; versioned. Completeness is separate from legal approval; the legal approval gate (OI-019) stays enforced for publication and for real paid orders; no seller-controlled approval toggle; synthetic content is never presented as legally approved. | Product owner, PROMPT-009 §5 K2 | FR-STORE-009, OI-019 | IMP-009 §5 |
| RD-K05 | (Owner K3) Production malware scanner selection deferred to staging preparation; fail-closed evidence quarantine retained (OI-064). | Product owner, PROMPT-009 §5 K3 | NFR-SEC-007 | — |
| RD-K06 | (Owner K4) Remaining suspicious payment-change triggers are completed when their data sources exist (orders, device recognition); no fabricated signals; real payment processing stays disabled. | Product owner, PROMPT-009 §5 K4 | TD-018 §3.1, OI-063 | — |
| RD-K07 | (Owner K5) English and Khmer continue; native-speaker review is mandatory before the pilot; machine translations are never presented as reviewed. | Product owner, PROMPT-009 §5 K5 | TOD-16 | — |
| RD-K08 | (Owner K6) At least two active, independently accessible administrator accounts before pilot operation; administrator lifecycle stays in IM8. | Product owner, PROMPT-009 §5 K6 | RD-J06 | — |
| RD-K09 | (Owner K7) Temporary Cloudflare Quick Tunnels remain the local development ingress; named tunnel deferred; procedures documented (gateway, tunnel, readiness checks, menu, webhook, BotFather Main Mini App, removal, hostname changes). | Product owner, PROMPT-009 §5 K7 | OI-060 | TD-020 §10 |
| RD-K10 | (Owner K8) Remaining IM2 closure work is combined with IM3 catalog and inventory; all security, legal and release blockers remain. | Product owner, PROMPT-009 §5 K8 | Roadmap IM3 | IMP-009 |
| RD-L01 | (Owner PR-01, Checkpoint L) Telegram-first seller authentication: New sellers can begin inside Telegram without website registration; Telegram identity is linked only to an explicitly established seller account; Telegram authentication supports ordinary seller operations; a recovery email is required before publication; a password supports the optional website and sensitive operations; payment-detail changes require additional authentication; existing seller accounts remain accessible; account takeover, duplicate linking, unauthorized role elevation and unsafe recovery are prevented. | Approved with modification | Supersedes RD-B01 in part (seller login is no longer username and password only; the password path remains for the website). B1-A2. |
| RD-L02 | (Owner PR-02, Checkpoint L) Application structure: One central Telegram bot; separate Seller Mini App and Customer Mini App; optional seller website; private administrator website; shared backend and reusable frontend packages; separated seller, customer and administrator authorization contexts; a Telegram user may be both seller and customer; administrator functions are never exposed through a public Mini App gateway. | Approved | — |
| RD-L03 | (Owner PR-03, Checkpoint L) Product publication intent: Two explicit actions, Add to store and Save as draft; a product is never published merely because a price was entered; an eligible product may be activated through Add to store; public visibility still depends on store publication, product eligibility, moderation and safeguards. | Approved with modification | Modifies the PR-03 recommendation (automatic showing) as conditioned by the owner. |
| RD-L04 | (Owner PR-04, Checkpoint L) Release scope: Release 1.0: Telegram-first onboarding, store creation and customization, products, images, categories, variants, basic inventory, sharing, storefront, search and details, cart and checkout, essential payments, delivery and pickup, orders, essential cancellation and refunds, essential notifications, basic sales summary, minimum administration, security and legal safeguards. Release 1.1: low-stock alerts, bulk stock, per-SKU thresholds, image-to-variant linking, simple promotions. Release 2: advanced analytics, customer directory, reorder, CSV import and export, automatic currency conversion (deferred, not removed). Release 3: ownership transfer, staff accounts, subscription billing, branded bots, automatic KHQR verification (may be brought forward if justified and approved). Excel import and the redundant analytics export are removed from the planned scope with CSV alternatives retained; no working code or data structure is removed. | Approved with modification | — |
| RD-L05 | (Owner PR-05, Checkpoint L) Product lifecycle presentation: Show in store, Hide from store, Show again, Archive permanently; reversible hiding is the normal action; permanent archiving is an advanced, explicitly confirmed action; history, obligations, inventory and quota rules preserved. Resolves OI-069. | Approved | — |
| RD-L06 | (Owner PR-06, Checkpoint L) Payment, fulfillment and refunds: Cash on delivery; manual KHQR and bank transfer verification; seller-managed delivery; customer pickup; essential cancellation and refund handling; no custody of funds. Existing deadlines, reservation rules, refund obligations, dispute handling and reconciliation safeguards are unchanged; material conflicts are escalated. | Approved conditionally | Exact workflows reconciled with approved business rules in the order milestone; legal inputs OI-017, OI-021, OI-046. |
| RD-L07 | (Owner PR-07, Checkpoint L) Minimum administration: Seller verification, store moderation, product moderation, privacy-protected business profile review, account suspension, payment-related issue review, legal approval records (MFA, legal reference, dual approval, based on actual legal review) and audit history. OI-019 is not resolved without genuine legal evidence; OI-070 remains open until the screens are implemented and verified. | Approved | — |
| RD-L08 | (Owner PR-08, Checkpoint L) Roadmap and success metrics: The revised 15-stage roadmap direction is approved. Numerical success targets require review; suggested design targets: store setup under 5 minutes active, simple product under 30 seconds, stock update under 15 seconds, sharing in 2–3 taps, checkout under 2 minutes, all ordinary seller operations inside Telegram. External waiting time is excluded. | Approved conditionally | Exact targets confirmed after the UX audit (TASK-011 evaluates them). |
| RD-M01 | (Owner Q1, Checkpoint M) Existing Telegram verification and bot notification links are **not** sign-in links. Linking an existing account for Telegram sign-in needs explicit proof of account ownership; links are never converted silently. | Approved with safeguards (owner, PROMPT-014A §4, 2026-12-21) | FR-AUTH-022, PDV2-021 D-02, D-03 | `seller_telegram_auth_link`; password proof in `linkSellerAccountWithTelegram` (PROMPT-014A B4) |
| RD-M02 | (Owner Q2) Verified Telegram identity, notification destination and seller sign-in link are separate concepts. Unlinking ends Telegram seller sessions. Changing the identity needs ownership confirmation, a notification and renewed verification. The last usable sign-in or recovery method cannot be removed. | Approved with safeguards (owner, PROMPT-014A §4, 2026-12-21) | FR-AUTH-022, PDV2-021 D-02 | `unlinkTelegramSignIn` (recent password, `LAST_SIGN_IN_METHOD`); identity change through a new verification remains IM2 behaviour |
| RD-M03 | (Owner Q3) The Seller Mini App uses a separate short-lived credential kept in memory: 30 minutes idle, 24 hours maximum; fresh launch data after expiry; reload, reopen, replay and Telegram Web considered; replay protection is never weakened. | Approved with safeguards (owner, PROMPT-014A §4, 2026-12-21) | FR-AUTH-026, PDV2-021 D-06, D-08 | `auth_session.credential_type = MINI_APP` (PROMPT-014A B3, B5) |
| RD-M04 | (Owner Q4) Telegram sign-in alone never authorizes sensitive operations. Payment changes, store closure, changing an existing recovery email and other recent-authentication operations need a password and its recent confirmation. The first password and first email may use a fresh Telegram sign-in with controls and notifications; takeover during enrolment is guarded against. | Approved with safeguards (owner, PROMPT-014A §4, 2026-12-21) | FR-AUTH-017, FR-AUTH-024, FR-AUTH-025, PDV2-021 D-05, D-07 | Mini App sessions never carry recent authentication; `enrolSellerPassword`, `setRecoveryEmailWithCode` (PROMPT-014A B6) |
| RD-M05 | (Owner Q5) A verified recovery email is required before publishing, resuming or reinstating a store, enforced on the server. The legal gate stays closed. | Approved with safeguards (owner, PROMPT-014A §4, 2026-12-21) | FR-AUTH-023, PDV2-021 D-13 | Checklist item `RECOVERY_EMAIL` (PROMPT-014A A1) |
| RD-M06 | (Owner Q6) `Idempotency-Key` is required for variant creation; the website client and the contract change together. | Approved with safeguards (owner, PROMPT-014A §4, 2026-12-21) | FR-CAT-003, PDV2-021 D-16 | PROMPT-014A A2 |
| RD-M07 | (Owner Q7) Short single-use email codes in the Mini App; the website link flow stays. Rate limits, attempt limits, expiry, secure storage and invalidation on address change. | Approved with safeguards (owner, PROMPT-014A §4, 2026-12-21) | FR-AUTH-023, PDV2-021 D-04 | `RecoveryEmailCodes` (PROMPT-014A B7) |
| RD-M08 | (Owner Q8) Quick product is one logical operation (simple product, first photo, price, initial stock) with Add to store and Save as draft; an ineligible product stays a draft; transactional consistency plus compensation for stored files. | Approved with safeguards (owner, PROMPT-014A §4, 2026-12-21) | FR-CAT-020, PDV2-021 D-14 | `createQuickProduct` (PROMPT-014A A6); Telegram photo screens wait for OI-076 |
| RD-M09 | (Owner Q9) A separate test bot and a temporary seller tunnel are approved in principle; the owner creates the bot and supplies credentials. The existing TeleCart bot, menu, webhook and Main Mini App stay unchanged without explicit authorization; no public tunnel before the owner confirms the testing session. | Approved with safeguards (owner, PROMPT-014A §4, 2026-12-21) | PDV2-021 D-23, D-24, OI-076 | Procedure only (PROMPT-014A §9); nothing executed |
| RD-M10 | (Owner Q10) Placeholder terms in development only; the accepted terms version is recorded; real seller onboarding is blocked until approved terms exist (OI-057). | Approved with safeguards (owner, PROMPT-014A §4, 2026-12-21) | FR-AUTH-020, OI-057 | `terms_version_accepted` recorded for Telegram registrations (PROMPT-014A B2) |
| RD-N01 | (Owner Q-B1, Checkpoint N) Logo, banner, KHQR image, ownership evidence and other uploads in the Seller Mini App are deferred until real-device upload testing passes (OI-076). Screens explain the deferral; no evidence requirement is removed. | Approved (owner, PROMPT-014B §0, 2026-12-21) | IMP-018 Q-B1, FR-STORE-023, FR-PAY-005 | PROMPT-014B: no upload controls in the Seller Mini App |
| RD-N02 | (Owner Q-B2) Messaging with the isolated test bot is allowed for testing phone verification and notices, in the isolated environment only, opened per owner-confirmed session. The development bot is never used. Implementation approval only; no indefinite public exposure. | Approved (owner, PROMPT-014B §0, 2026-12-21) | IMP-018 Q-B2, OI-082, RD-M09, ADR-036 | PROMPT-014B batch L |
| RD-N03 | (Owner Q-B3) Existing verified Telegram identities are preserved. Linking Telegram sign-in never replaces a different verified identity or notification destination; changing the verified identity needs the established secure verification workflow. Sellers registering in Telegram count as Telegram-verified (FR-ONB-011) when that identity is not verified for another seller. | Approved (owner, PROMPT-014B §0, 2026-12-21) | IMP-018 Q-B3, OI-083, FR-ONB-011, RD-M01, RD-M02 | PROMPT-014B batch A |
| RD-N04 | (Owner Q-B4) Store sharing and QR codes are implemented with publication gates: public sharing and QR only for stores that are publicly available; draft stores show the intended link with an explanation. | Approved (owner, PROMPT-014B §0, 2026-12-21) | IMP-018 Q-B4, FR-STORE-024 | PROMPT-014B batch J |
| RD-N05 | (Owner Q-B5) Permanent store closure stays on the seller website for now; the Seller Mini App does not offer it. | Approved (owner, PROMPT-014B §0, 2026-12-21) | IMP-018 Q-B5, FR-STORE closure | PROMPT-014B |
| RD-N06 | (Owner Q-B6) Security notices (Telegram sign-in linked, first password set and other affected security events) go to authorized, verified destinations: the verified recovery email and the seller's active bot notification link. Never to a newly linked sign-in identity that is not the notification destination. | Approved (owner, PROMPT-014B §0, 2026-12-21) | IMP-018 Q-B6, OI-081, FR-AUTH-022, FR-AUTH-024 | PROMPT-014B batch B |
| RD-N07 | (Owner Q-B7) PROMPT-014B covers store onboarding and management; catalog, inventory and deferred images are PROMPT-014C, which is not authorized to begin. | Approved (owner, PROMPT-014B §0, 2026-12-21) | IMP-018 Q-B7 | — |

### Checkpoint O — Seller experience simplification and fulfillment redesign (PROMPT-014B.1, 2026-12-22)

Direction approved by the owner in PROMPT-014B.1 §1. RD-O05 to RD-O08 answer the four questions this revision raised under RD-L06 (new deadline, financial obligation or policy), asked and answered on 2026-12-22 before any affected behaviour was built. Earlier decisions keep their IDs and text; what they lose is stated in the "Supersedes" column. Platform policy wording, the return rules and the delivery fee refund rule stay subject to legal review (OI-019, OI-021); nothing here is legal approval.

| ID | Decision | Status | Supersedes or modifies | Effect |
|---|---|---|---|---|
| RD-O01 | (Owner PROMPT-014B.1 §1, §5) TeleCart centrally manages versioned platform terms, privacy notice and standard commerce rules (minimum customer protections), in Khmer and English. Sellers do not write them; they read and accept the versions in force once per store, and every acceptance is recorded. Platform content is never shown as legally approved before the authorized approval process (OI-019); synthetic content exists only in isolated testing and blocks publication. Seller-specific disclosures are derived from the business profile and store settings where possible. | Approved (owner, PROMPT-014B.1 §1, 2026-12-22) | Modifies RD-K04 (seller-written privacy notice and store terms no longer required); earlier seller texts are kept | `platform_policy_version`, `store_policy_acknowledgment`; checklist item `PLATFORM_POLICIES`; disclosure section `PLATFORM_POLICIES` (PROMPT-014B.1 batch A) |
| RD-O02 | (Owner §1, §6) Three independently selectable fulfillment methods: **store pickup**, **delivery by app** (the seller books an outside service such as Grab or PassApp per order; illustrative names, no integration or partnership), **delivery by store** (the seller's own delivery). One or more may be enabled; at least one usable method (pickup needs a location) is required to publish; drafts may be incomplete. Existing delivery settings map to delivery by store; no seller is classified as using delivery apps without choosing it. | Approved (owner, 2026-12-22) | Modifies D3.1 / FR-FUL-001 (two methods become three) | `fulfillment_config.delivery_by_app_enabled`, `delivery_by_store_enabled` (V202612220001) |
| RD-O03 | (Owner §1, §7) The customer chooses fulfillment after choosing products. Submitting creates an **order request** ("Confirm order request"); the seller then confirms it. Payment is never requested against an unconfirmed total. | Approved (owner, 2026-12-22) | Modifies the checkout order in CUSTOMER_SHOPPING_WORKFLOW and FR-CHK-003 placement | Design only in PROMPT-014B.1; built in the ordering milestone |
| RD-O04 | (Owner §1, §8) Delivery fees are quoted by the seller **per order** when confirming (with an optional estimate), not predefined per zone. Before the quote the customer sees the product subtotal and "delivery fee to be confirmed", never zero and never a final total. Quotes are immutable versions; a changed amount needs renewed customer acceptance. Pickup carries no fee. | Approved (owner, 2026-12-22) | Supersedes D3.2 zone fees and FR-FUL-002, FR-FUL-005, FR-CHK-006 (zone fee at checkout); modifies BR-D020 to per-order quoting. Zone data is kept, unused. | Mandatory zones removed from setup and publication (batch A); quote records designed for the ordering milestone |
| RD-O05 | (Owner answer 1, 2026-12-22) After the seller confirms an amount that differs from what the customer submitted (any delivery quote), the customer has **2 hours** to accept it. Stock stays reserved meanwhile. On expiry the order expires, the reservation is released and both parties are told. The seller confirmation deadline (D1.5, default 24 hours) is unchanged. | Approved (owner, 2026-12-22) | New deadline under RD-L06; extends D1.5 / FR-ORDER-007 with a customer step | Design only; new order state "Awaiting customer acceptance" in SM-04 (ordering milestone) |
| RD-O06 | (Owner answer 2) Pickup orders need **no second acceptance** when the seller confirms without changing the amount: they go straight to payment or the cash arrangement, as before. Any changed amount still needs acceptance (RD-O05). | Approved (owner, 2026-12-22) | — | Design only |
| RD-O07 | (Owner answer 3) Return preferences replace free-text return policies: **Returns within 7 days**, **Exchanges within 7 days**, or **Standard platform rules only**. Mandatory consumer rights and TeleCart's standard rules for faulty, wrong or not-as-described items always apply; there is no "no returns" option. A choice applies to new orders; existing versions and order snapshots are kept. Wording is test-only until OI-021 and OI-019. | Approved (owner, 2026-12-22) | Supersedes the seller-authored window and conditions of FR-RET-009 for new versions (earlier written versions stay valid until replaced) | `store_policy_version.policy_model = STANDARD`, `return_preference` (batch A) |
| RD-O08 | (Owner answer 4) Delivery fee refunds follow one **standard platform rule**: the delivery fee is refunded when the seller is at fault (faulty, wrong or missing item, or the seller cancels); otherwise it is not refunded. No seller input. Subject to legal review. | Approved (owner, 2026-12-22) | Modifies RD-G03 (store-disclosed delivery fee refund policy becomes a platform rule) | STANDARD versions record `delivery_fee_refundable = CONDITIONAL` (batch A) |
| RD-O09 | (Owner §1, §9) A successful order request automatically notifies the seller through the TeleCart bot (durable outbox, retries, audit, Mini App fallback), with minimal customer data and a secure **View order** action. Accept and decline happen in the authenticated Seller Mini App, not by bot buttons (see the notification design in PROMPT_014B1_IMPLEMENTATION_RECORD §9). | Approved direction (owner, 2026-12-22); button set decided by RD-P03 (2026-12-23) | Extends FR-NOTIF-005 / FR-ORDER-004 | Design only; ordering milestone |
| RD-O10 | (Owner §1) Third-party delivery stays manual in the MVP: no booking, quotation, tracking or delivery payment integration with Grab, PassApp or others. | Approved (owner, 2026-12-22) | — | Screens say TeleCart does not book delivery |
| RD-O11 | (Derived from RD-O04 and RD-O05, owner-confirmed in answer 1) The online payment deadline (D2.5 / RD-A02, 30 minutes) starts when the customer accepts the final amount, or at seller confirmation when no acceptance is needed (RD-O06). It never runs while the customer waits for a quote. | Approved (owner, 2026-12-22) | Modifies the start point of D2.5 / RD-A02 only; duration unchanged | Design only; ordering milestone |

### Checkpoint P — Business decision finalization (PROMPT-014B.3, 2026-12-23)

Five decisions approved by the owner in PROMPT-014B.3 §3 after the decision brief in [IMP-021 §6](../05-implementation-planning/PROMPT_014B2_SECURITY_REMEDIATION_RECORD.md#6-decision-brief-owner-decisions-nothing-implemented). **Approval is not implementation**: none of these behaviours is built; each belongs to the milestone named under Effect. Questions the owner left open are recorded as OI-087 to OI-089.

| ID | Decision | Status | Supersedes or modifies | Effect |
|---|---|---|---|---|
| RD-P01 | (Owner §3 decision 1, resolves OI-084) Platform policies are administered centrally by an authorized platform administrator, in Khmer and English, as immutable versions. A draft becomes active only after approval by a **different** administrator (no self-approval); approve and publish require the existing administrator MFA and recent re-authentication. Author, reviewer, approval time, effective version and reason are recorded; earlier versions and order snapshots are kept; sellers cannot edit platform content; seller acceptances stay traceable. Legal approval (OI-019) remains a separate mandatory gate. | Approved (owner, 2026-12-23) | Completes RD-O01 (administration path) | Requirement FR-POL-005; administration milestone. No administration module built now |
| RD-P02 | (Owner decision 2, resolves OI-085) A quote has at most **three versions**: version 1 is the initial quote, versions 2 and 3 are revisions, all before the customer accepts. Every version is immutable and kept for audit; only the latest valid version can be accepted; accepting a superseded version fails safely; revision and acceptance are serialized atomically; a third revision (fourth version) is refused; an accepted amount never changes; revisions never create additional reservations; no payment deadline starts before acceptance. The customer is notified of every change. | Approved (owner, 2026-12-23) | Replaces the "revision not offered" interim rule in SM-04 §5a | FR-ORDER-023; ordering milestone. Deadline effect of a revision is **not decided** (OI-087) |
| RD-P03 | (Owner decision 3, resolves OI-086) For the MVP, seller order notifications in Telegram carry only a secure **View order** action: no Accept, Decline, payment confirmation or other order-changing buttons, and no order mutation through bot callbacks. Every order management action happens in the authenticated Seller Mini App, which checks seller identity, store ownership and order authorization on opening. Messages contain order reference, store, product and variant summary, quantities, product subtotal, fulfillment method, delivery fee status and order status, and minimal customer data; durable delivery, retries and audit stay. | Approved (owner, 2026-12-23) | **Amends D5.3** (amendment D5.3-A1 in [BUSINESS_DECISIONS §10](../00-discovery/BUSINESS_DECISIONS.md#10-decision-amendments)); supersedes for the MVP FR-NOTIF-010, FR-NOTIF-011 and FR-NOTIF-012 and the action buttons of BOT-01; completes RD-O09 | FR-NOTIF-021; bot experience revised; ordering milestone |
| RD-P04 | (Owner decision 4, confirms RD-O07) The 7-day return and exchange window runs from the **order completion time recorded by the server**, never from device time. The policy version in force is kept with the order; customers see their eligibility; the period is never shortened silently; return, refund and complaint workflows are unchanged; mandatory consumer rights override any incompatible preference. Subject to legal review (OI-021, OI-019); not legal approval. | Approved (owner, 2026-12-23) | Refines RD-O07 (start point) | FR-RET-020; calendar-day, time-zone and exception questions open (OI-089); ordering and returns milestones. Current seller and storefront wording says "of receiving" (OI-090) |
| RD-P05 | (Owner decision 5, confirms RD-O05) The 2-hour quote acceptance deadline is calculated on server time and shown to the customer as an expiry time; **one reminder is sent before expiry** through the authorized notification channel; acceptance after expiry is refused; unanswered quotes expire under SM-04 and their reservations are released; expired quotes create no payment obligation; **administrators cannot extend the deadline**; expiry is idempotent and safe against a simultaneous acceptance. No automatic extension, no unlimited hold. | Approved (owner, 2026-12-23) | Refines RD-O05 | FR-ORDER-024; reminder timing not decided (OI-088); ordering milestone |

### Checkpoint Q — Ordering deadlines, return period, wording and seller tabs (PROMPT-015, 2026-12-23)

Five owner decisions given in PROMPT-015 §3; they resolve OI-087 to OI-091. **Approval is not implementation**: only RD-Q04 (a wording change) is carried out now; the others are built in the milestones named under Effect.

| ID | Decision | Status | Supersedes or modifies | Effect |
|---|---|---|---|---|
| RD-Q01 | (Resolves OI-087, option C) Each quote version gets its own 2-hour acceptance window, but no version can be accepted later than 4 hours after version 1 was issued: `quoteExpiresAt = min(versionIssuedAt + 2 h, version1IssuedAt + 4 h)`, on server time. The limit of three versions (RD-P02) and "only the latest valid version can be accepted" are unchanged. The seller confirmation deadline (24 h, RD-O05/FR-ORDER-021) ends when version 1 is issued; the quote windows start there, so the longest stock hold is seller deadline + 4 h + the payment deadline (RD-O11). | Approved (owner, 2026-12-23) | Completes RD-P02 and RD-P05 (deadline effect of a revision) | FR-ORDER-023, FR-ORDER-024, INV-052; ordering milestone (PROMPT-016) |
| RD-Q02 | (Resolves OI-088) One reminder 30 minutes before the applicable quote expires; pending reminders are cancelled when the quote is accepted, declined, expires or is replaced; a reminder is delivered at most once; the durable notification outbox is used. When a revision leaves less than 30 minutes before the 4-hour limit, the behaviour is **not decided** (OI-092) and is not built until the owner approves it. | Approved (owner, 2026-12-23) | Completes RD-P05 (reminder timing) | FR-ORDER-024; ordering milestone |
| RD-Q03 | (Resolves OI-089) The return period is counted in Cambodia calendar time (`Asia/Phnom_Penh`, UTC+7, no daylight saving). The deadline is the **end of the seventh calendar day after the calendar day of the server-recorded order completion**; an unverified customer receipt date is never used. Subject to legal approval and mandatory consumer protections (OI-021, OI-019); exceptions (perishable, hygiene, custom-made) stay open for legal review. Examples in FR-RET-020. | Approved (owner, 2026-12-23) | Refines RD-P04 (counting rule) | FR-RET-020; returns milestone. No return processing built now |
| RD-Q04 | (Resolves OI-090) The return-choice wording in the seller website, Seller Mini App and customer Mini App says the 7 days run "after the order is completed" (English and Khmer), not "of receiving". Historical policy versions and acknowledgments are not rewritten (the wording is interface text; stored versions hold only the choice code). Native Khmer review (OI-055) and legal approval (OI-019) stay open. | Approved (owner, 2026-12-23) | Corrects interface text of RD-O07 | **Implemented in PROMPT-015** (IMP-024 §3) |
| RD-Q05 | (Resolves OI-091) Future Seller Mini App tabs: **Home, Products, Orders, Stock**; store settings move under Home when Orders is built. The current tabs (Home, Products, Stock, Store) stay until then. | Approved (owner, 2026-12-23) | Confirms PRV-012A §1; ends the temporary Store tab when Orders exists | NAV_SELLER_MINI_APP updated now; tab change in the ordering milestone |


### Checkpoint R — Short quote reminder window (PROMPT-016A, 2026-12-24)

One owner decision given in PROMPT-016A §3; it resolves OI-092. **Approved, not implemented**: quotes, revisions, their expiry and reminders are built in PROMPT-016B.

| ID | Decision | Status | Supersedes or modifies | Effect |
|---|---|---|---|---|
| RD-R01 | (Resolves OI-092, option A) When a revised quote has **less than 30 minutes** left before its expiry (RD-Q01: `min(versionIssuedAt + 2 h, version1IssuedAt + 4 h)`), no separate reminder is sent; the revision notification states the exact expiry time (Cambodia time). All other rules stay: 2-hour window, at most two revisions, a fresh 2-hour window per revision capped at 4 hours after version 1, only the latest valid version can be accepted, one reminder 30 minutes before expiry when applicable, obsolete reminders cancelled on accept, decline, expiry or replacement, server time only. | Approved (owner, 2026-12-24) | Completes RD-Q02 (edge case) | FR-ORDER-024; PROMPT-016B. Not built in PROMPT-016A |

**Boundary and scheduler behaviour (specification for PROMPT-016B).** At the moment a quote version is issued the server computes `expiresAt` and `remindAt = expiresAt − 30 min`.

- If `remindAt` is **after** the issue time (more than 30 minutes left), one reminder row is written to the outbox in the same transaction as the quote version, due at `remindAt`.
- If `remindAt` is at or before the issue time (30 minutes or less left), no reminder row is written; the revision notification carries the expiry time. Exactly 30 minutes counts as "no separate reminder", because the reminder would fall at the same instant as the revision message. This reading does not change what the customer is told (the expiry time is always stated) and is recorded here for the owner's review rather than as a new decision.
- When the reminder becomes due, the worker re-reads the quote under lock and sends only if that version is still the latest, unanswered and not expired; otherwise the row is marked cancelled. Accepting, declining, expiring or replacing a version cancels its pending reminder in the same transaction. Retries never send twice (one logical event per version; the existing outbox claim and done marking).
- A reminder that could not be delivered before expiry is dropped, never sent late. Expiry itself does not depend on the reminder.

Examples (Cambodia time): version 1 issued 09:00 expires 11:00, reminder 10:30. Version 2 issued 10:15 expires 12:15 (cap 13:00), reminder 11:45. Version 3 issued 12:40 expires 13:00 (cap), 20 minutes left: no separate reminder; the revision message says "expires at 13:00".

### Checkpoint S — Open order requests per customer (PROMPT-016B, 2026-12-24)

One owner decision given in PROMPT-016B §4; it resolves OI-093. Implemented in PROMPT-016B ([IMP-026](../05-implementation-planning/PROMPT_016B_IMPLEMENTATION_RECORD.md)).

| ID | Decision | Status | Supersedes or modifies | Effect |
|---|---|---|---|---|
| RD-S01 | (Resolves OI-093) A customer may have at most **5 open order requests per store**: requests waiting for the seller's confirmation or for the customer's acceptance of a quote. Confirmed, rejected, cancelled and expired orders do not count. The limit is a platform setting (default 5). It is enforced on the server, atomically with order creation (the customer's per-store record is locked before counting), so concurrent requests cannot exceed it; a retry of an already created request returns that request and uses no extra slot. Lowering the limit keeps existing orders and refuses new requests until the count is below the limit. When the limit is reached the customer is told why and pointed to My orders. No other quota is introduced. | Approved | Adds to FR-CHK-012, FR-ORDER-001 | Residual risk: up to 5 open requests per customer per store can hold stock for the seller deadline plus the acceptance window; several accounts can multiply this (OI-093 note) |

### Checkpoint T — Payments, fulfillment and customer messaging (PROMPT-016C, 2026-12-25)

Four owner decisions: RD-T01 and RD-T04 were given in PROMPT-016C §4 and §14; RD-T02 and RD-T03 are the owner's answers to the two questions asked during PROMPT-016C discovery (2026-12-25). Implemented in PROMPT-016C ([IMP-027](../05-implementation-planning/PROMPT_016C_IMPLEMENTATION_RECORD.md)).

| ID | Decision | Status | Supersedes or modifies | Effect |
|---|---|---|---|---|
| RD-T01 | **Customer Telegram messaging is optional and transactional only.** TeleCart asks once, at a natural point after the customer's first order request, through Telegram's own write-access prompt; it does not ask again after a refusal, and the customer can turn messages on or off later in My orders. Without permission the customer can still shop and order; My orders stays the authoritative record. Messages cover order events only (no marketing or promotion), carry a single "View order" button, and leave out bank details, payment evidence, full addresses and pickup codes. The destination is always the Telegram account that signed in to the Mini App (validated launch data), never a value sent by the app. Sending stops when the customer turns messages off, blocks the bot or the destination is refused by Telegram. | Approved | Adds to FR-NOTIF-015, FR-NOTIF-021; consistent with RD-P03 (View order only) | No new notification preferences beyond on/off; no marketing |
| RD-T02 | **Payment report without an image until uploads are allowed.** While Mini App uploads stay closed (OI-076), the customer reports a KHQR or bank-transfer payment with "I have paid" and an optional transaction reference; the report moves the payment to Pending verification and is never proof. The seller may also verify a payment as soon as the money is in the store's own account, before the customer reports (checklist still required). Image evidence is added when OI-076 closes. | Approved | Modifies FR-PAY-009 (image optional until OI-076 closes) and FR-PAY-011 (precondition also Awaiting payment) | Evidence images remain pending OI-076 |
| RD-T03 | **Pickup code with a recorded override.** When a pickup order is Ready for pickup the customer sees a 6-digit, single-use code in My orders (never in Telegram messages or seller screens). The seller enters it to record collection. Five wrong entries lock code entry for that order for 15 minutes. If the customer cannot show the code, the seller can record collection with a written reason; the override is audited. | Approved | Adds to FR-FUL-009, FR-FUL-011 | Protects against mistaken handover; override keeps a dead-phone customer able to collect |
| RD-T04 | **Quote reminder at exactly 30 minutes.** Correcting PROMPT-016B: when a quote leaves more than 30 minutes **or exactly 30 minutes** before it expires, one reminder is scheduled 30 minutes before expiry (for exactly 30 minutes the reminder is due at once). Only a revision that leaves less than 30 minutes gets no separate reminder; its notice carries the exact expiry time. Obsolete reminders are still cancelled. | Approved | Modifies RD-R01 (its "exactly 30 minutes: no reminder" reading) | Reminder rule and database check change in PROMPT-016C |


### Checkpoint U — Exceptions: pickup preparation, cash differences, delivery-fee refunds, escalation and restricted sellers (PROMPT-017, 2026-12-25)

Five owner decisions given in PROMPT-017 §4, resolving OI-094 to OI-098 (raised in PROMPT-016C). Implemented in PROMPT-017 ([IMP-028](../05-implementation-planning/PROMPT_017_IMPLEMENTATION_RECORD.md)). Provenance check (PROMPT-017 §2): RD-T02 and RD-T03 are the owner's own answers to the two questions asked during PROMPT-016C discovery on 2026-12-25 (recorded in Checkpoint T); they were not inferred.

| ID | Decision | Status | Supersedes or modifies | Effect |
|---|---|---|---|---|
| RD-U01 | (Resolves OI-094) **Pickup preparation before online payment verification.** A pickup order paid online may be prepared and marked Ready for pickup before the payment is verified. Collection, the pickup verification that completes the handover, inventory settlement and order completion stay blocked until the online payment is verified. Ready for pickup is refused while a payment mismatch or reconciliation is unresolved. Cash at pickup is unchanged. | Approved | Confirms FR-FUL-008; corrects the cross-state compatibility matrix (STATE_MACHINES §13) | Behavior already built in PROMPT-016C; documents reconciled |
| RD-U02 | (Resolves OI-095) **Cash differences.** A shortfall is collected; an excess is returned or, if it cannot be returned at once, kept as an outstanding refund obligation; a wrong recording is corrected with an audited correction that preserves the original amount. Completion stays blocked while a difference is unresolved. Sellers cannot waive a difference. A customer who refuses to settle leaves the order in an escalated exception state. | Approved | Completes FR-PAY-018 | New seller action `recordCashAdjustment`; append-only cash events |
| RD-U03 | (Resolves OI-096) **Delivery-fee refunds are fault based, subject to disclosed policies and legal approval.** Until legal approval, refunds keep full protection: no delivery-fee deduction is applied, customer-fault deductions are not activated, and a seller's fault declaration alone never reduces the customer's entitlement. The fault model may be recorded and tested but deductions stay disabled. | Approved | Modifies RD-O08 and RD-G03 application (deductions deferred to legal approval) | `refund_obligation.delivery_fee_deduction` fixed at 0 by a database check |
| RD-U04 | (Resolves OI-097) **Minimum administrator escalation tools and a 48-hour maximum hold.** Administrators get an escalation queue with case detail and authorized actions. An unverified online payment can hold stock for at most 48 hours from the authoritative payable time; at that point the remaining reservations are released once, the unresolved financial claim is kept, and ordinary fulfillment of that order is refused. The rule never applies to verified paid orders. A payment established later follows the late-payment rule (no re-reservation; refund obligation). | Approved | Completes FR-PAY-027, RD-G09 (monitoring and recorded resolution) | Columns `stock_hold_deadline`, `stock_released_at`; `order_escalation` queue |
| RD-U05 | (Resolves OI-098) **Restricted seller obligations.** An ordinary restriction (seller Restricted, store Suspended) blocks new business (new order acceptance, quotes, publication, unauthorized payment destination changes) but lets the seller complete existing obligations: reject pending requests, resolve payments, fulfil confirmed orders, process returns, record refunds and settle cash. A strict lockdown (Security lockdown, for fraud, security incidents or account compromise) blocks seller mutations; orders, financial obligations and audit records are kept and unresolved obligations go to administrator handling. Paid orders are never cancelled silently and customer entitlements are never erased. | Approved | Completes RD-G06 | Lockdown cases (SELLER_LOCKDOWN) in the escalation queue |

### Checkpoint V — After-sales completion: proportional fee refunds, exchanges, faulty-product claims, business days and corrections (PROMPT-017.1, 2026-12-25)

Four owner decisions given in PROMPT-017.1 §4, resolving OI-099 to OI-102 (raised in PROMPT-017), and three owner answers given on 2026-12-25 during PROMPT-017.1 discovery to questions the approved requirements did not settle (exchange proposal acceptance window, replacement delivery fee, late-claim decision). Implemented in PROMPT-017.1 ([IMP-029](../05-implementation-planning/PROMPT_0171_IMPLEMENTATION_RECORD.md)). All monetary rules remain subject to legal approval (OI-019); none of them activates a customer-fault deduction (RD-U03 stays in force).

| ID | Decision | Status | Supersedes or modifies | Effect |
|---|---|---|---|---|
| RD-V01 | (Resolves OI-099) **Proportional delivery-fee refunds.** When items are returned for a refund, the refundable delivery fee is the original delivery fee × value of the returned merchandise ÷ original merchandise value (after discounts), calculated cumulatively over all returns of the order at the currency scale (KHR 0, USD 2, half up), never above the original fee and never above the order's total refundable entitlement. Responsibility (seller, defective, wrong item, customer, disputed) is recorded; until the legal policy is approved the protective treatment applies whatever responsibility is recorded, and customer-fault deductions stay disabled. Settled refunds are never changed. | Approved; implementation status in IMP-029 | Modifies the PROMPT-017 interim rule (fee refunded only when the last unit came back) and FR-RET-011 | Every partial return carries its share of the delivery fee. |
| RD-V02 | (Resolves OI-100) **Exchanges use linked replacement orders.** After inspection the seller proposes replacement items (catalog prices); the customer accepts explicitly; acceptance creates one linked replacement order and reserves its stock atomically; a higher value is paid on the replacement order through the normal payment flow, a lower value creates a refund obligation on the original order. The original order is never modified; replacement stock is deducted once at the normal settlement point; the exchange is complete when the replacement order completes. An exchange without an open or accepted proposal may instead be resolved as a refund, never crediting the same units twice. | Approved; implementation status in IMP-029 | Replaces the PROMPT-017 interim stop at Inspected (EXCHANGE_SETTLEMENT_PENDING) | Exchanges can be settled end to end. |
| RD-V03 | (Resolves OI-100, second part) **Faulty-product claims after the return period.** A defective, wrong, incomplete or not-as-described item may be reported after the 7-day period as a separate claim (text only while uploads are closed, OI-076). The seller approves or declines with a reason (owner answer 2026-12-25); every decline automatically opens an administrator case, so a possible statutory or warranty right is never closed by the seller alone. Claims are never approved automatically and no time limit is enforced in the app pending legal and warranty review (OI-019). | Approved; implementation status in IMP-029 | — | The 7-day voluntary window is unchanged (RD-Q03). |
| RD-V04 | **Exchange proposal acceptance window: 2 hours** (owner answer 2026-12-25), with the quote reminder rules (RD-Q01, RD-R01 as modified by RD-T04): one reminder 30 minutes before expiry. Nothing is reserved before acceptance; an expired proposal lapses and the seller may propose again or resolve the claim as a refund. | Approved; implementation status in IMP-029 | — | No open-ended replacement holds. |
| RD-V05 | **Replacement delivery fee** (owner answer 2026-12-25). Faulty, wrong or not-as-described items: the replacement's delivery or pickup costs the customer nothing. Change-of-mind exchanges: pickup is free; a delivery fee may be stated in the proposal and must be accepted explicitly by the customer. | Approved; implementation status in IMP-029 | — | No unannounced replacement charge. |
| RD-V06 | (Resolves OI-101) **Business days.** The refund initiation target stays 3 business days in Cambodia time, now excluding Saturdays, Sundays and official Cambodian public holidays configured by administrators (date, names, official source, audited versions). No external holiday API. Each deadline is stored with the calendar version used and is never recalculated; calendar changes never move existing deadlines. Administrators see when a year's calendar is not configured. The 24-hour acknowledgment target is unchanged. | Approved; implementation status in IMP-029 | Modifies FR-RET-019 (weekends only in PROMPT-017) | Holidays count once configured. |
| RD-V07 | (Resolves OI-102) **Administrator approval of financial corrections.** A seller correction that reduces an established cash difference, that changes cash recorded on a completed order, or that reduces or removes a refund obligation is a proposal: nothing changes until an administrator approves it with recent MFA; approval revalidates the current state, refuses stale proposals and applies once, keeping the original records. Order completion is blocked while such a correction is pending. Additional cash actually collected and excess cash actually returned stay normal events without approval. | Approved; implementation status in IMP-029 | Replaces the PROMPT-017 after-the-fact correction review case | Corrections cannot silently reduce what is owed. |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial register of 60 review decisions. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
| 1.2.0 | 2026-12-17 | TASK-005 | Checkpoint G decisions RD-G01 to RD-G10 (78 review decisions). |
| 1.3.0 | 2026-12-18 | TASK-008 | Checkpoint J decisions RD-J01 to RD-J10 (88 review decisions). |
| 1.4.0 | 2026-12-18 | TASK-008.1 | Checkpoint K: RD-K01 (Telegram contact phone verification) and RD-K02 (business profile proposal only). |
| 1.5.0 | 2026-12-18 | TASK-009 | Owner Checkpoint K items K1 to K8 recorded as RD-K03 to RD-K10. |
| 1.6.0 | 2026-12-19 | TASK-011 | Checkpoint L (product revision PR-01 to PR-08) recorded as RD-L01 to RD-L08; RD-B01 superseded in part by RD-L01. |
| 1.7.0 | 2026-12-21 | TASK-014A | Checkpoint M: owner decisions Q1 to Q10 on the Seller Mini App identity (PDV2-021 §5) recorded as RD-M01 to RD-M10, approved with safeguards. |
| 1.8.0 | 2026-12-21 | TASK-014B | Checkpoint N: owner decisions Q-B1 to Q-B7 (IMP-018 §8) recorded as RD-N01 to RD-N07. |
| 1.9.0 | 2026-12-22 | TASK-014B.1 | Checkpoint O: seller experience simplification and fulfillment redesign recorded as RD-O01 to RD-O11, including the owner's answers on the 2-hour acceptance deadline, pickup acceptance, return preferences and delivery fee refunds. Superseded parts of D3.2, RD-K04, RD-G03, FR-FUL-002, FR-FUL-005, FR-CHK-006 and FR-RET-009 named; nothing renumbered or deleted. |
| 1.10.0 | 2026-12-23 | TASK-014B.3 | Checkpoint P: RD-P01 to RD-P05 (OI-084 to OI-086 resolved; RD-O05 and RD-O07 refined); D5.3 amended (D5.3-A1); RD-O09 status updated. Nothing renumbered or deleted. |
| 1.11.0 | 2026-12-23 | PROMPT-015 | Checkpoint Q: RD-Q01 to RD-Q05 (OI-087 to OI-091 resolved); RD-Q04 wording implemented; OI-092 raised for the reminder edge case. Nothing renumbered or deleted. |
| 1.12.0 | 2026-12-24 | PROMPT-016A | Checkpoint R: RD-R01 (OI-092 resolved, option A) with the boundary and scheduler specification; approved, not implemented (PROMPT-016B). Nothing renumbered or deleted. |
| 1.13.0 | 2026-12-24 | PROMPT-016B | Checkpoint S: RD-S01 (OI-093 resolved: 5 open requests per customer per store, platform-configurable); implemented. Nothing renumbered or deleted. |
| 1.14.0 | 2026-12-25 | PROMPT-016C | Checkpoint T: RD-T01 (optional transactional customer messaging), RD-T02 (payment report without image until OI-076; seller may verify before a report), RD-T03 (pickup code with recorded override), RD-T04 (reminder at exactly 30 minutes, modifies RD-R01). Nothing renumbered or deleted. |
| 1.15.0 | 2026-12-25 | PROMPT-017 | Checkpoint U: RD-U01 (pickup preparation before verification, resolves OI-094), RD-U02 (cash differences, OI-095), RD-U03 (fault-based delivery-fee refunds, deductions disabled until legal approval, OI-096), RD-U04 (escalation tools and 48-hour maximum hold, OI-097), RD-U05 (restricted seller obligations and strict lockdown, OI-098). RD-T02 and RD-T03 provenance confirmed. Nothing renumbered or deleted. |
| 1.16.0 | 2026-12-25 | PROMPT-017.1 | Checkpoint V: RD-V01 (proportional delivery-fee refunds, OI-099), RD-V02 and RD-V03 (linked replacement orders and late faulty-product claims, OI-100), RD-V04 and RD-V05 (owner answers: 2-hour proposal window, replacement delivery fee), RD-V06 (business days with configured public holidays, OI-101), RD-V07 (administrator approval of financial corrections, OI-102). Nothing renumbered or deleted. |
