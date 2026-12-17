# TeleCart — Catalog management workflow

| Attribute | Value |
|---|---|
| Document ID | WF-03 |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Create and maintain categories, products, variants, SKUs, images and prices. |
| Scope | Release applicability: P0 (bulk import and discounts P1) |
| Related documents | [Workflow Index](WORKFLOW_INDEX.md), [State Machines](STATE_MACHINES.md), [Functional Requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md) |
| Source references | Requirement references below; RD decisions via the [Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) |

---

## 1. Definition

| Field | Value |
|---|---|
| Workflow ID | WF-03 |
| Name | Catalog management |
| Actors | Store owner; system; administrator (moderation) |
| Trigger | Owner manages the catalog. |
| Preconditions | Owner signed in; store not Closed. |
| Decision points | Activation validation; import validation; moderation decision. |
| Business rules | BR-C001, BR-C002, BR-C008, BR-C009, BR-C013, BR-C014, BR-C018, BR-C019 |
| Required data | DR-007 to DR-011 |
| State transitions | SM-03 |
| Authorization boundaries | Owner for own catalog; administrators only hide or restore listings for moderation. |
| Tenant boundaries | SKU uniqueness and imports are per store; matching SKU codes in other stores are unaffected. |
| Notifications | Moderation actions notify the owner. |
| Audit events | Archival, moderation, imports, price changes. |
| Postconditions | Catalog changes visible to customers only for Active products of Published or Paused stores. |
| Release applicability | P0 (bulk import and discounts P1) |
| Requirement references | FR-CAT-001 to FR-CAT-019, FR-PRICE-001 to FR-PRICE-010, FR-DATA-001 to FR-DATA-006, FR-DATA-014, FR-DATA-015 |

## 2. Diagram

```mermaid
flowchart TD
    A[Create category] --> B{Simple or variable?}
    B -- Simple --> C[One SKU]
    B -- Variable --> D[Attributes or template] --> E[Generate SKUs]
    C --> F[Images and prices]
    E --> F
    F --> G{Activation valid?}
    G -- No --> F
    G -- Yes --> H[Active]
    H --> I[Hidden]
    H --> J[Archived]
```

## 3. Main flow

1. Owner creates categories and subcategories (FR-CAT-001).
2. Owner creates a simple product (one SKU) or a variable product with attributes, optionally from a template (Fashion, Footwear, Electronics, Beauty, Groceries) (FR-CAT-002 to FR-CAT-005).
3. System generates SKUs; owner may customize SKU codes, unique within the store (FR-CAT-008, FR-CAT-009).
4. Owner uploads images; system validates, compresses, removes EXIF and creates thumbnails (FR-CAT-010 to FR-CAT-012).
5. Owner sets base and variant prices in the store currency (FR-PRICE-001 to FR-PRICE-003).
6. Owner activates the product (Draft → Active) (FR-CAT-014).

## 4. Alternative flows

- A1 — Hide an Active product (FR-CAT-019).
- A2 — Archive: no new purchases; existing orders and reservations preserved (FR-CAT-015).
- A3 — Delete an unused draft (FR-CAT-016).
- A4 — P1 bulk import: upload → validation preview → error report → explicit confirmation → atomic apply (FR-DATA-001 to FR-DATA-006).
- A5 — P1 discounts: percentage or fixed amount, manual activation (FR-PRICE-009).

## 5. Exception flows

- E1 — Product, variant or image limit reached: refused with the limit shown.
- E2 — Duplicate SKU code: refused.
- E3 — Invalid image type or size: refused.
- E4 — Prohibited product: administrator hides with a reason (FR-ADMIN-018).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial workflow. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
