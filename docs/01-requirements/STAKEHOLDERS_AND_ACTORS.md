# TeleCart — Stakeholders and Actors

| Attribute | Value |
|---|---|
| Document ID | STA-001 |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Identify the stakeholders and the actors that interact with TeleCart, define what each actor may do, and separate MVP actors from future actors. |
| Scope | Human actors, external system actors and future actors for the MVP (P0, P1); future (P2) actors recorded as out of scope. |
| Related documents | [Business Requirements](BUSINESS_REQUIREMENTS.md), [Functional Requirements](FUNCTIONAL_REQUIREMENTS.md), [Integration Requirements](INTEGRATION_REQUIREMENTS.md), [Business Decisions](../00-discovery/BUSINESS_DECISIONS.md), [Business Policies](../00-discovery/BUSINESS_POLICIES.md), [Product Scope](../00-discovery/PRODUCT_SCOPE.md) |
| Relevant decisions | A4, A6, A9, B1, B2, B5, B6, B7, B10, B11, B13, B14, B15, D5.1–D5.5, E3.5 |

---

## 1. Stakeholders

Stakeholders have an interest in TeleCart but do not all use it directly.

| Stakeholder | Interest | Uses the product | Source |
|---|---|---|---|
| Product owner | Product direction, scope, approvals, commercial outcome | Yes, as platform administrator during the pilot (proposed) | Business Decisions §1 |
| Store owners (sellers) | Sell more with less manual work; keep payments in their own accounts | Yes | A4, A6, B6 |
| Customers | Find products, order with clear totals, track orders | Yes | B2 |
| Platform operations and support | Verify sellers, handle complaints, enforce policies | Yes, as platform administrators | B4, D4.7 |
| Legal advisor (Cambodia) | Legal obligations, disclosures, data protection, terms | No | RISK-031 to RISK-040 |
| Telegram | Platform rules and terms that TeleCart must follow | No (platform provider) | A9, RISK-008 |
| Banks and payment networks (KHQR, Bakong) | Payment methods used between customers and sellers | No; TeleCart has no integration | A10, D2.3 |
| Future investors and partners | Commercial viability | No | Business Model |

