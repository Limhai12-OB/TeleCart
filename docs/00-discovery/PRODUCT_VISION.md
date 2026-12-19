# TeleCart — Product Vision

| Attribute | Value |
|---|---|
| Document ID | TC-DISC-001 |
| Version | 1.2.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-19 |
| Related documents | [Business Overview](BUSINESS_OVERVIEW.md), [Business Model](BUSINESS_MODEL.md), [Product Scope](PRODUCT_SCOPE.md), [Success Metrics](SUCCESS_METRICS.md) |

---

## 1. Product vision

**Every small seller in Cambodia can run a professional store inside Telegram — where their customers already are — without extra apps, spreadsheets or endless chat messages.**

Proposed positioning: *TeleCart — Your store. Inside Telegram.* (proposed branding, not a finalized trademark).

## 2. Mission

Give owner-operated online sellers a simple, trustworthy system that turns chat-based selling into structured orders, accurate inventory and clear payment and delivery tracking — while customers pay sellers directly.

## 3. Problem statement

Sellers who sell through Facebook, TikTok and Telegram spend a large share of their day on repetitive manual work:

| Problem | Effect |
|---|---|
| Repeating availability, price, size and color answers | Slow responses, lost customers |
| Collecting customer details in chat | Errors, missing information |
| Recording orders by hand | Lost or duplicated orders |
| Checking stock from memory or spreadsheets | Overselling, disappointed customers |
| Confirming payments from screenshots | Exposure to fake evidence |
| Arranging delivery and sending updates individually | Time cost, "where is my order?" messages |
| Keeping sales records separately | No reliable view of the business |

Customers, in turn, wait for replies, cannot see stock or total cost up front, and have no single place to track their orders.

The size of these problems is a **hypothesis** to be validated ([Market Validation Plan](MARKET_VALIDATION_PLAN.md)).

## 4. Proposed solution

- **For customers:** a Telegram Mini App storefront per store with browsing, search, variant selection, a persistent cart, checkout, payment instructions, proof upload, order tracking, cancellation and return requests, and reordering. No separate app to install.
- **For store owners:** a responsive web dashboard to manage stores, catalog, inventory, orders, payment verification, fulfillment, returns, customers and analytics, plus a central Telegram Bot for instant notifications and quick actions.
- **For the platform team:** an administration dashboard for seller verification, store suspension, prohibited product enforcement, complaints and audit.

## 5. Value proposition

| For | Value |
|---|---|
| Store owners | Fewer repetitive messages; orders captured in a structured way; stock reserved automatically so they do not oversell; faster order handling from Telegram; a clear view of sales and estimated profit; free during pilot and early adoption. |
| Customers | Browse and order any time; see prices, variants, fees and availability before ordering; clear payment instructions; order status without asking. |
| The platform | A scalable multi-tenant base for a future subscription business and, later, a marketplace. |

## 6. Product principles

| # | Principle | Meaning in practice |
|---|---|---|
| P-01 | Telegram-first | Customers never need another app; sellers can act from Telegram. |
| P-02 | Seller owns the money | Payments go directly to sellers; TeleCart never holds funds (A10). |
| P-03 | Trust through verification | Sellers verify real funds; screenshots are only evidence. |
| P-04 | Inventory you can trust | Reservations prevent overselling; every movement is recorded. |
| P-05 | Isolation by default | Each store's data is private to that store. |
| P-06 | Simple for owner-operators | Owner-only MVP; no staff configuration overhead. |
| P-07 | Bilingual | Khmer and English from launch. |
| P-08 | Honest product | No claims about capabilities, legal status or results that are not verified. |
| P-09 | Documentation-first | Decisions, rules and acceptance criteria before code. |
| P-10 | Avoid premature complexity | Modular monolith candidate; no microservices or Kubernetes without need. |

## 7. Business objectives

| BO ID | Objective | Measured by |
|---|---|---|
| BO-001 | Validate that Cambodian online sellers will run real orders through a Telegram storefront. | KPI-P01, KPI-004, KPI-005 |
| BO-002 | Onboard and activate the first 10 pilot sellers. | KPI-001, KPI-002, KPI-003 |
| BO-003 | Reduce sellers' repetitive order-related messaging. | KPI-006 |
| BO-004 | Deliver a reliable, correct transaction core: no duplicate orders, no overselling, no data leakage. | KPI-007 to KPI-011 |
| BO-005 | Earn high seller satisfaction to support public beta and word of mouth. | KPI-012 |
| BO-006 | Build the commercial and technical foundation for future subscriptions without implementing billing in MVP. | E1.4 entitlement readiness |
| BO-007 | Operate safely and lawfully before accepting real paid orders. | P0 commercial safety gate |

