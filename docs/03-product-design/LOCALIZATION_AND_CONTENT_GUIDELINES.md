# TeleCart — Localization and Content Guidelines

| Attribute | Value |
|---|---|
| Document ID | PDS-014 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Define Khmer and English content rules. |
| Related documents | [Product Design Index](PRODUCT_DESIGN_INDEX.md), [SRS](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Workflow Index](../02-workflows/WORKFLOW_INDEX.md), [State Machines](../02-workflows/STATE_MACHINES.md) |
| Source references | RD-C05, RD-C10, E4.5 |

---

> **Design status.** Everything in this document is a proposal pending product owner design review. Visual values, Khmer text and layouts are not approved and have not been usability-tested.

## 1. Language rules (approved RD-C10)

Selection order: saved preference → supported Telegram or browser language → Khmer. Manual switching is always available (CMP-LANG) and saved per user. Product content falls back to the available seller language and is marked with the content language (`lang` attribute).

## 2. Translation keys

Format `<interface>.<area>.<element>.<variant>`, for example `cus.checkout.submit.label`, `sel.orders.status.pendingConfirmation`, `common.error.network.title`. Keys never contain English text; status keys use canonical state identifiers.

## 3. Formats

| Item | Rule |
|---|---|
| Time zone | Asia/Phnom_Penh for display; UTC stored |
| Dates | English: 17 Dec 2026; Khmer: day month year with Khmer month names (proposed, native review) |
| Times | 24-hour clock (proposed) |
| USD | `$12.50` — two decimals (RD-C05) |
| KHR | `៛50,000` or `50,000 ៛` — whole riel, no decimals (RD-C05); symbol position to be confirmed by native review |
| Converted amounts | Prefixed '≈' and labelled approximate; never used at checkout (P1 conditional) |
| Numbers | Western Arabic digits in both languages (proposed; Khmer digits optional later) |
| Phone | Displayed as +855 12 345 678; entry accepts local 0-prefixed numbers |
| Address | Free text with optional map pin; no imposed format |

## 4. Tone of voice

Clear, polite, short. Explain what happened and what to do next. Never blame the user. Never say 'paid' before the seller verifies.

## 5. Proposed Khmer navigation labels (require native-language review)

| English | Khmer (proposed) |
|---|---|
| Home | ទំព័រដើម |
| Categories | ប្រភេទ |
| Search | ស្វែងរក |
| Cart | កន្ត្រក |
| My orders | ការបញ្ជាទិញរបស់ខ្ញុំ |
| Checkout | ទូទាត់ |
| Products | ផលិតផល |
| Inventory | ស្តុក |
| Orders | ការបញ្ជាទិញ |
| Payments | ការបង់ប្រាក់ |
| Customers | អតិថិជន |
| Analytics | ការវិភាគ |
| Reports | របាយការណ៍ |
| Settings | ការកំណត់ |
| Security | សុវត្ថិភាព |
| Support | ជំនួយ |
| Language | ភាសា |
| Sign in | ចូល |
| Sign out | ចាកចេញ |
| Test order | ការបញ្ជាទិញសាកល្បង |

Status labels are in the state presentation map ([Interaction and State Patterns](INTERACTION_AND_STATE_PATTERNS.md#2-state-presentation-map)).

## 6. Validation and notification messages

Each message states the problem and the fix, for example 'Enter a phone number like 012 345 678' / Khmer equivalent. Notification templates are in [Telegram Bot Experience](TELEGRAM_BOT_EXPERIENCE.md).

## 7. Accessibility labels

Accessible names are translated with the visible labels; icon-only buttons have translated names.

## 8. Linguistic validation

**No Khmer text in this package has been linguistically validated.** All Khmer strings require review by a native Khmer speaker before implementation.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial draft. |
