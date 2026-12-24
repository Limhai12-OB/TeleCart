# TeleCart — Customer Mini App UX Specification

| Attribute | Value |
|---|---|
| Document ID | PDS-008 |
| Version | 1.5.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-24 |
| Purpose | Specify the screens of the Customer Mini App using the PROMPT-004 §20 screen standard. |
| Related documents | [Product Design Index](PRODUCT_DESIGN_INDEX.md), [SRS](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Workflow Index](../02-workflows/WORKFLOW_INDEX.md), [State Machines](../02-workflows/STATE_MACHINES.md) |
| Source references | Screen Inventory; requirements per screen |

---

> **Design status.** Everything in this document is a proposal pending product owner design review. Visual values, Khmer text and layouts are not approved and have not been usability-tested.

## 1. Scope

Mobile-first storefront inside Telegram. Shared surfaces SCR-SHR-001 to SCR-SHR-005 are specified in the Seller Dashboard specification §3.

States use shared patterns: loading PAT-04, empty PAT-06, error PAT-02/PAT-03, success PAT-07, disabled PAT-15, unauthorized PAT-22, offline PAT-23, duplicate submission PAT-19, session expiry PAT-21, sensitive actions PAT-26 ([Interaction and State Patterns](INTERACTION_AND_STATE_PATTERNS.md)). Localization follows [Localization and Content Guidelines](LOCALIZATION_AND_CONTENT_GUIDELINES.md).

## 2. Screens

### SCR-CUS-001 — Store entry

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Resolve a store link and open the storefront |
| 2 | User and permissions | Any Telegram user; public |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-ERR, CMP-SKL, CMP-TOAST → actions |
| 5 | Primary action | Open storefront |
| 6 | Secondary actions | — |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Store ID or slug from the start parameter |
| 10 | Business constraints | Old slug redirects for 90 days; afterwards 'link no longer active' |
| 11 | Navigation | Entry: Store deep link; bot message. Related: SCR-CUS-002, SCR-CUS-020 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Invalid or unknown link → SCR-CUS-020 |
| 15 | Success | PAT-07; result of 'Open storefront' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-ERR, CMP-SKL, CMP-TOAST…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-SHOP-001, FR-STORE-020, FR-AUTH-005 |
| 23 | Workflows | WF-05 |
| 24 | Acceptance criteria | PAC-SHOP-001, PAC-STORE-007 |
| 25 | Unresolved dependencies | Telegram start parameter limits (OI-029) |

### SCR-CUS-002 — Store home

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Show store branding, categories, featured products and attribution |
| 2 | User and permissions | Any user; public read-only |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-APPBAR, CMP-LANG, CMP-PCARD, CMP-SRCH, CMP-TOAST → actions |
| 5 | Primary action | Browse products |
| 6 | Secondary actions | Search; open policies; change language |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Store profile, categories, active products, availability |
| 10 | Business constraints | Paused store: read-only with notice, no cart; only Active products shown |
| 11 | Navigation | Entry: SCR-CUS-001. Related: SCR-CUS-003, SCR-CUS-004, SCR-CUS-005, SCR-CUS-018 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No active products: 'This store has no products yet' |
| 14 | Error | Load failure → retry |
| 15 | Success | PAT-07; result of 'Browse products' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-APPBAR, CMP-LANG, CMP-PCARD…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-SHOP-002, FR-SHOP-003, FR-SHOP-009, FR-SHOP-010, FR-SHOP-013, FR-SHOP-017, FR-PLAN-005 |
| 23 | Workflows | WF-05 |
| 24 | Acceptance criteria | PAC-PLAN-001, PAC-SHOP-001, PAC-SHOP-002, PAC-STORE-003 |
| 25 | Unresolved dependencies | — |

### SCR-CUS-003 — Category listing

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Browse products in a category with pagination |
| 2 | User and permissions | Any user; public |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-FILTER, CMP-PAGE, CMP-PCARD, CMP-STOCK, CMP-TOAST → actions |
| 5 | Primary action | Open product |
| 6 | Secondary actions | Filter; sort (P1) |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Products, availability by visibility setting |
| 10 | Business constraints | Out-of-stock visibility per store setting |
| 11 | Navigation | Entry: SCR-CUS-002. Related: SCR-CUS-005, SCR-CUS-022 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No products in category |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Open product' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-FILTER, CMP-PAGE, CMP-PCARD, CMP-STOCK…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-SHOP-003, FR-SHOP-004, FR-SHOP-006, FR-INV-016, FR-INV-017 |
| 23 | Workflows | WF-05 |
| 24 | Acceptance criteria | PAC-SHOP-003 |
| 25 | Unresolved dependencies | — |

