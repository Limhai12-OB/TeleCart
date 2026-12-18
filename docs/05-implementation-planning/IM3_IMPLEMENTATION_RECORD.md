# TeleCart — IM3 Implementation Record (with IM2 closure)

| Attribute | Value |
|---|---|
| Document ID | IMP-009 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-18 |
| Task | TASK-009 (PROMPT-009) — IM2 closure, IM3 catalog, SKU and inventory |
| Related documents | [IM2 Remediation Record](IM2_REMEDIATION_RECORD.md), [Requirements Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) (RD-K03 to RD-K10), [Risks](../00-discovery/RISKS_AND_ASSUMPTIONS.md), [OpenAPI](../04-technical-design/contracts/telecart-api-v1.openapi.yaml), [Telegram Integration](../04-technical-design/TELEGRAM_INTEGRATION_ARCHITECTURE.md) §10.5–10.6 |

IM2 and IM3 are **not declared accepted**. Owner acceptance is the product owner's decision.

## 1. Scope delivered

| Batch | Delivered |
|---|---|
| A — IM2 closure | A1–A8 (see §8); webhook and BotFather Main Mini App procedures in TD-020 §10.5 |
| B — Business profile and disclosures | Private seller profile (RD-K03); store disclosures with computed completeness and a separate legal gate (RD-K04) |
| C/D — Catalog | Categories, attribute templates, simple and variable products (SM-03), SKUs, exact pricing, images, administrator moderation API |
| E — Inventory | Balances, append-only ledger, adjustments (single and bulk), low-stock thresholds, storefront display settings |
| F — Seller UI | Products, product editor, categories, inventory, stock history, disclosures, business profile; Products in the main navigation |
| G — Publication | Real ACTIVE_PRODUCT; DISCLOSURES completeness; LEGAL_APPROVAL (OI-019) |

Out of scope and not started: storefront shopping, cart, checkout, orders, reservations, payments, refunds, delivery, analytics, billing, deployment, named tunnel, production scanner, administrator lifecycle. IM4 not started.

## 2. Owner-reported verification (2026-12-18, recorded, not re-verified)

| Check | Result |
|---|---|
| UI visual checks | 8 passed (owner) |
| Gateway, tunnel, menu, webhook | Passed (owner) |
| Live Telegram verification; live phone verification by contact sharing | Passed (owner) — OI-061 resolved for the pilot method |
| Submission, administrator approval with a fresh TOTP, "Verified seller", duplicate submission disabled | Passed (owner) |
| Publication readiness | 6/9 → 7/9 before IM3; remaining: a product and disclosures; Publish disabled (owner) |
| Unpublished store through the Main Mini App deep link | Unavailable screen without private information (owner). A screenshot does not prove backend authorization; server refusal is covered by automated tests |
| Persistent store selector | **Not yet owner-confirmed** (§9) |

## 3. Checkpoint K decisions applied

RD-K03 (K1 business profile), RD-K04 (K2 disclosures), RD-K05 (K3 scanner deferred, fail-closed kept), RD-K06 (K4 triggers only on real data), RD-K07 (K5 Khmer continues, native review before pilot), RD-K08 (K6 two administrators before pilot, lifecycle in IM8), RD-K09 (K7 Quick Tunnels, documented procedures), RD-K10 (K8 IM2 closure combined with IM3).

## 4. Design decisions and deviations

| Topic | Decision |
|---|---|
| Archived products | Terminal per SM-03; the requested restore conflicts and is recorded as OI-069 |
| Legal gate | Platform setting `legal.disclosures_approved` (default false); no API sets it; operator mechanism undefined (OI-072) |
| Policy gates | `business.registration_required`, `business.address_required` default false (OI-073) |
| ACTIVE_PRODUCT | Active, not moderation-hidden product of the store with an active SKU whose price (own or base) is above zero; no stock requirement |
| Variants | One SKU per attribute combination (`combination_key` unique per product); values in use cannot be removed; combination of a SKU with history cannot change |
| SKU codes | Upper-case `[A-Z0-9._-]`, 1–64; unique `(store_id, sku_code)`; automatic codes are random (`SKU-XXXXXXXX`) |
| Prices | `numeric(14,2)`; USD up to 2 decimals, KHR whole riel enforced by the API and a database check; never rounded |
| Images | JPEG/PNG up to 10 MB and 8000 px per side (header checked before decoding, 40 MP cap); re-encoded original (private), display <= 1600 px and thumbnail <= 400 px (public media only while the store is published and the product is Active and not moderation-hidden). WebP refused (OI-067). Synchronous processing |
| Inventory concurrency | Balance rows locked `FOR UPDATE` in ascending variant order, versions checked, constraints as the last guard; ledger insert-only for the application role |
| Low stock | Default 5; per-SKU override; one outbox event per crossing; delivery pending (OI-071) |
| Contract additions | 5 operations (business profile, disclosures, low-stock settings read); optional fields and filters; `LocalizedLongText`; movement deltas returned as signed strings as the contract defines |

