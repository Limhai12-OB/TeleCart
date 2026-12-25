# TeleCart — Payment management workflow

| Attribute | Value |
|---|---|
| Document ID | WF-07 |
| Version | 1.7.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-25 |
| Purpose | Record direct customer-to-seller payments, seller verification, reconciliation and refunds. TeleCart never receives, holds or transfers customer funds. |
| Scope | Release applicability: P0 (receipts P1) |
| Related documents | [Workflow Index](WORKFLOW_INDEX.md), [State Machines](STATE_MACHINES.md), [Functional Requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md) |
| Source references | Requirement references below; RD decisions via the [Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) |

---

## 1. Definition

| Field | Value |
|---|---|
| Workflow ID | WF-07 |
| Name | Payment management |
| Actors | Customer; store owner; system; administrator (escalations, configuration review) |
| Trigger | An order is confirmed, or a payment event occurs. |
| Preconditions | Order Confirmed; store has enabled payment methods. |
| Decision points | Does the received payment match amount, currency and recipient? Is the reference new? Was it received before the order ended? |
| Business rules | BR-B010, BR-D007, BR-D008, BR-D009, BR-D010, BR-D012, BR-D013, BR-D019, BR-D024 |
| Required data | DR-016, DR-018, DR-019, DR-020, DR-025 |
| State transitions | SM-05, SM-07 (reconciliation hold), SM-10 |
| Authorization boundaries | Owner verifies own store's payments; customers submit evidence for own orders; evidence private. |
| Tenant boundaries | Evidence files and payment records are store-scoped and privately stored. |
| Notifications | Payment instructions, evidence submitted, verified, failed, reconciliation, refund events. |
| Audit events | Verification decisions, reconciliation outcomes, configuration changes, refunds. |
| Postconditions | Payment status consistent with order and fulfillment; no funds handled by TeleCart. |
| Release applicability | P0 (receipts P1) |
| Requirement references | FR-PAY-001 to FR-PAY-031, FR-RET-005, FR-RET-012 to FR-RET-014, FR-RET-019, FR-RET-020 |

## 2. Diagram

```mermaid
flowchart TD
    A[Confirmed - instructions snapshot] --> B[Customer pays seller directly]
    B --> C[Evidence submitted]
    C --> D{Seller checks actual receipt}
    D -- Match --> V[Verified]
    D -- Mismatch / not received --> F[Verification failed]
    F --> C
    A -->|deadline 30 min| R[Reconciliation required - 24 h]
    C -->|deadline passed| R
    R -- Verified --> V
    R -- Not received / no evidence --> X[Expired - stock released]
    R -- Evidence unresolved at 24 h --> E[Escalated - stock held]
    E --> V
    E --> X
```

## 3. Main flow

1. System shows the payment instruction snapshot captured at confirmation (FR-PAY-006, FR-PAY-029).
2. Customer pays the seller directly and submits evidence (FR-PAY-009).
3. Seller checks actual receipt: amount, currency, recipient and reference (FR-PAY-010, FR-PAY-011).
4. Seller records Verified; fulfillment is unblocked.

## 4. Alternative flows

- See sub-workflows WF-07.01 to WF-07.16 below.

## 5. Exception flows

- Payment deadline passes → reconciliation (WF-07.11, WF-07.13).
- Mismatches (WF-07.07 to WF-07.10). A mismatch is never expired by the ordinary payment deadline; the 24-hour reconciliation window applies and unresolved cases are escalated with reservations held (RD-G09).

## 6. Sub-workflows

TeleCart never receives, holds or transfers customer funds in any sub-workflow.

