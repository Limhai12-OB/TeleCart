# TeleCart — Data Dictionary

| Attribute | Value |
|---|---|
| Document ID | TD-012 |
| Version | 1.1.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Define material data fields and canonical terminology consistently across requirements, state machines, database, API and UI. |
| Related documents | [Data Requirements](../01-requirements/DATA_REQUIREMENTS.md), [State Machines](../02-workflows/STATE_MACHINES.md), [Database Schema Specification](DATABASE_SCHEMA_SPECIFICATION.md), [OpenAPI contract](contracts/telecart-api-v1.openapi.yaml), [Interaction and State Patterns](../03-product-design/INTERACTION_AND_STATE_PATTERNS.md) |
| Source references | PROMPT-005 §20 |

---

## 1. Canonical state terminology

One name per state. The database and API use the upper-snake form of the canonical name; UI labels come from the state presentation map. **No synonyms** (for example never "paid" for *Verified*, never "shipped" for *Dispatched*).

| Dimension | Canonical names (State Machines) | DB/API code |
|---|---|---|
| Seller verification (SM-01) | Not submitted, Pending review, Approved, Rejected, Revoked | `NOT_SUBMITTED`, `PENDING_REVIEW`, `APPROVED`, `REJECTED`, `REVOKED` |
| Seller restriction (SM-01b) | Active, Restricted, Security lockdown, Deactivated | `ACTIVE`, `RESTRICTED`, `SECURITY_LOCKDOWN`, `DEACTIVATED` |
| Store (SM-02) | Draft, Published, Paused, Suspended, Closing, Closed | `DRAFT` … `CLOSED` |
| Product (SM-03) | Draft, Active, Hidden, Archived | `DRAFT`, `ACTIVE`, `HIDDEN`, `ARCHIVED` |
| Order (SM-04) | Pending confirmation, Confirmed, Completed, Rejected, Expired, Cancelled | `PENDING_CONFIRMATION` … `CANCELLED` |
| Payment (SM-05) | Unpaid, Awaiting payment, Pending verification, Verification failed, Mismatch reconciliation, Reconciliation required, Reconciliation escalated, Verified, Cash due, Cash collected, Refund pending, Partially refunded, Refunded, Expired, Void | `UNPAID` … `VOID` |
| Fulfillment (SM-06) | Not started, Preparing, Dispatched, Out for delivery, Delivered, Delivery failed, Returned to seller, Ready for pickup, Collected, Cancelled | `NOT_STARTED` … `CANCELLED` |
| Reservation (SM-07) | Active, Reconciliation hold, Released, Consumed | `ACTIVE`, `RECONCILIATION_HOLD`, `RELEASED`, `CONSUMED` |
| Cancellation request (SM-08) | Submitted, Approved, Declined, Executed, Withdrawn by system | `SUBMITTED` … `WITHDRAWN_BY_SYSTEM` |
| Return request (SM-09) | Requested, Approved, Declined, Goods received, Inspected, Resolved | `REQUESTED` … `RESOLVED` |
| Refund (SM-10) | Required, Acknowledged, Initiated, Completed, Failed, Disputed, Escalated, Closed | `REQUIRED` … `CLOSED` |
| Notification (SM-11) | Pending, Processing, Provider accepted, Retry scheduled, Failed, Suppressed | `PENDING` … `SUPPRESSED` |
| Order mode (technical) | Live, Test | `LIVE`, `TEST` |
| Reconciliation case (technical) | Open (optionally escalated), Resolved | `OPEN`, `RESOLVED`; `escalated_at` |

Note: Order *Expired* and Payment *Expired* are different dimensions with the same word, as in SM-04 and SM-05; the API always qualifies them by field (`state.order`, `state.payment`).

## 2. Material fields

