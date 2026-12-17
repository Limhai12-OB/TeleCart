# TeleCart — Product Experience Vision

| Attribute | Value |
|---|---|
| Document ID | PDS-002 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Define what the TeleCart experience must achieve and how design success is judged. |
| Related documents | [Product Design Index](PRODUCT_DESIGN_INDEX.md), [SRS](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Workflow Index](../02-workflows/WORKFLOW_INDEX.md), [State Machines](../02-workflows/STATE_MACHINES.md) |
| Source references | BO-001 to BO-007; KPI-P01, KPI-001 to KPI-012; RD-E13 |

---

> **Design status.** Everything in this document is a proposal pending product owner design review. Visual values, Khmer text and layouts are not approved and have not been usability-tested.

## 1. Experience objectives

1. **Fewer repetitive messages for sellers** — one store link answers price, variant, stock and delivery questions (BO-003, KPI-006).
2. **Simple, transparent ordering for customers** — total cost and payment steps visible before commitment (BREQ-014).
3. **Trustworthy payments** — the experience never suggests a payment is confirmed before the seller verifies it (RD-A02, RD-F01).
4. **Fast seller operations on a phone** — common actions in one or two steps from Telegram or the dashboard (BREQ-024).
5. **Safe administration** — every sensitive action is reasoned, attributable and audited (RD-B10).

## 2. Value propositions

| Audience | Proposition |
|---|---|
| Customer | Browse a store inside Telegram, see real prices and availability, order without installing an app, and always know where the order and payment stand. |
| Seller | A storefront link instead of repeated chat; orders, stock and payments in one place; payments go straight to the seller's own account. |
| Administrator | Clear queues, complete case context and safe tools to keep the platform trustworthy. |

## 3. Experience principles

| ID | Principle | Implication |
|---|---|---|
| EP-1 | Say what is true | Labels come from canonical states; 'Payment being checked' until the seller verifies |
| EP-2 | One store at a time | The active store is always visible; data never mixes stores |
| EP-3 | Mobile first, Telegram native | Customer UI fits the Telegram viewport; seller dashboard works on phones |
| EP-4 | Khmer first, English equal | Default Khmer fallback; no English-only flows |
| EP-5 | Explain blocked actions | Disabled actions state why and what to do |
| EP-6 | Safe by default | Destructive and sensitive actions confirm, require reasons and re-authentication where approved |
| EP-7 | Minimal data | Show personal data only where the task needs it |

## 4. Trust and safety principles

- TeleCart never appears to receive or hold money; payment screens name the seller as the recipient.
- Evidence is never called proof; screenshots are 'payment evidence'.
- Test orders always carry a visible Test label.
- Suspended store reasons are never shown to customers.
- Unverified replacement payment instructions are never shown (RD-F02).

## 5. Commercial usability goals (design targets, not measured)

| Goal | Linked KPI | Design target (proposed) |
|---|---|---|
| Seller onboarding under 10 minutes excluding review | KPI-002 | Onboarding checklist with ≤ 6 required steps before submission |
| Seller activation ≥ 70% | KPI-003 | Publication checklist and share-link step |
| Checkout success ≥ 99% | KPI-007 | Two-step checkout; revalidation messages instead of hard failures |
| Weekly active sellers ≥ 60% | KPI-005, KPI-P01 | Bot actions and overview of pending work |
| Seller satisfaction ≥ 4/5 | KPI-012 | Usability testing before beta (not executed) |

## 6. Design constraints

Cambodia-first; Khmer and English; USD and KHR; multi-tenant isolation; owner-only seller accounts (no employees in MVP); username/password seller login; Telegram identity for customers; administrator MFA; manual KHQR verification; cash on delivery and pickup where eligible; direct-to-seller payments; P0/P1/P2 boundaries; release gates ([Release Readiness Criteria](../01-requirements/RELEASE_READINESS_CRITERIA.md)).

## 7. Design success measurement

Design success is judged by the approved KPIs (no new KPI is introduced) plus usability test findings before beta. **No usability test has been run.** Customer research has not been conducted; statements about users are hypotheses ([User Personas and Jobs to Be Done](USER_PERSONAS_AND_JOBS_TO_BE_DONE.md)).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial draft. |
