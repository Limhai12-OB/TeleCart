# TeleCart — Customer Mini App Navigation Specification

| Attribute | Value |
|---|---|
| Document ID | PRV-012B |
| Version | 1.2.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-24 |
| Task | TASK-011 (PROMPT-011, Batch G) |
| Related | [IA V2](INFORMATION_ARCHITECTURE_V2.md) §4, ADR-033 |

## 1. Shell

| Element | Specification |
|---|---|
| Header | Telegram header; store logo and name as the first content row on the store home only |
| Back | Telegram `BackButton` below the store home |
| Primary action | `BottomButton`: Add to cart (product), Checkout (cart), Place order (review), Upload payment proof (order awaiting payment) |
| Bottom bar | Store · Cart (with count) · My orders — only inside a store context |
| Theme | Telegram theme; store accent colour not used for text contrast |

## 2. Screens

| ID | Screen | Primary action |
|---|---|---|
| CM-01 | Opened without a store (main Mini App without parameter) | — "Open a store link from a seller to start shopping"; My orders |
| CM-02 | Store home (search, categories, products grid) | — |
| CM-03 | Store unavailable (unpublished, suspended, unknown) | — clear message, no technical detail |
| CM-04 | Product (photos, price, options, availability) | Add to cart |
| CM-05 | Cart | Checkout |
| CM-06 | Checkout: delivery or pickup | Continue |
| CM-07 | Checkout: contact (phone via `requestContact` or typed) | Continue |
| CM-08 | Checkout: payment method | Continue |
| CM-09 | Review and place order | Place order |
| CM-10 | Order placed / payment instructions | Upload payment proof or Done |
| CM-11 | My orders | — |
| CM-12 | Order | Contextual |
| CM-13 | Store information (policies, contact, business details) | — |

## 2a. As implemented (PROMPT-015)

| Element | Implemented behaviour |
|---|---|
| Routes | `/` CM-01; `/s/{slug}` CM-02; `/s/{slug}/p/{productId}` CM-04; `/s/{slug}/cart` CM-05; `/s/{slug}/info` CM-13. CM-03 replaces any store route when the store is not readable. A retired slug redirects to the current one. |
| Bottom bar | **Store · Cart (count)** inside a store. "My orders" is not shown until ordering exists (no unfinished destination). |
| Back | One level up: product → the list it was opened from, with its search and filters (kept in the address); cart and store information → store home; store home → CM-01. Only an address of the same store is accepted as the way back. Telegram `BackButton` when the client has it, otherwise an in-page Back link. |
| Primary action | Product: Add to cart (`BottomButton` when available, otherwise an in-page button; Telegram's own button colours). Cart: Checkout is shown **disabled** with "Sending orders is not available yet" (PROMPT-016). |
| Guests | Browse only; Add to cart and the cart explain that the store must be opened from Telegram. |

## 3. Rules

1. Checkout in ≤ 4 steps for a returning customer with saved details (NFR-USE-011).
2. Prices always show the currency; no converted prices in R1.0 (FR-PRICE-005 deferred).
3. Unavailable options are shown disabled with the reason ("Sold out").
4. Never show seller-side states or internal identifiers.

## 2b. As implemented (PROMPT-016A)

Routes added: `/s/{slug}/checkout`, `/s/{slug}/orders`, `/s/{slug}/orders/{reference}`. Bottom bar: Store · Cart · My orders. Back: checkout returns to the cart, an order to My orders. Guests see "Open this store from Telegram" instead of orders. The Account destination is still not built.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-19 | TASK-011 | Initial specification. |
| 1.1.0 | 2026-12-23 | PROMPT-015 | §2a records the implemented storefront and cart shell (routes, Store · Cart bar, back behaviour, guest rule, disabled checkout). |
| 1.2.0 | 2026-12-24 | PROMPT-016A | §2b checkout and My orders routes and tab. |
