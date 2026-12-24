# TeleCart — Seller Mini App Navigation Specification

| Attribute | Value |
|---|---|
| Document ID | PRV-012A |
| Version | 1.2.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-24 |
| Task | TASK-011 (PROMPT-011, Batch G) |
| Related | [IA V2](INFORMATION_ARCHITECTURE_V2.md) §3, FR-STORE-025, FR-STORE-026, ADR-033 |

## 1. Shell

| Element | Specification |
|---|---|
| Header | Telegram's own header. Page title as the first line of content (one line, truncation with full text on focus). No in-app header row. |
| Back | Telegram `BackButton` on every screen below a tab root; hidden on tab roots. |
| Primary action | Telegram `BottomButton` (main) with the screen's one primary action; `SecondaryButton` for the alternative (for example Save as draft). |
| Bottom tabs | **Approved (RD-Q05, 2026-12-23):** Home, Products, Orders, Stock, in that order, once Orders is built; store settings (SM-15) are then reached from Home only. **Until Orders is built** the implemented tabs stay Home, Products, Stock and Store (the temporary Store tab added in PROMPT-014B). Icon + label, 4 items maximum. Hidden while the bottom button is shown in a form (forms are full-screen tasks). |
| Settings | Telegram `SettingsButton` → Account screen. |
| Store context | Store name and switcher at the top of Home only; all other screens are scoped to the selected store. |
| Theme | Telegram theme parameters; TeleCart accent for primary actions only. |
| Safe areas | `contentSafeAreaInset` and `safeAreaInset` respected; no content under the bottom button. |

## 2. Screens

| ID | Screen | Reached from | Primary action (bottom button) | Secondary |
|---|---|---|---|---|
| SM-01 | Welcome / create account | First open without a link | Start selling | Link my existing account |
| SM-02 | Link existing account | SM-01 | Link account | — |
| SM-03 | Home | Tab | Contextual: next setup step, or Share store when published | — |
| SM-04 | Guided setup step (name and link, logo, payments, delivery or pickup, returns, business details, recovery email) | Home next steps | Save and continue | Skip for now |
| SM-05 | Share store sheet | Home, Store | — (sheet: Share to Telegram, Copy link, Show QR code) | — |
| SM-06 | Products list | Tab | Add product | Filter sheet |
| SM-07 | Add product | SM-06 | Add to store | Save as draft |
| SM-08 | Product | SM-06 | Save changes (only when edited) | Visibility menu |
| SM-09 | Options and variants | SM-08 | Save options | — |
| SM-10 | Stock list | Tab | — (inline steppers per variant) | Search |
| SM-11 | Set stock (sheet) | SM-10, SM-08 | Save stock | Reason (optional, default "New stock arrived") |
| SM-12 | Stock history | SM-10 | — | — |
| SM-13 | Orders list | Tab | — | Status segments |
| SM-14 | Order | SM-13, notification | Next order action | Cancel order (menu) |
| SM-15 | Store settings list | Home header | — | — |
| SM-16 | Store setting detail (profile, payments, delivery, policies, business details, categories) | SM-15 | Save | — |
| SM-17 | Publish | Home, SM-15 | Publish store | — |
| SM-18 | Account | Settings button | — | — |
| SM-19 | Verification | Account, Home | Share phone number (`requestContact`) | — |
| SM-20 | Switch or create store | Home, Account | Create store | — |

## 3. Rules

1. Taps from Home to any ordinary task ≤ 2 (NFR-USE-010 for sharing: Home → Share → target = 2–3 taps).
2. Lists are single-column rows (image, name, one key value, chevron); no tables.
3. Filters live in a bottom sheet; the list shows active filter chips.
4. Destructive or permanent actions (Archive permanently, Cancel order, Unlink Telegram) are in an overflow menu with a confirmation sheet that states the consequence.
5. Payment-detail changes ask for the password first (FR-AUTH-025).
6. Waiting states that need nothing from the seller show "Waiting for TeleCart" with an expected time, never an internal ID.

## PROMPT-016A note: read-only order requests

Order requests are reached from a Home card ("n requests waiting for you") and open a read-only list and detail at `/orders`. The tabs stay Home, Products, Stock, Store; the Orders tab and the move of store settings under Home (RD-Q05) come with seller confirmation in PROMPT-016B.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-19 | TASK-011 | Initial specification. |
| 1.1.0 | 2026-12-23 | PROMPT-015 | Tab order Home, Products, Orders, Stock approved (RD-Q05, OI-091); store settings under Home when Orders exists; current tabs kept until then. |
| 1.2.0 | 2026-12-24 | PROMPT-016A | Read-only order requests from Home; tabs unchanged. |
