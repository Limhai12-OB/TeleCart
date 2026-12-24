# TeleCart — PROMPT-015 Implementation Record (Customer storefront and cart)

| Attribute | Value |
|---|---|
| Document ID | IMP-024 |
| Version | 1.0.1 |
| Status | Draft — implemented and automatically verified; not accepted |
| Last updated | 2026-12-24 |
| Baseline | `f71a129` (CI run 51317144666 passed) |
| Branch | `feat/prompt-015-customer-storefront-cart` |
| Related documents | [Customer Mini App UX §PROMPT-015](../03-product-design/CUSTOMER_MINI_APP_UX_SPECIFICATION.md), [PRV-012B §2a](../06-product-revision/NAV_CUSTOMER_MINI_APP.md), [Shopping workflow](../02-workflows/CUSTOMER_SHOPPING_WORKFLOW.md), [RTM §9.8](../01-requirements/REQUIREMENTS_TRACEABILITY_MATRIX.md), [Decision register Checkpoint Q](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md), [PDV2-021 §6.4g](../07-product-design-v2/SELLER_MINI_APP_READINESS.md) |

## 1. Scope and outcome

Customers can open a seller's store in the customer Mini App, browse and search its products, choose options, and keep a cart for that store across sessions. Ordering, quotes, payment and fulfilment are **not** built (PROMPT-016). Nothing in this record is accepted by the owner, and nothing was tested on a real Telegram client.

Not built, as instructed: Telegram photo uploads (OI-076), order submission, reservations from carts, quotes, payments, KHQR automation, delivery integrations, returns processing, seller Orders navigation, administrator policy approval, marketplace browsing, deployment.

## 2. Owner decisions recorded (Checkpoint Q)

| Decision | Resolves | Recorded in | Implemented now |
|---|---|---|---|
| RD-Q01 quote windows `min(version + 2 h, version 1 + 4 h)` | OI-087 | RDR Checkpoint Q, FR-ORDER-023/024 (refined), workflow | No (ordering milestone) |
| RD-Q02 one reminder 30 minutes before expiry; edge case open | OI-088 | RDR, FR-ORDER-024 (refined), OI-092 | No |
| RD-Q03 return deadline: end of the seventh Cambodia calendar day after completion, with examples | OI-089 | RDR, FR-RET-020 (refined) | No (returns milestone); legal review open |
| RD-Q04 return wording "after the order is completed" | OI-090 | RDR, FR-POL-003 | **Yes** (§3) |
| RD-Q05 seller tabs Home, Products, Orders, Stock | OI-091 | RDR, PRV-012A, IA V2 | No (current tabs kept until Orders) |

The seller confirmation deadline (24 h) ends when quote version 1 is issued; the quote windows start there, so the longest stock hold becomes seller deadline + 4 h + payment deadline. New open issue OI-092: a revision issued with less than 30 minutes left has no reminder slot (recommendation: no separate reminder; the revision message states the expiry).

## 3. OI-090 wording correction

| Place | Before | After |
|---|---|---|
| Seller website (`seller-dashboard/src/locales-014b1.ts`), English and Khmer, 4 strings | "…within 7 days of receiving the order" | "…within 7 days after the order is completed" / "…បន្ទាប់ពីការបញ្ជាទិញបានបញ្ចប់" |
| Seller Mini App (`seller-miniapp/src/locales-014b1.ts`), 4 strings | same | same |
| Customer Mini App (`customer-miniapp/src/locales.ts`), 4 strings | "…of receiving your order" | "…after your order is completed" / "…បន្ទាប់ពីការបញ្ជាទិញរបស់អ្នកបានបញ្ចប់" |
| Unit test expectation (`App.test.tsx`) | old sentence | new sentence |

No backend text, contract text or seeded policy mentioned "receiving". Stored policy versions keep only the choice code (`RETURNS_7_DAYS`, …), so no historical record was rewritten. Khmer stays provisional (OI-055); the content is not legally approved (OI-019).

## 4. Implementation audit (before changes)

