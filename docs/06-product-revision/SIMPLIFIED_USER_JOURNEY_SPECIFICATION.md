# TeleCart — Simplified User Journey Specification

| Attribute | Value |
|---|---|
| Document ID | PRV-013 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review (input to Figma, PROMPT-012) |
| Last updated | 2026-12-19 |
| Task | TASK-011 (PROMPT-011, Batches D and H) |
| Supersedes | [Simplified Journeys](SIMPLIFIED_JOURNEYS.md) (PRV-005, proposal) |
| Related | [IA V2](INFORMATION_ARCHITECTURE_V2.md), [Seller Mini App navigation](NAV_SELLER_MINI_APP.md), [UI/UX audit](UI_UX_AUDIT_REPORT.md), RD-L03, RD-L05, RD-L08 |

## 1. Method and evidence

The **current** journeys were executed end to end against the running IM3 seller dashboard with synthetic data (isolated QA infrastructure, `scripts/dev.sh qa audit`, 2026-12-19). A harness counted each tap, text input, selection and upload, and each screen change. Telegram actions (bot `/start`, contact sharing) were simulated with signed webhook updates and are counted separately. Counts are **interactions**, not time: active time was **not measured** (automation is not a human; no usability sessions were held). The **proposed** counts are design estimates for the V2 flows in §3, to be validated in Figma prototypes and moderated sessions.

Raw data: `frontend/qa-reports/audit/journeys.json` (generated, not committed); summary below.

## 2. Current versus proposed

