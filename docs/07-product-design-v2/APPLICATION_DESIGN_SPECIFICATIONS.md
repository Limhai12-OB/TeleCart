# TeleCart — Application Design Specifications

| Attribute | Value |
|---|---|
| Document ID | PDV2-014 |
| Version | 1.0.1 |
| Status | Approved as the implementation baseline at Checkpoint B (B-01, 2026-12-20). Implementation results: [PDV2-020](DESIGN_SYSTEM_V2_IMPLEMENTATION_RECORD.md) |
| Last updated | 2026-12-20 |
| Task | TASK-012.2 (PROMPT-012 Batches D, E, F, G) |
| Related | Navigation: [PRV-012A](../06-product-revision/NAV_SELLER_MINI_APP.md), [PRV-012B](../06-product-revision/NAV_CUSTOMER_MINI_APP.md), [PRV-012C](../06-product-revision/NAV_SELLER_WEBSITE.md), [PRV-012D](../06-product-revision/NAV_ADMIN_WEBSITE.md) · [Screen inventory](SCREEN_DESIGN_INVENTORY.md) |

This document defines, for each application, the layout, behaviour and content rules that the artboards show. The artboards are the visual reference, and this text is the behavioural reference. Where the two differ, this text wins and the artboard is corrected.

---

## 1. Seller Telegram Mini App (PRV-012A; highest priority)

**Goal:** a seller who has never run an online shop can set up, sell and handle orders without the website.

### 1.1 Shell

| Element | Specification |
|---|---|
| Header | Telegram's header (Close or Back, bot name, menu). Content starts with the screen title (`h1`). Header colour = canvas (`setHeaderColor`, documented, unverified) |
| Tab bar | Home · Products · Stock · Orders. Floating, inset 12 px, 66 px high; badge only on Orders (count needing action). Shown on tab roots only |
| Primary action | Tab roots: in content (DD-07, pending). Task screens: Telegram BottomButton; SecondaryButton for the alternative (Save as draft, Skip for now, Decline) |
| Back | Telegram BackButton on every screen below a tab root |
| Settings | Telegram SettingsButton → Account (SM-18). Store settings via the sliders button on Home (SM-15) |
| Sheets | Filters, share, set stock, product actions, confirmations, store switcher, password check |

### 1.2 Screens and rules

| ID | Screen | Key rules |
|---|---|---|
| SM-00 | Sign-in failed or expired | Plain message plus "Close and reopen". Never show error codes |
| SM-01 | Welcome | Three plain benefits; "Start selling" (new) or "I have an account" (SM-02). No form on the first screen |
| SM-02 | Link existing account | Username and password once; explicit-linking notice with how to undo (PR-01) |
| SM-19 | Verification | Timeline: phone (Telegram contact), details, TeleCart review, ready. "Nothing to do now" while waiting. Returned applications name the fix and keep everything else |
| SM-03 | Home | *New seller:* "n steps to go" with the setup list. *Established:* attention line ("2 new orders need your attention"), inline order rows with their next action, setup progress until complete, "Add a product", one weekly figure with 7 bars. No metric tiles |
| SM-04 | Guided setup (6 steps) | One topic per step, saved automatically, "Skip for now" except for required publication items. Steps (matching the Home list): 1 name and link → 2 identity check (SM-19) → 3 payments → 4 delivery or pickup → 5 first product (SM-07) → 6 recovery email. Business details are completed in Store settings when the business-details rules require them; they are not a setup step, to avoid asking for unnecessary information up front. Errors inline, naming the fix |
| SM-17 | Go live | Checklist with only open items tappable. Disabled primary with a note ("6 of 7 ready"); recovery email required (FR-AUTH-023) |
| SM-05 | Share | Sheet: Share to a chat (Telegram picker), Copy link, Show QR code. Reached from Home in 2 taps (NFR-USE-010) |
| SM-06 | Products | Search, filter sheet (show / stock / category / sort), list rows (image, name, price, options or stock state). Empty, loading (skeleton) and offline states |
| SM-07 | Add product | Order: photo → name → price → stock (grouped block) → options switch → More details (description, category, Khmer name, product code). **Add to store** (primary) and **Save as draft** (RD-L03); never auto-publish. Photo failure: retry on the tile plus the bot fallback (OI-076) |
| SM-09 | Options | Option names with value chips; generated combinations with price and stock per row; "Same price for all" shortcut. Replaces the three-step SKU flow (UX-04) |
| SM-08 | Product | Status at the top (In store / Draft / Hidden); actions sheet: Show again or Hide from store, Duplicate, Archive permanently (RD-L05) |
| SM-08b | Archive permanently | Confirmation sheet stating the consequence and open orders (BR-C018). Destructive style |
| SM-10/11/12 | Stock | Products grouped with option rows and inline steppers; reserved quantity shown; Running low and Sold out filters. Set-stock sheet: Add / Remove / Set exact, reason chips (always recorded), cannot go below reserved (BR-C017). History is read-only |
| SM-13 | Orders | Segments: Needs action · In progress · Done. Row icon and tag show what is needed (New, Check payment, To prepare, Ready for pickup) and time waited |
| SM-14 | Order | Header tags (state and delivery type), items, totals, then one next action in the bottom button. *New:* Accept / Decline with the confirmation deadline. *Check payment:* proof viewer, "Check your bank app first" (BR-D009), Money received / Not received. *In progress:* timeline and Mark as sent (or Ready for pickup / Collected). *Cancel:* reason chips, refund amount up to the verified amount (BR-D013) and bank reference (BR-D019); TeleCart never moves money |
| SM-15/16 | Store settings | One list replacing the nine tabs (UX-01). Payment detail changes ask for the password first (FR-AUTH-025). "Pause or close store" lives here (AUD-05) |
| SM-18 | Account | Stores, recovery email, password and website sign-in, Telegram link, language (from Telegram by default), sales summary, help, sign out |
| SM-20 | Switch or create store | Sheet; creation limited by the account quota (`/seller/quotas`), not a hard-coded number |
| SM-21 | Sales summary | 7 / 30 / 90 days; confirmed sales minus refunds; 14-day bars; top 3 products. No other analytics (PR-04) |

