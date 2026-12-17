# TeleCart — User Personas and Jobs to Be Done

| Attribute | Value |
|---|---|
| Document ID | PDS-003 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Describe provisional personas and their jobs to be done. |
| Related documents | [Product Design Index](PRODUCT_DESIGN_INDEX.md), [SRS](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Workflow Index](../02-workflows/WORKFLOW_INDEX.md), [State Machines](../02-workflows/STATE_MACHINES.md) |
| Source references | Target Market; Market Validation Plan; STA-001 |

---

> **Design status.** Everything in this document is a proposal pending product owner design review. Visual values, Khmer text and layouts are not approved and have not been usability-tested.

> **Provisional personas.** These are hypotheses based on the discovery documents, not validated research participants. Each lists the research needed to validate it.

## PER-01 — Small independent retail seller

| Field | Description |
|---|---|
| Goals | Sell more with less chatting; keep stock right; get paid directly |
| Responsibilities | Answers customers, takes orders, checks bank app, packs and ships |
| Typical environment | Home or small shop; busy; interrupted |
| Device usage (assumption) | Android phone primarily; occasional laptop (assumption) |
| Pain points (hypothesis) | Repetitive price and size questions; lost orders in chat; overselling; fake screenshots |
| Job to be done | When a customer asks about a product, I want to send one link so I can stop repeating details |
| Accessibility considerations | Mid-range phones; bright light; varying literacy in English |
| Relevant workflows | WF-01, WF-03, WF-04, WF-06, WF-07, WF-08 |
| Relevant requirements | BREQ-006, BREQ-007, BREQ-015, BREQ-018 |
| Design implications | Mobile-usable dashboard; Khmer first; bot actions for speed; clear payment checklist |
| Research validation needed | Interview pilot sellers (Market Validation Plan §4) |

## PER-02 — Telegram-first online merchant

| Field | Description |
|---|---|
| Goals | Run the whole business in Telegram; respond fast |
| Responsibilities | Posts in channels and groups; manages orders from the phone |
| Typical environment | Always on Telegram |
| Device usage (assumption) | Phone; Telegram notifications |
| Pain points (hypothesis) | Switching between apps; missing orders |
| Job to be done | When a new order arrives, I want to accept it from the notification so I can respond in seconds |
| Accessibility considerations | Notifications must be readable on small screens |
| Relevant workflows | WF-06, WF-10 |
| Relevant requirements | BREQ-024 |
| Design implications | Actionable bot messages; dashboard fallback |
| Research validation needed | Measure bot action usage in pilot |

## PER-03 — Multi-store seller

| Field | Description |
|---|---|
| Goals | Keep brands separate |
| Responsibilities | Operates two or three stores |
| Typical environment | Laptop and phone |
| Device usage (assumption) | Mixed |
| Pain points (hypothesis) | Confusing which store an order belongs to |
| Job to be done | When I switch stores, I want to see only that store so I do not mix orders |
| Accessibility considerations | Store context must be announced, not only colored |
| Relevant workflows | WF-02, WF-14 |
| Relevant requirements | BREQ-003 |
| Design implications | Explicit active-store selector; store labels in every notification |
| Research validation needed | Validate with multi-store pilot sellers if recruited |

## PER-04 — Returning customer

| Field | Description |
|---|---|
| Goals | Reorder and track quickly |
| Responsibilities | Orders from favorite stores |
| Typical environment | Telegram on phone; mobile data |
| Device usage (assumption) | Phone; sometimes slow connection |
| Pain points (hypothesis) | Not knowing order status; re-entering details |
| Job to be done | When I order again, I want my details remembered so checkout is quick |
| Accessibility considerations | Large text settings; Khmer reading |
| Relevant workflows | WF-05, WF-06 |
| Relevant requirements | BREQ-012, BREQ-016 |
| Design implications | Order history; saved contact per store; clear status labels |
| Research validation needed | Usability test with pilot customers |

## PER-05 — First-time customer

| Field | Description |
|---|---|
| Goals | Understand the store and total cost before committing |
| Responsibilities | Browses from a shared link |
| Typical environment | Telegram on phone |
| Device usage (assumption) | Phone |
| Pain points (hypothesis) | Uncertain trust; unclear fees; unclear payment |
| Job to be done | When I see a product, I want to know the full price and how to pay before I order |
| Accessibility considerations | May be unfamiliar with Mini Apps |
| Relevant workflows | WF-05, WF-07 |
| Relevant requirements | BREQ-012, BREQ-014 |
| Design implications | Guest browsing; charges before submit; plain-language payment steps; never 'paid' before seller confirms |
| Research validation needed | Usability test with first-time users |

## PER-06 — Platform administrator

| Field | Description |
|---|---|
| Goals | Keep the platform safe and fair |
| Responsibilities | Verifies sellers, enforces policies, investigates |
| Typical environment | Office; desktop |
| Device usage (assumption) | Laptop or desktop with MFA app |
| Pain points (hypothesis) | Unstructured evidence; risk of over-access |
| Job to be done | When I review a case, I want all evidence and history in one place so I can decide and record why |
| Accessibility considerations | Keyboard use; long sessions |
| Relevant workflows | WF-11 |
| Relevant requirements | BREQ-027 |
| Design implications | Queues; reason capture; case-scoped data access; audit visibility |
| Research validation needed | Review with operations staff before pilot |

## PER-07 — Support or operational administrator

| Field | Description |
|---|---|
| Goals | Acknowledge and resolve complaints on time |
| Responsibilities | Handles support channel and cases |
| Typical environment | Office hours (Mon–Sat 08:00–18:00, proposed) |
| Device usage (assumption) | Desktop |
| Pain points (hypothesis) | Missing context; unclear targets |
| Job to be done | When a complaint arrives, I want to see its target and history so I can acknowledge it in time |
| Accessibility considerations | As PER-06 |
| Relevant workflows | WF-09, WF-11 |
| Relevant requirements | BREQ-023 |
| Design implications | Case list with targets; no separate role in MVP — uses the administrator role (no new permissions) |
| Research validation needed | Confirm staffing (OI-041) |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial draft. |
