# TeleCart — Business Overview

| Attribute | Value |
|---|---|
| Document ID | TC-DISC-002 |
| Version | 1.2.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Related documents | [Product Vision](PRODUCT_VISION.md), [Business Decisions](BUSINESS_DECISIONS.md), [Business Policies](BUSINESS_POLICIES.md), [Product Scope](PRODUCT_SCOPE.md) |

---

## 1. Business context

Online retail in Cambodia commonly runs through social platforms: sellers post products on Facebook, TikTok or Telegram, and the sale itself happens in private chat. The seller answers questions, collects details, notes the order, checks stock, waits for a payment screenshot, arranges delivery and sends updates — all by hand.

TeleCart moves the repeatable part of that conversation into a structured storefront that runs inside Telegram, while leaving payment and delivery in the seller's hands. It is a **multi-tenant SaaS platform**: many independent stores share one platform, each isolated from the others.

The scale of this problem and sellers' willingness to change are hypotheses to be validated ([Market Validation Plan](MARKET_VALIDATION_PLAN.md)).

## 2. Product ecosystem

```mermaid
flowchart TB
    subgraph Customers
        C([Customer])
    end
    subgraph Sellers
        S([Store owner])
    end
    subgraph Platform team
        A([Platform administrator])
    end
    MA[Customer Telegram Mini App]
    WD[Seller Web Dashboard]
    BOT[Centralized TeleCart Bot]
    AD[Platform Administration Dashboard]
    CORE[(TeleCart platform<br/>stores, catalog, inventory,<br/>orders, payments records,<br/>notifications, audit)]

    C --> MA --> CORE
    S --> WD --> CORE
    S <--> BOT <--> CORE
    BOT -. order updates where permitted .-> C
    A --> AD --> CORE
    C == payment via KHQR, bank transfer or cash ==> S
```

The double arrow at the bottom is outside TeleCart: money moves directly from customer to seller (A10).

| Interface | Users | Main responsibilities |
|---|---|---|
| Customer Telegram Mini App | Customer | Storefront, categories, search, product details, variants, cart, checkout, payment instructions, payment proof submission, order history and tracking, cancellation and return requests, reorder, notifications |
| Seller Web Dashboard | Store owner | Registration and login, stores and customization, catalog, categories, inventory, orders, payment verification, fulfillment, returns and refunds, customer directory, analytics, import and export, settings |
| Centralized TeleCart Bot | Store owner; customer where permitted | Account linking, new order, payment, cancellation, return and low-stock notifications, accept/reject, fulfillment updates, customer order updates |
| Platform Administration Dashboard | Platform administrator | Seller verification, store administration and suspension, configuration and limits, complaints, prohibited products, usage monitoring, support, audit records |

## 3. Business actors

| Actor | Description | MVP |
|---|---|---|
| Customer | Telegram user buying from a store. Identified automatically through the Mini App (B2). One identity across stores; each store sees only its own records (B15). | Yes |
| Store owner | A seller (individual or business) who owns one or more stores (B5) and is the only seller-side role (B6). | Yes |
| Platform administrator | TeleCart staff who verify sellers, enforce policy and support users (B4, B13, C3.7). | Yes |
| Employee / staff | Store managers, inventory, order or finance staff. | **No — P2** |
| Telegram | External platform providing identity, Mini App hosting surface and bot messaging. | External |
| Payment providers and banks | Move money between customer and seller. Not integrated in the MVP. | External |
| Delivery providers | Used by sellers at their own choice. Not integrated in the MVP. | External |

## 4. Seller journey

```mermaid
flowchart LR
    R[Register with username and password] --> V[Submit phone and Telegram verification]
    R --> P[Create store and prepare catalog]
    V --> M[Manual review by administrator]
    M -->|approved| OK[Seller verified]
    M -->|rejected| FIX[Correct and resubmit]
    P --> SET[Complete required store setup:<br/>branding, payment methods,<br/>delivery/pickup, contact]
    OK --> PUB{Verified and setup complete?}
    SET --> PUB
    PUB -->|yes| LIVE[Publish store and share storefront link]
    LIVE --> OPS[Receive orders via bot and dashboard]
    OPS --> FUL[Accept, verify payment, fulfill]
    FUL --> GROW[Analyze, restock, export]
```

Key points:

1. A seller can prepare stores and products **before** verification (BR-B002) but cannot publish or accept orders until verified (BR-B001).
2. Onboarding should take under 10 minutes, excluding verification review (KPI-002).
3. The seller links their Telegram account to the TeleCart Bot to receive notifications and act on orders (B10, B11).

