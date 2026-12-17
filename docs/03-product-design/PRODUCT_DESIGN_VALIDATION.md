# TeleCart — Product Design Validation

| Attribute | Value |
|---|---|
| Document ID | PDS-020 |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Record validation of the product design package and the unresolved owner items. |
| Related documents | [Product Design Index](PRODUCT_DESIGN_INDEX.md), [SRS](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Workflow Index](../02-workflows/WORKFLOW_INDEX.md), [State Machines](../02-workflows/STATE_MACHINES.md) |
| Source references | PROMPT-004 §7, §29 |

---

> **Design status.** Everything in this document is a proposal pending product owner design review. Visual values, Khmer text and layouts are not approved and have not been usability-tested.

This is self-validation by the design author. **No usability test, accessibility audit, performance test or prototype test has been executed.**

## 1. Summary

| Item | Count |
|---|---|
| Screens | 95 (customer 22, seller 47, admin 21, shared 5) |
| Journeys | 53 |
| Components | 60 |
| Interaction patterns | 28 |
| State presentation entries | 49 |
| Bot message templates | 16 |
| Wireframes | 19 |
| Accessibility criteria | 16 (Not Executed) |

## 2. Unresolved owner items

> **TASK-005 update.** Checkpoint G (RD-G01 to RD-G10) resolved OD-022 to OD-024, VF-09, VF-11, VF-12 and VF-16 to VF-18. OD-025 remains open and conditionally addressed by RD-G04. The table below is kept as the historical record of the items as they stood at TASK-004; current status is in [Requirements Validation §10](../01-requirements/REQUIREMENTS_VALIDATION.md#10-task-005-validation-phase-a--checkpoint-g).

Exact descriptions are quoted from [Requirements Validation](../01-requirements/REQUIREMENTS_VALIDATION.md). None is approved by this document.

| ID | Exact existing description | Source | Affected requirements | Affected workflows | Affected screens | Blocks product design | Blocks architecture | Blocks implementation | Blocks production release | Options | Recommended option (not approved) | Required owner decision |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| OD-022 | Pickup not collected: A Ready-for-pickup order is not collected; no approved behavior exists for a no-show. | Requirements Validation §5 | FR-FUL-008, FR-FUL-009 | WF-08 | SCR-SEL-032 | Partial: pickup screens designed; no-show handling left as a conditional state | No | Yes (pickup no-show path) | Yes (P0 pickup) | (a) seller cancels after a seller-set period with refund if paid; (b) automatic expiry after a platform period; (c) leave open | (a) — keeps control with the seller; no platform time limit invented | Choose the no-show behavior |
| OD-023 | Dispatch while a cancellation request is pending: A customer request may arrive while the seller is preparing dispatch. | Requirements Validation §5 | FR-RET-002, FR-FUL-007 | WF-08, WF-09 | SCR-CUS-015, SCR-SEL-028, SCR-SEL-031, SCR-SEL-033 | No (conditional guard shown on dispatch) | No | Yes (dispatch guard) | Yes | (a) refuse dispatch until the request is decided; (b) dispatch auto-declines the request | (a) — the customer's request is always answered | Confirm the guard |
| OD-024 | Delivery fee in return refunds: Refund amount for returned items does not specify whether delivery fees are refunded. | Requirements Validation §5 | FR-RET-009, FR-RET-012 | WF-09 | SCR-CUS-016, SCR-SEL-034 | No (refund amount entered by seller; fee rule shown as pending) | No | Yes (refund calculation) | Yes | (a) merchandise only; (b) include delivery fee; (c) per store policy within legal minimums | (c) — fits seller-defined policies; subject to OI-021 | Choose the fee rule |
| OD-025 | Invalidation conditions for system withdrawal of cancellation requests: RD-F07 allows system withdrawal only under defined conditions; the candidate conditions were proposed by the requirements author. | Requirements Validation §5 | FR-RET-021 | WF-09 | SCR-CUS-015, SCR-SEL-033 | No (withdrawal reason shown generically) | No | Yes (withdrawal triggers) | Yes | (a) confirm the two candidate conditions; (b) add or remove conditions | (a) — both candidates already end the order | Confirm conditions |
| VF-09 | Version numbering: the changelog already used version 1.1.0 for TASK-002. Requirement documents moved to 1.1.0 as targeted by PROMPT-003; new documents start at 1.0.0; the TASK-003 changelog entry and governance documents use 1.2.0 so that no version number is reused. | Requirements Validation §8.3 | — (documentation versioning) | — | — | No | No | No | No | (a) keep requirements 1.x and governance 1.y numbering; (b) unify numbering | (a) — no version reuse; already applied | Confirm numbering |
| VF-11 | RD-B06 blocks "new orders" for restricted sellers but does not say whether an already submitted order may be accepted. Interpreted as: a Restricted seller may reject but not accept (SM-04, PAC-ORD-003). | Requirements Validation §8.3 | FR-ORDER-005, FR-AUTH-010 | WF-06, WF-11 | SCR-SEL-028, SCR-SEL-047 | No (accept shown disabled with reason for restricted sellers) | No | Yes (accept guard) | Yes | (a) restricted seller may reject but not accept; (b) may accept existing pending orders | (a) — consistent with 'block new orders' and fraud containment | Confirm interpretation |
| VF-12 | RD-E02 does not state whether Closed stores and Archived products count toward limits (former OD-005). FR-STORE-002 and FR-CAT-007 keep the proposed rule: Closed stores and Archived products do not count. | Requirements Validation §8.3 | FR-STORE-002, FR-CAT-007 | WF-02, WF-03 | SCR-SEL-010, SCR-SEL-011, SCR-ADM-016 | No (limit counters show counted items) | No | Yes (limit counting) | No | (a) closed stores and archived products do not count; (b) everything counts | (a) — does not punish archiving or closing | Confirm counting rule |
| VF-16 | RD-B03 says remembered login must not bypass the idle lock. Interpreted as: after 30 minutes of inactivity the password is required again even within the 30-day remembered period; the 30-day value bounds device recognition. | Requirements Validation §8.3 | FR-AUTH-007, NFR-SEC-005 | WF-13 | — | No (session lock screen designed) | Yes (session design) | Yes | No | (a) password re-entry after 30 min idle even within the 30-day remembered period; (b) remembered login skips the idle lock | (a) — matches RD-B03 'must not bypass the idle lock' | Confirm interpretation |
| VF-17 | RD-F01 does not say whether the payment deadline can expire an order whose payment is in *Mismatch reconciliation*. Proposed: it cannot; the mismatch is resolved manually (SM-05 timeout field). | Requirements Validation §9.3 | FR-PAY-030 | WF-07 | SCR-CUS-021, SCR-SEL-029, SCR-SEL-030 | No (mismatch state never shows a countdown) | No | Yes | Yes | (a) deadline does not expire a mismatch; (b) deadline applies | (a) — money already received must be resolved, not expired | Confirm |
| VF-18 | RD-F05 does not list store closure. FR-AUTH-017 keeps store closure as a proposed additional sensitive operation. | Requirements Validation §9.3 | FR-AUTH-017 | WF-02, WF-13 | SCR-SEL-014 | No (re-authentication dialog shown for closure as proposed) | No | Yes | No | (a) store closure requires re-authentication; (b) it does not | (a) — closure is high-impact | Confirm |

## 3. Structural checks (deterministic)

| Check | Result |
|---|---|
| Duplicate screen IDs | 0 |
| Components referenced but not defined | 0  |
| Requirement IDs on screens that do not exist | 0  |
| Screens referenced by journeys that do not exist | 0  |
| Related or entry screens that do not exist | 0  |
| Canonical states without a presentation entry (SM-02 to SM-06, SM-10) | 0  |
| Presentation entries not matching a canonical state | 0  |
| Screens linked to P2 requirements | 0  |
| Contrast pairs below requirement | Border on surface (non-text) (decorative or non-text uses only; see Design System §3) |

## 4. Semantic review

| Area | Result |
|---|---|
| Payment status accuracy | Customer labels never say 'paid' before Verified; evidence is 'payment evidence'; mismatch and reconciliation have their own labels |
| Inventory status | Availability shown from on-hand − reserved; exact quantities hidden when the store hides them |
| Test order isolation | Test banner on every test surface; no customer visibility; admin audit read-only (mechanism proposed in TEST_ORDER_ARCHITECTURE, OI-048) |
| Store lifecycle | Six states with labels; suspended reason hidden from customers; RD-F06 transitions designed with eligibility dependency |
| Permission and tenant boundaries | Store selector; identical denial for missing and other-tenant resources; case-based admin data access |
| Security-sensitive interactions | Re-authentication dialog for RD-F05 operations (store closure approved, RD-G10); MFA re-authentication for admin actions; reason capture |
| Release priorities | P1 screens marked; no P2 feature designed (employees, branded bots, billing, automated KHQR) |
| Localization | Khmer and English for all labels; Khmer strings pending native review |
| Accessibility | WCAG 2.1 AA target; criteria A11Y-01 to A11Y-16 Not Executed |
| Responsive | Breakpoints proposed; tables stack; Mini App single column |
| Unresolved decisions | Visible in §2 and on affected screens |

## 5. Conditional, deferred and blocked design areas

| Area | Status | Dependency |
|---|---|---|
| Pickup no-show | Resolved — seller cancellation after the recorded deadline | RD-G01 |
| Dispatch with pending cancellation request | Resolved — dispatch refused | RD-G02 |
| Delivery fee in return refunds | Resolved — store policy snapshot; legal minimums open | RD-G03, OI-021 |
| System withdrawal reasons | Conditional — disabled until approved | OD-025, RD-G04, OI-049 |
| Dispute window | Conditional | OI-046 |
| Closure cancellation eligibility | Conditional | OI-047 |
| Test order mechanism | Design proposed; pending review | OI-048, ADR-022 |
| Converted currency display | Conditional P1 | OI-030 |
| Customer directory export | Conditional P1 | OI-042 |
| Telegram viewport, safe area, back button, theme parameters | External validation | OI-029 |
| Map pin | External validation | OI-040 |
| Employees, branded bots, combined analytics, automated KHQR | Deferred (P2) | — |
| Blocked core workflows | **None** — no unresolved item prevents a coherent design of a core workflow | — |

## 6. Limitations

- Self-validation only; not an independent review.
- Textual wireframes, not high-fidelity designs; no Figma file created.
- Khmer text not linguistically validated.
- Contrast ratios computed from token values only.
- Personas and journeys are hypotheses pending research.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial draft. |
| 1.1.0 | 2026-12-17 | TASK-005 | Checkpoint G: owner items resolved or conditional; §5 statuses updated; 17 screen specifications reconciled. |