| Field (table.column / API) | Business meaning | Technical representation | Allowed values / validation | Owner | Sensitivity | Source | Lifecycle | Retention | Localization |
|---|---|---|---|---|---|---|---|---|---|
| `seller_account.username_normalized` / `username` | Seller sign-in name | varchar(32), unique | 3–32 chars, letters, digits, `_`, `.`; NFKC + lower-case (proposed, OI-036) | identity | PII | Seller | Changeable? not in MVP | Account life | Latin only (proposed) |
| `seller_account.password_hash` | Proof of password | Argon2id encoded string | Never returned or logged | identity | Credential | System | Replaced on change/reset | Account life | — |
| `seller_account.recovery_email` | Recovery and security contact; not a login | varchar(254) | RFC 5322 subset; verified by token | identity | PII | Seller | Changed with re-authentication | Account life | — |
| `seller_account.restriction_status` | Account restriction | code | SM-01b | identity | Operational | Admin | SM-01b | Account life | Label map |
| `auth_session.last_activity_at` | Idle clock | timestamptz | Updated on authenticated requests (throttled to 60 s writes) | identity | Operational | System | — | Session life | — |
| `auth_session.absolute_expires_at` | Hard session end | timestamptz | ≤ created + 30 days remembered; ≤ created + 12 h otherwise (proposed) | identity | Operational | System | — | Session life | — |
| `auth_session.last_password_at` | Recent authentication evidence | timestamptz | Window 10 min (proposed, OI-036) | identity | Operational | System | Reset on re-authentication | Session life | — |
| `customer_identity.telegram_user_id` | Customer's Telegram identity | bigint, unique | From validated init data only | identity | PII (pseudonymous) | Telegram | Anonymized on deletion | Per OI-008 | — |
| `customer_identity.kind` | Real or test identity | code | `REAL`, `TEST` | identity | — | System | Immutable | — | — |
| `seller_verification.phone_e164` | Verified seller phone | varchar(16) | E.164; country list OI-004 | seller | Confidential — verification | Seller | Verified once | OI-008 | — |
| `store.slug` | Store link identifier | varchar(32) | `^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$`; unique forever | store | Public | Seller | Changeable; history kept | Permanent | — |
| `store.status` | Store lifecycle | code | SM-02 | store | Public/Operational | Seller/Admin | SM-02 | Permanent | Label map |
| `store.primary_currency` | Checkout currency | char(3) | `USD`, `KHR` | store | Public | Seller | Changeable only per RD-C04 | Permanent | Format per currency |
| `store_policy_version.delivery_fee_refundable` | Whether delivery fees are refunded on returns | code | `YES`, `NO`, `CONDITIONAL` (with text) | store | Public | Seller | Immutable per version | While referenced | Text km/en |
| `store_policy_version.return_window_days` | Return window | integer | ≥ 0; minimums OI-021 | store | Public | Seller | Immutable per version | While referenced | — |
| `fulfillment_config.collection_period_hours` | Disclosed pickup collection period | integer, nullable | > 0 or null; no platform bounds (OI-050) | store | Public | Seller | Editable; not retroactive | Store life | Displayed as days/hours |
| `payment_method_config.status` | Usability of a payment method | code | `ACTIVE`, `PENDING_REVIEW`, `TEMPORARILY_DISABLED`, `DISABLED` | store | Sensitive payment | System/Admin | RD-F02 | Store life | Neutral customer text |
| `payment_method_config.account_number_ciphertext` | Bank account number | bytea (envelope encrypted) + last4 | Validated format per bank (not validated against banks) | store | Sensitive payment | Seller | Changed with re-authentication | OI-008 | — |
| `product.status` | Product lifecycle | code | SM-03 | catalog | Public/Private | Seller/Admin | SM-03 | Permanent once ordered | Label map |
| `product_variant.sku_code` | Seller SKU | varchar(64) | Unique per store; `[A-Za-z0-9._-]` | catalog | Public | Seller/System | Editable | Permanent once ordered | — |
| `product.base_price`, `product_variant.price` | Selling price | numeric(14,2) + currency | ≥ 0; KHR whole | catalog | Public | Seller | Editable; orders snapshot | — | Currency format |
| `product.cost_price` | Unit cost for estimated profit (P1) | numeric(14,2) | ≥ 0, optional; missing ≠ zero (RD-E04) | catalog | Private business | Seller | Editable; snapshotted on order line | — | — |
| `inventory_balance.on_hand` | Physical sellable stock | integer | ≥ 0 | inventory | Private business | Movements | Ledger-driven | SKU life | — |
| `inventory_balance.reserved` | Quantity held by open orders | integer | 0 ≤ reserved ≤ on_hand | inventory | Private business | Movements | Ledger-driven | — | — |
| Available (derived) | Sellable now | `on_hand - reserved` | ≥ 0; never stored | inventory | Public (if shown) | — | — | — | Exact or hidden per C2.6 |
| `inventory_movement.type` | Reason for stock change | code | Business Policies §7.1 types + `RETURN_INSPECTION_NOT_SELLABLE` (record only) | inventory | Private | System/Seller | Insert-only | OI-008 | — |
| `customer_order.reference` | Public order number | `TC-XXXXXXXX` | Unique per store | ordering | Low | System | Immutable | Order life | — |
| `customer_order.mode` | Live or test order | code | `LIVE`, `TEST`; immutable | ordering | — | System | Immutable | Order life | "Test" badge |
| `customer_order.status` / `payment_status` / `fulfillment_status` | State dimensions | codes | SM-04/05/06 with compatibility matrix | ordering | Private | System | — | — | Customer progress labels (SM §14) |
| `customer_order.order_total` | Amount due | numeric(14,2) | = merchandise − discount + delivery fee | ordering | Private | System | Immutable | Legal period | Currency format |
| `customer_order.received_total` | Amount actually received and verified (or cash collected) | numeric(14,2) | ≥ 0 | payment | Sensitive payment | Seller decision | Increases only by decisions | Legal period | — |
| `customer_order.confirmation_deadline` | Seller must accept by | timestamptz | submission + configured deadline (default 24 h) | ordering | — | System | Fixed | — | Local time |
| `customer_order.payment_deadline` | Online payment due by | timestamptz | acceptance + configured deadline (default 30 min) | payment | — | System | Fixed | — | Countdown |
| `customer_order.reconciliation_deadline` | End of controlled reconciliation window | timestamptz | payment deadline + 24 h | payment | — | System | Fixed | — | — |
| `customer_order.collection_deadline` | Pickup collection deadline | timestamptz, nullable | ready time + store period in force at that time | fulfillment | — | System | Written once (RD-G01) | — | Local time |
| `customer_order.open_cancellation_request_id` | Pending customer cancellation request | uuid, nullable | Non-null blocks dispatch/collection (RD-G02) | aftersales via ordering | — | System | Cleared on decision | — | — |
| `customer_order.policy_version_id` | Policy in force at order placement | uuid | References immutable version | ordering | Public | System | Immutable | Order life | — |
| `order_line.unit_price` / `line_total` | Price snapshot | numeric(14,2) | line_total = unit_price × qty − discount | ordering | Private | System | Immutable | Order life | — |
| `payment_instruction_snapshot.*` | Payment details shown to the customer for this order | columns + encrypted account | Captured at acceptance | payment | Sensitive payment | System | Immutable (INV-023) | Order life | — |
| `payment_submission.evidence_object_id` | Customer screenshot/receipt | object reference (private) | JPEG/PNG/WebP ≤ 10 MB (proposed) | payment | Sensitive payment; PII | Customer | Immutable | OI-008 | — |
| `payment_submission.transaction_reference` | Bank/KHQR reference typed by customer | varchar(64) | Normalized (upper-case, no spaces) for duplicate checks | payment | Sensitive payment | Customer | Immutable | OI-008 | — |
| `payment_decision.decision_type` | Seller payment decision | code | VERIFIED, BALANCE_VERIFIED, EVIDENCE_REJECTED, MISMATCH_RECORDED, NOT_RECEIVED, CANCEL_WITH_REFUND, LATE_PAYMENT_RECORDED, CASH_COLLECTED | payment | Sensitive payment | Seller | Insert-only | Legal period | — |
| `reconciliation_case.kind` | Why reconciliation is needed | code | `DEADLINE`, `MISMATCH` | payment | — | System | — | — | — |
| `reconciliation_case.window_ends_at` / `escalated_at` | Controlled window and escalation | timestamptz | window = payment deadline + 24 h | payment | — | System | — | — | — |
| `delivery_attempt.customer_agreement_note` | Evidence of agreement for redelivery | text | Required for attempt > 1 (RD-F03) | fulfillment | PII | Seller | Immutable after record | Order life | — |
| `cancellation_request.withdrawal_condition` | Approved condition that withdrew a request | code | Empty set until OD-025 approval | aftersales | — | System | — | — | Reason text |
| `refund.obligation_amount` | Amount owed back to the customer | numeric(14,2) | > 0; ≤ received | aftersales | Sensitive payment | System/Seller | Fixed at creation | Legal period | — |
| `refund_allocation.component` | What the refund covers | code | `MERCHANDISE`, `DELIVERY_FEE` | aftersales | Sensitive payment | Seller | Insert-only | Legal period | Labels |
| `refund.dispute_status` | Dispute separate from completion (RD-F08) | code | `NONE`, `OPEN`, `RESOLVED` | aftersales | — | Customer/Seller/Admin | — | — | — |
| `notification.status` | Delivery state | code | SM-11 | notification | Operational | System | — | 90 days (provisional) | — |
| `audit_event.action` | What happened | code `<module>.<action>` | Catalogued per Business Policies §18 | audit | Audit | System | Insert-only | 12 months (provisional) | — |
| `platform_setting.key` | Configurable platform value | varchar | Catalogue in IMP-004 §3 | administration | Operational | Admin | Versioned | History kept | — |
| `idempotency_record.idempotency_key` | Client command key | uuid | Per actor and operation; 24 h | platform | — | Client | Purged | 24 h | — |
| `stored_object.bucket_class` | Storage class | code | `PUBLIC_MEDIA`, `PRIVATE_MEDIA`, `EVIDENCE`, `VERIFICATION`, `IMPORT`, `EXPORT` | platform | Varies | System | — | Owner's retention | — |

