# TeleCart — Review Resolution Matrix

| Attribute | Value |
|---|---|
| Document ID | RRM-001 |
| Version | 1.2.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Give every item of the PROMPT-002.1 review package an explicit disposition against the 60 approved review decisions, and record every requirement change. |
| Scope | OD-001 to OD-021, OI-001 to OI-027, the 32 proposed requirements, validation findings VF-01 to VF-08, proposed business rules, deferred requirements, and the requirement change log. |
| Related documents | [Requirements Decision Register](REQUIREMENTS_DECISION_REGISTER.md), [Requirements Validation](REQUIREMENTS_VALIDATION.md), [Risks and Assumptions](../00-discovery/RISKS_AND_ASSUMPTIONS.md) |
| Source references | PROMPT-002.1 review package (baseline cc53c24); PROMPT-003 §5 and §8 |

---

## 1. Open decisions OD-001 to OD-021

The PROMPT-003 §8.1 mapping was checked against each OD's original wording in [Requirements Validation §5](REQUIREMENTS_VALIDATION.md#5-open-decision-register); every mapping matches its subject.

| Open decision | Title | Resolved by | Disposition | Note |
|---|---|---|---|---|
| OD-001 | Email login method for sellers | RD-B01 | Resolved | Original recommendation (one-time email link) **not adopted**: RD-B01 sets username and password only. |
| OD-002 | Anonymous storefront browsing | RD-B02 | Resolved | As recommended. |
| OD-003 | Seller session parameters | RD-B03, RD-B04 | Resolved | As recommended, extended by RD-B04 (payment protection). |
| OD-004 | Effect on stores when an approved seller's verification is withdrawn | RD-B06 | Resolved | Extended: restriction keeps access to resolve existing obligations; lockdown for compromise. |
| OD-005 | Counting toward limits: closed stores and archived products | RD-E02 | Resolved | Limits enforced non-destructively; counting of closed stores and archived products follows non-destructive enforcement (only new creation above the limit is blocked). |
| OD-006 | Store link (slug) change | RD-C02 | Resolved | As recommended, plus permanent non-reuse. |
| OD-007 | Payment details on ownership transfer | RD-B09 | Resolved | As recommended, plus bot-linkage removal and verified new configuration. |
| OD-008 | Initial attribute template set | RD-C01 | Resolved | Templates: Fashion, Footwear, Electronics, Beauty, Groceries. |
| OD-009 | Default low-stock threshold | RD-C03 | Resolved | 5 units, P1. |
| OD-010 | Changing a store's primary currency | RD-C04 | Resolved | Changed: only after obligations resolved, with reconfirmation. |
| OD-011 | Additional storefront filters | RD-C06 | Resolved | P0 search, category, availability; P1 price range, attributes, sorting. |
| OD-012 | Paused store catalog visibility | RD-B07 | Resolved | As recommended. |
| OD-013 | Sales definition in analytics and treatment of refunds | RD-E04, RD-E13 | Resolved | Gross and net sales defined. |
| OD-014 | Combined analytics across a seller's stores | RD-E05 | Resolved | As recommended; combined reporting P2. |
| OD-015 | Administrator strong authentication method | RD-B10 | Resolved | Mandatory MFA with authenticator application. |
| OD-016 | Default interface language | RD-C10 | Resolved | Saved preference, Telegram/browser language, Khmer. |
| OD-017 | Maximum accepted age of Telegram identity data | RD-B11 | Resolved | 5 minutes handshake; 24 hours session; external validation pending (OI-029). |
| OD-018 | Performance and load targets | RD-D01, RD-D02, RD-D07 | Resolved | Targets approved as provisional; not measured (OI-038). |
| OD-019 | Accessibility target | RD-D09 | Resolved | WCAG 2.1 AA target; verified before beta. |
| OD-020 | Backup frequency, RPO and RTO | RD-D06 | Resolved | Daily full, hourly incremental, 30 days, RPO 1 h, RTO 4 h; restore tests monthly (changed from proposed quarterly). |
| OD-021 | Email copies of seller notifications | RD-D13 | Resolved | P0 security emails; P1 verification decision copies. |