### SCR-CUS-004 — Search results

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Find products by keyword |
| 2 | User and permissions | Any user; public |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-EMPTY, CMP-PCARD, CMP-SRCH, CMP-TOAST → actions |
| 5 | Primary action | Open product |
| 6 | Secondary actions | Refine filters |
| 7–8 | Form fields and validation | Query 1–100 characters |
| 9 | Required data | Search query; results |
| 10 | Business constraints | Store-scoped search only |
| 11 | Navigation | Entry: Store home search. Related: SCR-CUS-005, SCR-CUS-022 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No results: suggest clearing filters |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Open product' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-EMPTY, CMP-PCARD, CMP-SRCH, CMP-TOAST…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-SHOP-005, FR-SHOP-006 |
| 23 | Workflows | WF-05 |
| 24 | Acceptance criteria | PAC-SHOP-003 |
| 25 | Unresolved dependencies | — |

### SCR-CUS-005 — Product details

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Show product content, images, variants, price and availability |
| 2 | User and permissions | Any user; add to cart needs validated identity |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-BTN, CMP-GALLERY, CMP-PRICE, CMP-QTY, CMP-STICKY, CMP-STOCK → actions |
| 5 | Primary action | Add to cart |
| 6 | Secondary actions | Change variant; view images |
| 7–8 | Form fields and validation | Variant selection required; quantity 1 to available |
| 9 | Required data | Product, SKUs, prices, availability, images |
| 10 | Business constraints | Archived or hidden products cannot be added; converted price labelled approximate (P1 conditional) |
| 11 | Navigation | Entry: Listing; search; deep link. Related: SCR-CUS-006, SCR-CUS-007 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Variant unavailable: disable add; product unavailable → notice |
| 15 | Success | PAT-07; result of 'Add to cart' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-BTN, CMP-GALLERY, CMP-PRICE, CMP-QTY…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-SHOP-007, FR-SHOP-008, FR-SHOP-009, FR-SHOP-010, FR-SHOP-011, FR-PRICE-005, FR-CAT-013, FR-LOC-004 |
| 23 | Workflows | WF-05 |
| 24 | Acceptance criteria | PAC-LOC-003, PAC-PRICE-003 |
| 25 | Unresolved dependencies | Converted display (OI-030) |

### SCR-CUS-006 — Cart

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Review items and totals for one store |
| 2 | User and permissions | Customer with validated identity |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-CARTLINE, CMP-PRICE, CMP-QTY, CMP-STICKY, CMP-TOAST → actions |
| 5 | Primary action | Go to checkout |
| 6 | Secondary actions | Change quantity; remove item |
| 7–8 | Form fields and validation | Quantity 1 to available |
| 9 | Required data | Cart lines with current price and availability |
| 10 | Business constraints | Cart never reserves stock; changed price or availability flagged before checkout |
| 11 | Navigation | Entry: Product details; app bar. Related: SCR-CUS-008 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Empty cart: 'Your cart is empty' with browse action |
| 14 | Error | Item unavailable or price changed: inline alert per line |
| 15 | Success | PAT-07; result of 'Go to checkout' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-CARTLINE, CMP-PRICE, CMP-QTY…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-CART-001 to FR-CART-011 |
| 23 | Workflows | WF-05 |
| 24 | Acceptance criteria | PAC-SHOP-004 |
| 25 | Unresolved dependencies | — |

### SCR-CUS-007 — Identity required sheet

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Explain and obtain Telegram identity validation before a transactional action |
| 2 | User and permissions | Any user |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-BTN, CMP-SHEET, CMP-TOAST → actions |
| 5 | Primary action | Continue with Telegram identity |
| 6 | Secondary actions | Cancel |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Validation result |
| 10 | Business constraints | Browsing continues without identity; transactions require it |
| 11 | Navigation | Entry: Add to cart; checkout; order history. Related: SCR-CUS-006 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Validation failed or expired: explain and retry |
| 15 | Success | PAT-07; result of 'Continue with Telegram identity' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-BTN, CMP-SHEET, CMP-TOAST…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-SHOP-017, FR-AUTH-005, FR-AUTH-006 |
| 23 | Workflows | WF-05, WF-13 |
| 24 | Acceptance criteria | PAC-AUTH-009, PAC-AUTH-010, PAC-AUTH-011, PAC-SHOP-001, PAC-SHOP-002 |
| 25 | Unresolved dependencies | Telegram identity method details (OI-029) |

