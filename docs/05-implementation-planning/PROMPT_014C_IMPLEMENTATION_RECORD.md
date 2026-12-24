# PROMPT-014C Implementation Record — Seller Mini App Products, Categories and Stock

| Attribute | Value |
|---|---|
| Document ID | IMP-023 |
| Version | 1.0.1 |
| Status | Draft — implemented and automatically verified; not accepted by the owner |
| Last updated | 2026-12-23 |
| Milestone | PROMPT-014C — Telegram-first product, category and inventory management |
| Baseline | `114eed6` (CI run 51227756222 passed) |
| Related documents | [PDV2-021 Seller Mini App Readiness](../07-product-design-v2/SELLER_MINI_APP_READINESS.md), [IMP-020](PROMPT_014B1_IMPLEMENTATION_RECORD.md), [IMP-022](PROMPT_014B3_DECISION_FINALIZATION_RECORD.md), [IM3 record](IM3_IMPLEMENTATION_RECORD.md), [Navigation PRV-012A](../06-product-revision/NAV_SELLER_MINI_APP.md), [Risks](../00-discovery/RISKS_AND_ASSUMPTIONS.md) |

Evidence categories used throughout: **Implemented** (code in the repository), **Automated** (a test run in this milestone, with its result), **Owner-observed** (reported by the product owner; not independently reproduced), **Deferred** (a manual check not yet executed), **Blocked** (waits on OI-076), **Future** (a later release).

## 1. Owner-reported PROMPT-014B.1 results (§3)

Recorded as the owner reported them on 2026-12-23, on one Telegram client (the client and version were not stated). These are owner observations, not independent verification and not cross-device acceptance. The owner's labels are kept; the mapping to the PDV2-021 §6.4d checks is ours.

| Owner label | Result | PDV2-021 §6.4d check |
|---|---|---|
| A.1 Return preferences | 6 of 6 passed | A5 |
| A.2 Policy acknowledgment | 9 of 9 passed | A4 |
| A.3 Seller disclosures | 7 of 7 passed | A6 |
| A.4 Khmer language support | 10 of 10 passed | A3 (and the Khmer part of D1) |
| A.5 Legal publication protection UI | 6 of 6 passed | A8 (screen only; E1–E2 server side remain deferred) |
| B.1 Store pickup | 8 of 8 passed | B1 |
| **Total** | **46 owner-reported functional checks** | |

Not reported and therefore **deferred**: A1, A2 and A7 (not reported separately, not inferred from A.2), B2–B7, C1–C6, D2–D6, the non-Khmer part of D1, E1–E2, and every Android and second-client result. **PROMPT-014B.1 remains partially accepted. OI-076 remains open** (no photo session has been held). The consolidated list of every deferred manual check is PDV2-021 §6.4f.

## 2. Implementation audit (§4)

| Capability | Before PROMPT-014C | Done in PROMPT-014C |
|---|---|---|
| Products: list, search, filters, cursor pages (FR-CAT-001…) | Implemented and reusable (IM3, website); **inaccessible from the Mini App** (gateway closed, no screens) | Reused; screens SM-06; gateway opened per route |
| Quick product with Add to store / Save draft (D-14, PR-03) | Implemented (multipart, optional photo); no client method | JSON form added (no photo possible); client method; screen SM-07 |
| Product editing with versions (If-Match, 412 VERSION_CONFLICT) | Implemented and reusable | Reused; screen SM-08 |
| Lifecycle: draft, add, hide, show again, archive (PR-05) | Implemented and reusable | Reused; confirmation dialog for archive |
| Draft deletion (drafts without history) | Implemented | **Not exposed** in Telegram (archive is the only removal; retention unchanged) |
| Categories and one subcategory level | Implemented and reusable | Reused; screen SM-16 |
| Category visibility | **Not supported** by the backend or requirements | Not added (no requirement) |
| Variants from templates, one SKU each, price overrides (D-15) | Implemented (atomic configuration); no client method | Client method; screen SM-09; combination logic shared with the website through `@telecart/api-client` |
| Automatic and manual SKU | Implemented (server generates; manual code per SKU) | Reused; manual code in the option dialog |
| Inventory list, adjustments, history (FR-INV-010…013) | Implemented and reusable | Reused; screens SM-10 to SM-12 |
| Bulk stock, per-SKU thresholds (FR-INV-014 partial, FR-INV-019) | API only (OI-074) | **Deferred by PR-04** (R1.1); gateway keeps them closed |
| Telegram low-stock alerts (FR-INV-015) | Event recorded, not delivered (OI-071) | **Deferred by PR-04** (R1.1) |
| Existing product photos (view) | Implemented (authorized media route, already allowlisted) | Shown through the seller credential; placeholder otherwise |
| New photos, reordering, deletion | Implemented on the website | **Blocked by OI-076** in Telegram (§6) |

