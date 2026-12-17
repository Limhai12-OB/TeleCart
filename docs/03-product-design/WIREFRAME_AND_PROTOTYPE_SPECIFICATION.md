# TeleCart — Wireframe and Prototype Specification

| Attribute | Value |
|---|---|
| Document ID | PDS-018 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Provide low-fidelity wireframes for critical journeys and a Figma-ready design brief. |
| Related documents | [Product Design Index](PRODUCT_DESIGN_INDEX.md), [SRS](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Workflow Index](../02-workflows/WORKFLOW_INDEX.md), [State Machines](../02-workflows/STATE_MACHINES.md) |
| Source references | Screen Inventory; User Journeys |

---

> **Design status.** Everything in this document is a proposal pending product owner design review. Visual values, Khmer text and layouts are not approved and have not been usability-tested.

> These are **textual low-fidelity wireframes**, not completed high-fidelity designs. No Figma file was created.

## 1. Wireframes

### WFR-01 — SCR-CUS-002

*Target viewport:* 360 × 640 (Telegram viewport)

```text
[Top bar: logo · Store name · 🔍 · 🛒2 · 👤 · KM/EN]
[Paused notice (if paused)]
[Category chips →]
[Product grid 2 col: image / name / price / stock]
[Load more]
[Policies · Contact · 'Powered by TeleCart']
```

*Prototype transitions:* Tap product → SCR-CUS-005; search → SCR-CUS-004; cart → SCR-CUS-006

### WFR-02 — SCR-CUS-005

*Target viewport:* 360 × 640

```text
[Back · Store name]
[Image gallery 1:1 · 1/5]
[Name (KM/EN)]
[Price · ≈ converted (P1)]
[Variant chips: Size · Color]
[Stock: In stock]
[Description]
[Sticky: Qty − 1 + · Add to cart]
```

*Prototype transitions:* Add → identity sheet (if needed) → cart toast

### WFR-03 — SCR-CUS-006

*Target viewport:* 360 × 640

```text
[Cart — Store name]
[Line: img · name · variant · price · qty · remove]
[Line alert: price changed]
[Subtotal]
[Sticky: Total · Checkout]
```

*Prototype transitions:* Checkout → SCR-CUS-008

### WFR-04 — SCR-CUS-008/009

*Target viewport:* 360 × 640

```text
Step 1: [Delivery | Pickup] [Phone] [Address] [Zone + fee] [Map pin (optional)] [Continue]
Step 2: [Payment: KHQR · Bank transfer · Cash (eligible)] [Unavailable: KHQR temporarily unavailable] [Summary: items, fee, total] [Disclosures] [Submit order]
```

*Prototype transitions:* Submit → SCR-CUS-010 (button loading; duplicate taps ignored)

### WFR-05 — SCR-CUS-011

*Target viewport:* 360 × 640

```text
[Pay {store} directly]
[QR panel: seller's KHQR · account name]
[Amount $12.50 · Pay within 28:40]
[Note: TeleCart does not receive this money]
[Sticky: I have paid — submit evidence]
```

*Prototype transitions:* Submit → SCR-CUS-012 → 'Payment being checked'

### WFR-06 — SCR-CUS-014

*Target viewport:* 360 × 640

```text
[Order #REF · label 'Payment being checked']
[Timeline: Submitted → Accepted → Payment being checked → …]
[Items · totals]
[Payment: KHQR · evidence submitted]
[Actions: Request cancellation · Contact seller]
```

*Prototype transitions:* Status updates on refresh or bot link

### WFR-07 — SCR-SEL-006

*Target viewport:* 1280 × 800 and 360 × 640

```text
[Header: TeleCart · account]
[Checklist: ✓ Recovery email · ☐ Telegram · ☐ Phone · Submit]
[Status: Not submitted / Pending review / Rejected: reason]
[Prepare your store while you wait →]
```

*Prototype transitions:* Each step opens its screen

### WFR-08 — SCR-SEL-009

*Target viewport:* 1280 × 800

```text
[Header: Store ▾ (Published) · 🔔 · account]
[Side nav]
[Cards: New orders 3 · Payments to check 2 · Reconciliation 1 · Deliveries today 4]
[List: Needs action]
[Alerts: low stock (P1), refunds overdue]
```

*Prototype transitions:* Card → filtered list

### WFR-09 — SCR-SEL-019

*Target viewport:* 1280 × 800

```text
[Breadcrumb: Products / New]
[Tabs: Details · Variants · Images · Pricing]
[Name KM/EN · Category · Description]
[Attributes: template ▾ + custom]
[SKU table: combination · SKU · price · stock]
[Save draft · Save and activate]
```

*Prototype transitions:* Validation summary on save

### WFR-10 — SCR-SEL-022

*Target viewport:* 1280 × 800

```text
[Filters: category · low stock]
[Table: SKU · product · on-hand · reserved · available · actions]
[Row action: Adjust → dialog]
```

