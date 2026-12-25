# TeleCart — State Machines

| Attribute | Value |
|---|---|
| Document ID | WF-SM |
| Version | 1.9.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-25 |
| Purpose | Define canonical business state machines and their valid combinations. |
| Scope | SM-01 to SM-11; cross-state compatibility. |
| Related documents | [Workflow Index](WORKFLOW_INDEX.md), [Business Invariants](BUSINESS_INVARIANTS.md), [Functional Requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md) |
| Source references | RD-A01 to RD-A10, RD-B06, RD-B07, RD-D07, RD-F01 to RD-F08, RD-G01 to RD-G10 |

---

State names in this document are canonical. Other documents use the same names. Order, payment, fulfillment and reservation states are separate dimensions.

Actors: SO store owner, CU customer, AD administrator, SY system.

## 1. SM-01 — Seller account

*Entity:* Seller account (three independent dimensions). A seller account has three independent dimensions: **verification status** (below), **account restriction status** (SM-01b) and **authentication** (credentials and sessions, DR-034). Authentication success never changes verification or restriction status.

| State | Definition | Type |
|---|---|---|
| Not submitted | Account registered; verification not yet submitted. | initial |
| Pending review | Telegram and phone verification completed and submitted for administrator review. | — |
| Approved | Administrator approved verification. Publishing and selling allowed if not restricted. | — |
| Rejected | Administrator rejected the submission with a reason; resubmission allowed. | — |
| Revoked | Approval withdrawn by an administrator with a reason; account is restricted (SM-01b). | — |

Initial state: Not submitted. Terminal states: none.

```mermaid
stateDiagram-v2
    state "Not submitted" as S_Not_submitted
    state "Pending review" as S_Pending_review
    state "Approved" as S_Approved
    state "Rejected" as S_Rejected
    state "Revoked" as S_Revoked
    [*] --> S_Not_submitted: Registration completed
    S_Not_submitted --> S_Pending_review: Verification submitted
    S_Pending_review --> S_Approved: Verification approved
    S_Pending_review --> S_Rejected: Verification rejected
    S_Rejected --> S_Pending_review: Resubmission
    S_Approved --> S_Revoked: Verification revoked
    S_Revoked --> S_Pending_review: Resubmission after revocation
```

| From | To | Event | Actor | Guards and preconditions | Side effects (inventory, payment, notifications, audit) |
|---|---|---|---|---|---|
| [*] | Not submitted | Registration completed | SO | Unique normalized username; password policy; recovery email supplied | Account created; recovery email verification sent; audit |
| Not submitted | Pending review | Verification submitted | SO | Telegram identity verified (FR-ONB-002) and phone verified (FR-ONB-001) | Review queue entry; audit |
| Pending review | Approved | Verification approved | AD | MFA session; recent re-authentication | Seller notified (bot where linked, dashboard; P1 email copy); audit |
| Pending review | Rejected | Verification rejected | AD | Reason required | Seller notified with reason; audit |
| Rejected | Pending review | Resubmission | SO | Corrected data submitted | Review queue entry; audit |
| Approved | Revoked | Verification revoked | AD | Reason required | Account restriction set to Restricted; stores stop accepting new orders; audit |
| Revoked | Pending review | Resubmission after revocation | SO | Administrator permits resubmission | Review queue entry; audit |

| Aspect | Specification |
|---|---|
| Forbidden transitions | Not submitted → Approved (review is mandatory); Rejected → Approved without resubmission; any automated approval in the MVP (automated approval is P2, RD-B05). |
| Timeout behavior | None. Submissions wait for manual review. |
| Idempotency | Repeated approve/reject actions on the same submission have no further effect. |
| Failure recovery | Review decisions are committed atomically with their audit event. |
| Requirements | FR-ONB-001 to FR-ONB-010, FR-AUTH-001, FR-ADMIN-001 |
| Decisions | RD-B05, RD-B06 |

## 2. SM-01b — Seller account restriction

*Entity:* Seller account restriction status. Restriction is independent from verification. Restricted sellers keep limited access to resolve existing obligations (RD-B06).

| State | Definition | Type |
|---|---|---|
| Active | No restriction. | initial |
| Restricted | Ordinary suspension or verification loss: no new orders, no publication, no payment configuration change; existing orders, cancellations, returns and refunds can be resolved. | — |
| Security lockdown | Suspected compromise, fraud or serious incident: all sessions revoked; sign-in refused; administrator resolution required. | — |
| Deactivated | Account deactivated after deletion request or closure; records retained per retention policy. | terminal |

Initial state: Active. Terminal states: Deactivated.

```mermaid
stateDiagram-v2
    state "Active" as S_Active
    state "Restricted" as S_Restricted
    state "Security lockdown" as S_Security_lockdown
    state "Deactivated" as S_Deactivated
    [*] --> S_Active: Account created
    S_Active --> S_Restricted: Restriction or verification revocation
    S_Restricted --> S_Active: Reinstatement
    S_Active --> S_Security_lockdown: Lockdown
    S_Restricted --> S_Security_lockdown: Lockdown
    S_Security_lockdown --> S_Restricted: Lockdown resolved, restriction kept
    S_Security_lockdown --> S_Active: Lockdown resolved
    S_Active --> S_Deactivated: Deletion completed
```

| From | To | Event | Actor | Guards and preconditions | Side effects (inventory, payment, notifications, audit) |
|---|---|---|---|---|---|
| [*] | Active | Account created | SY | — | — |
| Active | Restricted | Restriction or verification revocation | AD | Reason; MFA re-authentication | New-order intake blocked for all stores; ordinary sessions revoked; seller notified; audit |
| Restricted | Active | Reinstatement | AD | Reason; MFA re-authentication | Seller notified; audit |
| Active | Security lockdown | Lockdown | AD | Reason; MFA re-authentication | All sessions revoked; stores stop accepting new orders; pending payment configuration changes held; audit |
| Restricted | Security lockdown | Lockdown | AD | Reason | As above |
| Security lockdown | Restricted | Lockdown resolved, restriction kept | AD | Resolution procedure FR-ADMIN-019 completed | Credentials reset required; audit |
| Security lockdown | Active | Lockdown resolved | AD | Resolution procedure FR-ADMIN-019 completed | Credentials reset required; seller notified; audit |
| Active | Deactivated | Deletion completed | SY | No unresolved orders, refunds, disputes or legal holds (FR-GOV-004) | Personal data deleted or anonymized except retained records; audit |

| Aspect | Specification |
|---|---|
| Forbidden transitions | Security lockdown → Active without the resolution procedure; any transition to Deactivated while obligations or legal holds exist; Restricted seller publishing a store or changing payment configuration. |
| Timeout behavior | None. |
| Idempotency | Repeated restriction actions do not duplicate session revocation or notifications. |
| Failure recovery | Session revocation is enforced on every request; a restart cannot restore revoked sessions. |
| Requirements | FR-AUTH-008, FR-AUTH-010, FR-ADMIN-002, FR-ADMIN-019, FR-GOV-004 |
| Decisions | RD-B06, RD-B03 |

## 3. SM-02 — Store

*Entity:* Store. Only Published stores accept new orders. Paused stores stay publicly readable (RD-B07).

| State | Definition | Type |
|---|---|---|
| Draft | Created; being configured; not visible to customers. | initial |
| Published | Visible and accepting orders. | — |
| Paused | Owner paused; catalog readable; no new orders. | — |
| Suspended | Administrator suspended; unavailable notice; no new orders; existing obligations resolved through restricted access. | — |
| Closing | Owner started closure; no new orders; existing obligations being resolved. | — |
| Closed | All obligations resolved; history retained; slug never reassigned. | terminal |

Initial state: Draft. Terminal states: Closed.

```mermaid
stateDiagram-v2
    state "Draft" as S_Draft
    state "Published" as S_Published
    state "Paused" as S_Paused
    state "Suspended" as S_Suspended
    state "Closing" as S_Closing
    state "Closed" as S_Closed
    [*] --> S_Draft: Store created
    S_Draft --> S_Published: Publish
    S_Published --> S_Paused: Pause
    S_Paused --> S_Published: Resume
    S_Published --> S_Suspended: Suspend
    S_Paused --> S_Suspended: Suspend
    S_Closing --> S_Suspended: Suspend
    S_Suspended --> S_Published: Reinstate
    S_Suspended --> S_Paused: Restore to Paused (RD-F06)
    S_Draft --> S_Closing: Controlled Draft closure (RD-F06)
    S_Published --> S_Closing: Close request
    S_Paused --> S_Closing: Close request
    S_Closing --> S_Closed: Final closure
    S_Closing --> S_Published: Cancel closure (RD-F06)
```

