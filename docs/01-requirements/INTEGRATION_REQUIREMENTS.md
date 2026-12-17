# TeleCart — Integration Requirements

| Attribute | Value |
|---|---|
| Document ID | IRD-001 |
| Version | 1.2.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Define external integrations, distinguishing what exists in the MVP from future integrations. |
| Scope | Telegram, payments (manual workflows only), verification, file storage, operational services. No credentials, production access or provider contracts exist. |
| Related documents | [Non-Functional Requirements](NON_FUNCTIONAL_REQUIREMENTS.md), [Stakeholders and Actors](STAKEHOLDERS_AND_ACTORS.md), [Risks and Assumptions §6](../00-discovery/RISKS_AND_ASSUMPTIONS.md#6-external-dependencies) |
| Relevant decisions | A9, A10, B1, B2, B3, B10, D2.1, D2.3, D3.3, D5.1–D5.5 |

---

## 1. Status summary

> **No provider has been selected, no account has been opened, and no credential exists.** TeleCart has no access to Bakong, KHQR or banking APIs. Telegram platform behavior described here must be confirmed against Telegram's current official documentation in the architecture phase.

| Group | MVP status |
|---|---|
| Telegram (Mini App, Bot API, deep links, identity) | Required for P0; platform available; bot not registered |
| Payments | **Manual workflows only.** No payment integration in the MVP. Automated verification and dynamic payments are P2 and unconfirmed. |
| Verification (phone, email) | Required for P0; providers not selected |
| File storage | Required for P0; provider not selected (candidate: S3-compatible) |
| Operational (monitoring, logs, backup, map, rates) | Required for P0 except exchange rates (pending OI-006) and email copies (proposed); providers not selected |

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

## 2. Integrations

### 2.1 Telegram

#### IR-TG-001 — Telegram Mini App hosting

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P0 | Derived | Product Owner | Telegram platform (available); Mini App registration for the TeleCart Bot not yet done | B2, A9 |

- **Purpose:** Run the customer storefront inside Telegram.
- **Data exchanged:** Mini App launch context (user identity data, start parameter, theme, language) to TeleCart; web content from TeleCart
- **Direction:** Telegram client ↔ TeleCart web app
- **Authentication:** Identity data validated server-side (IR-TG-004)
- **Security considerations:** Validate all launch data; never trust client-only fields
- **Failure handling:** If launch data is invalid, refuse cart and checkout; show retry
- **Availability dependencies:** Telegram client availability
- **Unresolved questions:** Current Mini App capabilities per client version (RISK-012)

#### IR-TG-002 — Telegram Bot API messaging

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P0 | Derived | Product Owner | Telegram platform (available); bot username not yet registered (RISK-043) | B10, D5.1, D5.3, D5.5 |

- **Purpose:** Send seller notifications and customer updates; receive bot actions.
- **Data exchanged:** Outbound: messages with action buttons; inbound: updates and callback actions
- **Direction:** Bidirectional
- **Authentication:** Bot token held as a secret (NFR-SEC-012)
- **Security considerations:** Token never in repository or logs; respect Telegram rate limits and terms
- **Failure handling:** Retry with backoff; respect rate-limit responses; dashboard fallback (FR-NOTIF-018)
- **Availability dependencies:** Telegram Bot API availability
- **Unresolved questions:** Current rate limits and message rules to be confirmed against Telegram documentation

#### IR-TG-003 — Store deep links

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P0 | Derived | Product Owner | Telegram platform feature | B9 |

- **Purpose:** Open a specific store from a shared link.
- **Data exchanged:** Store slug or identifier as a Mini App start parameter
- **Direction:** Customer → Telegram → TeleCart
- **Authentication:** None (public link); resolution server-side
- **Security considerations:** Start parameter treated as untrusted input
- **Failure handling:** Unknown store shows a not-found notice
- **Availability dependencies:** Telegram client
- **Unresolved questions:** Start parameter length and character limits to confirm

#### IR-TG-004 — Telegram identity validation

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P0 | External validation pending | Security Lead | Method published by Telegram; to be confirmed in architecture | B1, B2, SP-02, RD-B11 |

- **Purpose:** Establish trusted customer and seller identity from Telegram data.
- **Data exchanged:** Signed init data / login data
- **Direction:** Inbound
- **Authentication:** Signature verification per Telegram's current published method using the bot's secret or Telegram's public key, plus age check
- **Security considerations:** Reject tampered or stale data; log failures
- **Failure handling:** Validation failure refuses the request
- **Availability dependencies:** None (local verification)
- **Unresolved questions:** Validation against current Telegram documentation (OI-029); provisional settings 5 minutes handshake freshness and 24 hours Mini App session

#### IR-TG-005 — Telegram login for the seller dashboard

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| — | Superseded | Product Owner | Telegram platform feature; dashboard domain must be configured for the bot | B1 |

- **Purpose:** Superseded by RD-B01: sellers do not sign in with Telegram. Telegram identity is used only for seller verification (FR-ONB-002) and customer identity.
- **Data exchanged:** Not applicable (superseded)
- **Direction:** Inbound
- **Authentication:** Not applicable (superseded)
- **Security considerations:** Not applicable (superseded)
- **Failure handling:** Not applicable (superseded)
- **Availability dependencies:** Not applicable (superseded)
- **Unresolved questions:** —

#### IR-TG-006 — Bot webhook

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P0 | External validation pending | Security Lead | Telegram platform feature | D5.3, BR-D016, RD-B11 |

- **Purpose:** Receive bot updates securely.
- **Data exchanged:** Telegram updates (messages, callback actions)
- **Direction:** Inbound
- **Authentication:** Webhook secret token verified on each request (Bot API feature)
- **Security considerations:** HTTPS only; secret verified; replay-safe processing (FR-NOTIF-014)
- **Failure handling:** Updates are acknowledged before processing and processed asynchronously; Telegram redelivers unacknowledged updates
- **Availability dependencies:** TeleCart availability
- **Unresolved questions:** Polling vs webhook in local development; validation against current Telegram documentation (OI-029)

#### IR-TG-007 — Customer messaging permission

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P0 | Derived — pending OI-007 | Product Owner | Telegram platform rules | D5.2, RD-D07 |

- **Purpose:** Determine whether the bot may message a customer.
- **Data exchanged:** Permission state from Telegram (bot started, write access granted, blocked)
- **Direction:** Inbound
- **Authentication:** —
- **Security considerations:** Never send unsolicited messages; honor blocks
- **Failure handling:** Fall back to Mini App status
- **Availability dependencies:** Telegram rules
- **Unresolved questions:** Exact permission mechanisms to verify (OI-007)

### 2.2 Payment

#### IR-PAY-001 — Manual KHQR workflow

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P0 | Derived | Product Owner | No integration; KHQR used as a payment method between customer and seller | D2.1, D2.3, A10 |

- **Purpose:** Let customers pay the seller's own KHQR and submit evidence.
- **Data exchanged:** Seller-provided KHQR image and account name shown to customer; customer evidence uploaded to TeleCart
- **Direction:** Seller → TeleCart → customer; customer → TeleCart
- **Authentication:** No connection to Bakong or banks
- **Security considerations:** No funds handled; evidence private
- **Failure handling:** Not applicable (no external call)
- **Availability dependencies:** None
- **Unresolved questions:** Whether seller-provided static KHQR codes encode amounts (ASM-009)

#### IR-PAY-002 — Manual bank transfer workflow

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P0 | Derived | Product Owner | No integration | D2.1, A10 |

- **Purpose:** Let customers transfer to the seller's account and submit evidence.
- **Data exchanged:** Seller bank details shown; customer evidence uploaded
- **Direction:** As IR-PAY-001
- **Authentication:** No bank connection
- **Security considerations:** No credentials collected
- **Failure handling:** Not applicable
- **Availability dependencies:** None
- **Unresolved questions:** —

#### IR-PAY-003 — Future Bakong / KHQR automated verification

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P2 | Deferred | Product Owner | **Not available.** No access, agreement or confirmed capability exists (RISK-021) | D2.3, RD-E15 |

- **Purpose:** Automatically verify customer payments to sellers.
- **Data exchanged:** Payment status queries (future)
- **Direction:** Outbound (future)
- **Authentication:** To be defined by provider
- **Security considerations:** Requires seller consent model and legal authority (RISK-022)
- **Failure handling:** —
- **Availability dependencies:** Provider
- **Unresolved questions:** Approved access for a third-party platform (OI-044); P2 and conditional

#### IR-PAY-004 — Future dynamic payment generation

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P2 | Deferred | Product Owner | **Not available**; not assessed | D2.3 |

- **Purpose:** Generate per-order payment codes with amount.
- **Data exchanged:** Payment payloads (future)
- **Direction:** —
- **Authentication:** —
- **Security considerations:** —
- **Failure handling:** —
- **Availability dependencies:** —
- **Unresolved questions:** Technical and legal feasibility

#### IR-PAY-005 — Payment account ownership verification

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P0 | External validation pending | Product Owner | **Not available**; capability not identified | RD-B04 |

- **Purpose:** Verify that a seller controls a newly configured payment account.
- **Data exchanged:** Account holder confirmation (method not defined)
- **Direction:** Outbound / manual
- **Authentication:** To be defined
- **Security considerations:** No banking credentials collected
- **Failure handling:** Changes held for review if verification is unavailable
- **Availability dependencies:** Provider or manual procedure
- **Unresolved questions:** Feasible method (OI-028)

### 2.3 Verification

#### IR-VER-001 — Phone verification provider

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P0 | External validation pending | Operations Lead | **Not selected** (RISK-044) | B3, RD-B05 |

- **Purpose:** Verify seller phone numbers.
- **Data exchanged:** Phone number and verification code exchange
- **Direction:** Outbound and inbound
- **Authentication:** Provider API credentials (secret)
- **Security considerations:** Rate limits; no logging of codes; minimal data
- **Failure handling:** Retry limited; seller may retry later; manual review fallback
- **Availability dependencies:** Provider availability and Cambodian delivery
- **Unresolved questions:** Method and provider evaluated in architecture (OI-004)

#### IR-VER-002 — Email delivery for account recovery and security notifications

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P0 | External validation pending | Operations Lead | **Not selected** (RISK-045) | B1, RD-B01, RD-D13 |

- **Purpose:** Send recovery email verification, password reset and critical account security notifications. Email is not a seller login method.
- **Data exchanged:** Seller email address and message
- **Direction:** Outbound
- **Authentication:** Provider API credentials (secret)
- **Security considerations:** SPF/DKIM/DMARC on sending domain; no secrets in emails beyond single-use links
- **Failure handling:** Retry; bounce handling marks email unconfirmed
- **Availability dependencies:** Provider availability
- **Unresolved questions:** Provider selection (OI-031)

### 2.4 File storage

#### IR-FILE-001 — Object storage — public images

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P0 | External validation pending | Technical Lead | Candidate: S3-compatible storage; **not selected** | C1.4, E2.4, RD-C09, RD-E15 |

- **Purpose:** Store and serve product and branding images.
- **Data exchanged:** Processed image files
- **Direction:** Bidirectional
- **Authentication:** Service credentials (secret); public read for processed images only
- **Security considerations:** Content validation before storage; no executable content
- **Failure handling:** Upload failure reported to seller; storefront shows placeholders
- **Availability dependencies:** Storage provider
- **Unresolved questions:** Provider, region and CDN (OI-033)

#### IR-FILE-002 — Object storage — private files

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P0 | External validation pending | Security Lead | Candidate: S3-compatible storage; **not selected** | D2.6, SP-11, RD-C09, RD-E15 |

- **Purpose:** Store payment evidence, return photos and import files privately.
- **Data exchanged:** Evidence images, return photos, import files
- **Direction:** Bidirectional
- **Authentication:** Service credentials; access only through authorized, short-lived links
- **Security considerations:** Encryption at rest; no public access; access audited for administrators
- **Failure handling:** Upload failure lets the customer retry
- **Availability dependencies:** Storage provider
- **Unresolved questions:** Provider (OI-033); retention (OI-008)

### 2.5 Operational

#### IR-MAP-001 — Map pin

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P0 | External validation pending | Product Owner | **Not selected** | D3.3, RD-E15 |

- **Purpose:** Let customers place an optional map pin and sellers view it.
- **Data exchanged:** Coordinates; map tiles
- **Direction:** Outbound
- **Authentication:** Provider key if required (secret)
- **Security considerations:** Only coordinates stored; no tracking
- **Failure handling:** Checkout continues without a pin
- **Availability dependencies:** Map provider
- **Unresolved questions:** Provider and licensing (OI-040)

#### IR-OPS-001 — Email notifications to sellers

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P1 | Derived | Product Owner | **Not selected**; proposed (OD-021) | D5.5, RD-D13 |

- **Purpose:** P1: email copies of seller verification decisions. Routine order emails are deferred; marketing emails are outside the MVP.
- **Data exchanged:** Seller email and event message
- **Direction:** Outbound
- **Authentication:** As IR-VER-002
- **Security considerations:** As IR-VER-002
- **Failure handling:** Dashboard remains the fallback
- **Availability dependencies:** Provider availability
- **Unresolved questions:** Provider (OI-031)

#### IR-OPS-002 — Monitoring and alerting

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P0 | External validation pending | Operations Lead | **Not selected** | KPI-011, SP-19, RD-D12, RD-E15 |

- **Purpose:** Uptime, metrics, error monitoring and alerts.
- **Data exchanged:** Metrics, error reports (no personal data beyond need)
- **Direction:** Outbound
- **Authentication:** Service credentials
- **Security considerations:** Redaction of personal data
- **Failure handling:** Monitoring outage itself alerts through a secondary channel (proposed)
- **Availability dependencies:** Provider
- **Unresolved questions:** Tooling choice (OI-035)

#### IR-OPS-003 — Log management

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P0 | Technical recommendation | Operations Lead | **Not selected** | SP-13 |

- **Purpose:** Central storage and search of structured logs.
- **Data exchanged:** Structured logs
- **Direction:** Outbound
- **Authentication:** Service credentials
- **Security considerations:** Redaction; retention limit
- **Failure handling:** Local buffering during outage
- **Availability dependencies:** Provider
- **Unresolved questions:** Log retention (OI-008)

#### IR-OPS-004 — Backup service

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P0 | External validation pending | Operations Lead | **Not selected** | SP-19, RD-D06 |

- **Purpose:** Off-site backups of database and files.
- **Data exchanged:** Encrypted backups
- **Direction:** Outbound
- **Authentication:** Service credentials
- **Security considerations:** Encryption; separate access
- **Failure handling:** Backup failure alerts (NFR-OBS-007)
- **Availability dependencies:** Provider
- **Unresolved questions:** Provider (OI-034); restore verification (OI-039)

#### IR-OPS-005 — Exchange-rate source

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P1 (proposed) | Conditional | Product Owner | **Not selected** (RISK-048) | C3.2, RD-C05, RD-E15 |

- **Purpose:** Provide rates for optional converted price display.
- **Data exchanged:** Exchange rates
- **Direction:** Inbound
- **Authentication:** Provider dependent
- **Security considerations:** Rate staleness checks
- **Failure handling:** Hide converted prices when unavailable
- **Availability dependencies:** Provider
- **Unresolved questions:** Source, freshness and rounding (OI-030)

#### IR-OPS-006 — Hosting provider

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P0 | External validation pending | Technical Lead | **Not selected** | RD-D11, RD-E15 |

- **Purpose:** Host staging and production environments.
- **Data exchanged:** Application deployment
- **Direction:** —
- **Authentication:** Service credentials (secret)
- **Security considerations:** Separate environments per RD-D11
- **Failure handling:** Rollback procedure
- **Availability dependencies:** Provider
- **Unresolved questions:** Provider evaluation (OI-034)

#### IR-OPS-007 — Build and release pipeline

| Priority | Classification | Business owner | Provider selection status | Source decisions |
|---|---|---|---|---|
| P0 | Technical recommendation | Technical Lead | Direction approved; **not configured** | RD-D11 |

- **Purpose:** Build, validate and release with GitHub Actions direction.
- **Data exchanged:** Source code, build artifacts
- **Direction:** Outbound
- **Authentication:** Repository-scoped credentials (secret)
- **Security considerations:** No secrets in the public repository
- **Failure handling:** Failed releases do not deploy
- **Availability dependencies:** GitHub
- **Unresolved questions:** Pipeline design (architecture task)

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-002 | Initial draft. |
| 1.1.0 | 2026-12-17 | TASK-003 | Updated for the 60 approved review decisions RD-A01 to RD-E15; changes listed in the [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md). |
| 1.2.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions RD-F01 to RD-F08 and audit remediation (PROMPT-003.1); changes listed in the [Review Resolution Matrix §8](REVIEW_RESOLUTION_MATRIX.md#8-task-004-changes). |