No database migration was needed.

## 3. What was built

### 3.1 Backend

- `POST /seller/stores/{storeId}/quick-products` now also accepts `application/json` (`QuickProductWrite`). It shares the multipart operation's code path, idempotency scope and fingerprint (`photoSha256` is always empty), so it cannot carry a photo. The multipart form is unchanged for the website.
- New integration test `SellerAppCatalogIntegrationTest` (4 tests, Telegram-registered seller sessions, real PostgreSQL): JSON quick products (add, draft, replay, key reused with other content, missing price, missing key, invalid intent); option configuration and stock movements; **one key applies a stock change once under 6 parallel requests**, and **6 parallel removals never take stock below zero**; another seller's store, products, categories and stock are unreachable.

### 3.2 API client (`@telecart/api-client`)

- `quickProduct` and `configureVariants` (If-Match plus Idempotency-Key).
- `adjustStock` now reuses its Idempotency-Key when the same request is retried after an unanswered attempt. Before, a retry after a lost answer could apply a stock change twice; the website benefits too.
- Variant combination logic moved from the website into the shared package (the website re-exports it), so both clients generate the same combinations and limits.

### 3.3 Seller Mini App screens

| Screen | Route | Contents |
|---|---|---|
| SM-06 Products | `/products` | Search (server), status chips (All, In store, Drafts, Hidden, Archived), category and stock filters, 20 per page with "Show more", thumbnail or placeholder, price or price range, stock, status badge (moderation shown as "Hidden by TeleCart") |
| SM-07 Add product | `/products/new` | Name, price, quantity; "has options" switch; category, description and other-language name behind "More details"; **Add to store** and **Save draft**; photo note (OI-076) |
| SM-08 Product | `/products/:id` | Visibility actions with an archive confirmation; details form with version conflict handling and unsaved-change protection; options list with price override, SKU code and availability; stock link; existing photos read-only |
| SM-09 Options | `/products/:id/options` | Template or custom attributes (up to 3), only new combinations, price and stock per combination, limit check, saved in one step |
| SM-10/11 Stock | `/stock` | On hand, reserved and available in plain words; availability chips; change dialog: New stock arrived, Sold outside TeleCart, Damaged, Lost, I counted my stock; preview; refuses going below reserved |
| SM-12 Stock history | `/stock/history` | Insert-only ledger, newest first, paged |
| SM-16 Categories | `/store/categories` | Create, subcategory, rename (both languages), remove when empty |

Navigation: tabs Home, Products, Stock and Store when the seller has a store (NAV_SELLER_MINI_APP §1, four at most); Account moves to Telegram's settings button, Home and the Store list. The Store tab is kept from PROMPT-014B; when Orders is built one tab must go (OI-091). Telegram's back button goes one level up. All new strings in English and Khmer (Khmer provisional, OI-055). Visibility labels follow PR-05: Hide from store, Show again, Archive permanently.

### 3.4 Gateway (`infrastructure/telegram/seller.Caddyfile`)

Opened, each with an exact path pattern and method, JSON bodies only for writes (`Content-Type: application/json`), 1 KB body limit for reads and deletion, 64 KB for writes:

| Method | Paths under `/api/v1/seller/stores/{uuid}/` |
|---|---|
| GET | `categories`, `products`, `products/{uuid}`, `inventory`, `inventory/movements` |
| POST | `categories`, `products`, `quick-products`, `inventory/adjustments`, `products/{uuid}/status-transitions`, `products/{uuid}/variants`, `products/{uuid}/variant-configuration` |
| PATCH | `categories/{uuid}`, `products/{uuid}`, `products/{uuid}/variants/{uuid}` |
| DELETE | `categories/{uuid}` |