## 3. Localization implications

- Localized content (`name`, `description`, policy texts, zone names) is stored per language; customer-facing fallback follows FR-LOC-004.
- Codes are language-neutral; labels come from i18n catalogs (frontend) or server message bundles (bot, emails, problem titles).
- Monetary display: USD `1,234.50 USD` / KHR `12,000 ៛` formats are presentation choices pending design review; storage is unaffected.

## IM3 additions (TASK-009)

| Field | Meaning |
|---|---|
| `seller_business_profile.seller_type` | INDIVIDUAL or BUSINESS; private, never public (RD-K03) |
| `seller_business_profile.legal_name` | Legal name of the person or registered business; private |
| `seller_business_profile.registration_number`, `business_address` | Private; required only behind policy gates (OI-073) |
| `store_disclosure.public_seller_name` | Name shown to customers as the seller |
| `store_disclosure.privacy_notice`, `terms` | Localized long text (<= 4000 characters per language) |
| `product.product_type` | SIMPLE (one SKU) or VARIABLE (one SKU per attribute combination) |
| `product_variant.combination_key` | Lower-cased attribute values joined by `|`; unique per product |
| `inventory_balance.low_stock_alerted` | True after an alert for the current crossing; reset when availability rises above the threshold |
| `inventory_settings.quantity_display` | STATE (in stock / low / sold out) or EXACT (FR-INV-017) |
| `inventory_settings.sold_out_display` | SHOW or HIDE sold-out products (FR-INV-016) |
| `platform_setting legal.disclosures_approved` | Legal gate for publication and real paid orders; no API sets it (OI-072) |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
| 1.1.0 | 2026-12-18 | TASK-009 | IM3 additions. |