## 8. Strategic objectives

1. **Prove value with a small pilot** (10 sellers) before scaling (E4.1, E4.2).
2. **Win on simplicity and fit** for owner-operated Cambodian sellers rather than on feature breadth.
3. **Build trust** in payments and data handling from the start.
4. **Keep options open** for subscriptions, marketplace and international expansion without building them early.

## 9. Long-term vision (not committed)

The following describe possible future directions. They are P2 or later and not approved for implementation:

- Subscription plans with a permanent free plan.
- Employee accounts and staff groups for growing businesses.
- Branded bots per store.
- Automated payment verification if provider access is confirmed.
- A centralized TeleCart marketplace across stores.
- Courier integrations, multiple locations and advanced inventory.
- Expansion beyond Cambodia.

## 10. Stakeholders

| Stakeholder | Interest |
|---|---|
| Product owner | Product direction, approvals, commercial success |
| Store owners (sellers) | Less manual work, more sales, control over money |
| Customers | Easy, trustworthy ordering |
| Platform administrators | Efficient verification, enforcement and support |
| Development team and AI coding agents | Clear, stable requirements |
| Legal advisor (to be engaged) | Compliance and risk |
| Telegram (platform) | Terms of use for bots and Mini Apps |
| Payment networks and banks | Not integrated; relevant to payment practice |

## 11. Success definition

The **primary success metric** is: **weekly active sellers successfully processing real customer orders** (KPI-P01, see [Success Metrics](SUCCESS_METRICS.md)).

The pilot is successful when its approved KPI targets are met or the product owner decides, based on evidence, that the results justify a controlled public beta. No KPI has been measured yet.

## 12. Non-goals

For the MVP, TeleCart will **not**:

- Hold, pool, escrow or move customer money.
- Charge transaction commissions.
- Provide employee or staff management.
- Operate a cross-store marketplace or multi-store cart.
- Provide delivery services or courier integrations.
- Verify payments automatically through bank or KHQR APIs.
- Support digital products, services, bookings, subscriptions, bundles or pre-orders.
- Offer product reviews, loyalty programs or internal messaging.
- Provide accounting, tax filing or legally compliant invoices (pending legal review).
- Serve markets outside Cambodia.

## 13. Security, privacy and trust principles (mandatory)

These principles apply to every phase and every feature. They are mandatory product principles, not optional enhancements.

| ID | Principle |
|---|---|
| SP-01 | Strict multi-tenant data isolation between stores. |
| SP-02 | Server-side validation of Telegram identity data. |
| SP-03 | No trust in unvalidated Telegram client identity data. |
| SP-04 | Secure seller account authentication. |
| SP-05 | Secure account recovery through a verified recovery email, and secure verification of seller Telegram identity. *(Amended by RD-B01; original: "Secure account linking and recovery (Telegram and email).")* |
| SP-06 | Prevention of account takeover. |
| SP-07 | Authorization of every seller operation. |
| SP-08 | Authorization of every Telegram callback. |
| SP-09 | Protection against duplicate and replayed actions. |
| SP-10 | Protection of customer contact information. |
| SP-11 | Protection of payment evidence. |
| SP-12 | Protection of seller verification information. |
| SP-13 | Audit trails for sensitive business and administrative operations. |
| SP-14 | Secure file upload policies. |
| SP-15 | Technical abuse prevention and rate limiting. |
| SP-16 | Data minimization: collect only what is needed. |
| SP-17 | Controlled data retention. |
| SP-18 | Secure deletion where permitted. |
| SP-19 | Backup and disaster recovery readiness. |
| SP-20 | No credentials, bot tokens, secrets or real customer data committed to Git. |
| SP-21 | Never collect bank account passwords, PINs, banking OTPs or unnecessary banking credentials. |
| SP-22 | Do not assume Telegram permits unsolicited bot messages to every customer. |
| SP-23 | Provide Mini App and dashboard fallback when Telegram messaging is unavailable or unauthorized. |

## Approved revision (Checkpoint L, 2026-12-19)

The owner approved the Telegram-first direction: **Create your store. Add your products. Share your link. Start selling. All inside Telegram.** The current product vision is [Product Vision V2](../06-product-revision/PRODUCT_VISION_V2.md) (version 1.0, approved with RD-L01 to RD-L08). This document remains the historical Phase 0 vision.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-16 | TASK-001 | Initial document. |
| 1.1.0 | 2026-12-17 | TASK-003 | SP-05 aligned with username and password seller login (RD-B01). |
| 1.2.0 | 2026-12-19 | TASK-011 | Approved Telegram-first revision (RD-L01 to RD-L08) referenced. |