### 1.3 Content rules

Use the words in the terminology guide (PRV-014): "Add to store", "Save as draft", "Show in store", "Hide from store", "Show again", "Archive permanently", "Check payment", "Money received", "Waiting for TeleCart". Never use internal identifiers. Order numbers are shown with a `#`.

---

## 2. Customer Telegram Mini App (PRV-012B)

**Goal:** it feels like a real shop inside Telegram. The customer knows what happens next.

| ID | Screen | Key rules |
|---|---|---|
| CM-01 | No store | Explains how to start; My orders |
| CM-02 | Store home | Cover, logo, one-line description, delivery and pickup facts, search, category chips, "New this week", 2-column 4:5 grid with availability badges. Search results and category filters on the same screen (CM-02b) |
| CM-03 | Store unavailable | Plain message; existing orders continue; no technical detail (BR-B008, BR-B013) |
| CM-04 | Product | Gallery, name, price, availability, named colour swatches, size chips (sold-out crossed out and disabled), delivery summary, "Add to cart · $price" in the bottom button. No "Buy now": the approved cart and checkout flow already has at most 4 steps |
| CM-05 | Cart | Lines with stepper; stock warnings; removed sold-out items explained; total; "Checkout · $total" |
| CM-06–09 | Checkout (4 steps, NFR-USE-011) | 1 Delivery or pickup (with address) → 2 Contact (share Telegram phone or type) → 3 Payment method ("You don't pay yet") → 4 Review and place order, with the policy link. Payment happens **after** seller acceptance (PR-06) |
| CM-10 | Order placed / pay | Placed: timeline with "Seller confirms"; free cancellation until then (BR-D021). Pay: seller's KHQR image, amount, deadline, Save QR, Copy amount. Upload screenshot with optional bank reference; status becomes "Checking payment", never "Paid" (BR-D009) |
| CM-11 | My orders | Across stores; status tag per order |
| CM-12 | Order | Timeline with the current step bold and what happens next; Message seller; Ask to cancel after confirmation (seller decides, BR-D022); cancelled and refunded state with refund reference and "Report a problem" |
| CM-13 | Store information | Delivery, pickup, payment, returns, business details, message the seller |

Rules: prices always show `$`, with no converted prices in R1.0. Unavailable options are disabled with the reason. Never show seller-side states. The store's own colour is never used for text.

---

## 3. Optional seller website (PRV-012C)

**Goal:** wide-screen comfort for the same tasks, not a separate system. No feature exists only on the website in R1.0.

| ID | Screen | Layout |
|---|---|---|
| SW-01 | Home | Attention list (left), weekly figure, setup, low-stock alert (right) |
| SW-02 | Products | Table (image, name, price, stock, status) plus right detail panel; search and filter chips |
| SW-03 | Product editor | One page: name (language pair), description, category, code, options table on the left; photos and "In your store" status panel on the right; Save changes in the header |
| SW-04 | Stock | Table with inline steppers; a changed row shows **Save**, which asks for the reason and saves that row only (single adjustment, BR-C017). Saving several rows at once is bulk stock, R1.1 (RD-L04, FR-INV-019) |
| SW-05 | Orders | Table plus order panel with the same next action as the Mini App |
| SW-06 | Sales summary | Three figures, 30 bars, top products. No export: CSV export is Release 2 (RD-L04) |
| SW-07 | Store settings | Settings list on the left, form (max 640) on the right |
| SW-08 | Account | Recovery email, password, Telegram link, language, signed-in devices |

Below 1024 px the website switches to compact mode: top bar with store switcher, bottom tab bar, single column (SW-02 at 768).

---

## 4. Administrator website (PRV-012D)

**Goal:** an efficient private operations tool. Not a shop.

| ID | Screen | Key rules |
|---|---|---|
| AD-01 | Sign in, MFA | Two steps; recovery code; idle timeout note; private address only |
| AD-02 | Overview | Queue cards (verification, payment issues, product reports, legal records) and recent administrator actions |
| AD-10 | Seller verification | Queue with tabs, application detail, evidence (private), checks, history, Approve / Ask for changes / Reject with reason and MFA (Concept C board) |
| AD-03 | Stores | Same status words and tones as the seller app (fixes AUD-13) |
| AD-04 | Business profile | Masked fields; Reveal needs a reason and MFA, lasts 5 minutes and is audited (FR-ADMIN-021) |
| AD-05 | Products | Reports queue and hidden listings; hiding needs a reason shown to the seller and MFA (FR-ADMIN-020) |
| AD-06 | Payment issues | TeleCart never holds money. The review decides what the records say. Includes payment-detail reviews |
| AD-07 | Legal records | Record from an actual legal review reference; two different administrators; MFA each; the same administrator is refused (PR-07) |
| AD-08 | Audit history | Read-only, filterable, export; addresses partly masked |
| AD-09 | Security | Authenticator, recovery codes, signed-in sessions |

Every action that changes another person's data needs a reason and MFA step-up, and is audited. There are no bulk destructive actions. The environment label is always visible.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | TASK-012.2 | Initial specifications for the four applications. |
| 1.0.1 | 2026-12-20 | TASK-013.2 | Status updated after Checkpoint B. |
