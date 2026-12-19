# TeleCart — Customer Mini App Navigation Specification

| Attribute | Value |
|---|---|
| Document ID | PRV-012B |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-19 |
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

## 3. Rules

1. Checkout in ≤ 4 steps for a returning customer with saved details (NFR-USE-011).
2. Prices always show the currency; no converted prices in R1.0 (FR-PRICE-005 deferred).
3. Unavailable options are shown disabled with the reason ("Sold out").
4. Never show seller-side states or internal identifiers.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-19 | TASK-011 | Initial specification. |
