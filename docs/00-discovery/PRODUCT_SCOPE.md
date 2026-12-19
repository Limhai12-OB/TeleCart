# TeleCart — Product Scope

| Attribute | Value |
|---|---|
| Document ID | TC-DISC-006 |
| Version | 1.2.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-19 |
| Related documents | [Business Decisions](BUSINESS_DECISIONS.md), [MVP Roadmap](MVP_ROADMAP.md), [Business Policies](BUSINESS_POLICIES.md), [AGENTS.md](../../AGENTS.md) |

---

## 1. Product boundaries

TeleCart's MVP is a **Telegram-first commerce management platform for independent, owner-operated stores in Cambodia**, where customers pay sellers directly and sellers manage delivery themselves.

The **MVP consists of P0 and P1.** P1 features are confirmed MVP capabilities, not optional extras. P2 features are future releases and **must not be implemented during the MVP without explicit product owner approval.**

## 2. Supported scope summary

| Dimension | MVP scope | Deferred (P2) |
|---|---|---|
| User roles | Platform administrator, store owner, customer | Employees, managers, inventory/order/finance staff, custom roles |
| Platform model | Independent storefronts | Centralized marketplace |
| Product types | Simple and variable physical products | Digital, subscription, bundle, pre-order, made-to-order, services, bookings |
| Currencies | USD or KHR as primary store currency; optional converted display | Additional currencies (international expansion) |
| Languages | Khmer and English | Additional languages |
| Payment methods | KHQR, bank transfer, cash on delivery or pickup — paid directly to seller, verified manually | Automated KHQR verification, dynamic payment integration, deposits, installments, subscription billing |
| Fulfillment | Seller-managed delivery (zones and fees), one pickup location per store | Courier integrations, delivery OTP, advanced scheduling |
| Inventory | SKU level, one location per store, reservations | Multiple locations, warehouses, barcode, batch, expiry, suppliers, purchase orders |
| Channels | Mini App, web dashboard, central bot, admin dashboard | Branded bots, staff groups, POS integration |

## 3. Supported user roles (MVP)

| Role | Description |
|---|---|
| Platform administrator | Verifies sellers, administers and suspends stores, configures the platform and limits, handles complaints, enforces product policy, reviews audit records. |
| Store owner | Owns and manages one or more stores; the **only** seller-side role (B6). |
| Customer | Shops through the Mini App using Telegram identity (B2). |

**Owner-only MVP.** Employee invitations, staff accounts of any kind, custom roles, permission management, staff group order processing and employee approval workflows are excluded (B6, B7, B11).

## 4. P0 — Core pilot release

| Area | P0 capability | Source decisions |
|---|---|---|
| Seller accounts | Seller registration and authentication (username and password; recovery and security emails) | A6, B1, RD-B01, RD-D13 |
| Verification | Seller verification (phone and Telegram), manual review | B3, B4 |
| Stores | Store creation and ownership; multiple stores within limits | B5, E2.1 |
| Stores | Store branding and customization | B8 |
| Stores | Store publishing after verification and setup | B9 |
| Stores | Unique Telegram storefront links | B9, BR-B003 |
| Catalog | Custom categories and subcategories | C1.1 |
| Catalog | Simple and variable products, custom attributes with templates | C1.2, C1.3 |
| Catalog | Product images, including variant images | C1.4 |
| Inventory | SKU-level inventory with automatic SKUs | C2.1, C2.2 |
| Inventory | Inventory reservations and deduction at dispatch/collection | C2.3, C2.4 |
| Inventory | Restocking and stock movements | C2.8 |
| Customer app | Customer Telegram Mini App | B2 |
| Customer app | Product browsing and search | — |
| Customer app | Product details and variant selection | C1.2 |
| Customer app | Persistent store-specific shopping carts | D1.1, D1.2 |
| Orders | Checkout | D1.3 |
| Orders | Seller order acceptance and rejection | D1.4, D1.5 |
| Orders | Order tracking | D1.7 |
| Payments | Manual payment verification | D2.3, D2.6 |
| Payments | KHQR, bank transfer and cash payments | D2.1, D2.4, D2.5 |
| Fulfillment | Delivery and pickup configuration | D3.1, D3.5 |
| Fulfillment | Delivery zones and fees | D3.2 |
| Fulfillment | Fulfillment status management | D3.4, D3.6 |
| Notifications | Telegram notifications | D5.1, D5.2, D5.5 |
| Notifications | Authorized Telegram order actions | D5.3 |
| Administration | Basic platform administration | B4, B13, C3.7 |
| Platform | Tenant isolation | B15, E3.5 |
| Platform | Sensitive operation audit logs | B14 |
| Platform | Data protection | E3.4, E3.5 |
| Platform | Backups and recovery readiness | E5.4 |
| Platform | Khmer and English localization | C1.5, E4.5 |
| Platform | Configurable platform resource limits | E2.1–E2.5 |

