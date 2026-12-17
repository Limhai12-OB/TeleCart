# TeleCart — Market Validation Plan

| Attribute | Value |
|---|---|
| Document ID | TC-DISC-005 |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-16 |
| Related documents | [Target Market](TARGET_MARKET.md), [Success Metrics](SUCCESS_METRICS.md), [Risks and Assumptions](RISKS_AND_ASSUMPTIONS.md), [MVP Roadmap](MVP_ROADMAP.md) |

---

> **Status of research.** No interviews, surveys or pilot activities have been conducted. This is a plan only. All results must be recorded as they are gathered, without editing or embellishment.

## 1. Research objectives

| # | Objective | Assumptions tested |
|---|---|---|
| RO-1 | Confirm that target sellers experience the manual workload TeleCart addresses, and how much. | ASM-001, ASM-003 |
| RO-2 | Understand current workflows: channels, order volume, inventory, payment and delivery practices. | ASM-009, ASM-011 |
| RO-3 | Test willingness to adopt a Telegram storefront and to move customers into it. | ASM-002, RISK-001 |
| RO-4 | Test whether the owner-only model fits most target sellers. | ASM-013 |
| RO-5 | Gauge future willingness to pay and acceptable price ranges. | ASM-007, RISK-004 |
| RO-6 | Identify competing and substitute solutions sellers use today. | Differentiation |
| RO-7 | Recruit and run a 10-seller pilot and measure KPI baselines and results. | KPI-001 to KPI-012 |

## 2. Assumptions to test before commercial expansion

Priority order (highest risk first):

1. Sellers will publish a store and process real orders through it (ASM-002, RISK-002).
2. Sellers remain active weekly rather than returning to chat (RISK-003).
3. Repetitive messages fall meaningfully (ASM-003).
4. Manual payment verification is workable for sellers and acceptable to customers (ASM-005).
5. Sellers keep inventory accurate (ASM-004).
6. Owner-only fits the ICP (ASM-013).
7. Some sellers will pay in future (ASM-007).
8. Free operation is affordable at beta scale (ASM-016).

## 3. Seller selection criteria

| Criterion | Target |
|---|---|
| Location | Cambodia |
| Operation | Owner-operated |
| Catalog | Roughly dozens to hundreds of physical products |
| Channel | Actively sells through Facebook, Telegram and/or TikTok |
| Orders | Receives orders regularly (threshold to be agreed during recruitment) |
| Payments | Accepts at least one of KHQR, bank transfer, cash |
| Fulfillment | Arranges own delivery and/or pickup |
| Category | Permitted products; aim for a mix of fashion, cosmetics, electronics and small retail |
| Commitment | Willing to give feedback and process real orders through TeleCart during the pilot |

## 4. Seller interview guide

Interviews are semi-structured, around 30–45 minutes, with consent to take notes. Questions avoid leading the seller toward TeleCart.

### 4.1 Business and channels
1. What do you sell, and how many products do you usually have?
2. Where do customers find you (Facebook, TikTok, Telegram, shop)?
3. Roughly how many orders do you handle in a typical week? On a busy day?
4. Who handles messages, orders, packing and delivery? Does anyone help you?

### 4.2 Current workflow
5. Walk me through your last order, from first message to delivery.
6. Which questions do customers ask most often?
7. How do you record orders today?
8. What goes wrong most often?

### 4.3 Inventory
9. How do you know what is in stock?
10. Have you ever sold something that was out of stock? What happened?
11. Do you sell the same stock in a physical shop or elsewhere?

### 4.4 Payments
12. Which payment methods do you accept? Which is most common?
13. How do you confirm that a customer has paid?
14. Have you ever received fake or wrong payments? How did you handle it?
15. How do you handle refunds?

### 4.5 Delivery and returns
16. How do you deliver orders? Do you charge different fees by area?
17. Do customers pick up? Where?
18. How do you handle cancellations and returns?

### 4.6 Adoption
19. Have you tried any online store or order tool? Why did you keep or stop using it?
20. Would your customers be willing to order through a store inside Telegram? Why or why not?
21. What would stop you from using a tool like this?

