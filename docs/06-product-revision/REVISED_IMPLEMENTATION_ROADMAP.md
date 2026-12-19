# TeleCart — Revised Implementation Roadmap (PROPOSED)

| Attribute | Value |
|---|---|
| Document ID | PRV-009 |
| Version | 1.0.0 |
| Status | **Approved direction** (RD-L08, 2026-12-19). Authoritative copy: [Implementation Roadmap](../05-implementation-planning/IMPLEMENTATION_ROADMAP.md) §Revised roadmap. |
| Last updated | 2026-12-19 |
| Task | TASK-010 (PROMPT-010) |
| Related documents | [Product Scope Revision](PRODUCT_SCOPE_REVISION.md), [Decision Register](PRODUCT_REVISION_DECISION_REGISTER.md), [Development Standards](../05-implementation-planning/DEVELOPMENT_STANDARDS.md) (milestone quality standard) |

Shortest safe path to a complete seller-to-customer sale inside Telegram. Every implementation stage meets the permanent milestone quality standard (acceptance tests, security tests, accessibility, verification report, manual checklist).

## 1. Stages

| # | Stage | Content | Depends on | Combine with | Type |
|---|---|---|---|---|---|
| 1 | Product vision and scope revision | This package; owner decisions PR-01 to PR-08 | — | — | Docs — **done; approved 2026-12-19** |
| 2 | Comprehensive UI/UX audit | Audit per [UX Issue Register](UX_ISSUE_REGISTER.md) scope; spike S-1 (photo upload in Mini Apps on all clients) | 1 | 3 | Research — **TASK-011 (done; awaiting review)** |
| 3 | Information architecture and simplified workflows | Seller Mini App IA, journeys S1–S14 and C1–C10 refined, requirement updates for approved decisions | 1, 2 | 2 | Docs — **TASK-011 (done; awaiting review)** |
| 4 | Design System V2 | Tokens, mobile-first patterns (lists, sheets, bottom buttons), Telegram theme integration, Khmer typography | 2, 3 | 5 | Design + shared packages |
| 5 | Figma design and prototype approval | Seller Mini App, customer storefront, checkout, order handling; clickable prototype; usability check with sellers | 3, 4 | 4 | Design (owner approval gate) |
| 6 | Existing frontend refactoring | Apply Design System V2 to the shared packages and seller web screens; keep tests green; refresh baselines with review | 5 | 7 | Build |
| 7 | Secure Telegram seller experience | Seller Mini App shell, Telegram seller sessions and linking (PR-01/02), guided store setup, quick product creation, stock, sharing, seller home | 5, 6 | 6 | Build (replaces part of IM2/IM3 UI) |
| 8 | Customer storefront | Public catalog APIs, storefront, search, product details, variants (old IM4 part) | 5 | 9 | Build |
| 9 | Shopping cart and checkout | Cart, checkout, disclosures (OI-019 gate), atomic orders with reservation (old IM4) | 8 | 8 | Build |
| 10 | Order management | Seller order list and actions in the seller Mini App and web, customer order tracking (old IM5) | 9 | 11, 12 | Build |
| 11 | Essential payment and fulfillment | Payment instructions, evidence, manual verification, deadlines, reconciliation; preparing/dispatch/pickup; minimal cancellation and refunds (old IM5/IM6) | 10 | 10 | Build |
| 12 | Telegram notifications | Order, payment, cancellation messages with quick actions; customer messages within permissions; low-stock alerts (R1.1) (old IM7) | 10 | 10, 11 | Build |
| 13 | Minimum administrative operations | Product moderation and business-profile screens (OI-070), order lookup, complaints, audit search, administrator lifecycle (OI-054) (old IM8 subset) | 10 | 14 | Build |
| 14 | Pilot readiness and hardening | Hosting, storage, monitoring, email providers; backup restore test; performance; security review; legal approvals (OI-019, OI-032); native Khmer review; two administrators (old IM9/IM10 subset) | 7–13 | 13 | Ops + legal gate |
| 15 | Deferred enhancements | R1.1, R2, R3 lists in the scope revision | Pilot | — | Later |

Recommended combinations: run 2 and 3 as one task; 4 and 5 as one design task; 8 and 9 as one build milestone (storefront + checkout); 10, 11 and 12 as one or two milestones (orders with payments, then notifications).

## 2. Mapping of IM0–IM3 work

| Existing work | Reused in stage | Notes |
|---|---|---|
| IM0 foundation (modular monolith, PostgreSQL, Flyway, audit, outbox, CI, shared packages) | All | Unchanged |
| IM1 identity (sellers, administrators with MFA, Telegram customer identity, sessions, recovery) | 7 (seller Telegram sessions extend it), 13 | Password login kept for the web companion |
| IM2 onboarding and stores (verification, contact-sharing phone, bot linking, stores, payments, fulfillment, policies, publication) | 7, 11, 12 | Backend reused; UI redesigned |
| IM3 catalog and inventory (categories, products, variants, images, stock ledger, disclosures, business profile, readiness) | 7, 8 | Backend reused; UI redesigned; OI-069/070/071/074 decisions applied |
| TASK-009.1 QA (isolated runner, acceptance suites, axe, CI gates) | All | Permanent; suites updated as screens change |

## 3. Avoided duplication

- No separate "seller Mini App backend": the seller Mini App uses the existing seller APIs with a new session type.
- No visual redesign of screens that are about to be replaced: stage 6 refactors only shared components and the web screens that stay.
- No new frontend framework or component library: Design System V2 evolves `@telecart/ui`.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 0.1.0 | 2026-12-18 | TASK-010 | Initial proposal. |
| 1.0.0 | 2026-12-19 | TASK-011 | Roadmap direction approved (RD-L08); authoritative copy in the Implementation Roadmap. |