New open decisions raised in TASK-003 (OD-022 to OD-024) are listed in [Requirements Validation §5](REQUIREMENTS_VALIDATION.md#5-open-decision-register).

## 2. Open issues OI-001 to OI-027

OI-002 is the confirmation-deadline issue (RD-A01) and OI-003 the payment-deadline issue (RD-A02), per their original wording. Business direction approval alone does not close an issue with an external, legal or measurement dependency.

| Open issue | Resolved by | Status after TASK-003 | Blocking milestone |
|---|---|---|---|
| OI-001 | D-02 | Resolved 2026-12-17 (D-02) | — |
| OI-002 | RD-A01 | Resolved (RD-A01) | — |
| OI-003 | RD-A02 | Resolved (RD-A02); exact transitions in STATE_MACHINES SM-05 | — |
| OI-004 | RD-B05 | Business direction approved (RD-B05); provider and method open | Before architecture completion |
| OI-005 | RD-B09 | Business direction approved (RD-B09); identity evidence open | Before P1 public beta |
| OI-006 | RD-C05 | Business direction approved (RD-C05); see OI-030 for provider | Before P1 public beta |
| OI-007 | RD-B11, RD-D07 | Open — external validation pending (RD-D07, RD-B11) | Before architecture completion |
| OI-008 | RD-E07 | Open — provisional periods approved (RD-E07); legal review pending | Before P0 real paid orders |
| OI-009 | RD-A03 | Resolved (RD-A03) | — |
| OI-010 | RD-B04 | Business direction approved (RD-B04); ownership verification capability open (OI-028) | Before architecture completion |
| OI-011 | RD-E09 | Open — legal review pending (RD-E09) | Before P0 real paid orders |
| OI-012 | RD-E13 | Resolved (RD-E13); measurement definitions in SUCCESS_METRICS §6 | — |
| OI-013 | RD-E10 | Business direction approved (RD-E10); staffing open (OI-041) | Before P0 real paid orders |
| OI-014 | RD-C09 | Resolved (RD-C09); storage provider open (OI-033) | — |
| OI-015 | RD-D08 | Provisional thresholds approved (RD-D08); validation open (OI-036) | Before architecture completion |
| OI-016 | RD-B06, RD-B07 | Resolved (RD-B06, RD-B07) | — |
| OI-017 | RD-A10 | Open — provisional targets approved (RD-A10); legal review pending | Before P0 real paid orders |
| OI-018 | RD-B01, RD-D13 | Resolved (RD-B01, RD-D13): Telegram and email are no longer seller login methods | — |
| OI-019 | RD-E11 | Open — legal review pending (RD-E11) | Before P0 real paid orders |
| OI-020 | RD-E03 | Resolved (RD-E03) | — |
| OI-021 | RD-E11 | Open — legal review pending (RD-E11) | Before P0 real paid orders |
| OI-022 | RD-A05 | Resolved (RD-A05) | — |
| OI-023 | RD-A06 | Resolved (RD-A06) | — |
| OI-024 | RD-B08 | Resolved (RD-B08); disclosure content depends on OI-019 | — |
| OI-025 | RD-A04 | Resolved (RD-A04) | — |
| OI-026 | RD-B05 | Resolved (RD-B05): automated seller approval is P2 | Before P2 implementation |
| OI-027 | RD-E01, RD-E02 | Resolved (RD-E01, RD-E02); pricing open (OI-045) | — |

New open issues OI-028 to OI-045 record unresolved external, legal, provider and measurement dependencies; see [Risks and Assumptions §5](../00-discovery/RISKS_AND_ASSUMPTIONS.md#5-open-issues).

## 3. The 32 proposed requirements

| Requirement | Previous classification | New classification | Disposition | Approval reference |
|---|---|---|---|---|
| FR-AUTH-008 | Proposed | Derived | Approved (via review decision) — wording modified | RD-B03, RD-B04, RD-B06 |
| FR-AUTH-010 | Proposed | Derived | Approved (via review decision) — wording modified | RD-B06 |
| FR-PRICE-004 | Proposed | Derived | Approved (via review decision) — wording modified | RD-C04 |
| FR-SHOP-006 | Proposed | Derived | Approved (via review decision) | RD-C06 |
| FR-RET-006 | Proposed | Derived | Approved (via review decision) | RD-A08 |
| FR-NOTIF-003 | Proposed | Derived | Approved (via review decision) — wording modified | RD-B12 |
| FR-ADMIN-004 | Proposed | Derived | Approved (via review decision) | RD-B10, RD-E06 |
| FR-ADMIN-009 | Proposed | Derived | Approved (via review decision) | RD-B10 |
| FR-ADMIN-013 | Proposed | Derived | Approved (via review decision) — wording modified | RD-B10 |
| FR-GOV-005 | Proposed | Conditional | Approved conditionally | RD-F04 |
| FR-LOC-006 | Proposed | Derived | Approved (via review decision) — wording modified | RD-C10 |
| FR-LOC-008 | Proposed | Derived | Approved (via review decision) | RD-D09 |
| FR-DATA-005 | Proposed | Derived | Approved (via review decision) — wording modified | RD-C07 |
| FR-DATA-006 | Proposed | Derived | Approved (via review decision) | RD-C08 |
| FR-DATA-010 | Proposed | Conditional | Approved conditionally | RD-E08 |
| NFR-SEC-015 | Proposed | Derived | Approved (via review decision) — wording modified | RD-B10 |
| NFR-PERF-001 | Proposed | Derived | Approved (via review decision) | RD-D01 |
| NFR-PERF-002 | Proposed | Derived | Approved (via review decision) | RD-D01 |
| NFR-PERF-003 | Proposed | Derived | Approved (via review decision) | RD-D01 |
| NFR-PERF-006 | Proposed | Derived | Approved (via review decision) | RD-D01 |
| NFR-PERF-009 | Proposed | Derived | Approved (via review decision) | RD-D01 |
| NFR-REL-004 | Proposed | Derived | Approved (via review decision) | RD-D07 |
| NFR-AVAIL-002 | Proposed | Derived | Approved (via review decision) | RD-D05 |
| NFR-SCAL-001 | Proposed | Derived | Approved (via review decision) | RD-D02 |
| NFR-SCAL-003 | Proposed | Conditional | Approved conditionally | RD-D02 |
| NFR-SCAL-004 | Proposed | Conditional | Approved conditionally | RD-D02 |
| NFR-USE-002 | Proposed | Derived | Approved (via review decision) | RD-D09, RD-D10 |
| NFR-USE-004 | Proposed | Derived | Approved (via review decision) | RD-D09 |
| NFR-USE-006 | Proposed | Derived | Approved (via review decision) — wording modified | RD-D10 |
| NFR-BDR-001 | Proposed | Derived | Approved (via review decision) | RD-D06 |
| NFR-BDR-003 | Proposed | Derived | Approved (via review decision) | RD-D06 |
| IR-OPS-001 | Proposed | Derived | Approved (via review decision) — wording modified | RD-D13 |

## 4. Validation findings VF-01 to VF-08

| Finding | Subject | Resolution | Status |
|---|---|---|---|
| VF-01 | Confirmation deadline expiry | RD-A01; FR-ORDER-008 | Resolved |
| VF-02 | Missing stock after confirmation | RD-A04; FR-ORDER-017, FR-INV-023 | Resolved |
| VF-03 | Failed delivery stock movement | RD-A03; FR-FUL-012, FR-FUL-017, FR-FUL-018, FR-INV-021, FR-INV-024 | Resolved |
| VF-04 | Release of order summaries and receipts | RD-A09: P0 essential order and payment information (FR-PAY-020); P1 dedicated receipts (FR-PAY-021), subject to law (OI-032) | Resolved; legal dependency open |
| VF-05 | Unapproved numeric targets | RD-D01, RD-D02, RD-D06, RD-D08, RD-E07 approve provisional values | Resolved as provisional; measurement (OI-038, OI-039) and legal retention (OI-008) open |
| VF-06 | Converted price display release | RD-C05: conditional P1 | Resolved; provider open (OI-030) |
| VF-07 | Automated seller verification release | RD-B05: P2 | Resolved |
| VF-08 | Anonymous browsing | RD-B02 | Resolved |

New validation findings raised in TASK-003 (VF-09 onward) are in [Requirements Validation §8](REQUIREMENTS_VALIDATION.md#8-task-003-validation).

## 5. Proposed business rules

| Rule | Wording (unchanged) | Resolution | New status |
|---|---|---|---|
| BR-C018 | Archiving a product does not cancel orders that were already submitted for it; those orders proceed normally. | RD-A07 confirms, adding that active reservations and snapshots are preserved | Approved (RD-A07) |
| BR-C019 | If any row of a bulk import fails validation, no row of that import is applied. | RD-C07 confirms all-or-nothing with preview, error report and explicit confirmation | Approved (RD-C07) |
| BR-D025 | An order not confirmed by the deadline expires and its reservation is released. | RD-A01 confirms, adding atomic release and notification of both parties | Approved (RD-A01) |
| BR-B013 | A store paused by its owner accepts no new orders until resumed. | RD-B07 confirms; paused stores stay publicly readable | Approved (RD-B07) |
| BR-E012 | Illustrative subscription prices and plan-specific limits are not enforced. | RD-E01: no prices finalized; pricing and billing P2 | Approved (RD-E01) |

These were the only five rules with status *Proposed — derived*; none remains after TASK-003 ([Business Policies](../00-discovery/BUSINESS_POLICIES.md) revision 1.1.0).

## 6. Deferred requirements

| Requirement | Status | Reference |
|---|---|---|
| FR-PAY-025 Automated KHQR verification | Deferred (P2) | RD-E15 |
| FR-PAY-026 Dynamic payment generation | Deferred (P2) | Product Scope §7 |
| FR-FUL-014 Delivery OTP | Deferred (P2) | Product Scope §7 |
| FR-FUL-015 Courier integrations | Deferred (P2) | Product Scope §7 |
| FR-NOTIF-021 Staff group notifications | Deferred (P2) | Product Scope §7 |
| FR-NOTIF-022 Branded seller bots | Deferred (P2) | Product Scope §7 |
| FR-PLAN-007 Subscription billing | Deferred (P2) | RD-E01 |
| FR-PLAN-008 Employee management | Deferred (P2) | Product Scope §7 |
| IR-PAY-003 Future Bakong / KHQR automated verification | Deferred (P2) | RD-E15 |
| IR-PAY-004 Future dynamic payment generation | Deferred (P2) | Product Scope §7 |

## 7. Requirement change log

Generated by comparing the v1.0.0 requirement data with v1.1.0. *Statement* shows the full previous and new mandatory wording; other changed fields are named.

| Requirement | Decision | Changed fields | Previous statement | New statement |
|---|---|---|---|---|
| BREQ-001 | RD-B01 | deps, src, st, title | Sellers can register and sign in using Telegram or email, link both identities and recover access. | Sellers register and sign in with a unique username and password, verify a recovery email for password reset and security notices, and manage their sessions securely. |
| BREQ-002 | RD-B05 | src | (unchanged) | (unchanged) |
| BREQ-004 | RD-B08 | deps, src | (unchanged) | (unchanged) |
| BREQ-005 | RD-B07 | deps, src, st | Sellers pause, resume and close stores; administrators suspend; ownership transfers need identity verification and approval. | Stores move through Draft, Published, Paused, Suspended, Closing and Closed; sellers can be restricted or locked down; closure requires resolution of all obligations; ownership transfer (P1) needs verification of both parties and administrator approval. |
| BREQ-007 | RD-A06 | src | (unchanged) | (unchanged) |
| BREQ-011 | RD-C04 | deps, src | (unchanged) | (unchanged) |
| BREQ-012 | RD-B02 | src | (unchanged) | (unchanged) |
| BREQ-018 | RD-A02 | deps, src | (unchanged) | (unchanged) |
| BREQ-019 | RD-A09 | deps, src | (unchanged) | (unchanged) |
| BREQ-020 | RD-A03 | deps, src | (unchanged) | (unchanged) |
| BREQ-022 | RD-A10 | deps, src | (unchanged) | (unchanged) |
| BREQ-025 | RD-E04 | deps, src | (unchanged) | (unchanged) |
| BREQ-027 | RD-B10 | deps, src | (unchanged) | (unchanged) |
| BREQ-028 | RD-D04 | src | (unchanged) | (unchanged) |
| BREQ-029 | RD-E01 | deps, src | (unchanged) | (unchanged) |
| BREQ-031 | RD-E14 | src | (unchanged) | (unchanged) |
| BREQ-032 | RD-E13 | deps, src | (unchanged) | (unchanged) |
| DR-001 | RD-B01 | fields, src | (unchanged) | (unchanged) |
| DR-002 | RD-B01 | fields, src | (unchanged) | (unchanged) |
| DR-005 | RD-B07 | fields, life, src | (unchanged) | (unchanged) |
| DR-008 | RD-A07 | fields, life, src | (unchanged) | (unchanged) |
| DR-013 | RD-A02 | fields, life, src | (unchanged) | (unchanged) |
| DR-016 | RD-B04 | fields, src | (unchanged) | (unchanged) |
| DR-020 | RD-A02 | fields, src | (unchanged) | (unchanged) |
| DR-022 | RD-A03 | fields, src | (unchanged) | (unchanged) |
| DR-025 | RD-A10 | fields, src | (unchanged) | (unchanged) |
| DR-027 | RD-E07 | ret | (unchanged) | (unchanged) |
| DR-029 | RD-E01 | src | (unchanged) | (unchanged) |
| DR-031 | RD-C05 | cls, st | All monetary amounts SHALL be stored as exact decimal values (never binary floating point) together with their currency code. USD amounts carry 2 decimal places. KHR precision and all rounding rules are decided in OI-006 ... | All monetary amounts SHALL be stored as exact decimal values ... USD amounts use 2 decimal places and KHR amounts use whole riel (RD-C05) ... |
| DR-033 | RD-C10 | src | (unchanged) | (unchanged) |
| FR-ADMIN-004 | RD-B10 | bd, cls | (unchanged) | (unchanged) |
| FR-ADMIN-005 | RD-B06 | bd | (unchanged) | (unchanged) |
| FR-ADMIN-006 | RD-E09 | bd | (unchanged) | (unchanged) |
| FR-ADMIN-007 | RD-E10 | bd, deps | (unchanged) | (unchanged) |
| FR-ADMIN-008 | RD-E02 | bd, beh | (unchanged) | (unchanged) |
| FR-ADMIN-009 | RD-B10 | bd, cls | (unchanged) | (unchanged) |
| FR-ADMIN-011 | RD-E06 | bd | (unchanged) | (unchanged) |
| FR-ADMIN-013 | RD-B10 | bd, beh, cls, st | The system SHALL require administrator accounts to be created only by an existing administrator, to use stronger authentication than seller accounts, and to be individually attributable. | The system SHALL provide no public administrator registration, SHALL create administrator accounts only through controlled provisioning by an existing administrator (or a controlled first-administrator procedure), and SHALL require mandatory multi-factor authentication with authenticator application support for every administrator account. |
| FR-ANLY-001 | RD-E04 | bd, beh, st | The system SHALL show, for a selected store and period, completed sales value, number of completed orders and average order value in the primary currency. | The system SHALL show, for a selected store and period, gross sales, net sales, number of completed orders and average order value in the store's primary currency. |
| FR-ANLY-005 | RD-E04 | bd, st | The system SHALL show estimated gross profit as completed sales value minus recorded cost prices of items sold, labeled 'estimated' and showing the share of sales without a cost price. | The system SHALL show estimated gross profit as net sales minus adjusted cost of goods sold, labeled as an operational estimate, and SHALL show sales without cost data separately instead of treating missing cost as zero. |
| FR-ANLY-007 | RD-E05 | bd, beh, st | The system SHALL compute analytics per store only and SHALL NOT combine or compare data across stores of different owners. | The system SHALL compute analytics per store, SHALL let an owner switch between owned stores, and SHALL NOT combine stores or currencies. |
| FR-AUTH-001 | RD-B01 | ac, bd, beh, deps, exc, pre, st, title, val | The system SHALL allow a person to register a seller account using Telegram authentication. | The system SHALL allow a person to register a seller account with a unique username and a password. |
| FR-AUTH-002 | RD-B01 | ac, bd, beh, cls, deps, exc, pre, st, title, val | The system SHALL allow a person to register a seller account using an email address. | The system SHALL require each seller account to register a recovery email address and SHALL verify control of it before it is used for recovery. |
| FR-AUTH-003 | RD-B01 | ac, bd, beh, cls, deps, exc, pre, st, title, val | The system SHALL allow a seller to sign in to the web dashboard using their confirmed email address. | The system SHALL authenticate sellers to the web dashboard only by username and password. |
| FR-AUTH-004 | RD-B01 | ac, bd, beh, cls, prio | (unchanged) | (unchanged) |
| FR-AUTH-005 | RD-B02 | bd, exc | (unchanged) | (unchanged) |
| FR-AUTH-006 | RD-B11 | bd, deps, val | (unchanged) | (unchanged) |
| FR-AUTH-007 | RD-B03 | bd, beh, cls, deps, st | The system SHALL maintain authenticated seller sessions that expire after inactivity and after a maximum lifetime, and SHALL allow the seller to sign out. | The system SHALL expire seller sessions after 30 minutes of inactivity and remembered logins after at most 30 days, and SHALL provide current-session logout. |
| FR-AUTH-008 | RD-B03 | ac, bd, cls, pre, st | The system SHALL revoke the seller's other active sessions when the seller's login identity is changed or the account is suspended. | The system SHALL revoke the seller's other active sessions when the password or recovery email changes or payment configuration changes, and SHALL revoke ordinary sessions when the account is suspended or locked down. |
| FR-AUTH-009 | RD-B01 | ac, bd, beh, cls, deps, exc, st, title, val | The system SHALL provide account recovery through a second verified identity channel (Telegram for email-registered sellers with a linked Telegram account, or confirmed email for Telegram-registered sellers with a linked email). | The system SHALL let a seller reset a forgotten password through a single-use, time-limited reset link sent to the verified recovery email. |
| FR-AUTH-010 | RD-B06 | ac, bd, beh, cls, st, title | The system SHALL allow a platform administrator to suspend and reinstate a seller account with a recorded reason. | The system SHALL allow a platform administrator to place a seller account under restriction or security lockdown, and to reinstate it, each with a recorded reason. |
| FR-AUTH-011 | RD-B01 | ac, bd, beh, cls, prio | (unchanged) | (unchanged) |
| FR-AUTH-012 | RD-D04 | bd | (unchanged) | (unchanged) |
| FR-CAT-005 | RD-C01 | bd, beh | (unchanged) | (unchanged) |
| FR-CAT-007 | RD-E02 | bd, beh | (unchanged) | (unchanged) |
| FR-CAT-010 | RD-C09 | bd, deps | (unchanged) | (unchanged) |
| FR-CAT-012 | RD-C09 | bd, beh, cls | (unchanged) | (unchanged) |
| FR-CAT-014 | RD-A07 | bd, beh, st | The system SHALL give each product one status of Draft, Active or Archived, and SHALL make only Active products visible to customers. | The system SHALL give each product one lifecycle state of Draft, Active, Hidden or Archived, and SHALL make only Active products visible and purchasable by customers. |
| FR-CAT-015 | RD-A07 | bd, beh | (unchanged) | (unchanged) |
| FR-CAT-017 | RD-E09 | bd | (unchanged) | (unchanged) |
| FR-CUST-003 | RD-E06 | bd | (unchanged) | (unchanged) |
| FR-DATA-004 | RD-C07 | bd, st | The system SHALL report each error with row number, column and reason, downloadable as a file. | The system SHALL report every validation error with its row and field and SHALL provide the error report as a downloadable file. |
| FR-DATA-005 | RD-C07 | bd, beh, cls, st | The system SHALL apply an import only if every row is valid, applying all rows together. | The system SHALL apply an import only after explicit owner confirmation of the validation preview, and only if every row is valid, applying all rows atomically. |
| FR-DATA-006 | RD-C08 | bd, beh, cls | (unchanged) | (unchanged) |
| FR-DATA-008 | RD-E08 | bd, st | The system SHALL let the owner export SKU balances and inventory movements for a date range. | The system SHALL let the owner export inventory balances and inventory movements for one store. |
| FR-DATA-010 | RD-E08 | bd, beh, cls, deps | (unchanged) | (unchanged) |
| FR-DATA-012 | RD-E08 | bd, cls | (unchanged) | (unchanged) |
| FR-FUL-006 | RD-A03 | bd | (unchanged) | (unchanged) |
| FR-FUL-007 | RD-A02 | ac, bd | (unchanged) | (unchanged) |
| FR-FUL-012 | RD-A03 | bd, beh, cls, deps, st | The system SHALL let the owner record that a dispatched order could not be delivered, with a reason. | The system SHALL let the owner record that a dispatched order could not be delivered, with a reason of failed delivery or customer refusal. |
| FR-GOV-003 | RD-E07 | bd, beh | (unchanged) | (unchanged) |
| FR-GOV-004 | RD-E07 | bd, beh | (unchanged) | (unchanged) |
| FR-GOV-005 | RD-E13 | bd, beh, cls | (unchanged) | (unchanged) |
| FR-GOV-006 | RD-E13 | bd | (unchanged) | (unchanged) |
| FR-GOV-007 | RD-E14 | bd, beh | (unchanged) | (unchanged) |
| FR-INV-006 | RD-A01 | bd, st | The system SHALL release an order's reservations exactly once when the order is rejected, cancelled before dispatch or collection, or expires before confirmation. | The system SHALL release an order's active reservations exactly once when the order is rejected, expires, or is cancelled before dispatch or collection (including cancellation for missing stock). |
| FR-INV-007 | RD-A02 | bd, beh, cls, st | The system SHALL keep the reservation of an order whose online payment deadline has passed until the order is resolved through reconciliation (FR-PAY-016), and SHALL release it only when the order is cancelled as a result. | The system SHALL place an order's reservations on reconciliation hold when its online payment deadline passes and SHALL release them only when reconciliation ends the order without verified payment. |
| FR-INV-011 | RD-A06 | bd, beh, cls, st | The system SHALL NOT allow an inventory adjustment to invalidate existing reservations, except through an explicit exception process. | The system SHALL reject an ordinary inventory adjustment that would reduce on-hand quantity below reserved quantity. |
| FR-INV-014 | RD-C03 | bd, beh | (unchanged) | (unchanged) |
| FR-INV-015 | RD-C03 | bd | (unchanged) | (unchanged) |
| FR-INV-021 | RD-A03 | bd, st | The system SHALL increase on-hand quantity for a returned item only when the owner records the item as inspected and sellable. | The system SHALL increase sellable on-hand quantity for returned or undelivered goods only when the owner records the item as inspected and sellable. |
| FR-LOC-002 | RD-C10 | bd, beh | (unchanged) | (unchanged) |
| FR-LOC-006 | RD-C10 | bd, beh, cls, st | The system SHALL display dates and times in Cambodia time (ICT, UTC+7) using the date and time format defined for the selected language in the design phase. | The system SHALL store timestamps in UTC and display them in Cambodia local time using the Asia/Phnom_Penh time zone identifier. |
| FR-LOC-008 | RD-D09 | bd, cls | (unchanged) | (unchanged) |
| FR-LOC-009 | RD-D10 | bd | (unchanged) | (unchanged) |
| FR-NOTIF-002 | RD-B12 | bd, st | The system SHALL link a seller account to the seller's Telegram chat with the bot through a single-use linking code generated in the dashboard. | The system SHALL let a signed-in seller link the seller account to a Telegram chat with the bot through a single-use linking code, separately from authentication. |
| FR-NOTIF-003 | RD-B12 | bd, beh, cls, st, title | The system SHALL let the seller unlink the bot from the dashboard or the bot. | The system SHALL let the seller unlink and relink the bot notification destination, with ownership validation and audit logging. |
| FR-NOTIF-015 | RD-D07 | bd | (unchanged) | (unchanged) |
| FR-NOTIF-016 | RD-D07 | bd, beh | (unchanged) | (unchanged) |
| FR-ONB-001 | RD-B05 | bd, beh | (unchanged) | (unchanged) |
| FR-ONB-002 | RD-B05 | ac, bd, st | The system SHALL verify that the seller controls a Telegram account by validated Telegram authentication or by completing bot account linking. | The system SHALL verify that the seller controls a Telegram account through server-validated Telegram identity data obtained by starting the TeleCart Bot from the dashboard; this verification SHALL NOT be usable as a login method. |
| FR-ONB-007 | RD-B06 | bd, beh | (unchanged) | (unchanged) |
| FR-ONB-008 | RD-B05 | bd | (unchanged) | (unchanged) |
| FR-ORDER-008 | RD-A01 | bd, beh, cls, st | The system SHALL apply the approved expiry behavior when the confirmation deadline passes. | The system SHALL expire an order that is still Pending confirmation when its confirmation deadline passes, releasing its reservations atomically and notifying both parties where messaging permissions allow. |
| FR-ORDER-010 | RD-A02 | bd, beh | (unchanged) | (unchanged) |
| FR-ORDER-015 | RD-A05 | bd | (unchanged) | (unchanged) |
| FR-PAY-005 | RD-B04 | bd, beh, cls, deps, st | The system SHALL apply additional security controls before a change to payment details takes effect, and SHALL notify the owner through all linked channels and audit the change. | The system SHALL apply a payment configuration change only after recent re-authentication and applicable ownership verification, and SHALL then audit it, notify the seller, revoke other sessions and flag suspicious changes for administrator review. |
| FR-PAY-007 | RD-A02 | bd | (unchanged) | (unchanged) |
| FR-PAY-015 | RD-A02 | ac, bd, beh, st | The system SHALL move the payment status to Needs reconciliation when the online payment deadline passes, and SHALL NOT assume that no payment occurred. | The system SHALL move the payment status to Reconciliation required when the online payment deadline passes, and SHALL NOT assume that no payment occurred. |
| FR-PAY-016 | RD-A02 | bd, beh, cls, deps | (unchanged) | (unchanged) |
| FR-PAY-018 | RD-A05 | bd, beh, cls, st | The system SHALL let the owner record that cash was collected for a cash order, with the amount. | The system SHALL let the owner record cash collection for a cash order with actor, amount, currency, timestamp and order reference. |
| FR-PAY-020 | RD-A09 | bd, beh | (unchanged) | (unchanged) |
| FR-PAY-021 | RD-A09 | bd, deps | (unchanged) | (unchanged) |
| FR-PAY-024 | RD-C09 | bd | (unchanged) | (unchanged) |
| FR-PAY-025 | RD-E15 | bd | (unchanged) | (unchanged) |
| FR-PLAN-002 | RD-E01 | bd, beh, cls | (unchanged) | (unchanged) |
| FR-PLAN-007 | RD-E01 | bd | (unchanged) | (unchanged) |
| FR-PRICE-004 | RD-C04 | bd, beh, cls, st | The system SHALL refuse a change of primary currency while the store has open orders, and SHALL require all prices to be re-entered or confirmed after a change. | The system SHALL allow a change of primary currency only when the store has no outstanding orders, payments or refund obligations, and SHALL then require review and reconfirmation of product prices, variant prices, discounts, delivery fees and payment configurations. |
| FR-PRICE-005 | RD-C05 | bd, beh, cls, deps | (unchanged) | (unchanged) |
| FR-PRICE-007 | RD-C05 | bd, beh, cls | (unchanged) | (unchanged) |
| FR-PRICE-009 | RD-E03 | bd, beh, cls, st | The system SHALL allow the owner to set a sale price or a basic discount on a product or variant, with optional start and end dates. | The system SHALL allow the owner to apply a percentage or fixed-amount discount to a product or variant and to activate or deactivate it manually. |
| FR-RET-003 | RD-A08 | bd | (unchanged) | (unchanged) |
| FR-RET-005 | RD-A10 | bd, beh, cls, deps | (unchanged) | (unchanged) |
| FR-RET-006 | RD-A08 | bd, cls | (unchanged) | (unchanged) |
| FR-RET-008 | RD-E11 | bd | (unchanged) | (unchanged) |
| FR-RET-014 | RD-A10 | bd, st | The system SHALL track refund status as Required, Recorded, Acknowledged by customer or Disputed, and SHALL prevent duplicate recording of the same refund. | The system SHALL track each refund obligation through Required, Acknowledged, Initiated, Completed, Failed, Disputed, Escalated and Closed, and SHALL prevent duplicate recording of the same refund. |
| FR-RET-017 | RD-E10 | bd | (unchanged) | (unchanged) |
| FR-SHOP-005 | RD-C06 | bd | (unchanged) | (unchanged) |
| FR-SHOP-006 | RD-C06 | bd, beh, cls | (unchanged) | (unchanged) |
| FR-SHOP-013 | RD-B07 | bd, beh | (unchanged) | (unchanged) |
| FR-STORE-002 | RD-E02 | bd, beh | (unchanged) | (unchanged) |
| FR-STORE-004 | RD-C02 | bd, beh, cls, deps | (unchanged) | (unchanged) |
| FR-STORE-009 | RD-B08 | bd, beh, cls, deps | (unchanged) | (unchanged) |
| FR-STORE-010 | RD-B08 | bd, st | The system SHALL allow the owner to publish a store only when the seller is verified and required setup is complete. | The system SHALL allow the owner to publish a Draft store only when all publication requirements in FR-STORE-009 are met, and SHALL record the transition Draft → Published. |
| FR-STORE-012 | RD-B07 | bd, beh | (unchanged) | (unchanged) |
| FR-STORE-013 | RD-B07 | bd, beh | (unchanged) | (unchanged) |
| FR-STORE-014 | RD-B07 | ac, bd, beh, cls, deps, st, title | The system SHALL allow the owner to close a store, after which it no longer operates. | The system SHALL allow the owner to start closing a store, moving it to Closing, and SHALL move it to Closed only when no order, payment, return, dispute or refund obligation remains unresolved. |
| FR-STORE-015 | RD-B09 | bd, beh | (unchanged) | (unchanged) |
| FR-STORE-016 | RD-B09 | bd, beh, cls | (unchanged) | (unchanged) |
| IR-FILE-001 | RD-C09 | cls, src, unres | (unchanged) | (unchanged) |
| IR-FILE-002 | RD-C09 | cls, src, unres | (unchanged) | (unchanged) |
| IR-MAP-001 | RD-E15 | cls, src, unres | (unchanged) | (unchanged) |
| IR-OPS-001 | RD-D13 | cls, src, st, unres | Optional email copies of important seller events (for example verification decisions). | P1: email copies of seller verification decisions. Routine order emails are deferred; marketing emails are outside the MVP. |
| IR-OPS-002 | RD-D12 | cls, src, unres | (unchanged) | (unchanged) |
| IR-OPS-004 | RD-D06 | cls, src, unres | (unchanged) | (unchanged) |
| IR-OPS-005 | RD-C05 | cls, src, unres | (unchanged) | (unchanged) |
| IR-PAY-003 | RD-E15 | src, unres | (unchanged) | (unchanged) |
| IR-TG-004 | RD-B11 | cls, src, unres | (unchanged) | (unchanged) |
| IR-TG-005 | RD-B01 | auth, avail, cls, data, fail, prio, sec, st, unres | Let sellers sign in to the web dashboard with Telegram. | Superseded by RD-B01: sellers do not sign in with Telegram. Telegram identity is used only for seller verification (FR-ONB-002) and customer identity. |
| IR-TG-006 | RD-B11 | cls, src, unres | (unchanged) | (unchanged) |
| IR-TG-007 | RD-D07 | src | (unchanged) | (unchanged) |
| IR-VER-001 | RD-B05 | cls, src, unres | (unchanged) | (unchanged) |
| IR-VER-002 | RD-D13 | cls, name, src, st, unres | Send confirmation, login and recovery emails. | Send recovery email verification, password reset and critical account security notifications. Email is not a seller login method. |
| NFR-AVAIL-001 | RD-D05 | acc, src | (unchanged) | (unchanged) |
| NFR-AVAIL-002 | RD-D05 | acc, cls, deps, src | (unchanged) | (unchanged) |
| NFR-BDR-001 | RD-D06 | acc, cls, src | (unchanged) | (unchanged) |
| NFR-BDR-002 | RD-D06 | acc, src | (unchanged) | (unchanged) |
| NFR-BDR-003 | RD-D06 | acc, cls, src | (unchanged) | (unchanged) |
| NFR-MAINT-007 | RD-D11 | src, st | Local, staging and production SHALL be separate, with no production personal data outside production. | Local, staging and production SHALL be separate (Docker-based environments, GitHub Actions direction), each with its own credentials, database, object storage and Telegram bot configuration; production data SHALL NOT be used outside production without approved sanitization. |
| NFR-OBS-001 | RD-D12 | acc, src | (unchanged) | (unchanged) |
| NFR-OBS-007 | RD-D12 | acc, src | (unchanged) | (unchanged) |
| NFR-PERF-001 | RD-D01 | acc, cls, src | (unchanged) | (unchanged) |
| NFR-PERF-002 | RD-D01 | acc, cls, src | (unchanged) | (unchanged) |
| NFR-PERF-003 | RD-D01 | acc, cls, src | (unchanged) | (unchanged) |
| NFR-PERF-004 | RD-D01 | cls, src | (unchanged) | (unchanged) |
| NFR-PERF-006 | RD-D01 | acc, cls, src | (unchanged) | (unchanged) |
| NFR-PERF-008 | RD-C09 | acc, cls, src | (unchanged) | (unchanged) |
| NFR-PERF-009 | RD-D01 | acc, cls, src | (unchanged) | (unchanged) |
| NFR-PRIV-002 | RD-E06 | src | (unchanged) | (unchanged) |
| NFR-PRIV-004 | RD-E07 | acc, src | (unchanged) | (unchanged) |
| NFR-PRIV-005 | RD-E07 | src | (unchanged) | (unchanged) |
| NFR-PRIV-006 | RD-E08 | src | (unchanged) | (unchanged) |
| NFR-REL-004 | RD-D07 | acc, cls, src | (unchanged) | (unchanged) |
| NFR-REL-005 | RD-A02 | acc, src | (unchanged) | (unchanged) |
| NFR-SCAL-001 | RD-D02 | acc, cls, src | (unchanged) | (unchanged) |
| NFR-SCAL-003 | RD-D02 | acc, cls, deps, src | (unchanged) | (unchanged) |
| NFR-SCAL-004 | RD-D02 | acc, cls, deps, src | (unchanged) | (unchanged) |
| NFR-SCAL-005 | RD-D03 | cls, src, st | The initial architecture SHALL avoid microservices, Kubernetes and distributed infrastructure unless a measured need is documented. | The architecture SHALL be a modular monolith (preliminary direction: Java 21, Spring Boot, PostgreSQL, React and TypeScript, S3-compatible storage, Redis where justified) and SHALL NOT introduce microservices without documented need and approval. |
| NFR-SEC-001 | RD-B01 | acc, deps, src, st, title | Seller authentication SHALL resist credential guessing and SHALL store any secret credential only as a salted, slow, one-way hash. | Seller passwords SHALL be stored only as salted hashes from a slow adaptive or memory-hard algorithm, and authentication SHALL resist credential guessing. |
| NFR-SEC-003 | RD-D04 | src | (unchanged) | (unchanged) |
| NFR-SEC-004 | RD-B11 | acc, cls, deps, src | (unchanged) | (unchanged) |
| NFR-SEC-005 | RD-B03 | acc, cls, src | (unchanged) | (unchanged) |
| NFR-SEC-008 | RD-B04 | cls, deps, src | (unchanged) | (unchanged) |
| NFR-SEC-009 | RD-B11 | src | (unchanged) | (unchanged) |
| NFR-SEC-010 | RD-D08 | acc, cls, deps, src | (unchanged) | (unchanged) |
| NFR-SEC-015 | RD-B10 | acc, cls, src, st | Administrator accounts SHALL use stronger authentication than seller accounts and all administrator actions SHALL be attributable. | Administrator accounts SHALL use mandatory multi-factor authentication with authenticator application support, SHALL be individual and SHALL never be shared. |
| NFR-USE-002 | RD-D10 | acc, cls, src | (unchanged) | (unchanged) |
| NFR-USE-004 | RD-D09 | acc, cls, src | (unchanged) | (unchanged) |
| NFR-USE-006 | RD-D10 | acc, cls, deps, src, st | The Mini App SHALL work on the Telegram clients most used by pilot customers. | The Mini App SHALL work on Telegram for Android, iOS and Desktop, and the dashboards SHALL work on Chrome, Safari, Edge and Firefox. |

### 7.1 New requirements

| Requirement | Title | Decision |
|---|---|---|
| FR-AUTH-013 | Unique normalized usernames | RD-B01 |
| FR-AUTH-014 | Secure password storage | RD-B01 |
| FR-AUTH-015 | Secure password change | RD-B01, RD-B03 |
| FR-AUTH-016 | Logout from all devices | RD-B03 |
| FR-AUTH-017 | Recent re-authentication for sensitive operations | RD-B03, RD-B04, RD-F05 |
| FR-AUTH-018 | Credential abuse protection | RD-B01, RD-D08 |
| FR-AUTH-019 | Security notification emails | RD-B03, RD-B04, RD-D13 |
| FR-ONB-010 | Verification scope statement | RD-B05 |
| FR-STORE-019 | Store lifecycle states | RD-B07 |
| FR-STORE-020 | Slug redirect and non-reuse | RD-C02 |
| FR-CAT-019 | Hide product | RD-A07 |
| FR-INV-023 | Authorized correction for missing stock | RD-A04 |
| FR-INV-024 | Non-sellable returned stock | RD-A03 |
| FR-SHOP-017 | Public read-only browsing | RD-B02 |
| FR-SHOP-018 | Advanced filters and sorting | RD-C06 |
| FR-ORDER-017 | Cancel accepted order for missing stock | RD-A04 |
| FR-ORDER-018 | No silent reactivation | RD-A02 |
| FR-PAY-027 | Reconciliation escalation | RD-A02 |
| FR-PAY-028 | Late payment handling | RD-A02 |
| FR-PAY-029 | Payment instruction snapshot | RD-B04 |
| FR-PAY-030 | Payment mismatch reconciliation | RD-A02, RD-F01 |
| FR-PAY-031 | Suspicious payment configuration handling | RD-B04, RD-F02 |
| FR-FUL-016 | Out for delivery | RD-A03 |
| FR-FUL-017 | Redelivery with customer agreement | RD-A03, RD-F03 |
| FR-FUL-018 | Returned undelivered goods | RD-A03 |
| FR-RET-019 | Refund acknowledgment and initiation targets | RD-A10 |
| FR-RET-020 | Refund failure and escalation | RD-A10 |
| FR-NOTIF-023 | Durable notification events | RD-D07 |
| FR-ADMIN-015 | Administrator re-authentication | RD-B10 |
| FR-ADMIN-016 | Support-purpose customer data access | RD-B10, RD-E06 |
| FR-ADMIN-017 | Audited platform limit exceptions | RD-E02 |
| FR-ADMIN-018 | Moderation actions | RD-E09 |
| FR-ADMIN-019 | Security lockdown resolution | RD-B06 |
| FR-GOV-008 | Legal holds | RD-E07 |
| FR-GOV-009 | Release gate records | RD-E14 |
| FR-DATA-016 | Payment and refund record export | RD-E08 |
| FR-DATA-017 | Sales report export | RD-E08 |
| NFR-SEC-016 | Isolation across supporting components | RD-D04 |
| NFR-SEC-017 | Row-Level Security evaluation | RD-D04 |
| NFR-SEC-018 | Session and token protection for password reset | RD-B01 |
| NFR-BDR-006 | Post-recovery reconciliation | RD-D06 |
| NFR-OBS-008 | Health endpoints and correlation | RD-D12 |
| NFR-MAINT-008 | Release approval and rollback | RD-D11 |
| IR-PAY-005 | Payment account ownership verification | RD-B04 |
| IR-OPS-006 | Hosting provider | RD-D11, RD-E15 |
| IR-OPS-007 | Build and release pipeline | RD-D11 |
| DR-034 | Seller sessions and credentials | RD-B01, RD-B03, RD-B10 |
| DR-035 | Store slug history | RD-C02 |
| DR-036 | Legal holds | RD-E07 |

### 7.2 Affected workflows

*Corrected in TASK-004 (audit finding M3):* the original TASK-003 text claimed that every changed or new requirement was referenced by a workflow. The audit found 24 changed or new functional requirements without a workflow reference. TASK-004 added workflows WF-13 to WF-15; remaining requirements without a workflow reference are listed with a justification in the [Traceability Matrix §9.2](REQUIREMENTS_TRACEABILITY_MATRIX.md#92-functional-requirements-without-a-workflow-reference).

## 8. TASK-004 changes

### 8.1 Audit finding M2 — rules reconciled with Checkpoint F

| Location | TASK-003 rule (not approved) | Resolution |
|---|---|---|
| FR-PAY-030 | Customer pays the difference or order cancelled | RD-F01: hold for manual reconciliation (new payment state Mismatch reconciliation); verified balance payment or refund; never automatic |
| FR-PAY-031 | New orders show no payment instructions while held | RD-F02: only the affected online methods are disabled; cash methods stay available if eligible |
| FR-FUL-017, SM-06 | Redelivery attempts | RD-F03: redelivery with recorded customer agreement and attempt history; no limits invented |
| FR-GOV-005 | Only administrators flag test orders | RD-F04: sellers create isolated test orders in their own stores; administrators audit; mechanism proposed for PROMPT-005 (OI-048). Superseded TASK-003 rule. |
| FR-AUTH-017 | List of sensitive operations | RD-F05 list approved; store closure kept as a proposed addition |
| SM-02 | Closing → Published, Suspended → Paused, Draft → Closing | RD-F06 approves all three; closure-cancellation eligibility is a policy dependency (OI-047) |
| SM-08 | Withdrawn by system | RD-F07 approves system withdrawal with reason, audit, notification and history; candidate conditions need owner confirmation (OD-025) |
| SM-10 | Closed when no dispute within window | RD-F08: completion separate from dispute closure; window duration is a policy dependency (OI-046) |

### 8.2 Requirement change log (v1.1.0 → v1.2.0)

| Requirement | Decision or finding | Changed fields | Previous statement | New statement |
|---|---|---|---|---|
| FR-ADMIN-005 | RD-F06 | bd, st | The system SHALL let administrators suspend and reinstate a store with a recorded reason, and SHALL notify the owner. | The system SHALL let administrators suspend a store and restore it to Published or, under RD-F06, to Paused, each with a recorded reason, and SHALL notify the owner. |
| FR-ANLY-001 | RD-F04 | bd | (unchanged) | (unchanged) |
| FR-AUTH-017 | RD-F05 | bd, beh, st | The system SHALL require the seller to re-enter the password within a recent window before changing password, recovery email or payment configuration, requesting ownership transfer or closing a store. | The system SHALL require recent re-authentication before password changes, recovery email changes, payment account changes, store ownership changes and other high-risk security changes. |
| FR-FUL-017 | RD-F03 | ac, bd, beh, st, title | The system SHALL let the owner record customer refusal as a delivery failure reason and SHALL let the owner arrange one or more further delivery attempts before the goods are returned. | The system SHALL let the owner arrange a redelivery after a failed delivery only after recording the customer's agreement, and SHALL record every delivery attempt. |
| FR-GOV-005 | RD-F04 | ac, actor, auth, bd, beh, cls, st, title | The system SHALL allow orders to be flagged as test orders and SHALL exclude them from KPIs and analytics. | The system SHALL let a store owner create test orders only for stores they own, SHALL mark them visibly as test orders, and SHALL exclude them from real sales, analytics and KPIs. |
| FR-PAY-005 | RD-F02 | bd | (unchanged) | (unchanged) |
| FR-PAY-009 | Audit M1 | terminology | (unchanged) | (unchanged) |
| FR-PAY-010 | Audit M1 | terminology | (unchanged) | (unchanged) |
| FR-PAY-011 | Audit M1 | terminology | (unchanged) | (unchanged) |
| FR-PAY-012 | Audit M1 | terminology | (unchanged) | (unchanged) |
| FR-PAY-016 | Audit M1 | terminology | (unchanged) | (unchanged) |
| FR-PAY-030 | RD-F01 | ac, bd, beh, st, title, val | The system SHALL let the owner record that a payment was received with an incorrect amount, incorrect currency or to an incorrect recipient, and SHALL keep the order blocked from fulfillment until the mismatch is resolved. | The system SHALL let the owner record that a payment was received with an incorrect amount, incorrect currency or to an incorrect recipient, SHALL hold the order for manual reconciliation, and SHALL NOT accept the mismatched payment automatically. |
| FR-PAY-031 | RD-F02 | ac, auth, bd, beh, st, title | The system SHALL let administrators review flagged payment configuration changes and hold, confirm or revert them with a recorded reason. | The system SHALL temporarily disable the affected online payment methods of a store when a payment configuration change is flagged as suspicious, until the change is verified, while keeping cash on delivery and cash on pickup available if otherwise eligible. |
| FR-RET-014 | RD-F08 | bd, st | The system SHALL track each refund obligation through Required, Acknowledged, Initiated, Completed, Failed, Disputed, Escalated and Closed, and SHALL prevent duplicate recording of the same refund. | The system SHALL track each refund obligation through Required, Acknowledged, Initiated, Completed, Failed, Disputed, Escalated and Closed, SHALL keep refund completion separate from dispute closure, and SHALL prevent duplicate recording of the same refund. |
| FR-STORE-014 | RD-F06 | bd, beh | (unchanged) | (unchanged) |

### 8.3 New requirements in TASK-004

| Requirement | Title | Decision |
|---|---|---|
| FR-STORE-021 | Cancel store closure | RD-F06 |
| FR-STORE-022 | Controlled closure of Draft stores | RD-F06 |
| FR-RET-021 | System withdrawal of cancellation requests | RD-F07 |
| FR-RET-022 | Dispute closure separate from refund completion | RD-F08 |
| FR-ORDER-019 | Test order visibility | RD-F04 |

### 8.4 Corrected statistics (audit findings L4 and L5)

The repository records were correct; the TASK-003 final report misstated some figures. Corrected values:

| Item | TASK-003 report stated | Correct value |
|---|---|---|
| Review decision statuses (60) | 48 Approved, 11 conditional, 1 modification | 46 Approved, 13 Approved conditionally, 1 Approved with modification |
| The 32 proposed requirements | "30 approved / 2 conditional", then "28 / 4" | 29 Derived, 3 Conditional (FR-DATA-010, NFR-SCAL-003, NFR-SCAL-004) |
| New documents in TASK-003 | PROMPT-003.1 cited 22 | 23 (4 requirement documents and 19 workflow documents) |

The TASK-003 report itself is kept unchanged as historical evidence.

### 8.5 Audit independence (finding L6)

PROMPT-003.1 was a self-audit performed with scripts written by the same author as TASK-003; it was not fully independent. TASK-004 validation is also self-validation and is not an independent external audit.

## 9. TASK-005 changes

### 9.1 Disposition of open items (Checkpoint G)

| Item | Disposition | Decision | Affected requirements | Affected workflows and state machines |
|---|---|---|---|---|
| OD-022 | Resolved | RD-G01 | FR-FUL-008, FR-FUL-009, FR-FUL-019 (new) | WF-08 E3; SM-04, SM-06 |
| OD-023 | Resolved | RD-G02 | FR-FUL-007, FR-RET-002, FR-RET-003 | WF-08, WF-09; SM-06, SM-08 |
| OD-024 | Resolved | RD-G03 | FR-RET-009, FR-RET-012, FR-RET-013, FR-CHK-014 | WF-09; SM-10 |
| OD-025 | Open — conditional | RD-G04 | FR-RET-021 | WF-09 A4; SM-08 |
| VF-09 | Resolved | RD-G05 | — | — |
| VF-11 | Resolved | RD-G06 | FR-ORDER-005, FR-ORDER-006, FR-AUTH-010 | WF-06, WF-11; SM-04 |
| VF-12 | Resolved | RD-G07 | FR-STORE-002, FR-CAT-007 | WF-02, WF-03 |
| VF-13 to VF-15 | Resolved with OD-022 to OD-024 | RD-G01 to RD-G03 | as above | as above |
| VF-16 | Resolved | RD-G08 | FR-AUTH-007, NFR-SEC-005 | WF-13 |
| VF-17 | Resolved | RD-G09 | FR-PAY-015, FR-PAY-027, FR-PAY-030 | WF-07; SM-05, SM-07 |
| VF-18 | Resolved | RD-G10 | FR-AUTH-017, FR-STORE-014 | WF-02, WF-13; SM-02 |

### 9.2 Requirement change log (v1.2.0 → v1.3.0)

Field codes as in §7: bd = source decisions, beh = expected behavior, br = business rules, st = statement.

| Requirement | Decision | Changed fields | Change |
|---|---|---|---|
| FR-AUTH-007 | RD-G08 | bd, br, beh | Idle lock applies during remembered login; unlock requires password re-entry |
| FR-AUTH-010 | RD-G06 | bd, beh | Restricted seller may reject but not accept pending orders |
| FR-AUTH-017 | RD-G10 | bd, beh | Store closure is an approved sensitive operation (was proposed) |
| FR-STORE-002 | RD-G07 | bd, br, beh | Closed stores excluded (was proposed); recheck before any return to a counted state |
| FR-CAT-007 | RD-G07 | bd, beh | Archived products excluded (was proposed); recheck before reactivation |
| FR-STORE-014 | RD-G10 | bd, br, beh | Recent re-authentication, explicit confirmation and audit for closure |
| FR-ORDER-005 | RD-G06 | bd, br, beh | Accept refused for Restricted or locked-down sellers |
| FR-FUL-007 | RD-G02 | bd, br, beh | Dispatch refused while a cancellation request is Submitted |
| FR-FUL-008 | RD-G01 | bd, beh | Records ready time and the collection deadline |
| FR-RET-009 | RD-G03 | bd, br, beh | Policy states delivery-fee refund treatment; versioned and snapshotted |
| FR-RET-013 | RD-G03 | beh | Refund breakdown; per-component limits |
| FR-PAY-030 | RD-G09 | bd, br, beh | Ordinary deadline does not expire a mismatch; 24-hour window and escalation apply |
| FR-PAY-027 | RD-G09 | beh | Escalation covers unresolved mismatch cases |
| FR-RET-021 | RD-G04 | bd, beh | Mechanism designed and disabled until OD-025 approval; candidate discrepancy OI-049 |

### 9.3 New requirements in TASK-005

| Requirement | Decision | Summary |
|---|---|---|
| FR-FUL-019 | RD-G01 | Pickup collection period and seller cancellation of uncollected pickup orders |

### 9.4 New business rules

BR-B016 (RD-G06), BR-B017 (RD-G08), BR-B018 (RD-G10), BR-D026 (RD-G01), BR-D027 (RD-G02), BR-D028 (RD-G03), BR-D029 (RD-G09), BR-E013 (RD-G07). Each restates approved Checkpoint G wording; none adds policy.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial resolution matrix and change log. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
| 1.2.0 | 2026-12-17 | TASK-005 | §9 Checkpoint G dispositions and requirement change log. |
