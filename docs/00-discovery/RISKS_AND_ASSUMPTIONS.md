# TeleCart — Risks, Assumptions and Open Issues

| Attribute | Value |
|---|---|
| Document ID | TC-DISC-011 |
| Version | 1.20.1 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-23 |
| Related documents | [Business Decisions](BUSINESS_DECISIONS.md), [Business Policies](BUSINESS_POLICIES.md), [Market Validation Plan](MARKET_VALIDATION_PLAN.md), [MVP Roadmap](MVP_ROADMAP.md), [Project Status](../PROJECT_STATUS.md) |

---

## 1. Purpose

This document records what could go wrong (risks), what is believed but not yet proven (assumptions), what TeleCart depends on outside its control (external dependencies), and what still needs a decision (open issues).

**Nothing in this document is a legal conclusion.** Every legal and regulatory item requires review by a qualified Cambodian legal advisor before commercial launch. No external provider capability is assumed to exist until it has been verified and recorded.

## 2. Rating scales

| Rating | Likelihood | Impact |
|---|---|---|
| High | Likely to occur during pilot or MVP without mitigation | Threatens launch, customer funds, data protection or legal standing |
| Medium | Could reasonably occur | Significant rework, seller loss or operational disruption |
| Low | Unlikely but possible | Limited, recoverable effect |

Ratings are initial judgments by the documentation author, to be reviewed by the product owner. Ratings marked **(proposed)** are author estimates with the stated justification, not established facts. **Unknown** means no evidence currently exists on which to base a rating; the reason is given.

**Resolution status values:** *Open* (not yet addressed), *Mitigation planned* (approach documented, not yet in effect), *Requires verification* (depends on external facts), *Requires legal review*, *Closed*.

**Responsible roles** (roles, not named people): Product Owner, Business Analyst, Technical Lead, Security Lead, Operations Lead, Legal Advisor (external, qualified), Support Lead. In the early project several roles may be held by the same person.

---

## 3. Risk register

### 3.1 Commercial risks

| Risk ID | Category | Description | Likelihood | Impact | Proposed mitigation | Responsible role | Release impact | Status |
|---|---|---|---|---|---|---|---|---|
| RISK-001 | Commercial | Insufficient seller demand for a Telegram storefront. | Medium | High | Validate with seller interviews before heavy build-out; small pilot first ([Market Validation Plan](MARKET_VALIDATION_PLAN.md)). | Product Owner | Gates public beta | Open |
| RISK-002 | Commercial | Low seller adoption after sign-up (sellers register but never publish or sell). | Medium | High | Onboarding under 10 minutes (KPI-002); hands-on pilot support; track activation (KPI-003). | Product Owner | P0 | Mitigation planned |
| RISK-003 | Commercial | Sellers return to manual chat-based workflows. | Medium | High | Measure weekly activity (KPI-005); make bot actions fast; interview churned sellers. | Product Owner | P0 / P1 | Open |
| RISK-004 | Commercial | Low willingness to pay for future subscriptions. | Medium | High | Validate willingness to pay during pilot; keep a permanent free plan (E1.5); do not depend on early revenue. | Product Owner | P2 billing | Open |
| RISK-005 | Commercial | High support workload per seller. | Medium | Medium | Help documentation (E4.4); in-product guidance; track support requests per seller. | Support Lead | P0 | Open |
| RISK-006 | Commercial / Operational | Incorrect inventory because sellers do not record external sales. | High | Medium | External sales recording (C2.8, P1); simple stock adjustment from bot or dashboard; manual acceptance (D1.4) gives a final check. | Product Owner | P0 / P1 | Mitigation planned |
| RISK-007 | Commercial | Free-tier operating costs become unsustainable. | Low (pilot) / Medium (beta) | Medium | Configurable resource limits (E2.1–E2.4); image compression; monitor cost per active seller. | Operations Lead | Public beta | Open |

### 3.2 Platform dependency risks

| Risk ID | Category | Description | Likelihood | Impact | Proposed mitigation | Responsible role | Release impact | Status |
|---|---|---|---|---|---|---|---|---|
| RISK-008 | Platform | Strong dependency on Telegram as the only customer channel. | High (by design) | High | Keep the business core independent of Telegram-specific code; seller dashboard works without Telegram. | Technical Lead | All | Accepted by design; monitor |
| RISK-009 | Platform | Telegram API, Mini App or policy changes break features or restrict use. | Medium | High | Track Telegram announcements; isolate integration layer; review Telegram terms before launch. | Technical Lead | All | Open |
| RISK-010 | Platform | Bot cannot message customers who have not allowed it. | High | Medium | Never assume unsolicited messaging; show status in the Mini App; dashboard fallback (D5.5). See OI-007. | Technical Lead | P0 | Requires verification |
| RISK-011 | Platform | Telegram outage blocks storefronts and notifications. | Low | High | Dashboard remains usable; notification retry (D5.5); communicate status to sellers. | Operations Lead | P0 | Open |
| RISK-012 | Platform | Mini App behaves differently across Telegram clients and devices. | Medium | Medium | Test on major Telegram clients and common devices in Cambodia during pilot. | Technical Lead | P0 | Open |
| RISK-013 | Platform | Bot notification delivery failures go unnoticed. | Medium | Medium | Delivery logs, automatic retry, dashboard fallback (D5.5); transactions never depend on notification success (BR-D017). | Technical Lead | P0 | Mitigation planned |

### 3.3 Payment risks

