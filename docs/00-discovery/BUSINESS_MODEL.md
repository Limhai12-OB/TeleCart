# TeleCart — Business Model

| Attribute | Value |
|---|---|
| Document ID | TC-DISC-003 |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-16 |
| Related documents | [Product Vision](PRODUCT_VISION.md), [Target Market](TARGET_MARKET.md), [Business Decisions](BUSINESS_DECISIONS.md), [Risks and Assumptions](RISKS_AND_ASSUMPTIONS.md) |

---

## 1. Model summary

TeleCart is a **multi-tenant B2B2C SaaS platform**:

- **B2B:** TeleCart provides software to sellers (individuals and businesses).
- **B2C:** sellers use it to sell to their own customers.
- **Multi-tenant:** all stores run on one shared platform with strict isolation between stores.

```mermaid
flowchart LR
    T[TeleCart] -- software, free initially --> S[Store owners]
    S -- storefront in Telegram --> C[Customers]
    C -- payment directly --> S
    S -. future subscription .-> T
```

TeleCart earns **no revenue** during pilot and early adoption (E1.1) and never takes a share of customer payments in the initial release (E1.3).

## 2. Customer segments

| Segment | Notes |
|---|---|
| Individual online sellers | Often sell from home through social media. |
| Facebook-based retail sellers | Promote on Facebook pages/groups, close sales in chat. |
| Telegram-based retail sellers | Already use Telegram channels and chats. |
| TikTok-based retail sellers | Promote through video; take orders by message. |
| Owner-operated fashion businesses | Many variants (size, color). |
| Cosmetics retailers | Many SKUs, frequent restocking. |
| Electronics retailers | Higher value items; payment trust matters. |
| Small physical retail stores | May add online ordering and pickup. |

The **ideal customer profile** is an owner-operated business with dozens to hundreds of products that handles customer communication and orders manually ([Target Market](TARGET_MARKET.md)).

## 3. Value propositions

| Segment | Proposition |
|---|---|
| Store owners | A free, Telegram-native storefront and order system that reduces repetitive messaging, prevents overselling and keeps payments in their own accounts. |
| Customers | Fast, clear ordering inside Telegram with visible prices, fees, availability and order status. |

## 4. Acquisition channels

| Channel | Stage | Notes |
|---|---|---|
| Direct outreach to local online sellers | Pilot | Confirmed (E4.3). Personal contact and onboarding support. |
| Referrals from pilot sellers | Beta | Proposed. |
| "Powered by TeleCart" attribution on storefronts | Pilot onward | Confirmed (E2.6). Organic awareness among customers who are also sellers. |
| Help documentation and Telegram support channel | Pilot onward | Confirmed (E4.4). |
| Content and community marketing | Beta / commercial | Proposed; not approved. |

## 5. Customer relationships

- **Pilot:** high-touch. Direct onboarding, Telegram support, regular feedback sessions.
- **Public beta:** guided self-service with help documentation and Telegram support.
- **Commercial:** self-service with support; premium support may become a paid feature (hypothesis).

## 6. Initial free commercial strategy (approved)

| Element | Position | Source |
|---|---|---|
| Seller onboarding | Free | E1.1 |
| Storefront creation | Free, within configurable limits | E1.1, E2.1–E2.4 |
| Confirmed MVP capabilities (P0 and P1) | Free | E1.1 |
| Transaction commission | None | E1.3 |
| Customer payments | Directly to sellers | A10 |
| Subscription billing | Not implemented in MVP | E1.4, A8 |
| Plan and entitlement architecture | Prepared, without billing | E1.4 |
| Order quota | None during pilot; abuse protection applies | E2.5 |
| Attribution | Mandatory "Powered by TeleCart" | E2.6 |

## 7. Future subscription strategy

> **TASK-003 (RD-E01, RD-E02):** free private pilot and early adoption; no initial transaction commission; permanent basic free plan; feature entitlement architecture in P1; subscription pricing and billing in P2. No subscription prices have been set. Default limits: 3 stores per seller, 500 products per store, 100 variants per product, 10 images per product, no commercial order quota during the pilot.

Approved direction: monthly and annual subscriptions (E1.2) with a **permanent basic free plan** (E1.5). Possible paid value:

- Higher resource limits (stores, products, variants, images).
- Premium business capabilities, for example employee accounts, branded bots, advanced analytics or advanced promotions (all P2).
- Optional premium add-ons.
- Possibly removal of attribution (hypothesis; attribution is mandatory initially).

### 7.1 Illustrative pricing hypotheses — NOT approved

| Plan | Illustrative price |
|---|---|
| Free | USD 0 per month |
| Growth | USD 5 per month |
| Business | USD 15 per month |

These figures are **unvalidated hypotheses** for discussion and willingness-to-pay research only. They are not approved commercial pricing, and neither these prices nor any plan-specific limits are enforced in the MVP (BR-E012).

## 8. Cost structure

Expected operating cost categories. **No amounts are given:** no vendor quotations have been obtained and any estimate would be unverified.

| Cost category | Driver |
|---|---|
| Application hosting | Number of environments, traffic |
| Database hosting | Data volume, backups, availability needs |
| Object storage | Product images, payment evidence, exports |
| Bandwidth | Image delivery to customers |
| Backups | Retention period, frequency |
| Monitoring and logging | Volume of logs and metrics |
| Email services | Seller login and notifications |
| Phone verification | Number of seller verifications |
| Domain registration | Domains held |
| Customer support | Seller and customer support time |
| Security and maintenance | Updates, reviews, incident response |
| Legal and compliance (one-time and ongoing) | Legal review before launch |

Cost controls already decided: configurable resource limits, image compression (E2.4) and technical abuse protection (E2.5).

## 9. Revenue hypotheses

| ID | Hypothesis | Validation |
|---|---|---|
| ASM-007 | Some sellers will pay for subscriptions once TeleCart is part of their daily operations. | Willingness-to-pay interviews during pilot ([Market Validation Plan](MARKET_VALIDATION_PLAN.md)). |
| RH-01 | Growing sellers will pay for higher limits. | Pilot usage data vs limits. |
| RH-02 | Sellers with staff will pay for employee accounts (P2). | Interviews on staff involvement. |
| RH-03 | A free plan plus attribution drives acquisition. | Track referrals from storefronts. |

No revenue forecast is made at this stage.

## 10. Business sustainability risks

| Risk | Reference |
|---|---|
| Free-tier costs grow faster than adoption | RISK-007 |
| Low willingness to pay | RISK-004 |
| High support load per seller | RISK-005 |
| Dependency on Telegram terms and APIs | RISK-008, RISK-009 |
| Legal obligations increase operating cost | RISK-031 to RISK-039 |

See [Risks and Assumptions](RISKS_AND_ASSUMPTIONS.md).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-16 | TASK-001 | Initial document. |
| 1.1.0 | 2026-12-17 | TASK-003 | Commercial model and limits confirmed by RD-E01 and RD-E02. |