## 5. Customer journey

The primary journey is:

**Storefront → Product selection → Cart → Checkout → Stock reservation → Seller confirmation → Payment where required → Fulfillment → Completion.**

```mermaid
sequenceDiagram
    actor C as Customer
    participant MA as Mini App
    participant P as TeleCart platform
    participant B as TeleCart Bot
    actor S as Store owner

    C->>MA: Open storefront link
    MA->>P: Validate Telegram identity (server-side)
    C->>MA: Browse, choose variant, add to cart
    C->>MA: Checkout (phone, delivery address or pickup, payment method)
    MA->>P: Submit order
    P->>P: Revalidate price and availability, reserve stock atomically
    P-->>MA: Order submitted (pending confirmation)
    P->>B: New order notification
    B->>S: New order with accept / reject actions
    S->>B: Accept
    B->>P: Authorized confirmation
    alt Online payment (KHQR or bank transfer)
        P-->>MA: Payment instructions and deadline
        C->>S: Pays directly to seller account
        C->>MA: Upload payment proof (evidence)
        P->>B: Payment submission notification
        S->>S: Check own account for funds
        S->>P: Verify payment (amount, currency, recipient, reference)
    else Cash on delivery or pickup
        Note over C,S: Payment collected at handover
    end
    S->>P: Dispatch or ready for pickup (stock deducted at dispatch/collection)
    S->>P: Delivered / collected (and cash received if applicable)
    P-->>MA: Order completed
```

Customer notifications through the bot are sent **only where Telegram messaging permission exists**; the Mini App always shows current status (D5.2, D5.5).

## 6. High-level transaction lifecycle

TeleCart tracks six related but **separate** lifecycles. They are not merged into one status field. The states below are conceptual history. **Canonical state names and transitions are defined in [State Machines](../02-workflows/STATE_MACHINES.md) (TASK-003)**; the diagrams were corrected where they contradicted approved decisions.

| Lifecycle | Question it answers |
|---|---|
| Order status | Where is the order as a commercial agreement? |
| Payment status | Has the seller received the money? |
| Fulfillment status | Where are the goods? |
| Cancellation request | Has the customer asked to cancel after confirmation, and what did the seller decide? |
| Return request | Has the customer asked to return goods, and what happened? |
| Refund record | Has the seller refunded money, and how much? |

### 6.1 Order status (conceptual)

```mermaid
stateDiagram-v2
    [*] --> PendingConfirmation: order submitted, stock reserved
    PendingConfirmation --> Confirmed: seller accepts
    PendingConfirmation --> Rejected: seller rejects
    PendingConfirmation --> Cancelled: customer cancels (D4.1)
    PendingConfirmation --> Expired: confirmation deadline passes (RD-A01)
    Confirmed --> Cancelled: approved cancellation, missing stock or undelivered goods returned
    Confirmed --> Expired: reconciliation ended without payment (RD-A02)
    Confirmed --> Completed: fulfilled and payment settled
    Rejected --> [*]
    Cancelled --> [*]
    Expired --> [*]
    Completed --> [*]
```

### 6.2 Payment status (conceptual)

```mermaid
stateDiagram-v2
    [*] --> NotYetDue: order pending confirmation
    NotYetDue --> AwaitingPayment: confirmed, online method
    NotYetDue --> AwaitingCashCollection: confirmed, cash method
    AwaitingPayment --> ProofSubmitted: customer uploads evidence
    ProofSubmitted --> Verified: seller confirms funds received
    ProofSubmitted --> VerificationFailed: funds not found or mismatch
    VerificationFailed --> ProofSubmitted: new evidence
    AwaitingPayment --> NeedsReconciliation: deadline passed
    ProofSubmitted --> NeedsReconciliation: deadline passed before review
    NeedsReconciliation --> Verified: late payment confirmed
    NeedsReconciliation --> Unpaid: seller confirms no payment, or 24 h window ends with no evidence
    NeedsReconciliation --> Escalated: 24 h window ends with unresolved evidence (RD-A02)
    Escalated --> Verified: receipt confirmed
    Escalated --> Unpaid: seller confirms no payment
    AwaitingCashCollection --> CashCollected: seller records cash
    Verified --> [*]
    CashCollected --> [*]
    Unpaid --> [*]
```

Payment expiry moves the payment to **Reconciliation required**, never directly to unpaid (BR-D010).