| From | To | Event | Actor | Guards and preconditions | Side effects (inventory, payment, notifications, audit) |
|---|---|---|---|---|---|
| [*] | Draft | Store created | SO | Within store limit (RD-E02) | Audit |
| Draft | Published | Publish | SO | Publication requirements FR-STORE-009 met; seller Approved and Active | Storefront link active; audit |
| Published | Paused | Pause | SO | — | Paused notice; open orders continue; audit |
| Paused | Published | Resume | SO | Seller Approved and Active; publication requirements still met | Audit |
| Published | Suspended | Suspend | AD | Reason; MFA re-authentication | Owner notified; open orders continue; audit |
| Paused | Suspended | Suspend | AD | Reason | As above |
| Closing | Suspended | Suspend | AD | Reason | As above |
| Suspended | Published | Reinstate | AD | Reason; seller Approved and Active | Owner notified; audit |
| Suspended | Paused | Restore to Paused (RD-F06) | AD | Authorized administrator; reason; MFA re-authentication | Store readable but not accepting orders; owner notified; audit |
| Draft | Closing | Controlled Draft closure (RD-F06) | SO | Store is Draft; recent re-authentication and explicit confirmation (RD-G10) | No order obligations can exist; proceeds to Closed; audit |
| Published | Closing | Close request | SO | Recent re-authentication; explicit confirmation (RD-G10) | No new orders; obligations listed; audit with actor and outcome |
| Paused | Closing | Close request | SO | Recent re-authentication; explicit confirmation (RD-G10) | As above |
| Closing | Closed | Final closure | SO | No unresolved orders, payments, returns, disputes or refund obligations; recent re-authentication and explicit confirmation (RD-G10) | Slug retired permanently; audit |
| Closing | Published | Cancel closure (RD-F06) | SO | Closure-cancellation eligibility policy (OI-047, unresolved); at minimum seller Approved and Active and publication requirements met | Audit; storefront available again |

| Aspect | Specification |
|---|---|
| Forbidden transitions | Draft → Published without publication requirements; Suspended → Published by the owner; Closing → Closed with unresolved obligations; Closed → any state; new order intake in any state except Published. |
| Timeout behavior | None. Closing waits for obligations. |
| Idempotency | Repeated publish/pause/resume actions have no further effect. |
| Failure recovery | State and its audit event are committed atomically. |
| Requirements | FR-STORE-009, FR-STORE-010, FR-STORE-012 to FR-STORE-014, FR-STORE-019, FR-ADMIN-005 |
| Decisions | RD-B07, RD-B08 |

## 4. SM-03 — Product

*Entity:* Product. Out of stock is not a lifecycle state: availability is derived from inventory and visibility settings (RD-A07).

| State | Definition | Type |
|---|---|---|
| Draft | Being prepared; not visible. | initial |
| Active | Visible and purchasable when available. | — |
| Hidden | Not visible or purchasable; owner-hidden or hidden by moderation. | — |
| Archived | No new purchases; history, open orders and reservations preserved. | terminal |

Initial state: Draft. Terminal states: Archived.

```mermaid
stateDiagram-v2
    state "Draft" as S_Draft
    state "Active" as S_Active
    state "Hidden" as S_Hidden
    state "Archived" as S_Archived
    [*] --> S_Draft: Product created
    S_Draft --> S_Active: Activate
    S_Active --> S_Hidden: Hide
    S_Hidden --> S_Active: Unhide
    S_Active --> S_Archived: Archive
    S_Hidden --> S_Archived: Archive
    S_Draft --> S_Archived: Archive
    S_Draft --> [*]: Delete unused draft
```

| From | To | Event | Actor | Guards and preconditions | Side effects (inventory, payment, notifications, audit) |
|---|---|---|---|---|---|
| [*] | Draft | Product created | SO | Within product limit | — |
| Draft | Active | Activate | SO | At least one valid SKU with price; required content present | — |
| Active | Hidden | Hide | SO / AD | Administrator hiding requires a moderation reason | Removed from storefront; carts refuse the item at checkout; audit for moderation |
| Hidden | Active | Unhide | SO / AD | Moderation-hidden products only by administrator | Audit for moderation |
| Active | Archived | Archive | SO | — | No new purchases; open orders proceed; reservations kept (BR-C018) |
| Hidden | Archived | Archive | SO | — | As above |
| Draft | Archived | Archive | SO | — | — |
| Draft | [*] | Delete unused draft | SO | Never ordered (FR-CAT-016) | Product removed |

| Aspect | Specification |
|---|---|
| Forbidden transitions | Archived → Active (create a new product instead); deletion of any product that appears in an order; owner unhiding a moderation-hidden product. |
| Timeout behavior | None. |
| Idempotency | Repeated actions have no further effect. |
| Failure recovery | — |
| Requirements | FR-CAT-014 to FR-CAT-016, FR-CAT-019, FR-ADMIN-018 |
| Decisions | RD-A07, RD-E09 |

## 5. SM-04 — Order

*Entity:* Order (commercial business state). The order state is the commercial outcome only. Payment (SM-05), fulfillment (SM-06), reservation (SM-07), cancellation request (SM-08), return (SM-09) and refund (SM-10) are tracked separately. Customer-facing progress labels are derived (see §13).

| State | Definition | Type |
|---|---|---|
| Pending confirmation | Submitted; reservations Active; waiting for the seller. | initial |
| Confirmed | Accepted by the seller; payment and fulfillment in progress. | — |
| Completed | Fulfillment Delivered or Collected and payment Verified or Cash collected. | terminal |
| Rejected | Seller rejected before confirmation. | terminal |
| Expired | Confirmation deadline passed, or reconciliation ended without verified payment. | terminal |
| Cancelled | Cancelled by customer before confirmation, by approved cancellation request, for missing stock, or after undelivered goods were returned. | terminal |

Initial state: Pending confirmation. Terminal states: Completed, Rejected, Expired, Cancelled.

```mermaid
stateDiagram-v2
    state "Pending confirmation" as S_Pending_confirmation
    state "Confirmed" as S_Confirmed
    state "Completed" as S_Completed
    state "Rejected" as S_Rejected
    state "Expired" as S_Expired
    state "Cancelled" as S_Cancelled
    [*] --> S_Pending_confirmation: Checkout submitted
    S_Pending_confirmation --> S_Confirmed: Accept
    S_Pending_confirmation --> S_Rejected: Reject
    S_Pending_confirmation --> S_Expired: Confirmation deadline passed
    S_Pending_confirmation --> S_Cancelled: Customer cancels
    S_Confirmed --> S_Cancelled: Approved cancellation request
    S_Confirmed --> S_Cancelled: Missing stock
    S_Confirmed --> S_Cancelled: Undelivered goods returned
    S_Confirmed --> S_Cancelled: Uncollected pickup cancelled (RD-G01)
    S_Confirmed --> S_Expired: Reconciliation ended without payment
    S_Confirmed --> S_Completed: Completion
```

| From | To | Event | Actor | Guards and preconditions | Side effects (inventory, payment, notifications, audit) |
|---|---|---|---|---|---|
| [*] | Pending confirmation | Checkout submitted | CU | Store Published; prices and stock revalidated; idempotency key unused | Reservations Active; seller notified; audit |
| Pending confirmation | Confirmed | Accept | SO | Seller account Active (a Restricted seller may reject but not accept — RD-G06; security lockdown refuses both); store not Suspended | Online: payment → Awaiting payment, instruction snapshot captured; cash: payment → Cash due; customer notified |
| Pending confirmation | Rejected | Reject | SO | Reason; seller Active or Restricted (RD-G06), not in security lockdown | Reservations Released; customer notified |
| Pending confirmation | Expired | Confirmation deadline passed | SY | Deadline (default 24 h) passed | Reservations Released atomically; both parties notified where permitted |
| Pending confirmation | Cancelled | Customer cancels | CU | — | Reservations Released; seller notified |
| Confirmed | Cancelled | Approved cancellation request | SO | Fulfillment not Dispatched or Collected | Reservations Released; refund obligation if payment Verified |
| Confirmed | Cancelled | Missing stock | SO | Fulfillment not Dispatched or Collected; reason | Reservations Released; inventory correction; refund obligation if Verified |
| Confirmed | Cancelled | Undelivered goods returned | SO | Fulfillment Returned to seller | Refund obligation if Verified; goods await inspection |
| Confirmed | Cancelled | Uncollected pickup cancelled (RD-G01) | SO | Fulfillment Ready for pickup; the order's recorded collection deadline has passed; not Collected; reason recorded | Fulfillment → Cancelled; reservations Released once; refund obligation if payment received; customer notified; audit |
| Confirmed | Expired | Reconciliation ended without payment | SO / SY | Payment confirmed not received, or window ended with no evidence | Reservations Released; customer notified |
| Confirmed | Completed | Completion | SY | Fulfillment Delivered/Collected and payment Verified/Cash collected | Customer notified; KPI event |

