# TeleCart — Data Requirements

| Attribute | Value |
|---|---|
| Document ID | DRD-001 |
| Version | 1.2.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Define conceptual information domains, ownership, sensitivity, lifecycle and integrity rules. |
| Scope | Conceptual only. No SQL, migrations, physical ERDs, column types, ORM entities or index strategies (architecture phase). |
| Related documents | [Functional Requirements](FUNCTIONAL_REQUIREMENTS.md), [Non-Functional Requirements](NON_FUNCTIONAL_REQUIREMENTS.md), [Business Policies §15](../00-discovery/BUSINESS_POLICIES.md#15-customer-data-policy), [Risks and Assumptions](../00-discovery/RISKS_AND_ASSUMPTIONS.md) |
| Relevant decisions | B3, B14, B15, C2.1–C2.4, D1.7, D2.6, E3.4, E3.5 |

---

## 1. Principles

1. **Tenant ownership.** Every store-owned record belongs to exactly one store. Platform-level records (identities, verification, audit, settings) are owned by TeleCart.
2. **Minimization.** Each personal data element has a stated purpose (NFR-PRIV-001).
3. **History is append-only.** Transactions, movements and audit events are never rewritten (DR-032).
4. **Retention is pending.** Retention periods are not yet approved (OI-008); values marked *proposed* are not decisions.

## 2. Sensitivity classification

| Class | Meaning | Examples |
|---|---|---|
| Public | Intended for any storefront visitor | Store branding, active products, prices, delivery zones, return policy |
| Private business | Seller's confidential business information | Cost prices, exact stock (when hidden), analytics, draft products |
| PII | Personal information about an identifiable person | Telegram IDs, names, phone numbers, addresses, map pins |
| Sensitive payment-related | Payment details and evidence | Seller bank/KHQR details, payment evidence, verification and refund records |
| Confidential — verification | Seller verification evidence and decisions | Verified phone, review decisions |
| Operational | Platform operation data | Notification logs, settings, entitlements |
| Audit | Accountability records | Audit events, status transitions |

## 3. Access summary by class

| Class | Customer | Store owner | Platform administrator |
|---|---|---|---|
| Public | Read (published stores) | Read/write own store | Read |
| Private business | — | Own stores | Read when needed for a function (audited) |
| PII | Own data | Own stores' customers, minimized | Case-based, audited |
| Sensitive payment-related | Own orders | Own stores | Complaint handling, audited |
| Confidential — verification | — | Own status and reason | Read/write |
| Operational | — | Own store's notification outcomes (proposed) | Read/write |
| Audit | — | Own store events (proposed) | Read |

## 4. Information domains


### DR-001 — User identities

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | PII | TeleCart (platform) | Platform-level, not store-owned | B1, B2, B15, RD-B01 |

- **Business purpose:** Identify each person or system user across roles.
- **Conceptual information:** Internal user ID; role(s); creation time; status. Customers: validated Telegram user ID and display name. Sellers: username (normalized) and verified Telegram identity (verification only).
- **Authorized actors:** System; platform administrators (restricted)
- **Lifecycle:** Created at first validated use; suspended; deleted/anonymized per policy
- **Retention considerations:** Pending OI-008 and legal review
- **Integrity rules:** One Telegram user ID per seller account and one per customer identity

### DR-002 — Seller accounts

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | PII | TeleCart; seller is data subject | Platform-level; owns stores | A6, B1, B3, B5, RD-B01, RD-B06 |

- **Business purpose:** Manage seller authentication, verification and store ownership.
- **Conceptual information:** Seller ID; normalized username; password hash (never the password); verified recovery email; verified phone; verified Telegram user ID (verification only); verification status; account restriction status (Active, Restricted, Security lockdown, Deactivated) and reasons; language; created/updated times
- **Authorized actors:** Seller (own); platform administrators
- **Lifecycle:** Registered → verified → active; suspended; closed
- **Retention considerations:** Pending OI-008 and legal review
- **Integrity rules:** Email and Telegram ID unique per seller account

### DR-003 — Customer accounts and store customer records

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | PII | TeleCart; customer is data subject | Platform identity is platform-level; store customer records are owned by one store each | B2, B15, E3.2, E3.5 |

- **Business purpose:** Identify customers platform-wide and hold store-specific relationship data.
- **Conceptual information:** Customer ID; Telegram user ID; display name; language; per-store record: store ID, saved phone numbers, saved addresses, first/last order dates
- **Authorized actors:** Customer (own); store owner (own store's records only); administrators (audited)
- **Lifecycle:** Created on first use; store record on first order; anonymized per policy
- **Retention considerations:** Pending OI-008 and legal review
- **Integrity rules:** A store record belongs to exactly one store; no field derived from other stores

### DR-004 — Verification records

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Confidential — verification | TeleCart | Platform-level | B3, B4 |

- **Business purpose:** Record seller verification evidence and decisions.
- **Conceptual information:** Seller ID; phone verification result and time; Telegram verification result and time; submission time; decision; decided by; reason
- **Authorized actors:** Seller (own status and reason); platform administrators
- **Lifecycle:** Submitted → decided; history retained
- **Retention considerations:** Pending OI-008 and legal review
- **Integrity rules:** Every decision references an administrator and time

### DR-005 — Stores

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Public (name, slug, branding) / Private (status reasons) | Store owner (business data); TeleCart (platform record) | Tenant root | B5, B9, B13, RD-B07, RD-C02 |

- **Business purpose:** Represent each tenant store and its lifecycle.
- **Conceptual information:** Store ID (immutable); owner seller ID; name; current slug; status (Draft, Published, Paused, Suspended, Closing, Closed); suspension reason; created/published/closed times
- **Authorized actors:** Owner; administrators; customers (public fields of published stores)
- **Lifecycle:** Draft → Published → Paused / Suspended → Closing → Closed (STATE_MACHINES SM-02)
- **Retention considerations:** Retained after closure per OI-008
- **Integrity rules:** Exactly one owner; slug unique

### DR-006 — Store configuration

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Public (branding, contact, policy) / Private (settings) | Store owner | Store | B8, C3.2, D1.5, D2.4, D2.5 |

- **Business purpose:** Hold store-level settings.
- **Conceptual information:** Primary currency; deadlines; visibility settings; low-stock default; enabled payment and fulfillment methods; contact details; return policy; branding (logo, banner, colors, description)
- **Authorized actors:** Owner; customers (public parts)
- **Lifecycle:** Changed by owner; changes to sensitive settings audited
- **Retention considerations:** Life of store
- **Integrity rules:** Deadlines within platform bounds

### DR-007 — Categories

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Public | Store owner | Store | C1.1 |

- **Business purpose:** Organize a store's catalog.
- **Conceptual information:** Category ID; store ID; parent; names (km/en); order
- **Authorized actors:** Owner; customers
- **Lifecycle:** Created, renamed, deleted
- **Retention considerations:** Life of store
- **Integrity rules:** Names unique among siblings; depth ≤ 2 (proposed)

### DR-008 — Products

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Public (active) / Private (draft, admin reason) | Store owner | Store | C1.2, C3.6, C3.7, RD-A07, RD-E09 |

- **Business purpose:** Describe sellable products.
- **Conceptual information:** Product ID; store ID; type (simple/variable); names and descriptions (km/en); categories; lifecycle state (Draft, Active, Hidden, Archived); moderation reason
- **Authorized actors:** Owner; customers (active products); administrators
- **Lifecycle:** Draft → Active ↔ Hidden → Archived; deletion only of unused drafts (SM-03)
- **Retention considerations:** Archived kept with history
- **Integrity rules:** Every sellable product has ≥ 1 SKU

### DR-009 — Attributes and templates

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Public | Store owner (attributes); TeleCart (templates) | Store (attributes); platform (templates) | C1.3 |

- **Business purpose:** Define variant dimensions.
- **Conceptual information:** Attribute ID; product ID; name (km/en); values (km/en); template ID
- **Authorized actors:** Owner; customers
- **Lifecycle:** Created with product
- **Retention considerations:** Life of product
- **Integrity rules:** Names unique within product

### DR-010 — Variants and SKUs

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Public (price, options) / Private business (cost price) | Store owner | Store | C1.2, C2.1, C2.2, C3.1, C3.3 |

- **Business purpose:** Define sellable units.
- **Conceptual information:** SKU ID; product ID; attribute value combination; SKU code; price override; enabled flag; low-stock threshold; cost price (private)
- **Authorized actors:** Owner; customers (non-private fields)
- **Lifecycle:** Created, enabled/disabled, archived with product
- **Retention considerations:** Kept with history
- **Integrity rules:** SKU code unique within store; ≤ variant limit

### DR-011 — Product images

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Public | Store owner | Store | C1.4, E2.4, B8 |

- **Business purpose:** Store product, variant and branding images.
- **Conceptual information:** Image ID; owner object (product, variant, store logo/banner); order; processed file reference; dimensions
- **Authorized actors:** Owner; customers
- **Lifecycle:** Uploaded → processed → removed
- **Retention considerations:** Removed when detached (proposed)
- **Integrity rules:** ≤ image limit per product

### DR-012 — Inventory balances

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Private business (exact numbers) / Public (availability state) | Store owner | Store | C2.1, C2.3, C2.6 |

- **Business purpose:** Current stock per SKU.
- **Conceptual information:** SKU ID; on-hand; reserved; available (derived)
- **Authorized actors:** Owner; customers (per visibility setting)
- **Lifecycle:** Updated only by movements
- **Retention considerations:** Current state
- **Integrity rules:** Available = on-hand − reserved ≥ 0; equals movement history

### DR-013 — Inventory reservations

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Private business | Store owner | Store | C2.3, C2.4, RD-A02 |

- **Business purpose:** Stock committed to open orders.
- **Conceptual information:** Reservation ID; order line ID; SKU ID; quantity; status (Active, Reconciliation hold, Released, Consumed); times
- **Authorized actors:** Owner; system
- **Lifecycle:** Active → Reconciliation hold → Released or Consumed, each exactly once (SM-07)
- **Retention considerations:** With order
- **Integrity rules:** At most one active reservation per order line

### DR-014 — Inventory movements

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Private business; audit | Store owner | Store | C2.8, B14 |

- **Business purpose:** Immutable stock history.
- **Conceptual information:** Movement ID; SKU ID; type; quantity change; resulting on-hand and reserved; reason; actor; time; related order/return; batch reference
- **Authorized actors:** Owner; administrators
- **Lifecycle:** Append-only
- **Retention considerations:** OI-008 (proposed: life of store)
- **Integrity rules:** Never edited or deleted

### DR-015 — Shopping carts

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | PII-linked (low) | Customer | Store | D1.1, D1.2 |

- **Business purpose:** Customer's in-progress selection per store.
- **Conceptual information:** Cart ID; customer ID; store ID; lines (SKU ID, quantity, added time)
- **Authorized actors:** Customer only
- **Lifecycle:** Created → updated → converted or expired
- **Retention considerations:** Proposed 90 days inactivity (OI-008)
- **Integrity rules:** One cart per customer per store; lines from same store only

### DR-016 — Orders

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | PII; private business | Store owner and customer (shared); TeleCart (record keeper) | Store | D1.3, D1.7, RD-B04, RD-A01, RD-A02 |

- **Business purpose:** Commercial agreement between customer and store.
- **Conceptual information:** Order ID; reference; store ID; customer ID; contact phone; fulfillment method; address, map pin, instructions; zone and fee; payment method; payment instruction snapshot; currency; totals; order, payment and fulfillment states; deadlines; test flag; legal hold flag; times
- **Authorized actors:** Customer (own); owner (own store); administrators (audited, case-based)
- **Lifecycle:** Pending → confirmed/rejected/cancelled/expired → completed
- **Retention considerations:** OI-008 and legal requirements
- **Integrity rules:** Belongs to exactly one store; snapshot fields immutable

### DR-017 — Order item snapshots

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Private business | Store owner and customer | Store | BR-C008, BR-D005 |

- **Business purpose:** Preserve what was sold at what price.
- **Conceptual information:** Line ID; order ID; product name; variant description; SKU code; quantity; unit price; discount; line total
- **Authorized actors:** Customer (own); owner
- **Lifecycle:** Immutable after submission
- **Retention considerations:** With order
- **Integrity rules:** Never modified

### DR-018 — Payment configurations

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Sensitive payment-related | Store owner | Store | D2.1, D2.4, BR-B010 |

- **Business purpose:** Seller payment details shown to customers.
- **Conceptual information:** Enabled methods; KHQR image reference and account name; bank name, account name, account number; change history
- **Authorized actors:** Owner; customers (shown on their confirmed orders); administrators (audited)
- **Lifecycle:** Changed with additional control; history kept
- **Retention considerations:** Life of store; history per OI-008
- **Integrity rules:** No banking credentials stored

### DR-019 — Payment submissions

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Sensitive payment-related; PII | Customer (evidence); store owner (review) | Store | D2.6 |

- **Business purpose:** Customer payment evidence.
- **Conceptual information:** Submission ID; order ID; evidence file reference; transaction reference; submitted time
- **Authorized actors:** Submitting customer; owner; administrators for complaints (audited)
- **Lifecycle:** Submitted → reviewed
- **Retention considerations:** OI-008 (proposed: life of order record)
- **Integrity rules:** Private storage only

### DR-020 — Payment verification and reconciliation records

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Sensitive payment-related; audit | Store owner | Store | D2.3, D2.5, D2.6, RD-A02, RD-A05 |

- **Business purpose:** Seller's decisions about payments.
- **Conceptual information:** Order ID; decision; checklist answers; reference; reconciliation case (opened, window end, escalation, outcome); mismatch type (amount, currency, recipient); amounts; cash collected with actor, amount, currency and time; late payment records
- **Authorized actors:** Owner; customer (outcome); administrators
- **Lifecycle:** Append-only decisions
- **Retention considerations:** With order
- **Integrity rules:** Each order verified at most once; reused references flagged

### DR-021 — Delivery zones and pickup location

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Public | Store owner | Store | D3.2, D3.5, D3.7 |

- **Business purpose:** Fulfillment configuration.
- **Conceptual information:** Zones (name, fee, estimate); pickup location (address, map pin, hours, instructions)
- **Authorized actors:** Owner; customers
- **Lifecycle:** Changed by owner; orders keep snapshot
- **Retention considerations:** Life of store
- **Integrity rules:** Exactly one pickup location when pickup enabled

### DR-022 — Fulfillment records

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Private business | Store owner | Store | D3.4, D3.6, RD-A03 |

- **Business purpose:** Track goods movement for an order.
- **Conceptual information:** Order ID; fulfillment status history (Not started, Preparing, Dispatched, Out for delivery, Delivered, Delivery failed, Returned to seller, Ready for pickup, Collected, Cancelled); attempts; failure reasons (failed delivery, customer refusal); times; actor
- **Authorized actors:** Owner; customer (status)
- **Lifecycle:** Per transitions
- **Retention considerations:** With order
- **Integrity rules:** Dispatch/collection only with verified online payment or cash method

### DR-023 — Cancellation requests

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Private business | Customer and store owner | Store | D4.1, D4.2 |

- **Business purpose:** Customer cancellation after confirmation.
- **Conceptual information:** Request ID; order ID; reason; status; decision reason; times
- **Authorized actors:** Customer (own); owner
- **Lifecycle:** Submitted → approved/declined
- **Retention considerations:** With order
- **Integrity rules:** One open request per order

### DR-024 — Return requests

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Private business; PII (photos may contain) | Customer and store owner | Store | D4.3, D4.4, D4.6 |

- **Business purpose:** Customer returns and inspections.
- **Conceptual information:** Request ID; order ID; items and quantities; reason; photos; status; inspection outcome per item; times
- **Authorized actors:** Customer (own); owner
- **Lifecycle:** Submitted → approved/declined → received → inspected
- **Retention considerations:** With order
- **Integrity rules:** Returned quantity ≤ delivered quantity

### DR-025 — Refund records

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Sensitive payment-related | Store owner | Store | D4.5, RD-A10 |

- **Business purpose:** Seller-made refunds tracked by TeleCart.
- **Conceptual information:** Refund ID; order ID; obligation amount; recorded amount; method; date; reference; status (Required, Acknowledged, Initiated, Completed, Failed, Disputed, Escalated, Closed); target dates
- **Authorized actors:** Owner; customer (own); administrators
- **Lifecycle:** Required → recorded → acknowledged/disputed
- **Retention considerations:** With order
- **Integrity rules:** Total refunds ≤ amount received

### DR-026 — Notifications and delivery logs

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Operational | TeleCart | Store (seller notifications) / platform | D5.1, D5.2, D5.5 |

- **Business purpose:** Notification queue and outcomes.
- **Conceptual information:** Notification ID; recipient type; store ID; event; language; attempts; outcome; error class; times
- **Authorized actors:** System; administrators; owner (own store outcomes)
- **Lifecycle:** Queued → delivered/failed
- **Retention considerations:** Proposed 90 days (OI-008)
- **Integrity rules:** At most one delivery per event and recipient

### DR-027 — Audit events

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Audit; may contain PII | TeleCart | Platform (tagged with store) | B14 |

- **Business purpose:** Accountability for sensitive operations.
- **Conceptual information:** Event ID; actor and role; store; action; target; previous/new values; channel; time; case reference
- **Authorized actors:** Platform administrators; owner (own store, proposed)
- **Lifecycle:** Append-only
- **Retention considerations:** Provisional 12 months for security and audit records (RD-E07), pending legal review (OI-008)
- **Integrity rules:** Immutable

### DR-028 — Platform settings

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Operational | TeleCart | Platform | E2.1–E2.5, FR-GOV-007 |

- **Business purpose:** Limits, bounds and gate status.
- **Conceptual information:** Limits; deadline bounds; rate limits; safety gate checklist and evidence; feature flags
- **Authorized actors:** Platform administrators
- **Lifecycle:** Changed with audit
- **Retention considerations:** Current plus history
- **Integrity rules:** Values within allowed ranges

### DR-029 — Feature entitlements

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P1 | Derived | Operational | TeleCart | Platform | E1.4, E1.5, RD-E01, RD-E02 |

- **Business purpose:** Plan readiness without billing.
- **Conceptual information:** Entitlement set ID; features; limits; seller assignment
- **Authorized actors:** System; administrators
- **Lifecycle:** Defined; assigned
- **Retention considerations:** Current plus history
- **Integrity rules:** Every seller resolves to exactly one entitlement set

### DR-030 — Complaints and support cases

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | PII; confidential operational | TeleCart | Platform (linked to store) | D4.7 |

- **Business purpose:** Track complaints and support handling.
- **Conceptual information:** Case ID; complainant; channel; linked store/order/listing; category; description; status; actions; times
- **Authorized actors:** Platform administrators; complainant (own case status)
- **Lifecycle:** Open → in progress → resolved/rejected
- **Retention considerations:** Pending OI-008 and legal review
- **Integrity rules:** Every administrator data access during a case references the case

### DR-034 — Seller sessions and credentials

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Confidential — security | TeleCart | Platform-level | B1, RD-B01, RD-B03, RD-B10 |

- **Business purpose:** Authenticate sellers and administrators securely.
- **Conceptual information:** Session ID; account; device label; created, last activity, expiry; revoked flag and reason; password reset and verification tokens (hashed); administrator MFA enrolment
- **Authorized actors:** System only
- **Lifecycle:** Created at login; revoked or expired
- **Retention considerations:** Expired sessions removed (proposed 30 days)
- **Integrity rules:** Revoked sessions never authorize requests

### DR-035 — Store slug history

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Public | TeleCart | Store | B9, RD-C02 |

- **Business purpose:** Redirect and protect previously published slugs.
- **Conceptual information:** Slug; store ID; valid from/to; redirect end date
- **Authorized actors:** System; owner
- **Lifecycle:** Created on slug change
- **Retention considerations:** Permanent (slugs never reused)
- **Integrity rules:** A slug belongs to at most one store forever

### DR-036 — Legal holds

| Priority | Classification | Sensitivity | Data ownership | Tenant ownership | Source decisions |
|---|---|---|---|---|---|
| P0 | Derived | Audit | TeleCart | Platform (tagged with store) | E3.4, RD-E07 |

- **Business purpose:** Preserve records needed for disputes or legal requests.
- **Conceptual information:** Hold ID; target records; reason; placed by; placed/lifted times
- **Authorized actors:** Platform administrators
- **Lifecycle:** Placed → lifted
- **Retention considerations:** Life of hold plus audit retention
- **Integrity rules:** Held records are excluded from deletion

## 5. Cross-cutting data requirements

### DR-031 — Monetary amounts and currency

| Priority | Classification | Source | Dependencies |
|---|---|---|---|
| P0 | Derived | C3.2, BR-E011, RD-C05 | — |

All monetary amounts SHALL be stored as exact decimal values (never binary floating point) together with their currency code. USD amounts use 2 decimal places and KHR amounts use whole riel (RD-C05). Totals SHALL be computed from stored line values using one documented rounding rule per currency. Historical amounts are immutable.

### DR-032 — Historical data preservation

| Priority | Classification | Source | Dependencies |
|---|---|---|---|
| P0 | Derived | D1.7, B14, BR-C008, BR-D005, BR-C015 | OI-008 |

Order snapshots, order item snapshots, payment and refund records, inventory movements, status transitions and audit events SHALL be preserved unchanged for their retention period. Corrections SHALL be recorded as new entries; product, price, zone or store changes SHALL NOT alter historical records.

### DR-033 — Time recording

| Priority | Classification | Source | Dependencies |
|---|---|---|---|
| P0 | Technical recommendation | D1.5, D2.5, RD-C10 | — |

All timestamps SHALL be recorded in UTC with at least millisecond precision (proposed technical detail) so that events can be ordered, and displayed in Cambodia local time using the Asia/Phnom_Penh time zone identifier (FR-LOC-006).

## 6. Personal and sensitive data inventory

| Category | Domains |
|---|---|
| Personally identifiable information | DR-001, DR-002, DR-003, DR-015 (linked), DR-016, DR-019, DR-024, DR-027, DR-030 |
| Sensitive payment-related information | DR-018, DR-019, DR-020, DR-025 |
| Public storefront information | DR-005 (public fields), DR-006 (public parts), DR-007, DR-008 (active), DR-009, DR-010 (public fields), DR-011, DR-021 |
| Private seller business information | DR-010 (cost price), DR-012, DR-013, DR-014, DR-017, DR-022, DR-023 |
| Operational information | DR-026, DR-028, DR-029 |
| Audit information | DR-014, DR-020, DR-027 |
| Confidential verification information | DR-004 |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-002 | Initial draft. |
| 1.1.0 | 2026-12-17 | TASK-003 | Updated for the 60 approved review decisions RD-A01 to RD-E15; changes listed in the [Review Resolution Matrix](REVIEW_RESOLUTION_MATRIX.md). |
| 1.2.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions RD-F01 to RD-F08 and audit remediation (PROMPT-003.1); changes listed in the [Review Resolution Matrix §8](REVIEW_RESOLUTION_MATRIX.md#8-task-004-changes). |