### SCR-CUS-008 — Checkout — fulfillment

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Choose delivery or pickup and enter contact and address |
| 2 | User and permissions | Customer with validated identity |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-INPUT, CMP-MAPPIN, CMP-RADIO, CMP-STEPPER, CMP-STICKY, CMP-TEXTAREA → actions |
| 5 | Primary action | Continue |
| 6 | Secondary actions | Back to cart |
| 7–8 | Form fields and validation | Phone required (Cambodian format); address required for delivery; zone required; map pin optional; instructions ≤ 500 characters |
| 9 | Required data | Zones, fees, pickup location |
| 10 | Business constraints | Only configured methods; one pickup location |
| 11 | Navigation | Entry: Cart. Related: SCR-CUS-009 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Zone not served: choose pickup or another zone |
| 15 | Success | PAT-07; result of 'Continue' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-INPUT, CMP-MAPPIN, CMP-RADIO, CMP-STEPPER…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-CHK-002 to FR-CHK-006, FR-FUL-002 to FR-FUL-005 |
| 23 | Workflows | WF-05 |
| 24 | Acceptance criteria | PAC-FUL-001 |
| 25 | Unresolved dependencies | Map provider (OI-040) |

### SCR-CUS-009 — Checkout — payment and review

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Choose payment method and review all charges |
| 2 | User and permissions | Customer with validated identity |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BTN, CMP-PRICE, CMP-RADIO, CMP-STEPPER, CMP-TOAST → actions |
| 5 | Primary action | Submit order |
| 6 | Secondary actions | Edit fulfillment |
| 7–8 | Form fields and validation | Payment method required; disclosure acknowledgement if required (OI-019) |
| 9 | Required data | Enabled methods, totals, disclosures |
| 10 | Business constraints | Methods disabled by a suspicious change are shown as temporarily unavailable; cash methods only if eligible; prices and stock revalidated at submit; one submission per idempotency key |
| 11 | Navigation | Entry: SCR-CUS-008. Related: SCR-CUS-010 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Price or stock changed → review again; store not accepting orders; submission rate limit |
| 15 | Success | PAT-07; result of 'Submit order' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BTN, CMP-PRICE, CMP-RADIO…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-CHK-007 to FR-CHK-014, FR-PAY-001, FR-PAY-031 |
| 23 | Workflows | WF-05, WF-07 |
| 24 | Acceptance criteria | PAC-ADMIN-009, PAC-PAY-021, PAC-SHOP-004, PAC-SHOP-005, PAC-SHOP-006, PAC-STORE-004 |
| 25 | Unresolved dependencies | Disclosure content (OI-019) |

### SCR-CUS-010 — Order submitted

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Confirm the order was received and explain the next step |
| 2 | User and permissions | Order owner |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BTN, CMP-TIMELINE, CMP-TOAST → actions |
| 5 | Primary action | View order |
| 6 | Secondary actions | Continue shopping |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Order reference, status |
| 10 | Business constraints | States clearly that the seller must confirm and that payment is requested only after confirmation |
| 11 | Navigation | Entry: SCR-CUS-009. Related: SCR-CUS-014 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'View order' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BTN, CMP-TIMELINE, CMP-TOAST…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-CHK-011, FR-ORDER-002, FR-ORDER-013 |
| 23 | Workflows | WF-05, WF-06 |
| 24 | Acceptance criteria | PAC-SEC-003 |
| 25 | Unresolved dependencies | — |