| # | Journey | Current: app interactions (taps + inputs + selects + uploads) | Current screens | Telegram actions | Proposed interactions (estimate) | Change |
|---|---|---|---|---|---|---|
| J01 | Become a seller (account + recovery email) | 6 (2 + 3 + 0 + 0, plus 1 confirm tap — see note a) | 2 + email | 0 | 2 (Start selling, accept terms); recovery email moved to setup (3) | Account inside Telegram |
| J02 | Verify (Telegram + phone + submit) | 4 | 1 | 3 | 2 (Share phone, confirm in Telegram) | −50 %; Telegram verified automatically (FR-ONB-011) |
| J03 | Create a store | 4 (1 + 2 + 1) | 2 | 0 | 2 (name; link suggested; Continue) | −50 % |
| J04 | Prepare for publication (profile, logo, cash, pickup, returns, business profile, disclosures) | 21 (12 + 8 + 0 + 1) | 7 | 0 | 13 (guided steps with defaults) | −38 % |
| J05 | Add a simple product (photo, name, price, stock, show) | 11 (7 + 3 + 0 + 1) | 4 + dialog | 0 | 6 (Add product, photo, name, price, stock, Add to store) | −45 % |
| J06 | Add a variable product (3 sizes × 2 colours, stock for 2 variants) | 21 (11 + 7 + 2 + 1) | 3 + dialog | 0 | 12 (options in one step; stock grid) | −43 %; each further variant: current +3, proposed +1 |
| J07 | Change a price | 3 | 2 | 0 | 3 | — |
| J08 | Update stock (new stock arrived) | 6 (3 + 2 + 1) | 2 | 0 | 3 (Stock tab, set quantity, Save) | −50 % |
| J09 | Create a category and assign a product | 7 (5 + 1 + 1) | 3 | 0 | 4 (create inside the product's category picker) | −43 % |
| J10 | Hide and show again | 2 | 1 | 0 | 2 | — |
| J11 | Archive permanently | 2 | 1 + dialog | 0 | 3 (menu, Archive permanently, confirm) | +1, intentional (advanced action, RD-L05) |
| J12 | Publish (all requirements met) | 1 | 1 | 0 | 1 | — |
| J13 | Share the store | 3 (copy link only; no share or QR exists) | 3 | 0 | 2 (Share → Share to Telegram) | −33 %; adds share and QR |
| J14 | Switch store | 1 | 1 | 0 | 2 (store name on Home → pick) | +1 (switcher leaves the header) |
| | **Total** | **92** | | **3** | **≈ 60** | **≈ −35 %** |

Notes: (a) The harness run did not press "Confirm email" (corrected in the harness afterwards); the code requires that tap, so J01 is 6. The screenshots captured after that run show the recovery email as "Not verified" for this reason. (b) The current store was published without a verified recovery email — consistent with the current implementation; the new FR-AUTH-023 will require it. (c) Current interactions exclude sign-in, store selection and scrolling; on phones the long forms add substantial scrolling (product editor 3,100 px simple and 5,956 px variable at 320 px wide).

## 3. Proposed flows (low fidelity)

Notation: `[ ]` screen, `( )` bottom button, `{ }` sheet, `→` tap.

### F1 — Start selling (J01, J02, J03)

```
Bot chat: "Manage my store" → [Welcome] (Start selling) → terms sheet {Accept}
→ [Your store: name] link suggested "sokha-crafts" (Continue)
→ [Home: next steps 1/6] … verification: (Share phone number) → Telegram contact dialog {Share}
```

### F2 — Guided setup (J04)

```
[Home: next steps] → [Logo] (Choose photo | Skip) → [Payments] toggles Cash on delivery / KHQR / Bank (Continue)
→ [Delivery or pickup] toggles + pickup address (Continue) → [Returns] choose a template (Continue)
→ [Business details] name, address (Continue) → [Recovery email] (Send link) → [Ready to publish] (Publish store)
```

Items waiting for TeleCart (review, legal approval) show "Waiting for TeleCart — usually within 1 business day"; no internal IDs.

### F3 — Add a simple product (J05; PR-03)

```
[Products] (Add product) → [Add product] photo tile → name → price → stock (default 0, stepper)
   "More details" (collapsed): description, category, second language, cost price, SKU code
(Add to store)  · secondary: (Save as draft)
```

If not eligible (for example no price), Add to store saves a draft and lists what is missing.

### F4 — Add a variable product (J06)

```
[Add product] photo, name, price → "This product has options" → {Option: Size} chips S M L → {Option: Colour} chips Black White
→ inline grid: 6 rows (S/Black … L/White) with stock steppers and optional price
(Add to store)
```

### F5 — Update stock (J08)

```
[Stock] search or scroll → row "Cotton T-shirt — S / Black  15" tap → {Set stock: 15 → 25, reason "New stock arrived" (default)} (Save)
```

### F6 — Orders (order milestone, R1.0)

```
Bot notification "New order #1042 — 2 items — $18.00" [Open order] → [Order] (Confirm order) → … (Mark as ready) → (Delivered)
Payment by KHQR/bank: [Order] proof image → (Payment received) | (Not received)
```

### F7 — Share (J13)

```
[Home] (Share store) → {Share to Telegram · Copy link · Show QR code}
```

## 4. Evaluation of the success metrics (RD-L08)

| Metric | Suggested target | Evaluation from this audit | Status |
|---|---|---|---|
| PM-01 Store setup (active) | < 5 minutes | Current: 25 interactions across 9 screens (J03 + J04) plus scrolling; proposed 15 in one guided flow. Time not measured | Plausible with V2; **unverified** |
| PM-02 Simple product | < 30 seconds after the first | Current 11 interactions on 4 screens plus a dialog; proposed 6 on one screen. Typing a name and price plus taking a photo is the floor | Plausible only with F3; **unverified** — measure in sessions |
| PM-03 Publish and share | ≤ 3 taps; sharing 2–3 | Publish 1 tap (current and proposed); share: current 3 taps to copy only, proposed 2 | Meets target with V2 |
| PM-04 Setup inside Telegram | ≥ 80 % | Current: 0 % possible (no Seller Mini App) | Depends on Seller Mini App |
| PM-05 Onboarding completion | ≥ 60 % in 7 days | Not measurable before launch | Unverified |
| PM-06 Checkout | ≥ 70 %; < 2 minutes active | Checkout not built (order milestone) | Unverified |
| PM-07 Order processing | ≤ 1 min to accept | Orders not built | Unverified |
| PM-08 Seller satisfaction | ≥ 4.0 / 5 | Needs sessions | Unverified |
| PM-09 Customer satisfaction | ≥ 4.2 / 5 | Needs orders | Unverified |
| PM-10 Manual work reduced | ≥ 30 % | Needs pilot | Unverified |
| PM-11 Task success unaided | ≥ 85 % per core task | Needs sessions | Unverified |
| Stock update | < 15 seconds | Current 6 interactions on 2 screens; proposed 3 | Plausible with F5; unverified |
| All ordinary operations inside Telegram | 100 % | 0 % today | Requires the Seller Mini App (stage 5–8 of the roadmap) |

**Recommendation:** keep the suggested targets as **design targets** for the Figma prototype and confirm them as release targets only after moderated sessions with 5 pilot sellers (RR-L05).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-19 | TASK-011 | Initial specification with measured current interaction counts. |
