# TeleCart — Simplified Seller and Customer Journeys (PROPOSED)

| Attribute | Value |
|---|---|
| Document ID | PRV-005 |
| Version | 1.1.0 |
| Status | **Superseded** by [Simplified User Journey Specification](SIMPLIFIED_USER_JOURNEY_SPECIFICATION.md) (TASK-011). Kept for history. |
| Last updated | 2026-12-19 |
| Task | TASK-010 (PROMPT-010) |
| Related documents | [Seller Onboarding Workflow](../02-workflows/SELLER_ONBOARDING_WORKFLOW.md), [Customer Shopping Workflow](../02-workflows/CUSTOMER_SHOPPING_WORKFLOW.md), [Order Management Workflow](../02-workflows/ORDER_MANAGEMENT_WORKFLOW.md), [Architecture Proposal](TELEGRAM_SELLER_ARCHITECTURE_PROPOSAL.md) |

"Existing" describes the implemented web dashboard (IM1–IM3) or, where nothing is built yet, the approved workflow. Backend operations name existing contract operations where they exist; **(new)** marks additions. Mandatory confirmations for sensitive actions are kept everywhere.

## Seller journeys

### S1. First-time seller onboarding
- **Existing:** website registration (username, password, recovery email, terms) → email confirmation → Verification page → Telegram deep link → phone by contact sharing → submit → wait for review. 6 screens, 2 apps, technical words ("link Telegram", "verification").
- **Complexity:** high; the first 10 minutes are spent on account administration before anything about selling.
- **Proposed:** open the TeleCart bot → "Open seller app" → "Start selling" → accept terms → share phone (one tap) → land on the store setup. Verification submission happens automatically when requirements are met; the review runs in the background while the seller builds the store.
- **Actions:** 4 taps and terms acceptance.
- **Backend:** validate initData; create seller account bound to the Telegram user (new); record Telegram verification; contact-sharing phone (existing); auto-submit verification when complete (existing rules).
- **Validation:** one seller account per Telegram user; terms version; phone from Telegram contact only.
- **Failure and recovery:** initData invalid or stale → reopen from the bot; contact not shared → explain why and retry; Telegram user already linked → sign in instead.
- **Security:** no seller rights without the account link; replay protection; audit of account creation; recovery email requested before publication (PR-01).
- **Benefit:** selling starts in under a minute, inside Telegram.

### S2. Create a store / S3. Configure a store
- **Existing:** Stores page form → store page with 9 tabs (profile, products, categories, inventory, payments, delivery, policies, disclosures, publication), each a separate form with its own save button.
- **Complexity:** high; sellers must discover tabs and their order.
- **Proposed:** guided setup with 5 short steps — (1) name and link (link proposed automatically), (2) logo, (3) how customers pay (toggle KHQR/bank/cash; payment details in a sub-step), (4) delivery or pickup (zone list or pickup place), (5) return policy (template in plain language, editable). A progress checklist on the seller home shows what is missing; every step can be skipped and finished later. Advanced settings (theme colour, banner, pause, closure) under "Store settings → More".
- **Actions:** about 12 inputs in total, one screen each step.
- **Backend:** `createStore`, `updateStore`, `uploadBrandingImage`, payment and fulfillment operations, `publishStorePolicyVersion`, `getStoreDisclosures`/`updateStoreDisclosures` (existing).
- **Validation:** as today (slug rules, money precision, KHQR/bank evidence review, re-authentication for payment details).
- **Failure and recovery:** each step saves on its own; conflicts reload the step; offline → retry message.
- **Security:** payment-detail changes keep re-authentication and administrator ownership review (RD-B04, OI-028).
- **Benefit:** one obvious path; nothing to discover.

### S4. Add the first product / S5. Add a simple product
- **Existing:** Products tab → "Add product" → form with type, two-language name and description, category, price, cost → save → editor with status, details, SKU and images cards → activate.
- **Complexity:** medium-high; SKU, "draft", "activate" and two-language fields up front.
- **Proposed (as approved by RD-L03):** "Add product" → take or choose a photo → name → price → stock (optional) → **Add to store** or **Save as draft**. Description, category, second language, cost price and SKU under "More details". A product is never shown merely because a price was entered.
- **Actions:** 4 inputs, 1 confirmation.
- **Backend:** `createProduct`, `uploadProductImage`, `createStockAdjustment` (initial stock), `transitionProductStatus` (existing; may be combined server-side in a new "quick create" operation).
- **Validation:** price precision per currency; image type/size/content; quota.
- **Failure and recovery:** upload failure keeps the entered text; quota reached → explain and suggest archiving; photo unsupported → choose another (spike S-1).
- **Security:** unchanged tenant and upload controls.
- **Benefit:** first product in about 1–2 minutes.

### S6. Add a product with variants
- **Existing:** choose "with variants" at creation → attributes card (templates, comma-separated values) → save attributes → "Generate variants" dialog → edit variant rows for SKU and price.
- **Complexity:** high; two cards, a save before generation, technical terms.
- **Proposed:** in "Add product": "This product has options" → choose Size and/or Colour (suggested values as chips; custom option allowed) → preview the combinations with stock and price per row (price inherits by default) → save. Variants with zero stock are shown as sold out.
- **Actions:** select options, fill stock per row, save.
- **Backend:** `createProduct` with attributes, `createVariant` per combination, initial stock adjustments (existing; a batch operation is proposed to avoid many calls).
- **Validation:** limits (5 options, 50 values, 100 variants); no duplicate combinations.
- **Failure and recovery:** partial failure rolls back the batch (new batch operation) or reports which rows failed.
- **Security:** unchanged.
- **Benefit:** one screen instead of three steps.