| Aspect | Specification |
|---|---|
| Forbidden transitions | Any transition out of Completed, Rejected, Expired or Cancelled (no reactivation, FR-ORDER-018); Confirmed → Cancelled after Dispatched or Collected (RD-A08); Confirmed → Completed without settled payment. |
| Timeout behavior | Confirmation deadline (default 24 h, bounds set by administrators). Payment deadline is on SM-05. |
| Idempotency | Checkout idempotency key prevents duplicate orders; repeated accept/reject has no further effect. |
| Failure recovery | Order creation and reservation are one atomic transaction; notifications use the outbox. |
| Requirements | FR-ORDER-001 to FR-ORDER-018, FR-CHK-011, FR-CHK-012 |
| Decisions | RD-A01, RD-A02, RD-A04, RD-A08 |

### 5a. SM-04 revision for order requests (PROMPT-014B.1, design for the ordering milestone)

Approved by Checkpoint O (RD-O03 to RD-O06, RD-O11). **Not implemented yet**: order processing is built in the ordering milestone. The existing states keep their meaning; one state is added and "Accept" splits into two seller events. "Pending confirmation" is shown to customers as "Waiting for the store".

| State | Definition | Type |
|---|---|---|
| Awaiting customer acceptance | The seller confirmed the order request with a final amount that differs from the submitted subtotal (any delivery quote). Reservations stay Active; no payment deadline runs. | — |

| From | To | Event | Actor | Guards and preconditions | Side effects |
|---|---|---|---|---|---|
| Pending confirmation | Confirmed | Confirm without change | SO | As "Accept" above; final amount equals the submitted amount (pickup, RD-O06) | As "Accept": online payment deadline starts now (RD-O11); cash: Cash due |
| Pending confirmation | Awaiting customer acceptance | Confirm with final amount | SO | As "Accept" above; delivery fee ≥ 0 entered (optional estimate); quote version 1 recorded, immutable | Reservations stay Active; customer notified with the amount; acceptance deadline 2 h (RD-O05); audit |
| Awaiting customer acceptance | Confirmed | Customer accepts | CU | Quote version shown equals the latest version; deadline not passed; idempotent | Accepted total fixed on the order; online payment deadline starts (RD-O11) and instruction snapshot captured; cash: Cash due; seller notified |
| Awaiting customer acceptance | Cancelled | Customer declines | CU | — | Reservations Released; seller notified; no payment was due |
| Awaiting customer acceptance | Expired | Acceptance deadline passed | SY | 2 h passed without acceptance | Reservations Released atomically; both parties notified |
| Awaiting customer acceptance | Rejected | Seller withdraws | SO | Reason; before the customer accepts | Reservations Released; customer notified |

