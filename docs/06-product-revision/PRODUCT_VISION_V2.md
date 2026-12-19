# TeleCart — Product Vision V2 and Telegram-First Strategy (PROPOSED)

| Attribute | Value |
|---|---|
| Document ID | PRV-001 |
| Version | 1.0.0 |
| Status | **Approved** (RD-L01 to RD-L08, 2026-12-19). Success-metric targets remain under review (RD-L08). |
| Last updated | 2026-12-19 |
| Task | TASK-010 (PROMPT-010) |
| Related documents | [Product Scope Revision](PRODUCT_SCOPE_REVISION.md), [Feature Disposition Matrix](FEATURE_DISPOSITION_MATRIX.md), [Telegram Seller Architecture Proposal](TELEGRAM_SELLER_ARCHITECTURE_PROPOSAL.md), [Simplified Journeys](SIMPLIFIED_JOURNEYS.md), [Revised Roadmap](REVISED_IMPLEMENTATION_ROADMAP.md) |

## 1. Product promise (owner-provided)

**Create your store. Add your products. Share your link. Start selling. All inside Telegram.**

TeleCart lets non-technical Cambodian small businesses run an online store from Telegram, without a website, hosting, domains or technical integrations. Customers buy inside Telegram without installing an app or creating a password.

## 2. Original versus revised vision

| Aspect | Approved baseline (Phase 0–1) | Revised direction (proposed) |
|---|---|---|
| Where sellers work | Seller web dashboard (username and password, RD-B01); Telegram for verification and notifications | **Telegram first**: a seller Mini App for setup and daily selling; the web dashboard becomes an optional companion |
| Seller sign-in | Username and password only (RD-B01) | Validated Telegram identity bound to a seller account (owner decision PR-01); password and recovery email kept for the web companion and recovery |
| Customer experience | Telegram Mini App storefront | Unchanged in principle; simplified flows |
| Scope emphasis | Broad P0 including detailed returns, reconciliation and administration | **Shortest safe path** to a complete seller-to-customer sale; advanced features kept but hidden or deferred |
| UX | Dashboard-style pages, tabs and cards | Mobile-first guided flows; progressive disclosure; plain language |
| Safeguards | Tenant isolation, payment safety, verification, audit, legal gates | **Unchanged** — kept behind the scenes |

Unchanged commitments: no custody of funds and no commission (A10, E1.3); manual payment verification; legal disclosures before real paid orders (OI-019); Khmer and English; owner-only MVP (no staff roles); no P2 features.

## 3. Product principles (owner-provided) and how they are applied

| Principle | Applied as |
|---|---|
| Telegram first | Every essential seller task is possible in the seller Mini App; notifications and quick actions in the bot |
| Simplicity first | One guided flow per goal; defaults instead of settings; advanced options behind "More" |
| Mobile first | Designed for a 360–430 px phone; desktop is a wider layout of the same flows |
| Essential commerce first | Release 1 = store, products, stock, share, cart, checkout, payment, fulfillment, orders, notifications, basic sales summary |
| Minimal technical knowledge | No SKU, slug, tenant, webhook or status-dimension vocabulary in the main UI |
| Minimal interaction | Fewer screens and fields; inline editing; smart defaults; reuse Telegram data (name, phone by contact sharing) |
| Clear language | Plain verbs ("Add product", "Share store", "Confirm order"); errors that say what to do |
| Security by design | Server-side validation and authorization unchanged; Telegram identity always validated server-side |
| Khmer and English | Both languages everywhere; native review before pilot |
| Progressive disclosure | Implemented but advanced features (manual SKU codes, per-SKU thresholds, bulk stock, closure, theme colours) stay available but out of the main path |

## 4. Telegram-first strategy

1. **One central bot, two Mini Apps.** The customer storefront and the seller workspace are separate Mini App entry points of the same bot (Telegram supports named direct-link Mini Apps, `t.me/<bot>/<app>?startapp=…`), sharing frontend packages and one backend. Details: [architecture proposal](TELEGRAM_SELLER_ARCHITECTURE_PROPOSAL.md).
2. **The bot is the seller's inbox.** New orders, payment submissions and cancellation requests arrive as bot messages with safe quick actions (already designed: FR-NOTIF-010 to 014) and a button that opens the exact screen in the seller Mini App.
3. **Sharing is native.** The store link is shared into Telegram chats and channels directly from the seller Mini App; a QR code serves offline customers.
4. **The web dashboard stays** for sellers who prefer a large screen and for tasks such as bulk work later; it uses the same backend and permissions.
5. **Administrators stay on the internal web dashboard** with MFA; never through the public Mini App gateway.

## 5. Revised success metrics (proposed targets; none achieved yet)

Active time excludes waiting for verification review, legal approval and payment arrival. Measured with KPI events (FR-GOV-006, ADD-09) and moderated usability sessions with 5–8 pilot sellers per round.

| ID | Metric | Definition | Proposed pilot target |
|---|---|---|---|
| PM-01 | Time to a basic store | Active time from opening the seller Mini App to a store with name, link and logo | ≤ 5 minutes (median) |
| PM-02 | Time to add a simple product | Photo, name, price and stock | Owner-suggested design target: < 30 seconds after the first product (NFR-USE-008); evaluated in the UX audit |
| PM-03 | Actions to publish an eligible store | Taps from the setup checklist to "Published" once all requirements are met | ≤ 3; sharing 2–3 taps (NFR-USE-010) |
| PM-04 | Setup inside Telegram | Share of sellers who complete store setup without the web dashboard | ≥ 80 % |
| PM-05 | Onboarding completion | Sellers who start onboarding and publish within 7 days (excluding review time) | ≥ 60 % |
| PM-06 | Checkout completion | Customers who open checkout and submit an order | ≥ 70 %; checkout < 2 minutes active (NFR-USE-011) |
| PM-07 | Time to process an order | Active seller time from notification to "accepted", and to "ready/dispatched" | ≤ 1 minute to accept; ≤ 3 minutes of screen time per order |
| PM-08 | Seller satisfaction | Post-task ease rating (1–5) and monthly CSAT | ≥ 4.0 / 5 |
| PM-09 | Customer satisfaction | Rating after order completion | ≥ 4.2 / 5 |
| PM-10 | Manual work reduced | Seller-reported weekly time spent answering stock and price questions and copying orders, before and after | ≥ 30 % reduction after 4 weeks |
| PM-11 | Task success without help | Usability sessions where the seller completes the task unaided | ≥ 85 % per core task |

The existing KPIs in [Success Metrics](../00-discovery/SUCCESS_METRICS.md) (for example KPI-010 zero cross-store leakage) remain.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 0.1.0 | 2026-12-18 | TASK-010 | Initial proposal. |
| 1.0.0 | 2026-12-19 | TASK-011 | Approved (RD-L01 to RD-L08); PR-03 condition and suggested design targets reflected. |