### S7. Update product information / S8. Update stock
- **Existing:** editor cards with separate saves; Inventory tab with "Adjust" dialog and 7 movement types.
- **Proposed:** tap a product → edit inline (price, stock, photos, show/hide). Stock: "+ / −" and a number with a short reason list in plain words ("New stock arrived", "Sold outside TeleCart", "Damaged or lost", "Count correction"); history one tap away.
- **Backend:** `updateProduct`, `updateVariant`, `createStockAdjustment` (existing types mapped to plain reasons).
- **Validation:** never below reserved or zero; reason required where policy requires.
- **Failure and recovery:** version conflict → refresh and reapply; refused change explains the reserved quantity.
- **Security and integrity:** append-only ledger unchanged.
- **Benefit:** daily stock updates in seconds.

### S9. Publish a store / S10. Share a store
- **Existing:** Publication tab with a 10-item checklist; publish button; link shown on the profile tab.
- **Proposed:** the seller home shows "Ready to publish" when all seller-side items are done; one tap publishes (with confirmation). Items waiting for TeleCart (verification review, legal approval OI-019) are shown as "Waiting for TeleCart" with no action. After publishing: "Share your store" → share to a Telegram chat or channel, copy link, show QR code.
- **Backend:** `getPublicationChecklist`, `publishStore` (existing); share uses Telegram client capabilities (verify), QR generated client-side.
- **Security:** no bypass of any gate; shared content contains only the public link.
- **Benefit:** publishing is one tap; sharing is part of the flow.

### S11. Receive an order / S12. Confirm an order / S13. Prepare and fulfil an order
- **Existing:** designed (WF order management) but not built; status dimensions for order, payment and fulfillment.
- **Proposed:** bot message "New order #A12 — 2 items — $25 — Delivery" with **Accept / Reject / Open**; acceptance sends payment instructions to the customer for online methods; the seller app shows one status line and the next action ("Check payment", "Mark as ready", "Mark as delivered"). Payment check: open evidence → "Payment received" or "Not received" (never auto-approved).
- **Backend:** order, payment and fulfillment operations from the existing contract (`acceptOrder`, `rejectOrder`, `verifyPayment`, `dispatchOrder`, `markReadyForPickup`, …), bot callbacks with single-use tokens.
- **Validation:** state machine guards (SM-04 to SM-07), payment gate before dispatch, RD-G02.
- **Failure and recovery:** deadline expiry rules (RD-A10, OI-017); notification failure → dashboard fallback.
- **Security:** callback authorization; idempotent actions; evidence access controlled.
- **Benefit:** an order handled in under a minute from Telegram.

### S14. Handle cancellation and refund requests
- **Existing:** designed with full return and inspection workflows.
- **Proposed (minimal):** request appears as a bot message and in the order → Approve / Decline with reason → if paid, the app records the refund the seller made (amount, date, reference) and shows the status to the customer. Returns with inspection keep the existing rules but start as a manual, recorded process.
- **Security and legal:** refund obligations (FR-RET-005), complaint channel (FR-RET-017), legal review (OI-017, OI-046).

## Customer journeys

| ID | Journey | Existing | Proposed simplified flow | Backend | Validation and failures | Security | Benefit |
|---|---|---|---|---|---|---|---|
| C1 | Open a shared store link | Mini App opens a public store page (IM2) | Link opens the storefront directly with the store's logo and products; unavailable stores show a clear notice | `resolvePublicStore` (existing) | Unknown or unpublished → same notice | No private data; draft stores invisible | Instant start |
| C2 | Browse products | Not built | Category chips + product grid with photo, price, availability | Public catalog read (new) | Pagination; sold-out display per seller setting | Only active, visible products | Familiar shop |
| C3 | Find a product | Not built | Search box at the top; results as you type | Public search (new) | Empty results message | Rate limits | Fast |
| C4 | View details | Not built | Photo gallery, price, options, description, availability state or quantity (seller setting) | Public product read (new) | Hidden/archived → not found | No cost price | Clear |
| C5 | Select variants | Not built | Option chips; unavailable combinations disabled; price updates | Same | Availability revalidated | — | No wrong choice |
| C6 | Add to cart | Not built | "Add to cart" bottom button; cart badge | Cart operations (contract, new implementation) | Revalidate price and stock | Cart bound to the validated customer | Simple |
| C7 | Checkout | Not built | One page: phone (Telegram contact share), delivery or pickup, address (text, optional pin), payment method, totals with all charges, "Place order" | Checkout operations (contract) | Final price and stock validation; idempotent submission | Telegram identity; disclosures (OI-019) | One page |
| C8 | Payment | Not built | After acceptance: KHQR or bank details with amount and deadline; upload proof (optional) | Payment operations (contract) | Deadline; evidence is not proof | No banking credentials; evidence private | Clear instructions |
| C9 | Confirmation | Not built | Confirmation screen + bot message (when permitted) | Notifications | Bot message not permitted → in-app only | Messaging permissions (OI-007) | Reassurance |
| C10 | Track an order | Not built | "My orders" in the Mini App; one status line and next step; contact seller | Customer order read (contract) | — | Own orders only | No need to message the seller |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 0.1.0 | 2026-12-18 | TASK-010 | Initial proposal. |
| 1.1.0 | 2026-12-19 | TASK-011 | Superseded by the Simplified User Journey Specification (TASK-011); PR-03 condition applied to S4/S5. |
