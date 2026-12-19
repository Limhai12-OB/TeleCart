# TeleCart — Product Revision Decision Register (Owner Checkpoint PR)

| Attribute | Value |
|---|---|
| Document ID | PRV-010 |
| Version | 1.0.0 |
| Status | **Approved with conditions** by the product owner (PROMPT-011, 2026-12-19) — recorded as RD-L01 to RD-L08 in the Requirements Decision Register. |
| Last updated | 2026-12-19 |
| Task | TASK-010 (PROMPT-010) |
| Related documents | [Product Vision V2](PRODUCT_VISION_V2.md), [Scope Revision](PRODUCT_SCOPE_REVISION.md), [Architecture Proposal](TELEGRAM_SELLER_ARCHITECTURE_PROPOSAL.md), [Impact Assessment](REQUIREMENTS_CHANGE_IMPACT_ASSESSMENT.md) |

Only decisions that materially affect scope, UX, seller authentication, architecture, payment and fulfillment policy, security, legal obligations or release priorities. Minor technical choices are left to the design and implementation tasks.

| ID | Question | Options | Recommended | Reason | Impact | Dependencies |
|---|---|---|---|---|---|---|
| PR-01 | How do sellers sign in and recover their account in Telegram? (amends RD-B01) | A. Keep username and password only; the seller Mini App asks for the password. B. **Telegram sign-in for sellers with an active, explicit Telegram–seller link; new sellers can create their account inside Telegram; a recovery email is required before the first publication; password kept for the web companion and payment-detail re-authentication.** C. Telegram-only sellers without email or password. | B | Meets "all inside Telegram" while keeping an independent recovery path and strong re-authentication; a Telegram identity alone never grants seller rights | New amendment B1-A2; new FRs; identity and gateway work in stage 7 | PR-02; OI-004 |
| PR-02 | Application structure and the role of the web dashboard | A. One Mini App with seller and customer modes. B. **Separate seller Mini App (named direct link) and customer Mini App on one central bot, shared packages; the seller web dashboard becomes an optional companion with the same capabilities over time.** C. Separate bots. | B | Strong security separation, one bot for notifications, maximum code reuse | New seller Mini App shell and gateway route set; web dashboard no longer required for setup | PR-01; spike S-1 |
| PR-03 | Quick product creation behaviour | A. Products always start as drafts and need activation (current). B. **A product saved with a price (and, for variants, one active option) is shown in the store immediately; incomplete products stay drafts; "Hide" is one tap.** | B | Removes a step that sellers forget; rules for eligibility stay | SM-03 transition triggered by save (no rule change); readiness unchanged | Spike S-1 (photos in Mini Apps) |
| PR-04 | Release priorities | Approve: Release 1 scope (§1 of the scope revision) including a **basic sales summary**; R1.1 (low-stock alerts, bulk stock, per-SKU thresholds, image-variant linking, simple sale price); R2/R3 deferrals; **proposed removals** of converted price display, Excel import and analytics export. Alternatives: keep the current P0/P1 split unchanged; or approve item by item. | Approve as proposed | Shortest safe path to a full sale; nothing removed without approval; deferred items keep their IDs | Release labels on requirements; roadmap | — |
| PR-05 | OI-069 — archive and restore | A. Permanent archive only. B. Reversible archive. C. **Reversible hide as the everyday action; permanent archive as a confirmed advanced action** (optional: restore within 30 days with a quota check). | C (without the optional restore) | Matches SM-03, protects order history and quota rules, gives sellers an undo | UI and wording; no data change for C | PR-03 |
| PR-06 | Payment, fulfillment and refund policy for Release 1 | Confirm: KHQR (seller's static QR), bank transfer and cash on delivery or pickup with **manual verification only**; no custody; payment after seller acceptance (existing decisions). Fulfillment: preparing → dispatched/ready → delivered/collected, **"out for delivery" optional**. Cancellations and refunds: request → seller decision → recorded refund made by the seller; returns with inspection handled manually but recorded. | Confirm as proposed | Keeps all safeguards while reducing steps | Simplified workflows; legal inputs OI-017, OI-021, OI-046 remain required | OI-019, OI-028 |
| PR-07 | Minimum administration and legal gate operation for the pilot | Approve the minimum administrator screens (product moderation, business-profile view with field privacy, order lookup, complaints, audit search) and decide **who records legal approval of disclosures and how it is audited** (OI-072): A. operator change with a signed legal record and audit entry; B. an administrator action with MFA, legal reference and dual approval. | Screens as listed; legal gate B | Safe pilot operations; legal approval traceable and never self-service for sellers | Stage 13 scope; contract additions | OI-070, OI-054, OI-019, OI-072 |
| PR-08 | Roadmap and success targets | Approve the 15-stage roadmap with the recommended combinations and the proposed success metrics PM-01 to PM-11 as pilot targets (to be measured, not claimed). | Approve | Gives the next tasks a fixed order and measurable goals | Replaces IM4–IM10 sequencing | PR-01 to PR-07 |

## Approval record (2026-12-19)

| ID | Outcome | Conditions recorded | Register entry |
|---|---|---|---|
| PR-01 | Approved | New sellers start in Telegram; no website registration prerequisite; explicit linking; Telegram authentication for ordinary operations; recovery email before publication; password for the website and sensitive operations; extra authentication for payment details; existing accounts stay accessible; prevent takeover, duplicate linking, role elevation, unsafe recovery; supersede RD-B01 traceably | RD-L01, B1-A2 |
| PR-02 | Approved | One bot; separate Seller and Customer Mini Apps; optional seller website; private administrator website; shared backend and packages; separated contexts; a Telegram user may be seller and customer; no administrator functions through a Mini App gateway | RD-L02 |
| PR-03 | Approved with explicit publication intent | Two actions: Add to store, Save as draft; never auto-publish because a price was entered; visibility still conditional on store publication, eligibility, moderation | RD-L03 (the recommended option B is not adopted) |
| PR-04 | Approved with revision | R1.0, R1.1, R2, R3 as listed; automatic currency conversion deferred (not removed); Excel import and redundant analytics export removed from planned scope with CSV alternatives; no code or data removed | RD-L04 |
| PR-05 | Approved | Show in store, Hide from store, Show again, Archive permanently; OI-069 resolved | RD-L05 |
| PR-06 | Approved at product-direction level | Existing payment, reservation, refund, dispute and reconciliation rules unchanged; material conflicts escalated | RD-L06 |
| PR-07 | Approved | Minimum administration list; legal approval only from actual legal review with MFA, legal reference and dual approval; OI-019 not resolved without legal evidence; OI-070 open until implemented | RD-L07 |
| PR-08 | Roadmap direction approved; targets under review | Suggested design targets evaluated in the UX audit; external waiting excluded | RD-L08 |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 0.1.0 | 2026-12-18 | TASK-010 | Initial checkpoint PR-01 to PR-08. |
| 1.0.0 | 2026-12-19 | TASK-011 | Owner approved PR-01 to PR-08 with conditions (RD-L01 to RD-L08). |