| Aspect | Specification |
|---|---|
| Forbidden transitions | Changing an accepted total; payment against an unconfirmed or unaccepted amount; partial editing of items (D1.6). |
| Quote revision | A new amount before acceptance creates quote version n+1 and needs a new acceptance; whether it restarts the 2-hour window is an open owner question (OD-014B1-01 in the [implementation record](../05-implementation-planning/PROMPT_014B1_IMPLEMENTATION_RECORD.md#11-open-owner-decisions)); until decided, revision is not offered and the seller withdraws instead. |
| Quote revision (revised 2026-12-23, RD-P02) | The interim rule above is superseded: the seller may revise before acceptance at most twice (versions 2 and 3). Transition "Awaiting customer acceptance → Awaiting customer acceptance, event Revise quote, actor SO": guards — order not accepted, latest version < 3, items unchanged (D1.6); effects — new immutable version, previous version superseded and no longer acceptable, customer notified, reminder rescheduled, reservations untouched. "Customer accepts" must name the latest version (otherwise QUOTE_SUPERSEDED). Revise, accept and expire are serialized on the order. Whether Revise restarts the 2-hour window is open (OI-087). |
| Acceptance deadline (RD-P05) | Server time only; one reminder before expiry (timing open, OI-088); no extension by anyone; expiry and acceptance resolve to exactly one outcome. |
| Longest stock hold | Seller deadline (default 24 h) + acceptance (2 h) + online payment (30 min, RD-A02), plus reconciliation (RD-G09). No hold is indefinite. |
| Requirements | FR-CHK-020, FR-CHK-021, FR-ORDER-020 to FR-ORDER-022, FR-NOTIF-020 |
| Decisions | RD-O03 to RD-O06, RD-O11 |

## 6. SM-05 — Payment

*Entity:* Payment status of an order. Full payment only: there is no partial payment state. Partially refunded refers only to refunds of a verified payment.

| State | Definition | Type |
|---|---|---|
| Unpaid | Order not yet confirmed; no payment due. | initial |
| Awaiting payment | Online method; confirmed; waiting for payment within the deadline (default 30 min). | — |
| Pending verification | Customer submitted evidence; seller must check actual receipt. | — |
| Verification failed | Seller found no receipt in the store account (including payment to an incorrect recipient); customer may pay correctly before the deadline. | — |
| Mismatch reconciliation | Seller received a payment with an incorrect amount or currency; order held for manual reconciliation; verification and fulfillment blocked; evidence and snapshot preserved (RD-F01). | — |
| Reconciliation required | Payment deadline passed without verification; fulfillment blocked; reservations on hold; 24-hour window. | — |
| Reconciliation escalated | Window ended with unresolved evidence; reservations still held; seller and administrator resolution required. | — |
| Verified | Seller confirmed actual receipt of the full amount in the correct currency to the correct account. | — |
| Cash due | Cash method; to be collected at handover. | — |
| Cash collected | Seller recorded cash collection (actor, amount, currency, time). | — |
| Refund pending | A refund obligation exists for a received payment. | — |
| Partially refunded | Part of a received payment has been refunded (returns of some items). | — |
| Refunded | Received amount fully refunded. | terminal |
| Expired | Order ended without any payment received. Not terminal only in one respect: a late payment can still be recorded (→ Refund pending); the order itself is never reactivated. | — |
| Void | Order ended before payment was due. | terminal |

Initial state: Unpaid. Terminal states: Refunded, Void.

```mermaid
stateDiagram-v2
    state "Unpaid" as S_Unpaid
    state "Awaiting payment" as S_Awaiting_payment
    state "Pending verification" as S_Pending_verification
    state "Verification failed" as S_Verification_failed
    state "Mismatch reconciliation" as S_Mismatch_reconciliation
    state "Reconciliation required" as S_Reconciliation_required
    state "Reconciliation escalated" as S_Reconciliation_escalated
    state "Verified" as S_Verified
    state "Cash due" as S_Cash_due
    state "Cash collected" as S_Cash_collected
    state "Refund pending" as S_Refund_pending
    state "Partially refunded" as S_Partially_refunded
    state "Refunded" as S_Refunded
    state "Expired" as S_Expired
    state "Void" as S_Void
    [*] --> S_Unpaid: Order submitted
    S_Unpaid --> S_Awaiting_payment: Order confirmed (online method)
    S_Unpaid --> S_Cash_due: Order confirmed (cash method)
    S_Unpaid --> S_Void: Order rejected, expired or cancelled before confirmation
    S_Awaiting_payment --> S_Pending_verification: Evidence submitted
    S_Pending_verification --> S_Verified: Receipt confirmed
    S_Pending_verification --> S_Verification_failed: No receipt or incorrect recipient
    S_Pending_verification --> S_Mismatch_reconciliation: Amount or currency mismatch recorded (RD-F01)
    S_Reconciliation_required --> S_Mismatch_reconciliation: Mismatch recorded during reconciliation (RD-G09)
    S_Reconciliation_escalated --> S_Mismatch_reconciliation: Mismatch recorded after escalation (RD-G09)
    S_Mismatch_reconciliation --> S_Verified: Verified balance payment (RD-F01)
    S_Mismatch_reconciliation --> S_Refund_pending: Order cancelled with refund of amount received (RD-F01)
    S_Verification_failed --> S_Pending_verification: New evidence submitted
    S_Awaiting_payment --> S_Reconciliation_required: Payment deadline passed
    S_Pending_verification --> S_Reconciliation_required: Payment deadline passed
    S_Verification_failed --> S_Reconciliation_required: Payment deadline passed
    S_Reconciliation_required --> S_Verified: Receipt confirmed within window
    S_Reconciliation_required --> S_Expired: Not received confirmed, or window ended with no evidence
    S_Reconciliation_required --> S_Reconciliation_escalated: Window ended with unresolved evidence
    S_Reconciliation_escalated --> S_Verified: Receipt confirmed
    S_Reconciliation_escalated --> S_Expired: Not received confirmed
    S_Cash_due --> S_Cash_collected: Cash collection recorded
    S_Verified --> S_Refund_pending: Refund obligation created
    S_Cash_collected --> S_Refund_pending: Refund obligation created
    S_Expired --> S_Refund_pending: Late payment recorded
    S_Refund_pending --> S_Partially_refunded: Partial refund completed
    S_Refund_pending --> S_Refunded: Full refund completed
    S_Partially_refunded --> S_Refund_pending: Further refund obligation
```

| From | To | Event | Actor | Guards and preconditions | Side effects (inventory, payment, notifications, audit) |
|---|---|---|---|---|---|
| [*] | Unpaid | Order submitted | SY | — | — |
| Unpaid | Awaiting payment | Order confirmed (online method) | SY | — | Instruction snapshot; deadline set; customer notified |
| Unpaid | Cash due | Order confirmed (cash method) | SY | — | — |
| Unpaid | Void | Order rejected, expired or cancelled before confirmation | SY | — | — |
| Awaiting payment | Pending verification | Evidence submitted | CU | Before or after deadline while order not ended | Seller notified |
| Pending verification | Verified | Receipt confirmed | SO | Amount, currency and recipient match; reference not already used | Fulfillment unblocked; audit |
| Pending verification | Verification failed | No receipt or incorrect recipient | SO | Reason (not received, incorrect recipient, duplicate reference) | Customer notified with reason |
| Pending verification | Mismatch reconciliation | Amount or currency mismatch recorded (RD-F01) | SO | Money received in the store account but not matching | Order held; customer notified; decision recorded |
| Mismatch reconciliation | Verified | Verified balance payment (RD-F01) | SO | Balance received and verified; full amount in order currency | Fulfillment unblocked; audit |
| Mismatch reconciliation | Refund pending | Order cancelled with refund of amount received (RD-F01) | SO | Reason recorded | Order → Cancelled; reservations Released; refund obligation |
| Reconciliation required | Mismatch reconciliation | Mismatch recorded during reconciliation (RD-G09) | SO | Evidence reviewed; money received but amount, currency or recipient does not match | Reservations stay on hold; window unchanged; customer notified |
| Reconciliation escalated | Mismatch reconciliation | Mismatch recorded after escalation (RD-G09) | SO | As above | Escalation flag kept; reservations stay on hold |
| Mismatch reconciliation | Mismatch reconciliation (escalated) | Reconciliation window ended (RD-G09) | SY | Window (payment deadline + 24 h) ended without resolution | No expiry; escalation flag set; seller and administrator alerted; reservations stay on hold |
| Verification failed | Pending verification | New evidence submitted | CU | Order not ended | Seller notified |
| Awaiting payment | Reconciliation required | Payment deadline passed | SY | Not Verified | Reservations → Reconciliation hold; fulfillment blocked; both notified |
| Pending verification | Reconciliation required | Payment deadline passed | SY | Not Verified | As above |
| Verification failed | Reconciliation required | Payment deadline passed | SY | Not Verified | As above |
| Reconciliation required | Verified | Receipt confirmed within window | SO | Checks as for Verified | Reservations → Active; fulfillment unblocked |
| Reconciliation required | Expired | Not received confirmed, or window ended with no evidence | SO / SY | — | Order → Expired; reservations Released |
| Reconciliation required | Reconciliation escalated | Window ended with unresolved evidence | SY | Evidence exists and not decided | Seller and administrator alerted; reservations stay on hold |
| Reconciliation escalated | Verified | Receipt confirmed | SO | Checks as for Verified | Reservations → Active |
| Reconciliation escalated | Expired | Not received confirmed | SO | Decision recorded; administrator may review | Order → Expired; reservations Released |
| Cash due | Cash collected | Cash collection recorded | SO | At or after handover; amount and currency recorded | Completion check |
| Verified | Refund pending | Refund obligation created | SY | Cancellation, missing stock, undelivered goods or approved return | Refund record Required |
| Cash collected | Refund pending | Refund obligation created | SY | Approved return | Refund record Required |
| Expired | Refund pending | Late payment recorded | SO | Seller confirms money received for ended order | Refund obligation; order stays Expired (FR-PAY-028) |
| Refund pending | Partially refunded | Partial refund completed | SO | Refunded total < received amount | — |
| Refund pending | Refunded | Full refund completed | SO | Refunded total = received amount | — |
| Partially refunded | Refund pending | Further refund obligation | SY | — | — |

| Aspect | Specification |
|---|---|
| Forbidden transitions | Pending verification → Verified by the system or by evidence alone; any state → Verified for an ended order; refunds exceeding the received amount; Expired → Awaiting payment (no reactivation); any partial-payment state. |
| Timeout behavior | Payment deadline (default 30 min after confirmation); reconciliation window 24 h after the deadline. A payment in Mismatch reconciliation is never expired by the ordinary payment deadline or by a scheduled job; the approved 24-hour reconciliation window applies from the payment deadline, after which the case is escalated with reservations held and resolved by a recorded decision (RD-G09; resolution authority for neglected cases OI-051). Reservations move to Reconciliation hold at the payment deadline. |
| Idempotency | Verification and refund recording are idempotent per order and per reference; a transaction reference used on another order is flagged (FR-PAY-013). |
| Failure recovery | After any restore, orders in Awaiting payment, Pending verification and reconciliation states are reconciled before processing resumes (NFR-BDR-006). |
| Requirements | FR-PAY-006 to FR-PAY-018, FR-PAY-027 to FR-PAY-030 |
| Decisions | RD-A02, RD-A05, RD-A10 |

## 7. SM-06 — Fulfillment

*Entity:* Fulfillment status of an order. Dispatch (delivery) and collection (pickup) consume reservations and deduct on-hand stock. Online orders require payment Verified first; cash orders collect payment at handover.

| State | Definition | Type |
|---|---|---|
| Not started | Order not yet in fulfillment. | initial |
| Preparing | Seller preparing goods. | — |
| Dispatched | Handed to the seller's delivery arrangement; stock deducted. | — |
| Out for delivery | Optional status during delivery. | — |
| Delivered | Goods delivered. | terminal |
| Delivery failed | Delivery attempt failed or customer refused. | — |
| Returned to seller | Undelivered goods back with the seller; awaiting inspection. | terminal |
| Ready for pickup | Goods ready at the pickup location. | — |
| Collected | Customer collected the goods; stock deducted. | terminal |
| Cancelled | Order ended before handover. | terminal |

Initial state: Not started. Terminal states: Delivered, Returned to seller, Collected, Cancelled.

```mermaid
stateDiagram-v2
    state "Not started" as S_Not_started
    state "Preparing" as S_Preparing
    state "Dispatched" as S_Dispatched
    state "Out for delivery" as S_Out_for_delivery
    state "Delivered" as S_Delivered
    state "Delivery failed" as S_Delivery_failed
    state "Returned to seller" as S_Returned_to_seller
    state "Ready for pickup" as S_Ready_for_pickup
    state "Collected" as S_Collected
    state "Cancelled" as S_Cancelled
    [*] --> S_Not_started: Order submitted
    S_Not_started --> S_Preparing: Start preparing
    S_Preparing --> S_Dispatched: Dispatch
    S_Dispatched --> S_Out_for_delivery: Out for delivery
    S_Dispatched --> S_Delivered: Delivered
    S_Out_for_delivery --> S_Delivered: Delivered
    S_Dispatched --> S_Delivery_failed: Failed delivery or refusal
    S_Out_for_delivery --> S_Delivery_failed: Failed delivery or refusal
    S_Delivery_failed --> S_Out_for_delivery: Redelivery attempt (RD-F03)
    S_Delivery_failed --> S_Returned_to_seller: Goods returned
    S_Preparing --> S_Ready_for_pickup: Ready for pickup
    S_Ready_for_pickup --> S_Collected: Collection
    S_Not_started --> S_Cancelled: Order ended
    S_Preparing --> S_Cancelled: Order ended
    S_Ready_for_pickup --> S_Cancelled: Order ended
```

| From | To | Event | Actor | Guards and preconditions | Side effects (inventory, payment, notifications, audit) |
|---|---|---|---|---|---|
| [*] | Not started | Order submitted | SY | — | — |
| Not started | Preparing | Start preparing | SO | Order Confirmed | Customer notified |
| Preparing | Dispatched | Dispatch | SO | Delivery method; payment Verified or method is cash on delivery; no cancellation request Submitted (RD-G02, enforced on the server under the order lock) | Reservations Consumed; on-hand deducted once; customer notified |
| Dispatched | Out for delivery | Out for delivery | SO | — | Customer notified |
| Dispatched | Delivered | Delivered | SO | — | Cash order: completion waits for Cash collected |
| Out for delivery | Delivered | Delivered | SO | — | As above |
| Dispatched | Delivery failed | Failed delivery or refusal | SO | Reason | Customer notified |
| Out for delivery | Delivery failed | Failed delivery or refusal | SO | Reason | Customer notified |
| Delivery failed | Out for delivery | Redelivery attempt (RD-F03) | SO | Customer agreement recorded; attempt recorded | No stock movement (already deducted); no second cash collection; customer notified |
| Delivery failed | Returned to seller | Goods returned | SO | — | Order → Cancelled; refund obligation if Verified; inspection pending |
| Preparing | Ready for pickup | Ready for pickup | SO | Pickup method | Ready time and collection deadline (store period in force at that time) recorded; customer notified with pickup details and deadline (RD-G01) |
| Ready for pickup | Collected | Collection | SO | Payment Verified, or cash collected at handover | Reservations Consumed; on-hand deducted once |
| Not started | Cancelled | Order ended | SY | Order Rejected, Expired or Cancelled | — |
| Preparing | Cancelled | Order ended | SY | Order Cancelled or Expired | — |
| Ready for pickup | Cancelled | Order ended | SY | Order Cancelled or Expired, including seller cancellation of an uncollected order after its recorded collection deadline (RD-G01) | Reservations released once |

| Aspect | Specification |
|---|---|
| Forbidden transitions | Dispatched or Collected for an online order whose payment is not Verified; Delivered → Delivery failed; Collected → any state; Cancelled after Dispatched (use Delivery failed / Returned to seller); stock restoration from Returned to seller without inspection. |
| Timeout behavior | Collection deadline recorded when the order becomes Ready for pickup, if the store discloses a collection period; later setting changes do not alter it. No automatic action at the deadline: the seller may then cancel (RD-G01). |
| Idempotency | Repeated dispatch or collection actions do not deduct stock again. |
| Failure recovery | Dispatch/collection and stock deduction are one atomic transaction. |
| Requirements | FR-FUL-006 to FR-FUL-013, FR-FUL-016 to FR-FUL-018, FR-INV-008 |
| Decisions | RD-A03, RD-A05, RD-A08 |

## 8. SM-07 — Inventory reservation

*Entity:* Reservation of one order line. Reserved quantity = sum of Active and Reconciliation hold reservations. Each reservation ends exactly once, as Released or Consumed.

| State | Definition | Type |
|---|---|---|
| Active | Quantity reserved for the order line. | initial |
| Reconciliation hold | Payment deadline passed; still counted as reserved while payment is uncertain. | — |
| Released | Returned to available stock. | terminal |
| Consumed | Deducted from on-hand at dispatch or collection. | terminal |

Initial state: Active. Terminal states: Released, Consumed.

```mermaid
stateDiagram-v2
    state "Active" as S_Active
    state "Reconciliation hold" as S_Reconciliation_hold
    state "Released" as S_Released
    state "Consumed" as S_Consumed
    [*] --> S_Active: Order submitted
    S_Active --> S_Released: Order rejected, expired, cancelled before handover
    S_Active --> S_Reconciliation_hold: Payment deadline passed
    S_Reconciliation_hold --> S_Active: Payment verified
    S_Reconciliation_hold --> S_Released: Reconciliation ended without payment
    S_Active --> S_Consumed: Dispatch or collection
```

| From | To | Event | Actor | Guards and preconditions | Side effects (inventory, payment, notifications, audit) |
|---|---|---|---|---|---|
| [*] | Active | Order submitted | SY | Available ≥ quantity, checked atomically | Reserved += quantity; movement recorded |
| Active | Released | Order rejected, expired, cancelled before handover | SY | Reservation not already ended | Reserved −= quantity; movement recorded |
| Active | Reconciliation hold | Payment deadline passed | SY | — | No quantity change |
| Reconciliation hold | Active | Payment verified | SY | — | No quantity change |
| Reconciliation hold | Released | Reconciliation ended without payment | SY | — | Reserved −= quantity; movement recorded |
| Active | Consumed | Dispatch or collection | SY | Reservation not already ended | On-hand −= quantity; reserved −= quantity; movement recorded |

| Aspect | Specification |
|---|---|
| Forbidden transitions | Released → any state; Consumed → any state; Reconciliation hold → Consumed (fulfillment is blocked); releasing or consuming the same reservation twice. |
| Timeout behavior | Follows SM-04 and SM-05 deadlines. |
| Idempotency | Each end transition is conditional on the current state, so retries have no further effect. |
| Failure recovery | Daily integrity check (FR-INV-022) compares balances with movements and alerts on mismatch. |
| Requirements | FR-INV-003 to FR-INV-008, FR-INV-022 |
| Decisions | RD-A01, RD-A02, RD-A04 |

## 9. SM-08 — Cancellation request

*Entity:* Customer cancellation request after confirmation. Before confirmation, customers cancel directly (no request). After dispatch or collection, cancellation is not possible (RD-A08).

| State | Definition | Type |
|---|---|---|
| Submitted | Customer requested cancellation with a reason. | initial |
| Approved | Seller approved. | — |
| Declined | Seller declined with a reason. | terminal |
| Executed | Order cancelled; reservations released; refund obligation created if paid. | terminal |
| Withdrawn by system | Order ended for another reason before review. | terminal |

Initial state: Submitted. Terminal states: Declined, Executed, Withdrawn by system.

```mermaid
stateDiagram-v2
    state "Submitted" as S_Submitted
    state "Approved" as S_Approved
    state "Declined" as S_Declined
    state "Executed" as S_Executed
    state "Withdrawn by system" as S_Withdrawn_by_system
    [*] --> S_Submitted: Request submitted
    S_Submitted --> S_Approved: Approve
    S_Approved --> S_Executed: Execute
    S_Submitted --> S_Declined: Decline
    S_Submitted --> S_Withdrawn_by_system: Approved invalidation condition (RD-F07)
```

| From | To | Event | Actor | Guards and preconditions | Side effects (inventory, payment, notifications, audit) |
|---|---|---|---|---|---|
| [*] | Submitted | Request submitted | CU | Order Confirmed; fulfillment not Dispatched or Collected; no other open request | Seller notified |
| Submitted | Approved | Approve | SO | — | — |
| Approved | Executed | Execute | SY | Same transaction as approval | Order → Cancelled; reservations Released; refund obligation if Verified; customer notified |
| Submitted | Declined | Decline | SO | Reason | Customer notified |
| Submitted | Withdrawn by system | Approved invalidation condition (RD-F07) | SY | **Disabled** until the owner approves the conditions (RD-G04, OD-025). Candidate conditions pending owner confirmation (OD-025): order Expired after reconciliation; order Cancelled through another approved path (FR-RET-021 lists a third candidate, OI-049) | Reason recorded; audit; customer notified; request history preserved |

| Aspect | Specification |
|---|---|
| Forbidden transitions | Submitting after Dispatched or Collected; approving after handover; executing twice. |
| Timeout behavior | None defined; requests stay visible to the seller. Dispatch is refused while a request is Submitted (RD-G02). While system withdrawal is disabled, a Submitted request on an order ended by another path is declined by the seller with a reason. |
| Idempotency | Approval and execution are one atomic step. |
| Failure recovery | — |
| Requirements | FR-RET-001 to FR-RET-006 |
| Decisions | RD-A08 |

## 10. SM-09 — Return request

*Entity:* Customer return request. Returns apply only after Delivered or Collected. Sellable stock is restored only through inspection (RD-A03).

| State | Definition | Type |
|---|---|---|
| Requested | Customer requested a return for delivered or collected items. | initial |
| Approved | Seller accepted the return under the store policy. | — |
| Declined | Seller declined with a reason; complaint escalation possible. | terminal |
| Goods received | Seller received the returned goods. | — |
| Inspected | Each item recorded sellable or not sellable. | — |
| Resolved | Refund obligation created where applicable; closed. | terminal |

Initial state: Requested. Terminal states: Declined, Resolved.

```mermaid
stateDiagram-v2
    state "Requested" as S_Requested
    state "Approved" as S_Approved
    state "Declined" as S_Declined
    state "Goods received" as S_Goods_received
    state "Inspected" as S_Inspected
    state "Resolved" as S_Resolved
    [*] --> S_Requested: Return requested
    S_Requested --> S_Approved: Approve
    S_Requested --> S_Declined: Decline
    S_Approved --> S_Goods_received: Receive goods
    S_Goods_received --> S_Inspected: Record inspection
    S_Inspected --> S_Resolved: Resolve
```

| From | To | Event | Actor | Guards and preconditions | Side effects (inventory, payment, notifications, audit) |
|---|---|---|---|---|---|
| [*] | Requested | Return requested | CU | Fulfillment Delivered or Collected; quantity ≤ delivered; within policy window | Seller notified |
| Requested | Approved | Approve | SO | — | Customer notified with return instructions |
| Requested | Declined | Decline | SO | Reason | Customer notified |
| Approved | Goods received | Receive goods | SO | — | — |
| Goods received | Inspected | Record inspection | SO | Outcome per item | Sellable items: restock movement; others: non-sellable record |
| Inspected | Resolved | Resolve | SO | — | Refund obligation for accepted items if payment received; customer notified |

| Aspect | Specification |
|---|---|
| Forbidden transitions | Restocking before inspection; returning more than delivered; returns for orders not Delivered or Collected. |
| Timeout behavior | Return window per store policy (minimum standards pending OI-021). |
| Idempotency | Inspection recorded once per item. |
| Failure recovery | — |
| Requirements | FR-RET-007 to FR-RET-011, FR-INV-021, FR-INV-024 |
| Decisions | RD-A03, RD-A10 |

## 11. SM-10 — Refund

*Entity:* Refund obligation. TeleCart records refunds; the seller transfers money directly (RD-A10). Targets are provisional and subject to legal review. Refund completion (Completed) is separate from dispute closure (RD-F08): a completed refund does not resolve a dispute.

| State | Definition | Type |
|---|---|---|
| Required | Obligation created for a received amount. | initial |
| Acknowledged | Seller acknowledged (target within 24 h). | — |
| Initiated | Seller started the transfer (target within 3 business days). | — |
| Completed | Seller recorded the completed refund. | — |
| Failed | Transfer failed; obligation remains open. | — |
| Disputed | Customer disputes the refund. | — |
| Escalated | Case escalated to complaint handling. | — |
| Closed | Customer acknowledged, or dispute resolved. | terminal |

Initial state: Required. Terminal states: Closed.

```mermaid
stateDiagram-v2
    state "Required" as S_Required
    state "Acknowledged" as S_Acknowledged
    state "Initiated" as S_Initiated
    state "Completed" as S_Completed
    state "Failed" as S_Failed
    state "Disputed" as S_Disputed
    state "Escalated" as S_Escalated
    state "Closed" as S_Closed
    [*] --> S_Required: Obligation created
    S_Required --> S_Acknowledged: Acknowledge
    S_Acknowledged --> S_Initiated: Initiate
    S_Required --> S_Initiated: Initiate
    S_Initiated --> S_Completed: Record completion
    S_Initiated --> S_Failed: Record failure
    S_Failed --> S_Initiated: Retry
    S_Completed --> S_Closed: Customer acknowledges, or configurable dispute window ends without dispute (RD-F08)
    S_Completed --> S_Disputed: Dispute
    S_Disputed --> S_Escalated: Escalate
    S_Required --> S_Escalated: Overdue escalation
    S_Escalated --> S_Closed: Resolved
    S_Disputed --> S_Closed: Dispute resolved
```

| From | To | Event | Actor | Guards and preconditions | Side effects (inventory, payment, notifications, audit) |
|---|---|---|---|---|---|
| [*] | Required | Obligation created | SY | Received amount exists | Owner and customer notified |
| Required | Acknowledged | Acknowledge | SO | — | — |
| Acknowledged | Initiated | Initiate | SO | — | — |
| Required | Initiated | Initiate | SO | — | — |
| Initiated | Completed | Record completion | SO | Amount ≤ remaining refundable; method, date, reference | Customer notified; payment status updated |
| Initiated | Failed | Record failure | SO | Reason | Customer notified |
| Failed | Initiated | Retry | SO | — | — |
| Completed | Closed | Customer acknowledges, or configurable dispute window ends without dispute (RD-F08) | CU / SY | Dispute window duration is an unresolved policy dependency (OI-046); no default | Refund completion and dispute closure recorded separately |
| Completed | Disputed | Dispute | CU | — | Seller notified |
| Disputed | Escalated | Escalate | SY / AD | Not resolved by seller | Complaint case |
| Required | Escalated | Overdue escalation | SY | Targets exceeded | Complaint case; administrator visibility |
| Escalated | Closed | Resolved | AD | Resolution recorded | Parties notified |
| Disputed | Closed | Dispute resolved | SO / CU / AD | Recorded dispute resolution (RD-F08) | Dispute closure recorded separately from refund completion |

| Aspect | Specification |
|---|---|
| Forbidden transitions | Completed amount exceeding the received amount; recording the same refund twice; TeleCart initiating or holding funds. |
| Timeout behavior | Provisional targets: acknowledge 24 h; initiate 3 business days (OI-017). Overdue obligations are shown and may be escalated. |
| Idempotency | Refund recording is idempotent per obligation and reference. |
| Failure recovery | — |
| Requirements | FR-RET-005, FR-RET-012 to FR-RET-014, FR-RET-019, FR-RET-020 |
| Decisions | RD-A10 |

## 12. SM-11 — Notification delivery

*Entity:* Notification event. Provider accepted means Telegram (or the email provider) accepted the message. It does not prove delivery or reading (RD-D07).

| State | Definition | Type |
|---|---|---|
| Pending | Created through the outbox with the business change. | initial |
| Processing | Being sent. | — |
| Provider accepted | Provider accepted the message. | terminal |
| Retry scheduled | Temporary failure; retry with backoff. | — |
| Failed | Permanent failure or retries exhausted; dashboard fallback. | terminal |
| Suppressed | Not sent: no messaging permission, chat unlinked or blocked. | terminal |

Initial state: Pending. Terminal states: Provider accepted, Failed, Suppressed.

```mermaid
stateDiagram-v2
    state "Pending" as S_Pending
    state "Processing" as S_Processing
    state "Provider accepted" as S_Provider_accepted
    state "Retry scheduled" as S_Retry_scheduled
    state "Failed" as S_Failed
    state "Suppressed" as S_Suppressed
    [*] --> S_Pending: Business event committed
    S_Pending --> S_Processing: Worker picks event
    S_Processing --> S_Provider_accepted: Provider success
    S_Processing --> S_Retry_scheduled: Temporary failure
    S_Retry_scheduled --> S_Processing: Backoff elapsed
    S_Processing --> S_Failed: Permanent failure or attempts exhausted
    S_Pending --> S_Suppressed: No permission or unlinked
```

| From | To | Event | Actor | Guards and preconditions | Side effects (inventory, payment, notifications, audit) |
|---|---|---|---|---|---|
| [*] | Pending | Business event committed | SY | Same transaction as the business change | — |
| Pending | Processing | Worker picks event | SY | Not already processing | — |
| Processing | Provider accepted | Provider success | SY | — | Delivery log |
| Processing | Retry scheduled | Temporary failure | SY | Attempts remaining | Delivery log |
| Retry scheduled | Processing | Backoff elapsed | SY | — | — |
| Processing | Failed | Permanent failure or attempts exhausted | SY | — | Delivery log; dashboard shows the event; backlog alert if threshold exceeded |
| Pending | Suppressed | No permission or unlinked | SY | — | Delivery log; dashboard shows the event |

| Aspect | Specification |
|---|---|
| Forbidden transitions | Sending a second message for the same event and recipient after Provider accepted; rolling back the business change because of notification failure. |
| Timeout behavior | Target: ≥ 99% of eligible notifications accepted within 5 minutes. |
| Idempotency | Each event and recipient is sent at most once after acceptance; bot callback actions are idempotent. |
| Failure recovery | Events left in Processing after a crash return to Pending and are retried. |
| Requirements | FR-NOTIF-016 to FR-NOTIF-019, FR-NOTIF-023 |
| Decisions | RD-D07, RD-B12 |

## 13. Cross-state compatibility matrix

| Order | Payment | Fulfillment | Reservation | Return | Refund | Valid | Note |
|---|---|---|---|---|---|---|---|
| Pending confirmation | Unpaid | Not started | Active | — | — | Valid | Waiting for seller |
| Confirmed | Awaiting payment / Pending verification / Verification failed | Not started, Preparing or (pickup) Ready for pickup | Active | — | — | Valid | RD-U01 (resolves OI-094): pickup may be made Ready before verification; collection, dispatch, settlement and completion wait for verification |
| Confirmed | Awaiting payment / Pending verification / Verification failed / Mismatch reconciliation / Reconciliation required / Reconciliation escalated | Not started, Preparing or Ready for pickup | Released (maximum hold) | — | — | Valid | RD-U04: 48 hours after the payable time the stock is released once and the claim kept; ordinary fulfillment refused; a payment found later is a late payment (refund obligation, order Cancelled) |
| Confirmed | Reconciliation required / Reconciliation escalated | Not started or Preparing | Reconciliation hold | — | — | Valid | Fulfillment blocked |
| Confirmed | Verified | Preparing, Dispatched, Out for delivery, Ready for pickup | Active (before handover) / Consumed (after) | — | — | Valid | Normal online path |
| Confirmed | Cash due | Preparing, Dispatched, Out for delivery, Ready for pickup, Delivered | Active / Consumed | — | — | Valid | Cash collected at handover |
| Completed | Verified or Cash collected | Delivered or Collected | Consumed | — or any | — or any | Valid | Returns and refunds may follow completion |
| Completed | Partially refunded / Refunded / Refund pending | Delivered or Collected | Consumed | Resolved | Required…Closed | Valid | Post-completion return |
| Cancelled | Refund pending / Refunded | Returned to seller | Consumed | — | Required…Closed | Valid | Undelivered goods returned |
| Cancelled | Void, Refund pending or Refunded | Cancelled | Released | — | — or Required…Closed | Valid | Cancelled before handover |
| Expired | Void or Expired | Cancelled | Released | — | — | Valid | Confirmation or payment expiry |
| Expired | Refund pending / Refunded | Cancelled | Released | — | Required…Closed | Valid | Late payment refunded; order not reactivated |
| Rejected | Void | Cancelled | Released | — | — | Valid |  |
| Completed | Cash due | Delivered | Consumed | — | — | **Invalid** | Completed order with unrecorded cash collection |
| Confirmed | Awaiting payment (online) | Dispatched or Collected | Consumed | — | — | **Invalid** | Online order fulfilled without verified payment |
| Any | Any | Any | Active and Consumed for the same reservation | — | — | **Invalid** | A reservation ends exactly once |
| Confirmed (after Expired) | Verified | Any | Any | — | — | **Invalid** | Expired order silently reactivated by late payment |
| Confirmed | Reconciliation required | Dispatched | Consumed | — | — | **Invalid** | Fulfillment during reconciliation |
| Confirmed | Mismatch reconciliation | Dispatched or Collected | Consumed | — | — | **Invalid** | Fulfillment with an unresolved payment mismatch (RD-F01) |
| Expired | Expired | Cancelled | Released | — | — | **Invalid** if the payment was in Mismatch reconciliation | Mismatch expired by the ordinary deadline (RD-G09) |
| Confirmed (cancellation request Submitted) | Verified or Cash due | Dispatched | Consumed | — | — | **Invalid** | Dispatch during a pending cancellation request (RD-G02) |
| Cancelled | Any | Collected | Consumed | — | — | **Invalid** | Uncollected-pickup cancellation of a collected order (RD-G01) |
| Any (test order) | Any | Any | Any | — | — | **Invalid** if counted in sales, KPIs or real inventory | Test orders are isolated (RD-F04) |
| Cancelled | Verified | Cancelled | Released | — | — | **Invalid** | Paid cancellation without refund obligation |
| Confirmed | Verified / Cash due / Cash collected | Any | Released by the maximum hold | — | — | **Invalid** | The 48-hour hold never applies to verified or cash orders (RD-U04) |
| Completed | Cash collected with a cash difference | Delivered or Collected | Consumed | — | — | **Invalid** | Completion with an unresolved cash difference (RD-U02) |
| Any | Any | Any | Any | Inspected | — | **Invalid** if sellable units restocked exceed units received or deducted | Restock only after inspection, once (FR-INV-021, RD-A03) |
| Any | Refunded | Any | Any | Any | Completed > received | **Invalid** | Refund exceeding received amount |
| Store Closed | — | — | — | Open | Required / Initiated / Failed / Disputed / Escalated | **Invalid** | Closed store with unresolved obligations |

## 14. Customer-facing progress labels

Customers see simple labels derived from the internal states.

| Customer label | Derived from |
|---|---|
| Waiting for the seller | Order Pending confirmation |
| Accepted — please pay | Confirmed; payment Awaiting payment or Verification failed |
| Payment being checked | Pending verification, Reconciliation required or Reconciliation escalated |
| Payment needs attention | Mismatch reconciliation or Verification failed |
| Preparing your order | Confirmed; payment Verified or Cash due; fulfillment Preparing |
| On the way | Dispatched or Out for delivery |
| Ready for pickup | Ready for pickup |
| Delivery problem | Delivery failed |
| Completed | Completed |
| Cancelled / Not accepted / Expired | Cancelled, Rejected or Expired, with the reason |
| Refund in progress | Any refund obligation not Closed |

## PROMPT-014B.3 note

SM-04 §5a: the quote revision rule is replaced by RD-P02 (up to two revisions, version check on acceptance, serialized with expiry) and the deadline rules of RD-P05 are added. Approved, not implemented. Open: OI-087, OI-088.

## PROMPT-016A note: states built

Built for the order: Pending confirmation (initial), Expired and Cancelled, with the transitions "Confirmation deadline passed" (system) and "Customer cancels" (customer); every transition is written to the status history with its actor, and the database refuses any other status (`ck_customer_order__status`). The other states and transitions of this machine are unchanged and not built (PROMPT-016B and 016C); a later migration widens the check. Reservation: Active → Released on both transitions, exactly once. Quote states and the RD-R01 reminder rule are design only.

## PROMPT-016B note: confirmation, quotes and acceptance built

Built ([IMP-026](../05-implementation-planning/PROMPT_016B_IMPLEMENTATION_RECORD.md)), following §5a: the order states **Awaiting customer acceptance**, **Confirmed** and **Rejected** join those of PROMPT-016A (migration `V202612250001` widens `ck_customer_order__status`). Transitions, each on the locked order row with status history, audit and an outbox event in the same transaction:

| From | Event (actor) | To | Reservation | Quote |
|---|---|---|---|---|
| Pending confirmation (pickup) | Seller confirms, before the confirmation deadline | Confirmed | Stays Active | — |
| Pending confirmation (delivery) | Seller sends quote version 1, before the confirmation deadline | Awaiting customer acceptance | Stays Active | v1 Open; the confirmation deadline ends |
| Awaiting customer acceptance | Seller revises (versions 2 and 3 only, before the open version expires) | Awaiting customer acceptance | Stays Active | previous Superseded, new Open; expiry `min(issued + 2 h, v1 issued + 4 h)` (RD-Q01) |
| Awaiting customer acceptance | Customer accepts the latest open version, before it expires | Confirmed | Stays Active | Accepted; fee and total copied to the order |
| Awaiting customer acceptance | Customer declines | Cancelled (`QUOTE_DECLINED`) | Released once | Declined |
| Awaiting customer acceptance | Quote expires (system) | Expired (`QUOTE_EXPIRED`) | Released once | Expired |
| Pending confirmation or Awaiting customer acceptance | Seller rejects with a reason (allowed for restricted sellers, RD-G06) | Rejected (`SELLER_REJECTED`) | Released once | open version Withdrawn |

Reminder (RD-Q02, RD-R01): written with the version only when more than 30 minutes remain at issue (exactly 30 minutes: none), due 30 minutes before expiry, cancelled by every exit from the version, and acted on only if the version is still the latest open one and unexpired. Payment states (Awaiting payment, Cash due) are **not** built: a Confirmed order has no payment deadline until PROMPT-016C.

## PROMPT-016C note: payment, fulfillment and settlement built

Built ([IMP-027](../05-implementation-planning/PROMPT_016C_IMPLEMENTATION_RECORD.md)). Migration `V202612250002` adds the order's SM-05 payment status and SM-06 fulfillment status (approved names), the Completed order state, the instruction snapshot, payment events, refund obligations and the customer messaging permission. Owner refinements: RD-T02 (report without image; owner may verify before a report), RD-T03 (pickup code with recorded override), RD-T04 (reminder at exactly 30 minutes).

| Machine | Transition built | Notes |
|---|---|---|
| SM-05 | Unpaid → Awaiting payment (online) or Cash due (cash), in the transaction that confirms the order (seller confirmation of a pickup order, customer acceptance of a quote) | Instruction snapshot written once; deadline = payable time + 30 min (platform setting), reconciliation deadline + 24 h; an online method that is not Active refuses the confirmation (`PAYMENT_METHOD_UNAVAILABLE`) |
| SM-05 | Awaiting payment / Verification failed → Pending verification (customer report) | RD-T02; a report during reconciliation is recorded without a status change |
| SM-05 | → Verified (owner, checklist, exact amount and currency, duplicate reference acknowledged) from Awaiting payment, Pending verification, Verification failed, Reconciliation required or escalated, Mismatch (balance) | Reservations on hold return to Active |
| SM-05 | → Verification failed; → Mismatch reconciliation; Mismatch → Refund pending (order Cancelled) | RD-F01, RD-G09 |
| SM-05 | Deadline passed → Reconciliation required (reservations on hold); window ended → Expired (order Expired, reservations Released once) or Reconciliation escalated (undecided report) | System job, idempotent; mismatch cases are only flagged at window end |
| SM-05 | Expired → Refund pending (late payment) | Order stays Expired |
| SM-05 | Cash due → Cash collected | A different amount is recorded and blocks completion |
| SM-06 | Not started → Preparing → Ready for pickup → Collected; Not started/Preparing → Dispatched → Out for delivery → Delivered; Delivery failed → Out for delivery (redelivery) or Returned to seller; Ready for pickup → Cancelled (uncollected, after the deadline) | Dispatch and collection consume reservations and deduct on-hand once; returned goods are not restocked before inspection |
| SM-04 | Confirmed → Completed (fulfillment Delivered/Collected and payment Verified/Cash collected, no cash difference); Confirmed → Cancelled (mismatch, returned, uncollected); Confirmed → Expired (payment) | Completion is automatic in the transaction of the last condition; completion time is server time |

The 016B reminder rule above ("exactly 30 minutes: none") is superseded by RD-T04: exactly 30 minutes queues one reminder due at once.

Guards after the independent review: Start preparing and Ready for pickup are allowed while payment is Awaiting payment, Pending verification, Verification failed, Verified or Cash due (FR-FUL-008), and refused during mismatch and reconciliation (§13); the SM-06 compatibility-matrix wording that blocks Ready before verification is open as OI-094. Evidence can be rejected only after a customer report (or Not received during reconciliation); a mismatch can also be recorded after a rejection (RD-F01). At most one undecided customer report exists at a time.

## PROMPT-017 note: cancellation, returns, refunds and exceptions built

Built ([IMP-028](../05-implementation-planning/PROMPT_017_IMPLEMENTATION_RECORD.md)), migration `V202612250003`.

| Machine | Transitions built | Notes |
|---|---|---|
| SM-08 | Submitted → (Approved) → Executed; Submitted → Declined (reason required) | Withdrawal by the system stays disabled (RD-G04); approval needs a payment decision first when a claim is undecided |
| SM-04 | Confirmed → Cancelled (cancellation approved, missing stock, payment after stock release) | Release once; refund obligation when paid |
| SM-09 | Requested → Approved / Declined → Goods received → Inspected → Resolved | Exchange stops at Inspected (OI-100); a resolution is REFUND, NO_PAYMENT_RECEIVED or NOTHING_RECEIVED |
| SM-10 | Required → Acknowledged → Initiated → Completed / Failed (→ Initiated); Completed → Disputed → Escalated → Closed; Completed → Closed (customer acknowledges) | Exact-amount completion once; administrator escalation and closure |
| SM-05 | Verified / Cash collected → Refund pending → Partially refunded / Refunded; cash difference events keep Cash collected | Completion allowed with refund statuses |
| Reservation | Active / Reconciliation hold → Released at the 48-hour maximum hold (stock_released_at) | Not for verified or cash orders (RD-U04) |

## PROMPT-017.1 note: exchanges, claims and corrections built

Implemented in PROMPT-017.1 ([IMP-029](../05-implementation-planning/PROMPT_0171_IMPLEMENTATION_RECORD.md)); no new order state.

- **SM-09 (returns)**: kind FAULT_CLAIM added (after the return period; reasons other than changed mind; seller approves or declines; a decline opens an administrator case). An inspected EXCHANGE or FAULT_CLAIM moves to Resolved with resolution EXCHANGED when its replacement order completes, or with REFUND when resolved as a refund while no proposal is open or accepted.
- **Exchange proposal** (new sub-machine): Open → Accepted (customer, within 2 hours; creates the replacement order) / Declined / Expired (job); Accepted → Completed (replacement completed) / Cancelled (replacement ended before handover). One open or accepted proposal per request.
- **SM-04 replacement orders**: `order_kind REPLACEMENT`, created Confirmed and linked to the original order; payment NOT_REQUIRED when the credit covers it (counts as settled for completion); otherwise the usual payment states. Cancellation requests and returns of a replacement are refused.
- **Financial correction** (new sub-machine): Pending → Approved / Rejected / Stale (administrator); completion is blocked while Pending.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial state machines. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
| 1.2.0 | 2026-12-17 | TASK-005 | Checkpoint G: SM-02 closure guards (RD-G10); SM-04 restricted reject and uncollected pickup cancellation (RD-G06, RD-G01); SM-05 mismatch window and escalation (RD-G09); SM-06 dispatch guard and collection deadline (RD-G02, RD-G01); SM-08 withdrawal disabled (RD-G04); compatibility rows. |
| 1.3.0 | 2026-12-22 | TASK-014B.1 | §5a: SM-04 revision for order requests (Awaiting customer acceptance, 2-hour deadline, payment deadline from acceptance, pickup without second acceptance); design for the ordering milestone. |
| 1.4.0 | 2026-12-23 | TASK-014B.3 | SM-04 §5a: quote revisions (RD-P02) and deadline rules (RD-P05). |
| 1.5.0 | 2026-12-24 | PROMPT-016A | States and transitions built in PROMPT-016A identified; machine unchanged. |
| 1.6.0 | 2026-12-24 | PROMPT-016B | Confirmation, rejection, quotes, revisions, acceptance, decline, quote expiry and reminders built (PROMPT-016B note); machine unchanged. |
| 1.7.0 | 2026-12-25 | PROMPT-016C | PROMPT-016C note: SM-05, SM-06 and SM-04 completion built; RD-T02 to RD-T04 refinements; 016B reminder boundary superseded by RD-T04. Nothing deleted. |
| 1.8.0 | 2026-12-25 | PROMPT-017 | Compatibility matrix reconciled with RD-U01, RD-U02 and RD-U04; PROMPT-017 implementation note (SM-04, SM-05, SM-08, SM-09, SM-10, reservation). |
| 1.9.0 | 2026-12-25 | PROMPT-017.1 | PROMPT-017.1 note: FAULT_CLAIM and EXCHANGED (SM-09), exchange proposal and financial correction sub-machines, replacement orders (SM-04). Nothing deleted. |
