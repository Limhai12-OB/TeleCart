# TeleCart — Customer shopping and checkout workflow

| Attribute | Value |
|---|---|
| Document ID | WF-05 |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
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

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial workflow. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
