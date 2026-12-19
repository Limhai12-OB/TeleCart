# TeleCart — UI/UX Audit Report

| Attribute | Value |
|---|---|
| Document ID | PRV-019 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-19 |
| Task | TASK-011 (PROMPT-011, Batches B–F) |
| Related | [UX issue register](UX_ISSUE_REGISTER.md) 1.0, [Screen inventory](SCREEN_INVENTORY_AND_COVERAGE_MATRIX.md), [Evidence index](SCREENSHOT_EVIDENCE_INDEX.md), [Journey specification](SIMPLIFIED_USER_JOURNEY_SPECIFICATION.md), [IA V2](INFORMATION_ARCHITECTURE_V2.md) |

## 1. Summary

The implemented IM0–IM3 screens are **functionally correct and technically accessible** (axe AA passes on the audited screens; see §6) but are **built for a desktop operator, not for a seller on a phone inside Telegram**. The main problems are structural, not cosmetic: nine store tabs, one long form per object, two-language fields everywhere, tables turned into tall cards on phones, technical vocabulary and internal identifiers, and no Telegram-native navigation. Visual inspection also found two concrete defects the automated checks did not catch: a **card header overlap at 320 px** (button over title, AUD-01) **Khmer link underlines crossing subscript consonants** (AUD-06), **US month/day/year dates in the Khmer interface** (AUD-22) and status badges without tone in the administrator lists (AUD-13). Two obsolete texts were found and fixed (QA-D07, QA-D08). The register holds 41 issues: 0 Critical, 12 High, 16 Medium, 10 Low, 3 not rated.

The approved direction (Seller Mini App, IA V2, Design System V2) addresses the structural problems; refactoring the current web screens is not recommended beyond the defects (stage 6 of the roadmap after Figma approval).

## 2. Scope and method

| Item | Detail |
|---|---|
| Applications | Seller web dashboard (20 signed-in + 4 signed-out routes), administrator dashboard (6 routes), customer Mini App (3 routes — the rest is not built) |
| Variants | 15 per route (9 viewports light/English; dark, Khmer and dark-Khmer at 390 and 1440) — 495 full-page screenshots (33 routes) plus 6 journey screenshots; run passed (3 tests, 15.4 minutes) |
| Data | Synthetic seller, 2 stores, simple and variable products with images, 7 SKUs in stock states, category, published store, approved verification; created by journeys J01–J14 |
| Checks | Visual inspection of a representative sample (§3), axe WCAG 2.0/2.1 A/AA + best practice at 390 and 1440 (English, light and dark), interaction counting (journeys) |
| Heuristics | Nielsen's 10, Telegram Mini App design guidance (official docs), WCAG 2.1 AA, Development Standards UI definition of done |
| Not covered | Real Telegram clients (feasibility report §5), screen readers (manual), moderated user sessions, checkout and orders (not built) |
| Evidence levels | **Confirmed** (seen in screenshots of this audit), **Owner-reported**, **Hypothesis**, **Unverified**, **Future** (concerns screens not built) |

## 3. Visual inspection sample

| Screen | Variants inspected | Findings |
|---|---|---|
| Seller overview | 320 light en; 390 light km | Obsolete notice (QA-D08); recovery-email item not done (harness note); Khmer underline (AUD-06) |
| Account security | 320 light en | Long single column of 4 cards; OK functionally |
| Products list | 320 light en | 4 filter selects + search push products below 1,000 px (UX-06); tabs take 4 rows (UX-01) |
| New product | 320 light en | Truncated type select (UX-11); two names and two descriptions (UX-03); no photo or stock at creation (AUD-02) |
| Variable product | 320, 390 light en | **Overlap at 320** (AUD-01); squeezed heading at 390; 5,956 px page at 320 (UX-02) |
| Inventory | 320 light en | Each SKU card ≈ 350 px (UX-07); "Low at 5" (UX-05); formula text |
| Store profile | 1440 light en | Duplicate "Products" (sidebar and tab) (AUD-03); "Soon" items (UX-10); hex colour text field (AUD-04) |
| Publication | 390 dark en | "OI-019" shown to sellers (UX-05); pause and close actions on the same page as the checklist (AUD-05) |
| Admin and customer | 1440 / 390 | §5 |

