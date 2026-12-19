# TeleCart — Product Scope Revision (PROPOSED)

| Attribute | Value |
|---|---|
| Document ID | PRV-003 |
| Version | 1.0.0 |
| Status | **Approved with revisions** (RD-L04 to RD-L07, 2026-12-19). Authoritative release plan: [Product Scope](../00-discovery/PRODUCT_SCOPE.md) §Release plan. |
| Last updated | 2026-12-19 |
| Task | TASK-010 (PROMPT-010) |
| Related documents | [Feature Disposition Matrix](FEATURE_DISPOSITION_MATRIX.md), [Decision Register](PRODUCT_REVISION_DECISION_REGISTER.md), [Revised Roadmap](REVISED_IMPLEMENTATION_ROADMAP.md) |

## 1. Release 1 — first usable commercial release (pilot)

| Area | Included | Already built (IM0–IM3) | To build |
|---|---|---|---|
| Seller onboarding in Telegram | Seller Mini App sign-in and account creation, phone by contact sharing, verification submission | Verification, contact-sharing phone, review | Seller Mini App, Telegram seller sessions and linking (PR-01) |
| Store | Guided setup: name, link, logo, contact, payment, delivery/pickup, policy, disclosures; publish when eligible; share | All data and rules | Guided flow UI; sharing tools |
| Products | Quick add (photo, name, price, stock), categories, variants, images, hide/archive | All backend | Simplified screens |
| Stock | Stock levels, one "update stock" action with plain reasons, history, low-stock indicator | All backend | Simplified screens |
| Storefront | Store page, categories, search, product details, variants, availability, seller contact | Public store page only | Storefront |
| Cart and checkout | One cart per store, contact phone, delivery or pickup, payment method, charge disclosure, order submission | — | All |
| Payments | KHQR, bank transfer, cash; manual verification; evidence; deadlines; reconciliation behind the scenes | Payment configuration and review | Order-time payment flow |
| Orders and fulfillment | New order → accept/reject → (payment) → prepare → dispatch/ready → delivered/collected | Fulfillment configuration | All |
| Cancellation and refunds | Customer cancellation, seller decision, refund record and status, complaint channel | Return policy | Minimal flows |
| Notifications | Bot notifications with quick actions for orders, payments, cancellations; customer notifications within permissions | Bot linking | All |
| Sales summary | Orders and revenue for today, 7 days, 30 days | — | Summary |
| Administration | Verification review, sellers, stores, payment reviews (built); **product moderation and business-profile view (OI-070)**; order lookup; complaints | Partly | Minimum screens |
| Platform | Authentication, authorization, tenant isolation, audit, inventory consistency, payment safeguards, legal disclosures (OI-019), monitoring and backup verification | Most foundations | Operations hardening |

## 2. Implemented and kept, but out of the main path (progressive disclosure)

Manual SKU codes; custom attributes beyond suggestions; per-SKU low-stock thresholds and bulk stock (API, OI-074); image-to-variant linking (API); cost price; theme colour and banner; store pause and closure; discount data (API); quantity display settings; the full payment-reconciliation states (shown as plain tasks); separate order status dimensions (shown as one status line).

## 3. Later releases

| Release | Candidates |
|---|---|
| R1.1 | Low-stock Telegram alerts (OI-071); per-SKU thresholds and bulk stock screens; image-to-variant linking screen; simple sale price |
| R2 | Analytics beyond the basic summary; customer directory; reorder; CSV import and exports; advanced filters; verified receipts; complaint reporting interface; platform settings UI (OI-068) |
| R3 (P2 and rare) | Ownership transfer; subscription billing; staff and employee management; branded bots; automated KHQR; courier integrations; delivery OTP |
| Removed from planned scope (RD-L04) | Excel import (FR-DATA-002, CSV FR-DATA-001 kept); analytics export (FR-ANLY-008, FR-DATA-017 kept). Converted price display (FR-PRICE-005) is **deferred to R2, not removed** |

These are proposals; approved obligations stay in force until the owner decides.

## 4. Outstanding QA issues — recommendations

### OI-069 — Archived product restoration