*Prototype transitions:* Adjust → SCR-SEL-023

### WFR-11 — SCR-SEL-028

*Target viewport:* 1280 × 800

```text
[Order #REF · badges: Order Confirmed · Payment Pending verification · Fulfillment Preparing]
[Tabs: Summary · Payment · Fulfillment · Requests · History]
[Snapshot items · totals · instructions snapshot]
[Primary action by state]
```

*Prototype transitions:* Payment tab → drawer SCR-SEL-029

### WFR-12 — SCR-SEL-029

*Target viewport:* Drawer 480 px; full screen on mobile

```text
[Evidence preview · reference · submitted time · duplicate flag]
[Checklist: amount · currency · recipient · reference not reused]
[Confirm received] [Not received] [Record mismatch: amount/currency] [Wrong recipient]
```

*Prototype transitions:* Decision recorded; drawer closes; badge updates

### WFR-13 — SCR-SEL-030

*Target viewport:* 1280 × 800

```text
[Tabs: Reconciliation required · Escalated · Mismatch]
[Table: order · amount · window ends · evidence · action]
```

*Prototype transitions:* Open → drawer

### WFR-14 — SCR-SEL-012/015

*Target viewport:* 1280 × 800

```text
[Settings nav: Profile · Payments · Fulfillment · Policies · Status]
[Payments: KHQR upload · account name · status (Verified / Disabled pending verification)]
[Save → re-authentication dialog]
```

*Prototype transitions:* Saved → security notice

### WFR-15 — SCR-ADM-003

*Target viewport:* 1440 × 900

```text
[Header: Admin · environment · administrator]
[Cards: Verification queue · Flagged payment changes · Open cases (by severity) · Escalated reconciliations]
[Health summary]
```

*Prototype transitions:* Card → queue

### WFR-16 — SCR-ADM-005

*Target viewport:* 1440 × 900

```text
[Submission: seller · verification results · history]
[Note: verification is not legal identity]
[Approve] [Reject → reason]
```

*Prototype transitions:* MFA re-authentication if needed

### WFR-17 — SCR-ADM-008

*Target viewport:* 1440 × 900

```text
[Store card: state · owner · obligations summary]
[Actions: Suspend · Reinstate · Restore to Paused → reason]
[Audit history]
```

*Prototype transitions:* Confirmation dialog with reason

### WFR-18 — SCR-ADM-012

*Target viewport:* 1440 × 900

```text
[Case: severity · target · status]
[Timeline]
[Linked order (minimized) · request data access (case reference)]
[Resolution: note · close dispute]
```

*Prototype transitions:* Dispute closure recorded separately

### WFR-19 — SCR-ADM-015

*Target viewport:* 1440 × 900

```text
[Filters: actor · store · action · date]
[Table: time · actor · action · target · reason]
[Entry detail: before/after]
```

*Prototype transitions:* Read-only

## 2. Critical journey flow

```mermaid
flowchart LR
    A[SCR-CUS-002 Store] --> B[SCR-CUS-005 Product]
    B --> C[SCR-CUS-006 Cart]
    C --> D[SCR-CUS-008 Fulfillment]
    D --> E[SCR-CUS-009 Payment and review]
    E --> F[SCR-CUS-010 Submitted]
    F -. seller accepts .-> G[SCR-CUS-011 Pay seller]
    G --> H[SCR-CUS-012 Evidence]
    H --> I[SCR-CUS-014 Payment being checked]
```

## 3. Figma-ready design brief

| Item | Brief |
|---|---|
| File structure | Pages: 00 Cover; 01 Foundations (tokens from [Design System](DESIGN_SYSTEM.md)); 02 Components ([Component Catalog](COMPONENT_CATALOG.md)); 03 Customer Mini App; 04 Seller dashboard; 05 Admin dashboard; 06 Prototypes; 07 Archive |
| Frames | Mini App 360 × 640 and 390 × 844; dashboards 1280 × 800, 1440 × 900 and 360 × 640 |
| Naming | Frames named by screen ID, e.g. `SCR-CUS-011 Payment instructions / default`; component names by CMP ID |
| Variants | Each screen: default, loading, empty, error, disabled, unauthorized; payment screens also per payment state |
| Tokens | Variables for color (light; dark as candidate), spacing, radius, typography; Khmer and English text styles |
| Content | Real Khmer and English strings from [Localization and Content Guidelines](LOCALIZATION_AND_CONTENT_GUIDELINES.md); Khmer marked for native review |
| Prototypes | P-1 customer KHQR purchase (WFR-01 to WFR-06); P-2 seller verification and reconciliation (WFR-11 to WFR-13); P-3 admin seller review (WFR-15, WFR-16) |
| Constraints | No Telegram logos or brand colors; synthetic data only; test-mode banner on test-order frames |
| Review | Product owner design review; usability tests before beta (not executed) |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial draft. |