| ID | Sub-workflow | Trigger | Steps | Outcome | Requirements |
|---|---|---|---|---|---|
| WF-07.01 | Manual KHQR payment | Order confirmed with KHQR | Customer scans the seller's own KHQR from the instruction snapshot and pays the seller directly; submits evidence. | Pending verification | FR-PAY-002, FR-PAY-009, IR-PAY-001 |
| WF-07.02 | Manual bank transfer | Order confirmed with bank transfer | Customer transfers to the seller's account shown in the snapshot; submits evidence with reference. | Pending verification | FR-PAY-003, FR-PAY-009, IR-PAY-002 |
| WF-07.03 | Cash on delivery | Order confirmed with cash on delivery | Payment Cash due; dispatch allowed; seller records cash with actor, amount, currency and time at or after delivery. | Cash collected; completion when Delivered | FR-PAY-004, FR-PAY-018, FR-FUL-007 |
| WF-07.04 | Cash on pickup | Order confirmed with cash on pickup | Payment Cash due; seller records cash at collection. | Cash collected; completion when Collected | FR-PAY-004, FR-PAY-018, FR-FUL-009 |
| WF-07.05 | Payment evidence submission | Customer has paid | Customer uploads a screenshot and/or reference; stored privately; seller notified. | Pending verification (evidence is not proof) | FR-PAY-009, FR-PAY-010, FR-PAY-024 |
| WF-07.06 | Manual payment verification | Evidence submitted or seller checks account | Seller confirms receipt in their own bank or KHQR records using the checklist. | Verified, or Verification failed with reason | FR-PAY-011, FR-PAY-012, FR-PAY-014 |
| WF-07.07 | Incorrect amount | Received amount differs from order total | Seller records amount mismatch; payment → Mismatch reconciliation; order held; evidence and snapshot preserved; resolved by a verified balance payment or cancellation with refund of the amount received (RD-F01). Never accepted automatically. | Verified after a verified balance payment, or Cancelled with refund | FR-PAY-030, FR-PAY-017 |
| WF-07.08 | Incorrect currency | Payment in another currency | Seller records currency mismatch; payment → Mismatch reconciliation; same resolution as WF-07.07; no exchange-rate or tolerance rule (RD-F01). | As WF-07.07 | FR-PAY-030 |
| WF-07.09 | Incorrect recipient | Customer paid another account | Seller records that no money was received in the store account; TeleCart does not act on funds it does not control; customer is told to resolve with the recipient; order not fulfilled (RD-F01). | Verification failed or Expired | FR-PAY-030, FR-PAY-012 |
| WF-07.10 | Duplicate transaction reference | Reference already used on another order | System flags the duplicate; seller must confirm a separate receipt; a reference is never accepted as two payments. | Verification failed unless a distinct receipt is confirmed | FR-PAY-013, INV-019 |
| WF-07.11 | Expired payment | Payment deadline (default 30 min) passes without verification | Payment → Reconciliation required; fulfillment blocked; reservations on hold; both notified. | Reconciliation (WF-07.13) | FR-PAY-015, FR-INV-007 |
| WF-07.12 | Late payment | Payment received after the order ended | Seller records late payment; refund obligation created; order stays Expired or Cancelled; customer may place a new order. | Refund pending | FR-PAY-028, FR-ORDER-018 |
| WF-07.13 | Reconciliation | Payment in Reconciliation required | Within 24 h the seller records: verified (order continues), not received (order Expired, stock released) or mismatch. At window end: no evidence → Expired; unresolved evidence → Reconciliation escalated with stock held and administrator visibility. | Verified, Expired or Reconciliation escalated | FR-PAY-016, FR-PAY-027 |
| WF-07.14 | Refund initiation | Refund obligation created | Seller acknowledges (target 24 h) and initiates (target 3 business days) the transfer directly to the customer. | Refund Acknowledged / Initiated | FR-RET-005, FR-RET-019 |
| WF-07.15 | Refund recording and verification | Seller transferred the refund | Seller records amount, method, date and reference; system enforces the received-amount limit; customer can acknowledge or dispute. | Completed → Closed, or Disputed → Escalated | FR-RET-012 to FR-RET-014, FR-RET-020 |
| WF-07.16 | Payment configuration change | Owner changes KHQR or bank details | Recent re-authentication (RD-F05); ownership verification where available; change audited; security notification; other sessions revoked. A suspicious change disables the affected online methods until verified, cash methods stay available if eligible, and unverified instructions are never shown (RD-F02); existing orders keep snapshots. | New configuration applies to new confirmations only | FR-PAY-005, FR-PAY-029, FR-PAY-031, FR-AUTH-017 |