| Option | Usability | Quota | Order history | Data |
|---|---|---|---|---|
| A. Permanent archive only (current, SM-03) | Sellers cannot undo a mistake | Archived products free the quota | Preserved | Preserved |
| B. Reversible archive | Undo possible; "archive" loses its meaning | Restore must recheck the quota | Preserved | Preserved |
| **C. Reversible hide/deactivate + permanent archive (recommended)** | Everyday "pause" is reversible; archive is an explicit, confirmed, final cleanup | Hidden products count; archived do not | Preserved | Preserved |

Recommendation: **C**. It already matches SM-03 (Active ↔ Hidden is reversible today); the change is in language and UI: present "Hide from store" as the normal action and "Archive permanently" as a confirmed advanced action. Optional extension (owner): restore from archive within 30 days with a quota check.

### OI-070 — Administrator screens

Minimum for a safe pilot: (1) product moderation screen (search product by store, hide/unhide with reason, MFA step-up, audit); (2) seller business-profile view with field-level privacy (masked registration and address unless a support reason is recorded); (3) order lookup for support (FR-ADMIN-004) once orders exist. **Reconciliation of the QA report:** IMP-010 correctly reports one FAIL criterion; it is an **unimplemented requirement (scope gap)**, not a defect in implemented code, which is why "no open defects" and "1 FAIL" are both true. It stays FAIL until built and must not be counted as passed because it is deferred. Recommendation: build both screens in stage 13 before the pilot.

### OI-071 — Low-stock notifications

Not essential for the first sale; in-app low-stock indicators already exist. Recommendation: deliver Telegram low-stock alerts in R1.1, on the notification infrastructure built for orders (stage 12), at very low extra cost.

### OI-074 — Advanced inventory and variant interfaces

| Capability | First seller experience | Reason |
|---|---|---|
| Bulk stock adjustment | Hidden (R1.1) | Small catalogs; one-by-one updates suffice for the pilot |
| Per-SKU thresholds | Hidden (store default visible) | Few sellers need per-variant thresholds |
| Image-to-variant linking | Hidden (R1.1) | Useful for colour variants; design it with the product editor redesign |

### OI-019 — Legal approval

Preserved as a mandatory release gate for real paid orders and publication. Nothing in this revision weakens it.

## 5. Other open issues under the revised direction

| Classification | Issues |
|---|---|
| Release 1 blockers (must be closed or accepted before the pilot) | OI-019, OI-032 (legal review), OI-011 (prohibited products list), OI-008 (retention), OI-021 (return policy minimums), OI-017 and OI-046 (refund timing, dispute window), OI-007 (when the bot may message customers), OI-028 (payment ownership verification method), OI-034, OI-033, OI-035, OI-056, OI-031 (hosting, storage, monitoring, email), OI-037 (client matrix), OI-038, OI-039 (performance and backup verification), OI-054 (administrator lifecycle), OI-057 (seller terms), OI-070, OI-072 (legal gate mechanism) |
| Release 1 design inputs | OI-004 (verification, now Telegram-first), OI-029 (Telegram validation, extend to seller sessions), OI-048 (test orders), OI-049, OI-050, OI-051 (order exceptions), OI-063 (payment triggers), OI-065, OI-055 (Khmer messages), OI-015, OI-053, OI-058, OI-059 (security tuning), OI-066, OI-047 (closure) |
| Deferred with their features | OI-005 (ownership transfer), OI-006, OI-030 (exchange rates; proposed removal), OI-040 (map provider), OI-042 (customer export), OI-043 (beta workload), OI-044 (automated KHQR), OI-045 (billing), OI-067 (WebP), OI-068 (platform settings UI), OI-069 (decision PR-05), OI-071, OI-073, OI-074 |
| Operational | OI-013, OI-041 (support targets and staffing), OI-036 (security configuration, partly resolved) |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 0.1.0 | 2026-12-18 | TASK-010 | Initial proposal. |
| 1.0.0 | 2026-12-19 | TASK-011 | Approved with RD-L04 revisions (currency conversion deferred, Excel import and analytics export removed, simple promotions R1.1); OI-069 resolved by RD-L05. |