### SCR-CUS-011 — Payment instructions

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Show the seller's KHQR or bank details from the order snapshot, the amount and the deadline |
| 2 | User and permissions | Order owner |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BTN, CMP-COUNTDOWN, CMP-PRICE, CMP-QRPANEL, CMP-TOAST → actions |
| 5 | Primary action | I have paid — submit evidence |
| 6 | Secondary actions | Copy account number; save QR |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Instruction snapshot, amount, currency, deadline |
| 10 | Business constraints | Payment goes directly to the seller; TeleCart never receives funds; instructions never change after confirmation |
| 11 | Navigation | Entry: Order details after confirmation; bot message. Related: SCR-CUS-012, SCR-CUS-014 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Deadline passed: shows 'Payment being checked' with reconciliation explanation |
| 15 | Success | PAT-07; result of 'I have paid — submit evidence' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BTN, CMP-COUNTDOWN, CMP-PRICE…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-PAY-002, FR-PAY-003, FR-PAY-006, FR-PAY-007, FR-PAY-008, FR-PAY-029 |
| 23 | Workflows | WF-07 |
| 24 | Acceptance criteria | PAC-ORD-001, PAC-PAY-001, PAC-PAY-017, PAC-PAY-021 |
| 25 | Unresolved dependencies | — |

### SCR-CUS-012 — Payment evidence upload

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Submit a screenshot and/or reference |
| 2 | User and permissions | Order owner |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BTN, CMP-INPUT, CMP-TOAST, CMP-UPLOAD → actions |
| 5 | Primary action | Submit evidence |
| 6 | Secondary actions | Replace file |
| 7–8 | Form fields and validation | JPEG, PNG or WebP; size within the private evidence policy; reference optional |
| 9 | Required data | Order, upload policy |
| 10 | Business constraints | Submitting evidence is not payment verification; status becomes 'Payment being checked' |
| 11 | Navigation | Entry: SCR-CUS-011. Related: SCR-CUS-014 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Upload failed → retry; wrong type or size |
| 15 | Success | PAT-07; result of 'Submit evidence' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BTN, CMP-INPUT, CMP-TOAST…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-PAY-009, FR-PAY-010, FR-PAY-024, NFR-SEC-007 |
| 23 | Workflows | WF-07 |
| 24 | Acceptance criteria | PAC-CAT-004, PAC-PAY-002, PAC-PAY-005 |
| 25 | Unresolved dependencies | Evidence file policy values (security architecture) |

### SCR-CUS-013 — My orders

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | List the customer's orders in this store |
| 2 | User and permissions | Customer with validated identity (own orders only) |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-BADGE, CMP-LISTITEM, CMP-PAGE, CMP-TOAST → actions |
| 5 | Primary action | Open order |
| 6 | Secondary actions | Filter by status |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Own orders |
| 10 | Business constraints | Only the customer's own orders |
| 11 | Navigation | Entry: App bar; bot link. Related: SCR-CUS-014 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No orders yet |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Open order' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-BADGE, CMP-LISTITEM, CMP-PAGE, CMP-TOAST…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ORDER-013, FR-AUTH-012 |
| 23 | Workflows | WF-05, WF-06 |
| 24 | Acceptance criteria | PAC-SEC-001, PAC-SEC-003 |
| 25 | Unresolved dependencies | — |

### SCR-CUS-014 — Order details and tracking

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Show order snapshot, customer-facing progress, payment, fulfillment, refund and available actions |
| 2 | User and permissions | Order owner |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BADGE, CMP-BTN, CMP-PRICE, CMP-TIMELINE, CMP-TOAST → actions |
| 5 | Primary action | Action depends on state (pay, submit evidence, cancel, request return) |
| 6 | Secondary actions | Reorder (P1); contact seller; download receipt (P1) |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Order with states; for pickup orders, the collection deadline once ready (RD-G01) |
| 10 | Business constraints | Labels from the canonical state mapping; unverified payment never shown as paid; test orders never visible to customers |
| 11 | Navigation | Entry: My orders; bot link. Related: SCR-CUS-011, SCR-CUS-015, SCR-CUS-016, SCR-CUS-017 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Order of another customer → unauthorized state |
| 15 | Success | PAT-07; result of 'Action depends on state (pay, submit evidence, cancel, request return)' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BADGE, CMP-BTN, CMP-PRICE…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ORDER-003, FR-ORDER-013, FR-FUL-013, FR-PAY-019, FR-PAY-020, FR-PAY-021, FR-ORDER-014, FR-RET-001 |
| 23 | Workflows | WF-06, WF-07, WF-08, WF-09 |
| 24 | Acceptance criteria | PAC-PAY-013, PAC-PAY-016, PAC-PRICE-004, PAC-RET-001, PAC-SEC-003, PAC-SHOP-007 |
| 25 | Unresolved dependencies | — |

