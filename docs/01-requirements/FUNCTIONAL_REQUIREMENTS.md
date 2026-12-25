# TeleCart — Functional Requirements

| Attribute | Value |
|---|---|
| Document ID | FRD-001 |
| Version | 1.11.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-25 |
| Purpose | Define testable functional behavior for the TeleCart MVP (P0, P1) and record P2 boundaries. |
| Scope | All four interfaces: Customer Mini App, Seller Web Dashboard, TeleCart Bot, Platform Administration Dashboard. Implementation-independent. |
| Related documents | [Business Requirements](BUSINESS_REQUIREMENTS.md), [Stakeholders and Actors](STAKEHOLDERS_AND_ACTORS.md), [Non-Functional Requirements](NON_FUNCTIONAL_REQUIREMENTS.md), [Data Requirements](DATA_REQUIREMENTS.md), [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md), [Business Policies](../00-discovery/BUSINESS_POLICIES.md) |
| Relevant decisions | All checkpoints A–E (see each requirement and the [Traceability Matrix](REQUIREMENTS_TRACEABILITY_MATRIX.md)) |

---

## 1. Conventions

- **SHALL** marks mandatory behavior. **SHALL NOT** marks prohibited behavior. Requirements avoid unmeasurable words; where a number is not confirmed it is marked *proposed* and tracked as an open decision (OD) in [Requirements Validation](REQUIREMENTS_VALIDATION.md#5-open-decision-register) or an open issue (OI) in [Risks and Assumptions](../00-discovery/RISKS_AND_ASSUMPTIONS.md#5-open-issues).
- Identifiers: `FR-<DOMAIN>-<nnn>`. Identifiers are stable and never reused.
- Each domain starts with **domain defaults** for authorization and exception behavior. A requirement field showing "Domain default" applies those defaults; requirement-specific text adds to them.
- Actors: see [Stakeholders and Actors](STAKEHOLDERS_AND_ACTORS.md). "System" means automatic platform behavior.
- Business rules (BR) and decisions are not restated in full; follow the references.
- State names follow the canonical state machines in [State Machines](../02-workflows/STATE_MACHINES.md) (for example *Pending confirmation*, *Pending verification*, *Reconciliation required*). User-facing labels are defined separately in the product design documents.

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

## 2. Cross-domain invariants

These invariants hold across all domains. Each is enforced by the listed requirements and traced to its source.

| ID | Invariant | Source decisions | Business rules | Enforced by | Unresolved portion |
|---|---|---|---|---|---|
| XI-01 | Every order belongs to exactly one store. | A3, D1.1 | BR-D001 | FR-ORDER-001, FR-CART-011 | — |
| XI-02 | Every store has exactly one primary owner. | B5, B6 | BR-B004 | FR-STORE-017, FR-STORE-016 | — |
| XI-03 | Every sellable product has at least one SKU. | C1.2 | BR-C001 | FR-CAT-002, FR-CAT-003, FR-CAT-014 | — |
| XI-04 | SKU codes are unique within a store. | C2.2 | BR-C002 | FR-CAT-008, FR-CAT-009, FR-DATA-006 | — |
| XI-05 | Available inventory cannot become negative. | C2.1, C2.3 | BR-C003, BR-C017 | FR-INV-002, FR-INV-011 | Exception process for adjustments below reserved (OI-023) |
| XI-06 | Cart operations do not reserve inventory. | C2.3 | — | FR-CART-006 | — |
| XI-07 | Successful order submission reserves inventory atomically. | C2.3 | BR-C004, BR-D003 | FR-INV-003, FR-INV-004, FR-CHK-011 | — |
| XI-08 | Physical stock is deducted at dispatch or collection. | C2.4 | BR-C016 | FR-INV-008, FR-FUL-007, FR-FUL-009 | Stock handling after failed delivery (OI-009) |
| XI-09 | Duplicate requests cannot create duplicate business transactions. | D1.3, D2.6, D5.3 | BR-D004, BR-D019 | FR-CHK-012, FR-INV-005, FR-PAY-014, FR-NOTIF-014, FR-RET-014, NFR-REL-002 | — |
| XI-10 | Historical order item information remains immutable. | D1.6, D1.7 | BR-C008, BR-D005 | FR-PRICE-010, FR-ORDER-003, DR-032 | — |
| XI-11 | Customers cannot access another customer's orders. | B15 | BR-D018 | FR-AUTH-012, FR-ORDER-013 | — |
| XI-12 | Sellers cannot access unauthorized store information. | B5, E3.5 | BR-B006, BR-D006 | FR-AUTH-012, NFR-SEC-003 | — |
| XI-13 | Online payments require actual seller verification. | D2.3, D2.6 | BR-D008, BR-D009 | FR-PAY-010, FR-PAY-011 | — |
| XI-14 | Online payments are verified before dispatch or collection. | D2.2, D2.6 | BR-D007 | FR-FUL-007, FR-FUL-009, FR-NOTIF-012 | — |
| XI-15 | TeleCart never takes custody of customer payments. | A10 | — | FR-PAY-022, FR-PAY-023 | — |
| XI-16 | Refund amounts cannot exceed eligible received payments. | D4.5 | BR-D013 | FR-RET-013 | — |
| XI-17 | Returned goods require inspection before sellable restock. | D4.6 | BR-C012, BR-D014 | FR-RET-011, FR-INV-021 | — |
| XI-18 | Telegram notification failures do not cause order data loss. | D5.5 | BR-D017 | FR-NOTIF-019, NFR-AVAIL-003 | — |
| XI-19 | Telegram order actions require authorization. | D5.3 | BR-D016 | FR-NOTIF-013, NFR-SEC-009 | — |
| XI-20 | Sensitive business operations produce audit records. | B14 | BR-B007 | FR-GOV-001, FR-GOV-002, NFR-SEC-011 | Audit retention period (OI-008) |
| XI-21 | Suspended stores cannot receive new orders. | B13 | BR-B008 | FR-STORE-013, FR-CHK-013 | Open-order handling on suspension (OI-016) |
| XI-22 | Archived products cannot be newly purchased. | C3.6 | BR-C009 | FR-CAT-015, FR-SHOP-015, FR-CART-010 | — |
| XI-23 | Commercial safety gates pass before real paid pilot orders. | E4.1 | — | FR-GOV-007, BREQ-031 | Legal disclosures (OI-019) and legal review (RISK-031 to RISK-039) |

## 3. Functional requirements by domain

### 3.1 Authentication and identity (FR-AUTH)

Seller, customer and administrator identity, sessions, recovery and authorization boundaries. Sellers authenticate with username and password only (RD-B01); customers with validated Telegram identity (RD-B02, RD-B11); administrators with controlled provisioning and mandatory MFA (RD-B10). Telegram verification of sellers (FR-ONB-002) and bot linking (FR-NOTIF-002) are not login methods. Detailed security parameters are finalized in security architecture (OI-036).

**Domain defaults.** Authorization: Unauthenticated requests are permitted only for registration, login and recovery entry points. Every other request SHALL carry a validated identity and be authorized on the server. Exceptions: Authentication failures SHALL return a generic error that does not reveal whether an account exists.

#### FR-AUTH-001 — Seller registration with username and password

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | A4, A6, B1, RD-B01 | BREQ-001 | BR-B002 | FR-AUTH-013, FR-AUTH-014 |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Revision (RD-L01):** username and password registration remains available for the optional seller website and recovery; it is not a prerequisite — sellers can start in Telegram (FR-AUTH-020).
- **Requirement:** The system SHALL allow a person to register a seller account with a unique username and a password.
- **Preconditions:** The person does not have a seller account.
- **Expected behavior:** A seller account is created with verification status Not submitted. Registration also requires a recovery email address (FR-AUTH-002). Telegram identity is verified separately during seller verification (FR-ONB-002) and is not a login method.
- **Validation rules:** The username SHALL be unique after normalization (FR-AUTH-013). The password SHALL meet the password policy defined in security architecture (OI-036).
- **Exception behavior:** If the normalized username is taken, registration is refused with a generic message that does not reveal other account details.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given an unused username, when registration completes with a valid password and recovery email, then exactly one seller account exists with verification status Not submitted and the password is stored only as a hash.

#### FR-AUTH-002 — Recovery email registration and verification

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B1, RD-B01, RD-D13 | BREQ-001 | BR-B002 | IR-VER-002 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL require each seller account to register a recovery email address and SHALL verify control of it before it is used for recovery.
- **Preconditions:** A seller account exists.
- **Expected behavior:** A verification message is sent to the address; the address is marked verified when the seller completes it. The recovery email is used only for password reset and security notifications (RD-D13), never as a login identifier.
- **Validation rules:** A recovery email address SHALL belong to at most one seller account, compared case-insensitively.
- **Exception behavior:** An undeliverable verification message leaves the address unverified; the seller can request a new message within the rate limits (NFR-SEC-010).
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a new seller account, when the seller completes email verification, then the recovery email is marked verified; until then password reset by email is unavailable.

#### FR-AUTH-003 — Seller username and password login

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B1, RD-B01 | BREQ-001 | — | FR-AUTH-007, NFR-SEC-010 |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Revision (RD-L01):** applies to the optional seller website and to re-authentication; ordinary Seller Mini App sign-in follows FR-AUTH-021.
- **Requirement:** The system SHALL authenticate sellers to the web dashboard only by username and password.
- **Preconditions:** The seller account exists and is not in security lockdown.
- **Expected behavior:** A successful login creates a seller session (FR-AUTH-007). No Telegram login, email one-time code or magic-link login is offered to sellers.
- **Validation rules:** Failed attempts SHALL be limited per NFR-SEC-010 (provisional: 5 failures per 15 minutes).
- **Exception behavior:** Login is refused with a generic message for wrong credentials and for accounts in security lockdown; restricted (ordinarily suspended) sellers may sign in with restricted access (FR-AUTH-010).
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a seller, when a correct username and password are presented, then a session is created; when 5 failed attempts occur within 15 minutes, then further attempts are throttled and a security event is logged.

#### FR-AUTH-004 — Seller Telegram login

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| — | Superseded | Store owner | B1, RD-B01 | BREQ-001 | — | IR-TG-005 |

- **Release (RD-L04):** — — disposition SUPERSEDED
- **Replaced by:** FR-AUTH-021 (RD-L01, 2026-12-19).
- **Requirement (superseded — historical wording, not to be implemented):** The system SHALL allow a seller to sign in to the web dashboard using Telegram authentication.
- **Preconditions:** The seller account is linked to a Telegram user ID.
- **Expected behavior:** Superseded by RD-B01: seller dashboard authentication is username and password only. Telegram identity remains required for seller verification (FR-ONB-002) and for customers (FR-AUTH-005).
- **Validation rules:** Authentication data older than the accepted maximum age SHALL be rejected (NFR-SEC-004).
- **Exception behavior:** If the Telegram user is not linked to any seller account, the system offers registration (FR-AUTH-001).
- **Authorization:** Domain default.
- **Acceptance conditions:** Not applicable (superseded).

#### FR-AUTH-005 — Customer identity through the Mini App

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | B2, B15, RD-B02, RD-B11 | BREQ-012 | — | IR-TG-001, IR-TG-004 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL identify customers automatically from their Telegram identity in the Mini App, without a separate sign-up.
- **Preconditions:** The customer opens a TeleCart storefront in the Telegram Mini App.
- **Expected behavior:** On first validated use, the system creates one platform-wide customer identity for the Telegram user ID (B15). Store-specific customer records are created only when the customer interacts with a store (DR-003).
- **Validation rules:** Only server-validated Mini App identity data SHALL be used (FR-AUTH-006).
- **Exception behavior:** If identity validation fails, published storefronts remain browsable read-only (RD-B02); cart, checkout, order history, returns and other customer-specific operations are refused.
- **Authorization:** Customers access only their own identity, carts and orders (FR-AUTH-012).
- **Acceptance conditions:** Given a valid Mini App launch, when the storefront loads, then the customer is identified by Telegram user ID without entering credentials.

#### FR-AUTH-006 — Server-side Telegram identity validation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B2, RD-B11 | BREQ-001, BREQ-012, BREQ-028 | — | IR-TG-004, OI-029 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL validate all Telegram identity data on the server before trusting it, and SHALL NOT trust identity fields supplied by the client without validation.
- **Preconditions:** Any request carrying Telegram identity data.
- **Expected behavior:** Validation follows Telegram's current published method for Mini App init data and Telegram login data (IR-TG-004). The validated Telegram user ID is the only identity key used.
- **Validation rules:** Invalid signatures, missing fields, replayed data and data older than the accepted freshness (provisional: login handshake at most 5 minutes) SHALL cause rejection. Payload freshness is distinct from the TeleCart Mini App session lifetime (provisional: at most 24 hours).
- **Exception behavior:** Rejected validation is logged as a security event (NFR-OBS-004).
- **Authorization:** Applies to all actors.
- **Acceptance conditions:** Given tampered init data, when it is submitted, then the request is rejected and a security event is logged.

#### FR-AUTH-007 — Seller session management

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B1, RD-B03, RD-G08 | BREQ-001, BREQ-028 | BR-B017 | NFR-SEC-005 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL expire seller sessions after 30 minutes of inactivity and remembered logins after at most 30 days, and SHALL provide current-session logout.
- **Preconditions:** The seller has signed in.
- **Expected behavior:** Remembered login SHALL NOT bypass the idle lock or the re-authentication required for sensitive operations (FR-AUTH-017). After 30 minutes of inactivity the session is locked even within the remembered period, and unlocking requires the password to be re-entered (RD-G08); a remembered-device credential only identifies the device and never unlocks a session by itself. Logout invalidates the session on the server.
- **Validation rules:** Expired or revoked sessions SHALL NOT authorize any request.
- **Exception behavior:** Session expiry during an unsaved edit returns the seller to login; unsaved changes may be lost and the seller is warned.
- **Authorization:** Sessions authorize only the owning seller.
- **Acceptance conditions:** Given an expired session, when any dashboard request is made, then it is refused and the seller is asked to sign in.

#### FR-AUTH-008 — Session revocation on sensitive changes

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B14, B1, RD-B03, RD-B04, RD-B06 | BREQ-028 | BR-B010 | OD-003 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL revoke the seller's other active sessions when the password or recovery email changes or payment configuration changes, and SHALL revoke ordinary sessions when the account is suspended or locked down.
- **Preconditions:** The seller changes password, recovery email or payment configuration, or an administrator suspends or locks down the account.
- **Expected behavior:** The current session remains valid after a seller-initiated change; all other sessions are revoked.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given two active sessions, when the password is changed in one, then the other session is refused on its next request.

#### FR-AUTH-009 — Password reset through verified recovery email

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B1, RD-B01, RD-D13 | BREQ-001 | — | FR-AUTH-002, OI-036 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let a seller reset a forgotten password through a single-use, time-limited reset link sent to the verified recovery email.
- **Preconditions:** The seller cannot sign in.
- **Expected behavior:** Completing a reset revokes all sessions and sends a security notification. Sellers without a verified recovery email recover through platform support with manual identity checks recorded in the audit log.
- **Validation rules:** Reset tokens SHALL be single-use and expire; token design is finalized in security architecture (OI-036). Reset requests are limited (provisional: 3 per hour per account).
- **Exception behavior:** Requests for unknown usernames receive the same response as known ones to prevent account enumeration.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a used reset token, when it is presented again, then it is refused and a security event is logged.

#### FR-AUTH-010 — Seller account restriction and security lockdown

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | B13, B14, B3, RD-B06, RD-G06 | BREQ-027 | BR-B008 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow a platform administrator to place a seller account under restriction or security lockdown, and to reinstate it, each with a recorded reason.
- **Preconditions:** An administrator decides to suspend a seller account.
- **Expected behavior:** Restriction (ordinary suspension or verification loss): new orders, new publication and payment configuration changes are blocked; the seller keeps restricted access to resolve existing orders, cancellations, returns and refunds; a restricted seller may reject pending orders but cannot accept them (RD-G06). Security lockdown (suspected compromise, fraud or serious incident): all sessions are revoked, sign-in is refused and the account is resolved only by an administrator (FR-ADMIN-019).
- **Validation rules:** A reason SHALL be required.
- **Exception behavior:** Domain default.
- **Authorization:** Platform administrator only; audited.
- **Acceptance conditions:** Given a restricted seller with an open order, when the seller signs in, then they can update that order but cannot publish a store, accept a new order or change payment details.

#### FR-AUTH-011 — Telegram and email identity linking

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| — | Superseded | Store owner | B1, RD-B01 | BREQ-001 | — | OI-018 |

- **Release (RD-L04):** — — disposition SUPERSEDED
- **Replaced by:** FR-AUTH-022 (RD-L01, 2026-12-19).
- **Requirement (superseded — historical wording, not to be implemented):** The system SHALL allow a seller to link a Telegram identity and a confirmed email address to the same seller account.
- **Preconditions:** The seller is signed in.
- **Expected behavior:** Superseded by RD-B01: Telegram and email are no longer seller login identities. Telegram verification is FR-ONB-002; bot linking is FR-NOTIF-002; recovery email is FR-AUTH-002.
- **Validation rules:** Each Telegram user ID and each email address SHALL belong to at most one seller account.
- **Exception behavior:** Linking conflicts are refused with guidance to contact support.
- **Authorization:** Only the account owner, while signed in; audited.
- **Acceptance conditions:** Not applicable (superseded).

#### FR-AUTH-012 — Server-side authorization boundaries

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B5, B6, B15, E3.5, RD-D04, RD-E06 | BREQ-003, BREQ-026, BREQ-028 | BR-B006, BR-D006, BR-D018, BR-E007 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL authorize every request on the server against the acting identity's role and the target store or customer record.
- **Preconditions:** Any authenticated request.
- **Expected behavior:** Store owners access only stores they own; customers access only their own identity, carts and orders; platform administrators access according to FR-ADMIN-011. Authorization does not rely on identifiers being hidden or unguessable.
- **Validation rules:** Requests for resources outside the actor's scope SHALL be refused.
- **Exception behavior:** Refusals are logged as security events (NFR-OBS-004) without exposing whether the resource exists.
- **Authorization:** Applies to all actors.
- **Acceptance conditions:** Given seller A and store B owned by seller B, when seller A requests any store B resource by identifier, then the request is refused and logged.

#### FR-AUTH-013 — Unique normalized usernames

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B1, RD-B01 | BREQ-001 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL normalize usernames before comparison and SHALL keep normalized usernames unique across seller accounts.
- **Preconditions:** A username is submitted at registration.
- **Expected behavior:** The normalization rule (for example case folding and allowed characters) is finalized in security architecture (OI-036).
- **Validation rules:** Usernames that differ only by case SHALL be treated as the same username.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given an existing username 'ShopA', when 'shopa' is registered, then registration is refused.

#### FR-AUTH-014 — Secure password storage

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B1, RD-B01 | BREQ-028 | — | NFR-SEC-001, OI-036 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL store seller passwords only as salted hashes produced by a slow, memory-hard or adaptive password hashing algorithm, and SHALL never store, log or transmit them in plain text.
- **Preconditions:** A password is set or changed.
- **Expected behavior:** Algorithm and parameters are finalized in security architecture (OI-036).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Applies to all actors.
- **Acceptance conditions:** Given any stored seller credential, when the data store is inspected, then no plain-text or reversibly encrypted password exists.

#### FR-AUTH-015 — Secure password change

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B1, RD-B01, RD-B03 | BREQ-001 | — | FR-AUTH-008 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL require the current password and recent re-authentication to change a password, and SHALL then revoke other sessions and send a security notification.
- **Preconditions:** The seller is signed in.
- **Expected behavior:** The current session remains valid.
- **Validation rules:** The new password SHALL meet the password policy (OI-036).
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given two sessions, when the password is changed in one, then the other is revoked and a security email is sent to the verified recovery email.

#### FR-AUTH-016 — Logout from all devices

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | RD-B03 | BREQ-028 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let a seller revoke all of their active sessions at once.
- **Preconditions:** The seller is signed in.
- **Expected behavior:** All sessions including the current one are invalidated.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given three sessions, when the seller chooses logout from all devices, then all three are refused on their next request.

#### FR-AUTH-017 — Recent re-authentication for sensitive operations

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | RD-B03, RD-B04, RD-F05, RD-G10 | BREQ-028 | BR-B010 | OI-036 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL require recent re-authentication before password changes, recovery email changes, payment account changes, store ownership changes and other high-risk security changes.
- **Preconditions:** The seller attempts a sensitive operation.
- **Expected behavior:** Approved list per RD-F05. Store closure requires recent re-authentication, explicit confirmation and an audit event (RD-G10). The recent window is finalized in security architecture (OI-036); administrator MFA requirements are unchanged.
- **Validation rules:** —
- **Exception behavior:** Without recent re-authentication the operation is refused and re-authentication is requested.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a session older than the recent window, when payment details are changed, then the change is refused until the password is re-entered.

#### FR-AUTH-018 — Credential abuse protection

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | RD-B01, RD-D08 | BREQ-028 | — | NFR-SEC-010 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL protect seller authentication against credential stuffing, brute force and account enumeration using layered rate limits and uniform responses.
- **Preconditions:** Any login, reset or registration attempt.
- **Expected behavior:** Limits apply per account and per network origin, with allowance for shared mobile-network addresses (NFR-SEC-010).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Applies to all actors.
- **Acceptance conditions:** Given 5 failed logins for one account within 15 minutes, when a sixth is attempted, then it is throttled and the response is identical for existing and non-existing usernames.

#### FR-AUTH-019 — Security notification emails

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | RD-D13, RD-B03, RD-B04 | BREQ-028 | — | IR-VER-002 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL send a security notification to the verified recovery email when the password, recovery email or payment configuration changes, when a password reset completes, and when the account is locked down.
- **Preconditions:** A security-relevant event occurs on a seller account.
- **Expected behavior:** Telegram bot notification is also sent where linked.
- **Validation rules:** —
- **Exception behavior:** Email delivery failure is logged; the dashboard shows the event.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a payment configuration change, when it is saved, then a security email and a dashboard notice exist.

### 3.2 Seller onboarding and verification (FR-ONB)

Phone and Telegram verification, manual review and the publishing gate. Verification is **not** proof of legal identity or business legitimacy (BR-B014).

**Domain defaults.** Authorization: The seller acts only on their own verification record; platform administrators review. Verification data is never public (BR-B011). Exceptions: —

#### FR-AUTH-020 — Seller account creation inside Telegram

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Approved revision (TASK-011) | Prospective store owner | RD-L01 (PR-01) | BREQ-001 | BR-L01, BR-L02 | FR-AUTH-006, FR-AUTH-022 |

- **Release (RD-L04):** R1.0
- **Requirement:** The system SHALL let a person create a seller account from the Seller Mini App using server-validated Telegram identity, without website registration.
- **Preconditions:** Valid Telegram initData from the Seller Mini App; the Telegram user is not linked to any seller account.
- **Expected behavior:** After terms acceptance the system creates a seller account, links it to the Telegram user ID (FR-AUTH-022) and records the Telegram account as verified (FR-ONB-011). Username, password and recovery email are optional at this point.
- **Validation rules:** initData signature and freshness (NFR-SEC-004); terms version; one seller account per Telegram user.
- **Exception behavior:** Invalid, stale or replayed initData: refused; Telegram user already linked: the person is signed in instead (FR-AUTH-021).
- **Authorization:** Public within the Seller Mini App; rate-limited; audited.
- **Acceptance conditions:** Given a Telegram user without a seller account, when they accept the terms in the Seller Mini App, then exactly one seller account linked to that Telegram user exists.

#### FR-AUTH-021 — Seller sign-in from validated Telegram identity

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Approved revision (TASK-011) | Store owner | RD-L01 (PR-01); replaces FR-AUTH-004 | BREQ-001 | BR-L01 | FR-AUTH-006, FR-AUTH-022 |

- **Release (RD-L04):** R1.0
- **Requirement:** The system SHALL sign a seller in to the Seller Mini App from server-validated Telegram identity only when an active, explicitly established link to a seller account exists.
- **Preconditions:** Valid initData; an active seller–Telegram link.
- **Expected behavior:** A Seller Mini App session scoped to that seller is created; ordinary seller operations are allowed; sensitive operations follow FR-AUTH-017, FR-AUTH-025.
- **Validation rules:** Signature, freshness and replay protection as for customers (FR-AUTH-006); account restriction state (FR-AUTH-010).
- **Exception behavior:** No active link: offer account creation (FR-AUTH-020) or linking of an existing account (FR-AUTH-022); never grant seller rights from Telegram identity alone.
- **Authorization:** Seller Mini App only; never valid for administrator operations.
- **Acceptance conditions:** Given a Telegram user without a link, when the Seller Mini App opens, then no seller session is created.

#### FR-AUTH-022 — Seller–Telegram account linking and unlinking

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Approved revision (TASK-011) | Store owner | RD-L01 (PR-01); replaces FR-AUTH-011 | BREQ-001 | BR-L01, BR-L02 | RD-B12, FR-NOTIF-002 |

- **Release (RD-L04):** R1.0
- **Requirement:** The system SHALL link a seller account to exactly one Telegram user through an explicit action and SHALL allow unlinking.
- **Preconditions:** Linking an existing account: the seller proves account ownership (password sign-in in the Mini App or a confirmed deep link from the website).
- **Expected behavior:** Link created and audited; one Telegram user can be linked to at most one seller account and one seller account to at most one Telegram user; unlinking ends Seller Mini App sessions immediately.
- **Validation rules:** Duplicate link attempts are refused; linking a restricted account follows FR-AUTH-010.
- **Exception behavior:** Telegram user already linked elsewhere: refused with guidance to unlink first; alert to the seller on every new link.
- **Authorization:** Owner of the seller account; recent re-authentication for unlinking from the website.
- **Acceptance conditions:** Given a Telegram user linked to seller A, when seller B tries to link the same Telegram user, then the link is refused and seller A is unaffected.

#### FR-AUTH-023 — Recovery email required before publication

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Approved revision (TASK-011) | Store owner | RD-L01 (PR-01) | BREQ-001 | BR-L03 | FR-STORE-009 |

- **Release (RD-L04):** R1.0
- **Requirement:** The system SHALL require a verified recovery email before a seller can publish a store.
- **Preconditions:** A seller account created in Telegram without a verified recovery email.
- **Expected behavior:** The publication checklist shows the recovery email as a seller task; publication is refused until it is verified.
- **Validation rules:** Email verification per FR-AUTH-002.
- **Exception behavior:** Unverified email: publication refused with a plain explanation.
- **Authorization:** Owner.
- **Acceptance conditions:** Given a store meeting every other requirement but no verified recovery email, when the seller publishes, then publication is refused.

#### FR-AUTH-024 — Optional password for the website and sensitive operations

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Approved revision (TASK-011) | Store owner | RD-L01 (PR-01) | BREQ-001 | BR-L01 | FR-AUTH-014, FR-AUTH-015 |

- **Release (RD-L04):** R1.0
- **Requirement:** The system SHALL let a seller who started in Telegram set a username and password to use the optional seller website and to re-authenticate sensitive operations.
- **Preconditions:** Signed-in seller without a password.
- **Expected behavior:** Password rules and storage as FR-AUTH-013, FR-AUTH-014; existing website accounts keep working unchanged.
- **Validation rules:** As FR-AUTH-013, FR-AUTH-014.
- **Exception behavior:** Weak or reused password refused.
- **Authorization:** Owner with a fresh Telegram session; audited.
- **Acceptance conditions:** Given a seller created in Telegram, when they set a password, then they can sign in to the website with it.

#### FR-AUTH-025 — Additional authentication for payment-detail changes in Telegram sessions

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Approved revision (TASK-011) | Store owner | RD-L01 (PR-01), RD-B04 | BREQ-017, BREQ-028 | BR-L04 | FR-PAY-005, FR-AUTH-017 |

- **Release (RD-L04):** R1.0
- **Requirement:** The system SHALL require additional authentication beyond the Telegram session for payment-detail changes.
- **Preconditions:** Seller Mini App session.
- **Expected behavior:** Payment-detail changes require the account password (or another approved second factor) within the recent re-authentication window; the existing ownership review (RD-J08) still applies.
- **Validation rules:** Re-authentication window as FR-AUTH-017.
- **Exception behavior:** No password set: the seller is asked to set one first (FR-AUTH-024).
- **Authorization:** Owner.
- **Acceptance conditions:** Given a Telegram-only session, when the seller changes KHQR details, then the change is refused until additional authentication succeeds.

#### FR-AUTH-026 — Separate seller, customer and administrator authorization contexts

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Approved revision (TASK-011) | System | RD-L02 (PR-02) | BREQ-003, BREQ-026, BREQ-028 | BR-L01 | FR-AUTH-012 |

- **Release (RD-L04):** R1.0
- **Requirement:** The system SHALL keep seller, customer and administrator sessions and permissions separate, even when one Telegram user is both a seller and a customer.
- **Preconditions:** —
- **Expected behavior:** Separate session types, origins and route sets; a customer session never grants seller operations and no Mini App session grants administrator operations; administrator functions are never exposed through a Mini App gateway.
- **Validation rules:** Server-side authorization on every request (NFR-SEC-002).
- **Exception behavior:** Wrong context: request refused without revealing data.
- **Authorization:** —
- **Acceptance conditions:** Given a Telegram user who is a customer and a seller, when the customer Mini App calls a seller operation, then it is refused.

#### FR-ONB-001 — Phone number verification

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived — pending OI-004 | Store owner | B3, RD-B05 | BREQ-002 | — | OI-004, IR-VER-001 |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL verify that the seller controls the phone number they submit.
- **Preconditions:** The seller is signed in and has not completed phone verification.
- **Expected behavior:** The verification method and provider are evaluated during architecture (OI-004). The verified number and the verification time are stored. Verification code requests are limited (provisional: 3 per 15 minutes).
- **Validation rules:** Phone numbers SHALL be validated as Cambodian or international E.164 format (accepted country list in OI-004).
- **Exception behavior:** Failed or expired verification attempts may be retried within rate limits (NFR-SEC-010).
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a seller, when they complete phone verification, then the number is marked verified with a timestamp.

#### FR-ONB-002 — Telegram account verification

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B3, RD-B05 | BREQ-002 | — | IR-TG-004 |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL verify that the seller controls a Telegram account through server-validated Telegram identity data obtained by starting the TeleCart Bot from the dashboard; this verification SHALL NOT be usable as a login method.
- **Preconditions:** The seller is signed in.
- **Expected behavior:** The verified Telegram user ID is recorded on the seller's verification record.
- **Validation rules:** Validation per FR-AUTH-006.
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a seller who completes Telegram verification through the bot, then the Telegram verification element is marked complete and no Telegram login path is created.

#### FR-ONB-003 — Verification status

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B3, B4 | BREQ-002 | BR-B001 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL track each seller's verification status as one of: Not submitted, Pending review, Approved, Rejected.
- **Preconditions:** A seller account exists.
- **Expected behavior:** Submission moves the status to Pending review only when phone and Telegram verification are both complete. The seller sees the current status and, if rejected, the reason.
- **Validation rules:** Status changes SHALL follow the allowed transitions: Not submitted → Pending review → Approved or Rejected; Rejected → Pending review on resubmission; Approved → Pending review only by administrator action (re-verification).
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a seller with both elements complete, when they submit, then status is Pending review and the submission appears in the review queue.

#### FR-ONB-004 — Manual verification review

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | B4 | BREQ-002, BREQ-027 | BR-B007 | OI-004 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let a platform administrator approve or reject a pending verification submission.
- **Preconditions:** A submission is Pending review.
- **Expected behavior:** Approval sets status Approved; rejection sets Rejected and requires a reason. The seller is notified by bot where linked and in the dashboard.
- **Validation rules:** Rejection SHALL require a reason (reason list defined in OI-004).
- **Exception behavior:** —
- **Authorization:** Platform administrator only; each decision audited (FR-GOV-001).
- **Acceptance conditions:** Given a pending submission, when an administrator rejects it with a reason, then the seller sees Rejected with the reason and an audit event exists.

#### FR-ONB-005 — Resubmission after rejection

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B4 | BREQ-002 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow a rejected seller to correct their verification details and resubmit.
- **Preconditions:** Status is Rejected.
- **Expected behavior:** Resubmission returns the status to Pending review and keeps the history of earlier decisions.
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a rejected seller, when they resubmit, then status is Pending review and earlier decisions remain visible to administrators.

#### FR-ONB-006 — Store preparation before verification

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | A6 | BREQ-002 | BR-B002 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow an unverified seller to create stores, configure them and prepare catalogs.
- **Preconditions:** The seller is registered but not approved.
- **Expected behavior:** All such content remains unpublished and invisible to customers until the store is published (FR-STORE-010).
- **Validation rules:** Platform limits apply (FR-STORE-002, FR-CAT-006, FR-CAT-007).
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given an unverified seller, when they create a store and products, then the content is saved and not visible in any storefront.

#### FR-ONB-007 — Selling blocked until verification

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B3, B9, RD-B06 | BREQ-002 | BR-B001 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL prevent a seller whose verification is not Approved from publishing a store or accepting orders.
- **Preconditions:** The seller's status is not Approved.
- **Expected behavior:** Publish actions are refused with an explanation. If an approved seller's verification is revoked, the account is restricted per FR-AUTH-010: stores stop accepting new orders while existing orders continue.
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given an unverified seller with a complete store, when they attempt to publish, then the action is refused.

#### FR-ONB-008 — Verification wording

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B4, RD-B05 | BREQ-002 | BR-B014 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL NOT describe seller verification to customers or sellers as proof of legal identity, business registration or legitimacy.
- **Preconditions:** Any display of verification status.
- **Expected behavior:** Approved wording describes only what was checked (phone and Telegram account). Customer-facing badges, if any, use this wording (copy approved in design phase).
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given any screen showing verification status, then its text refers only to phone and Telegram account checks.

#### FR-ONB-009 — Verification data confidentiality

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B3 | BREQ-002, BREQ-028 | BR-B011 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL restrict access to verification data to the seller concerned and authorized platform administrators.
- **Preconditions:** Verification data exists.
- **Expected behavior:** Verification data is never shown in storefronts, exports to other parties or customer interfaces. Administrator access is audited.
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Seller (own record) and platform administrators only.
- **Acceptance conditions:** Given a customer or another seller, when they request any verification field, then access is refused.

#### FR-ONB-010 — Verification scope statement

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B4, RD-B05 | BREQ-002 | BR-B014 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL state wherever verification is shown that phone and Telegram verification do not establish legal business identity.
- **Preconditions:** Verification status is displayed anywhere.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given an approved seller badge, when it is viewed, then the explanation text is available.

### 3.3 Store management (FR-STORE)

Store creation, identity, branding, publication, lifecycle and ownership.

**Domain defaults.** Authorization: Only the owner of the target store may change it (BR-B006). Platform administrators may view stores and perform the administrative actions in §3.17. All denials are logged. Exceptions: Changes that fail validation are rejected as a whole with field-level errors.

#### FR-ONB-011 — Telegram account verified when the seller starts in Telegram

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Approved revision (TASK-011) | Store owner | RD-L01 (PR-01) | BREQ-002 | BR-L01 | FR-AUTH-020 |

- **Release (RD-L04):** R1.0
- **Requirement:** The system SHALL record the seller's Telegram account as verified when the seller account is created or linked from server-validated Telegram identity, without a separate deep-link step.
- **Preconditions:** FR-AUTH-020 or FR-AUTH-022 completed in the Seller Mini App.
- **Expected behavior:** Telegram verification satisfied; phone verification by contact sharing (RD-K01) and administrator review (FR-ONB-004) unchanged.
- **Validation rules:** As FR-ONB-002.
- **Exception behavior:** —
- **Authorization:** System.
- **Acceptance conditions:** Given a seller created in the Seller Mini App, then the Telegram verification requirement is met.

#### FR-STORE-001 — Create store

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B5 | BREQ-003 | BR-B004, BR-B005 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow a seller to create a store, making that seller its single primary owner.
- **Preconditions:** The seller is signed in.
- **Expected behavior:** The store starts Unpublished, with a generated store identifier (FR-STORE-003) and a proposed slug the seller can change.
- **Validation rules:** Store name SHALL be 1–80 characters (proposed); Khmer and Latin scripts permitted.
- **Exception behavior:** Creation is refused when the store limit is reached (FR-STORE-002).
- **Authorization:** Any signed-in seller, for stores they will own.
- **Acceptance conditions:** Given a seller below the store limit, when they create a store, then it exists with that seller as owner and status Unpublished.

#### FR-STORE-002 — Store limit per seller

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | E2.1, RD-E02, RD-G07 | BREQ-003, BREQ-029 | BR-B005, BR-E003, BR-E013 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL limit the number of stores a seller may own to a platform-configured value, default 3.
- **Preconditions:** A seller attempts to create a store.
- **Expected behavior:** Closed stores do not count toward the limit (RD-G07). The count is authoritative on the server and serialized per seller so that concurrent creations cannot exceed the limit; any path that would return a store to a counted state rechecks the limit first. The limit is read from configuration (FR-ADMIN-008); audited exceptions per FR-ADMIN-017; reducing the limit never closes or deletes stores.
- **Validation rules:** —
- **Exception behavior:** At the limit, creation is refused with the limit shown.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given the default configuration and a seller owning 3 stores, when they create a fourth, then creation is refused.

#### FR-STORE-003 — Unique store identifier

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B9 | BREQ-004 | BR-B003 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL assign every store a unique, immutable identifier.
- **Preconditions:** Store creation.
- **Expected behavior:** The identifier is used for all internal references and never reused.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given two stores, then their identifiers differ and do not change after creation.

#### FR-STORE-004 — Storefront slug

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B9, RD-C02 | BREQ-004 | BR-B003 | FR-STORE-020 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL require each store to have a storefront slug that is unique across the platform.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** Proposed format (technical detail): 3–32 characters, lowercase Latin letters, digits and hyphens. The internal store identifier never changes. A slug change keeps the previous slug as a redirect (FR-STORE-020).
- **Validation rules:** Duplicate or reserved slugs SHALL be refused.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given an existing slug, when another store requests it, then the request is refused.

#### FR-STORE-005 — Store logo and banner

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B8 | BREQ-004 | — | OI-014 |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL allow the seller to upload one logo and one banner image per store.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** Images are validated and compressed under the file upload policy (NFR-SEC-007, OI-014) and stored for public display.
- **Validation rules:** Accepted formats and maximum size per OI-014 (proposed: JPEG, PNG, WebP; 5 MB before compression).
- **Exception behavior:** Invalid files are rejected with a reason.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a valid PNG logo, when uploaded, then it appears in the storefront header after publication.

#### FR-STORE-006 — Store description

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B8, C1.5 | BREQ-004, BREQ-030 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow the seller to enter a store description in Khmer, English or both.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** Display language fallback follows FR-LOC-004.
- **Validation rules:** Proposed maximum: 1,000 characters per language.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a description in Khmer only, when an English-language customer views the store, then the Khmer description is shown.

#### FR-STORE-007 — Store theme colors

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B8 | BREQ-004 | — | — |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL allow the seller to choose store theme colors from which the storefront is styled.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** The storefront keeps text contrast at or above the accessibility target (NFR-USE-004); colors that fail contrast are adjusted or refused with an explanation.
- **Validation rules:** Colors SHALL be valid color values.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a chosen primary color, when the storefront loads, then that color is used for primary actions.

#### FR-STORE-008 — Store contact information

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B8, D5.4 | BREQ-004, BREQ-031 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL require the seller to provide store contact details including at least one Telegram contact, and SHALL display them to customers.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** Contact details support direct Telegram communication (D5.4) and the commercial safety gate item G-09.
- **Validation rules:** A Telegram username or link SHALL be present before publication.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a published store, then the storefront shows the store's Telegram contact.

#### FR-STORE-009 — Required store setup

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B9, RD-B08 | BREQ-004 | — | OI-019 |

- **Revised (PROMPT-014B.1, RD-O01, RD-O02):** "applicable policies and disclosures" means a return policy or preference, acceptance of the TeleCart policies in force, and the seller-specific disclosures; a configured fulfillment method means a usable one (pickup needs a location); delivery zones and seller-written privacy notice and terms are no longer required. Legal approval stays a TeleCart gate (OI-019), and synthetic platform policies never satisfy it.
- **Release (RD-L04):** R1.0 — disposition REDESIGN
- **Requirement:** The system SHALL show the seller a store setup checklist and SHALL determine whether required setup is complete.
- **Preconditions:** The seller prepares a store.
- **Expected behavior:** Required items: approved seller verification, valid store name, unique identifier and slug, valid contact information, at least one active valid product, at least one enabled payment method, at least one configured fulfillment method, and applicable policies and disclosures (content pending OI-019). Logo, banner and custom colors are optional.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a store missing a payment method, then the checklist shows that item incomplete and publication is unavailable.

#### FR-STORE-010 — Publish store

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B9, B3, RD-B08 | BREQ-004 | BR-B001 | FR-ONB-007, FR-STORE-009 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow the owner to publish a Draft store only when all publication requirements in FR-STORE-009 are met, and SHALL record the transition Draft → Published.
- **Preconditions:** Seller verification is Approved and required setup is complete.
- **Expected behavior:** Publishing makes the storefront visible through its link and able to accept orders.
- **Validation rules:** Both conditions SHALL be checked at the moment of publication.
- **Exception behavior:** If either condition fails, publication is refused with the missing items listed.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a verified seller with complete setup, when they publish, then the storefront link opens the store and checkout is possible.

#### FR-STORE-011 — Telegram storefront link

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B9 | BREQ-004, BREQ-012 | BR-B003 | IR-TG-003 |

- **Release (RD-L04):** R1.0 — disposition REDESIGN
- **Requirement:** The system SHALL provide each store a unique Telegram link that opens that store in the Mini App.
- **Preconditions:** The store has a slug.
- **Expected behavior:** The link encodes the store slug or identifier as the Mini App start parameter (IR-TG-003). The seller can copy and share it.
- **Validation rules:** —
- **Exception behavior:** Links to unpublished, paused, suspended or closed stores open the corresponding notice (FR-SHOP-013, FR-SHOP-014).
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a published store, when a customer opens its link in Telegram, then that store's storefront is displayed.

#### FR-STORE-012 — Pause and resume store

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B13, RD-B07 | BREQ-005 | BR-B013 | OI-016 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow the owner to pause and resume a published store.
- **Preconditions:** The store is published.
- **Expected behavior:** A Paused store remains publicly readable with a paused notice and accepts no new orders; existing orders continue to be processed by the owner.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a paused store, when a customer attempts checkout, then it is refused with a paused notice.

#### FR-STORE-013 — Suspended store behavior

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B13, RD-B07, RD-B06 | BREQ-005, BREQ-027 | BR-B008 | OI-016 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL prevent a suspended store from receiving new orders and from being resumed by its owner.
- **Preconditions:** An administrator suspended the store (FR-ADMIN-005).
- **Expected behavior:** A Suspended store accepts no new orders and its storefront shows an unavailable notice without the reason. Existing orders, cancellations, returns and refunds continue through restricted owner access (FR-AUTH-010).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Only a platform administrator can reinstate.
- **Acceptance conditions:** Given a suspended store, when checkout is attempted, then it is refused; when the owner tries to resume, then it is refused.

#### FR-STORE-014 — Close store (Closing and Closed)

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B13, RD-B07, RD-F06, RD-G10 | BREQ-005 | BR-B009, BR-B018 | FR-STORE-019 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow the owner to start closing a store, moving it to Closing, and SHALL move it to Closed only when no order, payment, return, dispute or refund obligation remains unresolved.
- **Preconditions:** The store has no open orders (proposed precondition, OI-016).
- **Expected behavior:** A Closing store accepts no new orders. The owner may cancel closure subject to eligibility (FR-STORE-021); Draft stores can be closed directly under controlled closure (FR-STORE-022). Historical records are kept according to the retention policy (OI-008). The slug of a closed store is never reassigned (FR-STORE-020).
- **Validation rules:** Closure SHALL require recent re-authentication, explicit confirmation and an audit event recording the initiating actor and outcome (RD-G10). Closure never physically deletes data.
- **Exception behavior:** Closure is refused while orders are open (proposed).
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given a store with an unresolved refund obligation, when final closure is requested, then the store stays Closing and the blocking obligations are listed.

#### FR-STORE-015 — Request ownership transfer

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived — pending OI-005 | Store owner | B12, RD-B09 | BREQ-005 | BR-B012 | OI-005 |

- **Release (RD-L04):** R3 — disposition DEFER
- **Requirement:** The system SHALL allow a store owner to request transfer of a store to another verified seller account.
- **Preconditions:** The requester owns the store; the recipient has a verified seller account.
- **Expected behavior:** The request records the recipient. Both parties must be verified sellers and outstanding financial obligations must be resolved before approval. Identity evidence requirements are pending OI-005.
- **Validation rules:** The recipient SHALL be below their store limit.
- **Exception behavior:** Requests may be withdrawn before approval.
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given a transfer request, when it is submitted, then ownership is unchanged and the request appears in the administrator queue.

#### FR-STORE-016 — Approve ownership transfer

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Platform administrator | B12, RD-B09 | BREQ-005, BREQ-027 | BR-B004, BR-B012 | OI-005 |

- **Release (RD-L04):** R3 — disposition DEFER
- **Requirement:** The system SHALL change a store's owner only when a platform administrator approves the transfer request.
- **Preconditions:** A transfer request passed the additional identity verification.
- **Expected behavior:** On approval, the store's single owner becomes the recipient atomically; the previous owner's access, payment configuration and store-specific bot linkage are removed; the store accepts no new orders until the new owner's payment configuration is verified; authorized history is preserved; both parties are notified and the transition is audited.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Platform administrator only; audited.
- **Acceptance conditions:** Given an approved transfer, then exactly one owner exists, the previous owner is refused access, and an audit event exists.

#### FR-STORE-017 — Single owner invariant

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B5, B6 | BREQ-003 | BR-B004, BR-B015 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL ensure every store has exactly one primary owner at all times and SHALL NOT support additional seller-side users in the MVP.
- **Preconditions:** Always.
- **Expected behavior:** No employee, manager or staff role exists (B6, B7). Employee management is deferred (FR-PLAN-008).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given any store, then exactly one seller account has owner access and no other seller account has any access.

#### FR-STORE-018 — Store configuration

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C3.2, D1.5, D2.4, D2.5, C2.5, C2.6, D3.1 | BREQ-004 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow the owner to configure store-level settings: primary currency, confirmation deadline, online payment deadline, out-of-stock visibility, quantity visibility, default low-stock threshold, enabled payment methods and enabled fulfillment methods.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** Defaults: confirmation deadline 24 hours, payment deadline 30 minutes, low-stock threshold per FR-INV-014. Changes apply to orders submitted after the change; existing orders keep their deadlines.
- **Validation rules:** Deadlines SHALL be within platform-configured bounds (proposed: confirmation 1–72 hours, payment 10–1,440 minutes).
- **Exception behavior:** Domain default.
- **Authorization:** Domain default; changes audited.
- **Acceptance conditions:** Given a changed payment deadline, then orders confirmed afterwards use the new value and earlier orders are unaffected.

#### FR-STORE-019 — Store lifecycle states

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B13, RD-B07 | BREQ-005 | BR-B008, BR-B009, BR-B013 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL give each store exactly one state of Draft, Published, Paused, Suspended, Closing or Closed, and SHALL accept new orders only in Published.
- **Preconditions:** Any store.
- **Expected behavior:** Allowed transitions are defined in STATE_MACHINES SM-02.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Applies to all actors.
- **Acceptance conditions:** Given a store in each of Paused, Suspended, Closing and Closed, when a customer submits an order, then it is refused.

#### FR-STORE-020 — Slug redirect and non-reuse

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B9, RD-C02 | BREQ-004 | BR-B003 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL redirect a previous slug to the store for 90 days after a change and SHALL never assign a previously published slug to another store.
- **Preconditions:** A store slug has been changed.
- **Expected behavior:** After 90 days, the previous slug shows a neutral 'link no longer active' notice and still cannot be reassigned. Order and store references use the immutable internal identifier.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a slug changed 30 days ago, when a customer opens the old link, then the store opens; given another store, when it requests the old slug, then the request is refused.

#### FR-STORE-021 — Cancel store closure

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Conditional | Store owner | B13, RD-F06 | BREQ-005 | BR-B009 | OI-047 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner cancel a store closure and return the store to Published only when the closure-cancellation eligibility policy is satisfied.
- **Preconditions:** The store is Closing.
- **Expected behavior:** Eligibility conditions are an unresolved policy dependency (OI-047); until defined, the guard is: seller Approved and Active and publication requirements met (existing RD-B07/RD-B08 rules). The transition is audited.
- **Validation rules:** —
- **Exception behavior:** Ineligible requests are refused with the reason.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a Closing store whose seller is Restricted, when closure cancellation is requested, then it is refused.

#### FR-STORE-022 — Controlled closure of Draft stores

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B13, RD-F06 | BREQ-005 | BR-B009 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner close a Draft store, moving it to Closed through Closing, and SHALL record the action.
- **Preconditions:** The store is Draft.
- **Expected behavior:** A Draft store has never accepted orders, so no order obligations exist; the transition is audited and its slug is never reassigned.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a Draft store, when the owner closes it, then it becomes Closed and an audit event exists.

### 3.4 Product catalog (FR-CAT)

Categories, simple and variable physical products, attributes, SKUs, images and product lifecycle.

**Domain defaults.** Authorization: Only the owner of the store may change its catalog (BR-B006). Customers see only active products of published stores (BR-C014). Exceptions: Invalid input is rejected with field-level errors; nothing is partially saved.

#### FR-STORE-023 — Guided store setup

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Approved revision (TASK-011) | Store owner | RD-L04 (PR-04) | BREQ-004 | — | FR-STORE-009 |

- **Release (RD-L04):** R1.0
- **Requirement:** The system SHALL provide one guided setup that collects only essential store information first, saves progress per step and shows the next steps.
- **Preconditions:** Seller with a store in setup.
- **Expected behavior:** Steps: name and link, logo, payment methods, delivery or pickup, return policy, disclosures; each step can be skipped and resumed; items waiting for TeleCart are shown without internal identifiers.
- **Validation rules:** Each step validates as the underlying requirement.
- **Exception behavior:** Step failure keeps entered data.
- **Authorization:** Owner.
- **Acceptance conditions:** Given a new store, when the seller completes the guided steps, then the publication checklist reflects each completed step.

#### FR-STORE-024 — Store sharing

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Approved revision (TASK-011) | Store owner | RD-L04 (PR-04) | BREQ-004, BREQ-012 | — | FR-STORE-011 |

- **Release (RD-L04):** R1.0
- **Requirement:** The system SHALL let the seller share the public store link to Telegram chats, copy it and show it as a QR code, and SHALL keep public store links distinct from private management links.
- **Preconditions:** Published store (sharing of an unpublished store shows that customers will see an unavailable notice).
- **Expected behavior:** Share actions use Telegram client capabilities where available; only the public storefront link is shared.
- **Validation rules:** —
- **Exception behavior:** Sharing unavailable in the client: copy and QR remain.
- **Authorization:** Owner.
- **Acceptance conditions:** Given a published store, when the seller shares it, then the shared content contains only the public store link.

#### FR-STORE-025 — Seller Mini App and optional seller website

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Approved revision (TASK-011) | Store owner | RD-L02, RD-L08 (PR-02, PR-08) | BREQ-004 | — | FR-AUTH-021 |

- **Release (RD-L04):** R1.0
- **Requirement:** The system SHALL make every ordinary seller operation available in the Seller Mini App and SHALL keep the seller website optional.
- **Preconditions:** —
- **Expected behavior:** Ordinary operations: onboarding, store setup, products, categories, variants, images, stock, payments, delivery and pickup, publication, sharing, orders, notifications, sales summary.
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Owner.
- **Acceptance conditions:** Given a seller who never uses the website, then each ordinary operation above can be completed in the Seller Mini App.

#### FR-STORE-026 — Seller home

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Approved revision (TASK-011) | Store owner | RD-L04 (PR-04) | BREQ-004 | — | FR-ANLY-001 |

- **Release (RD-L04):** R1.0
- **Requirement:** The system SHALL provide a seller home showing next setup steps, orders needing action and a basic sales summary for the selected store.
- **Preconditions:** Signed-in seller.
- **Expected behavior:** Store-scoped content; store switching for sellers with several stores.
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Owner.
- **Acceptance conditions:** Given a store with an order needing action, then the seller home shows it.

#### FR-CAT-001 — Categories and subcategories

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C1.1 | BREQ-006 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow the owner to create, rename, reorder and delete categories and subcategories within a store.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** Proposed maximum depth: two levels (category and subcategory). Products may belong to one or more categories (proposed).
- **Validation rules:** Category names SHALL be unique among siblings in the same store.
- **Exception behavior:** Deleting a category with products is refused until products are reassigned (proposed).
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a category with a subcategory, when the storefront loads, then both appear in navigation in the configured order.

#### FR-CAT-002 — Simple product

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C1.2 | BREQ-006 | BR-C001 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow the owner to create a simple physical product, which the system backs with exactly one default sellable SKU.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** The default SKU carries the product's price and inventory.
- **Validation rules:** Name, price and at least one image are required before activation (proposed).
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a new simple product, then exactly one SKU exists for it.

#### FR-CAT-003 — Variable product and variants

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C1.2, C1.3 | BREQ-006 | BR-C001 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow the owner to create a variable product whose variants are combinations of attribute values, each variant being a sellable SKU.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** The owner may enable or disable individual combinations.
- **Validation rules:** A variable product SHALL have at least one enabled variant before activation.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given attributes Size (S, M) and Color (Red), then two variants can be generated and each has its own SKU.

#### FR-CAT-004 — Custom attributes

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C1.3 | BREQ-006 | — | — |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL allow the owner to define custom product attributes and their values, in Khmer, English or both.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** Attributes are store-specific.
- **Validation rules:** Attribute names SHALL be unique within a product.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a custom attribute Material with values Cotton and Silk, then it can be used to generate variants.

#### FR-CAT-005 — Attribute templates

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C1.3, RD-C01 | BREQ-006 | — | OD-008 |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL offer predefined attribute templates that the owner can apply and edit.
- **Preconditions:** The seller creates a product.
- **Expected behavior:** Templates in P0: Fashion, Footwear, Electronics, Beauty, Groceries. Applying a template never restricts custom attributes or seller-defined categories.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given the clothing size template, when applied, then the product receives a Size attribute with the template values, which the owner can edit.

#### FR-CAT-006 — Variant limit

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | E2.3 | BREQ-006, BREQ-029 | BR-E003 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL limit variants per product to a platform-configured value, default 100.
- **Preconditions:** Variant creation.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Creation beyond the limit is refused with the limit shown.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given the default, when a 101st variant is generated, then generation is refused.

#### FR-CAT-007 — Product limit

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | E2.2, RD-E02, RD-G07 | BREQ-006, BREQ-029 | BR-E003 | OD-005 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL limit products per store to a platform-configured value, default 500.
- **Preconditions:** Product creation.
- **Expected behavior:** Default 500 products per store, configurable. Archived products do not count toward the limit (RD-G07). The count is serialized per store; any path that would reactivate a product rechecks the limit first. Reducing the limit never deletes products.
- **Validation rules:** —
- **Exception behavior:** Creation beyond the limit is refused with the limit shown.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given the default and 500 counted products, when a product is created, then creation is refused.

#### FR-CAT-008 — Automatic SKU generation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C2.2 | BREQ-007 | BR-C002 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL generate a SKU code automatically for every new sellable SKU.
- **Preconditions:** A SKU is created.
- **Expected behavior:** The generated code is unique within the store (format defined in design).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a new variant, then it has a generated SKU code unique within the store.

#### FR-CAT-009 — Manual SKU customization

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C2.2 | BREQ-007 | BR-C002 | — |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL allow the owner to replace a generated SKU code with a custom code that is unique within the store.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** Order snapshots keep the SKU code that applied at submission.
- **Validation rules:** Codes SHALL be 1–64 characters (proposed) and unique within the store.
- **Exception behavior:** Duplicate codes are refused.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given SKU code ABC in store S, when another SKU in S is set to ABC, then the change is refused; the same code in another store is allowed.

#### FR-CAT-010 — Product images

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C1.4, E2.4, RD-C09 | BREQ-006 | — | OI-033 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow the owner to attach multiple images to a product, up to a platform-configured limit, default 10, and to set their order.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** Images are validated and compressed (FR-CAT-012).
- **Validation rules:** Per FR-STORE-005 file rules.
- **Exception behavior:** Uploads beyond the limit are refused.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given 10 images on a product, when an 11th is uploaded, then it is refused.

#### FR-CAT-011 — Variant-specific images

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C1.4 | BREQ-006 | — | — |

- **Release (RD-L04):** R1.1 — disposition DEFER
- **Requirement:** The system SHALL allow the owner to associate product images with specific variants.
- **Preconditions:** The product is variable.
- **Expected behavior:** When a customer selects a variant, its images are shown first (FR-SHOP-008). Variant images count toward the product image limit (proposed).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a Red variant with a red image, when the customer selects Red, then the red image is displayed.

#### FR-CAT-012 — Image compression

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C1.4, E2.4, RD-C09 | BREQ-029 | — | OI-014, IR-FILE-001 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL compress and resize uploaded product and store images before storing them for display.
- **Preconditions:** An image is uploaded.
- **Expected behavior:** Configurable defaults: accepted formats JPEG, PNG and WebP; at most 10 MB per original upload; optimized longest dimension 1600 px; thumbnails generated; unnecessary EXIF metadata removed; content validated. Payment evidence uses a separate private policy (FR-PAY-024).
- **Validation rules:** —
- **Exception behavior:** Images that cannot be processed are rejected.
- **Authorization:** —
- **Acceptance conditions:** Given a 5 MB photo, when uploaded, then the stored display image is smaller than the original and within the OI-014 target.

#### FR-CAT-013 — Khmer and English product content

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C1.5 | BREQ-006, BREQ-030 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow product names, descriptions, attribute names and values to be entered in Khmer, English or both, with translation optional.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** At least one language is required for each text field.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a product named only in English, then it can be activated and is displayed in English in both interface languages (FR-LOC-004).

#### FR-CAT-014 — Product status

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C1.2, C3.6, RD-A07 | BREQ-006 | BR-C014 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL give each product one lifecycle state of Draft, Active, Hidden or Archived, and SHALL make only Active products visible and purchasable by customers.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** Availability (in stock or out of stock) is derived from inventory and visibility settings and is not a lifecycle state. Transitions are defined in the product state machine (STATE_MACHINES SM-03).
- **Validation rules:** Activation SHALL validate required fields and at least one sellable SKU.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a Draft product, then it is not visible in the storefront.

#### FR-CAT-015 — Archive product

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C3.6, RD-A07 | BREQ-006 | BR-C009, BR-C018 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Revision (RD-L05):** presented as "Archive permanently", an advanced action with explicit confirmation; everyday reversible hiding per FR-CAT-021; OI-069 resolved.
- **Requirement:** The system SHALL allow the owner to archive a product, after which it cannot be newly purchased and its transaction history is preserved.
- **Preconditions:** The product exists.
- **Expected behavior:** Archived products cannot be added to carts or ordered. Orders already submitted, their snapshots and active reservations are preserved, and existing fulfillment obligations remain valid.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given an archived product in a customer's cart, when the customer checks out, then that line is refused.

#### FR-CAT-016 — Delete unused draft

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C3.6 | BREQ-006 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow the owner to permanently delete a draft product that has no transaction history, and SHALL refuse deletion of any product with transaction history.
- **Preconditions:** The product is Draft and has never appeared in an order or inventory movement other than initial stock.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Deletion of products with history is refused; archiving is offered instead.
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given a product that appears in an order, when deletion is attempted, then it is refused.

#### FR-CAT-017 — Restricted product handling

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived — pending OI-011 | System | C3.7, RD-E09 | BREQ-027 | — | OI-011 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow products to be hidden from all storefronts by platform administrator action under the prohibited and restricted product policy.
- **Preconditions:** Products exist.
- **Expected behavior:** Hidden products cannot be purchased; the owner sees the reason. The policy content is defined in OI-011. Sellers accept the policy at registration (proposed).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Hiding and unhiding: platform administrator only; audited.
- **Acceptance conditions:** Given a product hidden by an administrator, then it is not visible or purchasable and the owner sees the reason.

#### FR-CAT-018 — Physical products only

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C1.2, A5 | BREQ-006 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL support only physical products in the MVP.
- **Preconditions:** Product creation.
- **Expected behavior:** Digital products, subscriptions, bundles, pre-orders, made-to-order products and services are not offered (P2).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given the product creation flow, then no option exists for digital, service, bundle, pre-order or subscription products.

#### FR-CAT-019 — Hide product

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C3.6, RD-A07 | BREQ-006 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner hide an Active product, making it invisible and unpurchasable without archiving it, and SHALL let administrators hide listings for moderation with a recorded reason.
- **Preconditions:** The product is Active.
- **Expected behavior:** Existing orders and reservations are unaffected. A hidden product can return to Active.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Owner, or administrator for moderation (audited).
- **Acceptance conditions:** Given an Active product in a cart, when it is hidden, then checkout refuses that line.

### 3.5 Inventory management (FR-INV)

SKU-level inventory with on-hand, reserved and available quantities. **Invariant: Available = On-hand − Reserved, and Available ≥ 0 at all times.**

**Domain defaults.** Authorization: Only the owner of the store may adjust its inventory (BR-B006, BR-C011). Reservation, release and deduction are performed by the system as a result of authorized order actions. Exceptions: Any inventory operation that would break the invariant is refused as a whole; no partial update is stored.

#### FR-CAT-020 — Quick product creation with explicit publication intent

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Approved revision (TASK-011) | Store owner | RD-L03 (PR-03) | BREQ-006 | BR-L05 | FR-CAT-014 |

- **Release (RD-L04):** R1.0
- **Requirement:** The system SHALL let a seller create a product from photo, name, price and stock with two explicit actions: Add to store and Save as draft.
- **Preconditions:** Store in a mutable state.
- **Expected behavior:** Add to store activates the product only if it is eligible (FR-CAT-014); Save as draft never shows it; entering a price alone never publishes a product. Public visibility still requires store publication, product eligibility and moderation.
- **Validation rules:** As FR-CAT-002 and FR-PRICE-001; image rules FR-CAT-010.
- **Exception behavior:** Ineligible product with Add to store: saved as draft with the missing items listed.
- **Authorization:** Owner.
- **Acceptance conditions:** Given a new product with photo, name, price and stock, when the seller chooses Save as draft, then the product is not shown in the store.

#### FR-CAT-021 — Product visibility actions

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Approved revision (TASK-011) | Store owner | RD-L05 (PR-05); resolves OI-069 | BREQ-006 | BR-L06 | FR-CAT-015, FR-CAT-019 |

- **Release (RD-L04):** R1.0
- **Requirement:** The system SHALL present product visibility as Show in store, Hide from store, Show again and Archive permanently.
- **Preconditions:** —
- **Expected behavior:** Hiding is the normal, reversible action; Archive permanently is an advanced action with explicit confirmation and cannot be undone; history, inventory and quota rules are preserved (archived products do not count towards the quota).
- **Validation rules:** State transitions per SM-03.
- **Exception behavior:** Moderation-hidden products cannot be shown again by the seller.
- **Authorization:** Owner; moderation by administrators only.
- **Acceptance conditions:** Given an active product, when the seller hides it and shows it again, then it is active with its history unchanged.

#### FR-INV-001 — SKU inventory balances

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C2.1, C2.9 | BREQ-007 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL maintain, for every SKU, an on-hand quantity, a reserved quantity and an available quantity equal to on-hand minus reserved.
- **Preconditions:** A SKU exists.
- **Expected behavior:** Quantities are whole numbers. One logical location per store (C2.9).
- **Validation rules:** On-hand and reserved SHALL never be negative.
- **Exception behavior:** Domain default.
- **Authorization:** Owner view; system update.
- **Acceptance conditions:** Given on-hand 10 and reserved 3, then available is 7.

#### FR-INV-002 — Non-negative availability

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C2.1, C2.3 | BREQ-007 | BR-C003 | OI-023 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL refuse any inventory change that would make available quantity negative.
- **Preconditions:** Any inventory change.
- **Expected behavior:** This applies to reservations, adjustments, external sales and corrections.
- **Validation rules:** —
- **Exception behavior:** Adjustments that conflict with reservations follow FR-INV-011.
- **Authorization:** —
- **Acceptance conditions:** Given available 2, when an adjustment of −3 is submitted, then it is refused and balances are unchanged.

#### FR-INV-003 — Reservation at order submission

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C2.3 | BREQ-007, BREQ-014 | BR-C004, BR-D003 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL reserve the ordered quantity of each SKU in the same atomic operation that creates the order.
- **Preconditions:** A checkout is submitted (FR-CHK-011).
- **Expected behavior:** Either the order and all its reservations are stored, or nothing is stored.
- **Validation rules:** Each line SHALL reserve no more than the SKU's available quantity at that moment.
- **Exception behavior:** If any line cannot be reserved, the whole submission fails with the affected lines identified.
- **Authorization:** —
- **Acceptance conditions:** Given an order of two lines where one SKU lacks stock, then no order is created and no reservation exists.

#### FR-INV-004 — No overselling under concurrency

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C2.3 | BREQ-007 | BR-C004 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL guarantee that concurrent order submissions never reserve more than the available quantity of a SKU.
- **Preconditions:** Concurrent checkouts for the same SKU.
- **Expected behavior:** Concurrency control technique is an architecture decision (NFR-REL-003).
- **Validation rules:** —
- **Exception behavior:** Submissions that lose the race fail with an availability message.
- **Authorization:** —
- **Acceptance conditions:** Given available 1 and 20 simultaneous submissions for that SKU, then exactly one order succeeds.

#### FR-INV-005 — Exactly-once reservation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C2.3 | BREQ-007 | BR-D004 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL hold at most one active reservation per order line.
- **Preconditions:** An order line exists.
- **Expected behavior:** Retried or repeated submissions do not create additional reservations (FR-CHK-012).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a submission retried three times with the same idempotency key, then one order and one reservation per line exist.

#### FR-INV-006 — Reservation release

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C2.3, RD-A01, RD-A04 | BREQ-007, BREQ-021 | BR-C006, BR-D011 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL release an order's active reservations exactly once when the order is rejected, expires, or is cancelled before dispatch or collection (including cancellation for missing stock).
- **Preconditions:** An order is rejected, cancelled, or expires before confirmation.
- **Expected behavior:** Release reduces reserved quantity and records a reservation-release movement.
- **Validation rules:** A reservation already consumed by dispatch or collection SHALL NOT be released.
- **Exception behavior:** Repeated release triggers have no further effect.
- **Authorization:** —
- **Acceptance conditions:** Given a rejected order, then reserved decreases by the order quantity once and a release movement exists.

#### FR-INV-007 — Release after payment reconciliation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C2.3, D2.5, RD-A02 | BREQ-007, BREQ-018, BREQ-031 | BR-C007, BR-D010 | OI-003 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL place an order's reservations on reconciliation hold when its online payment deadline passes and SHALL release them only when reconciliation ends the order without verified payment.
- **Preconditions:** The online payment deadline passed without verified payment.
- **Expected behavior:** Held reservations still count as reserved. They are kept for the 24-hour reconciliation window and, if payment evidence remains unresolved, until the escalated case is resolved (FR-PAY-027).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given an expired online payment, then the reservation still exists until the seller resolves the order; on cancellation it is released once.

#### FR-INV-008 — Deduction at dispatch or collection

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C2.4 | BREQ-007, BREQ-020 | BR-C016 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL, exactly once per order line, reduce on-hand quantity and consume the line's reservation when the order is recorded as dispatched or collected.
- **Preconditions:** The seller records Dispatched (delivery) or Collected (pickup).
- **Expected behavior:** Available quantity does not change at deduction. A dispatch or collection movement is recorded.
- **Validation rules:** —
- **Exception behavior:** Repeated dispatch or collection actions have no further effect (FR-FUL-007).
- **Authorization:** —
- **Acceptance conditions:** Given on-hand 10, reserved 2 for an order, when the order is dispatched, then on-hand is 8 and reserved 0; dispatching again changes nothing.

#### FR-INV-009 — Inventory movement ledger

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C2.8, B14 | BREQ-007, BREQ-028 | BR-C005, BR-C015 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL record every inventory change as an immutable movement with type, quantity change, resulting balances, reason, actor, time and related order where applicable.
- **Preconditions:** Any inventory change.
- **Expected behavior:** Movement types: initial stock, restock, order reservation, reservation release, dispatch, customer collection, external sale, damaged, lost, approved sellable return, manual correction.
- **Validation rules:** Movements SHALL NOT be edited or deleted; corrections are new movements.
- **Exception behavior:** Domain default.
- **Authorization:** Owner view; system write.
- **Acceptance conditions:** Given any balance, then it equals the result of applying the SKU's movement history.

#### FR-INV-010 — Manual stock adjustment

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C2.8 | BREQ-009 | BR-C005 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow the owner to adjust on-hand quantity with a required movement type and reason.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** Allowed types: restock, damaged, lost, manual correction (external sale: FR-INV-013).
- **Validation rules:** A reason SHALL be required; quantity SHALL be a non-zero whole number.
- **Exception behavior:** Adjustments violating FR-INV-002 are refused.
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given a restock of 5 with reason, then on-hand increases by 5 and a restock movement exists.

#### FR-INV-011 — Adjustments preserve reservations

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C2.1, C2.8, RD-A06 | BREQ-007 | BR-C017 | OI-023 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL reject an ordinary inventory adjustment that would reduce on-hand quantity below reserved quantity.
- **Preconditions:** An adjustment would reduce on-hand below reserved.
- **Expected behavior:** The owner is shown the affected open orders, which must be resolved (rejected, cancelled or cancelled for missing stock under FR-ORDER-017) before the correction is applied.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given reserved 3 and on-hand 3, when an adjustment of −1 is submitted, then it is refused and the related orders are listed.

#### FR-INV-012 — Initial stock and restock

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C2.8 | BREQ-007 | BR-C005 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow the owner to set initial stock for a new SKU and to record restocks.
- **Preconditions:** A SKU exists.
- **Expected behavior:** Each creates a movement of type initial stock or restock.
- **Validation rules:** Quantities SHALL be positive whole numbers.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a new SKU, when initial stock 20 is set, then on-hand is 20 with an initial-stock movement.

#### FR-INV-013 — External sales recording

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | C2.8 | BREQ-009 | BR-C005 | — |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL allow the owner to record sales made outside TeleCart, reducing on-hand quantity.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** Recorded as external-sale movements, optionally with a note. External sales do not create TeleCart orders.
- **Validation rules:** Per FR-INV-002.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given on-hand 10, when an external sale of 2 is recorded, then on-hand is 8 with an external-sale movement.

#### FR-INV-014 — Low-stock thresholds

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | C2.7, RD-C03 | BREQ-008 | — | — |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL allow the owner to set a low-stock threshold per SKU, falling back to a store-level default.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** Default store threshold 5 available units, with a configurable store default and SKU override.
- **Validation rules:** Thresholds SHALL be whole numbers ≥ 0.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a store default 5 and a SKU threshold 2, then the SKU uses 2.

#### FR-INV-015 — Low-stock alert

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | System | C2.7, RD-C03 | BREQ-008, BREQ-024 | — | — |

- **Release (RD-L04):** R1.1 — disposition DEFER
- **Requirement:** The system SHALL notify the store owner when a SKU's available quantity first falls to or below its low-stock threshold.
- **Preconditions:** Available quantity falls to or below the threshold.
- **Expected behavior:** One alert per crossing; a new alert only after availability rises above the threshold and falls again. Delivered by bot with dashboard fallback (FR-NOTIF-009).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given threshold 5 and available 6, when an order reserves 2, then one alert is sent; a further order does not send another.

#### FR-INV-016 — Out-of-stock product visibility

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C2.5 | BREQ-008 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow the owner to choose whether products with no available stock are shown as sold out or hidden from the storefront.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** Sold-out products cannot be added to carts.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given 'hide' and a product with available 0, then it is not listed in the storefront.

#### FR-INV-017 — Stock quantity visibility

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C2.6 | BREQ-008 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow the owner to choose whether customers see exact available quantities or only an availability state (in stock, low stock, sold out).
- **Preconditions:** The seller owns the store.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given 'hide quantities', then the storefront shows only availability states.

#### FR-INV-018 — Inventory history view

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C2.8, B14 | BREQ-007 | BR-C015 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner view the movement history of each SKU, filterable by date range and movement type.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a SKU with movements, then the owner can list them newest first with type, quantity, reason, actor and time.

#### FR-INV-019 — Bulk stock update

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | C2.10 | BREQ-010 | BR-C013 | FR-DATA-003 |

- **Release (RD-L04):** R1.1 — disposition DEFER
- **Requirement:** The system SHALL allow the owner to update stock for multiple SKUs in one operation, through the dashboard or a spreadsheet import.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** Each change is recorded as its own movement with a shared batch reference. Validation follows FR-DATA-003.
- **Validation rules:** Every row SHALL satisfy FR-INV-002 and FR-INV-011.
- **Exception behavior:** Failing rows are reported; application follows BR-C019 (proposed).
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a valid 50-row stock update, then 50 movements exist sharing one batch reference.

#### FR-INV-020 — Store-isolated inventory

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C2.9, B5 | BREQ-007, BREQ-028 | BR-C011 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL keep every store's inventory separate and SHALL NOT allow any operation to read or change another store's inventory.
- **Preconditions:** Always.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given two stores owned by the same seller, then a stock operation in one never changes the other.

#### FR-INV-021 — Restock after return inspection

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D4.6, RD-A03 | BREQ-022, BREQ-031 | BR-C012, BR-D014 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL increase sellable on-hand quantity for returned or undelivered goods only when the owner records the item as inspected and sellable.
- **Preconditions:** A returned item has been inspected (FR-RET-011).
- **Expected behavior:** Creates an approved-sellable-return movement. Items recorded as not sellable do not change sellable stock.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a return inspected as damaged, then on-hand is unchanged; given sellable, then on-hand increases by the returned quantity.

#### FR-INV-022 — Balance integrity check

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Technical recommendation | System | C2.1 | BREQ-007 | BR-C015 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL periodically verify that every SKU balance equals the result of its movement history and SHALL raise an operational alert on any mismatch.
- **Preconditions:** Scheduled.
- **Expected behavior:** Proposed frequency: daily.
- **Validation rules:** —
- **Exception behavior:** Mismatches are reported, not auto-corrected.
- **Authorization:** —
- **Acceptance conditions:** Given a deliberately corrupted balance in a test environment, when the check runs, then an alert is raised.

#### FR-INV-023 — Authorized correction for missing stock

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C2.8, RD-A04 | BREQ-007 | BR-C005 | FR-ORDER-017 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL record a missing-stock correction movement with reason and actor only after the affected orders are cancelled and their reservations released.
- **Preconditions:** Physical stock is found missing after orders were accepted.
- **Expected behavior:** The correction reduces on-hand quantity; it never leaves on-hand below remaining reserved quantity.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a SKU with on-hand 2 and reserved 2 where 1 unit is missing, when the affected order is cancelled for missing stock, then a correction of −1 is recorded and available stays ≥ 0.

#### FR-INV-024 — Non-sellable returned stock

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D4.6, RD-A03 | BREQ-022 | BR-C012 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL record goods inspected as damaged or not sellable with a reason, without increasing sellable on-hand quantity.
- **Preconditions:** Returned or undelivered goods are inspected as not sellable.
- **Expected behavior:** The record is kept for audit and analytics.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a damaged return, when inspection is recorded, then sellable on-hand is unchanged and a non-sellable record exists.

### 3.6 Pricing and promotions (FR-PRICE)

Prices, currency, cost prices, discounts and price snapshots. No exchange-rate provider or policy is assumed (OI-006).

**Domain defaults.** Authorization: Only the owner of the store may change prices, cost prices and discounts. Exceptions: —

#### FR-PRICE-001 — Base product price

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C3.1 | BREQ-011 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL require a base selling price for every product, in the store's primary currency.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** —
- **Validation rules:** Prices SHALL be zero or greater and use the precision of the currency (DR-031).
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a product without a price, then it cannot be activated.

#### FR-PRICE-002 — Variant-specific price

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C3.1 | BREQ-011 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow the owner to set a price for an individual variant that overrides the product base price.
- **Preconditions:** The product is variable.
- **Expected behavior:** Variants without an override use the base price.
- **Validation rules:** As FR-PRICE-001.
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given base price 10 and variant L priced 12, then L sells at 12 and other variants at 10.

#### FR-PRICE-003 — Primary store currency

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C3.2 | BREQ-011 | BR-E011 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL require each store to have exactly one primary currency, USD or KHR, in which all its prices, orders and payments are expressed.
- **Preconditions:** Store setup.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a KHR store, then every price, order total and payment instruction in that store is in KHR.

#### FR-PRICE-004 — Primary currency change restriction

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | C3.2, RD-C04 | BREQ-011 | BR-E011 | OD-010 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow a change of primary currency only when the store has no outstanding orders, payments or refund obligations, and SHALL then require review and reconfirmation of product prices, variant prices, discounts, delivery fees and payment configurations.
- **Preconditions:** The store has products or orders.
- **Expected behavior:** Historical transaction currencies and amounts are preserved.
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a store with an open order, when the currency change is attempted, then it is refused.

#### FR-PRICE-005 — Optional converted price display

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Conditional | Store owner | C3.2, RD-C05 | BREQ-011 | BR-E011 | OI-030 |

- **Release (RD-L04):** R2 — disposition DEFER
- **Revision (RD-L04):** deferred to Release 2, not removed; subject to reliable exchange-rate requirements (OI-006, OI-030).
- **Requirement:** The system SHALL allow the owner to show approximate prices in the other supported currency, clearly labeled as approximate, and SHALL NOT use converted values for settlement.
- **Preconditions:** A rate source and rounding policy are approved (OI-006).
- **Expected behavior:** Conditional P1: built only when a reliable exchange-rate source is approved (OI-030); disabled automatically when no reliable rate is available. Checkout always uses the store's primary currency.
- **Validation rules:** —
- **Exception behavior:** If the rate is unavailable or stale, converted prices are hidden.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given converted display enabled, then the storefront shows the converted value labeled approximate and checkout totals remain in the primary currency.

#### FR-PRICE-006 — Settlement currency

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C3.2 | BREQ-011, BREQ-017 | BR-E011 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL express every order total, payment instruction, payment record and refund record in the store's primary currency at the time of order submission.
- **Preconditions:** Always.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given a USD store with converted KHR display, then the order and payment instruction are in USD only.

#### FR-PRICE-007 — Currency rounding

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C3.2, RD-C05 | BREQ-011 | — | OI-006 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL apply one documented rounding rule per currency to every calculated amount (discounts, totals, conversions), applied identically in display and in stored order totals.
- **Preconditions:** Any monetary calculation.
- **Expected behavior:** USD amounts use two decimal places; KHR amounts use whole riel. Rounding of converted display values is validated technically (OI-030).
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given the approved rule, then the displayed checkout total equals the stored order total for the same order.

#### FR-PRICE-008 — Private cost price

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | C3.3 | BREQ-011, BREQ-025 | BR-C010 | — |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL allow the owner to record an optional cost price per SKU, visible only to the owner.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** Used only for estimated gross profit (FR-ANLY-005). Never shown in storefronts, customer data or other stores.
- **Validation rules:** ≥ 0, currency precision.
- **Exception behavior:** —
- **Authorization:** Owner only.
- **Acceptance conditions:** Given a cost price, then no customer-facing interface or customer-facing export contains it.

#### FR-PRICE-009 — Basic discounts and sale prices

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | C3.4, RD-E03 | BREQ-011 | — | OI-020 |

- **Release (RD-L04):** R1.1 — disposition DEFER
- **Requirement:** The system SHALL allow the owner to apply a percentage or fixed-amount discount to a product or variant and to activate or deactivate it manually.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** Scheduled promotions, coupon codes, stacked discounts, buy-one-get-one and loyalty points are P2 or later. Discounted prices are validated (never below zero) and captured in order snapshots.
- **Validation rules:** Sale price SHALL be lower than the regular price and ≥ 0.
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a sale price active now, then the storefront and checkout use the sale price and show the regular price as reference.

#### FR-PRICE-010 — Price snapshot

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C3.1, D1.7 | BREQ-015 | BR-C008, BR-D005 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL store, with each order line, the product name, variant, SKU code, unit price, discount, currency and line total that applied at submission, and SHALL NOT change them afterwards.
- **Preconditions:** Order submission.
- **Expected behavior:** Delivery fee and order totals are stored the same way (FR-ORDER-003).
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given a price change after an order, then the order still shows the original price.

### 3.7 Customer storefront (FR-SHOP)

Customer-facing browsing in the Telegram Mini App.

**Domain defaults.** Authorization: Customers read published storefront content of any published store; they access only their own carts and orders. Exceptions: If the storefront cannot load data, it shows a retry message in the customer's language.

#### FR-SHOP-001 — Mini App entry by store link

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | B9, B2 | BREQ-012 | — | IR-TG-001, IR-TG-003 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL open the linked store's storefront in the Telegram Mini App.
- **Preconditions:** The customer opens a store link in Telegram.
- **Expected behavior:** —
- **Validation rules:** An unknown store reference shows a not-found notice.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a valid store link, then the storefront of that store opens.

#### FR-SHOP-002 — Store branding and attribution display

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | B8, E2.6 | BREQ-004, BREQ-012 | BR-E006 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL display the store's logo, banner, name, description, colors and contact information, and the 'Powered by TeleCart' attribution.
- **Preconditions:** Storefront is open.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a published store, then its branding and the attribution are visible.

#### FR-SHOP-003 — Category browsing

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | C1.1 | BREQ-012 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the customer browse the store's categories and subcategories and list the products in each.
- **Preconditions:** Storefront is open.
- **Expected behavior:** Empty categories are hidden (proposed).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a category, when selected, then only active products in it are listed.

#### FR-SHOP-004 — Product listing with pagination

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | C1.2 | BREQ-012 | BR-C014 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL list a store's active products in pages or incremental loads.
- **Preconditions:** Storefront is open.
- **Expected behavior:** Proposed page size: 20 products (NFR-PERF-005).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given 60 active products, then they load in increments without loading all at once.

#### FR-SHOP-005 — Product search

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | C1.1, RD-C06 | BREQ-012 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the customer search the current store's active products by name and description, in Khmer and English text.
- **Preconditions:** Storefront is open.
- **Expected behavior:** Search is limited to the current store.
- **Validation rules:** Queries SHALL be 1–100 characters.
- **Exception behavior:** No results show an empty-state message.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a product named 'Silk scarf', when the customer searches 'scarf', then it is returned; products of other stores are never returned.

#### FR-SHOP-006 — Product filtering

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | C1.1, C2.5, RD-C06 | BREQ-012 | — | OD-011 |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL let the customer filter the product list by category and by availability (in stock only).
- **Preconditions:** Storefront is open.
- **Expected behavior:** Price-range filters, attribute filters and advanced sorting are P1 (FR-SHOP-018). AI search is outside the MVP.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given 'in stock only', then sold-out products are excluded.

#### FR-SHOP-007 — Product details

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | C1.2, C1.4 | BREQ-012 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL show the product's images, name, description, price, attributes, variants and availability.
- **Preconditions:** A product is selected.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a product, then its detail view shows all listed elements.

#### FR-SHOP-008 — Variant selection

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | C1.2, C1.4, C3.1 | BREQ-012 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the customer choose attribute values and SHALL then show the selected variant's price, images and availability.
- **Preconditions:** The product is variable.
- **Expected behavior:** Unavailable combinations are shown as unavailable and cannot be added to the cart.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given Size M sold out, when M is selected, then the add-to-cart action is disabled.

#### FR-SHOP-009 — Availability display

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | C2.5, C2.6 | BREQ-008, BREQ-012 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL display availability according to the store's out-of-stock and quantity visibility settings.
- **Preconditions:** Storefront is open.
- **Expected behavior:** Availability shown is informational; the authoritative check happens at checkout (FR-CHK-010).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given quantity visibility off, then exact numbers are never shown to customers.

#### FR-SHOP-010 — Price display

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | C3.1, C3.2, C3.4 | BREQ-011, BREQ-012 | BR-E011 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL display prices in the store's primary currency, including any active sale price and, where enabled, an approximate converted price labeled as such.
- **Preconditions:** Storefront is open.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a sale price, then both sale and regular prices are shown.

#### FR-SHOP-011 — Image viewing

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | C1.4 | BREQ-012 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the customer view all product images, enlarged, in the configured order.
- **Preconditions:** Product details are open.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Images that fail to load show a placeholder.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given 4 images, then the customer can view each enlarged.

#### FR-SHOP-012 — Storefront language

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | E4.5 | BREQ-030 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL present the storefront interface in Khmer or English according to FR-LOC-002.
- **Preconditions:** Storefront is open.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given English selected, then all interface text is English.

#### FR-SHOP-013 — Unavailable store notice

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | B13, RD-B07 | BREQ-005, BREQ-012 | BR-B013 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL show an unavailable notice for a store that is unpublished, paused or closed, and SHALL NOT allow checkout.
- **Preconditions:** The store is unpublished, paused or closed.
- **Expected behavior:** Paused stores show their catalog read-only with a notice. Draft, Suspended, Closing and Closed stores show an unavailable notice.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a paused store, then checkout is unavailable and a paused notice is shown.

#### FR-SHOP-014 — Suspended store notice

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | B13 | BREQ-005, BREQ-012 | BR-B008 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL show a neutral unavailable notice for a suspended store, SHALL hide its catalog and SHALL NOT allow checkout.
- **Preconditions:** The store is suspended.
- **Expected behavior:** The suspension reason is not shown to customers.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a suspended store, then no product is visible and checkout is impossible.

#### FR-SHOP-015 — Purchasable products only

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B9, C3.6, C3.7 | BREQ-012 | BR-C014 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow only active, non-hidden products of published, active stores to be added to carts or ordered.
- **Preconditions:** Any add-to-cart or checkout.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a hidden product, when add-to-cart is requested by direct request, then it is refused.

#### FR-SHOP-016 — Seller contact from storefront

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D5.4 | BREQ-012, BREQ-024 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the customer open a direct Telegram conversation with the store using its configured contact.
- **Preconditions:** Storefront is open.
- **Expected behavior:** TeleCart does not provide internal messaging (P2).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a store Telegram contact, when the customer taps contact, then Telegram opens a chat with that contact.

#### FR-SHOP-017 — Public read-only browsing

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | B2, RD-B02 | BREQ-012 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow read-only browsing of published and paused storefronts without validated Telegram identity, and SHALL require validated identity for persistent carts, checkout, order history, returns and other customer-specific operations.
- **Preconditions:** A published storefront link is opened, with or without validated identity.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Public (read-only).
- **Acceptance conditions:** Given no validated identity, when the customer adds an item to the cart, then identity validation is requested before the cart is stored.

#### FR-SHOP-018 — Advanced filters and sorting

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Customer | C1.1, RD-C06 | BREQ-012 | — | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL let the customer filter by price range and by attribute values and sort products by price and by newest.
- **Preconditions:** Storefront is open.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Public.
- **Acceptance conditions:** Given products priced 5 and 15, when a price filter 10–20 is applied, then only the second is shown.

### 3.8 Shopping cart (FR-CART)

One persistent cart per customer per store. **Cart operations never reserve inventory.**

**Domain defaults.** Authorization: A customer accesses only their own carts (FR-AUTH-012). Exceptions: Cart operations that fail validation leave the cart unchanged and show the reason.

#### FR-CART-001 — One cart per store

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D1.1 | BREQ-013 | BR-D001 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL keep a separate cart for each customer in each store.
- **Preconditions:** Customer identified.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given items in stores A and B, then the customer has two independent carts.

#### FR-CART-002 — Persistent cart

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived — pending OI-008 | Customer | D1.2 | BREQ-013 | — | OI-008 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL preserve a customer's cart across sessions and devices until it is emptied, converted into an order or removed by the retention policy.
- **Preconditions:** Customer identified.
- **Expected behavior:** Proposed retention for inactive carts: 90 days (OI-008).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given items added on one day, when the customer reopens the store later, then the items are still in the cart.

#### FR-CART-003 — Add variant to cart

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D1.1 | BREQ-013 | BR-C014 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the customer add a selected SKU with a quantity to the store's cart.
- **Preconditions:** The SKU is purchasable (FR-SHOP-015).
- **Expected behavior:** Adding an SKU already in the cart increases its quantity.
- **Validation rules:** Quantity SHALL be a whole number ≥ 1 (proposed maximum per line: 99).
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given an available SKU, when added twice with quantity 1, then the cart line has quantity 2.

#### FR-CART-004 — Remove item

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D1.1 | BREQ-013 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the customer remove a line from the cart.
- **Preconditions:** The cart has the item.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a cart line, when removed, then it no longer appears.

#### FR-CART-005 — Update quantity

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D1.1 | BREQ-013 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the customer change a line's quantity, warning when it exceeds currently displayed availability.
- **Preconditions:** The cart has the item.
- **Expected behavior:** Quantity 0 removes the line.
- **Validation rules:** As FR-CART-003.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given quantity above displayed availability, then a warning is shown; the authoritative check happens at checkout.

#### FR-CART-006 — No reservation from cart

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C2.3, D1.1 | BREQ-007, BREQ-013 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL NOT reserve or deduct inventory as a result of any cart operation.
- **Preconditions:** Any cart operation.
- **Expected behavior:** Reservation happens only at successful order submission (FR-INV-003).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a SKU with available 1 in 5 customers' carts, then available stays 1 until an order is submitted.

#### FR-CART-007 — Availability revalidation in cart

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D1.3 | BREQ-013 | BR-D002 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL recheck each cart line's availability whenever the cart is displayed and mark lines that are no longer available.
- **Preconditions:** The cart is viewed.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a line that sold out, when the cart is opened, then it is marked unavailable.

#### FR-CART-008 — Price revalidation in cart

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D1.3 | BREQ-013 | BR-D002 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL display current prices in the cart and indicate lines whose price changed since they were added.
- **Preconditions:** The cart is viewed.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a price increase, when the cart is opened, then the new price is shown with a change indicator.

#### FR-CART-009 — Cart totals

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D1.3 | BREQ-013 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL display the cart subtotal in the store's primary currency, excluding fees that depend on checkout choices.
- **Preconditions:** The cart has items.
- **Expected behavior:** Delivery fee is shown at checkout (FR-CHK-006).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given two lines, then the subtotal equals the sum of current line totals.

#### FR-CART-010 — Archived and unavailable items

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C3.6 | BREQ-013 | BR-C009, BR-C014 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL mark such lines as unavailable, exclude them from checkout and let the customer remove them.
- **Preconditions:** A cart line's product is archived, hidden or its store unavailable.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given an archived product line, then checkout cannot include it.

#### FR-CART-011 — No cross-store mixing

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D1.1, A3 | BREQ-013 | BR-D001 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL refuse adding a SKU of one store to another store's cart.
- **Preconditions:** Any cart operation.
- **Expected behavior:** Multi-store carts are P2.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given store A's cart, when a store B SKU is submitted to it by direct request, then it is refused.

### 3.9 Checkout (FR-CHK)

Converting a cart into an order with transparent charges and atomic stock reservation.

**Domain defaults.** Authorization: Only the cart's customer can check it out (FR-AUTH-012). Exceptions: Any failed validation returns the customer to the checkout with specific messages; no order or reservation is created.

#### FR-CHK-001 — Telegram identity required

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D1.3, B2 | BREQ-014 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL require a server-validated Telegram identity to submit an order.
- **Preconditions:** Checkout starts.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given no validated identity, then submission is refused.

#### FR-CHK-002 — Contact phone

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D1.3 | BREQ-014 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL require a contact phone number for every order.
- **Preconditions:** Checkout.
- **Expected behavior:** The customer may reuse a phone number saved from an earlier order (proposed).
- **Validation rules:** SHALL be a valid phone number format (E.164 after normalization).
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given no phone, then submission is refused.

#### FR-CHK-003 — Fulfillment method selection

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D3.1 | BREQ-014, BREQ-020 | — | — |

- **Revised (PROMPT-014B.1, RD-O02, RD-O03):** the customer chooses among the store's enabled methods (pickup, delivery by app, delivery by store) after the cart review; see FR-CHK-020.
- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the customer choose delivery or pickup, offering only methods the store has enabled.
- **Preconditions:** Checkout.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a pickup-only store, then delivery is not offered.

#### FR-CHK-004 — Delivery address

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D1.3, D3.3 | BREQ-014, BREQ-020 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL require a text delivery address for delivery orders.
- **Preconditions:** Delivery chosen.
- **Expected behavior:** —
- **Validation rules:** Proposed length 10–500 characters.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given delivery with no address, then submission is refused.

#### FR-CHK-005 — Map pin and delivery instructions

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D3.3 | BREQ-020 | — | IR-MAP-001 |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL let the customer optionally add a map pin and delivery instructions.
- **Preconditions:** Delivery chosen.
- **Expected behavior:** —
- **Validation rules:** Coordinates SHALL be valid latitude and longitude.
- **Exception behavior:** If the map cannot load, the customer can continue without a pin.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a pin, then the seller sees its coordinates with the order.

#### FR-CHK-006 — Delivery zone and fee

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D3.2 | BREQ-014, BREQ-020 | BR-D020 | — |

- **Superseded (PROMPT-014B.1, RD-O04):** no zone is chosen; the delivery fee is pending until the seller's quote (FR-CHK-021, FR-ORDER-020). Kept for history.
- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL require the customer to select one of the store's delivery zones and SHALL apply that zone's fee to the order.
- **Preconditions:** Delivery chosen.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** If no zone fits, the customer is directed to contact the seller.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given zone 'Phnom Penh' with fee 1.50 USD, then the order total includes 1.50 USD delivery fee.

#### FR-CHK-007 — Payment method selection

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D2.1, D2.4 | BREQ-014, BREQ-017 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the customer choose among the store's enabled payment methods applicable to the chosen fulfillment method.
- **Preconditions:** Checkout.
- **Expected behavior:** Cash on delivery is offered only for delivery; cash on pickup only for pickup.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given pickup chosen, then 'cash on delivery' is not offered.

#### FR-CHK-008 — Charge disclosure before submission

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D3.2, C3.4 | BREQ-014 | BR-D020 | — |

- **Revised (PROMPT-014B.1, RD-O04):** before a delivery quote, the disclosure shows the product subtotal and "delivery fee to be confirmed", never a zero fee or a final total (FR-CHK-021).
- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL show, before submission, an order summary with every line, discount, delivery fee and the total in the primary currency.
- **Preconditions:** Checkout.
- **Expected behavior:** The summary also states that online payment is requested only after seller confirmation and shows the store's return policy link and contact (G-07, G-09).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a submitted order, then its stored total equals the total shown on the summary the customer confirmed.

#### FR-CHK-009 — Final price validation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D1.3 | BREQ-014 | BR-D002 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL recalculate all prices, discounts and fees at submission and SHALL refuse submission if the total differs from the one shown to the customer.
- **Preconditions:** Submission.
- **Expected behavior:** The customer is shown the new total and asked to confirm again.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a price change between summary and submission, then the order is not created and the updated total is shown.

#### FR-CHK-010 — Final stock validation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C2.3 | BREQ-014 | BR-D002 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL verify availability of every line at submission as part of the reservation (FR-INV-003).
- **Preconditions:** Submission.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Unavailable lines are identified for the customer.
- **Authorization:** —
- **Acceptance conditions:** Given one line sold out at submission, then no order is created and that line is identified.

#### FR-CHK-011 — Atomic order creation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C2.3 | BREQ-014 | BR-D003 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL create the order, its line snapshots and all reservations in one atomic operation.
- **Preconditions:** Validation passed.
- **Expected behavior:** The order starts with order status Pending confirmation.
- **Validation rules:** —
- **Exception behavior:** On any failure nothing is stored.
- **Authorization:** —
- **Acceptance conditions:** Given a failure while reserving the last line, then no order and no reservation exist.

#### FR-CHK-012 — Duplicate submission protection

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D1.3 | BREQ-014 | BR-D004 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL ensure that repeated or retried submissions of the same checkout create at most one order.
- **Preconditions:** Submission.
- **Expected behavior:** Each checkout attempt carries an idempotency key; a repeat returns the original result.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given the same submission sent 3 times, then one order exists and all 3 responses reference it.

#### FR-CHK-013 — Store state at submission

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B9, B13 | BREQ-014 | BR-B008, BR-B013 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL refuse submission if the store is not published or is paused, suspended or closed at that moment.
- **Preconditions:** Submission.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a store paused during checkout, then submission is refused.

#### FR-CHK-014 — Required customer disclosures

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived — pending OI-019 | System | D4.4 | BREQ-014, BREQ-031 | — | OI-019 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL present the legally required customer disclosures, as defined after legal review, before order submission.
- **Preconditions:** Checkout.
- **Expected behavior:** Content is pending OI-019; this is a commercial safety gate item (G-07).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given the approved disclosure list, then each item is visible before submission.

### 3.10 Order management (FR-ORDER)

Order creation, acceptance, deadlines, history and tracking. Order, payment, fulfillment, cancellation, return and refund statuses are separate (Business Overview §6).

**Domain defaults.** Authorization: Store owners access only their stores' orders (BR-D006); customers only their own (BR-D018). Exceptions: Invalid status transitions are refused and the current status is returned.

#### FR-ORDER-001 — Order belongs to one store

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | A3, D1.1 | BREQ-015 | BR-D001 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL assign every order to exactly one store.
- **Preconditions:** Order creation.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given any order, then it references exactly one store.

#### FR-ORDER-002 — Unique order reference

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D1.7 | BREQ-015 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL give every order a unique, human-readable reference shown to the customer and seller.
- **Preconditions:** Order creation.
- **Expected behavior:** Format defined in design (proposed: short store prefix plus sequence).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given two orders, then their references differ.

#### FR-ORDER-003 — Immutable order snapshot

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D1.6, D1.7 | BREQ-015 | BR-D005, BR-C008 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL store the order's lines (FR-PRICE-010), fulfillment method, address, zone and fee, payment method, currency and totals as submitted and SHALL NOT modify them.
- **Preconditions:** Order creation.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a delivery fee change after submission, then the order keeps the original fee.

#### FR-ORDER-004 — Order received notification

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D5.1 | BREQ-015, BREQ-024 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL notify the store owner of each new order (FR-NOTIF-005) and show it in the dashboard.
- **Preconditions:** Order created.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Notification failure does not affect the order (FR-NOTIF-019).
- **Authorization:** —
- **Acceptance conditions:** Given a new order, then it appears in the dashboard even if the bot notification fails.

#### FR-ORDER-005 — Accept order

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D1.4, RD-G06 | BREQ-015 | BR-B016 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the store owner accept a pending order from the dashboard or the bot.
- **Preconditions:** Order status Pending confirmation, before the deadline.
- **Expected behavior:** Status becomes Confirmed; for online payment, payment instructions and deadline are issued (FR-PAY-006); for cash, fulfillment can start.
- **Validation rules:** —
- **Exception behavior:** Acceptance after cancellation or expiry is refused. Acceptance by a Restricted seller or a seller in security lockdown is refused; a Restricted seller may still reject (RD-G06).
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a pending order, when accepted, then status is Confirmed and the customer sees the change.

#### FR-ORDER-006 — Reject order

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D1.4 | BREQ-015 | BR-D011 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the store owner reject a pending order with a reason.
- **Preconditions:** Order status Pending confirmation.
- **Expected behavior:** Status becomes Rejected; reservations are released (FR-INV-006); the customer is informed.
- **Validation rules:** A reason SHALL be selected (proposed list: out of stock, cannot deliver to area, other with text).
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a pending order, when rejected, then status is Rejected and reserved stock is released once.

#### FR-ORDER-007 — Confirmation deadline

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D1.5 | BREQ-015 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL set each order's confirmation deadline from the store's configured value, default 24 hours, and SHALL show it to the seller.
- **Preconditions:** Order created.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given the default, then a new order's deadline is 24 hours after submission.

#### FR-ORDER-008 — Confirmation deadline expiry

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D1.5, RD-A01 | BREQ-015 | BR-D025 | OI-002 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL expire an order that is still Pending confirmation when its confirmation deadline passes, releasing its reservations atomically and notifying both parties where messaging permissions allow.
- **Preconditions:** The deadline passes with the order still Pending confirmation.
- **Expected behavior:** Default deadline 24 hours, configurable within administrator-approved bounds (FR-ADMIN-009).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given the approved behavior, then an order unconfirmed at its deadline reaches the defined state within 5 minutes.

#### FR-ORDER-009 — No editing of submitted orders

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D1.6 | BREQ-015 | BR-D023 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL NOT allow customers or sellers to edit the contents of a submitted order.
- **Preconditions:** Order submitted.
- **Expected behavior:** The customer may cancel (FR-RET-001, FR-RET-002) and place a new order.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given any submitted order, then no interface offers editing its lines, address or totals.

#### FR-ORDER-010 — Separate status dimensions

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D1.6, RD-A02 | BREQ-015 | — | — |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL track order status, payment status, fulfillment status, cancellation request status, return request status and refund records separately.
- **Preconditions:** Always.
- **Expected behavior:** State models are defined in STATE_MACHINES (SM-04 to SM-10) and their valid combinations in the cross-state compatibility matrix.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given any order, then each status dimension can be read independently.

#### FR-ORDER-011 — Valid and recorded transitions

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B14 | BREQ-015, BREQ-028 | BR-D015 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow only defined status transitions and SHALL record each transition with previous state, new state, actor, channel (dashboard, bot, system) and time.
- **Preconditions:** Any status change.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Invalid transitions are refused.
- **Authorization:** —
- **Acceptance conditions:** Given a Rejected order, when acceptance is attempted, then it is refused and no transition is recorded.

#### FR-ORDER-012 — Seller order list and details

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D1.7 | BREQ-015 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the store owner list orders for a selected store, filter them by status dimensions and date, search by order reference or customer phone, and open full order details.
- **Preconditions:** Signed in.
- **Expected behavior:** Proposed page size 25.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a filter 'Pending confirmation', then only such orders of that store are listed.

#### FR-ORDER-013 — Customer order history and tracking

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D1.7, D5.2 | BREQ-016 | BR-D018 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the customer see their orders for the current store, each with its current order, payment and fulfillment status and status history.
- **Preconditions:** Customer identified.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given two orders in a store, then both appear with current statuses.

#### FR-ORDER-014 — Reorder

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Customer | D1.8 | BREQ-016 | BR-C014 | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL let the customer add the still-available items of a previous order to the store's current cart at current prices.
- **Preconditions:** A previous order exists.
- **Expected behavior:** Unavailable items are listed and skipped.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a previous order with one archived item, then reorder adds the other items and reports the archived one.

#### FR-ORDER-015 — Order completion

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D1.6, D2.1, RD-A05 | BREQ-015 | BR-D012 | OI-022 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL mark an order Completed only when fulfillment is Delivered or Collected and payment is Verified or Cash collected.
- **Preconditions:** Fulfillment Delivered or Collected.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a delivered COD order without recorded cash, then it is not Completed until cash is recorded.

#### FR-ORDER-016 — Order record retention

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived — pending OI-008 | System | D1.7, E3.4 | BREQ-016, BREQ-028 | BR-E009 | OI-008 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL retain order records for the approved retention period and SHALL make them available to the store owner and customer for that period.
- **Preconditions:** Always.
- **Expected behavior:** Period pending OI-008 and legal review.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given the approved period, then orders younger than it remain visible.

#### FR-ORDER-017 — Cancel accepted order for missing stock

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D1.6, RD-A04 | BREQ-015 | — | FR-INV-023 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner cancel an accepted, not yet dispatched or collected order for missing stock with a recorded reason, releasing its reservations, creating a refund obligation if payment was verified, and notifying the customer.
- **Preconditions:** An accepted order cannot be fulfilled because physical stock is missing.
- **Expected behavior:** Partial fulfillment is not offered in the MVP.
- **Validation rules:** A reason SHALL be required.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a confirmed order with verified payment, when it is cancelled for missing stock, then reservations are released once, a refund obligation exists and the customer is notified.

#### FR-ORDER-018 — No silent reactivation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | RD-A02 | BREQ-018 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL NOT return an Expired, Rejected or Cancelled order to an active state for any reason, including late payment.
- **Preconditions:** An order is Expired, Rejected or Cancelled.
- **Expected behavior:** Late payments for such orders create a refund obligation (FR-PAY-028); the customer may place a new order.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Applies to all actors.
- **Acceptance conditions:** Given an Expired order, when a payment for it is reported, then the order stays Expired and a refund obligation is created after the seller confirms receipt.

#### FR-ORDER-019 — Test order visibility

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Conditional | Store owner | RD-F04 | BREQ-032 | — | OI-048 |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL label test orders as test in every seller, customer-facing preview and administrator view, and SHALL never send them to the real order notification channels of customers.
- **Preconditions:** A test order exists.
- **Expected behavior:** Mechanism per PROMPT-005 (OI-048).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Owner; administrators audit.
- **Acceptance conditions:** Given a test order, then every view shows a Test label and no customer notification is sent.

### 3.11 Payment management (FR-PAY)

Direct-to-seller payments with manual seller verification. **TeleCart never holds, pools, escrows, settles or transfers customer funds** (A10). No Bakong or bank API access is assumed.

**Domain defaults.** Authorization: Store owners configure and verify payments only for their own stores; customers see payment instructions and submit evidence only for their own orders. Payment evidence is private (FR-PAY-024). Exceptions: Payment actions on orders in an incompatible state are refused and the current state is returned.

#### FR-PAY-001 — Enabled payment methods

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D2.4, D2.1 | BREQ-017 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner enable any combination of KHQR, bank transfer, cash on delivery and cash on pickup.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** Cash on delivery requires delivery enabled; cash on pickup requires pickup enabled.
- **Validation rules:** At least one method SHALL be enabled before publication.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given only KHQR enabled, then checkout offers only KHQR.

#### FR-PAY-002 — KHQR payment details

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D2.1, A10 | BREQ-017 | BR-B010 | ASM-009 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner provide the store's own KHQR code image and the account name it pays to, for display to customers.
- **Preconditions:** KHQR enabled.
- **Expected behavior:** TeleCart displays the seller-provided code as given; it does not generate, alter or validate payments against it (dynamic KHQR is P2).
- **Validation rules:** Image per file upload policy; account name required.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default; changes protected by FR-PAY-005.
- **Acceptance conditions:** Given a confirmed KHQR order, then the customer sees the seller's KHQR image and account name.

#### FR-PAY-003 — Bank transfer details

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D2.1 | BREQ-017 | BR-B010 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner provide bank name, account name and account number for bank transfer payments.
- **Preconditions:** Bank transfer enabled.
- **Expected behavior:** Only information needed by customers to pay is collected; no banking credentials (FR-PAY-023).
- **Validation rules:** All three fields required.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default; changes protected by FR-PAY-005.
- **Acceptance conditions:** Given a confirmed bank transfer order, then the customer sees the bank details and amount.

#### FR-PAY-004 — Cash payment options

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D2.1 | BREQ-017 | BR-D024 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner enable cash on delivery and cash on pickup independently.
- **Preconditions:** Matching fulfillment method enabled.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given cash on pickup enabled, then pickup orders can select cash.

#### FR-PAY-005 — Protected payment detail changes

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B14, D2.4, RD-B04, RD-F02 | BREQ-017, BREQ-028 | BR-B010 | OI-028 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL apply a payment configuration change only after recent re-authentication and applicable ownership verification, and SHALL then audit it, notify the seller, revoke other sessions and flag suspicious changes for administrator review.
- **Preconditions:** The owner edits payment details.
- **Expected behavior:** Existing orders keep their payment instruction snapshots (FR-PAY-029). Ownership verification capability is an external dependency (OI-028).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given a payment detail change, then the change requires the approved additional control, an audit event exists and the owner is notified.

#### FR-PAY-006 — Payment instructions after confirmation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D2.2, D2.5 | BREQ-017 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL show the customer the exact amount, currency, recipient details, order reference and payment deadline when an online-payment order is confirmed.
- **Preconditions:** An online-payment order is Confirmed.
- **Expected behavior:** Payment status becomes Awaiting payment. The recipient details shown are recorded on the order (snapshot).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Order's customer only.
- **Acceptance conditions:** Given a confirmed KHQR order, then the customer sees amount, currency, the seller's KHQR, the reference and the deadline.

#### FR-PAY-007 — Online payment deadline

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D2.5, RD-A02 | BREQ-018 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL set the payment deadline from the store's configured value, default 30 minutes after confirmation.
- **Preconditions:** Online-payment order confirmed.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given the default, then the deadline is 30 minutes after confirmation.

#### FR-PAY-008 — No online payment before confirmation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D2.2 | BREQ-017 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL NOT show online payment instructions or accept payment evidence for an order that has not been confirmed.
- **Preconditions:** Order Pending confirmation.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a pending order, then no payment instructions are displayed.

#### FR-PAY-009 — Payment evidence submission

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D2.6 | BREQ-018 | — | IR-FILE-002 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the customer submit payment evidence consisting of an image and an optional transaction reference.
- **Preconditions:** Payment status Awaiting payment or Verification failed.
- **Expected behavior:** Payment status becomes Pending verification; the owner is notified (FR-NOTIF-006).
- **Validation rules:** Image per file upload policy; reference up to 64 characters (proposed).
- **Exception behavior:** Domain default.
- **Authorization:** Order's customer only.
- **Acceptance conditions:** Given an awaiting order, when evidence is uploaded, then status is Pending verification and the owner is notified.

#### FR-PAY-010 — Evidence is not proof

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D2.6 | BREQ-018 | BR-D009 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL NOT mark a payment as received, paid or verified on the basis of submitted evidence alone.
- **Preconditions:** Evidence submitted.
- **Expected behavior:** Customer and seller interfaces label the state 'Pending verification — awaiting seller verification'.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given submitted evidence, then no interface shows the order as paid until the owner verifies.

#### FR-PAY-011 — Manual payment verification

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D2.3, D2.6 | BREQ-018 | BR-D007, BR-D008 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner mark a payment Verified only after confirming a checklist: funds received in the store's own account, amount, currency, recipient, and transaction reference where available.
- **Preconditions:** Payment status Pending verification or Reconciliation required.
- **Expected behavior:** The verification decision, checklist answers, actor and time are recorded.
- **Validation rules:** Every checklist item SHALL be confirmed.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given proof submitted, when the owner confirms all checklist items, then payment status is Verified and the record shows the checklist.

#### FR-PAY-012 — Payment rejection

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D2.6 | BREQ-018 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner mark submitted evidence as Verification failed with a reason, after which the customer may submit new evidence before the deadline.
- **Preconditions:** Payment status Pending verification.
- **Expected behavior:** —
- **Validation rules:** A reason SHALL be given.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given a failed verification, then the customer sees the reason and can resubmit.

#### FR-PAY-013 — Duplicate reference warning

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D2.6 | BREQ-018 | BR-D019 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL warn the owner when a transaction reference has already been used for another payment in the same store.
- **Preconditions:** A transaction reference is entered.
- **Expected behavior:** The owner must explicitly confirm before verifying a payment with a reused reference; the confirmation is audited.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given reference R used on order 1, when order 2 evidence has reference R, then a duplicate warning is shown.

#### FR-PAY-014 — Idempotent payment verification

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D2.6 | BREQ-018 | BR-D019 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL process a payment verification for an order at most once, ignoring repeated or replayed verification actions.
- **Preconditions:** Verification action.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a verification sent twice, then one verification record exists.

#### FR-PAY-015 — Payment deadline expiry

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D2.5, RD-A02 | BREQ-018 | BR-D010 | OI-003 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL move the payment status to Reconciliation required when the online payment deadline passes, and SHALL NOT assume that no payment occurred.
- **Preconditions:** The deadline passes without verified payment.
- **Expected behavior:** Payment status becomes Reconciliation required, normal fulfillment is blocked, reservations move to reconciliation hold (FR-INV-007) and the owner and customer are informed.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given an expired deadline, then payment status is Reconciliation required, fulfillment is blocked and the order is not automatically cancelled.

#### FR-PAY-016 — Payment reconciliation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D2.5, D2.6, RD-A02 | BREQ-018, BREQ-031 | BR-D010 | FR-PAY-027 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner resolve reconciliation cases by recording one outcome: late payment verified (order continues), no payment received (order cancelled, reservations released), underpayment, overpayment, payment to wrong recipient, or payment after cancellation; outcomes that leave money owed to the customer SHALL create a refund obligation (FR-RET-005).
- **Preconditions:** Payment status Reconciliation required, or a payment arrives for a cancelled or expired order.
- **Expected behavior:** The reconciliation window is 24 hours from the payment deadline. Outcomes: verified (order continues), confirmed not received (order expires and reservations are released), or wrong amount, currency or recipient (handled per the payment workflows). Screenshots never verify a payment automatically.
- **Validation rules:** An outcome SHALL be recorded with a note.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given a payment received after cancellation, when recorded, then a refund obligation exists for the received amount.

#### FR-PAY-017 — Full payment only

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D2.8 | BREQ-017 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL require full payment of the order total and SHALL NOT offer deposits or installments.
- **Preconditions:** Always.
- **Expected behavior:** An underpayment is handled through reconciliation (FR-PAY-016); the order is not fulfilled until fully paid.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given an underpayment, then dispatch remains blocked.

#### FR-PAY-018 — Cash collection recording

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D2.1, RD-A05 | BREQ-017 | BR-D024 | OI-022 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner record cash collection for a cash order with actor, amount, currency, timestamp and order reference.
- **Preconditions:** Cash order delivered or collected.
- **Expected behavior:** Payment status becomes Cash collected. If the amount differs from the order total, the difference is recorded and the order cannot complete until resolved.
- **Validation rules:** Amount ≥ 0.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given a delivered COD order, when cash is recorded, then payment status is Cash collected.

#### FR-PAY-019 — Payment history

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D1.7 | BREQ-018 | BR-D015 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL show, for each order, the full history of payment events: instructions issued, evidence submitted, verification decisions, expiry, reconciliation outcomes and refunds.
- **Preconditions:** Order exists.
- **Expected behavior:** Customers see the events relevant to them (proposed: not internal notes).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given an order with two evidence submissions, then both appear in the history with their decisions.

#### FR-PAY-020 — Digital order summary

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D2.7, RD-A09 | BREQ-019 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL provide the customer with a digital order summary showing store, order reference, lines, fees, total, currency and status.
- **Preconditions:** Order submitted.
- **Expected behavior:** P0 essential order and payment information. It SHALL NOT be presented as a tax invoice.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Order's customer and store owner.
- **Acceptance conditions:** Given a submitted order, then the customer can open its summary in the Mini App.

#### FR-PAY-021 — Verified payment receipt

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | System | D2.7, RD-A09 | BREQ-019 | — | OI-032 |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL provide a digital payment receipt for each verified or cash-collected payment, stating that it records the seller's confirmation of receipt.
- **Preconditions:** Payment Verified or Cash collected.
- **Expected behavior:** Receipts SHALL NOT be labeled as tax invoices unless legal review approves (RISK-035).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Order's customer and store owner.
- **Acceptance conditions:** Given a verified payment, then the customer can open a receipt that is not labeled as a tax invoice.

#### FR-PAY-022 — No custody of funds

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | A10, E1.3, D4.5 | BREQ-017 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL NOT receive, hold, pool, escrow, settle, transfer or deduct commission from customer funds.
- **Preconditions:** Always.
- **Expected behavior:** All payment features are informational records of payments made directly between customer and seller.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given the complete feature set, then no function moves money or connects to a payment account for transfer.

#### FR-PAY-023 — No banking credentials

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | A10 | BREQ-017, BREQ-028 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL NOT request or store bank passwords, PINs, banking one-time codes or other banking credentials.
- **Preconditions:** Always.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given every form in the product, then none asks for banking credentials.

#### FR-PAY-024 — Payment evidence access

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D2.6, RD-C09 | BREQ-018, BREQ-028 | — | IR-FILE-002 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL store payment evidence privately and make it accessible only to the submitting customer, the store owner and platform administrators handling a related complaint.
- **Preconditions:** Evidence exists.
- **Expected behavior:** Access by administrators is audited.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** As stated.
- **Acceptance conditions:** Given a direct URL to evidence, when requested without authorization, then access is refused.

#### FR-PAY-025 — Automated KHQR verification

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P2 | Deferred | System | D2.3, RD-E15 | BREQ-018 | — | RISK-021, RISK-022 |

- **Release (RD-L04):** R3 — disposition DEFER
- **Requirement:** Automated payment verification through Bakong/KHQR or bank interfaces is deferred to P2 and SHALL NOT be implemented in the MVP.
- **Preconditions:** Provider access and authority confirmed.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Not applicable in MVP.

#### FR-PAY-026 — Dynamic payment generation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P2 | Deferred | System | D2.3 | BREQ-017 | — | RISK-021 |

- **Release (RD-L04):** R3 — disposition DEFER
- **Requirement:** Dynamic per-order KHQR generation and other payment integrations are deferred to P2 and SHALL NOT be implemented in the MVP.
- **Preconditions:** —
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Not applicable in MVP.

#### FR-PAY-027 — Reconciliation escalation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D2.5, RD-A02 | BREQ-018 | BR-D010 | FR-PAY-016 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL, when the reconciliation window ends, expire the order and release reservations if no payment evidence was submitted, and SHALL escalate the case for controlled resolution, keeping reservations on hold, if payment evidence remains unresolved.
- **Preconditions:** The 24-hour reconciliation window ends.
- **Expected behavior:** Escalated cases appear in a seller queue and administrator monitoring; evidence is never discarded. Unresolved mismatch reconciliation cases are escalated in the same way and are never expired by the system (RD-G09).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given an order with unreviewed payment evidence, when the window ends, then the payment status is Reconciliation escalated and reservations remain held.

#### FR-PAY-028 — Late payment handling

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D2.5, RD-A02 | BREQ-018 | — | FR-ORDER-018 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner record a late payment received for an ended order and SHALL then create a refund obligation, without reactivating the order.
- **Preconditions:** A payment is reported for an order that is Expired or Cancelled.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given an Expired order, when the owner records a late payment received, then a refund obligation is created and the order stays Expired.

#### FR-PAY-029 — Payment instruction snapshot

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D2.4, RD-B04 | BREQ-017 | BR-B010 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL capture the payment instructions shown to the customer at confirmation and SHALL NOT replace them when payment configuration later changes.
- **Preconditions:** An order is confirmed with an online payment method.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a confirmed order, when the owner changes bank details, then the order still shows the original instructions.

#### FR-PAY-030 — Payment mismatch reconciliation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D2.6, D2.8, RD-A02, RD-F01, RD-G09 | BREQ-018 | BR-D009, BR-D029 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner record that a payment was received with an incorrect amount, incorrect currency or to an incorrect recipient, SHALL hold the order for manual reconciliation, and SHALL NOT accept the mismatched payment automatically.
- **Preconditions:** Payment evidence is reviewed.
- **Expected behavior:** Payment status becomes Mismatch reconciliation (SM-05). Original evidence and the payment instruction snapshot are preserved and every reconciliation decision is recorded. Resolution: a verified balance payment (then Verified) or cancellation with a refund obligation for the amount actually received by the seller. Incorrect recipient: TeleCart records that the store account did not receive the money and does not act on funds it does not control. No exchange-rate, tolerance or automatic refund rule applies. The ordinary payment deadline does not expire a payment in Mismatch reconciliation; the approved 24-hour reconciliation window applies from the payment deadline, after which the case is escalated to the seller and administrators with reservations held (RD-G09). Reservations are never released automatically while received funds are unresolved.
- **Validation rules:** Verification and fulfillment SHALL be refused while the mismatch is unresolved.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given evidence for 9.00 USD on a 10.00 USD order, when the owner records an amount mismatch, then the payment is in Mismatch reconciliation, dispatch is refused and the evidence is retained; after a verified 1.00 USD balance payment the payment becomes Verified.

#### FR-PAY-031 — Suspicious payment configuration handling

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | B14, RD-B04, RD-F02 | BREQ-027 | BR-B010 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL temporarily disable the affected online payment methods of a store when a payment configuration change is flagged as suspicious, until the change is verified, while keeping cash on delivery and cash on pickup available if otherwise eligible.
- **Preconditions:** A payment configuration change is flagged as suspicious.
- **Expected behavior:** Only the affected methods are disabled unless a separately approved security restriction requires more. Existing orders keep their instruction snapshots; unverified replacement instructions are never shown. Sellers see why the method is disabled; customers see that the method is temporarily unavailable. Administrators verify, keep disabled or revert the change with a recorded reason. Flag rules are finalized in security architecture (OI-036).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Administrator decides; audited.
- **Acceptance conditions:** Given a flagged change to KHQR details, when a customer checks out, then KHQR is unavailable, cash on pickup remains available, and existing orders still show their original KHQR instructions.

### 3.12 Delivery and pickup (FR-FUL)

Seller-managed delivery and single-location pickup with manual status updates. **Online payment must be Verified before dispatch or pickup collection; cash orders are paid at handover.**

**Domain defaults.** Authorization: Only the store owner updates fulfillment for their stores' orders; customers see status for their own orders. Exceptions: Status actions on orders in an incompatible state are refused.

#### FR-FUL-001 — Fulfillment configuration

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D3.1 | BREQ-020 | — | — |

- **Revised (PROMPT-014B.1, RD-O02):** the methods are store pickup, delivery by app and delivery by store; see FR-FUL-020. At least one usable method is still required before publication.
- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner enable delivery, pickup or both.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** At least one SHALL be enabled before publication.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given pickup disabled, then checkout offers only delivery.

#### FR-FUL-002 — Delivery zones and fees

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D3.2 | BREQ-020 | BR-D020 | — |

- **Superseded (PROMPT-014B.1, RD-O04):** delivery fees are quoted per order (FR-FUL-021). Zones are no longer set up or required; existing zone data is kept, unused. Kept for history.
- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner define named delivery zones, each with a fee in the primary currency and an estimated delivery period.
- **Preconditions:** Delivery enabled.
- **Expected behavior:** Changes apply to orders submitted afterwards.
- **Validation rules:** Zone names unique in the store; fee ≥ 0.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given two zones, then checkout offers both with their fees.

#### FR-FUL-003 — Pickup location

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D3.5, C2.9 | BREQ-020 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner define exactly one pickup location per store with address, optional map pin and opening hours text.
- **Preconditions:** Pickup enabled.
- **Expected behavior:** Multiple locations are P2.
- **Validation rules:** Address required.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given pickup enabled, then exactly one pickup location is shown to customers.

#### FR-FUL-004 — Pickup instructions

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D3.7 | BREQ-020 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner provide pickup instructions shown to customers after confirmation.
- **Preconditions:** Pickup enabled.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given instructions, then a confirmed pickup order shows them.

#### FR-FUL-005 — Estimated delivery period

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D3.7 | BREQ-020 | — | — |

- **Superseded (PROMPT-014B.1, RD-O04):** the estimate is optional and given per order with the delivery quote (FR-FUL-021). Kept for history.
- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL show the selected zone's estimated delivery period at checkout and on the order.
- **Preconditions:** Delivery chosen.
- **Expected behavior:** Estimates are informational, not guarantees.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a zone estimate of 1–2 days, then it appears at checkout.

#### FR-FUL-006 — Preparing status

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D3.4, RD-A03 | BREQ-020 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner mark a confirmed order as Preparing.
- **Preconditions:** Order Confirmed.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a confirmed order, when marked Preparing, then the customer sees Preparing.

#### FR-FUL-007 — Dispatch with payment gate

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D3.4, D2.2, RD-A02, RD-G02 | BREQ-020 | BR-D007, BR-C016, BR-D027 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow the owner to mark a delivery order Dispatched only if its payment is Verified or its method is cash on delivery, and SHALL then deduct stock (FR-INV-008).
- **Preconditions:** Delivery order Confirmed or Preparing.
- **Expected behavior:** Repeated dispatch actions have no further effect. Dispatch is refused while a cancellation request is Submitted; the seller must decide the request first. The rule is enforced on the server and serialized with cancellation decisions (RD-G02).
- **Validation rules:** —
- **Exception behavior:** Dispatch of an unverified online-payment order is refused with the reason.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a KHQR order with payment Pending verification or Reconciliation required, when dispatch is attempted, then it is refused; given Verified, then it succeeds and stock is deducted once.

#### FR-FUL-008 — Ready for pickup

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D3.4, RD-G01 | BREQ-020 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner mark a pickup order Ready for pickup, regardless of payment status, and SHALL inform the customer.
- **Preconditions:** Pickup order Confirmed or Preparing.
- **Expected behavior:** For online-payment orders the customer is reminded that payment must be verified before handover. The time the order became ready and, where the store has a collection period, the order's collection deadline are recorded and shown to the customer (FR-FUL-019).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a ready pickup order, then the customer sees Ready for pickup with instructions.

#### FR-FUL-009 — Collection with payment gate

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D3.6, D2.6, C2.4 | BREQ-020 | BR-D007, BR-D024, BR-C016 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow the owner to mark a pickup order Collected only if its payment is Verified, or its method is cash on pickup and cash collection is recorded at the same time, and SHALL then deduct stock (FR-INV-008).
- **Preconditions:** Pickup order Ready for pickup.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Collection of an unverified online-payment order is refused.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a bank transfer order not verified, when collection is attempted, then it is refused; given cash on pickup with cash recorded, then it succeeds.

#### FR-FUL-010 — Delivered confirmation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D3.6 | BREQ-020 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner mark a dispatched order Delivered.
- **Preconditions:** Order Dispatched.
- **Expected behavior:** For cash on delivery, the owner records cash at the same time or later (FR-PAY-018).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a dispatched order, when marked Delivered, then the customer sees Delivered.

#### FR-FUL-011 — Collected confirmation record

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D3.6 | BREQ-020 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL record the collection time and the acting owner for every collected order.
- **Preconditions:** FR-FUL-009 succeeded.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a collected order, then the collection time is shown in its history.

#### FR-FUL-012 — Failed delivery

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D3.4, RD-A03 | BREQ-020 | — | FR-FUL-017, FR-FUL-018 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner record that a dispatched order could not be delivered, with a reason of failed delivery or customer refusal.
- **Preconditions:** Order Dispatched.
- **Expected behavior:** Fulfillment becomes Delivery failed. The owner then records the goods as returned to seller (FR-FUL-018) or arranges another delivery attempt (FR-FUL-017). Physical stock is not restored until inspection (FR-INV-021).
- **Validation rules:** A reason SHALL be given.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given a failed delivery recorded, then the order shows Delivery failed and the reason.

#### FR-FUL-013 — Customer fulfillment visibility

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D5.2 | BREQ-016, BREQ-020 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL show the customer the current fulfillment status, estimated period or pickup instructions for their order.
- **Preconditions:** Order exists.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Order's customer only.
- **Acceptance conditions:** Given a dispatched order, then the customer sees Dispatched.

#### FR-FUL-014 — Delivery OTP

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P2 | Deferred | System | D3.6 | BREQ-020 | — | — |

- **Release (RD-L04):** R3 — disposition DEFER
- **Requirement:** One-time-code confirmation of delivery is deferred to P2 and SHALL NOT be implemented in the MVP.
- **Preconditions:** —
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Not applicable in MVP.

#### FR-FUL-015 — Courier integrations

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P2 | Deferred | System | D3.4 | BREQ-020 | — | — |

- **Release (RD-L04):** R3 — disposition DEFER
- **Requirement:** Third-party courier integrations and advanced delivery scheduling are deferred to P2 and SHALL NOT be implemented in the MVP.
- **Preconditions:** —
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Not applicable in MVP.

#### FR-FUL-016 — Out for delivery

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D3.4, RD-A03 | BREQ-020 | — | — |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL let the owner optionally mark a dispatched order Out for delivery.
- **Preconditions:** The order is Dispatched.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a dispatched order, when marked Out for delivery, then the customer sees the new status.

#### FR-FUL-017 — Redelivery with customer agreement

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D3.4, RD-A03, RD-F03 | BREQ-020 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner arrange a redelivery after a failed delivery only after recording the customer's agreement, and SHALL record every delivery attempt.
- **Preconditions:** Delivery failed or the customer refused the goods.
- **Expected behavior:** Attempt history (time, outcome, reason, agreement) is preserved. Stock deducted at the first dispatch is not deducted again; cash is collected at most once; failed-delivery and inspection rules (FR-FUL-012, FR-FUL-018) still apply. No maximum attempts, fee or time limit is defined.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given Delivery failed, when the owner records customer agreement and a new attempt, then fulfillment returns to Out for delivery, no stock movement is created and the attempt is recorded.

#### FR-FUL-018 — Returned undelivered goods

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D3.4, RD-A03 | BREQ-020 | BR-C012 | FR-INV-021, FR-INV-024 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner record undelivered goods as returned to seller, SHALL then cancel the order with a refund obligation if payment was verified, and SHALL require inspection before sellable restock.
- **Preconditions:** Delivery failed and the goods are back with the seller.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a returned undelivered order with verified payment, when goods are recorded returned, then the order is Cancelled, a refund obligation exists and stock is unchanged until inspection.

#### FR-FUL-019 — Pickup collection period and uncollected pickup cancellation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D3.5, D3.7, RD-G01 | BREQ-020 | BR-D026 | FR-FUL-008, FR-RET-005, FR-INV-006, OI-050 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner configure and disclose a pickup collection period, and SHALL let the owner cancel a Ready-for-pickup order that was not collected by its collection deadline, with customer notification, reservation release and a refund obligation if payment was received.
- **Preconditions:** Pickup order Ready for pickup; the order's collection deadline has passed; the order is not Collected.
- **Expected behavior:** The collection deadline of each order is fixed when the order becomes Ready for pickup using the period in force at that time; later setting changes do not alter existing deadlines. Cancellation is a seller action — the system does not cancel automatically. Reservations are released exactly once; a received payment creates a refund obligation; repeated requests have no further effect.
- **Validation rules:** No platform minimum or maximum period is defined (OI-050). A reason is recorded.
- **Exception behavior:** Cancellation before the deadline, after collection or for a store without a disclosed period is refused with the reason.
- **Authorization:** Owner of the order's store; a Restricted seller may perform it as resolution of an existing obligation; audited.
- **Acceptance conditions:** Given a Ready-for-pickup order whose deadline has passed, when the owner cancels it, then the order is Cancelled, reserved stock is released once, the customer is notified and a refund obligation exists if payment was Verified; given the store period is changed afterwards, then other orders keep their recorded deadlines.

### 3.13 Cancellation, returns, refunds and complaints (FR-RET)

Commercial safety gate behavior (G-01, G-02, G-04, G-05, G-06). The behavior is P0; dedicated management screens are P1. **Refunds are made by the seller directly; TeleCart records them and never transfers funds.**

**Domain defaults.** Authorization: Customers act only on their own orders; store owners only on their stores' orders. Exceptions: Requests on orders in an incompatible state are refused with the reason.

#### FR-RET-001 — Cancel before confirmation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D4.1 | BREQ-021, BREQ-031 | BR-D021, BR-C006 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the customer cancel an order immediately while it is pending confirmation.
- **Preconditions:** Order Pending confirmation.
- **Expected behavior:** Order becomes Cancelled; reservations are released once; the owner is notified.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Order's customer.
- **Acceptance conditions:** Given a pending order, when the customer cancels, then status is Cancelled and stock is released.

#### FR-RET-002 — Cancellation request after confirmation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D4.2 | BREQ-021, BREQ-031 | BR-D022 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the customer submit a cancellation request with a reason for a confirmed order that has not been dispatched or collected.
- **Preconditions:** Order Confirmed and not Dispatched or Collected.
- **Expected behavior:** Cancellation request status becomes Submitted; the owner is notified (FR-NOTIF-007).
- **Validation rules:** Only one open request per order.
- **Exception behavior:** Domain default.
- **Authorization:** Order's customer.
- **Acceptance conditions:** Given a confirmed order, when the customer requests cancellation, then the owner sees a pending request.

#### FR-RET-003 — Seller cancellation review

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D4.2, RD-A08 | BREQ-021 | BR-D022 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner approve or decline a cancellation request, declining with a reason.
- **Preconditions:** Cancellation request Submitted.
- **Expected behavior:** Approval cancels the order (FR-RET-004, FR-RET-005). Decline leaves the order unchanged and informs the customer.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given a request, when declined with a reason, then the customer sees the decline and reason.

#### FR-RET-004 — Release on approved cancellation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D4.2, C2.3 | BREQ-021, BREQ-031 | BR-C006 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL release the order's reservations exactly once when a cancellation is approved.
- **Preconditions:** Cancellation approved.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given an approved cancellation, then reserved decreases once.

#### FR-RET-005 — Refund obligation on paid cancellation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D4.2, D4.5, RD-A10 | BREQ-022, BREQ-031 | BR-D013 | FR-RET-019, OI-017 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL create a refund obligation for the verified amount owed to the customer and SHALL show it to the owner and customer until a refund is recorded.
- **Preconditions:** An order with Verified payment is cancelled, or reconciliation records money owed.
- **Expected behavior:** Provisional seller targets (subject to legal review, OI-017): acknowledge within 24 hours, initiate within three business days (FR-RET-019).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a verified order cancelled, then a refund obligation equal to the verified amount exists.

#### FR-RET-006 — No cancellation after handover

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D4.2, RD-A08 | BREQ-021 | — | — |

- **Release (RD-L04):** R1.0 (minimal) — disposition SIMPLIFY
- **Requirement:** The system SHALL refuse cancellation requests after dispatch or collection and SHALL direct the customer to the return process.
- **Preconditions:** Order Dispatched or Collected.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a dispatched order, when cancellation is requested, then it is refused and the return option is shown.

#### FR-RET-007 — Return request

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D4.3 | BREQ-022, BREQ-031 | — | OI-021 |

- **Release (RD-L04):** R1.0 (minimal) — disposition SIMPLIFY
- **Requirement:** The system SHALL let the customer submit a return request for one or more items with quantities, a reason and optional photos.
- **Preconditions:** Order Delivered or Collected and within the store's return window.
- **Expected behavior:** Return request status Submitted; owner notified (FR-NOTIF-008).
- **Validation rules:** Quantities SHALL NOT exceed delivered quantities less earlier returns.
- **Exception behavior:** Requests outside the policy window are refused with the policy shown.
- **Authorization:** Order's customer.
- **Acceptance conditions:** Given a delivered order within the window, when a return is requested, then the owner sees it.

#### FR-RET-008 — Return eligibility

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived — pending OI-021 | System | D4.4, RD-E11 | BREQ-022 | — | OI-021 |

- **Release (RD-L04):** R1.0 (minimal) — disposition SIMPLIFY
- **Requirement:** The system SHALL evaluate return requests against the store's return window and any platform minimum standards.
- **Preconditions:** Return request submission.
- **Expected behavior:** Platform minimums pending OI-021 and legal review.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a window of 7 days, then a request on day 8 is refused.

#### FR-RET-009 — Seller return policy

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D4.4, RD-G03 | BREQ-022, BREQ-031 | BR-D028 | OI-021 |

- **Revised (PROMPT-014B.1, RD-O07, RD-O08):** new versions are a return preference (FR-POL-003) with the platform delivery fee refund rule (FR-POL-004); free-text authoring is no longer offered. Earlier written versions stay valid and snapshotted until replaced.
- **Release (RD-L04):** R1.0 (minimal) — disposition SIMPLIFY
- **Requirement:** The system SHALL let the owner define a return policy (window in days, conditions text) and SHALL display it in the storefront and at checkout.
- **Preconditions:** The seller owns the store.
- **Expected behavior:** The policy cannot set conditions below platform minimums (OI-021). The policy states how delivery fees are treated in refunds (RD-G03). Policies are versioned; the version in force when the order is placed is snapshotted with the order and governs its refunds, subject to applicable legal requirements.
- **Validation rules:** Window ≥ 0 days.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a policy, then it is linked from the storefront and the checkout summary.

#### FR-RET-010 — Seller return review

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D4.3 | BREQ-022 | — | — |

- **Release (RD-L04):** R1.0 (minimal) — disposition SIMPLIFY
- **Requirement:** The system SHALL let the owner approve or decline a return request, declining with a reason, and record when goods are received.
- **Preconditions:** Return request Submitted.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given an approved return, when goods are received, then the owner can record inspection.

#### FR-RET-011 — Inspection outcome

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D4.6 | BREQ-022 | BR-C012, BR-D014 | — |

- **Release (RD-L04):** R1.0 (minimal) — disposition SIMPLIFY
- **Requirement:** The system SHALL require the owner to record an inspection outcome for each returned item: sellable or not sellable.
- **Preconditions:** Returned goods received.
- **Expected behavior:** Sellable items restock through FR-INV-021; not sellable items do not change sellable stock.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a returned item inspected as not sellable, then on-hand is unchanged.

#### FR-RET-012 — Refund record

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D4.5 | BREQ-022, BREQ-031 | BR-D013 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the owner record a refund made outside TeleCart with amount, method, date and optional reference.
- **Preconditions:** A refund obligation or approved return exists.
- **Expected behavior:** TeleCart does not transfer money (FR-PAY-022). The customer sees the refund record.
- **Validation rules:** Amount > 0.
- **Exception behavior:** Domain default.
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given a refund recorded, then the customer sees amount, method and date.

#### FR-RET-013 — Refund limit

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D4.5 | BREQ-022 | BR-D013 | — |

- **Release (RD-L04):** R1.0 (minimal) — disposition SIMPLIFY
- **Requirement:** The system SHALL refuse a refund record that would make total refunds for an order exceed the verified or cash-collected amount for that order.
- **Preconditions:** Refund recording.
- **Expected behavior:** Refunds may be broken down into merchandise and delivery fee where the order's policy snapshot permits; the delivery-fee part never exceeds the fee charged and the total never exceeds the received amount (RD-G03).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given verified 20 and refunds of 15, when a refund of 6 is recorded, then it is refused.

#### FR-RET-014 — Refund status

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D4.5, RD-A10, RD-F08 | BREQ-022 | BR-D019 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL track each refund obligation through Required, Acknowledged, Initiated, Completed, Failed, Disputed, Escalated and Closed, SHALL keep refund completion separate from dispute closure, and SHALL prevent duplicate recording of the same refund.
- **Preconditions:** Refund obligation exists.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a recorded refund, when the customer disputes it, then status is Disputed and support is informed.

#### FR-RET-015 — Cancellation and return management interface

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | D4.2, D4.3 | BREQ-021, BREQ-022 | — | — |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL provide the owner a dedicated view listing all cancellation and return requests with filters by status and date.
- **Preconditions:** Signed in.
- **Expected behavior:** Before P1, requests are handled from the order detail view (P0).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given open requests, then the view lists them filterable by status.

#### FR-RET-016 — Refund tracking interface

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | D4.5 | BREQ-022 | — | — |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL provide the owner a dedicated view of refund obligations and refund records with totals by status.
- **Preconditions:** Signed in.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given refunds, then the view shows outstanding and recorded totals.

#### FR-RET-017 — Complaint submission channel

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | D4.7, E4.4, RD-E10 | BREQ-023, BREQ-031 | — | OI-013 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL give customers and sellers a visible way to contact TeleCart support and report a complaint, including about a store or listing.
- **Preconditions:** Always.
- **Expected behavior:** In P0 this may be a Telegram support contact with a documented handling procedure (G-06).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Any user.
- **Acceptance conditions:** Given the storefront, then a 'Report a problem' link to support is visible.

#### FR-RET-018 — Complaint reporting interface

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Customer | D4.7 | BREQ-023 | — | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL let customers submit a structured complaint about an order, store or listing from the Mini App, and track its status.
- **Preconditions:** Customer identified.
- **Expected behavior:** Complaints are handled in FR-ADMIN-007.
- **Validation rules:** A category and description are required.
- **Exception behavior:** Domain default.
- **Authorization:** Complainant only.
- **Acceptance conditions:** Given a complaint about an order, then it appears in the administration complaint list linked to that order.

#### FR-RET-019 — Refund acknowledgment and initiation targets

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D4.5, RD-A10 | BREQ-022 | BR-D013 | OI-017 |

- **Release (RD-L04):** R1.0 (minimal) — disposition SIMPLIFY
- **Requirement:** The system SHALL track the provisional targets of acknowledging a refund obligation within 24 hours and initiating it within three business days, and SHALL show overdue obligations to the owner and administrators.
- **Preconditions:** A refund obligation exists.
- **Expected behavior:** Targets are subject to legal review (OI-017). TeleCart records; the seller transfers funds.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given an obligation not acknowledged after 24 hours, then it is shown as overdue.

#### FR-RET-020 — Refund failure and escalation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D4.5, RD-A10 | BREQ-022 | — | — |

- **Release (RD-L04):** R1.0 (minimal) — disposition SIMPLIFY
- **Requirement:** The system SHALL let the owner record a failed refund with a reason and SHALL let the customer dispute a refund, escalating unresolved cases to complaint handling (FR-ADMIN-007).
- **Preconditions:** A seller-initiated refund failed or the customer disputes it.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a refund recorded failed, then the obligation stays open and visible to the customer and administrators.

#### FR-RET-021 — System withdrawal of cancellation requests

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Conditional | System | D4.2, RD-F07, RD-G04 | BREQ-021 | — | OD-025 |

- **Release (RD-L04):** R1.0 (minimal) — disposition SIMPLIFY
- **Requirement:** The system SHALL withdraw a submitted cancellation request only when an approved invalidation condition occurs, recording the reason, creating an audit event, notifying the customer and preserving the request history.
- **Preconditions:** A cancellation request is Submitted. Automatic withdrawal stays disabled until the owner approves the conditions (RD-G04); until then the seller declines such a request with a reason.
- **Expected behavior:** Candidate invalidation conditions (require owner confirmation, OD-025): (1) the order is Expired after reconciliation; (2) the order is Cancelled through another approved path (for example missing stock or returned undelivered goods); (3) the store's final closure process cancels the order under an approved rule.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Applies to the system only.
- **Acceptance conditions:** Given a Submitted request, when the order is cancelled for missing stock, then the request is Withdrawn by system with reason, audit and customer notification.

#### FR-RET-022 — Dispute closure separate from refund completion

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Conditional | Platform administrator | D4.5, D4.7, RD-F08 | BREQ-022 | BR-D013 | OI-046 |

- **Release (RD-L04):** R1.0 (minimal) — disposition SIMPLIFY
- **Requirement:** The system SHALL record refund completion and dispute closure as separate events, and SHALL NOT treat a completed refund as automatically resolving a dispute.
- **Preconditions:** A refund is Completed or Disputed.
- **Expected behavior:** A customer may dispute a completed refund within a configurable dispute window whose duration is an unresolved policy dependency (OI-046); no default duration is approved. Disputes close only with a recorded resolution.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Administrator closes escalated disputes; audited.
- **Acceptance conditions:** Given a Completed refund with an open dispute, then the obligation is not Closed until the dispute has a recorded resolution.

### 3.14 Telegram bot and notifications (FR-NOTIF)

One centralized TeleCart Bot (B10) sends seller notifications to the owner's personal Telegram chat (B11) and offers authorized quick actions (D5.3). Customer messages are sent only where Telegram permits.

**Domain defaults.** Authorization: Every bot action is authorized on the server for the linked seller and the target store (BR-D016). Notifications reveal store data only to that store's owner. Exceptions: A notification that cannot be delivered is retried and logged; the underlying transaction is never rolled back (BR-D017).

#### FR-NOTIF-001 — Centralized bot

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B10 | BREQ-024 | — | IR-TG-002 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL use a single TeleCart Bot for all stores in the MVP.
- **Preconditions:** —
- **Expected behavior:** Branded per-store bots are P2 (FR-NOTIF-022).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given two stores, then both use the same bot.

#### FR-NOTIF-002 — Seller bot account linking

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B10, B11, RD-B12 | BREQ-024 | — | IR-TG-002 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let a signed-in seller link the seller account to a Telegram chat with the bot through a single-use linking code, separately from authentication.
- **Preconditions:** The seller is signed in to the dashboard.
- **Expected behavior:** Proposed code lifetime: 10 minutes. Linking a chat already linked to another seller account is refused.
- **Validation rules:** The Telegram user completing the link SHALL be the seller's verified Telegram identity where one exists.
- **Exception behavior:** Expired or used codes are refused.
- **Authorization:** Owner of the seller account; audited.
- **Acceptance conditions:** Given a valid code, when sent to the bot, then the chat is linked; reusing the code fails.

#### FR-NOTIF-003 — Unlink and relink bot

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | B10, RD-B12 | BREQ-024 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the seller unlink and relink the bot notification destination, with ownership validation and audit logging.
- **Preconditions:** The chat is linked.
- **Expected behavior:** Unlinking stops notifications and bot actions for that chat but does not delete orders, disconnect the storefront or remove dashboard access.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Owner; audited.
- **Acceptance conditions:** Given unlinking, then a later order sends no bot message to that chat.

#### FR-NOTIF-004 — Store-labeled notifications

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B5, B11 | BREQ-024 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL identify the store name in every seller notification and action.
- **Preconditions:** Seller owns multiple stores.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given two stores, then each notification names its store.

#### FR-NOTIF-005 — New order notification

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D5.1 | BREQ-024 | — | — |

- **Revised (PROMPT-014B.1, RD-O09):** for order requests the notification follows FR-NOTIF-020 (View order action; confirmation in the Seller Mini App).
- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL notify the store owner of each new order with reference, items summary, total, fulfillment method and accept/reject actions.
- **Preconditions:** Order created.
- **Expected behavior:** Only the order's contact phone, delivery address, map pin and delivery instructions are included.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a new order, then the owner receives a message with accept and reject actions.

#### FR-NOTIF-006 — Payment submission notification

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D5.1 | BREQ-024 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL notify the store owner when payment evidence is submitted, with a link to verify in the dashboard.
- **Preconditions:** Evidence submitted.
- **Expected behavior:** Payment verification is not offered as a bot action in the MVP (D5.3 lists accept, reject and fulfillment actions only).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given evidence submitted, then the owner is notified and directed to the dashboard.

#### FR-NOTIF-007 — Cancellation notification

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D5.1 | BREQ-024 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL notify the store owner of customer cancellations and cancellation requests.
- **Preconditions:** Customer cancels or requests cancellation.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a cancellation request, then the owner is notified.

#### FR-NOTIF-008 — Return notification

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D5.1 | BREQ-024 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL notify the store owner of new return requests.
- **Preconditions:** Return requested.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a return request, then the owner is notified.

#### FR-NOTIF-009 — Low-stock notification

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | System | D5.1, C2.7 | BREQ-008, BREQ-024 | — | — |

- **Release (RD-L04):** R1.1 — disposition DEFER
- **Requirement:** The system SHALL deliver low-stock alerts to the store owner by bot, with dashboard fallback.
- **Preconditions:** FR-INV-015 triggered.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a threshold crossing, then the owner receives one alert.

#### FR-NOTIF-010 — Accept from bot

- **Superseded for the MVP (PROMPT-014B.3, RD-P03, D5.3-A1):** no order-changing bot action is offered; the action happens in the authenticated Seller Mini App. Kept for history and possible post-MVP use; see FR-NOTIF-021.

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D5.3 | BREQ-024 | BR-D016 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the store owner accept a pending order through a bot action, with the same rules as FR-ORDER-005.
- **Preconditions:** Order Pending confirmation.
- **Expected behavior:** The bot message is updated to show the result.
- **Validation rules:** —
- **Exception behavior:** Stale actions on orders no longer pending are refused with the current status.
- **Authorization:** Authorized per FR-NOTIF-013.
- **Acceptance conditions:** Given a pending order, when Accept is pressed, then the order is Confirmed and the message shows Confirmed.

#### FR-NOTIF-011 — Reject from bot

- **Superseded for the MVP (PROMPT-014B.3, RD-P03, D5.3-A1):** no order-changing bot action is offered; the action happens in the authenticated Seller Mini App. Kept for history and possible post-MVP use; see FR-NOTIF-021.

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D5.3 | BREQ-024 | BR-D016 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the store owner reject a pending order through a bot action, choosing a reason, with the same rules as FR-ORDER-006.
- **Preconditions:** Order Pending confirmation.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** As FR-NOTIF-010.
- **Authorization:** Authorized per FR-NOTIF-013.
- **Acceptance conditions:** Given Reject with reason, then the order is Rejected and stock released.

#### FR-NOTIF-012 — Fulfillment actions from bot

- **Superseded for the MVP (PROMPT-014B.3, RD-P03, D5.3-A1):** no order-changing bot action is offered; the action happens in the authenticated Seller Mini App. Kept for history and possible post-MVP use; see FR-NOTIF-021.

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D5.3 | BREQ-024 | BR-D007, BR-D016 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let the store owner update fulfillment status (Preparing, Dispatched, Ready for pickup, Delivered, Collected) through bot actions, enforcing the same payment gates as FR-FUL-007 and FR-FUL-009.
- **Preconditions:** Order Confirmed.
- **Expected behavior:** Recording cash amounts may require the dashboard (proposed).
- **Validation rules:** —
- **Exception behavior:** Refused gates are explained in the bot.
- **Authorization:** Authorized per FR-NOTIF-013.
- **Acceptance conditions:** Given an unverified KHQR order, when Dispatched is pressed, then it is refused with the reason.

#### FR-NOTIF-013 — Callback authorization

- **Revised (PROMPT-014B.3, RD-P03):** with View order only, no callback changes an order; opening an order is authorized by the Seller Mini App session (seller, store ownership, order). Any callback that remains is still authenticated, authorized and idempotent.

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D5.3 | BREQ-024, BREQ-028 | BR-D016 | IR-TG-006 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL authorize every bot action by confirming the request genuinely came from Telegram, the Telegram user is linked to a seller account, and that seller owns the order's store.
- **Preconditions:** A bot action is received.
- **Expected behavior:** Authorization does not rely on data embedded in the button alone.
- **Validation rules:** —
- **Exception behavior:** Unauthorized actions are refused and logged as security events.
- **Authorization:** —
- **Acceptance conditions:** Given a forwarded bot message pressed by another Telegram user, then the action is refused.

#### FR-NOTIF-014 — Duplicate and replayed actions

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D5.3 | BREQ-024 | BR-D019 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL apply each bot action at most once and SHALL ignore repeated or replayed deliveries of the same action.
- **Preconditions:** A bot action is received.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given the same callback delivered twice, then one state change occurs.

#### FR-NOTIF-015 — Customer notifications within permissions

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived — pending OI-007 | System | D5.2, RD-D07 | BREQ-016, BREQ-024 | — | OI-007 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL send order updates to a customer through the bot only when Telegram permits the bot to message that customer, and SHALL otherwise rely on the Mini App order view.
- **Preconditions:** Order events (confirmation, payment, fulfillment).
- **Expected behavior:** The customer may be invited to allow bot messages (method per OI-007).
- **Validation rules:** —
- **Exception behavior:** No unsolicited messages are attempted where not permitted.
- **Authorization:** —
- **Acceptance conditions:** Given a customer who has not allowed bot messages, then no bot message is attempted and the Mini App shows the current status.

#### FR-NOTIF-016 — Notification retry

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D5.5, RD-D07 | BREQ-024 | BR-D017 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL retry failed notifications automatically with increasing delays, up to a configured maximum.
- **Preconditions:** Delivery failed with a retryable error.
- **Expected behavior:** Notifications are created through a transactional outbox or equivalent in the same transaction as the business event, and retried with controlled backoff.
- **Validation rules:** —
- **Exception behavior:** Permanent errors (for example the user blocked the bot) are not retried.
- **Authorization:** —
- **Acceptance conditions:** Given a temporary failure, then delivery is retried and the outcome logged.

#### FR-NOTIF-017 — Notification delivery log

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | D5.5 | BREQ-024 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL log each notification's recipient type, store, event, attempts, final outcome and error class, without message content beyond what is needed.
- **Preconditions:** Any notification.
- **Expected behavior:** Store owners can see delivery outcomes for their own store's notifications (proposed).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Administrators: all; owners: own stores.
- **Acceptance conditions:** Given a failed notification, then the log shows attempts and the final error class.

#### FR-NOTIF-018 — Dashboard fallback

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Store owner | D5.5 | BREQ-024 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL show all seller notifications in a dashboard notification list, whether or not bot delivery succeeded.
- **Preconditions:** Always.
- **Expected behavior:** Unread items are highlighted.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a bot delivery failure, then the notification is still in the dashboard list.

#### FR-NOTIF-019 — Notification failure isolation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D5.5 | BREQ-024 | BR-D017 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL commit business transactions independently of notification delivery, so that a notification failure never causes order, payment or inventory data to be lost or rolled back.
- **Preconditions:** Any transaction emitting a notification.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given the bot API unavailable, when an order is submitted, then the order is stored and the notification is queued.

#### FR-NOTIF-020 — Notification language

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | E4.5 | BREQ-024, BREQ-030 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL send each notification in the recipient's selected language (Khmer or English).
- **Preconditions:** Any notification.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a seller with Khmer selected, then bot notifications are in Khmer.

#### FR-NOTIF-021 — Staff group notifications

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P2 | Deferred | System | B11 | BREQ-024 | — | — |

- **Release (RD-L04):** R3 — disposition DEFER
- **Requirement:** Notifications to private staff Telegram groups are deferred to P2 and SHALL NOT be implemented in the MVP.
- **Preconditions:** —
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Not applicable in MVP.

#### FR-NOTIF-022 — Branded seller bots

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P2 | Deferred | System | B10 | BREQ-024 | — | — |

- **Release (RD-L04):** R3 — disposition DEFER
- **Requirement:** Optional branded per-store bots are deferred to P2 and SHALL NOT be implemented in the MVP.
- **Preconditions:** —
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Not applicable in MVP.

#### FR-NOTIF-023 — Durable notification events

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | D5.5, RD-D07 | BREQ-024 | BR-D017 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL create notification events durably in the same transaction as the business change (transactional outbox or equivalent) so that committed events are not lost.
- **Preconditions:** A business event requiring notification commits.
- **Expected behavior:** Success means provider acceptance; it is not proof of delivery or reading.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a crash after an order commits, when the system restarts, then the order notification is still sent once.

### 3.15 Seller analytics (FR-ANLY)

Basic store-level analytics (P1). Estimated gross profit is **not** accounting profit (BR-E010).

**Domain defaults.** Authorization: Store owners see analytics only for their own stores. Exceptions: —

#### FR-ANLY-001 — Sales summary

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | E3.1, RD-E04, RD-F04 | BREQ-025 | — | — |

- **Release (RD-L04):** R1.0 — disposition ADD
- **Revision (RD-L04):** promoted to Release 1.0 as the basic sales summary (orders and revenue for today, 7 and 30 days); FR-ANLY-002 merged.
- **Requirement:** The system SHALL show, for a selected store and period, gross sales, net sales, number of completed orders and average order value in the store's primary currency.
- **Preconditions:** Signed in.
- **Expected behavior:** Gross sales: completed merchandise sales after discounts, before refunds. Net sales: gross sales minus merchandise refunds recorded in the period. Average order value: gross sales divided by completed orders. Delivery fees and other charges are shown separately.
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given 3 completed orders in a period, then sales value equals their totals.

#### FR-ANLY-002 — Order summary

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | E3.1 | BREQ-025 | — | — |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL show counts of orders by order status for a selected store and period, including rejected, cancelled and expired orders.
- **Preconditions:** Signed in.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given orders in mixed statuses, then counts per status are shown.

#### FR-ANLY-003 — Product performance

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | E3.1 | BREQ-025 | — | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL list products and SKUs by units sold and sales value for a selected store and period.
- **Preconditions:** Signed in.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given sales, then the top products by units are listed.

#### FR-ANLY-004 — Inventory summary

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | E3.1 | BREQ-025 | — | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL show, for a selected store, SKUs that are out of stock, low stock and the total on-hand units.
- **Preconditions:** Signed in.
- **Expected behavior:** Stock value at cost is shown only where cost prices exist.
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given low-stock SKUs, then they are listed.

#### FR-ANLY-005 — Estimated gross profit

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | E3.1, RD-E04 | BREQ-025 | BR-E010 | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL show estimated gross profit as net sales minus adjusted cost of goods sold, labeled as an operational estimate, and SHALL show sales without cost data separately instead of treating missing cost as zero.
- **Preconditions:** Cost prices are recorded for at least one SKU of the store and missing for at least one other SKU.
- **Expected behavior:** Excludes delivery fees, refunds handled per OD-013, and all other costs; the label explains this.
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given sales where half the items lack cost prices, then the estimate is labeled and the coverage share is shown.

#### FR-ANLY-006 — Date filtering

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | E3.1 | BREQ-025 | — | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL let the owner select preset periods (today, last 7 days, last 30 days, this month) and a custom date range, using Cambodia time (ICT).
- **Preconditions:** Analytics open.
- **Expected behavior:** —
- **Validation rules:** End date SHALL NOT precede start date.
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a custom range, then all analytics reflect only that range.

#### FR-ANLY-007 — Store-level scope

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | System | E3.1, B5, RD-E05 | BREQ-025 | BR-E007 | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL compute analytics per store, SHALL let an owner switch between owned stores, and SHALL NOT combine stores or currencies.
- **Preconditions:** Always.
- **Expected behavior:** Combined multi-store reporting is P2 or later and requires an approved conversion policy.
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given two sellers, then neither can see the other's figures.

#### FR-ANLY-008 — Analytics export

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | E3.3 | BREQ-010, BREQ-025 | BR-E008 | — |

- **Release (RD-L04):** — — disposition SUPERSEDED
- **Superseded (RD-L04, 2026-12-19):** removed from the planned scope as redundant; alternative: FR-DATA-017 (Release 2).
- **Requirement:** The system SHALL let the owner export the displayed analytics as CSV or Excel under FR-DATA-011.
- **Preconditions:** Analytics open.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given an export, then the file matches the on-screen figures.

### 3.16 Customer management (FR-CUST)

Store-specific customer records built from orders. A customer has one TeleCart identity, but each store sees only its own relationship with that customer (B15).

**Domain defaults.** Authorization: Store owners see only customers who have ordered from their store, and only the fields needed to serve them. Exceptions: —

#### FR-CUST-001 — Store customer directory

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | E3.2, B15 | BREQ-026 | BR-E007 | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL list, for a selected store, the customers who have submitted orders to that store, with name as provided by Telegram, contact phone used, order count, total completed value and last order date.
- **Preconditions:** Signed in.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a customer who ordered from stores A and B, then store A's directory shows only A's orders.

#### FR-CUST-002 — Customer purchase history

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | E3.2 | BREQ-026 | — | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL show, for a customer in a store's directory, that customer's orders with that store only.
- **Preconditions:** Signed in.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a customer, then the history lists only orders with the current store.

#### FR-CUST-003 — Data minimization

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | System | E3.5, RD-E06 | BREQ-026, BREQ-028 | BR-E007 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL limit store-visible customer data to what the customer provided to that store in orders plus the Telegram display name, and SHALL NOT expose the customer's Telegram user ID, other stores, or platform-wide activity.
- **Preconditions:** Always.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given the directory, then no field reveals another store's relationship with the customer.

#### FR-CUST-004 — No cross-store profiling

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B15, E3.5 | BREQ-026, BREQ-028 | BR-E007 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL NOT provide any store, export or analytic with customer information derived from the customer's activity in other stores.
- **Preconditions:** Always.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given any seller-facing function, then no cross-store customer data is returned.

#### FR-CUST-005 — Customer access to own data

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | B15, E3.4 | BREQ-026, BREQ-028 | BR-D018 | OI-008 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let customers view their own saved contact details and orders, and request deletion of their data under the approved retention and deletion policy.
- **Preconditions:** Customer identified.
- **Expected behavior:** Deletion handling pending OI-008.
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Customer only.
- **Acceptance conditions:** Given a customer, then they can view their saved phone and addresses.

### 3.17 Platform administration (FR-ADMIN)

Platform administrator functions in the Platform Administration Dashboard.

**Domain defaults.** Authorization: Platform administrators only. Every administrative action and every administrator view of store-private or customer data is audited (FR-GOV-001). Exceptions: —

#### FR-ADMIN-001 — Verification review queue

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | B4 | BREQ-027 | — | — |

- **Release (RD-L04):** R1.0 (minimal) — disposition KEEP
- **Requirement:** The system SHALL list pending seller verification submissions oldest first, with the submitted verification elements.
- **Preconditions:** Signed in as administrator.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given pending submissions, then they are listed oldest first.

#### FR-ADMIN-002 — Seller account administration

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | B4, B13 | BREQ-027 | — | — |

- **Release (RD-L04):** R1.0 (minimal) — disposition KEEP
- **Requirement:** The system SHALL let administrators search seller accounts and view status, verification history, owned stores and suspension history.
- **Preconditions:** Signed in as administrator.
- **Expected behavior:** Suspension: FR-AUTH-010.
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a seller email, then the account can be found.

#### FR-ADMIN-003 — Store administration

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | B13 | BREQ-027 | — | — |

- **Release (RD-L04):** R1.0 (minimal) — disposition KEEP
- **Requirement:** The system SHALL let administrators search stores and view status, owner, publication and suspension history.
- **Preconditions:** Signed in as administrator.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a slug, then the store can be found.

#### FR-ADMIN-004 — Order lookup for support

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | D4.7, RD-B10, RD-E06 | BREQ-023, BREQ-027 | — | — |

- **Release (RD-L04):** R1.0 (minimal) — disposition KEEP
- **Requirement:** The system SHALL let administrators look up an order by reference to handle a complaint or support case, recording the case reference.
- **Preconditions:** A support case exists.
- **Expected behavior:** —
- **Validation rules:** A case reference SHALL be entered.
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a case, then the order can be opened and the access is audited with the case reference.

#### FR-ADMIN-005 — Store suspension and reinstatement

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | B13, RD-B06, RD-B07, RD-F06 | BREQ-005, BREQ-027 | BR-B008 | OI-016 |

- **Release (RD-L04):** R1.0 (minimal) — disposition KEEP
- **Requirement:** The system SHALL let administrators suspend a store and restore it to Published or, under RD-F06, to Paused, each with a recorded reason, and SHALL notify the owner.
- **Preconditions:** Signed in as administrator.
- **Expected behavior:** Effects per FR-STORE-013.
- **Validation rules:** A reason SHALL be required.
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a suspension, then the store stops accepting orders and the owner sees the reason.

#### FR-ADMIN-006 — Prohibited product enforcement

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | C3.7, RD-E09 | BREQ-027 | — | OI-011 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let administrators hide and unhide products under the prohibited and restricted product policy, with a reason (FR-CAT-017).
- **Preconditions:** Signed in as administrator.
- **Expected behavior:** —
- **Validation rules:** A policy reference SHALL be recorded.
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a hidden product, then the owner sees the policy reason.

#### FR-ADMIN-007 — Complaint management

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | D4.7, RD-E10 | BREQ-023, BREQ-027 | — | OI-041 |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL let administrators record complaints received through any channel, link them to a store, order or listing, assign a status (Open, In progress, Resolved, Rejected) and record actions taken.
- **Preconditions:** A complaint exists.
- **Expected behavior:** In P0 this may be a minimal case log; the structured customer interface is P1 (FR-RET-018).
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a complaint, then its status and actions are recorded.

#### FR-ADMIN-008 — Configurable platform limits

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | E2.1, E2.2, E2.3, E2.4, RD-E02 | BREQ-029 | BR-E003, BR-E005 | — |

- **Release (RD-L04):** R1.0 (minimal) — disposition KEEP
- **Requirement:** The system SHALL let administrators view and change platform limits (stores per seller, products per store, variants per product, images per product) and technical rate limits without a code change.
- **Preconditions:** Signed in as administrator.
- **Expected behavior:** Defaults: 3 stores per seller, 500 products per store, 100 variants per product, 10 images per product, no commercial monthly order quota during the pilot. Reducing a limit never deletes existing resources or blocks resolution of outstanding orders; it only blocks new creation above the limit. Per-seller exceptions are audited (FR-ADMIN-017).
- **Validation rules:** Values SHALL be positive whole numbers.
- **Exception behavior:** —
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given the product limit changed to 600, then a store with 500 products can add more.

#### FR-ADMIN-009 — Platform default settings

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | D1.5, D2.5, RD-B10 | BREQ-029 | — | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL let administrators set the allowed bounds for store-configurable deadlines (FR-STORE-018).
- **Preconditions:** Signed in as administrator.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given new bounds, then store settings outside them are refused.

#### FR-ADMIN-010 — Audit history view

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | B14 | BREQ-028 | BR-B007 | — |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL let administrators search audit events by actor, store, event type and date.
- **Preconditions:** Signed in as administrator.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a store, then all audit events for it can be listed.

#### FR-ADMIN-011 — Controlled administrator data access

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | E3.5, RD-E06, RD-B10 | BREQ-027, BREQ-028 | — | — |

- **Release (RD-L04):** R1.0 (minimal) — disposition KEEP
- **Requirement:** The system SHALL limit administrator access to store-private and customer data to what each administrative function needs, and SHALL audit every such access.
- **Preconditions:** Signed in as administrator.
- **Expected behavior:** Administrators cannot act as a store owner (no impersonation) in the MVP (proposed).
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given an administrator opening payment evidence, then an audit event records it.

#### FR-ADMIN-012 — Operational visibility

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | D5.5, B4 | BREQ-027 | — | NFR-OBS-006 |

- **Release (RD-L04):** R1.0 (minimal) — disposition KEEP
- **Requirement:** The system SHALL show administrators operational indicators: pending verifications, open complaints, notification failure rate, orders awaiting reconciliation, and inventory integrity alerts.
- **Preconditions:** Signed in as administrator.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given failed notifications, then the failure count is visible.

#### FR-ADMIN-013 — Administrator accounts

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | B14, RD-B10 | BREQ-027, BREQ-028 | — | OD-015 |

- **Release (RD-L04):** R1.0 (minimal) — disposition KEEP
- **Requirement:** The system SHALL provide no public administrator registration, SHALL create administrator accounts only through controlled provisioning by an existing administrator (or a controlled first-administrator procedure), and SHALL require mandatory multi-factor authentication with authenticator application support for every administrator account.
- **Preconditions:** —
- **Expected behavior:** Accounts are individual; shared administrator accounts are prohibited.
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given a new administrator, then the creation is audited and attributable.

#### FR-ADMIN-014 — Ownership transfer review

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Platform administrator | B12 | BREQ-005, BREQ-027 | BR-B012 | OI-005 |

- **Release (RD-L04):** R3 — disposition DEFER
- **Requirement:** The system SHALL list pending ownership transfer requests with the identity verification evidence for administrator approval (FR-STORE-016).
- **Preconditions:** Transfer request pending.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default.
- **Acceptance conditions:** Given a request, then the administrator sees the evidence and can approve or reject.

#### FR-ADMIN-015 — Administrator re-authentication

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | RD-B10 | BREQ-027 | — | — |

- **Release (RD-L04):** R1.0 (minimal) — disposition KEEP
- **Requirement:** The system SHALL require recent MFA re-authentication before sensitive administrator actions (suspension, lockdown, reinstatement, limit exceptions, data access for support, administrator provisioning).
- **Preconditions:** An administrator attempts a sensitive action.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Administrator.
- **Acceptance conditions:** Given an administrator session older than the recent window, when a lockdown is attempted, then MFA re-authentication is required.

#### FR-ADMIN-016 — Support-purpose customer data access

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | RD-B10, RD-E06 | BREQ-027 | BR-E007 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL allow administrator access to customer information only with a recorded case reference and purpose, and SHALL audit every access.
- **Preconditions:** An administrator handles a support or complaint case.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Administrator.
- **Acceptance conditions:** Given no case reference, when customer details are requested, then access is refused.

#### FR-ADMIN-017 — Audited platform limit exceptions

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | RD-E02 | BREQ-029 | — | — |

- **Release (RD-L04):** R1.0 (minimal) — disposition KEEP
- **Requirement:** The system SHALL let administrators grant per-seller limit exceptions with a reason, recorded in the audit log.
- **Preconditions:** A seller requests a higher limit.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Administrator.
- **Acceptance conditions:** Given an exception for 5 stores, when the seller creates a fourth store, then it is allowed and the exception is visible in the audit log.

#### FR-ADMIN-018 — Moderation actions

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | C3.7, RD-E09 | BREQ-027 | — | OI-011 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let administrators remove a listing from sale, restrict a seller, record the moderation reason and investigate the related complaint, with full audit history.
- **Preconditions:** A listing is reported or detected as prohibited.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Administrator.
- **Acceptance conditions:** Given a reported listing, when removed, then it is hidden, the seller is notified with the reason and an audit event exists.

#### FR-ADMIN-019 — Security lockdown resolution

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | RD-B06 | BREQ-027 | — | — |

- **Release (RD-L04):** R1.0 (minimal) — disposition KEEP
- **Requirement:** The system SHALL let administrators resolve a security lockdown only through a recorded procedure (identity confirmation, credential reset, review of recent changes) before reinstatement.
- **Preconditions:** An account is in security lockdown.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Administrator.
- **Acceptance conditions:** Given a locked-down account, when reinstated, then the reason, checks performed and administrator are recorded.

### 3.18 Platform governance (FR-GOV)

Audit, retention, safety-gate readiness and measurement.

**Domain defaults.** Authorization: Platform administrators; sellers see audit records of their own stores where stated. Exceptions: —

#### FR-ADMIN-020 — Product moderation screen

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Approved revision (TASK-011) | Platform administrator | RD-L07 (PR-07); OI-070 | BREQ-027 | — | FR-ADMIN-018 |

- **Release (RD-L04):** R1.0
- **Requirement:** The administrator website SHALL provide a screen to find products by store and hide or unhide them with a recorded reason.
- **Preconditions:** Administrator with recent MFA.
- **Expected behavior:** Actions use the existing moderation operation; audit records actor, reason and outcome.
- **Validation rules:** Reason required.
- **Exception behavior:** —
- **Authorization:** Administrator with MFA step-up.
- **Acceptance conditions:** Given a reported product, when an administrator hides it with a reason, then the seller cannot show it again and the audit records the action.

#### FR-ADMIN-021 — Privacy-protected business profile review

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Approved revision (TASK-011) | Platform administrator | RD-L07 (PR-07); OI-070 | BREQ-027, BREQ-028 | — | RD-K03 |

- **Release (RD-L04):** R1.0
- **Requirement:** The administrator website SHALL show a seller's business profile with sensitive fields (registration number, address) masked unless a support reason is recorded.
- **Preconditions:** Administrator with recent MFA.
- **Expected behavior:** Revealing a masked field records the reason in the audit.
- **Validation rules:** Reason required to reveal.
- **Exception behavior:** —
- **Authorization:** Administrator with MFA step-up.
- **Acceptance conditions:** Given an administrator viewing a business profile, then the address is masked until a reason is recorded.

#### FR-ADMIN-022 — Legal approval records

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Approved revision (TASK-011) | Platform administrator | RD-L07 (PR-07); OI-019, OI-072 | BREQ-031 | BR-L07 | FR-CHK-014 |

- **Release (RD-L04):** R1.0
- **Requirement:** The system SHALL record legal approval of disclosures only through an administrator action with MFA, a legal review reference and approval by a second administrator.
- **Preconditions:** An actual legal review exists.
- **Expected behavior:** The legal gate changes only after dual approval; the record keeps both administrators, the legal reference and the time; withdrawal follows the same control.
- **Validation rules:** Legal reference required; the two administrators must differ.
- **Exception behavior:** Missing second approval: the gate stays closed.
- **Authorization:** Two administrators with MFA step-up.
- **Acceptance conditions:** Given one administrator's approval only, then publication and real paid orders stay blocked.

#### FR-GOV-001 — Audit event recording

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B14 | BREQ-028 | BR-B007 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL record an audit event for each sensitive operation listed in Business Policies §18, with actor, role, store, action, target, previous and new values where relevant, time and channel.
- **Preconditions:** A sensitive operation occurs.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Audit write failure SHALL cause the sensitive operation to fail (proposed).
- **Authorization:** —
- **Acceptance conditions:** Given a payment detail change, then an audit event with previous and new values exists.

#### FR-GOV-002 — Audit immutability

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | B14 | BREQ-028 | BR-B007 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL NOT allow audit events to be edited or deleted through any product function.
- **Preconditions:** Always.
- **Expected behavior:** Removal only by the approved retention process (OI-008).
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given any user, then no function edits an audit event.

#### FR-GOV-003 — Retention enforcement

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived — pending OI-008 | System | E3.4, RD-E07 | BREQ-028, BREQ-031 | BR-E009 | OI-008 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL apply the approved retention periods to each data category and remove or anonymize data when its period ends.
- **Preconditions:** Retention periods approved.
- **Expected behavior:** Provisional periods (not final legal periods, OI-008): abandoned carts 90 days of inactivity; application logs 30 days; notification delivery logs 90 days; security and audit records 12 months; backups 30 days; payment evidence and order and financial records per legal review.
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given the approved period for carts, then older inactive carts are removed.

#### FR-GOV-004 — Deletion requests

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived — pending OI-008 | Platform administrator | E3.4, RD-E07 | BREQ-028, BREQ-031 | BR-E009 | OI-008 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL support handling deletion requests under the approved policy, retaining data that must be kept for legal or transaction-integrity reasons.
- **Preconditions:** A seller or customer requests deletion.
- **Expected behavior:** Deletion and anonymization never erase records required for unresolved transactions, refunds, disputes, legal holds or legal obligations.
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given an approved deletion, then personal data is removed or anonymized while order totals remain for the store.

#### FR-GOV-005 — Isolated seller test orders

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Conditional | Store owner | E4.7, RD-F04 | BREQ-032 | — | — |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL let a store owner create test orders only for stores they own, SHALL mark them visibly as test orders, and SHALL exclude them from real sales, analytics and KPIs.
- **Preconditions:** Order creation in pilot.
- **Expected behavior:** Test orders never trigger real payment collection, real fulfillment or customer notifications, and never change real inventory or commercial reports. Administrators can audit them. The simulation and inventory-isolation mechanism is a proposed technical design for PROMPT-005 (OI-048).
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Owner for own stores; administrators audit (read-only).
- **Acceptance conditions:** Given a test order in store A, then sales and KPIs exclude it, real available stock is unchanged and seller B cannot create a test order in store A.

#### FR-GOV-006 — KPI event capture

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | E4.7, RD-E13 | BREQ-032 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL record the timestamped events needed to compute the KPIs in Success Metrics §5.
- **Preconditions:** Always.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given the pilot data, then every KPI in Success Metrics §2 can be computed from recorded events (KPI-006 and KPI-012 excepted: collected manually).

#### FR-GOV-007 — Commercial safety gate checklist

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | E4.1, RD-E14, RD-E11 | BREQ-031 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL provide a platform setting that blocks real (non-test) orders until an administrator records that every commercial safety gate item G-01 to G-10 has passed, with evidence references.
- **Preconditions:** Before real paid orders.
- **Expected behavior:** The checklist covers commercial safety items G-01 to G-10 and the gate criteria in RELEASE_READINESS_CRITERIA, each with evidence and explicit product owner approval.
- **Validation rules:** Every gate item SHALL have an evidence reference.
- **Exception behavior:** —
- **Authorization:** Administrator only; audited.
- **Acceptance conditions:** Given an incomplete checklist, then non-test orders are refused.

#### FR-GOV-008 — Legal holds

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | E3.4, RD-E07 | BREQ-028 | BR-E009 | OI-008 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let administrators place and lift legal holds on records, and SHALL exclude held records from retention deletion and anonymization.
- **Preconditions:** A dispute, complaint or legal request requires preservation.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Administrator; audited.
- **Acceptance conditions:** Given a held order, when its retention period ends, then it is not deleted.

#### FR-GOV-009 — Release gate records

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Platform administrator | E4.1, RD-E14 | BREQ-031 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system documentation process SHALL record, for each release gate, the evidence for every criterion and the product owner's explicit approval decision.
- **Preconditions:** A release gate is evaluated.
- **Expected behavior:** Gates are defined in RELEASE_READINESS_CRITERIA.
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** Product owner.
- **Acceptance conditions:** Given an unmet Gate 2 criterion, then real paid orders are not enabled.

### 3.19 Commercial plan readiness (FR-PLAN)

Free launch with entitlement readiness and no billing (E1.1–E1.5).

**Domain defaults.** Authorization: Platform administrators manage plan and limit configuration. Exceptions: —

#### FR-GOV-010 — Usability KPI instrumentation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Approved revision (TASK-011) | System | RD-L08 (PR-08) | BREQ-032 | — | FR-GOV-006 |

- **Release (RD-L04):** R1.0
- **Requirement:** The system SHALL record privacy-minimal events to measure active setup time, product creation time, stock update time, sharing steps and checkout time, excluding external waiting time.
- **Preconditions:** —
- **Expected behavior:** Events carry no personal data beyond pseudonymous identifiers; used for the success metrics (Product Vision V2).
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** System.
- **Acceptance conditions:** Given a completed product creation, then one timing event exists without personal data.

#### FR-PLAN-001 — Entitlement model

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | System | E1.4 | BREQ-029 | BR-E012 | — |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL determine feature availability and resource limits through a central entitlement lookup per seller, rather than through fixed values scattered in the product.
- **Preconditions:** —
- **Expected behavior:** In the MVP, every seller resolves to the single free entitlement set (FR-PLAN-002).
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given a configuration change to the free entitlement set, then all sellers' limits change without code changes.

#### FR-PLAN-002 — Free entitlement set

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | System | E1.5, RD-E01 | BREQ-029 | — | OI-027 |

- **Release (RD-L04):** R1.0 — disposition SIMPLIFY
- **Requirement:** The system SHALL provide one free entitlement set that grants all MVP features within the configured platform limits.
- **Preconditions:** —
- **Expected behavior:** The permanent basic free plan grants all MVP features within configured platform limits. Plan prices are P2 and are not defined.
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given any seller, then all MVP features are available.

#### FR-PLAN-003 — No billing in MVP

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | System | A8, E1.1, E1.4 | BREQ-029 | BR-E001, BR-E012 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL NOT charge sellers, collect seller payment details for subscriptions, or enforce the illustrative prices in Business Model §7.1.
- **Preconditions:** —
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given the MVP, then no billing function exists.

#### FR-PLAN-004 — No transaction commission

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | E1.3 | BREQ-029 | BR-E002 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL NOT calculate or charge any TeleCart commission on orders.
- **Preconditions:** —
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given any order, then no commission amount exists.

#### FR-PLAN-005 — Mandatory attribution

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | E2.6 | BREQ-029 | BR-E006 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL display 'Powered by TeleCart' attribution on every storefront and SHALL NOT let sellers remove it.
- **Preconditions:** —
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given any storefront, then the attribution is visible.

#### FR-PLAN-006 — No commercial order quota

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | E2.5 | BREQ-029 | BR-E004, BR-E005 | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL NOT limit the number of legitimate orders per seller during the pilot, while applying technical abuse protection (NFR-SEC-010).
- **Preconditions:** Pilot.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given a busy store, then no order-count limit blocks legitimate orders.

#### FR-PLAN-007 — Subscription billing

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P2 | Deferred | System | E1.2, RD-E01 | BREQ-029 | — | — |

- **Release (RD-L04):** R3 — disposition DEFER
- **Requirement:** Monthly and annual subscription billing is deferred to P2 and SHALL NOT be implemented in the MVP.
- **Preconditions:** —
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Not applicable in MVP.

#### FR-PLAN-008 — Employee management

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P2 | Deferred | System | B6, B7 | BREQ-003 | BR-B015 | — |

- **Release (RD-L04):** R3 — disposition DEFER
- **Requirement:** Employee invitations, staff accounts, custom roles and permission management are deferred to P2 and SHALL NOT be implemented in the MVP.
- **Preconditions:** —
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Not applicable in MVP.

### 3.20 Localization and accessibility (FR-LOC)

Khmer and English from launch (E4.5), mobile-first storefront.

**Domain defaults.** Authorization: — Exceptions: —

#### FR-LOC-001 — Khmer and English interfaces

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | E4.5 | BREQ-030 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL provide every customer, seller and administrator interface, notification and system message in Khmer and English.
- **Preconditions:** —
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given any screen, then it is available in both languages.

#### FR-LOC-002 — Language selection

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | E4.5, RD-C10 | BREQ-030 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL let each user choose Khmer or English and SHALL remember the choice.
- **Preconditions:** —
- **Expected behavior:** Initial language order: saved preference, then supported Telegram or browser language, then Khmer. Users can switch manually at any time.
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given English chosen, then later sessions open in English.

#### FR-LOC-003 — Khmer text support

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C1.5, E4.5 | BREQ-030 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL accept, store, search and display Khmer script correctly in all text fields, exports and notifications.
- **Preconditions:** —
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given a Khmer product name, then it displays correctly in the storefront, bot and exports.

#### FR-LOC-004 — Content translation fallback

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C1.5 | BREQ-030 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL display seller-provided content in the user's language when available, and otherwise in the other available language.
- **Preconditions:** Seller content exists in one language only.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given Khmer-only content and an English user, then the Khmer content is shown.

#### FR-LOC-005 — Localized system messages

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | E4.5 | BREQ-030 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL show validation and error messages in the user's language, stating what went wrong and what to do next.
- **Preconditions:** —
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given a refused checkout, then the reason is shown in the user's language.

#### FR-LOC-006 — Dates and times

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | A2, RD-C10 | BREQ-030 | — | — |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL store timestamps in UTC and display them in Cambodia local time using the Asia/Phnom_Penh time zone identifier.
- **Preconditions:** —
- **Expected behavior:** Display formats per language are defined in the design phase.
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given an order at 10:00 UTC, then it shows 17:00 ICT.

#### FR-LOC-007 — Currency formatting

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | C3.2 | BREQ-030 | — | OI-006 |

- **Release (RD-L04):** R1.0 — disposition KEEP
- **Requirement:** The system SHALL format USD and KHR amounts with the correct symbol or code and precision for each currency.
- **Preconditions:** —
- **Expected behavior:** Precision rules per DR-031.
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** Given a KHR amount, then it shows without decimal places unless OI-006 decides otherwise.

#### FR-LOC-008 — Accessible interactions

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | System | E4.5, RD-D09 | BREQ-030 | — | NFR-USE-004 |

- **Release (RD-L04):** R1.0 — disposition REDESIGN
- **Requirement:** The system SHALL meet the accessibility target in NFR-USE-004 for storefront, checkout and dashboard core flows.
- **Preconditions:** —
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** See NFR-USE-004.

#### FR-LOC-009 — Mobile-first storefront

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P0 | Derived | Customer | B2, RD-D10 | BREQ-012 | — | NFR-USE-002 |

- **Release (RD-L04):** R1.0 — disposition REDESIGN
- **Requirement:** The system SHALL make every storefront, cart, checkout and order view fully usable on mobile screens within the Telegram Mini App viewport.
- **Preconditions:** —
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** —
- **Authorization:** —
- **Acceptance conditions:** See NFR-USE-002.

### 3.21 Data import and export (FR-DATA)

CSV and Excel operations for authorized store owners (P1).

**Domain defaults.** Authorization: Only the owner of the store may import into or export from it (BR-E008). Every import and export is audited. Exceptions: Import failures produce a row-level error report; nothing is applied while errors remain (BR-C019, proposed).

#### FR-DATA-001 — CSV product import

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | C2.10 | BREQ-010 | BR-C013 | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL let the owner create and update products, variants and stock from a CSV file using a published template.
- **Preconditions:** Signed in.
- **Expected behavior:** —
- **Validation rules:** Encoding SHALL be UTF-8 (Khmer support).
- **Exception behavior:** Domain default.
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given a valid template file, then the products are created as specified.

#### FR-DATA-002 — Excel product import

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | C2.10 | BREQ-010 | BR-C013 | — |

- **Release (RD-L04):** — — disposition SUPERSEDED
- **Superseded (RD-L04, 2026-12-19):** removed from the planned scope; alternative: CSV import FR-DATA-001 (Release 2).
- **Requirement:** The system SHALL accept the same import template in Excel (.xlsx) format.
- **Preconditions:** Signed in.
- **Expected behavior:** Only the first worksheet is read (proposed).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given a valid .xlsx file, then the result equals the CSV import of the same data.

#### FR-DATA-003 — Validation before apply

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | System | C2.10 | BREQ-010 | BR-C013 | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL validate every row of an import (required fields, formats, limits, SKU uniqueness, inventory rules) before applying any change.
- **Preconditions:** An import is uploaded.
- **Expected behavior:** The owner sees a preview of creates, updates and errors.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a file with errors, then a preview lists errors and nothing is changed.

#### FR-DATA-004 — Import error report

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | System | C2.10, RD-C07 | BREQ-010 | BR-C013 | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL report every validation error with its row and field and SHALL provide the error report as a downloadable file.
- **Preconditions:** Validation found errors.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given 3 invalid rows, then the report lists exactly those 3 with reasons.

#### FR-DATA-005 — All-or-nothing application

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | System | C2.10, RD-C07 | BREQ-010 | BR-C019 | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL apply an import only after explicit owner confirmation of the validation preview, and only if every row is valid, applying all rows atomically.
- **Preconditions:** The owner confirms an import.
- **Expected behavior:** If validation or atomic application fails, no change is applied.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given one invalid row, then no row is applied.

#### FR-DATA-006 — Duplicate handling

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | System | C2.10, C2.2, RD-C08 | BREQ-010 | BR-C002 | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL treat a row whose SKU code matches an existing SKU in the store as an update to that SKU, and SHALL reject files containing the same SKU code twice.
- **Preconditions:** Import rows.
- **Expected behavior:** A new SKU code creates a SKU; a matching SKU code in the same store updates it; a matching code in another store has no effect. Stock changes from imports create inventory movements and never reduce on-hand below reserved.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given an existing SKU code, then the row updates it.

#### FR-DATA-007 — Product export

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | C2.10, E3.3 | BREQ-010 | BR-E008 | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL let the owner export products and variants in the import template format (CSV or Excel).
- **Preconditions:** Signed in.
- **Expected behavior:** Cost prices are included only in owner exports and marked private.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given an export re-imported unchanged, then no changes result.

#### FR-DATA-008 — Inventory export

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | E3.3, RD-E08 | BREQ-010 | BR-E008 | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL let the owner export inventory balances and inventory movements for one store.
- **Preconditions:** Signed in.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given a date range, then all movements in it are exported.

#### FR-DATA-009 — Order export

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | E3.3 | BREQ-010 | BR-E008 | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL let the owner export orders with lines, statuses, payments and refunds for a date range.
- **Preconditions:** Signed in.
- **Expected behavior:** Customer fields limited per FR-CUST-003.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given a date range, then each order in it appears with its lines.

#### FR-DATA-010 — Customer directory export

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Conditional | Store owner | E3.3, E3.5, RD-E08 | BREQ-010, BREQ-026 | BR-E008 | OI-042 |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL let the owner export the store customer directory with the same minimized fields as FR-CUST-001.
- **Preconditions:** Signed in.
- **Expected behavior:** Conditional: built and enabled only after the privacy and legal review (OI-042).
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default; audited.
- **Acceptance conditions:** Given an export, then it contains only that store's customers and minimized fields.

#### FR-DATA-011 — Export authorization and audit

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | System | E3.3 | BREQ-010, BREQ-028 | BR-E008 | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL allow exports only to the store owner and SHALL audit each export with type, scope and row count.
- **Preconditions:** Any export.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Owner only.
- **Acceptance conditions:** Given an export, then an audit event records type and row count.

#### FR-DATA-012 — Spreadsheet formula injection protection

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | System | E3.3, RD-E08 | BREQ-010, BREQ-028 | — | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL neutralize exported cell values that a spreadsheet would interpret as formulas (values beginning with =, +, −, @, tab or carriage return).
- **Preconditions:** Any export containing user-provided text.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a product named '=HYPERLINK(...)', then the exported cell is shown as text, not executed.

#### FR-DATA-013 — Import and export tenant isolation

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | System | E3.5, B5 | BREQ-010, BREQ-028 | BR-C011, BR-E007 | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL scope every import and export to exactly one store owned by the requester.
- **Preconditions:** Any import or export.
- **Expected behavior:** Imports cannot reference another store's SKUs.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given a file containing another store's SKU code, then it is treated as a new SKU in the requester's store only, never updating the other store.

#### FR-DATA-014 — Bulk product updates

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | C2.10 | BREQ-010 | — | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL let the owner change status, category or price for multiple selected products in one dashboard action.
- **Preconditions:** Signed in.
- **Expected behavior:** Each change is audited where sensitive.
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Domain default.
- **Acceptance conditions:** Given 20 selected products, when archived together, then all 20 are archived.

#### FR-DATA-015 — Import respects limits

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | System | E2.2, E2.3, E2.4 | BREQ-010, BREQ-029 | BR-E003 | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL reject imports that would exceed product, variant or image limits.
- **Preconditions:** Import validation.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** —
- **Acceptance conditions:** Given 490 products and an import of 20 new ones, then the import is rejected with the limit shown.

#### FR-DATA-016 — Payment and refund record export

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | E3.3, RD-E08 | BREQ-010 | BR-E008 | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL let the owner export payment verification and refund records for one store.
- **Preconditions:** The owner requests an export.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Owner; audited.
- **Acceptance conditions:** Given an export request, then the file contains only that store's records.

#### FR-DATA-017 — Sales report export

| Priority | Classification | Primary actor | Source decisions | Business requirements | Business rules | Dependencies |
|---|---|---|---|---|---|---|
| P1 | Derived | Store owner | E3.3, RD-E08 | BREQ-010 | BR-E008 | — |

- **Release (RD-L04):** R2 — disposition DEFER
- **Requirement:** The system SHALL let the owner export the sales report for a selected store and period using the RD-E04 definitions.
- **Preconditions:** The owner requests an export.
- **Expected behavior:** —
- **Validation rules:** —
- **Exception behavior:** Domain default.
- **Authorization:** Owner; audited.
- **Acceptance conditions:** Given a period, then exported gross and net sales equal the dashboard values.

### 3.22 PROMPT-014B.1 revision: simplified policies, fulfillment and order requests

Added by TASK-014B.1 (Checkpoint O, RD-O01 to RD-O11). **Implemented** marks behaviour built in PROMPT-014B.1; **Design** marks requirements approved for the ordering milestone and not yet built. Customer checkout and order processing are not implemented in PROMPT-014B.1.

| ID | Title | Source | Status | Requirement and acceptance |
|---|---|---|---|---|
| FR-FUL-020 | Three fulfillment methods | RD-O02, D3.1 | Implemented | The owner SHALL be able to enable store pickup, delivery by app and delivery by store independently. Pickup needs a pickup location; collection instructions are optional. No method needs fees, zones or delivery times. Changes apply to the selected store only and to orders submitted afterwards. *Given* only delivery by app enabled, *then* the store is publishable on fulfillment and customers are offered only that method. *Given* pickup enabled without a location, *then* the fulfillment item stays incomplete. |
| FR-FUL-021 | Per-order delivery quote | RD-O04, RD-O10 | Design | When confirming a delivery order, the owner SHALL enter the delivery fee (≥ 0, store currency) and MAY enter a delivery estimate; the system SHALL store each quote as an immutable version on the order. TeleCart SHALL NOT book, quote, track or pay any delivery service. |
| FR-POL-001 | Platform-managed policies | RD-O01, OI-019 | Implemented | The system SHALL hold versioned platform terms, privacy notice and standard commerce rules in Khmer and English, readable by sellers and customers and not editable by sellers. A version marked synthetic SHALL be labelled as test text and SHALL NOT satisfy legal approval. *Given* only synthetic policies, *then* the legal approval item stays incomplete even if the legal gate is open. |
| FR-POL-002 | Seller acceptance per store | RD-O01 | Implemented | The owner SHALL accept the platform policy versions in force for each store; the system SHALL record store, version, seller and time, idempotently. Accepting a stale or partial set SHALL be refused (POLICY_VERSION_CHANGED). A new version SHALL require a new acceptance. |
| FR-POL-003 | Return preference | RD-O07, OI-021 | Implemented | The owner SHALL choose Returns within 7 days, Exchanges within 7 days or Standard platform rules only, published as a new policy version for new orders. Mandatory consumer rights and the standard rules for faulty, wrong or not-as-described items always apply. Free-text return policies SHALL NOT be accepted for new versions; earlier versions are kept. |
| FR-POL-004 | Delivery fee refund rule | RD-O08, RD-G03 | Implemented (recorded); Design (applied at refund) | The delivery fee SHALL be refunded when the seller is at fault (faulty, wrong or missing item, or seller cancellation) and otherwise not refunded. STANDARD policy versions record this rule; refund processing applies it in the ordering milestone. |
| FR-CHK-020 | Order request after product selection | RD-O03 | Design | Checkout SHALL run: cart review → fulfillment method → contact and fulfillment details → review → "Confirm order request". Pickup asks contact details and shows the pickup location and an optional note; delivery by app asks contact, address, an optional preferred delivery service and optional instructions; delivery by store asks contact, address and optional instructions. Submission SHALL be idempotent and SHALL show a waiting-for-seller state. |
| FR-CHK-021 | Pending delivery fee presentation | RD-O04 | Design | Before a quote, the system SHALL show the product subtotal, "delivery fee to be confirmed by the store" and that the seller confirms the final amount; it SHALL NOT show a zero fee or call the subtotal the amount to pay. Pickup shows no delivery fee. |
| FR-ORDER-020 | Seller confirmation with final amount | RD-O04, D1.5, D1.6 | Design | Within the confirmation deadline (D1.5, default 24 hours) the owner SHALL confirm the whole order request (availability, method, delivery fee and optional estimate, final amount) or decline it with a reason; no partial editing (D1.6). |
| FR-ORDER-021 | Customer acceptance of the final amount | RD-O05, RD-O06 | Design | When the confirmed amount differs from the submitted subtotal (any delivery quote), the customer SHALL accept or decline it within 2 hours; stock stays reserved. On expiry or decline the order ends, the reservation is released and both parties are notified. Pickup orders confirmed without a change skip this step. A changed quote needs a new acceptance; an accepted total never changes silently. |
| FR-ORDER-022 | Payment deadline start | RD-O11, D2.5, RD-A02 | Design | The online payment deadline SHALL start at the customer's acceptance, or at seller confirmation when no acceptance is needed, and never while the customer waits for a quote. Cash on delivery and cash at pickup remain available with the methods they apply to. TeleCart never holds customer funds. |
| FR-NOTIF-020 | Order request notification | RD-O09, D5.1 | Design | A successful order request SHALL queue one durable bot message to the seller's verified notification destination: order reference, store, items with variants and quantities, product subtotal, fulfillment method, preferred delivery service if any, "delivery fee to be quoted", the customer's first name only, and a View order button that opens the authenticated Seller Mini App. Phone, address and notes are shown only in the app. Retries never send a duplicate; failures fall back to the Seller Mini App list. |

### 3.23 PROMPT-014B.3 finalized decisions (Checkpoint P)

Added by TASK-014B.3 (RD-P01 to RD-P05). Status **Approved — not implemented** means the owner approved the behaviour; it is built in the milestone named. Open details: OI-087 (revision and deadline), OI-088 (reminder timing), OI-089 (return window interpretation).

| ID | Title | Source | Status | Requirement and acceptance |
|---|---|---|---|---|
| FR-POL-005 | Platform policy administration with independent approval | RD-P01, RD-O01, OI-019 | Approved — not implemented (administration milestone) | A platform administrator SHALL create platform policy drafts in Khmer and English; a draft SHALL become active only after approval by a different administrator, with MFA and recent re-authentication for approve and publish. Published versions SHALL be immutable; author, reviewer, approval time, effective version and reason SHALL be audited; sellers SHALL NOT modify platform content. *Given* a draft by administrator A, *when* A tries to approve it, *then* it is refused; *when* B approves, *then* it becomes the version in force from its effective time, and stores must accept it again (FR-POL-002). Legal approval stays a separate gate (FR-ADMIN-022). |
| FR-ORDER-023 | Quote revisions | RD-P02, RD-O04, D1.6 | Approved — not implemented (ordering milestone) | Before acceptance the owner MAY revise the delivery fee, estimate and final amount at most twice (versions 2 and 3 after version 1). Items and quantities SHALL NOT change (D1.6). Each version SHALL be immutable and kept; the customer SHALL be notified of each; acceptance SHALL name the version and SHALL be refused for a superseded version (QUOTE_SUPERSEDED); revision and acceptance SHALL be serialized on the order; a fourth version SHALL be refused; revisions SHALL NOT create reservations. Whether a revision restarts the acceptance window is open (OI-087). |
| FR-ORDER-024 | Acceptance deadline, reminder and expiry | RD-P05, RD-O05, RD-O11 | Approved — not implemented (ordering milestone) | The acceptance deadline SHALL be computed on server time and shown as an expiry time. One reminder SHALL be sent before expiry through the authorized channel, with the Mini App as fallback (timing open, OI-088). Acceptance at or after the deadline SHALL be refused; expiry SHALL release reservations once, create no payment obligation and be idempotent; a simultaneous acceptance and expiry SHALL resolve to exactly one outcome. No administrator or automatic extension SHALL exist. |
| FR-RET-020 | Return window from recorded completion | RD-P04, RD-O07, OI-021 | Approved — not implemented (returns milestone); seller choice implemented (FR-POL-003) | The 7-day return or exchange window SHALL start at the server-recorded order completion time; device time SHALL NOT be used. The policy version in force SHALL be stored with the order and shown to the customer with the end of the window. A later policy change SHALL NOT shorten the window of an existing order. Mandatory consumer rights override any preference. Interpretation of days, time zone and exceptions is open (OI-089). |
| FR-NOTIF-021 | View order only in seller notifications | RD-P03, D5.3-A1, RD-O09 | Approved — not implemented (ordering milestone) | Seller order notifications SHALL contain order reference, store, product and variant summary, quantities, product subtotal, fulfillment method, delivery fee status, order status, minimal customer data (first name only) and one View order action that opens the Seller Mini App. They SHALL NOT contain accept, decline, payment confirmation or other order-changing actions. Opening the order SHALL verify seller identity, store ownership and order authorization. Delivery SHALL stay durable with retries and audit. |

Revisions to §3.22: FR-ORDER-021 — a changed quote now follows FR-ORDER-023 instead of withdrawal; FR-NOTIF-020 — its View order button is the only action (FR-NOTIF-021); FR-POL-003 — the 7 days count from recorded completion (FR-RET-020).

### 3.24 PROMPT-015 refinements (Checkpoint Q) and storefront status

Added by PROMPT-015 (RD-Q01 to RD-Q05). The rows below **refine** the §3.23 requirements named; the §3.23 text stays as the record of Checkpoint P and is read together with these refinements. Approval is not implementation.

| ID | Refinement | Source | Status |
|---|---|---|---|
| FR-ORDER-023 (refined) | A revision (version 2 or 3) gets a fresh 2-hour window, bounded by the 4-hour limit from version 1 (FR-ORDER-024 refined). | RD-Q01 | Approved — not implemented (ordering milestone) |
| FR-ORDER-024 (refined) | The deadline of a version SHALL be `min(versionIssuedAt + 2 h, version1IssuedAt + 4 h)` on server time. Exactly one reminder SHALL be queued 30 minutes before that deadline and cancelled when the version is accepted, declined, expires or is replaced; a reminder SHALL be delivered at most once (durable outbox). When less than 30 minutes remain at the moment a version is issued, the behaviour is open (OI-092) and SHALL NOT be built until approved. The seller confirmation deadline ends when version 1 is issued, so the quote windows never overlap it. | RD-Q01, RD-Q02 | Approved — not implemented (ordering milestone) |
| FR-RET-020 (refined) | The return deadline SHALL be the end (23:59:59.999) of the seventh calendar day after the Cambodia calendar day (`Asia/Phnom_Penh`, UTC+7) of the server-recorded completion; a request is in time when it is made before `completionDateICT + 8 days, 00:00 ICT` (17:00 UTC on completionDateICT + 7 days). Examples: completed 10 Dec 09:15 ICT → returns until 17 Dec 23:59 ICT; completed 10 Dec 23:50 ICT → until 17 Dec 23:59 ICT; completed 11 Dec 00:05 ICT (10 Dec 17:05 UTC) → until 18 Dec 23:59 ICT, because the Cambodia date decides, not the UTC date. A customer receipt date SHALL NOT be used. | RD-Q03, RD-P04 | Approved — not implemented (returns milestone); legal review open (OI-021, OI-019) |
| FR-POL-003 (wording) | Interface text for the return choices SHALL say the 7 days run after the order is completed (English and Khmer). | RD-Q04 | Implemented (PROMPT-015) |

Storefront and cart status after PROMPT-015 (details in IMP-024 and the RTM): FR-SHOP-001 to FR-SHOP-017 and FR-CART-001 to FR-CART-011 are implemented in the customer Mini App and backend, with these limits: discounts (FR-PRICE-009) are R1.1, so the regular price is shown; search matches product names only and RELEVANCE sorting falls back to newest first; price filters and advanced sorting stay P1 (FR-SHOP-018); the cart shows a product subtotal and never a payable total (FR-CHK-021); there is no checkout (PROMPT-016).


### 3.25 PROMPT-016A refinements (Checkpoint R) and checkout status

Added by PROMPT-016A. RD-R01 **refines** FR-ORDER-024 (refined in §3.24); it is approved and not implemented.

| ID | Refinement | Source | Status |
|---|---|---|---|
| FR-ORDER-024 (refined 2) | When a quote version is issued with 30 minutes or less before its deadline, no separate reminder SHALL be queued; the revision notification SHALL state the exact expiry time in Cambodia time. With more than 30 minutes left, one reminder SHALL be queued in the same transaction as the version, due 30 minutes before the deadline; when due, it SHALL be sent only if that version is still the latest, unanswered and not expired, and SHALL otherwise be cancelled; it SHALL never be sent after the deadline. Boundary and examples: RDR Checkpoint R. | RD-R01 | Approved — not implemented (PROMPT-016B) |

Checkout and order-request status after PROMPT-016A (details in IMP-025 and RTM §9.9). **Implemented:** FR-CHK-001, FR-CHK-002 (contact phone, not verified), FR-CHK-003 (revised by FR-CHK-020), FR-CHK-004, FR-CHK-005 (instructions only; no map pin), FR-CHK-007 (preference only; no payment), FR-CHK-008 (revised by FR-CHK-021), FR-CHK-009 to FR-CHK-013, FR-CHK-020, FR-CHK-021; FR-ORDER-001 to FR-ORDER-003, FR-ORDER-007, FR-ORDER-008 (24-hour expiry job), FR-ORDER-009, FR-ORDER-011 (for the three states built), FR-ORDER-013 (the customer's own requests); FR-RET-001 (customer cancellation before confirmation; no refund because nothing is paid); FR-INV-005, FR-INV-006 (release on cancellation and expiry; reconciliation release FR-INV-007 belongs to payments), FR-INV-009, FR-INV-020; FR-NOTIF-020 (queued through the outbox after commit to the seller's verified bot link; View order button only when an HTTPS Seller Mini App address is configured, otherwise text only). **Partly implemented:** FR-ORDER-012 (read-only list and detail in the Seller Mini App; confirming and declining in PROMPT-016B); FR-ORDER-004 (seller notice only; customer bot notices for expiry and cancellation are recorded events, delivered with the PROMPT-016B notification work). **Not implemented:** FR-ORDER-005, FR-ORDER-006, FR-ORDER-020, FR-ORDER-021, FR-ORDER-023, FR-ORDER-024 and everything after seller confirmation (PROMPT-016B and 016C).

### 3.26 PROMPT-016C refinements (Checkpoint T) and payment and fulfillment status

Added by PROMPT-016C. Checkpoint T **refines** the requirements below; nothing is deleted or renumbered.

| ID | Refinement | Source | Status |
|---|---|---|---|
| FR-PAY-009 (refined) | Until Mini App uploads are allowed (OI-076), the customer SHALL be able to report a KHQR or bank-transfer payment without an image, with an optional transaction reference (up to 64 characters). The report moves the payment to Pending verification (from Awaiting payment or Verification failed) and is never proof of payment; a report made during reconciliation is recorded as evidence without changing the status. Image evidence SHALL be added when OI-076 closes. | RD-T02 | Implemented (report without image); automated verification only, not accepted |
| FR-PAY-011 (refined) | The owner MAY also verify a payment while it is Awaiting payment, before any customer report, once the money is in the store's own account; the checklist and the exact amount, currency and recipient checks still apply. | RD-T02 | Implemented |
| FR-FUL-009 (refined) | A pickup order SHALL show its customer a 6-digit single-use pickup code while it is Ready for pickup (never in bot messages or seller screens). The owner SHALL enter the code to record collection; five wrong entries SHALL lock code entry for that order for 15 minutes. When the customer cannot show the code, the owner MAY record collection with a written reason; the override is audited. | RD-T03 | Implemented |
| FR-NOTIF-015 (refined) | Customer bot messages are optional and transactional only. The Mini App SHALL ask once through Telegram's write-access prompt (Bot API 6.9 `requestWriteAccess`) and SHALL NOT ask again after a refusal; the customer can turn messages on or off later. The destination SHALL be the Telegram account validated at sign-in, never a client value. Messages carry a single "View order" button and no bank details, evidence, full address or pickup code. Sending stops when the customer turns messages off, blocks the bot or Telegram refuses the chat. | RD-T01 (resolves the method question of OI-007 for customer messages) | Implemented; real delivery disabled (no live bot session authorized); automated verification only |
| FR-ORDER-024 (refined 3) | A quote version issued with **exactly** 30 minutes before its deadline SHALL queue one reminder due at once; only a revision with less than 30 minutes left gets no separate reminder (its notification states the exact expiry). | RD-T04 (modifies RD-R01) | Implemented |

Payment, fulfillment and inventory settlement status after PROMPT-016C: see [IMP-027](../05-implementation-planning/PROMPT_016C_IMPLEMENTATION_RECORD.md) and RTM §9.11.

### 3.27 PROMPT-017 refinements (Checkpoint U) and after-sales status

Added by PROMPT-017. Checkpoint U (RD-U01 to RD-U05, owner-approved 2026-12-25) **refines** the requirements below; nothing is deleted or renumbered. Status "Implemented" means built with automated evidence ([IMP-028](../05-implementation-planning/PROMPT_017_IMPLEMENTATION_RECORD.md)); no device or legal acceptance is implied.

| ID | Refinement or status | Source | Status |
|---|---|---|---|
| FR-FUL-008 (refined) | An online-payment pickup order MAY be prepared and made Ready for pickup before verification; collection, settlement and completion SHALL wait for verification. Ready SHALL be refused while the payment is in a mismatch or reconciliation. Cash at pickup is unchanged. | RD-U01 | Implemented |
| FR-PAY-018 (refined) | A cash difference SHALL be resolved by recording the outstanding cash collected, returning the excess or recording it as owed (a CASH_EXCESS refund obligation), or by an audited correction that keeps the original record. There is no waiver. Completion SHALL be blocked while a difference remains; a customer's refusal SHALL open an administrator case. | RD-U02 | Implemented |
| FR-RET-013 (refined) | Delivery-fee refunds are fault-based subject to disclosed policies and legal approval. Until legal approval, the full refundable amount SHALL be protected: no delivery-fee deduction is applied, whatever fault is recorded (database check). In a partial return no delivery fee is allocated; the fee is refunded once every unit has come back (OI-099). | RD-U03 | Implemented (deductions disabled) |
| FR-PAY-016 (refined) | A payment still unverified 48 hours after the order became payable SHALL have its stock released once, keeping the payment claim; fulfillment is then refused and a payment found later is recorded as a late payment with a refund obligation. The deadline is fixed at the payable time and never reset. Verified and cash orders are excluded. Unresolved cases SHALL appear in the administrator escalation queue. | RD-U04 | Implemented |
| FR-ADMIN-012 (refined) | Minimum escalation tools: queue, detail, acknowledge, note, resolve (only once the underlying condition is resolved), escalate or close a disputed refund; recent MFA required; no change to money or stock. | RD-U04 | Implemented |
| FR-ADMIN-019 (refined) | Under an ordinary restriction or store suspension the owner MAY complete existing obligations (reject, payments, fulfillment, returns, refunds) and SHALL NOT take new business. Under security lockdown every seller order mutation SHALL be refused and open obligations routed to administrators. | RD-U05 | Implemented |
| FR-RET-002 to FR-RET-006, FR-RET-021 | Cancellation request after confirmation, seller review, release once, refund obligation when paid, refusal after handover; dispatch and collection refused while a request is open. System withdrawal stays disabled (RD-G04). | RD-G02, RD-G04 | Implemented |
| FR-RET-007, FR-RET-008, FR-RET-020 | Return and exchange requests from the order's policy snapshot; 7 Cambodia calendar days after completion (RD-Q03), exact boundary tested; quantities limited by purchased and earlier returns. Exchange resolution is refused (OI-100). | RD-O07, RD-Q03 | Implemented (exchange settlement open) |
| FR-RET-010, FR-RET-011, FR-INV-021, FR-INV-024 | Seller review, receipt, inspection; only sellable units restock, once, after inspection; also for undelivered goods returned to the seller. | RD-A03 | Implemented |
| FR-RET-012, FR-RET-014, FR-RET-016, FR-RET-019, FR-RET-020 (refund lifecycle), FR-RET-022 | Refund obligation lifecycle Required → Acknowledged → Initiated → Completed / Failed → Disputed → Escalated → Closed; completion only for the exact amount, recorded by the seller and labelled as not a bank confirmation; provisional targets in Monday–Friday business days (OI-101). Automatic dispute closure not built (OI-046). | RD-A10, RD-G08 | Implemented |
| FR-RET-017, FR-RET-018 | Complaint channel and reporting interface. | — | Not built |

After-sales status after PROMPT-017: see IMP-028 and RTM §9.12.

### 3.28 PROMPT-017.1 refinements (Checkpoint V) and after-sales completion status

Added by PROMPT-017.1. Checkpoint V (RD-V01 to RD-V07, owner-approved 2026-12-25) **refines** the requirements below; nothing is deleted or renumbered. "Implemented" means built with automated evidence ([IMP-029](../05-implementation-planning/PROMPT_0171_IMPLEMENTATION_RECORD.md)); no device or owner acceptance yet. Monetary rules stay subject to legal approval (OI-019).

| ID | Refinement or status | Source | Status |
|---|---|---|---|
| FR-RET-013 (refined 2) | In a partial return the refundable delivery fee SHALL be the original fee × returned merchandise value ÷ original merchandise value, allocated cumulatively at the currency scale (half up), never above the original fee or the order's refundable total. No deduction for fault (RD-U03 unchanged). Exchanges refund no original delivery fee. | RD-V01 | Implemented |
| FR-RET-010 (refined) | An inspected exchange (or approved faulty-product claim) SHALL be settled by a seller proposal (catalog prices, at most the received units), accepted explicitly by the customer within 2 hours (one reminder 30 minutes before); acceptance SHALL create one linked replacement order and reserve its stock atomically; a higher value is paid on the replacement order, a lower value creates an EXCHANGE_DIFFERENCE refund obligation; the original order SHALL NOT change; replacement stock is deducted once at handover. Without an open or accepted proposal the request MAY be resolved as a refund, never crediting the same units twice. | RD-V02, RD-V04 | Implemented |
| FR-RET-010a (new) | Replacement delivery SHALL be free for faulty, wrong, incomplete or not-as-described items; for change-of-mind exchanges pickup is free and a delivery fee MAY be stated in the proposal and accepted explicitly. | RD-V05 | Implemented |
| FR-RET-007a (new) | After the return period a faulty, wrong, incomplete or not-as-described item MAY be reported as a separate text-only claim; the seller SHALL approve or decline with a reason; every decline SHALL open an administrator case; no automatic approval and no time limit in the app. | RD-V03 | Implemented |
| FR-RET-019 (refined) | The 3-business-day initiation target SHALL exclude Saturdays, Sundays and administrator-configured official Cambodian public holidays (Asia/Phnom_Penh); each deadline SHALL be stored with the calendar version used and never recalculated; administrators SHALL see when a year is not configured. The 24-hour acknowledgment target is unchanged. | RD-V06 | Implemented |
| FR-ADMIN-023 (new) | Administrators SHALL maintain the public holiday calendar (date, English and optional Khmer name, official source, audited versions) with recent MFA; no external holiday source. | RD-V06 | Implemented |
| FR-PAY-018 (refined 2) | A seller correction that moves recorded cash toward or across the order total, that changes cash on a completed order, or that reduces or removes a refund obligation SHALL be a proposal applied only after administrator approval with recent MFA, revalidated and applied once with the original records kept; completion SHALL be blocked while it is pending. Additional cash collected and excess returned stay normal events. | RD-V07 | Implemented |
| FR-INV-023 (refined) | A missing-stock cancellation SHALL report the requested, removed and not removed quantities per line, with the reason; it SHALL NOT be reported as fully applied when units could not be removed. | Review finding A (IMP-028) | Implemented |
| FR-PAY-018 (display) | Excess cash still owed to the customer SHALL be shown with its amount next to the cash received; the order SHALL NOT appear settled while it is owed. | Review finding B (IMP-028) | Implemented |

After-sales status after PROMPT-017.1: see IMP-029 and RTM §9.13.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-002 | Initial draft. |
| 1.1.0 | 2026-12-17 | TASK-003 | Updated for the 60 approved review decisions RD-A01 to RD-E15; changes listed in the [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md). |
| 1.2.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions RD-F01 to RD-F08 and audit remediation (PROMPT-003.1); changes listed in the [Review Resolution Matrix §8](REVIEW_RESOLUTION_MATRIX.md#8-task-004-changes). |
| 1.3.0 | 2026-12-17 | TASK-005 | Checkpoint G (RD-G01 to RD-G10): FR-FUL-019 added; FR-AUTH-007, FR-AUTH-010, FR-AUTH-017, FR-STORE-002, FR-STORE-014, FR-CAT-007, FR-ORDER-005, FR-FUL-007, FR-FUL-008, FR-RET-009, FR-RET-013, FR-RET-021, FR-PAY-027 and FR-PAY-030 reconciled; 336 functional requirements. |
| 1.4.0 | 2026-12-19 | TASK-011 | Checkpoint L: release labels (RD-L04) on all 336 requirements; FR-AUTH-020 to FR-AUTH-026, FR-ONB-011, FR-STORE-023 to FR-STORE-026, FR-CAT-020, FR-CAT-021, FR-ADMIN-020 to FR-ADMIN-022, FR-GOV-010 added; FR-AUTH-004/011 replaced; FR-DATA-002 and FR-ANLY-008 superseded; FR-PRICE-005 deferred to R2; FR-CAT-015 revised (OI-069 resolved). |
| 1.5.0 | 2026-12-22 | TASK-014B.1 | Checkpoint O: §3.22 adds FR-FUL-020, FR-FUL-021, FR-POL-001 to FR-POL-004, FR-CHK-020, FR-CHK-021, FR-ORDER-020 to FR-ORDER-022, FR-NOTIF-020; FR-FUL-002, FR-FUL-005 and FR-CHK-006 superseded; FR-FUL-001, FR-CHK-003, FR-CHK-008, FR-RET-009, FR-NOTIF-005 and FR-STORE-009 revised. Nothing deleted or renumbered. |
| 1.6.0 | 2026-12-23 | TASK-014B.3 | §3.23 FR-POL-005, FR-ORDER-023, FR-ORDER-024, FR-RET-020, FR-NOTIF-021 (Checkpoint P); FR-NOTIF-010 to 012 superseded for the MVP; FR-NOTIF-013 revised. |
| 1.7.0 | 2026-12-23 | PROMPT-015 | §3.24: FR-ORDER-023, FR-ORDER-024 and FR-RET-020 refined (RD-Q01 to RD-Q03, date examples), FR-POL-003 wording (RD-Q04); storefront and cart implementation status recorded. |
| 1.8.0 | 2026-12-24 | PROMPT-016A | §3.25: FR-ORDER-024 refined for RD-R01 (approved, not implemented); checkout and order-request implementation status. Nothing deleted or renumbered. |
| 1.9.0 | 2026-12-25 | PROMPT-016C | §3.26: FR-PAY-009, FR-PAY-011, FR-FUL-009, FR-NOTIF-015 and FR-ORDER-024 refined (Checkpoint T, RD-T01 to RD-T04); payment and fulfillment implementation status. Nothing deleted or renumbered. |
| 1.10.0 | 2026-12-25 | PROMPT-017 | §3.27: FR-FUL-008, FR-PAY-016, FR-PAY-018, FR-RET-013, FR-ADMIN-012 and FR-ADMIN-019 refined (Checkpoint U, RD-U01 to RD-U05); cancellation, returns, refunds and escalation status. Nothing deleted or renumbered. |
| 1.11.0 | 2026-12-25 | PROMPT-017.1 | §3.28: FR-RET-013, FR-RET-010, FR-RET-019, FR-PAY-018 and FR-INV-023 refined; FR-RET-007a, FR-RET-010a and FR-ADMIN-023 added (Checkpoint V, RD-V01 to RD-V07). Nothing deleted or renumbered. |
