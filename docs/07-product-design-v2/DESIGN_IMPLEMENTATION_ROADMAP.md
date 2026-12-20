# TeleCart — Design Implementation Roadmap (proposal for PROMPT-013)

| Attribute | Value |
|---|---|
| Document ID | PDV2-019 |
| Version | 1.1.0 |
| Status | Steps 1, 2 and 4 implemented under PROMPT-013 and **awaiting owner acceptance**; step 3 partial; steps 5 to 11 not started |
| Last updated | 2026-12-20 |
| Task | TASK-012.2 |
| Aligned with | [Implementation roadmap stages 6–13](../06-product-revision/REVISED_IMPLEMENTATION_ROADMAP.md) (RD-L08) |

## 1. Recommended sequence

| Step | Content | Roadmap stage | Depends on | Exit criteria |
|---|---|---|---|---|
| 1 | **Tokens V2** in `tokens.css` (values and new tokens); review every visual baseline difference | 6 | Checkpoint B | All suites green; reviewed baseline update committed separately |
| 2 | **Core components**: Button, TextField, FieldGroup, ListRow, ChipGroup, SegmentedControl, Stepper, Switch, BottomSheet, ActionSheet, Toast, OfflineBanner, EmptyState, Skeleton row, Tag vocabulary | 6 | 1 | Component stories in 4 themes at 320, 390, 1440; axe clean |
| 3 | **Telegram bindings** in `packages/telegram` (main, secondary and settings buttons, safe areas, header colour, contact, share) with web fallbacks. Run the OI-076 device checklist on Android, iOS and Desktop with a test bot | 6–7 | 2; owner-approved test bot | Device results recorded; fallbacks confirmed |
| 4 | **Seller website refactor**: Sidebar, Store settings list, one-page product editor, Stock table, Account | 6 | 2 | Old tabs removed; journeys J03–J12 still pass |
| 5 | **Seller Mini App shell and session** (PR-01): Welcome, link, verification, Home (setup state), guided setup, publish, share | 7 | 3; seller Telegram session API | F1, F2, F7 prototypes reproduced; interaction counts measured |
| 6 | **Seller products and stock in the Mini App**: products, quick add, options grid, product actions, stock, history | 7 | 5; quick-add and compound option APIs | F3, F4, F5 measured against NFR-USE targets |
| 7 | **Customer storefront**: store home, search, categories, product details | 8 | Public catalogue API | C1–C5 |
| 8 | **Cart and checkout** | 9 | 7; order submission (OI-019 gate unchanged) | C6–C7; idempotency and reservation tests |
| 9 | **Orders, payments, cancellation and refunds** on all seller surfaces and the customer app | 10–11 | 8 | F6, C8–C10; BR-D rules tested |
| 10 | **Administrator minimum operations**: overview queues, product moderation list, masked business profile, legal records, audit history | 13 | APIs for FR-ADMIN-020 to 022 | MFA, reason and audit on every action |
| 11 | **Native Khmer review and usability sessions** with 5 pilot sellers inside Telegram | 14 | 5–9 | RD-K07; measured results recorded, not claimed |

Steps 1–4 use only existing backend functionality. Steps 5 onwards need the backend work listed in PDV2-018 §7.2.

### Progress (TASK-013, 2026-12-20)

| Step | State |
|---|---|
| 1 Tokens | Implemented and verified |
| 2 Core components | Implemented for every screen that exists. Commerce components wait for the screens that use them |
| 3 Telegram bindings | Implemented and unit-tested. Contact and share not started; the device checklist (OI-076) was **not executed** |
| 4 Seller website | Implemented and verified. Partial against SW-03 (see [PDV2-020](DESIGN_SYSTEM_V2_IMPLEMENTATION_RECORD.md) §3) |
| 5 to 11 | Not started; each needs an explicit owner instruction |

## 2. Optional visual enhancements (not blockers)

These can be done after implementation and real use, unless usability testing shows they affect usability, accessibility or security:

- Replace synthetic illustrations with commissioned or seller-permitted photography (DD-09).
- Animated tab-pill and sheet transitions beyond the specified basics.
- Store accent colours for customer storefronts (never for text).
- Website dark-mode polish for dense tables.
- Illustrated empty states.
- Figma reconstruction of the library, if the owner chooses DD-04 (a) or (b).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | TASK-012.2 | Initial proposal. |
| 1.1.0 | 2026-12-20 | TASK-013 | Progress of steps 1 to 4 recorded. |