> **Historical conceptual names (audit finding L1).** The diagram above uses TASK-001 conceptual names. Canonical names are defined in [State Machines SM-05](../02-workflows/STATE_MACHINES.md): NotYetDue = *Unpaid*; AwaitingPayment = *Awaiting payment*; ProofSubmitted = *Pending verification*; VerificationFailed = *Verification failed*; NeedsReconciliation = *Reconciliation required*; Escalated = *Reconciliation escalated*; AwaitingCashCollection = *Cash due*; CashCollected = *Cash collected*; the terminal "Unpaid" in this diagram corresponds to canonical *Expired*, not to the canonical initial state *Unpaid*. Mismatch handling (*Mismatch reconciliation*, RD-F01) is defined only in SM-05.

### 6.3 Fulfillment status (conceptual)

```mermaid
stateDiagram-v2
    [*] --> NotStarted
    NotStarted --> Preparing: order confirmed
    Preparing --> Dispatched: delivery - online payment verified first, cash due on delivery
    Preparing --> ReadyForPickup: pickup
    Dispatched --> Delivered: seller confirms delivery
    ReadyForPickup --> Collected: handover - online payment verified first, cash collected at handover
    Dispatched --> DeliveryFailed: not delivered or refused (RD-A03)
    DeliveryFailed --> Dispatched: redelivery attempt
    DeliveryFailed --> ReturnedToSeller: goods returned, inspected before restock
    Delivered --> [*]
    Collected --> [*]
    ReturnedToSeller --> [*]
```

Payment gate (BR-D007, BR-D024): for **KHQR and bank transfer** orders, the online payment must be **Verified** before the seller can record **Dispatched** (delivery) or **Collected** (pickup). An order may be marked Ready for pickup before payment is verified, but goods are not handed over until it is. For **cash on delivery** and **cash on pickup**, no prior payment is required; the seller records the cash at handover (Payment status: Cash collected).

### 6.4 Cancellation request, return request and refund record (conceptual)

| Lifecycle | Conceptual states |
|---|---|
| Cancellation request (after confirmation, before dispatch/pickup) | Submitted → Approved / Declined. Approval cancels the order, releases the reservation and, if payment was verified, creates a refund obligation. |
| Return request | Submitted → Approved / Declined → Goods received → Inspected → Restocked as sellable / Not restocked. |
| Refund record | Required → Recorded by seller (amount, method, date, reference) → Acknowledged / Disputed. Amount never exceeds verified payment (BR-D013). |

## 7. Payment settlement model

- **Direct to seller.** Customers pay the seller's own KHQR, bank account or cash. TeleCart does not hold, pool, escrow or control customer funds in the MVP (A10).
- **No commission.** TeleCart takes no transaction fee initially (E1.3).
- **TeleCart's role** is to show the seller's configured payment details and the expected amount, collect evidence, notify the seller, and record the seller's verification decision.
- **Manual verification.** The seller confirms funds arrived in their own account before approving (D2.3, D2.6). TeleCart does not claim any automated KHQR or bank verification capability (RISK-021).
- **Timing.** Online payment happens after seller confirmation (D2.2), within a configurable deadline, default 30 minutes (D2.5). Cash is collected at delivery or pickup.
- **Evidence handling.** Screenshots are evidence for review, not proof of settlement (BR-D009). Evidence is stored privately and visible only to the store owner, the customer who submitted it, and authorized administrators handling a complaint *(proposed)*.

## 8. Payment reconciliation process

Reconciliation handles payments that do not match the normal path. It is part of the **P0 commercial safety gate**: the procedure must be operationally effective before real paid orders, even if dedicated screens arrive in P1.

| Situation | Detection | Seller action | Order / stock outcome | Record |
|---|---|---|---|---|
| Late payment (after deadline) | Payment in Needs reconciliation; customer submits proof late or seller sees funds | Verify funds | Within the 24-hour reconciliation window (reservations held): order continues. After the order has expired: the order stays expired (no reactivation) and a refund obligation is recorded (RD-A02). | Late payment noted |
| Duplicate payment (customer pays twice) | Seller sees two transfers; duplicate reference | Verify once; record second as overpayment | Order proceeds once | Refund obligation for duplicate |
| Incorrect amount (under) | Amount check fails | Request balance or cancel | Order not fulfilled until fully paid (D2.8) | Partial receipt noted; refund obligation if cancelled |
| Incorrect amount (over) | Amount check | Verify order amount | Order proceeds | Refund obligation for excess |
| Incorrect recipient | Funds not in seller account | Mark verification failed; guide customer | No fulfillment | Note for complaint handling |
| Unverified submission | Proof submitted, seller has not reviewed | Review promptly (bot reminder) | Deadline does not auto-cancel; moves to reconciliation | Verification time measured |
| Payment after cancellation | Funds arrive for a cancelled or expired order | Confirm receipt | Order stays cancelled unless a new order is placed | Refund obligation |
| Reused transaction reference | Reference already used in the store | Investigate before verifying | Hold | Flag recorded (BR-D019) |

