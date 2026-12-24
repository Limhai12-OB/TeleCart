# TeleCart — Customer shopping and checkout workflow

| Attribute | Value |
|---|---|
| Document ID | WF-05 |
| Version | 1.5.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-24 |
| Purpose | Let a customer open a store, browse, build a cart and submit an order exactly once. |
| Scope | Release applicability: P0 (reorder and advanced filters P1) |
| Related documents | [Workflow Index](WORKFLOW_INDEX.md), [State Machines](STATE_MACHINES.md), [Functional Requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md) |
| Source references | Requirement references below; RD decisions via the [Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) |

---

## 1. Definition

| Field | Value |
|---|---|
| Workflow ID | WF-05 |
| Name | Customer shopping and checkout |
| Actors | Customer; system; Telegram |
| Trigger | Customer opens a storefront link. |
| Preconditions | Store is Published (or Paused for browsing only). |
| Decision points | Identity valid? Stock and price still valid? Store Published? |
| Business rules | BR-D001, BR-D002, BR-D003, BR-D004, BR-D020 |
| Required data | DR-003, DR-015, DR-016, DR-017 |
| State transitions | SM-04: → Pending confirmation; SM-05: → Unpaid; SM-07: → Active |
| Authorization boundaries | Customers act only on their own carts and orders. |
| Tenant boundaries | Carts and orders belong to exactly one store (FR-CART-011). |
| Notifications | Seller notified of the new order (FR-ORDER-004). |
| Audit events | Order creation. |
| Postconditions | One order per successful submission; reservations Active. |
| Release applicability | P0 (reorder and advanced filters P1) |
| Requirement references | FR-SHOP-001 to FR-SHOP-018, FR-CART-001 to FR-CART-011, FR-CHK-001 to FR-CHK-014, FR-AUTH-005, FR-AUTH-006, FR-ORDER-013, FR-ORDER-014 |

## 2. Diagram

```mermaid
sequenceDiagram
    participant C as Customer
    participant M as Mini App
    participant S as TeleCart
    C->>M: Open store link
    M->>S: Load published storefront
    C->>M: Add item to cart
    M->>S: Validate Telegram identity
    C->>M: Checkout with idempotency key
    M->>S: Submit order
    S->>S: Revalidate price and stock
    S->>S: Create order and reserve atomically
    S-->>M: Order reference
    S-->>S: Outbox event: notify seller
```

## 3. Main flow

1. Customer opens the store link in the Mini App (FR-SHOP-001).
2. Customer browses read-only without validated identity if needed (FR-SHOP-017).
3. Customer searches and filters by category and availability (FR-SHOP-005, FR-SHOP-006).
4. Customer selects a product and variant (FR-SHOP-007, FR-SHOP-008).
5. System validates Telegram identity before storing the cart (FR-AUTH-005, FR-AUTH-006).
6. Customer manages the cart; the cart does not reserve stock (FR-CART-001 to FR-CART-006).
7. Customer chooses delivery or pickup, address or pickup point and payment method; all charges are shown (FR-CHK-002 to FR-CHK-008).
8. System revalidates prices and stock, then creates the order and reservations atomically using an idempotency key (FR-CHK-009 to FR-CHK-012).
9. Customer sees the order in history (FR-ORDER-013).

## 4. Alternative flows

- A1 — Price or availability changed: customer is shown the change and must confirm again (FR-CART-007, FR-CART-008).
- A2 — P1 reorder of available items (FR-ORDER-014).
- A3 — P1 price-range and attribute filters (FR-SHOP-018).

## 5. Exception flows

- E1 — Identity invalid or expired: cart and checkout refused; browsing continues.
- E2 — Network timeout and retry: same idempotency key returns the original order (FR-CHK-012).
- E3 — Last unit taken by another customer: checkout refused for that line (FR-CHK-010).
- E4 — Store not Published at submission: refused (FR-CHK-013).
- E5 — Checkout attempt limit exceeded: throttled.

## PROMPT-014B.1 revision: order request checkout (design, ordering milestone)