Still closed (404 from the gateway, no correlation id): every image route (upload, reorder, delete, list), product deletion, bulk adjustments, low-stock settings, PUT on products and categories, variant deletion, and **any multipart body** on the opened paths. The backend still authorizes every request (seller realm, store ownership, object-level checks).

## 4. Inventory integrity

| Invariant | Where enforced | Evidence |
|---|---|---|
| available = on hand − reserved | Server balance | IM3 tests; Mini App shows server values only |
| Never negative; never below reserved | Server, row locks in ascending order (409 ADJUSTMENT_BELOW_RESERVED) | `oneKeyAppliesAStockChangeOnce…` (6 parallel removals of 3 from 14: 4 applied, 2 left); Mini App also warns before sending |
| Count made on an outdated number refused | `expectedVersion` on counted stock (412) | Mini App unit test (count sends `expectedVersion`) |
| Every change recorded | Insert-only movement ledger | Journey test reads history |
| Duplicate request applied once | Idempotency-Key, reused on retry | Backend parallel test; api-client unit test |
| Store isolation | Store-scoped queries | `anotherSellersStore…` and the two-seller journey test |

Customer reservations are not implemented here (ordering milestone).

## 5. Seller website consistency (§14)

One backend serves both clients; no business rule is duplicated in the Mini App. The journey test links a website seller to Telegram, creates a product in the app and reads it on the website, then changes price, category and stock on the website and reads them in the app (§7, test 9).

## 6. Photos and OI-076 (§13)

**Available in Telegram:** existing photos are shown, fetched with the seller credential from the authorized media route (only `…/stores/{uuid}/media/{uuid}`, only JPEG, PNG or WebP); otherwise a branded placeholder. Products, drafts, options and stock work without any photo; product eligibility needs no photo (CatalogReadiness: active, not held, an active option priced above zero).

**Blocked until OI-076 passes on real devices:** choosing a photo from the library, camera capture, file selection, the photo in quick products (multipart), adding photos to a product, reordering, deleting, linking photos to options, store logo and banner, KHQR image, ownership evidence. No upload route was opened; the website keeps its upload screens with the existing checks (type sniffed from the bytes, size limit 10 MB, dimension guard, re-encoding that drops metadata). Malware scanning is still not in place (OI-064).

**Proposed follow-up milestone (PROMPT-014D, not authorized):** after the PDV2-021 §6.3b sheet passes on iOS, Android and Desktop — open `POST …/products/{uuid}/images` and the multipart quick product in the gateway with a 10 MB limit and multipart only for those two paths; add a picker with cancel and permission-refused states, upload progress and retry; keep server validation unchanged; add tests for oversize, wrong type and interrupted uploads; then reordering and deletion. Logo, banner, KHQR and evidence uploads stay separate.

## 7. Automated verification

All runs local on 2026-12-23 in the isolated QA environments; no development or seller-test data was used. Counts are exact. First-run failures are kept even when a rerun passed.

