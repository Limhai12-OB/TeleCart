# TeleCart — Screen Inventory and Coverage Matrix

| Attribute | Value |
|---|---|
| Document ID | PRV-018 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-19 |
| Task | TASK-011 (PROMPT-011, Batch B) |
| Related | [Screenshot evidence index](SCREENSHOT_EVIDENCE_INDEX.md), [UI/UX audit](UI_UX_AUDIT_REPORT.md) |

## 1. Capture method

`scripts/dev.sh qa audit` (isolated Compose project `telecart-qa`, synthetic accounts, random per-run secrets, no owner data) runs `frontend/e2e/audit/audit.spec.ts`: scripted journeys J01–J14 create the data, then each route is captured full-page in 15 variants — 9 viewports (320×568, 360×800, 390×844, 430×932, 768×1024, 1024×768, 1280×800, 1440×900, 1920×1080) in light/English, plus 390×844 and 1440×900 in dark/English, light/Khmer and dark/Khmer — and checked with axe (WCAG 2.0/2.1 A/AA + best practice) at 390 and 1440 in English, light and dark (132 runs). Result of the run on 2026-12-19: 3 tests passed in 15.4 minutes; 495 route screenshots (33 routes × 15 variants) plus 6 journey screenshots; isolated environment removed afterwards. Browser: Chromium (Playwright 1.66). Not inside a Telegram client (see §4).

Coverage legend: **C** captured and inspected visually (sample), **A** captured, automated checks only, **S** state reached through a scripted step, **U** unverified (not reachable or not built).

## 2. Inventory

| # | App | Screen | Route | Data/state | 9 viewports | Dark | Khmer | Axe | Visual inspection |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Seller | Overview | `/` | Verified seller, 2 stores | A | A | C (390) | A | C (320, 390 km) |
| 2 | Seller | Verification | `/verification` | Approved application | A | A | A | A | A |
| 3 | Seller | Account security | `/settings/security` | Recovery email unverified (note a) | A | A | A | A | C (320) |
| 4 | Seller | Stores | `/stores` | 2 stores | A | A | A | A | A |
| 5 | Seller | Store profile | `/stores/:id` | Published store with logo | A | A | A | A | C (1440) |
| 6 | Seller | Payments | `…/payments` | Cash on pickup | A | A | A | A | A |
| 7 | Seller | Delivery and pickup | `…/delivery` | Pickup | A | A | A | A | A |
| 8 | Seller | Policies | `…/policies` | Published policy version | A | A | A | A | A |
| 9 | Seller | Products | `…/products` | 2 products (simple, variable) | A | A | A | A | C (320) |
| 10 | Seller | New product | `…/products/new` | Empty form | A | A | A | A | C (320) |
| 11 | Seller | Variable product | `…/products/:id` | 6 variants, images | A | A | A | A | C (320, 390) |
| 12 | Seller | Simple product | `…/products/:id` | Image, price, stock | A | A | A | A | A |
| 13 | Seller | Categories | `…/categories` | 1 category | A | A | A | A | A |
| 14 | Seller | Inventory | `…/inventory` | 7 SKUs, low and out of stock | A | A | A | A | C (320) |
| 15 | Seller | Adjust stock dialog | `…/inventory` + Adjust | Dialog open (S) | A | A | A | A | A |
| 16 | Seller | Stock history | `…/inventory/history` | Movements | A | A | A | A | A |
| 17 | Seller | Disclosures | `…/disclosures` | Complete | A | A | A | A | A |
| 18 | Seller | Publication | `…/publication` | Published (legal gate reset after J12, note c) | A | C (390) | A | A | C (390 dark) |
| 19 | Seller | Orders (planned) | `/orders` | Not built | A | A | A | A | A |
| 20 | Seller | Empty store products | `/stores/:id2/products` | No products | A | A | A | A | A |
| 21 | Seller (signed out) | Sign in | `/` | — | A | A | A | A | A |
| 22 | Seller (signed out) | Register | `/register` | — | A | A | A | A | A |
| 23 | Seller (signed out) | Forgot password | `/forgot-password` | — | A | A | A | A | A |
| 24 | Seller (signed out) | Reset password | `/reset-password#token=…` | Synthetic token | A | A | A | A | A |
| 25 | Admin | Overview | `/` | Enrolled administrator (TOTP) | A | A | A | A | C (1440) |
| 26 | Admin | Verification queue | `/verification` | Approved application | A | A | A | A | C (1440, 390) |
| 27 | Admin | Sellers | `/sellers` | — | A | A | A | A | A |
| 28 | Admin | Stores | `/stores` | — | A | A | A | A | C (1440) |
| 29 | Admin | Payment reviews | `/payment-reviews` | Empty | A | A | A | A | A |
| 30 | Admin | Security | `/security` | — | A | A | A | A | A |
| 31 | Customer | Home (signed in) | `/` | Validated synthetic initData | A | A | A | A | C (390) |
| 32 | Customer | Published store | `/s/:slug` | 2 products | A | A | A | A | C (390) |
| 33 | Customer | Unknown store | `/s/no-such-audit-store` | — | A | A | A | A | C (390) |

Notes: (a) the journey harness skipped the "Confirm email" tap in the run that produced these screenshots (fixed in the harness); (b) the dialog step matches the English and Khmer button names and opened in every variant (0 step errors); (c) the harness sets the legal gate only for J12 and resets it afterwards, so the published store shows 9 of 10 checklist items.

## 3. Screens not captured (unverified)

| Screen | Reason |
|---|---|
| Admin sign-in, MFA, enrolment | Covered by the visual baselines (`e2e/visual`) from TASK-009.1; not repeated |
| Seller lock screen, verify-email page | Transitional; reached in J01 only |
| Product image gallery states (upload progress, failure) | Not reachable deterministically |
| Customer product detail, cart, checkout, orders | **Not built** (order milestone) |
| Seller orders, payments review, notifications | **Not built** |
| Everything inside real Telegram clients (Android, iOS, Desktop) | Not executed; owner checklist in the Telegram feasibility report |
| Seller Mini App | Does not exist yet (approved direction, ADR-033) |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-19 | TASK-011 | Initial inventory. |