| Capability | Classification before PROMPT-015 | Result |
|---|---|---|
| Store resolution by slug, retired-slug redirect, visibility (published, paused) | Implemented and reusable (`PublicStoreService`) | Reused; `shop(slug)` added for the cart |
| Public store page and policies | Implemented (one page) | Split into store home and store information |
| Public catalog API (categories, products, product) | Contract only (operations designed, not implemented) | Implemented (`StorefrontCatalog`, `PublicCatalogController`) |
| Product images for customers | Implemented (public media derivatives) | Reused (`ProductMediaService.publicImages`) |
| Stock display settings (exact or state, hide sold out) | Implemented for sellers (`inventory_settings`) | Exposed read-only through `SkuInventory.display` |
| Cart module | Package placeholder; tables designed (TD-011) | Implemented (migration, service, controller, housekeeping) |
| Customer identity (Telegram, server-validated, bearer in memory) | Implemented (IM1) | Reused; cart requires actor type CUSTOMER |
| Customer gateway | Implemented with exact routes | Extended with exact catalog and cart routes |
| API client | Public store and policies only | Catalog and cart methods added |
| Discounts | Deferred (FR-PRICE-009, R1.1) | Not applied: the regular price is shown |
| Price filters, advanced sorting | Deferred (FR-SHOP-018, P1) | Refused with 422 |

## 5. What was built

### Backend

- `V202612230001__customer_cart.sql`: `cart` and `cart_item` as designed, plus `cart_item.seen_unit_price` (for the price-change notice) and an index on `(store_id, variant_id)`; standard tenant RLS (FORCE), grants to the application role only. Forward-only, no data movement.
- `GET /api/v1/public/stores/{slug}/categories | /products | /products/{productId}`: published or paused stores only; ACTIVE, not moderation-hidden products and active SKUs only; no cost price, SKU code, stock numbers (unless the store shows exact quantities), audit data or seller identifiers; `Cache-Control: no-cache`. Search on names (1–100 characters), category filter including subcategories, in-stock filter, newest-first or price order, 1–50 per page with an opaque cursor.
- `GET|DELETE /api/v1/customer/stores/{slug}/cart`, `PUT|DELETE /api/v1/customer/stores/{slug}/cart/items/{skuId}`: customer bearer only (seller and administrator sessions refused); the customer comes from the session, never from the request. Quantities are absolute (1–99, 0 removes), at most 100 lines; a store that is not published refuses additions (409 `STORE_NOT_ACCEPTING_ORDERS`); stock is checked but never reserved; the cart row is locked while a line changes, so parallel requests leave one consistent cart. Every read revalidates price, stock and visibility and returns notices (`PRICE_CHANGED`, `INSUFFICIENT_STOCK`, `NOT_PURCHASABLE`, `STORE_NOT_ACCEPTING_ORDERS`); the subtotal counts purchasable lines only, in exact decimals and the store currency. `Cache-Control: no-store`.
- `CartHousekeeping` deletes carts unused for 90 days (OI-008, provisional).

### Customer Mini App

- Routes `/s/{slug}` (CM-02), `/s/{slug}/p/{productId}` (CM-04), `/s/{slug}/cart` (CM-05), `/s/{slug}/info` (CM-13); CM-03 for unreadable stores; Store · Cart bar with the item count. Screens as described in the [UX specification](../03-product-design/CUSTOMER_MINI_APP_UX_SPECIFICATION.md).
- Results of a previous store, filter or attempt are never shown under a new one (results carry the key they were loaded for); a store change drops its cart.
- Telegram: native back button one level up (the product returns to the filtered list), bottom button for Add to cart with an in-page fallback, Telegram's own button colours (the seller-only colour helper is not used, which the bundle separation check enforces), haptics.

## 6. Verification

Results are filled in at the end of the milestone (§6.1). First-run failures are recorded even when a rerun passed.

### 6.1 Results

