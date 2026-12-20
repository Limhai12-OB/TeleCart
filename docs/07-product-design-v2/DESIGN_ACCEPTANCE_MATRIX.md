# TeleCart — Design Acceptance Matrix

| Attribute | Value |
|---|---|
| Document ID | PDV2-017 |
| Version | 1.0.1 |
| Status | Historical design record. Checkpoint B approved (B-01). Implementation results: [PDV2-020 §4](DESIGN_SYSTEM_V2_IMPLEMENTATION_RECORD.md#4-ux-issue-resolution-matrix) |
| Last updated | 2026-12-20 |
| Task | TASK-012.2 (PROMPT-012 Batch M) |

**Design status** values: *Designed* (high-fidelity artboard exists), *Specified* (behaviour in PDV2-014/015, no artboard). **Review status:** every screen is *Owner review pending (Checkpoint B)*; Khmer copy additionally needs native review (RD-K07); nothing has been tested with sellers or inside Telegram clients. A design never marks an implementation defect as fixed: the "Fix" items in the UX register stay open until code changes and tests pass.

## 1. Screens

| Screen | Application | Journey | Related requirements | Related UX issues | Design status | Review status | Implementation dependency |
|---|---|---|---|---|---|---|---|
| SM-00 | Seller Mini App | F1 | PR-01, FR-AUTH (Telegram session) | — | Designed | Owner review pending | Missing — seller Telegram session (PR-01) |
| SM-01 | Seller Mini App | F1 / S1 | PR-01, PR-02, RD-L01 | UX-17 | Designed | Owner review pending | Missing — seller registration from Telegram (PR-01) |
| SM-02 | Seller Mini App | F1 / S1 | PR-01 explicit linking, FR-AUTH-024 | — | Designed | Owner review pending | Partial — link tokens exist (`/seller/telegram-link/*`); Mini App session missing |
| SM-03 | Seller Mini App | F7 / F2 | FR-STORE-023, NFR-USE-010 | UX-12, UX-17 | Designed | Owner review pending | Partial — checklist exists; home summary and orders missing |
| SM-04 | Seller Mini App | F2 / S2–S3 | FR-STORE-023, FR-STORE-025, RD-L01 | UX-01, UX-14, AUD-04 | Designed | Owner review pending | Ready — stores, slug, branding, payment and fulfillment settings, recovery email |
| SM-05 | Seller Mini App | F7 / S10 | FR-STORE-024, RD-L04 | AUD-09 | Designed | Owner review pending | Partial — link exists; Telegram share and QR are client-side; share API behaviour unverified |
| SM-06 | Seller Mini App | F3 / S7 | FR-CAT (list), DS2-03/04 | UX-06, UX-07 | Designed | Owner review pending | Ready — `GET …/products` (filter parameters to confirm) |
| SM-07 | Seller Mini App | F3 / S4–S5 | FR-CAT-020, PR-03, RD-L03 | UX-02, UX-03, AUD-02 | Designed | Owner review pending | Partial — create exists; photo and stock in the same step need quick add (FR-CAT-020) |
| SM-08 | Seller Mini App | S7 | RD-L05, BR-C018 | UX-02 | Designed | Owner review pending | Ready — `…/status-transitions` |
| SM-09 | Seller Mini App | F4 / S6 | FR-CAT-005 (simplified) | UX-04, AUD-01 | Designed | Owner review pending | Partial — variants exist; one-save option grid needs a compound request |
| SM-10 | Seller Mini App | F5 / S8 | FR-INV, BR-C017 | UX-07, UX-16 | Designed | Owner review pending | Ready — `…/inventory` |
| SM-11 | Seller Mini App | F5 / S8 | FR-INV adjustments with reason, BR-C017 | UX-16 | Designed | Owner review pending | Ready — `…/inventory/adjustments` |
| SM-12 | Seller Mini App | F5 | FR-INV movements | UX-07 | Designed | Owner review pending | Ready — `…/inventory/movements` |
| SM-13 | Seller Mini App | F6 / S11 | Order milestone (roadmap 10) | AUD-11 | Designed | Owner review pending | Missing — orders API (stage 10) |
| SM-14 | Seller Mini App | F6 / S11–S14 | BR-D009, BR-D013, BR-D019, BR-D021–D028, PR-06 | AUD-11 | Designed | Owner review pending | Missing — orders, payment verification, cancellation and refund recording (stages 10–11) |
| SM-15 | Seller Mini App | S3 | PRV-012A store settings list | UX-01, AUD-05 | Designed | Owner review pending | Ready — store endpoints |
| SM-16 | Seller Mini App | S3 | FR-AUTH-025 (password for payment details) | — | Designed | Owner review pending | Ready — `/seller/auth/reauthentication` |
| SM-17 | Seller Mini App | S9 | FR-STORE publication, FR-AUTH-023 | AUD-05, AUD-10 | Designed | Owner review pending | Partial — publication exists; recovery-email gate (FR-AUTH-023) not implemented |
| SM-18 | Seller Mini App | — | PR-01, FR-AUTH | UX-09 | Designed | Owner review pending | Ready — account, sessions, Telegram link |
| SM-19 | Seller Mini App | F1 | BR-B001, FR-SELLER verification | UX-18 | Designed | Owner review pending | Ready — `/seller/verification/*`; `requestContact` unverified on devices |
| SM-20 | Seller Mini App | — | Multi-store (owner-only) | AUD-03 | Designed | Owner review pending | Ready — `/seller/stores`, `/seller/quotas` |
| SM-21 | Seller Mini App | — | PR-04 basic sales summary | — | Designed | Owner review pending | Missing — sales summary query (stage 10) |
| CM-01 | Customer Mini App | C1 | PRV-012B | AUD-17 | Designed | Owner review pending | Ready — no data needed |
| CM-02 | Customer Mini App | C1–C3 | Storefront (roadmap 8) | AUD-17, AUD-19 | Designed | Owner review pending | Missing — public catalogue and search API (stage 8) |
| CM-03 | Customer Mini App | C1 | BR-B008, BR-B013 | — | Designed | Owner review pending | Ready — `GET /public/stores/{slug}` |
| CM-04 | Customer Mini App | C4–C5 | Storefront (roadmap 8) | — | Designed | Owner review pending | Missing — public product API (stage 8) |
| CM-05 | Customer Mini App | C6 | Cart (roadmap 9), BR-C004 | — | Designed | Owner review pending | Missing — cart (stage 9) |
| CM-06 | Customer Mini App | C7 | Checkout, PRV-012B | — | Designed | Owner review pending | Missing — checkout (stage 9) |
| CM-07 | Customer Mini App | C7 | Checkout contact, `requestContact` | — | Designed | Owner review pending | Missing — checkout (stage 9); `requestContact` unverified |
| CM-08 | Customer Mini App | C7–C8 | PR-06 (pay after acceptance) | — | Designed | Owner review pending | Missing — checkout (stage 9) |
| CM-09 | Customer Mini App | C7 | BR-D003, disclosures (OI-019 gate) | — | Designed | Owner review pending | Missing — order submission (stage 9) |
| CM-10 | Customer Mini App | C8–C9 | BR-D009, BR-D021, PR-06 | — | Designed | Owner review pending | Missing — payment instructions and evidence upload (stage 11) |
| CM-11 | Customer Mini App | C10 | Order tracking | — | Designed | Owner review pending | Missing — customer orders (stage 10) |
| CM-12 | Customer Mini App | C10 | BR-D021, BR-D022, BR-D013 | — | Designed | Owner review pending | Missing — order status, cancellation request (stages 10–11) |
| CM-13 | Customer Mini App | C1 | Store information, policies | — | Designed | Owner review pending | Ready — `GET /public/stores/{slug}`, `…/policies` |
| SW-01 | Seller website | — | PRV-012C | UX-15, AUD-03 | Designed | Owner review pending | Partial — orders and sales missing |
| SW-02 | Seller website | — | PRV-012C | UX-06, UX-15 | Designed | Owner review pending | Ready |
| SW-03 | Seller website | S7 | PRV-012C, RD-L05 | UX-02, UX-03 | Designed | Owner review pending | Ready — product, variants, images |
| SW-04 | Seller website | F5 | PRV-012C, RD-L04 (bulk stock R1.1) | UX-07 | Designed (per-row save) | Owner review pending | Ready — `…/inventory/adjustments` |
| SW-05 | Seller website | S11–S13 | PRV-012C | AUD-11 | Designed | Owner review pending | Missing — orders (stage 10) |
| SW-06 | Seller website | — | PR-04 | — | Designed | Owner review pending | Missing — sales summary (stage 10) |
| SW-07 | Seller website | S3 | PRV-012C §4 rule 2 | UX-01 | Designed | Owner review pending | Ready |
| SW-08 | Seller website | — | FR-AUTH | — | Designed | Owner review pending | Ready |
| AD-01 | Administrator | — | FR-ADMIN MFA | — | Designed | Owner review pending | Ready — `/admin/auth/*` |
| AD-02 | Administrator | — | PRV-012D overview with queues | AUD-14 | Designed | Owner review pending | Partial — queue counts need an aggregation endpoint |
| AD-03 | Administrator | — | RD-L07, BR-B008 | AUD-13 | Designed | Owner review pending | Ready — `/admin/stores`, lifecycle transitions |
| AD-04 | Administrator | — | FR-ADMIN-021 (masked business profile) | AUD-16 | Designed | Owner review pending | Missing — masked profile with reveal reason (stage 13) |
| AD-05 | Administrator | — | FR-ADMIN-020, OI-070 | AUD-16 | Designed | Owner review pending | Partial — moderation POST exists; report queue and listing missing |
| AD-06 | Administrator | — | PR-06, RD-L06 | — | Designed | Owner review pending | Partial — payment-configuration reviews exist; order payment disputes missing |
| AD-07 | Administrator | — | FR-ADMIN-022, PR-07, OI-072 | AUD-16 | Designed | Owner review pending | Missing — legal approval records (stage 13) |
| AD-08 | Administrator | — | Audit search (PR-07) | AUD-16 | Designed | Owner review pending | Missing — audit search API (records exist) |
| AD-09 | Administrator | — | FR-ADMIN MFA, sessions | — | Designed | Owner review pending | Partial — MFA and recovery codes exist; admin session list to confirm |
| AD-10 | Administrator | — | BR-B001 | — | Designed | Owner review pending | Ready — `/admin/verification-submissions` |
## 2. High-severity UX issues and their design resolution

| Issue | Severity | Design resolution | Where | Status after design |
|---|---|---|---|---|
| UX-01 Nine store tabs | High | Store settings list (Mini App) and settings list with form (website); bottom tabs | SM-15, SW-07 | Resolved in design; code unchanged |
| UX-02 Very long product editor | High | Quick add (photo, name, price, stock) with More details; one-page website editor | SM-07, SW-03 | Resolved in design |
| UX-03 Two languages side by side | High | Language-pair field (one visible, "+ Add Khmer") | Component library, SW-03 | Resolved in design |
| UX-04 Variants in three steps | High | Options switch, then option chips plus a price and stock grid in one save | SM-09, SW-03 | Resolved in design; needs compound API (PDV2-018) |
| UX-05 Technical terms and IDs | High | Terminology guide wording on every screen; no internal identifiers | All | Resolved in design; the ID removal in code ("Fix") stays open |
| UX-13 / AUD-01 Overlap at 320 px | High | Card-header wrapping rule (DS2-10); no card headers with actions in the new layouts; checked at 320 | SM-13-320, SM-07b-320 | **Fixed in code** (TASK-013, PDV2-020 §4) |
| UX-16 Desktop interactions on phones | High | Bottom sheets for stock, filters, actions, confirmations | SM-06b, SM-11, SM-08 | Resolved in design |
| UX-17 Too many steps | High | Journeys F1–F7 prototyped; interaction counts to be measured in usability sessions | PR-01 to PR-09 | Proposed; **not measured** |
| AUD-02 Product without photo and stock | High | Photo and stock in the add form | SM-07 | Resolved in design; needs FR-CAT-020 |
| AUD-09 No sharing beyond copy | High | Share sheet: Telegram chat, copy, QR | SM-05 | Resolved in design; Telegram share unverified |
| AUD-16 Missing admin R1.0 screens | High | Product moderation, masked business profile, legal records, audit history | AD-04, AD-05, AD-07, AD-08 | Designed; backend missing |
| AUD-11 Orders and checkout not built | — (future) | Full seller order handling and customer checkout and tracking | SM-13/14, CM-05–CM-12 | Designed; backend missing |

Medium and low issues covered by the design: UX-06, UX-07, UX-08, UX-09, UX-10, UX-11, UX-12, UX-14, UX-15, UX-18, UX-19 (layouts only), AUD-03, AUD-04, AUD-05, AUD-06, AUD-13, AUD-14, AUD-15 (admin is desktop-first), AUD-17, AUD-18, AUD-22 (date rule). Code defects AUD-20, AUD-21 and AUD-22 were fixed in TASK-013 (PDV2-020 §4).

## 3. Cross-cutting acceptance

| Area | Criterion | Design evidence | Result |
|---|---|---|---|
| Information Architecture V2 | Screen IDs and navigation match PRV-012A–D | Inventory uses the same IDs; no website-only feature | Pass (design) |
| Approved decisions | PR-01 Telegram sign-in and explicit linking · PR-02 separate apps · PR-03 Add to store / Save as draft · PR-05 Show / Hide / Show again / Archive permanently · PR-06 manual verification, no custody, payment after acceptance · PR-07 minimum admin with dual legal approval | SM-01/02, SM-07, SM-08/08b, SM-14b, CM-08/10, AD-07 | Pass (design) |
| Deviation | DD-07: no bottom button on tab roots (draft PRV-012A §2 puts Home's action there) | SM-03 | **Needs owner decision** |
| Accessibility | Contrast, targets, labels, status words, reduced motion | PDV2-016 §5 | Pass for checks performed; full audit pending implementation |
| Telegram constraints | Native header, Back, BottomButton, safe areas, fallbacks for unverified capabilities | PDV2-015 §3 | Designed; **device verification open (OI-076)** |
| Security | Password before payment changes; MFA and reason for admin changes; masked fields; no credentials requested; "screenshot is not proof"; idempotent primary buttons | SM-16, AD-04/05/07, SM-14b, CM-10 | Pass (design) |
| Privacy | Phone shared only with the store for the order; addresses masked in admin; synthetic data only | CM-07, AD-08 | Pass (design) |
| Release priorities | No P2 features (staff, billing, branded bots, marketplace, multi-store cart). Only the R1.0 basic sales summary. Bulk stock (R1.1) and CSV export (R2) were removed from SW-04, SW-06 and AD-08 during this task after checking RD-L04 (DD-11) | All | Pass |
| Legal safeguards | Disclosure gate (OI-019) unchanged; policy link at order placement; legal approvals only with a legal reference | CM-09, AD-07 | Pass (design) |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | TASK-012.2 | Initial matrix: 53 screens, high-severity issues, cross-cutting criteria. |
| 1.0.1 | 2026-12-20 | TASK-013.2 | Status after Checkpoint B; UX-13 and AUD-20 to 22 recorded as fixed. |