| Risk ID | Category | Description | Likelihood | Impact | Proposed mitigation | Responsible role | Release impact | Status |
|---|---|---|---|---|---|---|---|---|
| RISK-014 | Payment | Customers submit fake or edited payment screenshots. | High | High | Screenshots are evidence only (BR-D009); sellers confirm funds in their own account (D2.6); seller guidance. | Product Owner | P0 | Mitigation planned |
| RISK-015 | Payment | Customer pays an incorrect amount or currency. | Medium | Medium | Verification checklist covers amount and currency (BR-D008); reconciliation process ([Business Overview §8](BUSINESS_OVERVIEW.md#8-payment-reconciliation-process)). | Product Owner | P0 | Mitigation planned |
| RISK-016 | Payment | One transaction reference is reused for several orders. | Medium | High | Record transaction references where available and warn on duplicates within a store (BR-D019). | Technical Lead | P0 | Mitigation planned |
| RISK-017 | Payment | Customer pays after the payment deadline or after cancellation. | Medium | Medium | Expiry does not assume non-payment (OI-003); late-payment reconciliation; refund obligation recorded. | Product Owner | P0 safety gate | Open |
| RISK-018 | Payment | Customer pays the wrong recipient account. | Low | High | Show the seller's configured payment details clearly with store name; verification checks recipient. | Product Owner | P0 | Mitigation planned |
| RISK-019 | Payment | Slow manual payment verification frustrates customers. | Medium | Medium | Immediate bot notification of payment submission (D5.1); measure verification time during pilot. | Product Owner | P0 | Open |
| RISK-020 | Payment | Seller fails to refund a customer. | Low | High | Refunds recorded and tracked (D4.5); complaint process (D4.7); administrator enforcement (B13). | Operations Lead | P0 safety gate | Open |
| RISK-021 | Payment | Bakong / KHQR production API access for automated verification is unconfirmed. | Unknown — no inquiry has been made about Bakong/KHQR production access for third-party platforms, so no basis for a rating exists | Medium | Manual verification only in MVP (D2.3). Investigate official access terms before planning automation. | Technical Lead | P2 | Requires verification |
| RISK-022 | Payment | TeleCart's authority to verify payments for independent sellers' accounts is unconfirmed. | Unknown — depends on legal review and on a seller consent model that does not yet exist | Medium | Do not plan automated verification until authority and consent model are confirmed legally and technically. | Legal Advisor | P2 | Requires legal review |

### 3.4 Security risks

| Risk ID | Category | Description | Likelihood | Impact | Proposed mitigation | Responsible role | Release impact | Status |
|---|---|---|---|---|---|---|---|---|
| RISK-023 | Security | Cross-tenant data exposure between stores. | Medium | High | Store-scoped access on every operation; isolation tests; target of zero (KPI-010). | Security Lead | P0 | Mitigation planned |
| RISK-024 | Security | Seller account takeover. | Medium | High | Strong authentication, secure linking and recovery (OI-018), audit of sensitive changes. | Security Lead | P0 | Mitigation planned |
| RISK-025 | Security | Unauthorized or forged Telegram bot actions. | Medium | High | Server-side authorization of every callback; replay protection; link bot only to verified seller accounts. | Security Lead | P0 | Mitigation planned |
| RISK-026 | Security | Attacker changes a store's payment details to redirect customer payments. | Medium | High | Additional security controls on payment detail changes (BR-B010, OI-010); audit and owner notification. | Security Lead | P0 | Open |
| RISK-027 | Security | Malicious file uploads (images, payment evidence, import files). | Medium | High | Secure upload policy: type and size checks, content validation, private storage for evidence. | Security Lead | P0 / P1 | Mitigation planned |
| RISK-028 | Security | Inventory race conditions cause overselling. | Medium | High | Atomic reservations (BR-C004); concurrency tests; target of zero (KPI-009). | Technical Lead | P0 | Mitigation planned |
| RISK-029 | Security | Duplicate checkout requests create duplicate orders. | Medium | Medium | Idempotent checkout (BR-D004); target of zero (KPI-008). | Technical Lead | P0 | Mitigation planned |
| RISK-030 | Security | Unauthorized export of business or customer data. | Low | High | Owner-only exports (BR-E008); audit every export. | Security Lead | P1 | Mitigation planned |
| RISK-056 | Security / Governance | The repository is public during development (amendment E5.2-A1). Exposure includes proprietary strategy and documents, commit metadata (author names and emails), and any secret, personal or confidential operational data committed by mistake. Content that has been public may remain in third-party copies, forks or caches even if visibility later changes. | Certain (exposure exists) / Medium (accidental secret or data commit, proposed) | High | Secret and data rules in [AGENTS.md §8](../../AGENTS.md#8-secret-and-data-management); pre-commit secret scanning in every task; no production data in the repository; reassess visibility before commercial deployment; rotate any secret that is ever committed. | Product Owner, Security Lead | All phases; reassess before commercial deployment | Accepted by product owner (D-01); monitor |
| RISK-057 | Security | Telegram seller sign-in (PROMPT-014A) adds a second way into a seller account. Residual items: linking and first-password notices reach only a verified email; short email codes; behaviour in real Telegram clients unverified. | Low | High | Server-side launch data validation with replay receipts; password proof for linking, never automatic merging; separate memory-only credential; recent password for sensitive changes; throttles; realm and gateway tests (IMP-016 §5). Independent review before release (OI-080). | Security Lead | P0 | Mitigation implemented; self-reviewed only (not independent) |

### 3.5 Legal and compliance dependencies

All items below **require qualified local legal review before commercial launch.** No legal conclusion has been reached.

| Risk ID | Category | Description | Likelihood | Impact | Proposed mitigation | Responsible role | Release impact | Status |
|---|---|---|---|---|---|---|---|---|
| RISK-031 | Legal | Cambodian e-commerce obligations that may apply to TeleCart as a platform and to sellers. | Unknown | High | Engage a local legal advisor; record findings before beta. | Legal Advisor | Commercial safety gate | Requires legal review |
| RISK-032 | Legal | Seller registration and licensing requirements (individuals and businesses). | Unknown | High | Legal review; seller agreement allocating responsibility. | Legal Advisor | Public beta | Requires legal review |
| RISK-033 | Legal | Consumer protection requirements (disclosures, returns, refunds). | Unknown | High | Legal review; required disclosures before real orders (OI-019). | Legal Advisor | Commercial safety gate | Requires legal review |
| RISK-034 | Legal | Payment-related regulatory obligations, including whether displaying seller payment details or verifying payments has regulatory implications. | Unknown | High | Legal review; keep TeleCart out of fund flows (A10). | Legal Advisor | Commercial safety gate | Requires legal review |
| RISK-035 | Legal | Tax and invoicing requirements, including whether receipts must meet specific formats. | Unknown | Medium | Legal and tax review; label receipts carefully until reviewed. | Legal Advisor | P1 | Requires legal review |
| RISK-036 | Legal | Privacy and data protection requirements for customer, seller and verification data. | Unknown | High | Legal review; data minimization; privacy notice. | Legal Advisor | Commercial safety gate | Requires legal review |
| RISK-037 | Legal | Data retention requirements (minimum and maximum periods). | Unknown | Medium | Legal review; configurable retention (OI-008). | Legal Advisor | Commercial safety gate | Requires legal review |
| RISK-038 | Legal | Prohibited and restricted product policies. | Unknown | High | Legal review of prohibited list (OI-011); administrator enforcement (C3.7). | Legal Advisor | P0 | Requires legal review |
| RISK-039 | Legal | Terms of service, seller agreement, customer privacy notice, and refund and return disclosures not yet drafted. | Certain (not yet done) | High | Draft and legally review before real transactions. | Legal Advisor | Commercial safety gate | Open |
| RISK-040 | Legal | Open-source license obligations in a proprietary product. | Medium | Medium | Maintain a dependency license inventory from the first implementation phase. | Technical Lead | All implementation | Open |

### 3.6 Operational and branding dependencies

| Risk ID | Category | Description | Likelihood | Impact | Proposed mitigation | Responsible role | Release impact | Status |
|---|---|---|---|---|---|---|---|---|
| RISK-041 | Branding | "TeleCart" trademark availability not verified. | Unknown | Medium | Trademark search before public beta; keep the name as a working name until then. | Product Owner | Public beta | Requires verification |
| RISK-042 | Branding | Domain availability not verified. | Unknown | Low | Check and register before beta. | Product Owner | Public beta | Requires verification |
| RISK-043 | Branding | Telegram bot username availability not verified. No username has been registered. | Unknown | Medium | Check availability during pilot preparation (not in this task). | Product Owner | P0 | Requires verification |
| RISK-044 | Operational | Phone verification provider not selected. | Medium (proposed) — selection, contracting and deliverability testing for Cambodian phone numbers have not started and are on the P0 critical path | Medium | Evaluate providers and costs (OI-004). | Technical Lead | P0 | Open |
| RISK-045 | Operational | Email delivery provider not selected. | Low (proposed) — email delivery is a commodity service with many providers; selection is routine but not yet made | Medium | Evaluate during architecture phase. | Technical Lead | P0 | Open |
| RISK-046 | Operational | Seller verification procedure not defined. | High (proposed) — the pilot cannot verify sellers without it, and no draft procedure exists yet | High | Define checklist and review steps in Phase 1 (OI-004). | Operations Lead | P0 | Open |
| RISK-047 | Operational | Ownership transfer verification procedure not defined. | Medium (proposed) — needed only for P1, but requires legal input that has not been engaged | Medium | Define with legal input (OI-005). | Operations Lead | P1 | Open |
| RISK-048 | Operational | Exchange-rate data source not selected. | Medium (proposed) — no candidate source identified; affects converted display only, not settlement | Medium | Decide source or seller-defined rate (OI-006). | Product Owner | P0 / P1 | Open |
| RISK-049 | Operational | Currency rounding and conversion policies not defined. | Medium (proposed) — without a defined policy, rounding differences between USD and KHR displays are likely to surface during the pilot | Medium | Define in Phase 1 (OI-006). | Business Analyst | P0 | Open |
| RISK-050 | Operational | Payment reconciliation procedure not yet operational. | High (proposed) — late, duplicate and mismatched payments are expected in manual flows (see RISK-014 to RISK-017) | High | Procedure in [Business Overview §8](BUSINESS_OVERVIEW.md#8-payment-reconciliation-process); seller guidance before real orders. | Operations Lead | Commercial safety gate | Mitigation planned |
| RISK-051 | Operational | Seller support response targets not defined. | Medium (proposed) — targets are not set and support capacity is unknown | Medium | Define targets (OI-013). | Support Lead | P0 | Open |
| RISK-052 | Operational | Infrastructure provider not selected. | Low (proposed) — routine architecture-phase decision with many available options | Medium | Decide in architecture phase. | Technical Lead | P0 | Open |
| RISK-053 | Operational | Pilot measurement period not defined. | Medium (proposed) — a proposal exists in Success Metrics §6 but is not approved | Medium | Approve proposal in [Success Metrics](SUCCESS_METRICS.md) (OI-012). | Product Owner | P0 | Open |
| RISK-054 | Operational | Image storage and compression policies not defined. | Low (proposed) — standard engineering decision; cost impact limited by the configured image limit | Low | Define in architecture phase (OI-014). | Technical Lead | P0 | Open |
| RISK-055 | Operational | Technical abuse thresholds and rate limits not defined. | Medium (proposed) — public Mini App and bot endpoints are exposed to automated traffic by design | Medium | Define in Phase 1 / architecture (OI-015). | Security Lead | P0 | Open |

---

## 4. Assumption register

Assumptions are beliefs the plan depends on. None is a verified fact.

| ASM ID | Assumption | Basis | How it will be validated | Related |
|---|---|---|---|---|
| ASM-001 | Many Cambodian online sellers already use Telegram for business communication. | Product owner's market understanding | Seller interviews; pilot recruitment | RISK-001 |
| ASM-002 | Customers are willing to order through a Mini App instead of chatting. | Hypothesis | Pilot order volume; customer feedback | KPI-004 |
| ASM-003 | A structured storefront reduces repetitive order-related messages by at least half. | Hypothesis behind KPI-006 | Baseline vs pilot comparison | KPI-006 |
| ASM-004 | Sellers will keep inventory accurate, including recording external sales. | Hypothesis | Pilot observation; stock-related rejections | RISK-006 |
| ASM-005 | Sellers can verify payments in their own accounts quickly enough for customers. | Hypothesis | Measure verification time during pilot | RISK-019 |
| ASM-006 | Manual seller verification review is manageable at pilot and beta scale. | Pilot is 10 sellers | Review effort tracked during pilot | B4 |
| ASM-007 | Some sellers will pay for subscriptions later. | Hypothesis | Willingness-to-pay interviews | RISK-004 |
| ASM-008 | Telegram Mini App and Bot platforms remain available on terms compatible with TeleCart. | Current platform availability | Review Telegram terms before launch | RISK-009 |
| ASM-009 | Sellers can provide their own KHQR code or bank transfer details for TeleCart to display to customers. | Common seller practice (unverified) | Seller interviews | D2.1 |
| ASM-010 | Khmer and English cover the initial market. | Product owner decision E4.5 | Pilot feedback | E4.5 |
| ASM-011 | Seller-managed delivery matches how target sellers already deliver. | Product owner decision A7 | Seller interviews | A7 |
| ASM-012 | Phone and Telegram verification is a sufficient deterrent for a small pilot. | Product owner decision B3 | Fraud and complaint incidents in pilot | B3 |
| ASM-013 | The owner-only model fits the initial ideal customer profile. | Product owner clarification | Interviews: how many sellers have staff handling orders | B6 |
| ASM-014 | Customers are comfortable sharing phone number and address through the Mini App. | Hypothesis | Checkout abandonment; feedback | D1.3 |
| ASM-015 | Default limits (3 stores, 500 products, 100 variants, 10 images) fit the ideal customer profile. | Product owner decisions E2.1–E2.4 | Pilot usage data | E2.1–E2.4 |
| ASM-016 | Free operation through pilot and early adoption is affordable for the project. | Product owner decision E1.1 | Monitor operating cost | RISK-007 |

---

## 5. Open issues

Updated in TASK-003. An issue is marked **Resolved** only when no decision, legal review, provider selection or measurement remains. Where only the business direction is approved, the issue stays open with the remaining dependency named. Original issue wording is unchanged. Blocking milestones: before product design, before architecture completion, before implementation, before P0 real paid orders, before P1 public beta, before P2 implementation.

| OI ID | Description | Related requirements | Responsible role | Required resolution | Blocking milestone | Status | Evidence needed | Next action |
|---|---|---|---|---|---|---|---|---|
| OI-001 | Decision count discrepancy: the TASK-001 prompt stated 110 decisions (27 in Checkpoint E) but the supplied tables contained 111 (28 in Checkpoint E). | — | Product Owner | — | — | Resolved 2026-12-17 (D-02) | D-02 record | None |
| OI-002 | What happens when the seller confirmation deadline (D1.5, default 24 h) passes: automatic expiry and reservation release (proposed), or other behavior. | FR-ORDER-008 | Product Owner | — | — | Resolved (RD-A01) | RD-A01 | None |
| OI-003 | Payment deadline expiry (D2.5): how long a reconciliation window lasts, when reserved stock is released, and how a late payment is handled once stock has been released. | FR-PAY-015, FR-PAY-016, FR-PAY-027, FR-PAY-028, FR-INV-007 | Product Owner | — | — | Resolved (RD-A02); exact transitions in STATE_MACHINES SM-05 | RD-A02; SM-05 | None |
| OI-004 | Seller verification method: how phone verification is performed, provider, review checklist, rejection reasons, re-verification. | FR-ONB-001, IR-VER-001 | Technical Lead, Operations Lead | Select phone verification method and provider; define review checklist | Before architecture completion | Business direction approved (RD-B05); provider and method open | Provider evaluation record; checklist | Evaluate providers in architecture |
| OI-005 | Ownership transfer identity verification procedure and evidence required. | FR-STORE-015, FR-STORE-016 | Product Owner, Legal Advisor | Define identity evidence for both parties | Before P1 public beta | Business direction approved (RD-B09); identity evidence open | Approved procedure | Legal input before P1 |
| OI-006 | Exchange-rate source, update frequency, rounding rules, and the release in which converted display is delivered. | FR-PRICE-005, FR-PRICE-007, DR-031 | Product Owner | Rate source and freshness (OI-030) | Before P1 public beta | Business direction approved (RD-C05); see OI-030 for provider | OI-030 closure | Track under OI-030 |
| OI-007 | Exact conditions under which the TeleCart Bot may message a customer; behavior when it cannot. | FR-NOTIF-015, IR-TG-007 | Technical Lead | Confirm conditions under which the bot may message customers | Before architecture completion | Open — external validation pending (RD-D07, RD-B11) | Telegram documentation review recorded | Review in architecture |
| OI-008 | Retention periods for orders, carts, audit logs, payment evidence, verification data and deleted stores; deletion procedure. | FR-GOV-003, FR-GOV-004, NFR-PRIV-004 | Product Owner, Legal Advisor | Final legal retention periods | Before P0 real paid orders | Open — provisional periods approved (RD-E07); legal review pending | Legal review record | Engage legal advisor |
| OI-009 | Failed or refused delivery after dispatch: order outcome and stock return movement (not in the confirmed movement list). | FR-FUL-012, FR-FUL-017, FR-FUL-018 | Product Owner | — | — | Resolved (RD-A03) | RD-A03; SM-06 | None |
| OI-010 | Which additional security controls apply to payment account changes (re-authentication, delay, notification, admin review). | FR-PAY-005, FR-PAY-031 | Security Lead | See OI-028 | Before architecture completion | Business direction approved (RD-B04); ownership verification capability open (OI-028) | OI-028 closure | Track under OI-028 |
| OI-011 | Content of the prohibited and restricted product list. | FR-CAT-017, FR-ADMIN-006, FR-ADMIN-018 | Product Owner, Legal Advisor | Legally reviewed prohibited-products policy | Before P0 real paid orders | Open — legal review pending (RD-E09) | Approved policy | Draft preliminary list for legal review |
| OI-012 | Pilot measurement period and KPI observation windows (proposal in [Success Metrics](SUCCESS_METRICS.md)). | FR-GOV-006 | Product Owner | — | — | Resolved (RD-E13); measurement definitions in SUCCESS_METRICS §6 | RD-E13 | None |
| OI-013 | Support response targets for sellers, customers and complaints. | FR-ADMIN-007 | Support Lead | See OI-041 | Before P0 real paid orders | Business direction approved (RD-E10); staffing open (OI-041) | OI-041 closure | Track under OI-041 |
| OI-014 | Image storage, maximum file size, formats and compression policy. | FR-CAT-012, NFR-PERF-008 | Technical Lead | — | — | Resolved (RD-C09); storage provider open (OI-033) | RD-C09 | None |
| OI-015 | Technical rate limits and abuse thresholds. | NFR-SEC-010 | Security Lead | Validate thresholds | Before architecture completion | Provisional thresholds approved (RD-D08); validation open (OI-036) | OI-036 closure | Track under OI-036 |
| OI-016 | Store pause, suspension and closure: handling of open orders, reservations and storefront messaging; closure procedure. | FR-STORE-012 to FR-STORE-014, FR-AUTH-010 | Product Owner | — | — | Resolved (RD-B06, RD-B07) | RD-B06; RD-B07 | None |
| OI-017 | Cancellation after payment verification: refund timing expectations and evidence the seller records. | FR-RET-005, FR-RET-019 | Legal Advisor | Legal refund obligations | Before P0 real paid orders | Open — provisional targets approved (RD-A10); legal review pending | Legal review record | Include in legal review |
| OI-018 | Linking, recovery and conflict rules between Telegram login and email login for one seller account. | FR-AUTH-001 to FR-AUTH-019 | Security Lead | — | — | Resolved (RD-B01, RD-D13): Telegram and email are no longer seller login methods | RD-B01 | None |
| OI-019 | Legally required customer disclosures before real paid orders. | FR-CHK-014, FR-STORE-009 | Legal Advisor | Required customer and seller disclosures | Before P0 real paid orders | Open — legal review pending (RD-E11). Technical structure implemented in IM3 (RD-K04, IMP-009): disclosure completeness plus a separate legal gate that keeps publication blocked; **not legally resolved** 2026-12-22 (PROMPT-014B.1, RD-O01): customer-facing privacy notice, terms and standard rules are now platform-managed and versioned; the content must be written and legally approved, and only then marked non-synthetic. Synthetic versions never satisfy legal approval (FR-POL-001). Still open. | Legal review record | Engage legal advisor |
| OI-020 | Scope of "basic" discounts and sale prices (percentage, fixed amount, scheduled). | FR-PRICE-009 | Product Owner | — | — | Resolved (RD-E03) | RD-E03 | None |
| OI-021 | Platform minimum standards for seller return policies. | FR-RET-008 | Product Owner, Legal Advisor | Minimum return policy standards | Before P0 real paid orders | Open — legal review pending (RD-E11) 2026-12-22 (RD-O07, RD-O08): proposed answer recorded: three return preferences with a 7-day window, standard rules for faulty, wrong or not-as-described items always apply, and the delivery fee refunded only when the seller is at fault. Wording test-only; legal review still required. Still open. | Legal review record | Include in legal review |
| OI-022 | How cash collection is recorded (by seller at delivery/pickup) and its effect on order completion. | FR-PAY-018, FR-ORDER-015 | Product Owner | — | — | Resolved (RD-A05) | RD-A05 | None |
| OI-023 | Exception process when a seller's stock adjustment would leave on-hand below reserved quantity. | FR-INV-011 | Product Owner | — | — | Resolved (RD-A06) | RD-A06 | None |
| OI-024 | Definition of "required store setup" for publication. | FR-STORE-009 | Product Owner | — | — | Resolved (RD-B08); disclosure content depends on OI-019 | RD-B08 | None |
| OI-025 | Whether an order is rejected or partially fulfilled when stock is found missing after confirmation (partial fulfillment is not in scope). | FR-ORDER-017, FR-INV-023 | Product Owner | — | — | Resolved (RD-A04) | RD-A04 | None |
| OI-026 | Release assignment for automated seller verification (B4 "automation later"). It is not in the confirmed P2 list. Proposed: P2. | — | Product Owner | — | Before P2 implementation | Resolved (RD-B05): automated seller approval is P2 | RD-B05 | None |
| OI-027 | How the permanent basic free plan (E1.5) is defined: proposed to define free-plan entitlements together with entitlement readiness (E1.4, P1), with plan limits and pricing in P2. | FR-PLAN-002 | Product Owner | — | — | Resolved (RD-E01, RD-E02); pricing open (OI-045) | RD-E01 | None |
| OI-028 | Payment account ownership verification: no verified method exists for confirming that a seller controls a newly configured KHQR or bank account. | FR-PAY-005, IR-PAY-005 | Security Lead, Product Owner | Identify a feasible verification method or an approved manual procedure | Before architecture completion | Open — external validation pending | Method assessment | Assess options in architecture |
| OI-029 | Telegram technical validation: identity validation, freshness and replay protection, webhook secret and callback handling must be confirmed against current official Telegram documentation. | FR-AUTH-006, IR-TG-004, IR-TG-006, NFR-SEC-004 | Technical Lead | Documented validation of each mechanism | Before architecture completion | Partially verified 2026-12-17 against official Telegram documentation ([Telegram Integration Architecture §2](../04-technical-design/TELEGRAM_INTEGRATION_ARCHITECTURE.md#2-platform-verification-oi-029)); implementation tests pending | Architecture decision record | Review official documentation |
| OI-030 | Exchange-rate provider and freshness and rounding policy for conditional converted display. | FR-PRICE-005, IR-OPS-005 | Product Owner, Technical Lead | Select a reliable source; define freshness and rounding | Before P1 public beta | Open | Provider evaluation | Evaluate before P1 |
| OI-031 | Email provider for recovery, reset and security notifications. | IR-VER-002, IR-OPS-001 | Technical Lead | Select provider; configure sending-domain authentication | Before architecture completion | Open | Provider evaluation | Evaluate in architecture |
| OI-032 | Cambodian legal and regulatory review: terms of service, seller agreement, privacy policy, e-commerce registration and licensing, tax and invoice obligations, payment regulatory obligations, third-party software licensing. | FR-GOV-007, FR-PAY-020, FR-PAY-021 | Product Owner, Legal Advisor | Complete legal review | Before P0 real paid orders | Open — legal review pending | Legal review record | Engage qualified Cambodian legal advisor |
| OI-033 | Object storage provider (S3-compatible). | IR-FILE-001, IR-FILE-002 | Technical Lead | Select provider and region | Before architecture completion | Open | Provider evaluation | Evaluate in architecture |
| OI-034 | Hosting provider for staging and production. | IR-OPS-006, IR-OPS-004 | Technical Lead | Select provider | Before architecture completion | Open | Provider evaluation | Evaluate in architecture |
| OI-035 | Monitoring, logging and error-tracking provider. | IR-OPS-002, IR-OPS-003 | Operations Lead | Select cost-effective tooling | Before architecture completion | Open | Provider evaluation | Evaluate in architecture |
| OI-036 | Exact security configuration: password hashing algorithm and parameters, password policy, username normalization, recovery token design, re-authentication window, rate-limit validation, suspicious-change rules. | FR-AUTH-009, FR-AUTH-013, FR-AUTH-014, FR-AUTH-017, NFR-SEC-001, NFR-SEC-010 | Security Lead | Approved security configuration | Before architecture completion | **Partially resolved (IM1, 2026-12-18):** identity parameters approved in principle (Checkpoint I5), reconciled and implemented ([TD-018 §3](../04-technical-design/SECURITY_ARCHITECTURE.md#3-security-parameters-oi-036--im1-reconciliation-checkpoint-i5)). Still open: suspicious payment-change rules, evidence URL lifetime, non-image upload limits, secondary throttle values, MFA challenge window and step-up freshness, rate-limit validation (OI-015) | Owner approval of the remaining values; load and abuse test results | Review TD-018 §3 remaining items |
| OI-037 | Supported client version matrix (Telegram Android, iOS, Desktop; Chrome, Safari, Edge, Firefox). | NFR-USE-006 | QA Lead | Define supported versions | Before implementation | Open | Approved matrix | Define with architecture and testing |
| OI-038 | Actual performance verification of provisional targets. | NFR-PERF-001 to NFR-PERF-009 | QA Lead | Load test results | Before P0 real paid orders | Open — not measured | Load test report | Plan load tests |
| OI-039 | Backup restoration verification (RPO, RTO, post-recovery reconciliation). | NFR-BDR-001 to NFR-BDR-006 | Operations Lead | Successful restore test | Before P0 real paid orders | Open — not demonstrated | Restore test record | Plan restore test |
| OI-040 | Map provider and licensing for optional map pins. | IR-MAP-001 | Technical Lead | Select provider or disable map pins | Before architecture completion | Open | Provider evaluation | Evaluate in architecture |
| OI-041 | Support staffing and operating-hours feasibility for provisional acknowledgment targets. | FR-ADMIN-007 | Support Lead | Confirm staffing | Before P0 real paid orders | Open | Staffing plan | Plan before pilot |
| OI-042 | Privacy and legal review of customer directory export. | FR-DATA-010 | Legal Advisor | Approve, modify or reject the export | Before P1 public beta | Open — legal review pending | Review record | Include in legal review |
| OI-043 | Beta historical workload confirmation (up to one million synthetic orders). | NFR-SCAL-003, NFR-SCAL-004 | Product Owner, Technical Lead | Confirm beta workload | Before P1 public beta | Open | Approved workload | Confirm before beta |
| OI-044 | Automated Bakong/KHQR verification access for a third-party platform. | FR-PAY-025, IR-PAY-003 | Product Owner | Approved access, if any | Before P2 implementation | Open — external, P2 | Provider authorization | None before P2 |
| OI-046 | Dispute window duration for completed refunds (RD-F08). | FR-RET-022, FR-RET-014 | Product Owner, Legal Advisor | Approve a duration or confirm disputes are handled without a fixed window | Before P0 real paid orders | Open — legal and business policy review pending | Approved policy | Include in legal review |
| OI-047 | Closure-cancellation eligibility policy for Closing stores (RD-F06). | FR-STORE-021 | Product Owner | Define eligibility conditions | Before implementation | Open | Approved policy | Product owner decision |
| OI-048 | Test order simulation and inventory-isolation mechanism (RD-F04). | FR-GOV-005, FR-ORDER-019 | Technical Lead | Design the mechanism in PROMPT-005 | Before architecture completion | Design proposed — [Test Order Architecture](../04-technical-design/TEST_ORDER_ARCHITECTURE.md) (ADR-022); pending technical and product owner review | Approved ADR | Review TD-024 |
| OI-045 | Future subscription pricing and billing. | FR-PLAN-007 | Product Owner | Pricing decision | Before P2 implementation | Open — P2 | Approved pricing | None before P2 |
| OI-049 | OD-025 candidate list discrepancy: FR-RET-021 lists three candidate invalidation conditions (including store final closure); Requirements Validation §5 and SM-08 list two. | FR-RET-021 | Product Owner | Confirm the candidate list when deciding OD-025 | Before implementation of FR-RET-021 | Open | Owner decision | Decide with OD-025 |
| OI-050 | Whether platform minimum or maximum bounds are required for seller pickup collection periods (RD-G01 introduces none). | FR-FUL-019 | Product Owner | Confirm that no bounds are required, or approve bounds | Before implementation (only if bounds are required) | Open | Owner decision | None required for design |
| OI-051 | Escalated mismatch reconciliation: who may resolve a case the seller leaves unresolved, and whether an administrator may close it, so that reservations are not held indefinitely (RD-G09). | FR-PAY-027, FR-PAY-030 | Product Owner, Operations Lead | Approve escalation resolution authority and procedure | Before P0 real paid orders | Open | Approved procedure | Decide with operations runbook |
| OI-052 | Live Telegram client compatibility of Mini App sign-in is untested: IM1 validated signed fixtures only (synthetic bot token). Includes the reading that the HMAC data-check-string contains every received field except `hash` (also `signature`), loading of the Telegram WebApp script, and behaviour on Android, iOS, Desktop and Web clients. | FR-AUTH-005, FR-AUTH-006, IR-TG-004 | Technical Lead | Test with a real (non-production) bot and Telegram clients | Before any Telegram pilot | **Resolved 2026-12-18 (owner-verified)**: Mini App opened from @TeleCartDevBot's menu button through the customer-only gateway and quick tunnel; automatic Telegram sign-in, light and dark themes, close/reopen, reload and English/Khmer switching passed on the owner's Telegram client. Other clients and versions not individually tested (tracked in OI-037 and OI-060) | Owner test record (TD-020 §10.4) | None |
| OI-053 | Argon2id parameters (m=19 MiB, t=2, p=1, the OWASP minimum) were benchmarked only on a development laptop (19 ms per verification). | NFR-SEC-001 | Technical Lead | Benchmark on the production host size; raise memory/iterations if latency and memory allow | Before production | Open | Benchmark record | Run benchmark when the host is chosen |
| OI-054 | Administrator lifecycle beyond IM1: administrators are created only by the operator command; MFA reset by another administrator, administrator listing and deactivation APIs, and the "at least two active administrators" rule are not implemented. | FR-ADMIN-013, NFR-SEC-015 | Product Owner, Security Lead | Approve the administrator management scope and milestone | Before pilot | Open | Approved scope | Plan in the administration milestone |
| OI-055 | Khmer wording: identity emails are English only, and Khmer UI strings for authentication are provisional (not linguistically reviewed, see TOD-16). | NFR-LOC-001, FR-LOC-002 | Product Owner | Reviewed Khmer texts | Before pilot | Open 2026-12-22 (PROMPT-014B.1): new Khmer strings for the delivery methods, return choices, TeleCart policies and the storefront are provisional too. | Reviewed strings | Linguistic review |
| OI-056 | Production email delivery is not selected: IM1 delivers to the local Mailpit only (no internet relay). Provider, sender domain, SPF/DKIM/DMARC and bounce handling are open. | FR-AUTH-002, FR-AUTH-019 | Operations Lead | Provider selection and domain configuration | Before pilot | Open | Provider decision; deliverability test | Select provider at deployment planning |
| OI-057 | Seller terms version accepted at registration is the placeholder `provisional-2026-12` (configuration `TELECART_TERMS_VERSION`); approved seller terms do not exist yet. | FR-AUTH-001, BREQ legal | Legal Advisor, Product Owner | Approved terms and version identifier | Before pilot | Open | Approved terms | Include in legal review |
| OI-058 | Audit events are serialized by one PostgreSQL advisory lock (hash chain). Authentication failures add audit writes; throughput under login-abuse load is not measured (IM1 test: 8 concurrent logins in about 0.1 s locally). | NFR-PERF-*, FR-GOV-001 | Technical Lead | Load test of authentication with auditing | Before production | Open | Load test result (see OI-038) | Include in load tests |
| OI-059 | Client address for throttling: production must list the reverse proxy in `TELECART_TRUSTED_PROXIES`; per-network limits (IPv4 /24) need validation for carrier-grade NAT, where many customers share addresses. | NFR-SEC-010 | Operations Lead, Security Lead | Proxy configuration and NAT validation | Before production | Open | Configuration and test record | Validate with OI-015 |
| OI-060 | A reload inside one Mini App launch may resend the same `initData`; the server refuses it as a replay (decision I4), so the customer must close and reopen TeleCart. Whether this happens on real clients, and whether a security-preserving alternative is wanted (for example: a repeated payload within its 5-minute freshness revokes the earlier session and issues one replacement, never more than one live session per payload), needs live evidence and an owner decision. | FR-AUTH-005, RD-B11 | Product Owner, Security Lead | Live observation; decision on reload handling | Before Telegram pilot | **Mitigated for the tested client (2026-12-18)**: reload passed in owner testing without weakening replay protection; open for other Telegram clients and versions, where a reload may still be refused and the app asks the customer to reopen TeleCart | Cross-client observations | Re-check when the client matrix (OI-037) is tested. Seller Mini App reload not observed in the 2026-12-21 session (PDV2-021 §6.4b row 5) |
| OI-061 | Phone verification has no approved method or provider: the IM2 runtime reports PROVIDER_UNAVAILABLE, so no seller can complete verification or be approved, and no store can be published even after IM3. | FR-ONB-001, IR-VER-001, TOD-09 | Product Owner, Technical Lead | Approve method (SMS or other) and provider; then implement `PhoneVerificationProvider` | Before pilot onboarding | **Resolved for the pilot method 2026-12-18**: Telegram contact sharing (RD-K01) implemented (IMP-008 §3) and **passed live verification (owner-reported, IMP-009 §2)**; the recorded number is the one Telegram holds, not SIM proof; SMS optional later | Approved method and provider | Extends OI-004 |
| OI-062 | Live Telegram verification and notification linking need the owner to configure the bot username and register the webhook through the temporary tunnel; not yet executed. | FR-ONB-002, FR-NOTIF-002, IR-TG-006 | Product Owner | Owner test as in IMP-007 §6 | Before IM2 sign-off | **Resolved 2026-12-18 (owner-reported)**: real seller Telegram linking PASS through the gateway, tunnel and registered webhook (IMP-008 §2) | Owner test record | Synthetic webhook updates pass in automated tests |
| OI-063 | Suspicious payment-change triggers partly evaluable: new-device logins and open unverified online orders have no data source yet; reset and change of password are not distinguished. | TD-018 §3.1, RD-J01, FR-PAY-005 | Security Lead | Add device-login and order signals when available (IM5) | Before pilot payments | Open | Updated trigger evaluation | Every online change is reviewed manually anyway |
| OI-064 | Uploaded files (evidence, images) are not scanned for malware; images are re-encoded, PDFs are stored as received and served only as downloads. | NFR-SEC-007, TD-021 | Security Lead | Choose a scanning approach before cloud deployment | Before pilot | **Mitigated 2026-12-18**: unscanned evidence is served only in local, test and CI environments (`EVIDENCE_QUARANTINED` elsewhere); scanner still to be chosen | Scanner decision | Administrators warned in the UI |
| OI-065 | Server-side validation messages are English only; field errors in the Khmer UI may show English text. | FR-LOC-001 | Product Owner | Localize validation codes in the clients or the server | Before pilot | Open | — | Error codes are localized; messages are not |
| OI-066 | Store closure finalization and closure cancellation fail closed until order obligations (IM5) and the OI-047 guard exist; publication also waits for required disclosures (OI-019). | FR-STORE-014, FR-STORE-021, FR-STORE-009 | Product Owner | Resolve with IM5 and OI-047/OI-019 | Before pilot | Open | — | Draft closure works |
| OI-067 | WebP branding images are refused (JDK cannot decode WebP); only JPEG and PNG accepted. | FR-STORE-005 | Technical Lead | Decide whether WebP is needed | Before pilot | Open | — | Stricter than the requirement |
| OI-068 | Platform settings operations (`getPlatformSettings`, `updatePlatformSettings`) are not implemented; the default store quota (3) can be changed only by migration, per-seller exceptions through `grantLimitOverride`. | RD-J09, FR-ADMIN-017 | Product Owner | Schedule with administrator tools (IM8) | Before pilot | Open | — | Overrides audited |
| OI-069 | PROMPT-009 asked for restoring archived products; SM-03 makes Archived terminal. IM3 follows SM-03 (no restore). | SM-03, FR-CAT-015 | Product Owner | Confirm terminal archive or approve a restore transition (and its quota recheck) | Before pilot | **Resolved 2026-12-19 (RD-L05)**: Show in store / Hide from store / Show again / Archive permanently; archive stays terminal (SM-03) | — | Conflict recorded, not resolved silently |
| OI-070 | Administrator view of the seller business profile (with field-level privacy) and an administrator product-moderation screen are not implemented; moderation exists as an API (`moderateProduct`) only. | RD-K03, FR-CAT-017, FR-ADMIN-006 | Product Owner | Schedule with administrator tools | Before pilot | Open — confirmed as a Release 1.0 requirement (RD-L07; FR-ADMIN-020, FR-ADMIN-021); remains open until implemented and verified | — | IM3 gap |
| OI-071 | Low-stock alerts (FR-INV-015) are recorded once per crossing as outbox events (`inventory.low_stock_reached`) but not yet delivered by bot or dashboard (FR-NOTIF-009). | FR-INV-015, FR-NOTIF-009 | Technical Lead | Deliver with notifications | R1.1 (RD-L04) | Open | — | Event recorded; no message sent |
| OI-072 | The legal disclosure gate (`legal.disclosures_approved`) can only be changed by a database operator; there is no audited administrator mechanism, and it must not be set without a recorded legal decision (OI-019). | RD-K04, OI-019 | Product Owner, Legal Advisor | Define who records legal approval and how it is audited | Before any store is published | **Decided 2026-12-19 (RD-L07)**: administrator action with MFA, legal reference and dual approval (FR-ADMIN-022); not implemented — stays open until built | — | Gate defaults to closed |
| OI-073 | Business registration and business address are enforced only behind policy gates that default to off, because legal requirements are unknown. | RD-K03 | Legal Advisor | Decide whether either is legally required | Before pilot | Open | — | Fields collected optionally |
| OI-074 | Bulk stock adjustment, per-SKU low-stock thresholds and image-to-variant linking exist in the API but have no seller screen yet. | FR-INV-014, FR-INV-019, FR-CAT-011 | Product Owner | Prioritize the screens | Bulk adjustment and variant images: R1.1 (RD-L04). Per-option low-stock limit (FR-INV-014): R1.0 | Open | — | API tested |
| OI-075 | The proposed Telegram-first seller experience needs seller sign-in from validated Telegram identity, which conflicts with the approved RD-B01 (seller login is username and password only; FR-AUTH-004 and FR-AUTH-011 superseded). | B1-A1, RD-B01, FR-AUTH-004 | Product Owner | Decide PR-01 (product revision checkpoint) | Before the seller Mini App design | **Resolved 2026-12-19 (RD-L01, B1-A2)**: RD-B01 superseded in part; FR-AUTH-020 to FR-AUTH-026 | — | TASK-010 |
| OI-076 | Choosing or capturing photos inside a Telegram Mini App (file input) is not stated in the official Mini App documentation; the seller product flow depends on it. | ADD-04, FR-CAT-010 | Technical Lead | Spike S-1 on Telegram Android, iOS and Desktop; fallback via sending photos to the bot | Before Figma approval | **Partly investigated 2026-12-19**: browser engines pass (desktop and Android-emulated Chrome); Telegram clients unverified — owner checklist in the Telegram Feasibility Report | — | TASK-010; seller app device procedure and isolated test environment ready (PDV2-021 §6.4a; PROMPT-014A.1). **2026-12-21 (PROMPT-014A.2):** Seller Mini App sign-in, registration, linking and sign-out owner-observed on Telegram iOS and Desktop (IMP-017); this does not cover photos. Photo test (§6.3) not executed on any client; Android untested. 2026-12-21 (PROMPT-014B): store setup screens added without any upload (RD-N01); device checklist PDV2-021 §6.4c not executed. 2026-12-23: photo session procedure re-checked against the repository (PDV2-021 §6.3), ready for the owner; not run. **Still open**; blocks photo and upload screens (IMP-018 Q-B1) |
| OI-077 | PROMPT-012 asks for an owner-approved Figma file built through an authorized Figma integration; no Figma integration is available in the agent environment (verified 2026-12-20), so Figma variables, components and prototypes cannot be created by the agent. | PROMPT-012 Batch K, PRV-017 | Product Owner | Decide DD-04: connect a Figma integration, have a designer build the file from the specifications, or accept the claude.ai design canvas plus repository specifications as source of record | Before Checkpoint B | **Resolved** — owner decision 2026-12-20 (PROMPT-013, DD-04): Figma is optional; the existing design workspace, repository sources, previews and developer handoff are the source of record | 2026-12-20 | TASK-012, TASK-012.2, TASK-013 |
| OI-078 | FR-AUTH-022 lets a seller unlink Telegram and link again, but the verified Telegram identity of a seller under review or approved cannot change today. | FR-AUTH-022, RD-L01 | Product Owner | Decide which rule applies ([PDV2-021](../07-product-design-v2/SELLER_MINI_APP_READINESS.md#5-questions), Q2) | Before PROMPT-014 identity work | Open | — | TASK-013.2 |
| OI-079 | The administrator payment review does not show the seller's KHQR image: no administrator operation serves it. The screen says so. | FR-PAY-005, FR-PAY-031, TOD-07 | Product Owner, Technical Lead | Approve a narrow, audited administrator operation like the evidence links | Before any KHQR method is used for real payments | Open. PROMPT-014B shows the KHQR state in the Seller Mini App without the image and adds no administrator image operation | — | TASK-013.2 security review |
| OI-080 | The Telegram seller identity, the Seller Mini App credential and the seller gateway have had only a self-review by the implementing agent, not an independent security review. | FR-AUTH-020 to FR-AUTH-026, NFR-SEC-021, ADR-035, ADR-036 | Security Lead | Independent security review with findings resolved | Before release and before any seller tunnel beyond an owner-confirmed test session | Open. 2026-12-21: owner-observed real-client behaviour and read-only database checks (IMP-017) are **not** an independent review. Added to the review scope: sign-out ends only the Mini App session in use, while sessions from earlier launches end after 30 minutes idle (ADR-035; IMP-017 §3.3). The policy was not changed in PROMPT-014B. 2026-12-21 (PROMPT-014B): the review scope grows by the new seller gateway routes, password confirmation from Mini App sessions, the first-password and first-email rules, security notices through the bot, and the test-bot messaging mode (IMP-019 §6). The milestone's self-review is **not** an independent review 2026-12-22 (PROMPT-014B.1): scope adds the platform policy and acknowledgment routes (two new seller gateway routes) and the changed fulfillment and policy contracts (IMP-020 §10). Self-review only. | Review report | Arrange the review |
| OI-081 | Sellers without a verified email get no notice when Telegram sign-in is linked or a first password is set; a Telegram bot notice is not implemented. | FR-AUTH-022, FR-AUTH-024, RD-M04 | Product Owner, Technical Lead | Decide and implement a bot notice (or require an email first) | Before real seller onboarding | Open | Notice delivered in tests | PROMPT-014B or later |
| OI-082 | Phone verification by contact sharing (RD-K01) arrives through the bot webhook. The isolated seller test environment disables bot delivery and its gateway does not forward the webhook (ADR-036), so in-app phone verification cannot be tested end to end with the test bot. | FR-ONB-001, RD-K01, RD-M09, ADR-036 | Product Owner, Security Lead | Decide whether the test bot may receive webhook updates in the isolated environment (IMP-018 Q-B2) | Before the PROMPT-014B verification screen is tested on devices | Open. **Decision taken (RD-N02); messaging mode implemented (PROMPT-014B batch L, 2026-12-21)**: `seller-test.sh messaging-on --confirmed` registers only the test bot webhook, the gateway forwards only the webhook route (64 KB), the backend checks the secret, limits webhook requests to 120 a minute and answers only enrolled test participants (`TelegramTestBotModeIntegrationTest`). Not yet exercised with a live webhook or on a device (PDV2-021 §6.4c row 16); no public tunnel or webhook was opened 2026-12-22 (PROMPT-014B.1 §3): the owner reported phone verification by Telegram contact as successful in the isolated environment and saw a verified phone in the Seller Mini App (client not itemised; not reproduced independently). Refusing another person's contact was not reported. Stays open until that check and per-client results are recorded (PDV2-021 §6.4c-1). | Device result | Owner session |
| OI-083 | FR-ONB-011 (Telegram counted as verified when the seller starts in Telegram) is not implemented. For a website seller who links Telegram sign-in while already holding a **different** verified Telegram identity, the requirement and RD-M02 (identity change needs renewed verification) can point in different directions. | FR-ONB-011, FR-AUTH-022, RD-M01, RD-M02 | Product Owner | Confirm the rule for linked accounts (IMP-018 Q-B3); implement FR-ONB-011 for Telegram registrations in PROMPT-014B | Before PROMPT-014B backend work | **Implemented; closure proposed, pending owner review (2026-12-21, PROMPT-014B batch A).** Rule decided by the owner (RD-N03). New Telegram sellers are recorded as Telegram-verified at registration. Sellers registered before FR-ONB-011 are verified at their next sign-in, once. Linking never replaces a different verified identity or its notification destination. The account screen explains the difference without showing identifiers. Automated evidence: `TelegramSellerVerificationIntegrationTest` (6 tests) and `SellerAppAccountSecurityIntegrationTest` (4 tests), IMP-019 §4. No real-device evidence yet (PDV2-021 §6.4c rows 1–2) | Decision and tests | Owner review of IMP-019 |
| OI-084 | Platform policies (RD-O01) can only be added by an operator with database access; there is no administration screen to write, review, approve and publish versions, and no record of who approved non-synthetic content. | FR-POL-001, FR-ADMIN, OI-019 | Product Owner, Technical Lead | Administration workflow for platform policy versions with approval and audit | Before any non-synthetic platform policy is published | Open (raised PROMPT-014B.1, 2026-12-22) | Admin screen and tests | Administration milestone |
| OI-085 | Quote revision while the customer is deciding (SM-04 §5a): whether the seller may send a revised delivery quote before acceptance, and whether it restarts the 2-hour window (OD-014B1-01). Until decided the design offers no revision. | FR-ORDER-021, RD-O05 | Product Owner | Decide before the ordering milestone | Before order processing is built | Open (raised PROMPT-014B.1, 2026-12-22) | Decision | Owner |
| OI-086 | Order request notification buttons (RD-O09): the design puts only View order in the bot message; whether a direct Decline button (with a reason chosen in the bot) is wanted is an owner choice (OD-014B1-02). | FR-NOTIF-020 | Product Owner | Confirm the button set | Before the ordering milestone | Open (raised PROMPT-014B.1, 2026-12-22) | Decision | Owner |

TASK-005: OD-022 to OD-024 resolved by RD-G01 to RD-G03; OD-025 remains open (conditionally addressed by RD-G04). New product owner decisions raised in TASK-003 (OD-022 pickup not collected, OD-023 dispatch with a pending cancellation request, OD-024 delivery fee in return refunds, and OD-025 cancellation-request invalidation conditions from TASK-004) are in [Requirements Validation §5](../01-requirements/REQUIREMENTS_VALIDATION.md#5-open-decision-register).

## 6. External dependencies

| Dependency | Used for | Status |
|---|---|---|
| Telegram Mini App platform | Customer storefront | Available platform; terms to be reviewed |
| Telegram Bot API | Notifications and quick actions | Available platform; messaging permission rules to be verified (OI-007) |
| KHQR / Bakong | Customer payments (seller-provided payment details) | Used only as a payment method between customer and seller. No API integration in MVP. |
| Banks | Bank transfer payments | No integration in MVP |
| Phone verification provider | Seller verification | Not selected (OI-004) |
| Email delivery provider | Recovery email verification, password reset and security notifications (not a login method, RD-B01) | Not selected (OI-031) |
| Object storage provider | Images and evidence files | Not selected (OI-033) |
| Hosting provider | All environments | Not selected (OI-034) |
| Exchange-rate source | Converted price display (conditional P1) | Not selected (OI-030) |
| Qualified Cambodian legal advisor | Legal review | Not engaged (OI-032) |

## 7. Unresolved business questions

1. ~~Is 111 the correct decision total (OI-001)?~~ Resolved 2026-12-17: yes (D-02).
2. How long should stock stay reserved after the payment deadline while reconciliation happens (OI-003)?
3. Should an unconfirmed order expire automatically after the seller confirmation deadline (OI-002)?
4. What minimum return policy should the platform require (OI-021)?
5. What evidence is required for ownership transfer (OI-005)?
6. What exchange-rate source is acceptable to sellers and customers (OI-006)?
7. What does a seller see and do when a customer pays after the order was cancelled or expired (OI-003, OI-017)?

## 8. Technical uncertainties

| Uncertainty | Note |
|---|---|
| Telegram Mini App capabilities across clients | Behavior differs by client; to be tested (RISK-012). |
| Bot messaging permission model | To be verified against current Telegram documentation (OI-007). |
| Concurrency approach for reservations | Proposed in [Data Integrity and Concurrency](../04-technical-design/DATA_INTEGRITY_AND_CONCURRENCY.md) (pending review). |
| Need for Redis or other caching | Proposed: not adopted for the pilot (ADR-023); re-evaluate on measured need. |
| Hosting region and latency for Cambodian users | Architecture phase. |

## 9. Required future approvals

| Approval | Needed before |
|---|---|
| Phase 0 documentation review | Phase 1 start |
| Resolution of OI-001 | Done 2026-12-17 (D-02) |
| Repository visibility reassessment (E5.2-A1) | Commercial deployment |
| Seller verification procedure (OI-004) | Pilot |
| Pilot measurement period (OI-012) | Pilot |
| Legal review of disclosures, privacy, terms and payment model (RISK-031 to RISK-039) | Real paid orders |
| Architecture decisions | Implementation |
| Public beta readiness | Public beta |
| Commercial pricing (any) | Subscription billing (P2) |

## 10. Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-16 | TASK-001 | Initial registers: RISK-001 to RISK-055, ASM-001 to ASM-016, OI-001 to OI-025. |
| 1.0.1 | 2026-12-17 | TASK-002 | Likelihood set for RISK-021, RISK-022 and RISK-044 to RISK-055 (audit M-2). RISK-056 added for public repository exposure (D-01). OI-001 resolved (D-02). OI-026 and OI-027 added (audit L-3). |
| 1.1.0 | 2026-12-17 | TASK-003 | Open issues reclassified against review decisions; OI-028 to OI-045 added for unresolved external, legal, provider and measurement dependencies with blocking milestones; external dependency statuses linked. |
| 1.2.0 | 2026-12-17 | TASK-004 | OI-046 (dispute window), OI-047 (closure-cancellation eligibility) and OI-048 (test order isolation mechanism) added for Checkpoint F. |
| 1.3.0 | 2026-12-17 | TASK-005 | OI-049 to OI-051 added (Checkpoint G); OI-029 partially verified; OI-048 design proposed; technical uncertainties linked to technical design. |
| 1.4.0 | 2026-12-18 | TASK-007 | OI-036 partially resolved (IM1 security parameters); OI-052 to OI-059 added for IM1 limitations (live Telegram testing, production Argon2id benchmark, administrator lifecycle, Khmer wording, email provider, terms version, audit throughput, trusted proxies). |
| 1.5.0 | 2026-12-18 | TASK-007.1 | OI-052 ready for live verification; OI-060 added (reload and replay protection). |
| 1.6.0 | 2026-12-18 | TASK-007.1 | OI-052 resolved (owner-verified live Telegram test); OI-060 mitigated for the tested client. |
| 1.7.0 | 2026-12-18 | TASK-008 | OI-061 to OI-068 added for IM2 limitations (phone provider, live Telegram linking, trigger coverage, malware scanning, localized validation, closure, WebP, platform settings). |
| 1.8.0 | 2026-12-18 | TASK-008.1 | OI-062 resolved (owner-reported live linking); OI-061 method resolved by RD-K01; OI-064 mitigated (fail-closed evidence). |
| 1.9.0 | 2026-12-18 | TASK-009 | OI-061 resolved for the pilot method (owner-reported live pass); OI-019 technically implemented, legally open; OI-069 to OI-074 added (archive restore conflict, administrator screens, low-stock delivery, legal gate mechanism, registration gates, API-only inventory features). |
| 1.10.0 | 2026-12-18 | TASK-010 | OI-075 (seller Telegram sign-in vs RD-B01) and OI-076 (photo upload in Mini Apps unverified) added. |
| 1.11.0 | 2026-12-19 | TASK-011 | OI-069 and OI-075 resolved (RD-L05, RD-L01); OI-072 decided (dual approval, not implemented); OI-070 open (RD-L07); OI-076 investigated (browser-tested; real clients pending). |
| 1.12.0 | 2026-12-20 | TASK-012 | OI-077 added (Figma integration unavailable). |
| 1.13.0 | 2026-12-20 | TASK-012.2 | OI-077 updated (canvas workspace continued; Figma still unavailable). |
| 1.14.0 | 2026-12-20 | TASK-013 | OI-077 resolved (owner: Figma optional, DD-04). |
| 1.15.0 | 2026-12-20 | TASK-013.2 | OI-078 and OI-079 added; targets of OI-071 and OI-074 aligned with RD-L04. |
| 1.16.0 | 2026-12-21 | TASK-014A | RISK-057 (Telegram seller sign-in residual risks), OI-080 (independent security review), OI-081 (bot notice for sellers without email) added; OI-076 next action updated. |
| 1.17.0 | 2026-12-21 | TASK-014A.1 | OI-076 next action: isolated seller test environment ready. |
| 1.18.0 | 2026-12-21 | TASK-014A.2 | OI-076 and OI-060 updated with the first owner Telegram session (still open); OI-080 review scope extended; OI-082 (test-bot webhook for phone verification) and OI-083 (FR-ONB-011 for linked accounts) added. |
| 1.19.0 | 2026-12-21 | PROMPT-014B | OI-083 implemented, closure proposed pending owner review; OI-082 messaging mode implemented, device test pending; OI-080 review scope extended; OI-076 and OI-079 notes. OI-019 unchanged. |
| 1.20.0 | 2026-12-22 | TASK-014B.1 | OI-019, OI-021, OI-055, OI-080 and OI-082 updated (all still open); OI-084 (platform policy administration), OI-085 (quote revision) and OI-086 (bot buttons) added. |
| 1.20.1 | 2026-12-23 | PROMPT-014B.1 resume | OI-076 photo session procedure re-checked. |