### SCR-CUS-015 — Cancellation request

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Cancel before confirmation, or request cancellation after confirmation and before handover |
| 2 | User and permissions | Order owner |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-BTN, CMP-RADIO, CMP-SHEET, CMP-TEXTAREA, CMP-TOAST → actions |
| 5 | Primary action | Cancel order / Send request |
| 6 | Secondary actions | Keep order |
| 7–8 | Form fields and validation | Reason required after confirmation |
| 9 | Required data | Order state |
| 10 | Business constraints | Not available after dispatch or collection; request may be withdrawn by the system only under conditions the owner approves (OD-025; disabled until approved, RD-G04) |
| 11 | Navigation | Entry: Order details. Related: SCR-CUS-014 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Request already pending; order already handed over |
| 15 | Success | PAT-07; result of 'Cancel order / Send request' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-BTN, CMP-RADIO, CMP-SHEET, CMP-TEXTAREA…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-RET-001 to FR-RET-006, FR-RET-021 |
| 23 | Workflows | WF-09 |
| 24 | Acceptance criteria | PAC-RET-001, PAC-RET-002, PAC-RET-003, PAC-RET-004, PAC-RET-011 |
| 25 | Unresolved dependencies | OD-025 (conditional, RD-G04); OD-023 resolved by RD-G02 |

### SCR-CUS-016 — Return request

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Request a return of delivered or collected items |
| 2 | User and permissions | Order owner |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-BTN, CMP-CHECK, CMP-QTY, CMP-TEXTAREA, CMP-TOAST, CMP-UPLOAD → actions |
| 5 | Primary action | Send return request |
| 6 | Secondary actions | View return policy |
| 7–8 | Form fields and validation | Items and quantities ≤ delivered; reason required; photos optional |
| 9 | Required data | Delivered items, store return policy |
| 10 | Business constraints | Within store policy window |
| 11 | Navigation | Entry: Order details. Related: SCR-CUS-014 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Quantity exceeds delivered; outside policy |
| 15 | Success | PAT-07; result of 'Send return request' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-BTN, CMP-CHECK, CMP-QTY, CMP-TEXTAREA…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-RET-007 to FR-RET-009, FR-RET-015 |
| 23 | Workflows | WF-09 |
| 24 | Acceptance criteria | PAC-RET-005, PAC-RET-006 |
| 25 | Unresolved dependencies | OI-021 (legal minimums); OD-024 resolved by RD-G03 |

### SCR-CUS-017 — Refund and dispute status

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Show refund obligation progress and allow acknowledgement or dispute |
| 2 | User and permissions | Order owner |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BTN, CMP-PRICE, CMP-TIMELINE, CMP-TOAST → actions |
| 5 | Primary action | Confirm received |
| 6 | Secondary actions | Dispute refund |
| 7–8 | Form fields and validation | Dispute reason required |
| 9 | Required data | Refund records |
| 10 | Business constraints | Refund completion and dispute closure shown separately; no default dispute window |
| 11 | Navigation | Entry: Order details; bot link. Related: SCR-CUS-014, SCR-CUS-018 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Confirm received' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BTN, CMP-PRICE, CMP-TIMELINE…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-RET-014, FR-RET-019, FR-RET-020, FR-RET-022 |
| 23 | Workflows | WF-09 |
| 24 | Acceptance criteria | PAC-RET-007, PAC-RET-009, PAC-RET-010, PAC-RET-012 |
| 25 | Unresolved dependencies | OI-046 |

### SCR-CUS-018 — Store policies and contact

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Show return policy, disclosures, seller contact and complaint channel |
| 2 | User and permissions | Any user; public |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-BTN, CMP-CARD, CMP-TOAST → actions |
| 5 | Primary action | Contact seller |
| 6 | Secondary actions | Report a problem |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Policies, contact, support channel; pickup collection period and delivery-fee refund treatment where disclosed (RD-G01, RD-G03) |
| 10 | Business constraints | — |
| 11 | Navigation | Entry: Store home footer; order details. Related: SCR-CUS-002 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Contact seller' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-BTN, CMP-CARD, CMP-TOAST…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-RET-009, FR-RET-017, FR-SHOP-016, FR-CHK-014 |
| 23 | Workflows | WF-05, WF-09 |
| 24 | Acceptance criteria | PAC-ADMIN-006, PAC-RET-005, PAC-RET-010, PAC-SHOP-006 |
| 25 | Unresolved dependencies | OI-019, OI-021 |