Approved by Checkpoint O (RD-O02 to RD-O06). Not implemented in PROMPT-014B.1; it replaces the checkout order above when ordering is built. Full design: [implementation record §7](../05-implementation-planning/PROMPT_014B1_IMPLEMENTATION_RECORD.md#7-customer-checkout-design).

1. Browse products; choose variants and quantities; add to cart.
2. Review the cart (subtotal only).
3. **Choose how to get the order**: only the store's enabled methods: store pickup, delivery by app, delivery by store.
4. Details: pickup: contact, the pickup location shown, optional note. Delivery by app: contact, address, optional preferred delivery service (free text, e.g. Grab or PassApp; no integration), optional instructions. Delivery by store: contact, address, optional instructions.
5. Review: product subtotal, **delivery fee to be confirmed by the store** (never 0, never a final total), the store's return choice and the TeleCart policies.
6. **Confirm order request** (one idempotency key; double taps send once). Stock is reserved atomically (SM-07), as before.
7. Waiting for the store (SM-04 Pending confirmation, seller deadline D1.5).
8. The store confirms: pickup without a change goes straight to payment or the cash arrangement (RD-O06); otherwise the customer sees the final amount with the delivery fee and estimate.
9. **Accept final amount** within 2 hours (RD-O05) or decline; expiry or decline releases the stock.
10. Pay with an eligible method (the payment deadline starts now, RD-O11), or cash at handover; fulfillment follows.

Superseded here: zone selection and zone fee at checkout (FR-CHK-006). Requirements: FR-CHK-020, FR-CHK-021, FR-ORDER-020, FR-ORDER-021.

## PROMPT-014B.3 revision (Checkpoint P, approved, not implemented)

After "Waiting for the store": the customer sees the quote with its version and expiry time (server time), may receive up to two revised quotes before accepting (RD-P02), always accepts the latest one, and receives one reminder before expiry (RD-P05; timing open, OI-088). An expired quote ends the order with no payment due. After completion the customer sees the end of the return window, counted from the recorded completion time (RD-P04).

## PROMPT-015 revision: storefront and cart (implemented) and Checkpoint Q

**Implemented (steps 1 to 6 of the main flow and A1):** opening `/s/{slug}` (store link or start value), guest browsing, name search, category and subcategory filters, an in-stock filter, product and option selection, and a persistent cart per customer and store for customers signed in with validated Telegram data. The cart never reserves stock. Quantities are sent as absolute values (a repeated request cannot add twice) and checked against current stock; the line limit is 99 and the cart limit 100 lines. Each time the cart is read, prices, stock and visibility are checked again: a changed price, stock that is now short and items that can no longer be bought are flagged on the line and left out of the subtotal; nothing is replaced and no quantity is raised automatically. Paused store: browsing and the cart can be read, nothing can be added. Draft, suspended, closing and closed stores: not found. Carts unused for 90 days are deleted (OI-008, provisional).

**Not implemented (PROMPT-016 and later):** steps 7 to 9 (fulfillment choice, order request, quotes, payment). The cart shows "Checkout" disabled, with "Sending orders is not available yet". Delivery is shown as "Confirmed by the store", never as a zero fee.

**Checkpoint Q (approved, not implemented):** quote windows follow RD-Q01 (`min(version + 2 h, version 1 + 4 h)`); one reminder 30 minutes before expiry (RD-Q02; the edge case with less than 30 minutes left is open, OI-092); return windows end at the close of the seventh Cambodia calendar day after completion (RD-Q03).

## PROMPT-016A revision: checkout and order request (implemented)

Steps 7 to 10 of the revised flow are implemented ([IMP-025](../05-implementation-planning/PROMPT_016A_IMPLEMENTATION_RECORD.md)): from the cart the customer continues to checkout, chooses one of the store's enabled ways to receive the order, gives contact details (and an address for delivery), states a payment preference, reviews and sends "Confirm order request". The request reserves the stock in the same transaction and waits for the seller (24 hours). The customer can reopen it under My orders and cancel it while it waits. Steps 11 onward (seller confirmation, quote, acceptance, payment, fulfilment) are PROMPT-016B and 016C.

Exceptions handled: price or cart changed since the review (nothing sent, review again); too little stock (nothing reserved); method or payment no longer offered; paused or unpublished store (cart kept, checkout closed); lost answer (the same key returns the same request).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial workflow. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
| 1.2.0 | 2026-12-22 | TASK-014B.1 | Order request checkout design (Checkpoint O): fulfillment after products, pending delivery fee, Confirm order request, customer acceptance of the final amount. |
| 1.3.0 | 2026-12-23 | TASK-014B.3 | Checkpoint P: revised quotes, expiry time, reminder, return window display. |
| 1.4.0 | 2026-12-23 | PROMPT-015 | Storefront and cart implemented (steps 1 to 6, A1); Checkpoint Q decisions for quotes, reminders and returns recorded (design). |
| 1.5.0 | 2026-12-24 | PROMPT-016A | Checkout and order request implemented (steps 7 to 10); later steps unchanged (design). |