| Check | Command | Result |
|---|---|---|
| Backend, new tests | `./mvnw test -Dtest=StorefrontAndCartIntegrationTest` (Testcontainers PostgreSQL) | Run 1: 9 failures (test defects); run 2: 2 failures and 1 error (two test defects, product defect D1); run 3: **9 passed** |
| Backend, full suite | `scripts/qa.sh backend` | Run 1: 238 run, **1 error** (`ModularityTest`, D10); run 2: **238 passed, 0 failed, 0 skipped** |
| Frontend unit | `pnpm test` | First customer runs: 6 old App tests failed (mocks), 3 storefront tests failed (D2, D3, one test defect); final: **34 files, 408 passed** (customer Mini App 29) |
| Typecheck, lint, format | `pnpm typecheck`, `pnpm lint`, `pnpm format:check` | First customer lint: 7 errors (React hook rules), fixed; final: clean |
| Production builds and separation | `pnpm build`, `pnpm check:bundles` | First `check:bundles` failed (D4); final: pass |
| Contract | `pnpm contract:validate`, `pnpm contract:check-types` | 226 operations, 101 implemented (7 new); generated types up to date |
| Gateway config | `caddy validate` | Valid |
| Real backend, Chromium (customer suite with storefront and gateway) | `scripts/qa.sh customer` | Run 1: 46 passed, 7 failed (fixture SQL without schema; oversized-body check without a session); run 2: 49 passed, 4 failed (D5, D6); run 3: stopped at the build (unit test type error); run 4: 4 failed (two test defects); run 5: **53 passed, 0 failed, 21 skipped** |
| Visual and accessibility (stubbed) | `scripts/qa.sh visual`, then `scripts/qa.sh a11y` | Visual run 1: 362 passed, **3 failed** (D7); a11y reruns: 1 failed (D8), 1 failed (D9), then **146 passed, 0 failed, 146 skipped** |
| Linux screenshots (Playwright container, CI method) | `TELECART_VISUAL_SNAPSHOTS=1` | Compare: 49 passed, 9 failed — 3 intended changes (storefront home light and dark; Khmer seller policies after OI-090) and 6 new screens; all 9 inspected and adopted. Rechecked after D11 and D12: **58 passed, 0 failed** |
| Firefox and WebKit, stubbed | `frontend/e2e/cross-browser/run.sh stub` | 976 tests: 659 passed, **3 failed**, 314 skipped — D12 (two projects) and one WebKit phone layout check on the seller stock screen (44 px against 43 px), which this milestone did not touch. Targeted rerun: **5 passed** (D12 fixed; the seller check passed unchanged: intermittent, cause not determined) |
| Firefox and WebKit, real backend | `frontend/e2e/cross-browser/run.sh real` | Run 1 stopped in its Chromium customer phase: 2 failed (D11). Run 2: Chromium customer 53 passed; desktop 72 passed; phone 21 passed, **1 failed** (WebKit phone seller sign-up stayed on "Loading…" after a 201 answer; all 421 API requests in the proxy log were answered, the known Firefox/WebKit stall pattern); sensitive 15 passed. Targeted rerun ×3: **3 passed**. The failure stays recorded; cause not determined |
| Frontend dependency audit | `pnpm audit` | No known vulnerabilities |
| Known vulnerabilities | OSV-Scanner 2.8.0 on the backend SBOM (108 packages) and the lockfile (453) | **No issues**; SBOM confirms Spring Boot 4.2.1 and Tomcat 11.0.30 |
| Secret scan | gitleaks 8.30.1 on each staged commit | No leaks found |
| CI | GitHub Actions on the final pushed commit `180f92a` | Run 51492253214: **passed** — backend, frontend, API contract, end-to-end and security jobs passed; the responsive sweep was skipped (it runs nightly or on request). Recorded in PROMPT-016A |

**Not covered by Firefox and WebKit against the real backend:** the new storefront journeys. Their fixture publishes a synthetic store through the database client, which the cross-browser container does not have; they ran against the real backend in Chromium only. The storefront screens are covered in Firefox and WebKit by the stubbed layout, zoom, focus and interaction checks.

### 6.2 Defects found and fixed during the milestone