Stakeholder interests, responsibilities and approval roles for discovery documents are also described in the [Business Overview §3](../00-discovery/BUSINESS_OVERVIEW.md#3-business-actors) and [§11](../00-discovery/BUSINESS_OVERVIEW.md#11-responsibilities).

## 2. Actor catalog

### 2.1 Human actors (MVP)

The MVP has exactly three human roles (B6, B7). No employee, manager, staff or custom role exists in the MVP.

| ID | Actor | Description | Interfaces | Authentication | Scope of data |
|---|---|---|---|---|---|
| ACT-H01 | Platform administrator | TeleCart staff member who verifies sellers, administers sellers and stores, handles complaints and enforces policies. | Platform Administration Dashboard | Controlled provisioning and mandatory MFA with authenticator application; no shared accounts (RD-B10); every action attributable (NFR-SEC-015) | Platform-wide, with case-based and audited access to personal and payment data (FR-ADMIN-011) |
| ACT-H02 | Store owner | Individual or business seller (A4) who owns one or more stores. Each store has exactly one owner (B5). | Seller Web Dashboard, TeleCart Bot | Username and password only (RD-B01, FR-AUTH-003). Telegram identity is verified during onboarding (FR-ONB-002) but is not a login method; email is for recovery and security notices only. | Only stores the seller owns |
| ACT-H03 | Customer | Telegram user who browses stores and places orders. One TeleCart identity, with store-isolated records (B15, E3.5). | Customer Telegram Mini App, TeleCart Bot messages | Validated Telegram Mini App identity (B2, IR-TG-004) | Own carts, orders and requests only |

A person may hold more than one role (for example a store owner who also shops as a customer). Each role is authorized separately; holding one role grants nothing in another.

**Unverified seller.** A store owner whose verification is not approved is not a separate role. The same actor (ACT-H02) is restricted by verification status: they can prepare stores and catalogs but cannot publish or sell (B3, B9, FR-ONB).

**Anonymous visitor.** Published (and paused) storefronts can be browsed read-only without validated identity (RD-B02). Persistent carts, checkout, order history, returns and other customer-specific operations require validated Telegram identity.

### 2.2 System and external actors

| ID | Actor | Role | Integration | Status |
|---|---|---|---|---|
| ACT-S01 | TeleCart system (scheduler) | Performs automatic actions: deadline expiry, reconciliation flags, retention, integrity checks, notification retries | Internal | Required for P0 |
| ACT-S02 | TeleCart Bot | Central bot that sends notifications and receives authorized seller actions (B10) | IR-TG-002, IR-TG-006 | Required; bot username not registered (RISK-043) |
| ACT-S03 | Telegram platform | Hosts the Mini App, delivers bot messages and provides identity data | IR-TG-001 to IR-TG-007 | Platform available |
| ACT-S04 | Phone verification provider | Verifies seller phone numbers | IR-VER-001 | Not selected (OI-004) |
| ACT-S05 | Email delivery provider | Sends recovery email verification, password reset and security notifications (not a login method) | IR-VER-002 | Not selected (OI-031) |
| ACT-S06 | Object storage provider | Stores public images and private files | IR-FILE-001, IR-FILE-002 | Not selected |
| ACT-S07 | Map provider | Supplies map tiles for optional pins | IR-MAP-001 | Not selected |
| ACT-S08 | Monitoring, logging and backup services | Operational support | IR-OPS-002 to IR-OPS-004 | Not selected |
| ACT-S09 | Exchange-rate source | Rates for optional converted display | IR-OPS-005 | Not selected (OI-006) |
| ACT-S10 | Seller's bank or KHQR account | Receives customer payments directly. **Not integrated**: TeleCart never connects to it and never holds funds. | None (IR-PAY-001, IR-PAY-002 are manual workflows) | Outside TeleCart |

### 2.3 Future actors (not in the MVP)

These actors are recorded only to make the boundary explicit. They must not be built in the MVP (AGENTS.md §4, Product Scope §7).

| ID | Actor | Release | Source |
|---|---|---|---|
| ACT-F01 | Store employee / staff member | P2 | B6, B7 |
| ACT-F02 | Store manager or custom store role | P2 | B7 |
| ACT-F03 | Co-owner or delegated administrator of a store | P2 (not confirmed) | B5 |
| ACT-F04 | Branded seller bot | P2 | B10 |
| ACT-F05 | Courier or delivery partner system | P2 | D3.4 |
| ACT-F06 | Automated payment verification provider (for example Bakong / KHQR) | P2, unconfirmed (RISK-021) | D2.3 |
| ACT-F07 | Subscription billing provider | P2 | E1.2 |
| ACT-F08 | Marketplace shopper browsing across stores | P2 | A3 |
| ACT-F09 | Platform support agent with limited permissions (separate from administrator) | Not decided; propose as open issue if needed | — |

## 3. Actor responsibilities and limits

| Actor | Responsible for | Must never be able to |
|---|---|---|
| Platform administrator | Seller verification decisions; seller and store suspension; prohibited product enforcement; complaint handling; platform configuration and limits; commercial safety gate checklist | Act without an audit record; view customer or payment data without a recorded reason; verify payments or record refunds on a seller's behalf; take custody of funds |
| Store owner | Store setup, catalog, prices, inventory, order acceptance, **payment verification**, fulfillment, cancellations, returns, refunds, customer service for their store | Access another owner's store; see customers' data from other stores; dispatch or hand over an online-payment order without verified payment; add employees |
| Customer | Accurate contact and delivery details; payment to the seller; submitting payment evidence; requests for cancellation and returns | See other customers' orders; change submitted orders; check out from a paused or suspended store |
| TeleCart system | Enforcing rules and deadlines automatically; notifications; audit | Mark a payment as verified; mark an expired online payment as unpaid without reconciliation (D2.5) |

## 4. Authorization matrix

Legend: **Y** permitted; **O** own data only (own store for owners, own orders for customers); **C** case-based, reason required and audited; **—** not permitted; **S** system only. P1 items are marked.

| Capability | Customer | Store owner | Platform administrator | System |
|---|---|---|---|---|
| Register and manage own seller account | — | O | — | — |
| Submit seller verification | — | O | — | — |
| Approve or reject seller verification | — | — | Y | — |
| Create stores (within limit) | — | Y | — | — |
| Edit store settings, branding, payment details | — | O | — | — |
| Publish, pause, resume, close store | — | O | — | — |
| Suspend or reinstate store or seller | — | — | Y | — |
| Approve ownership transfer (P1) | — | O (initiate) | Y | — |
| Manage categories, products, variants, images | — | O | — (hide prohibited listings only) | — |
| Adjust inventory and record external sales | — | O | — | — |
| View storefront of a published store | Y | Y | Y | — |
| Manage own cart | O | — | — | — |
| Submit order | O | — | — | — |
| View order | O | O | C | — |
| Accept or reject order | — | O | — | S (expiry, OI-002) |
| Submit payment evidence | O | — | — | — |
| Verify payment / reconcile | — | O | — | — |
| Update fulfillment status | — | O | — | — |
| Cancel before confirmation | O | O (reject) | — | S (expiry) |
| Request cancellation after confirmation | O | — | — | — |
| Decide cancellation request | — | O | — | — |
| Request return | O | — | — | — |
| Decide return and record inspection | — | O | — | — |
| Record refund | — | O | — | — |
| Acknowledge or dispute refund | O | — | — | — |
| Submit complaint | O | O | — | — |
| Handle complaint | — | — | Y | — |
| View analytics (P1) | — | O | — | — |
| View customer directory (P1) | — | O | — | — |
| Import / export (P1) | — | O | — | — |
| Link bot chat and receive notifications | O (where permitted) | O | — | — |
| Act on orders through bot buttons | — | O | — | — |
| Configure platform limits and settings | — | — | Y | — |
| Search audit log | — | O (own store events, proposed) | Y | — |
| Manage commercial safety gate checklist | — | — | Y | — |
| Expire deadlines, run integrity and retention jobs | — | — | — | S |
| Manage employees or roles | — | — (P2) | — | — |

Every permission in this matrix is enforced on the server (NFR-SEC-002), and every store-scoped permission is limited to stores the actor owns (NFR-SEC-003, KPI-010).

## 5. Actor-to-interface mapping

| Interface | ACT-H01 | ACT-H02 | ACT-H03 | Requirements |
|---|---|---|---|---|
| Customer Telegram Mini App | — | As a customer only | Y | FR-SHOP, FR-CART, FR-CHK, FR-ORDER |
| Seller Web Dashboard | — | Y | — | FR-STORE, FR-CAT, FR-INV, FR-ORDER, FR-PAY, FR-FUL |
| TeleCart Bot | — | Y | Messages where permitted | FR-NOTIF |
| Platform Administration Dashboard | Y | — | — | FR-ADMIN, FR-GOV |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-002 | Initial draft. |
| 1.1.0 | 2026-12-17 | TASK-003 | Seller authentication changed to username and password (RD-B01); administrator MFA (RD-B10); guest browsing (RD-B02); email provider purpose. |