## 5. Data model (migration `V202612200001`)

Tables: `seller_business_profile`, `seller_business_profile_history`, `store_disclosure`, `store_disclosure_version`, `category`, `attribute_template` (global, 6 seeded), `product`, `product_variant`, `product_media`, `product_media_variant`, `inventory_balance`, `inventory_movement`, `inventory_settings`, `inventory_integrity_result`. Every store table has FORCE RLS with the tenant policy and composite `(store_id, id)` foreign keys. Platform settings added: product/variant/image limits (500/100/10), legal gate, two policy gates. `resolve_public_media` now hides images of products that are not visible.

## 6. Test results (executed locally, 2026-12-18)

| Suite | Result |
|---|---|
| Backend full suite (`mvnw verify`, Testcontainers) | 166 tests: 165 passed, 1 failed (an A3 assertion expected the field code as the problem code); assertion corrected and the class re-run: 7 of 7 passed |
| New IM3 backend tests | CatalogIntegrationTest 10, InventoryIntegrationTest 8, DisclosureAndPublicationIntegrationTest 3, Im2ToIm3UpgradeIntegrationTest 1, ImageProcessorTest 4 — all passed |
| Frontend unit (Vitest) | 82 passed (14 files); lint 0 problems; typecheck clean; Prettier clean |
| Contract | Redocly valid; consistency 208/208; generated types up to date |
| Browser e2e on an isolated stack (own Compose project, ports and volume; removed afterwards) | Full run: 159 passed, 2 failed (catalog spec locators), 235 skipped by design (screenshot/sweep switches and per-project checks); after the locator fix catalog + store specs: 9 passed, 1 skipped by design |
| Layout and keyboard focus (all 35 screens) | 105 passed; after the final fixes the seller subset: 77 passed |
| Nine-viewport sweep (seller screens) | 22 of 23 first; gallery overflow at 360 px fixed; product screens then 9 of 9 |
| Screenshot baselines (Linux container) | 25 of 25 generated; 9 new and 6 changed inspected before adoption |
| Secret and personal-data scan | No findings on every commit |
| OSV dependency scan | Not run locally; no dependency was added (CI Security job runs it) |

## 7. Performance (local indication, not a production claim)

Opt-in probe `CatalogPerformanceProbe` (`-Dtelecart.perf=true`): one store at the product limit — 500 products, 1,300 SKUs, all stocked — through the full HTTP stack (security, tenant context, RLS) on Testcontainers PostgreSQL on the developer machine; 20 warm-up and 100 measured calls each.

| Operation | Median (ms) | p95 (ms) | Max (ms) |
|---|---|---|---|
| listProducts (first page, 20) | 4.0 | 6.1 | 9.0 |
| listProducts search q=tea | 4.6 | 7.2 | 9.8 |
| listProducts availability=LOW_STOCK | 11.6 | 18.6 | 38.9 |
| listProducts sort=PRICE_DESC | 4.2 | 6.4 | 8.7 |
| getProduct (5 variants) | 1.5 | 1.6 | 3.5 |
| listInventory (first page, 25) | 4.2 | 5.7 | 7.6 |
| listInventory availability=OUT_OF_STOCK | 4.2 | 6.8 | 9.8 |
| createStockAdjustment (RESTOCK 1) | 2.7 | 5.6 | 9.9 |
| listInventoryMovements (25) | 2.9 | 3.1 | 3.2 |
| publication checklist | 2.3 | 4.5 | 6.4 |

Query plans (`EXPLAIN ANALYZE` under the application role with RLS): product search 0.2 ms, inventory page 1.6 ms (hash joins and a top-N sort over 1,300 rows; sequential scans are expected on a database holding mostly this store), stock row lock uses `pk_inventory_balance` (0.02 ms). A first run showed an inventory p95 of 226 ms caused by warm-up; with warm-up the p95 is 5.7 ms.

## 8. Acceptance criteria (TASK-009)

**42 criteria — PASS: 36, FAIL: 1, BLOCKED: 2, OWNER VERIFICATION REQUIRED: 3.**