| # | Found by | Kind | Description | Fix | Regression evidence |
|---|---|---|---|---|---|
| D1 | Backend integration test, run 2 | Product | Newest-first order returned the oldest of two products created at the same time | Ties broken by id, descending | `StorefrontAndCartIntegrationTest` |
| D2 | Unit test, first run | Product | A quick second tap after a fast reply added the item again | One-second pause after a successful add | `shop.test.tsx` (double tap keeps quantity 2) |
| D3 | Unit test, first run | Accessibility | The clear-cart dialog's close button had the same name as "Keep items" | Close button named "Close" | `shop.test.tsx` |
| D4 | `check:bundles`, first run | Product (bundle separation) | The product page imported the Seller Mini App's button colour helper | Removed; Telegram colours used | `check:bundles` pass |
| D5 | Real-backend browser test, run 2 | Product | A search typed right after changing the category restored the old category (the delayed update used the parameters of an older render) | Updates start from the newest address | New unit regression test; confirmed failing on the old code |
| D6 | Real-backend browser test, run 2 | Product | Add to cart was blocked in every published store: the store's "sending orders not available" flag was read as "paused". The unit fixture had the flag the other way, which hid the defect | Adding depends on the published status and the cart's own flag; fixture corrected to match the backend | Unit fixture now uses the backend's answer; real-backend journeys |
| D7 | Visual accessibility suite (axe), run 1 | Accessibility (WCAG 2.5.3) | The cart tab's spoken name ("Cart, 6 items") did not contain its visible text (badge and word) | The visible word names the link; the count is added as screen-reader-only text | Axe accessibility rerun; unit test checks the name "Cart, 2 items" |
| D8 | Accessibility rerun after D7 (dark Khmer variant, which run 1 never reached) | Accessibility (WCAG 2.5.3) | The Khmer name of each Remove button ("ដក {name} ចេញ") split the visible word "ដកចេញ" around the product name | Name reads "ដកចេញ {name}" (Khmer provisional, OI-055) | Axe accessibility rerun |
| D9 | Accessibility rerun after D8 (dark theme) | Accessibility (contrast) | A cart line that is no longer available faded its text to 60 %, below the contrast minimum | Only the picture fades; the notice explains the state | Axe accessibility rerun |
| D10 | Full backend suite, run 1 (module rules) | Architecture declaration | The cart module's allowed dependencies (declared in IM0) used named-interface patterns (`catalog :: *`), which do not match modules without named interfaces, so the module rule refused cart → catalog | Base-module names, as the other modules declare them; the approved direction (TD-006 §1) is unchanged | `ModularityTest` in the full suite |
| D11 | Real-backend run (Chromium customer phase of the cross-browser runner), after D7 | Accessibility (spoken name) | The screen-reader-only count after "Cart" was announced as "Cart , 1 item" in Chromium (the browser adds a space around the hidden element; the unit test environment does not) | The count reads "(1 item)" with the separating space outside the hidden text: "Cart (1 item)" everywhere | Unit test and real-backend journeys check "Cart (n items)" |
| D12 | Firefox and WebKit stubbed run, 200 % and 400 % zoom | Accessibility check (cut-off text) | Two-line product names ended with an ellipsis drawn by line clamping, but the page did not declare it, so the check reported cut-off text | Ellipsis declared; truncation intended (full name is the link name and the product heading) | Targeted rerun in Firefox and WebKit desktop; Linux screenshots unchanged |

Test and fixture defects (no product change): missing reason note on stock changes; validation status 422 not 400; closed store fixture without `closed_at`; filter chips are pressed buttons, not radios; back link exists only inside Telegram without a native back button; SQL fixture without the `telecart` schema; oversized-body check without a session (the backend refuses unauthenticated requests before reading the body; the check now signs in first); a TypeScript error in a new unit test stopped one QA run at the build step.

### 6.3 Bundle size

| App | Main bundle | Gzip |
|---|---|---|
| Customer Mini App | 407.6 KB | 127.4 KB |
| Seller Mini App | 583.7 KB | 171.6 KB |

The Seller Mini App exceeds Vite's 500 KB advisory. Source analysis of its bundle: React DOM (about 620 KB of source), React Router (about 366 KB) and i18next (about 96 KB) are shared with the customer app; the seller app's own code (about 268 KB) and the QR code library (about 71 KB) make the difference. Recommendation for a later seller milestone: load the catalog and stock screens and the QR library on demand. Not changed here (seller scope). No representative device or network measurement was made, so no performance target is claimed.

## 7. Limitations

- No real-device result: PDV2-021 §6.4g S1–S15 pending on iOS, Android and Desktop; needs an authorized published synthetic store and a customer Mini App session.
- Publication stays gated (OI-019). Automated published-store journeys use a test-only database fixture on the throwaway QA or CI database; publication is not opened by any code path.
- The backend has no rate limit on public catalog reads and cart changes beyond the gateway's body limit (the same as the existing public store read); recorded for the independent security review (OI-080).
- Search covers product names only; no relevance ranking; no discounts (R1.1).
- Khmer strings are provisional (OI-055); synthetic platform policies are labelled as test text.

## 8. Background process and environment status

Recorded at the end of the milestone from an actual check, in the completion report; summary:

- Started and finished by the agent: QA runs (`scripts/qa.sh` customer, visual, a11y, backend), Linux screenshot runs, Firefox and WebKit stubbed and real-backend runs; each removed its own containers.
- Not started: development stack, seller test environment (stopped, volumes kept), tunnels, test-bot messaging.
- Untouched: `laravel-postgres` (another project).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-23 | PROMPT-015 | Initial record. |
| 1.0.1 | 2026-12-24 | PROMPT-016A | CI result for `180f92a` recorded (§6.1). |
