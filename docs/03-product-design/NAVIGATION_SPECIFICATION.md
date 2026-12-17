# TeleCart — Navigation Specification

| Attribute | Value |
|---|---|
| Document ID | PDS-006 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Specify navigation, entry points, deep links, back behavior and context. |
| Related documents | [Product Design Index](PRODUCT_DESIGN_INDEX.md), [SRS](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Workflow Index](../02-workflows/WORKFLOW_INDEX.md), [State Machines](../02-workflows/STATE_MACHINES.md) |
| Source references | Information Architecture; FR-SHOP-001; FR-STORE-020; RD-B11 |

---

> **Design status.** Everything in this document is a proposal pending product owner design review. Visual values, Khmer text and layouts are not approved and have not been usability-tested.

## 1. Primary and secondary navigation

| Interface | Primary navigation | Secondary navigation |
|---|---|---|
| Customer Mini App | Top bar: store name, search, cart (count), my orders, language (CMP-APPBAR). No bottom tab bar is assumed (proposed) | Category chips; filter sheet; order detail tabs |
| Seller dashboard | Side navigation: Overview, Orders, Payments, Catalog, Inventory, Insights (P1), Store settings, Account, Help (CMP-SIDENAV); store selector in header | Breadcrumbs; tabs on order details and analytics |
| Administration dashboard | Side navigation: Overview, Sellers, Stores, Trust and safety, Cases, Governance | Breadcrumbs; filters |

## 2. Entry points and deep links

| Entry | Target | Behavior | Validation status |
|---|---|---|---|
| Store link `t.me/<bot>/<app>?startapp=<store>` (format to be validated) | SCR-CUS-001 → SCR-CUS-002 | Resolves current or redirected slug; unknown → SCR-CUS-020 | Telegram start-parameter behavior requires technical validation (OI-029) |
| Product link (store + product reference) | SCR-CUS-005 | If product not Active → store home with notice | As above |
| Order link from bot | SCR-CUS-014 | Requires validated identity of the order owner; others → SCR-SHR-003 | As above |
| Seller dashboard URL | SCR-SEL-001 / SCR-SEL-009 | Session check; restores last active store | — |
| Seller bot buttons | SCR-SEL-028 (or inline action) | Authorized callback; expired → message with dashboard link | RD-B11, OI-029 |
| Reset and verification email links | SCR-SEL-004, SCR-SEL-005 | Single-use tokens | — |
| Admin URL | SCR-ADM-001 | MFA required | — |

## 3. Store context (seller dashboard)

- The active store name and state are always shown in the header (CMP-STORESEL) and announced to screen readers.
- Every seller URL contains the store identifier; switching store returns to that store's overview, never keeps a record from the previous store open.
- Notifications and bot messages always name the store.
- Multi-store combined views do not exist (RD-E05, P2).

## 4. Back navigation

- Mini App: in-app back returns to the previous in-app screen; at the store home, back is handled by Telegram's own control (Telegram BackButton behavior to be validated, OI-029). Checkout steps return to the previous step without losing entered data.
- Dashboards: browser back is supported; detail drawers close on back.
- After a submission (order, payment evidence, refund record), back never re-submits; the idempotency key prevents duplicates.

## 5. Unauthorized and empty navigation

| Case | Behavior |
|---|---|
| Not signed in (seller/admin) | Redirect to sign-in, then return to the requested page |
| Signed in but not permitted | SCR-SHR-003; identical for missing and other-tenant resources |
| Restricted seller | Navigation items for blocked actions remain visible but actions explain the restriction (SCR-SEL-047) |
| Locked-down seller | Sign-in refused with support contact |
| No stores | Store selector shows 'Create your first store' |
| Customer without identity on a transactional page | SCR-CUS-007 |

## 6. Responsive navigation

Side navigation collapses to a drawer below the `bp.lg` breakpoint; the store selector moves into the drawer header. See [Responsive Design Specification](RESPONSIVE_DESIGN_SPECIFICATION.md).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial draft. |
