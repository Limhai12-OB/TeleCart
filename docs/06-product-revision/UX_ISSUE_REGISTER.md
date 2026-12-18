# TeleCart — Preliminary UX Issue Register

| Attribute | Value |
|---|---|
| Document ID | PRV-007 |
| Version | 0.1.0 |
| Status | **Preliminary — input to the comprehensive UX audit; no redesign implemented.** |
| Last updated | 2026-12-18 |
| Task | TASK-010 (PROMPT-010) |
| Related documents | [Design System](../03-product-design/DESIGN_SYSTEM.md), [Seller Dashboard UX Specification](../03-product-design/SELLER_DASHBOARD_UX_SPECIFICATION.md), [Simplified Journeys](SIMPLIFIED_JOURNEYS.md) |

Evidence levels: **Confirmed** — observed in the Linux screenshot baselines and viewport captures reviewed during IM3 (2026-12-18); **Owner-reported** — raised by the product owner, not yet located on a specific screen; **Hypothesis** — plausible from the structure, needs inspection in the audit. Automated layout checks (overflow, controls outside the viewport, focus, axe) pass; they do not measure clarity, hierarchy or effort.

| ID | Problem | Where | Evidence | Severity | Direction for the redesign |
|---|---|---|---|---|---|
| UX-01 | Store workspace has 9 tabs that wrap to 2 rows on desktop and 4 rows on phones | Store pages | Confirmed | High | Replace tabs with a store home + guided setup + a short settings list |
| UX-02 | Product editor is one very long page of 5 stacked cards (about 3,000 px desktop, 4,800 px mobile) | Product editor | Confirmed | High | Quick-add flow; details on demand |
| UX-03 | Two-language inputs for every text field side by side double the form length | All forms with text | Confirmed | High | One language at a time with a "translate / add Khmer" toggle |
| UX-04 | Variants need a separate attribute card, a save, then a generation dialog | Product editor | Confirmed | High | Options and combinations in one step |
| UX-05 | Technical terms in the main UI: SKU code, "Draft", link name rules, "Low at 5", movement types, "OI-019" on the checklist | Products, inventory, publication | Confirmed | High | Plain language; technical identifiers in "More" only; never show internal issue IDs to sellers |
| UX-06 | Five filter selects stack above the content on phones, pushing products below the fold | Products list | Confirmed | Medium | Search + one filter button with a sheet |
| UX-07 | Tables become long label/value cards on phones | Inventory, variants, history | Confirmed | Medium | Mobile list rows designed for the task (name, stock, one action) |
| UX-08 | Card-in-card nesting and borders everywhere (attribute boxes, gallery items, list rows inside cards) | Editor, categories, disclosures | Confirmed | Medium | Flatter surfaces; spacing and type for grouping |
| UX-09 | Mobile header uses 2–3 rows (menu, brand, language switch, account, sign-out, store selector) | Seller app on phones | Confirmed | Medium | Telegram-native header in the Mini App; account and language in settings |
| UX-10 | Navigation shows unbuilt areas ("Orders — Soon", "Settings — Soon") | Seller navigation | Confirmed | Low | Show only usable destinations |
| UX-11 | Select options truncate long labels | Inventory settings and others | Confirmed | Low | Shorter labels or radio lists |
| UX-12 | Weak visual hierarchy: eyebrow, page title, status line, tab bar and card titles compete | Store pages | Hypothesis (partly visible) | Medium | One primary action per screen; clear headings |
| UX-13 | Overlapping icons | Not located | Owner-reported | Unknown | Locate in the audit on all clients and themes |
| UX-14 | Inconsistent forms and labels across pages | Several | Owner-reported (partly addressed in IM2 remediation) | Medium | Audit against Design System; V2 form patterns |
| UX-15 | Inefficient use of screen space on desktop (narrow centred content, wide margins) and on phones (padding, cards) | All | Owner-reported, partly confirmed | Medium | Responsive layout grid in Design System V2 |
| UX-16 | Desktop-oriented interactions (dialogs, hover-only affordances, tables) | Seller app | Owner-reported, partly confirmed (dialogs, tables) | High | Bottom sheets, Telegram bottom buttons, list-first design |
| UX-17 | Too many steps and pages for setup and product creation | Onboarding, store, products | Confirmed (journey analysis) | High | Simplified journeys S1–S10 |
| UX-18 | Exposure of system concepts: verification states, status dimensions, idempotency or version conflicts as messages | Several | Confirmed (messages exist) | Medium | Task-oriented states and friendly recovery messages |
| UX-19 | Khmer strings are provisional and may be long, causing wrapping | All | Confirmed (provisional) | Medium | Native review (RD-K07) and Khmer-first layout testing |

## Scope of the comprehensive UX audit (next task)

1. Every implemented screen of the seller web dashboard, the customer Mini App and the administrator dashboard, in light and dark, English and Khmer, on a phone (inside Telegram on Android and iOS where possible) and on a laptop.
2. Every journey in [Simplified Journeys](SIMPLIFIED_JOURNEYS.md): count screens, inputs, taps and technical terms; record where users hesitate (moderated sessions with 3–5 sellers recommended).
3. Heuristic review (Nielsen), Telegram Mini App guidelines, WCAG 2.1 AA (manual checks beyond axe), and the Design System and Development Standards UI definition of done.
4. Component inventory: duplicates, inconsistent variants, misuse of cards, tables and dialogs on phones.
5. Output: prioritized findings with screenshots, an information architecture for the seller Mini App, and the brief for Design System V2 and Figma — whole journeys, not component styling only.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 0.1.0 | 2026-12-18 | TASK-010 | Initial register. |