## PROMPT-014B.1 revision: payment after the final amount (design, ordering milestone)

Approved by Checkpoint O (RD-O05, RD-O06, RD-O11). Not implemented in PROMPT-014B.1.

- No payment is requested while the order waits for the seller or for the customer's acceptance of the final amount.
- The online payment deadline (D2.5 / RD-A02, 30 minutes) starts at the customer's acceptance, or at seller confirmation when no acceptance is needed (pickup without change).
- Eligibility is unchanged: cash on delivery with either delivery method, cash at pickup with store pickup, manual KHQR and manual bank transfer subject to ownership verification and review (S-1 protection kept). TeleCart never holds customer funds.
- The payment instruction snapshot is taken at the start of the payment deadline, as before.

## PROMPT-014B.3 revision (Checkpoint P)

The online payment deadline still starts only at acceptance of the latest quote version (RD-O11, RD-P02); an expired or superseded quote creates no payment obligation (RD-P05). Payment confirmation is never a bot button (RD-P03); the seller confirms in the Seller Mini App. Approved, not implemented.

## PROMPT-016C note (implemented)

Built ([IMP-027](../05-implementation-planning/PROMPT_016C_IMPLEMENTATION_RECORD.md)): payment instructions and deadlines, customer payment reports without images (RD-T02), manual verification with the checklist (never labelled automatic), mismatch with reservations on hold, 24-hour reconciliation and escalation, expiry with release once, late payments with a refund obligation, cash due and cash collected. Not built: evidence images (OI-076), refund settlement (OI-096), cash-difference resolution (OI-095), administrator escalation tooling (OI-097).

## PROMPT-017 note (implemented)

Built ([IMP-028](../05-implementation-planning/PROMPT_017_IMPLEMENTATION_RECORD.md)). Cash differences (RD-U02): the shortfall is collected, the excess returned or recorded as owed (CASH_EXCESS refund obligation), or the amount corrected with a reason (the original is kept); no waiver; a refusal opens an administrator case; completion waits until the difference is zero. Escalation cases (RD-U04) are opened for reconciliation, mismatches, cash differences, refund disputes and overdue refunds. A payment still unverified 48 hours after the payable time (`payments.max_unverified_hold_hours`) has its stock released once while the claim is kept; verification is then refused and a payment found later is a late payment with a refund obligation (order Cancelled, payment Refund pending). Verified and cash orders are never released by this rule.

## PROMPT-017.1 note (implemented, Checkpoint V)

See [IMP-029](../05-implementation-planning/PROMPT_0171_IMPLEMENTATION_RECORD.md). A replacement order is paid through the normal payment flow for the difference only (payment NOT_REQUIRED when the exchange credit covers it). Cash corrections that move the recorded amount toward or across the order total, corrections on completed orders and reductions of refund obligations are proposals approved by an administrator with recent MFA; completion waits while one is pending (RD-V07). On a completed order an approved correction keeps the recorded cash and creates a CASH_EXCESS obligation or a shortfall case from the corrected count. The approving administrator is recorded in the order history and audit log; the payment event keeps the seller as its actor (the event table allows no administrator actor). Excess cash still owed is shown with the payment.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial workflow. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
| 1.2.0 | 2026-12-17 | TASK-005 | Mismatch deadline behavior per RD-G09. |
| 1.3.0 | 2026-12-22 | TASK-014B.1 | Payment deadline starts at acceptance of the final amount (Checkpoint O), design only. |
| 1.4.0 | 2026-12-23 | TASK-014B.3 | Checkpoint P: payment deadline from acceptance of the latest version; no bot payment confirmation. |
| 1.5.0 | 2026-12-25 | PROMPT-016C | PROMPT-016C implementation note. |
| 1.6.0 | 2026-12-25 | PROMPT-017 | PROMPT-017 implementation note (Checkpoint U). |
| 1.7.0 | 2026-12-25 | PROMPT-017.1 | PROMPT-017.1 implementation note (Checkpoint V). |