### SCR-CUS-019 — Language selector

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Switch between Khmer and English |
| 2 | User and permissions | Any user |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-RADIO, CMP-SHEET, CMP-TOAST → actions |
| 5 | Primary action | Apply |
| 6 | Secondary actions | — |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Current language |
| 10 | Business constraints | Saved preference > Telegram language > Khmer |
| 11 | Navigation | Entry: App bar. Related: — |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Apply' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-RADIO, CMP-SHEET, CMP-TOAST…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-LOC-001, FR-LOC-002 |
| 23 | Workflows | WF-13 |
| 24 | Acceptance criteria | PAC-LOC-001 |
| 25 | Unresolved dependencies | — |

### SCR-CUS-020 — Store unavailable

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Explain why a store cannot be opened |
| 2 | User and permissions | Any user |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-ERR, CMP-TOAST → actions |
| 5 | Primary action | — |
| 6 | Secondary actions | — |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Store state |
| 10 | Business constraints | Suspended reason never shown; Closed and Draft stores unavailable; expired slug notice |
| 11 | Navigation | Entry: Store entry. Related: — |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of '—' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-ERR, CMP-TOAST…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-SHOP-013, FR-SHOP-014, FR-STORE-020 |
| 23 | Workflows | WF-05 |
| 24 | Acceptance criteria | PAC-STORE-003, PAC-STORE-007 |
| 25 | Unresolved dependencies | — |

### SCR-CUS-021 — Payment needs attention

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Explain a mismatch or failed verification and the next step |
| 2 | User and permissions | Order owner |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BTN, CMP-PRICE, CMP-TOAST → actions |
| 5 | Primary action | Pay balance / submit new evidence |
| 6 | Secondary actions | Contact seller |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Payment state and seller note |
| 10 | Business constraints | Amount and currency mismatches held for manual reconciliation; never auto-accepted; payment to a wrong recipient must be resolved with that recipient |
| 11 | Navigation | Entry: Order details. Related: SCR-CUS-011, SCR-CUS-012 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Pay balance / submit new evidence' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BTN, CMP-PRICE, CMP-TOAST…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-PAY-012, FR-PAY-030 |
| 23 | Workflows | WF-07 |
| 24 | Acceptance criteria | PAC-PAY-004, PAC-PAY-007, PAC-PAY-020 |
| 25 | Unresolved dependencies | — (VF-17 resolved by RD-G09) |

### SCR-CUS-022 — Filter sheet

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Filter and sort product lists |
| 2 | User and permissions | Any user |
| 3 | Layout regions | Top bar (CMP-APPBAR) → content → sticky action bar (CMP-STICKY) when a primary action exists; sheets for secondary tasks |
| 4 | Content hierarchy | Title and state → CMP-BTN, CMP-CHECK, CMP-RANGE, CMP-SHEET, CMP-TOAST → actions |
| 5 | Primary action | Apply |
| 6 | Secondary actions | Reset |
| 7–8 | Form fields and validation | Price range min ≤ max (P1) |
| 9 | Required data | Categories, attributes |
| 10 | Business constraints | P0: category and availability; P1: price, attributes, sorting |
| 11 | Navigation | Entry: Listing; search. Related: SCR-CUS-003, SCR-CUS-004 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Apply' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column; 360 CSS px target; sticky actions above the safe area (Telegram safe-area behavior to be validated) |
| 20 | Accessibility | Components' accessibility rules (CMP-BTN, CMP-CHECK, CMP-RANGE, CMP-SHEET…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-SHOP-006, FR-SHOP-018 |
| 23 | Workflows | WF-05 |
| 24 | Acceptance criteria | PAC-SHOP-003 |
| 25 | Unresolved dependencies | — |

## PROMPT-014B.1 revision: store information and order request checkout