Reconciliation window: 24 hours; unresolved evidence is escalated with stock held (RD-A02). Provisional refund targets: acknowledge 24 hours, initiate 3 business days, subject to legal review (RD-A10, OI-017).

## 9. Inventory management model

```mermaid
flowchart LR
    OH[On-hand quantity] --- AV[Available = On-hand − Reserved]
    RS[Reserved quantity] --- AV
    SUB[Order submitted] -->|reserve| RS
    REL[Rejected / cancelled / expired after reconciliation] -->|release| RS
    DIS[Dispatched or collected] -->|deduct on-hand and consume reservation| OH
    RST[Restock, initial stock, sellable return] -->|increase| OH
    ADJ[External sale, damaged, lost, correction] -->|adjust with reason| OH
```

- Inventory is held per SKU, in one logical location per store (C2.1, C2.9).
- Every sellable product has at least one SKU; simple products use a default variant (BR-C001).
- Reservation at submission and deduction at dispatch or collection are transactionally consistent (C2.3, C2.4).
- Available quantity can never be negative and overselling is prevented (BR-C003, BR-C004).
- Adjustments must not silently invalidate reservations (BR-C017, OI-023).
- Every movement is recorded with type, reason, actor and time; balances must match history (BR-C005, BR-C015).

## 10. Business boundaries

| TeleCart does (MVP) | TeleCart does not (MVP) |
|---|---|
| Hosts storefronts inside Telegram | Operate a centralized marketplace (P2) |
| Records orders, inventory, payments and refunds | Hold, pool, escrow or transfer customer funds |
| Shows seller payment details and collects evidence | Verify bank or KHQR transactions automatically (P2) |
| Notifies sellers and, where permitted, customers | Message customers without Telegram permission |
| Supports seller-managed delivery and pickup | Deliver goods or integrate couriers (P2) |
| Supports owner-operated stores | Provide employee accounts or roles (P2) |
| Provides basic analytics and estimated gross profit | Provide accounting, tax filing or invoicing services |
| Enforces prohibited product policy | Guarantee seller legitimacy or product quality |

## 11. Responsibilities

### 11.1 Platform (TeleCart) responsibilities

- Operate the platform securely and reliably with strict store isolation.
- Validate Telegram identity server-side and authorize every operation.
- Verify sellers according to the published procedure, without claiming legal identity verification.
- Enforce the prohibited and restricted product policy and suspend stores where necessary.
- Keep accurate, auditable records of orders, inventory, payment decisions and refunds.
- Provide support and complaint handling.
- Protect personal data and follow approved retention policies.
- Publish terms, privacy notice and required disclosures (legal review pending).

### 11.2 Seller (store owner) responsibilities

- Provide accurate store, contact and payment details.
- List only permitted products with accurate descriptions, prices and stock.
- Record external sales and stock changes to keep inventory accurate.
- Confirm or reject orders within the configured deadline.
- Verify actual receipt of funds before approving payments.
- Deliver or hand over goods and update statuses truthfully.
- Handle cancellations, returns and refunds according to their policy and the law.
- Comply with any legal obligations that apply to their business (to be described after legal review).

### 11.3 Customer responsibilities

- Provide accurate contact and delivery information.
- Pay the correct amount to the payment details shown, within the deadline.
- Submit genuine payment evidence.
- Collect or receive orders as arranged.
- Use cancellation, return and complaint processes in good faith.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-16 | TASK-001 | Initial version. |
| 1.0.1 | 2026-12-17 | TASK-002 | Pickup collection now gated on verified online payment, matching delivery dispatch; payment gate note added (audit M-3). |
| 1.1.0 | 2026-12-17 | TASK-003 | Seller registration by username and password (RD-B01); lifecycle diagrams aligned with RD-A01 to RD-A03 and the canonical state machines; reconciliation table updated (RD-A02, RD-A10). |
| 1.2.0 | 2026-12-17 | TASK-004 | §6.2 canonical name mapping added (audit L1). |
