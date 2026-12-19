# TeleCart — Content and Terminology Guide

| Attribute | Value |
|---|---|
| Document ID | PRV-014 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review. **Khmer is provisional and requires native review (RD-K07) before release.** |
| Last updated | 2026-12-19 |
| Task | TASK-011 (PROMPT-011, Batch I) |
| Related | [Localization and Content Guidelines](../03-product-design/LOCALIZATION_AND_CONTENT_GUIDELINES.md), [IA V2](INFORMATION_ARCHITECTURE_V2.md), [UI/UX audit](UI_UX_AUDIT_REPORT.md) |

## 1. Voice

- Speak to a small shop owner who sells on Telegram, not to an operator. Short sentences; verbs first on buttons ("Add to store", not "Product activation").
- Say what happens and what to do next. Errors: what went wrong, whether data was kept, the next step.
- Never show internal identifiers (issue IDs such as OI-019, milestone names such as IM1, error codes, version numbers, state machine names).
- Waiting on TeleCart: "Waiting for TeleCart" + what we are doing + usual time. Waiting on the seller: "To do".
- Avoid "SKU", "inventory", "attribute", "movement", "disclosure", "idempotency", "conflict" in seller-facing text; keep them in the code, API and documentation.

## 2. Terminology

Khmer column: existing provisional strings in the app where they exist (marked *existing*); new terms are suggestions (*new, needs native review*).

| Concept (internal) | Use in the UI (English) | Do not use | Khmer (provisional) |
|---|---|---|---|
| Store | Store | Shop / tenant | ហាង *(existing)* |
| Product | Product | Item / listing | ផលិតផល *(existing)* |
| SKU / variant | Option (one choice, e.g. "M / Black"); "Options" for the set | SKU, variant, attribute | ជម្រើស *(new, needs native review)* |
| Attribute (Size, Colour) | Option type ("Size", "Colour") | Attribute | ប្រភេទជម្រើស *(new, needs native review)* |
| SKU code | Product code (in More details only) | SKU code | លេខកូដផលិតផល *(new, needs native review)* |
| Inventory | Stock | Inventory | ស្តុក *(existing in "Stock history")* |
| On hand / reserved / available | In stock / Held for orders / Can sell | On hand, reserved, available (as labels) | មានក្នុងស្តុក / រក្សាទុកសម្រាប់ការបញ្ជាទិញ / អាចលក់បាន *(new, needs native review)* |
| Low-stock threshold | "Tell me when stock is below …" | Low at 5 | *(new, needs native review)* |
| Stock movement | Stock change; reasons: New stock arrived, Sold outside TeleCart, Damaged or lost, Correction | Movement, adjustment type | *(new, needs native review)* |
| Product DRAFT | Draft (not in store) | — | សេចក្តីព្រាង *(existing)* |
| Product ACTIVE | In store | Active | បង្ហាញក្នុងហាង *(new, needs native review)* |
| Product HIDDEN | Hidden from store | Inactive | លាក់ពីហាង *(new, based on existing លាក់)* |
| Product ARCHIVED | Archived (permanent) | Deleted | ដាក់បណ្ណសារ *(existing)* |
| Actions (RD-L05) | Show in store · Hide from store · Show again · Archive permanently | Activate, deactivate | បង្ហាញក្នុងហាង · លាក់ពីហាង · បង្ហាញម្តងទៀត *(existing)* · ដាក់បណ្ណសារជាអចិន្ត្រៃយ៍ *(new)* |
| Product creation (RD-L03) | Add to store · Save as draft | Create product, Activate | បន្ថែមទៅហាង · រក្សាទុកជាសេចក្តីព្រាង *(new, needs native review)* |
| Store publication | Publish store / Your store is live | Publication, transition | *(new, needs native review)* |
| Disclosures | Business details shown to customers | Disclosures | *(new; existing ការបង្ហាញព័ត៌មាន is literal)* |
| Store policies | Returns and refunds | Policies, policy version | *(new, needs native review)* |
| Verification | Verify your account | Application, submission | *(new, needs native review)* |
| Legal approval gate | Waiting for TeleCart (we are completing legal checks) | OI-019, legal gate | *(new, needs native review)* |
| Recovery email | Recovery email | Backup email | *(existing app string)* |
| Order statuses (order milestone) | New · Confirmed · Ready · On the way · Delivered · Cancelled | Internal states | *(to be defined with the order milestone)* |
| Cash on delivery / pickup | Cash on delivery · Pay at pickup | COD | *(existing strings to be reviewed)* |
| KHQR / bank transfer | KHQR · Bank transfer — "Check the payment in your bank app, then confirm" | Payment verification | *(to be reviewed)* |

## 3. Messages replaced (audit findings)

| Current text (seen in the audit) | Problem | Replacement |
|---|---|---|
| "Waiting for TeleCart (OI-019); nothing to do on your side" | Internal ID | "Waiting for TeleCart — we are completing legal checks. Nothing to do on your side." |
| "Early build (IM1). … shop and order features are not available yet." | Obsolete, internal milestone | Fixed (QA-D08): "Early build. Orders and payments arrive in a later release." (Remove entirely in the Mini App.) |
| "Products arrive in the next release, so stores cannot be published yet." | Obsolete | Fixed (QA-D07) |
| "Low at 5" | Jargon | "Alert below 5" |
| "Simple product (one SKU)" / "Product with variants" select | Jargon; truncated on phones | Question: "Does this product come in sizes, colours or other options?" Yes / No |
| "Values (comma-separated)" | Input format jargon | Chips: "Add a size" |
| "Each variant is a sellable SKU with its own code, optional price and stock." | Jargon | "Each option combination can have its own stock and price." |
| "Available = on hand − reserved for open orders." | Formula | "Can sell = in stock minus items held for orders." |

## 4. Formatting

- Money: `$12.50`, `៛50,000`; currency shown once per amount; no conversions in R1.0.
- Dates: "19 Dec 2026, 14:30" (English); Khmer per locale formatting reviewed natively.
- Numbers in Khmer UI: Latin digits for prices and quantities unless native review decides otherwise (OI on review list).
- Length: Khmer strings are often longer than English and wrap more (seen in the Khmer captures of the audit; not measured as a ratio); buttons and tabs must allow two lines, and layouts must be checked in Khmer first.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-19 | TASK-011 | Initial guide. |
