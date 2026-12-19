# TeleCart — Figma Design Brief (for PROMPT-012)

| Attribute | Value |
|---|---|
| Document ID | PRV-017 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review. **No Figma work started in TASK-011.** |
| Last updated | 2026-12-19 |
| Task | TASK-011 (PROMPT-011, Batch L) |
| Inputs | [IA V2](INFORMATION_ARCHITECTURE_V2.md), the four navigation specifications, [Journey specification](SIMPLIFIED_USER_JOURNEY_SPECIFICATION.md), [Terminology guide](CONTENT_AND_TERMINOLOGY_GUIDE.md), [Design System V2 requirements](DESIGN_SYSTEM_V2_REQUIREMENTS.md), [UI/UX audit](UI_UX_AUDIT_REPORT.md), [UX issue register](UX_ISSUE_REGISTER.md), [Telegram feasibility](TELEGRAM_FEASIBILITY_REPORT.md) |

## 1. Goal

Design the Release 1.0 seller experience inside Telegram so that a small Cambodian seller can **create a store, add products, share the link and start selling — all inside Telegram**, and verify it with a clickable prototype before any implementation.

## 2. Users and context

- Store owners selling clothes, crafts, food and cosmetics through Telegram chats and channels; phone-first (Android majority assumed, not measured), often one-handed, variable network.
- Bilingual Khmer/English; many sellers prefer Khmer. Design Khmer-first and check English.
- Customers arrive from a shared link inside Telegram and expect a quick, chat-like purchase.

## 3. Deliverables (Figma)

| # | Deliverable | Detail |
|---|---|---|
| 1 | Foundations | Tokens mapped from V1 + Telegram theme mapping (DS2-02, §4 of DS V2); light and dark; Khmer and English type |
| 2 | Components | The Add list of DS V2 §3 and refined V1 components, with variants and states |
| 3 | Seller Mini App screens | SM-01 to SM-20 (NAV_SELLER_MINI_APP) at 360 × 800 and 390 × 844, light and dark, Khmer and English for key screens |
| 4 | Customer Mini App screens | CM-01 to CM-13 at 390 × 844 |
| 5 | Seller website | Home, Products (list + detail), Stock, Store settings at 1440 × 900 |
| 6 | Administrator | Product moderation, business profile review (masked), legal approval records at 1440 × 900 |
| 7 | Prototypes | Flows F1–F7 of the journey specification, clickable |
| 8 | Annotations | Telegram button usage per screen, empty/loading/error states, content keys |

## 4. Priorities

1. F3 Add a simple product and F4 variable product (largest effort today: 11 and 21 interactions).
2. F1/F2 Start selling and guided setup (25 interactions across 9 screens today).
3. F5 Stock and the Stock tab.
4. F7 Share sheet and Home.
5. F6 Orders (structure only until the order milestone details are approved).

## 5. Constraints

- Follow the approved decisions: Add to store / Save as draft (RD-L03); Show in store, Hide from store, Show again, Archive permanently (RD-L05); recovery email before publication; payment details need password (RD-L01).
- Keep brand name, mark, colours and fonts; any change of identity needs owner approval.
- Use Telegram's header, back button, bottom button and settings button; do not draw custom headers in the Mini Apps.
- Photo picking: design for standard picker + camera, but include the failure/retry state and a fallback path until OI-076 is closed on real devices.
- Never show internal identifiers or system terms (terminology guide).
- Accessibility AA in both themes; 44 px targets.
- No P2 features (staff, billing, branded bots, marketplace).

## 6. Low-fidelity wireframes (starting point)

```
SM-03 Home (390)                SM-07 Add product            SM-10 Stock
┌──────────────────────┐        ┌──────────────────────┐     ┌──────────────────────┐
│ Sokha Crafts ▾   ⚙︎    │        │ Add product           │     │ Stock      🔍         │
│ ● Live  · t.me/…     │        │ ┌────┐ ┌────┐         │     │ Cotton T-shirt        │
│──────────────────────│        │ │ +📷│ │    │         │     │  S / Black   [–] 15 [+]│
│ Next steps 4/6       │        │ └────┘ └────┘         │     │  S / White   [–]  0 [+]│
│ ○ Add a pickup place │        │ Name ______________   │     │  M / Black   [–]  3 [+]│
│ ○ Return policy      │        │ Price $ ___________   │     │ Krama Scarf  [–] 25 [+]│
│──────────────────────│        │ Stock  [–] 0 [+]      │     │                       │
│ New orders        2 ›│        │ ▸ More details        │     │                       │
│ Sales today   $36.00 │        │ ☐ This product has    │     │                       │
│ Last 7 days  $210.00 │        │   options (size…)     │     │                       │
│──────────────────────│        │                       │     │                       │
│ Home Products Stock Orders│   │ [ Save as draft ]     │     │ Home Products Stock … │
│ (     Share store      )│     │ (   Add to store   )  │     │                       │
└──────────────────────┘        └──────────────────────┘     └──────────────────────┘
```

## 7. Review and acceptance

- Owner review of the prototype; moderated sessions with 5 pilot sellers on their own phones inside Telegram; record interaction counts and active time against NFR-USE-007 to NFR-USE-011.
- Native Khmer review of all copy (RD-K07).
- Sign-off produces the approved screens that implementation stages 5–8 of the roadmap build against.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-19 | TASK-011 | Initial brief. |
