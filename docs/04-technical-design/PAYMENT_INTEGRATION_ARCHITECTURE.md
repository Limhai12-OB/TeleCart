# TeleCart — Payment Integration Architecture

| Attribute | Value |
|---|---|
| Document ID | TD-021 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Design manual KHQR/bank-transfer verification, cash on delivery/pickup, reconciliation, refunds and the future provider boundary. |
| Related documents | [Payment Management Workflow](../02-workflows/PAYMENT_MANAGEMENT_WORKFLOW.md), [State Machines SM-05, SM-10](../02-workflows/STATE_MACHINES.md), [Data Integrity and Concurrency §8](DATA_INTEGRITY_AND_CONCURRENCY.md#8-payment-correctness-rd-a02-rd-f01-rd-g09) |
| Source references | PROMPT-005 §29; RD-A02, RD-A05, RD-A10, RD-B04, RD-F01, RD-F02, RD-F08, RD-G03, RD-G09 |

---

> **TeleCart never receives, holds, pools, escrows, settles or transfers customer funds (INV-018).** It records seller decisions about money that moves directly between customer and seller. No bank, KHQR or National Bank of Cambodia API is integrated or assumed (RD-E15, OI-044).

## 1. Payment methods

| Method | Flow | Payment states used |
|---|---|---|
| KHQR (manual) | Seller's KHQR image/details shown after acceptance; customer pays in their banking app; uploads evidence; seller checks actual receipt | Awaiting payment → Pending verification → Verified (or failure/mismatch/reconciliation) |
| Bank transfer (manual) | Same with account name, bank and account number | Same |
| Cash on delivery | Payment collected at handover; seller records cash | Cash due → Cash collected |
| Cash on pickup | Same at pickup; collection and cash recorded together | Cash due → Cash collected |
| Simulated (test orders only) | No instructions with real account details | Simulated transitions only (TD-024) |

## 2. Payment account configuration and security (RD-B04, RD-F02)

| Step | Control |
|---|---|
| Edit | `updatePaymentMethod` requires recent re-authentication (FR-AUTH-017) and seller Active (Restricted cannot change, RD-B06) |
| Storage | Account number envelope-encrypted, last four digits for display; KHQR image stored privately and served to customers only through their own confirmed order |
| Ownership verification | Capability not defined (OI-028); proposed manual procedure: flagged changes require administrator review with seller-provided evidence before the method is re-enabled |
| Suspicious changes | Rules (TD-018 §3, proposed) set status `TEMPORARILY_DISABLED` for the affected online method only; cash methods stay available (FR-PAY-031); review in `payment_config_review` |
| Notifications and sessions | Security notification (bot + email) and revocation of other sessions in the same transaction (via outbox for messages) |
| Existing orders | Instruction snapshots are immutable; never silently redirected (INV-023) |
| Audit | Every change, flag and decision |

## 3. Order payment snapshot and instructions

At acceptance of an online-payment order, `payment_instruction_snapshot` copies method, account name, bank, encrypted account number and a **copy** of the KHQR object (new immutable object key), with amount and currency, and sets `payment_deadline = now() + configured deadline` (default 30 min, RD-A02; administrator bounds RD-B10). Customers fetch instructions only for their own order (`getPaymentInstructions`).

## 4. Evidence and verification queue

- Evidence upload (`submitPaymentEvidence`): image types by signature, ≤ 10 MB (proposed), SHA-256, private bucket; optional transaction reference normalized for duplicate detection; payment → *Pending verification*; seller notified.
- Queue (`listReconciliationQueue`): Pending verification, Verification failed (with new evidence), Reconciliation required/escalated, Mismatch reconciliation — ordered by deadline.
- Verification (`verifyPayment`): seller confirms the full amount in the order currency was received in the snapshot account (`recipientConfirmed`); duplicate reference checks (INV-019); → *Verified*; fulfillment unblocked; reservations back to Active if on hold.
- Rejection (`rejectPaymentEvidence`): not received / incorrect recipient / duplicate reference → *Verification failed*; customer may submit again before the order ends.
- Mismatch (`recordPaymentMismatch`): amount, currency or recipient mismatch → *Mismatch reconciliation*; evidence and snapshot preserved; verification and fulfillment refused until resolved by a verified balance payment (`verifyPayment` with balance → *Verified*) or cancellation with refund of the amount actually received (`recordReconciliationOutcome CANCEL_WITH_REFUND`). Incorrect recipient: TeleCart records that the store account did not receive the money and does not act on funds it does not control (RD-F01).

## 5. Deadlines and reconciliation

```mermaid
stateDiagram-v2
    direction LR
    AP: Awaiting payment
    PV: Pending verification
    VF: Verification failed
    MR: Mismatch reconciliation
    RR: Reconciliation required (24 h window)
    RE: Reconciliation escalated
    V: Verified
    EX: Expired (order Expired)
    RP: Refund pending
    AP --> PV: evidence
    PV --> V: verified
    PV --> VF: rejected
    VF --> PV: new evidence
    PV --> MR: mismatch
    RR --> MR: mismatch (RD-G09)
    RE --> MR: mismatch (RD-G09)
    AP --> RR: payment deadline
    PV --> RR: payment deadline
    VF --> RR: payment deadline
    MR --> MR: payment deadline (no expiry; reservations held) / window end (escalation flag)
    RR --> V: verified within window
    RR --> EX: not received / window end without evidence
    RR --> RE: window end with unresolved evidence
    RE --> V: verified
    RE --> EX: not received confirmed
    MR --> V: balance verified
    MR --> RP: cancel with refund of amount received
    EX --> RP: late payment recorded (order stays Expired)
```

| Deadline | Applies to | Effect | Never |
|---|---|---|---|
| Ordinary payment deadline (default 30 min) | Awaiting payment, Pending verification, Verification failed | → Reconciliation required; reservations → hold; DEADLINE case with window end = deadline + 24 h | Applied to Mismatch reconciliation (RD-G09) |
| Mismatch at payment deadline | Mismatch reconciliation | Reservations → hold; MISMATCH case window end = deadline + 24 h | Expiry or release |
| Reconciliation window end (24 h) | DEADLINE case | No evidence → order and payment Expired, reservations released; evidence unresolved → Reconciliation escalated (held) | Discard evidence |
| Reconciliation window end | MISMATCH case | Escalation flag; seller and administrators alerted; held | Expiry, release, automatic refund or recovery |

Indefinite holds are prevented operationally: escalated cases are visible in the seller queue and the administrator escalation list, alert after a configurable age (proposed 24 h after escalation), and resolution authority for neglected cases is OI-051. No automatic fund recovery capability exists or is assumed.

**Late payment.** If money arrives after the order ended (Expired or Cancelled), the seller records `LATE_PAYMENT_AFTER_END`: payment → Refund pending, refund obligation for the received amount; the order is **not** reactivated and **no stock is re-reserved** (INV-017; RD-A02 "never silently reactivated").

## 6. Cash on delivery and pickup (RD-A05, RD-F03)

| Rule | Design |
|---|---|
| Eligibility | Method enabled in store settings; delivery zones for COD; pickup location for cash on pickup |
| Recording | `recordCashCollection` (amount, currency, time, actor, order reference); must equal order total in order currency (a different amount is a mismatch handled by the seller with a note — no tolerance) |
| Pickup | `recordCollection` with `cash` records collection and cash in one transaction |
| Delivery | Dispatch allowed for COD; Delivered does not complete the order until cash is recorded (INV-016) |
| Duplicates | Unique CASH_COLLECTED decision per order; redelivery never collects twice (RD-F03) |
| Failed delivery | Delivery failed → redelivery or Returned to seller; no cash recorded; order Cancelled when returned, no refund obligation (nothing received) |
| Refunds | Approved returns after cash collected → refund obligation (SM-05 Cash collected → Refund pending) |

## 7. Refunds and disputes (RD-A10, RD-F08, RD-G03)

| Concept | Meaning | Record |
|---|---|---|
| Refund obligation | TeleCart records that the seller owes the customer an amount | `refund` (Required) created in the transaction that caused it |
| Refund initiation | Seller states they started the transfer | `refund.initiated_at` (Initiated) |
| Refund evidence | Seller's method, date, reference; optional evidence upload (future) | `refund` fields, `refund_allocation` |
| Verified refund completion | Seller records completion; customer sees it; **TeleCart does not verify bank movements** | Completed |
| Dispute closure | Customer acknowledgment or recorded dispute resolution; separate from completion | `dispute_status`, Closed; dispute window pending OI-046 (no automatic closure until approved) |

Breakdown (RD-G03): allocations `MERCHANDISE` and `DELIVERY_FEE`; delivery-fee allocation permitted only if the order's policy snapshot says `YES` or `CONDITIONAL` (with seller note), never above the delivery fee charged; total never above received minus already refunded. Provisional targets: acknowledge 24 h, initiate 3 business days (overdue → escalation). Legal minimums remain OI-021 / OI-032.

## 8. Future provider boundary (P2, conditional)

```mermaid
flowchart LR
    PCS[PaymentCommandService] --> PVP[[PaymentVerificationProvider port]]
    PVP --> MAN[ManualSellerVerification\nP0 implementation]
    PVP -.-> BK[BakongKhqrVerification\nP2, only with approved access]
```

`PaymentVerificationProvider` (in `payment.api`) exposes `requestVerification(order, submission)` returning *needs seller decision* for the manual implementation. A future automated adapter could return a provider fact (reference, amount, timestamp) that the seller or a rule still confirms; dynamic KHQR generation (FR-PAY-026) would be a separate `PaymentInstructionProvider`. Neither is implemented; neither assumes access to National Bank of Cambodia or bank APIs (OI-044).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