## 5. P0 commercial safety gate

Before accepting **real paid orders**, the pilot must have the following operationally effective. Some dedicated management screens may arrive in P1, but the underlying protection must exist first (manual procedures are acceptable where documented).

| # | Safeguard | Source |
|---|---|---|
| G-01 | Cancellation handling | D4.1, D4.2 |
| G-02 | Reservation release | C2.3, BR-C006, BR-C007 |
| G-03 | Payment reconciliation | D2.5, [Business Overview §8](BUSINESS_OVERVIEW.md#8-payment-reconciliation-process) |
| G-04 | Refund handling | D4.5 |
| G-05 | Return handling where applicable | D4.3, D4.4, D4.6 |
| G-06 | Customer complaint and support procedures | D4.7, E4.4 |
| G-07 | Legally required customer disclosures | OI-019, RISK-033 |
| G-08 | Privacy and data protection procedures | E3.4, RISK-036 |
| G-09 | Seller contact information visible to customers | B8, D5.4 |
| G-10 | Incident response and recovery procedures | E5.4 |

## 6. P1 — Complete MVP commercial release

| P1 capability | Source decisions |
|---|---|
| CSV and Excel import and export | C2.10 |
| Bulk product management | C2.10 |
| Bulk stock updates | C2.10 |
| External sales recording | C2.8 |
| Configurable low-stock alerts | C2.7, D5.1 |
| Basic product discounts | C3.4 |
| Optional cost price tracking | C3.3 |
| Estimated gross profit analytics | E3.1 |
| Sales and order analytics | E3.1 |
| Product and inventory analytics | E3.1 |
| Store-specific customer directory | E3.2 |
| Customer purchase history | E3.2 |
| Reordering | D1.8 |
| Dedicated cancellation and return management interfaces | D4.2, D4.3 |
| Refund tracking interfaces | D4.5 |
| Digital payment receipts | D2.7 |
| Complaint reporting interfaces | D4.7 |
| Controlled store ownership transfer | B12 |
| Authorized business data exports | E3.3 |
| Plan and feature entitlement readiness without billing | E1.4 |

## 7. P2 — Future releases (out of MVP scope)

| Group | Capabilities |
|---|---|
| Team | Employee management; employee invitations; custom employee permissions; staff Telegram groups |
| Channels | Branded Telegram bots; POS integration; internal messaging |
| Commercial | Subscription billing; advanced promotions; loyalty programs |
| Payments | Automated KHQR verification; dynamic payment integration; deposits and installments |
| Orders | Automatic order acceptance; multi-store shopping carts; advanced dispute resolution |
| Marketplace | Centralized marketplace |
| Inventory | Multiple inventory locations; warehouse management; barcode scanning; batch tracking; expiration tracking; advanced supplier management; purchase orders |
| Fulfillment | Third-party courier integrations; delivery OTP; advanced delivery scheduling |
| Catalog | Product reviews; digital products; subscription products; product bundles; pre-orders; made-to-order products; services and bookings |
| Insight | Advanced accounting; AI-powered analytics |
| Expansion | International expansion |

## 8. Out of scope (all releases unless decided otherwise)

- TeleCart holding, pooling, escrowing or controlling customer funds (A10).
- Collecting bank passwords, PINs, banking OTPs or unnecessary banking credentials.
- Unsolicited bot messaging to customers without Telegram permission.
- Presenting phone/Telegram verification as legal identity verification.

## 9. Items needing release assignment confirmation

Some confirmed decisions are not explicitly named in the P0/P1/P2 lists. [Business Decisions](BUSINESS_DECISIONS.md) marks their release as *(proposed)*: C2.5, C2.6, C3.1, C3.6, D1.5, D2.7 (order summaries), D3.7, D5.4, D5.5, and the release of converted currency display (C3.2, OI-006). These must be confirmed in Phase 1.

### 9.1 Proposed release assignments (v1.0.1, audit finding L-3)

These are **proposals**, not approved release changes. Nothing is promoted into the MVP.

| Item | Evidence | Proposed release | Open issue |
|---|---|---|---|
| Automated seller verification (B4 "automation later") | B4 says "later"; not named in P0, P1 or P2 lists | P2 | OI-026 |
| Converted currency display (C3.2) | Optional display; not named in P0 or P1 lists; depends on rate source | P1, only if a rate source and rounding policy are approved; otherwise P2 | OI-006 |
| Permanent basic free plan (E1.5) | All MVP features are free (E1.1); entitlement readiness is P1 (E1.4); billing is P2 | Free plan in effect from launch; free-plan entitlement definition P1; plan limits and pricing P2 | OI-027 |

### 9.2 Release assignments approved in TASK-003

The product owner's review decisions settle the items above:

| Item | Release | Decision |
|---|---|---|
| Automated seller approval | P2 | RD-B05 |
| Converted currency display | Conditional P1 (only with a reliable rate source) | RD-C05 |
| Free plan; entitlement architecture; pricing and billing | Free plan from launch; entitlements P1; pricing and billing P2 | RD-E01 |
| Order summary / verified payment receipt | Essential order and payment information P0; dedicated receipts P1 | RD-A09 |
| Low-stock alerts | P1 | RD-C03 |
| Price-range and attribute filters, advanced sorting | P1 (search, category and availability filters P0) | RD-C06 |
| Discounts (percentage, fixed, manual) | P1; scheduled promotions, coupons, stacking, BOGO, loyalty P2 | RD-E03 |
| Customer directory export | Conditional P1 (privacy review) | RD-E08 |
| Ownership transfer | P1 | RD-B09 |
| Combined multi-store analytics | P2 | RD-E05 |

The consolidated P0/P1/P2 boundary is in [SRS §33](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md#33-release-scope). Release gates are in [Release Readiness Criteria](../01-requirements/RELEASE_READINESS_CRITERIA.md).

## 10. Scope change control

1. Any request to add, remove or move a capability between P0, P1 and P2 is recorded as an open issue.
2. The product owner decides. Agents and developers do not change scope on their own (see [AGENTS.md](../../AGENTS.md)).
3. Approved changes update this document, [Business Decisions](BUSINESS_DECISIONS.md) if a decision changes, [MVP Roadmap](MVP_ROADMAP.md) and [CHANGELOG](../CHANGELOG.md).
4. Pilot feedback may create change requests but never changes scope automatically.

## Release plan (RD-L04, 2026-12-19)

The P0/P1/P2 classes remain; delivery is organized in releases. Release labels are recorded on every functional requirement.

| Release | Scope |
|---|---|
| R1.0 | Telegram-first seller onboarding; store creation and customization; products, images, categories, variants; basic inventory; store sharing; customer storefront, search and product details; cart and checkout; essential payment methods (manual verification); delivery and pickup; order management; essential cancellation and refunds; essential notifications; basic sales summary; minimum administration; security and legal safeguards |
| R1.1 | Low-stock Telegram alerts; bulk stock adjustments; per-SKU thresholds; image-to-variant linking; simple promotions |
| R2 | Advanced analytics; customer directory; reorder; CSV import and export; automatic currency conversion (deferred, subject to reliable exchange rates) |
| R3 | Store ownership transfer; staff accounts; subscription billing; branded bots; automatic KHQR verification (may be brought forward if justified and approved) |
| Removed from planned scope | Excel import (CSV retained); redundant analytics export (FR-DATA-017 retained) |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-16 | TASK-001 | Initial scope. |
| 1.0.1 | 2026-12-17 | TASK-002 | §9.1 proposed release assignments added (audit L-3). |
| 1.1.0 | 2026-12-17 | TASK-003 | Seller authentication wording (RD-B01); §9.2 release assignments approved by review decisions. |
| 1.2.0 | 2026-12-19 | TASK-011 | Release plan under RD-L04 (R1.0, R1.1, R2, R3). |