### 4.7 Willingness to pay (future)
22. Do you pay for any business tools today? How much?
23. If a tool saved you significant time each week, what would make it worth paying for?
24. Use the illustrative ranges in [Business Model §7.1](BUSINESS_MODEL.md#71-illustrative-pricing-hypotheses--not-approved) only as discussion prompts, never as offers.

## 5. Pilot recruitment strategy

1. Build a list of candidate sellers through direct outreach (E4.3).
2. Run screening calls against the selection criteria.
3. Interview candidates (§4) and record baselines (§7).
4. Select **10 pilot sellers** (E4.2) with a mix of categories and payment practices; keep a short reserve list.
5. Explain pilot terms clearly: free use, feedback expectations, data handling, how support works, and that the product is in pilot.
6. Onboard each seller with direct support and measure onboarding time (KPI-002).

Pilot terms and any participation agreement require legal review before real orders (RISK-039).

## 6. Proposed 10-seller pilot

| Element | Proposal (requires approval, OI-012) |
|---|---|
| Size | 10 sellers (approved, E4.2) |
| Duration | 8 weeks of live operation after the first seller publishes |
| Entry condition | P0 core features and the P0 commercial safety gate in place ([MVP Roadmap](MVP_ROADMAP.md#6-pilot-readiness-criteria)) |
| Support | Direct Telegram support (E4.4) |
| Check-ins | Week 1, week 4, week 8 structured feedback; ad-hoc support throughout |
| Success evaluation | Against [Success Metrics](SUCCESS_METRICS.md) |

> **TASK-003 (RD-E12):** four-week private pilot with ten directly recruited sellers; baseline measured before the pilot; real usage only after commercial safety gate approval. Suggested distribution (planning assumption, not an eligibility rule): 3 fashion, 2 beauty, 2 electronics, 2 household, 1 general retailer.

## 7. Baseline measurements

Recorded **before** each seller starts using TeleCart, to compare with pilot results:

| Baseline | Method | Related KPI |
|---|---|---|
| Typical weekly order volume | Seller estimate + one week of order notes | KPI-004 context |
| Repetitive order-related messages per order | Seller samples one week of chats and counts messages in defined categories (availability, price, variants, details collection, payment confirmation, status questions) | KPI-006 |
| Time spent per order | Seller estimate | Qualitative |
| Overselling incidents in past month | Seller recall | KPI-009 context |
| Payment problems in past month | Seller recall | Qualitative |

Baselines based on recall are labeled as estimates.

## 8. Feedback collection and pilot observation

| Method | Frequency | Content |
|---|---|---|
| Structured check-in interview | Weeks 1, 4 and 8 (proposed) | Usability, value, problems, feature requests |
| Seller satisfaction survey | End of pilot (and optionally mid-pilot) | 1–5 rating and comments (KPI-012) |
| Support log | Continuous | Issue category, time to resolve |
| Product usage data | Weekly | Orders, activity, verification time, notification delivery |
| Customer feedback (light) | Opportunistic, with seller's consent | Ordering experience |
| Message count resampling | Weeks 4 and 8 | Repetitive messages per order (KPI-006) |

Feature requests are logged and triaged against P0/P1/P2; they do not change scope without approval.

## 9. Competitor research framework

Competitor evaluation is not yet done. Evaluate each alternative against:

| Dimension | Questions |
|---|---|
| Type | Direct (Telegram store tools), indirect (general e-commerce builders, social commerce features), substitute (manual chat + spreadsheets) |
| Telegram integration | Mini App storefront? Seller bot? |
| Local fit | Khmer support, KHQR, USD/KHR, local delivery practice |
| Inventory | Variant-level stock, reservations |
| Payments | Direct to seller? Commission? Verification approach? |
| Pricing | Free tier, paid plans, commissions |
| Target user | Small sellers vs larger businesses |
| Strengths and weaknesses | From hands-on trial and seller feedback |

Sources must be cited; no statistics are recorded without a source.

## 10. Willingness-to-pay validation

1. Interview questions §4.7 during discovery.
2. At pilot end, ask sellers which capabilities they would pay for and what monthly amount they consider reasonable.
3. Optionally test interest in a future plan without taking payment.
4. Record results as stated intentions, which are weaker evidence than actual payment.

## 11. Success and failure signals

| Signal type | Examples |
|---|---|
| Success | Sellers publish quickly; real orders flow weekly; sellers share storefront links unprompted; sellers say they would be upset to lose TeleCart; repetitive messages fall. |
| Warning | Sellers publish but take few orders; customers abandon checkout; payment verification is slow; frequent stock errors. |
| Failure | Most sellers stop using TeleCart within weeks; customers refuse to order through the Mini App; support load is unmanageable; serious data or payment incidents. |

## 12. Criteria for proceeding to public beta (proposed)

All proposals below require product owner approval:

1. Pilot ran for the approved observation period.
2. Primary metric (KPI-P01) shows sustained weekly activity among pilot sellers.
3. Zero overselling from system errors, zero duplicate orders from retries, zero cross-store data leakage (KPI-008 to KPI-010).
4. Seller satisfaction at least 4 out of 5 (KPI-012), or a documented plan for the gaps found.
5. No unresolved critical security or payment incidents.
6. Legal review items required for beta are complete.
7. Support model can handle the planned beta size.
8. Product owner approves the beta readiness review ([MVP Roadmap](MVP_ROADMAP.md#7-public-beta-readiness-criteria)).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-16 | TASK-001 | Initial document. |
| 1.1.0 | 2026-12-17 | TASK-003 | Pilot strategy confirmed by RD-E12. |