## 4. Seller findings by heuristic

| Heuristic | Main issues |
|---|---|
| Match with the real world | SKU, attribute, disclosures, movement, "Low at 5", OI-019, IM1 (UX-05, QA-D08) |
| Recognition rather than recall | Product creation hides images and stock until after saving (AUD-02); variants need attribute save then generation (UX-04) |
| Flexibility and efficiency | No quick stock change from the list (J08: 6 interactions); no share action (J13) |
| Aesthetic and minimalist design | Card nesting, borders, eyebrow + title + status + tabs (UX-08, UX-12) |
| Consistency and standards | Telegram standards not used (back, bottom button); sidebar + store tabs duplicate navigation (AUD-03) |
| Error prevention | Destructive store actions sit next to the setup checklist (AUD-05) |
| Help users recover | Errors are plain language (IM2 remediation) — kept |
| Visibility of system status | Good status badges; publication checklist clear apart from internal IDs |

## 5. Administrator and customer findings

| App | Inspected | Findings |
|---|---|---|
| Administrator | Overview, verification queue, stores (1440 light en); verification queue (390 light en) | Clear wording and audited actions; status badges without tone on stores (AUD-13); static overview without queues (AUD-14); two-row phone header (AUD-15); R1.0 screens missing (AUD-16, OI-070); obsolete notice (QA-D08, fixed) |
| Customer | Home, published store, unknown store (390 light en) | Identity card and custom header on every screen (AUD-17); language switch duplicates Telegram (AUD-18); products not listed — storefront milestone (AUD-19); clear unavailable-store message |

## 6. Accessibility (automated)

132 axe runs (33 routes × 390/1440 × light/dark, English): **0 WCAG 2.0/2.1 A or AA violations**. 24 runs report two *best-practice* rules (moderate): `region` — content outside landmarks on the 4 signed-out seller pages (AUD-20); `page-has-heading-one` — no level-1 heading on the planned Orders page and the unknown-store page (AUD-21). Details: `qa-reports/audit/axe.json` (generated) and the [evidence index](SCREENSHOT_EVIDENCE_INDEX.md) §3. Automated results do not replace manual screen-reader and keyboard testing, which remain open (Manual Verification Requirements).

## 7. Responsive and localization

| Topic | Result |
|---|---|
| 320 px | Overlap AUD-01; tabs 4 rows; header 3 rows; truncated selects; no horizontal scrolling |
| 360–430 px | Same structure; squeezed card headers with actions |
| 768–1024 px | Tablet: sidebar hidden, mobile header; tabs 2 rows |
| 1280–1920 px | Content max width keeps forms readable; tables usable; wide empty margins at 1920 |
| Dark | Readable; contrast passes axe; badge colours distinct |
| Khmer | Longer strings wrap more; underlines cross subscripts (AUD-06); dates in US format (AUD-22); Khmer strings provisional (UX-19) |

## 8. Recommendations

1. Do not polish the current seller web layout; design the Seller Mini App from IA V2 (Figma, PROMPT-012).
2. Fix now or in stage 6: AUD-01 (card header wrap, DS2-10), AUD-06 (underline offset / skip-ink for Khmer), AUD-22 (shared date formatter), AUD-13 (status tone), AUD-20/21 (landmarks, h1), remove internal IDs (UX-05).
3. Carry DS V2 requirements DS2-01 to DS2-18 into Figma.
4. Run moderated sessions on the Figma prototype; measure NFR-USE-007 to 011.
5. Execute the Telegram real-device checklist (OI-076) before designing the photo flow in detail.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-19 | TASK-011 | Initial audit report. |