| Check | Command | Result |
|---|---|---|
| Backend (JUnit, Testcontainers, PostgreSQL 18) | `./mvnw -B clean verify` | **229 passed, 0 failed, 0 errors, 0 skipped** (225 before plus 4 in `SellerAppCatalogIntegrationTest`). First targeted run of the new class: 1 of 4 failed, a **test defect** (it expected a missing price to save a draft; the server correctly answers 422 VALIDATION_FAILED); test corrected to price 0 and an explicit missing-price assertion added |
| Frontend unit (Vitest) | `pnpm vitest run` | **397 passed** in 33 files (Mini App 37, of which 11 new in `catalog.test.tsx`; api-client 10, including the new retry test) |
| Type check, lint, format | `pnpm -r typecheck`, `pnpm lint`, `pnpm format:check` | Pass (lint: 0 errors, 0 warnings after moving helpers out of component files) |
| API contract and generated types | `pnpm contract:validate`, `contract:check-types` | Valid; 225 operations, 225 catalog rows, 94 implemented; types current |
| Production builds and bundle separation | `pnpm build`, `pnpm check:bundles` | Pass; no seller code in the customer build or the reverse. Seller Mini App bundle 583 KB (170 KB gzip), above Vite's 500 KB advisory |
| Real backend, Chromium: catalog suite | `scripts/qa.sh catalog` | **17 passed, 0 failed, 3 skipped** (mobile copies of the desktop-only journeys); journeys 1–11 passed on the first run |
| Real backend, Chromium: customer and gateway suite | `scripts/qa.sh customer` | **46 passed, 0 failed, 20 skipped** by design; rerun after adding catalog method, traversal and size cases: 46 passed |
| Stubbed visual, accessibility, overflow, focus and nine-viewport sweep (Chromium) | `scripts/qa.sh visual` | First run **344 passed, 6 failed, 314 skipped** (1.1 h). **2 product defects** in new screens, fixed: (a) at 320 px in Khmer the "Archive permanently" button wrapped to two lines (53 px against 44 px) — visibility buttons now full width and the provisional Khmer label shortened; (b) product rows reported "no focus indicator" — the shared list row draws its ring on `::after`, which the check did not read; the check now also reads `::after` (it still requires a visible ring). **4 infrastructure failures** (timeouts on unchanged screens: one test took 32.3 min against a 30 s limit): the macOS power log shows the computer asleep on battery during the run; all 4 passed on rerun and the two stock-dialog tests passed 10 of 10 repetitions. Later long runs used `caffeinate -i` |
| Linux screenshots (Playwright container, CI method) | `TELECART_VISUAL_SNAPSHOTS=1` | First comparison 39 passed, 4 failed — Home (3 variants) and Account changed by the new tabs and the Categories link; every difference inspected and intended. 9 new catalog screens added and each inspected; two visual issues found and fixed before adoption (option groups used the browser's default fieldset border; products without a photo showed an empty box instead of the placeholder icon). Final: **52 passed, 0 failed**; 4 baselines updated, 9 added |
| Firefox and WebKit, stubbed | `frontend/e2e/cross-browser/run.sh stub` | **638 passed, 0 failed, 302 skipped** by design (940 tests), first run |
| Firefox and WebKit, real backend | `frontend/e2e/cross-browser/run.sh real` | Setup 46 passed; desktop **71 passed, 1 failed, 4 skipped**; phone **22 passed, 2 skipped**. The failure: Firefox, `stores.spec.ts` (website store setup, unchanged in this milestone), Payments stayed "Loading…". The Playwright trace shows two requests sent by Firefox that never got an answer; the new proxy log shows **neither reached the preview proxy** (nothing for that store after the previous answered request). This narrows the recorded Firefox stall (PROMPT-013.2, 014B, 014B.1) to the hop between Firefox and the local preview server, before any TeleCart code. Rerun of `stores.spec.ts` on Firefox, three repetitions: **9 passed, 0 failed, 3 skipped** by design. The first-run failure stays recorded; the stall itself is not fixed (cause between the browser and the preview server not yet determined) |
| Secret scan | `gitleaks` on every staged diff | gitleaks 8.30.1 (CI image) on each of the five staged commits: **no leaks found**; no personal e-mail address in the diffs |
| Dependency audit and OSV | `pnpm audit`; CycloneDX SBOM + `osv-scanner` v2.8.0 | **No known vulnerabilities**; OSV **no issues** (453 frontend, 108 backend packages). Spring Boot 4.2.1 and Tomcat 11.0.30 unchanged; no suppression or scanner configuration added |
| CI | GitHub Actions on the final pushed commit | **Passed** on `f71a129` (run 51317144666): backend, frontend, API contract, security and end-to-end jobs passed; the responsive sweep was skipped as on every push (nightly or manual only). Recorded in PROMPT-015 from the public run result |

Not run: real Telegram clients (all device checks pending, PDV2-021 §6.4e); a manual website check against the same database (P17).

## 8. Known limitations and open issues

- OI-076 (photos), OI-055 (Khmer review), OI-019 (legal gate), OI-064 (no malware scanning), OI-071 and OI-074 (alerts, bulk stock and thresholds, R1.1), OI-079, OI-080 (independent security review), OI-087 to OI-090: unchanged.
- Category visibility is not supported and was not added.
- Tab count once Orders is built (OI-091).
- Draft deletion is not offered in Telegram; archive is the only removal there.
- Real-device checks for the new screens: PDV2-021 §6.4e, all pending.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-23 | PROMPT-014C | Initial record. |
| 1.0.1 | 2026-12-23 | PROMPT-015 | CI result of the final PROMPT-014C commit recorded (run 51317144666 passed). |