- **Implemented**: the store information card shows the return choice in one sentence, the delivery methods ("Delivery by app · Delivery by the store") with "The store confirms the delivery fee for your order before you pay", and the pickup location. Delivery fees are never listed.
- **Design (ordering milestone)**: checkout as in [CUSTOMER_SHOPPING_WORKFLOW](../02-workflows/CUSTOMER_SHOPPING_WORKFLOW.md#prompt-014b1-revision-order-request-checkout-design-ordering-milestone) and [implementation record §7](../05-implementation-planning/PROMPT_014B1_IMPLEMENTATION_RECORD.md#7-customer-checkout-design): method choice after the cart, "Delivery fee: to be confirmed", "Confirm order request", a waiting screen, then "Accept final amount" with a 2-hour countdown.

## PROMPT-014B.3 revision (Checkpoint P, design only)

- Quote screen: amount, version, and "Accept by {time}" in Cambodia time from the server; a revised quote replaces the old one with a visible "Updated" note; accepting an outdated quote shows "The store updated this quote" and the new one (RD-P02, RD-P05).
- One reminder before expiry (timing open, OI-088); after expiry: "This quote expired. Nothing is due."
- Order details after completion: "Return or exchange until {date and time}" from the recorded completion time (RD-P04).
- Storefront wording today says "within 7 days of receiving your order"; the approved start is order completion (OI-090). *Corrected in PROMPT-015 (RD-Q04).*

## PROMPT-015 revision: storefront and cart (implemented)

Screens CM-02, CM-04, CM-05 and CM-13 are built (navigation in [PRV-012B §2a](../06-product-revision/NAV_CUSTOMER_MINI_APP.md)). Real-device behaviour is not verified (PDV2-021 §6.4g).

| Screen | Content | States |
|---|---|---|
| CM-02 Store home | Store card (logo or initial placeholder, banner, name, attribution, description, link to store information); "Ordering opens soon" note (or the paused note); search (names, debounced, at most 100 characters); category chips, then subcategory chips; availability chips (All products / In stock); two-column product grid (three from 540 px) with photo or placeholder, name (two lines), price or "From {lowest}", availability (In stock, "{n} available" when the store shows exact quantities, or Sold out); "Show more products" (20 per page). | Loading skeleton; "No products yet"; "No products found" with Clear filters; error with Try again (also on reconnect). |
| CM-04 Product | Photos with Previous / Next and "Photo n of m" (the selected option's photos first; placeholder without photos); name, price or "From"; availability; description; option groups as radio chips (sold-out values shown struck through and disabled, combinations that do not exist disabled); quantity stepper limited by stock, the line maximum (99) and what is already in the cart; Add to cart with the line amount. | Guest: "Open the store in Telegram to shop". Paused store: adding is off. Not found: "This product is not available". Added: confirmation with View cart. Refusals explained (not enough stock, no longer available, cart full, session ended). |
| CM-05 Cart | One cart per store. Lines with photo, name (link to the product), option label, "{price} each", line amount, stepper, Remove. Notices per line: price changed (old → new, OK), fewer available (Change to n), no longer available (not counted). Summary: "Products (n items)" subtotal, "Delivery: Confirmed by the store", "This is not the final amount"; Checkout disabled with "Sending orders is not available yet"; Empty cart with a confirmation dialog. | Guest explanation; loading; empty cart with Browse products; error with Try again; one change at a time. |
| CM-13 Store information | Return choice, delivery methods with the per-order fee sentence, pickup location, Telegram contact, disclosures; TeleCart shopping rules as expandable sections, labelled "Test text, not yet approved" until legal approval. | Policies error with Try again. |

Wording follows RD-Q04 ("within 7 days after your order is completed").

## PROMPT-016A revision: checkout, order request and My orders (implemented)

Screens implemented: Checkout (method cards, pickup location, contact, delivery details, payment preference, review, "Confirm order request"), Order request (status, next steps, deadline, items, details, cancel dialog) and My orders (list with Show more). The bottom bar has a third tab, My orders. Labels: "Order requested", "Awaiting seller confirmation", "Seller will confirm" (delivery fee), "Expired", "Cancelled". Delivery never shows a total; pickup shows "No delivery fee" and a total. Unsaved checkout details are kept for the session. English and provisional Khmer (OI-055).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial draft. |
| 1.1.0 | 2026-12-17 | TASK-005 | Checkpoint G reconciliation: SCR-CUS-014, 015, 016, 018, 021. |
| 1.2.0 | 2026-12-22 | TASK-014B.1 | Store information shows methods and return choice without fees (implemented); order request checkout design. |
| 1.3.0 | 2026-12-23 | TASK-014B.3 | Checkpoint P: quote versions, expiry, reminder, return window display. |
| 1.4.0 | 2026-12-23 | PROMPT-015 | Storefront and cart screens CM-02, CM-04, CM-05, CM-13 as implemented; OI-090 wording corrected. |
| 1.5.0 | 2026-12-24 | PROMPT-016A | Checkout, order request and My orders screens as implemented. |