| ID | Criterion | Result | Evidence |
|---|---|---|---|
| AC-T009-A1 | Phone wording: the Telegram-held number, not SIM or legal identity proof (EN, KM) | PASS | locales-im2.ts (seller, admin); commit 646d484 |
| AC-T009-A2 | Admin review shows method, masked phone, timestamps, submission time and status | PASS | AdminVerificationController.phoneMethod; SellerVerificationIntegrationTest asserts TELEGRAM_CONTACT and masked phone |
| AC-T009-A3 | Rejection note required only for rejection (frontend and backend) | PASS | Backend: 422 REASON_REQUIRED for empty and blank notes, approve without note 200 (SellerVerificationIntegrationTest); frontend TextArea optional |
| AC-T009-A4 | Review detail layout (shared label/value grid) | PASS | `.tc-facts`; reviewed screenshot diff admin-payment-reviews-dark-en-desktop |
| AC-T009-A5 | Approved-state screen instead of Submit | OWNER VERIFICATION REQUIRED | Implemented (VerificationPage); covered by the reviewed seller-verification baseline only for the not-submitted state; no automated test of the approved state |
| AC-T009-A6 | Store selector persists across navigation and refresh, forgets removed stores and is cleared on sign-out; no leakage | OWNER VERIFICATION REQUIRED | 3 new unit tests + existing switch test pass; owner confirmation still outstanding (§9) |
| AC-T009-A7 | Dialog focus/Escape, keyboard reachability and focus styles on every screen | PASS | Unit tests (seller re-auth, admin step-up, Dialog); `keyboard focus` checks pass on all 35 screens, both themes |
| AC-T009-A8 | dev.sh webhook reliability: URL validation, readiness, bounded retries, nonzero exits, no secrets printed, pending updates kept | OWNER VERIFICATION REQUIRED | Function checks: invalid URL exit 2, unresolvable host exit 1; live registration against the owner's bot not run by Claude (not authorized); TD-020 §10.5 |
| AC-T009-B1 | Private business profile: types, conditional fields behind policy gates, history, audit without values | PASS | DisclosureAndPublicationIntegrationTest (2 tests) |
| AC-T009-B2 | Seller business profile screen | PASS | BusinessProfileCard on the Verification page; layout checks |
| AC-T009-B3 | Administrator view of the business profile with field privacy | FAIL | Not implemented (OI-070) |
| AC-T009-B4 | Disclosures: standardized sections reusing store data, versions, completeness | PASS | StoreDisclosures; integration test; seller Disclosures tab |
| AC-T009-B5 | Legal approval separate from completeness, no seller toggle, publication blocked | PASS | LEGAL_APPROVAL checklist item blockedBy OI-019; publish refused until the operator gate is set (test) |
| AC-T009-C1 | Store-scoped categories with one subcategory level; delete only when empty | PASS | CatalogIntegrationTest |
| AC-T009-C2 | Simple and variable products on one product + SKU model | PASS | CatalogIntegrationTest |
| AC-T009-C3 | SM-03 lifecycle with terminal archive and moderation hold | PASS | CatalogIntegrationTest; restore request conflicts with SM-03 (OI-069) |
| AC-T009-C4 | Listing: search (name and SKU), filters, server-side cursor pages, stable sort | PASS | CatalogIntegrationTest paging test; seller UI test |
| AC-T009-C5 | Attribute templates (Fashion, Footwear, Electronics, Beauty, Grocery) and custom attributes | PASS | 6 seeded templates (upgrade test); template picker in the editor |
| AC-T009-C6 | Variant generation with preview: only missing combinations, max 100, existing SKUs and stock kept | PASS | variants.ts unit tests; UI preview test; server rejects duplicate combinations |
| AC-T009-C7 | SKU codes: automatic and manual, normalized, unique per store in the database, safe under concurrency | PASS | 8 concurrent creations of one code: 1 created, 7 SKU_DUPLICATE |
| AC-T009-C8 | Exact prices: USD 2 dp, KHR whole riel, refused not rounded; optional cost; no exchange rates | PASS | CatalogIntegrationTest; client-side check uses the same rule |
| AC-T009-D1 | Images: max 10, 10 MB, re-encoded (metadata removed), display <= 1600 px, thumbnail, primary and order, public only while visible | PASS | ImageProcessorTest (4), CatalogIntegrationTest image test; WebP not accepted (OI-067) |
| AC-T009-D2 | Variant-linked images and alt text | PASS | API supports both; editor UI has no variant linking yet (OI-074) |
| AC-T009-E1 | Per-SKU on-hand/reserved/available with database constraints | PASS | InventoryIntegrationTest (constraint violations for the application role) |
| AC-T009-E2 | Immutable ledger written in the same transaction | PASS | UPDATE/DELETE on inventory_movement refused for the application role; ledger sum equals balance |
| AC-T009-E3 | Adjustments with types and reasons; no clamping; never below zero or reserved | PASS | InventoryIntegrationTest; UI refuses before sending |
| AC-T009-E4 | Concurrency: no oversell, ordered row locks, no deadlocks | PASS | 24 concurrent removals of 10 units: exactly 10 accepted; 16 opposing bulk requests all succeed |
| AC-T009-E5 | Idempotent adjustments | PASS | Replay applies once; reused key with another body refused |
| AC-T009-E6 | Availability states, default threshold 5, per-SKU thresholds, storefront display settings | PASS | InventoryIntegrationTest; inventory settings card |
| AC-T009-E7 | Low-stock alert delivered to the seller | BLOCKED | Recorded once per crossing as an outbox event; delivery waits for notifications (OI-071) |
| AC-T009-F1 | Seller screens: products, editor, categories, inventory, history, disclosures, empty/error/loading states | PASS | 14 new frontend tests; e2e catalog workflow (both projects) |
| AC-T009-F2 | Nine reference viewports, both languages | PASS | Seller sweep: all seller screens pass after one fix (gallery overflow at 360 px) |
| AC-T009-F3 | Screenshot baselines reviewed, not auto-accepted | PASS | 9 new baselines inspected; 6 changed baselines inspected (diffs: new tabs, Products no longer 'Soon', A1/A4, business profile card); 10 unchanged kept byte-identical |
| AC-T009-F4 | Khmer reviewed by a native speaker | BLOCKED | Provisional Khmer; native review mandatory before pilot (RD-K07) |
| AC-T009-G1 | Real ACTIVE_PRODUCT: active, not moderation-hidden, active SKU with price > 0, own store, no stock requirement | PASS | DisclosureAndPublicationIntegrationTest (draft, archived and other-store products do not count) |
| AC-T009-G2 | No publication bypass; owner's store never published | PASS | Legal gate closed by default; tests use synthetic stores only |
| AC-T009-H1 | Contract: IM3 operations and additive changes, validated, types regenerated | PASS | Redocly valid; 208 operations, 208 catalog rows; generated types up to date |
| AC-T009-H2 | Additive migration: UUIDv7 ids, composite tenant keys, forced RLS, grants, indexes | PASS | Im2ToIm3UpgradeIntegrationTest; RLS test; query plans reviewed (§7) |
| AC-T009-H3 | Fresh database and IM2→IM3 upgrade | PASS | Fresh isolated stack migrated to 202612200001; upgrade test keeps IM2 rows unchanged |
| AC-T009-H4 | Quotas 500 products / 100 variants / 10 images, transactional | PASS | Concurrent product creation at limit 3: exactly 3 created; archived products free a slot |
| AC-T009-H5 | Performance on a modest synthetic dataset (median/p95) | PASS | §7; local indication only |
| AC-T009-H6 | Remote CI green after push | PASS | Run 50263685853 on a867fbd: all 5 jobs passed (backend, frontend, API contract, security, end-to-end with screenshots). The first run 50262726117 on 5007aae failed in the end-to-end step 'Build and start backend' after 33 s; the cause is unknown (step logs need authentication, not used) and could not be reproduced with the same commands locally; the step now reports such failures as annotations |

## 9. Owner verification steps

1. **Store selector (A6):** with two stores, open store B's Products, refresh, navigate to Overview and back with the main "Products" link — store B stays selected; sign out and in — no store is preselected for another account.
2. **Approved state (A5):** as the approved seller, open Verification — "Verified seller" text instead of the Submit button.
3. **Webhook (A8):** after a new tunnel, follow TD-020 §10.5 (Main Mini App URL in BotFather, `telegram-menu`, `telegram-webhook`, `telegram-status`).
4. **Catalog:** create a product, add an image, activate it; check the publication checklist shows 8/10 with LEGAL_APPROVAL waiting for TeleCart (OI-019). The owner's store must not be published.

## 10. Outstanding

OI-019 (legal disclosures), OI-067 (WebP), OI-069 (archive restore), OI-070 (administrator profile and moderation screens), OI-071 (low-stock delivery), OI-072 (legal gate mechanism), OI-073 (registration gates), OI-074 (API-only inventory features), RD-K07 native Khmer review, RD-K08 two administrators before pilot.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-18 | TASK-009 | Initial record. |
