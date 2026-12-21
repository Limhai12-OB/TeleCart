# TeleCart — Acceptance Test Coverage Matrix (IM0–IM3)

| Attribute | Value |
|---|---|
| Document ID | IMP-011 |
| Version | 1.1.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-21 |
| Task | TASK-009.1 (PROMPT-009.1) |
| Related documents | [IM3 Implementation Record](IM3_IMPLEMENTATION_RECORD.md) §8, [IM3 Automated Verification Report](IM3_AUTOMATED_VERIFICATION_REPORT.md), [Manual Verification Requirements](MANUAL_VERIFICATION_REQUIREMENTS.md) |

Legend — **PASS**: automated test executed and passing; **PARTIAL**: part automated, the rest manual or pending; **BLOCKED**: depends on an open issue or external party; **N/A**: not applicable in the approved scope; **FAIL**: not implemented. Owner-reported evidence is listed separately in the verification report and is never counted as automated. Test locations: backend `backend/src/test/java/com/telecart/...`, browser `frontend/e2e/...`.

## 1. IM3 — categories

| Check | Tests | Status |
|---|---|---|
| Top-level and subcategory creation, Khmer and English names | `CatalogIntegrationTest#categories…`, `CatalogAcceptanceIntegrationTest#categoryParents…`, `catalog.spec.ts` | PASS |
| Renaming (keeps the parent), deletion | `CatalogAcceptanceIntegrationTest#categoryParents…`, `CategoriesTab` via `catalog.spec.ts` | PASS |
| Duplicate, empty and over-long names | `CatalogIntegrationTest`, `CatalogAcceptanceIntegrationTest` | PASS |
| Maximum nesting depth (one subcategory level); self-parent; foreign or missing parent; parent with children | `CatalogIntegrationTest`, `CatalogAcceptanceIntegrationTest` | PASS |
| Categories with products (including archived) cannot be deleted; product counts exclude archived | `CatalogAcceptanceIntegrationTest` | PASS |
| Tenant isolation (API and RLS) | `CatalogIntegrationTest#anotherSellers…`, `#categories…` | PASS |

## 2. IM3 — simple products

| Check | Tests | Status |
|---|---|---|
| Creation, required fields, Khmer and English, category, selling and cost price | `CatalogIntegrationTest`, `catalog.spec.ts`, `catalog.test.tsx` | PASS |
| USD 2-decimal and KHR whole-riel precision, never rounded | `CatalogIntegrationTest#prices…`, `logic.test.ts`, `catalog.test.tsx` | PASS |
| Automatic SKU, store-unique codes, concurrency | `CatalogIntegrationTest#skuCodes…`, `#simpleProducts…` | PASS |
| Editing and persistence; clearing category and cost (QA-D03) | `CatalogAcceptanceIntegrationTest`, `catalog.acceptance.spec.ts` | PASS |
| Activation, hiding (deactivation), archiving | `CatalogIntegrationTest#simpleProducts…`, `catalog.acceptance.spec.ts` (readiness) | PASS |
| Restoration of archived products | Conflicts with SM-03 (terminal archive); tests assert the approved rule (OI-069) | N/A (owner decision pending) |
| Product quota under concurrency; archived products free a slot | `CatalogIntegrationTest#productAndVariantQuotas…` | PASS |
| Search, sort, filters, pages | `CatalogIntegrationTest#listing…`, `catalog.test.tsx` | PASS |
| Cost price never in customer-facing responses | `CatalogAcceptanceIntegrationTest#theCategoryAndCostPrice…` (public store response); products are not public before IM4 | PASS (for the existing public API) |

## 3. IM3 — variant products

| Check | Tests | Status |
|---|---|---|
| Custom attributes and templates; T-shirt sizes and colours | `CatalogIntegrationTest#variableProducts…`, `InventoryAcceptanceIntegrationTest`, `catalog.spec.ts` (template) | PASS |
| Generation with preview, custom SKU prefix, unique codes | `logic.test.ts`, `catalog.test.tsx`, `catalog.spec.ts` | PASS |
| Duplicate combinations refused; repeated generation creates nothing | `CatalogIntegrationTest`, `catalog.acceptance.spec.ts` | PASS |
| Price inheritance, override, override removal (QA-D02) | `CatalogAcceptanceIntegrationTest`, `catalog.acceptance.spec.ts` | PASS |
| Variant activation and deactivation; last active SKU of an active product | `CatalogAcceptanceIntegrationTest`, `CatalogIntegrationTest` | PASS |
| Attribute modification restrictions (values in use, names) | `CatalogIntegrationTest#variableProducts…` | PASS |
| Limits: 5 attributes, 50 values, 100 variants (override fixture) | `CatalogAcceptanceIntegrationTest#attributeAndValueLimits…`, `CatalogIntegrationTest#productAndVariantQuotas…` | PASS |
| Independent inventory per SKU; existing SKU data kept | `InventoryAcceptanceIntegrationTest#theOwnersTshirtScenario…`, `logic.test.ts` | PASS |

## 4. IM3 — product images

| Check | Tests | Status |
|---|---|---|
| Valid uploads, multiple images, main image, ordering, removal | `CatalogIntegrationTest#images…`, `catalog.spec.ts` | PASS |
| Count limit, 10 MB limit, unsupported types (PDF, SVG, random bytes), truncated images | `CatalogIntegrationTest`, `CatalogAcceptanceIntegrationTest#uploads…`, `ImageProcessorTest` | PASS |
| Filename safety (random keys, client name never stored or returned) | `CatalogAcceptanceIntegrationTest#uploads…` | PASS |
| Access authorization (other seller, public only while visible, private original) | `CatalogIntegrationTest#images…`, `customer.acceptance.spec.ts` | PASS |
| Optimization (re-encode, metadata removal, 1600 px display, 400 px thumbnail) | `ImageProcessorTest` | PASS |
| WebP | Not accepted (OI-067) | N/A |

## 5. IM3 — inventory and stock history

| Check | Tests | Status |
|---|---|---|
| Initial stock, restock, reductions, corrections, required reasons, invalid quantities | `InventoryIntegrationTest`, `InventoryAcceptanceIntegrationTest` | PASS |
| No negative stock; never below reserved (synthetic reservation fixture) | `InventoryIntegrationTest`, `catalog.acceptance.spec.ts` | PASS |
| Owner scenario with threshold 5 (XS/Black 0, S/Black 15, S/White 8, M/Black 3) | `InventoryAcceptanceIntegrationTest`, `catalog.acceptance.spec.ts` | PASS |
| Boundaries 0, 1, 5, 6 | `InventoryAcceptanceIntegrationTest`, `catalog.acceptance.spec.ts` | PASS |
| Configurable thresholds and storefront display settings | `InventoryIntegrationTest#lowStock…` | PASS |
| Search by name, by SKU, empty results, availability filter, reload persistence | `InventoryAcceptanceIntegrationTest`, `catalog.acceptance.spec.ts` | PASS |
| Ledger: types, deltas, balances, reasons, actor, timestamps, newest first | `InventoryAcceptanceIntegrationTest#theLedger…`, `catalog.acceptance.spec.ts` | PASS |
| Failed adjustments create no ledger entry | `InventoryAcceptanceIntegrationTest#theLedger…`, `InventoryIntegrationTest` | PASS |
| Immutability at database (application role) and API layers | `InventoryIntegrationTest#theDatabaseRefuses…`, `CatalogAcceptanceIntegrationTest#malformed…` | PASS |
| Concurrent adjustments, deadlock-free bulk, idempotency | `InventoryIntegrationTest` | PASS |
| Low-stock alert delivery | Event recorded once per crossing (`InventoryIntegrationTest`); delivery pending (OI-071) | BLOCKED |
| Bulk, per-SKU threshold and image-variant screens | API tested; no screen (OI-074) | PARTIAL |

## 6. IM3 — publication readiness

| Check | Tests | Status |
|---|---|---|
| Draft, archived, zero-priced and other-store products do not count; active eligible product counts; updates with changes | `DisclosureAndPublicationIntegrationTest`, `catalog.acceptance.spec.ts` | PASS |
| Legal approval independent and closed by default | `DisclosureAndPublicationIntegrationTest`, `catalog.acceptance.spec.ts` | PASS |
| Unpublished store, products and images inaccessible to customers | `customer.acceptance.spec.ts`, `stores.spec.ts`, `CatalogIntegrationTest#images…` | PASS |
| Obsolete "future release" text (QA-D01) | `seller.acceptance.spec.ts` | PASS |
| Legal approval of disclosures | OI-019 | BLOCKED (legal) |

## 7. IM0–IM2 regression (summary)

| Area | Tests | Status |
|---|---|---|
| Registration, email verification, sign-in/out, invalid credentials, recovery, password change, sessions, remembered devices, throttling | `identity/*IntegrationTest`, `identity.spec.ts`, `App.test.tsx` | PASS |
| Administrator TOTP enrolment, MFA, step-up | `identity/admin/*`, `identity.spec.ts`, `admin.test.tsx` | PASS |
| Authorization boundaries (seller vs administrator, anonymous) | `identity/authorization/*`, `admin.acceptance.spec.ts` | PASS |
| Telegram initData validation and replay | `identity/telegram/*`, `identity.spec.ts`, `gateway.spec.ts` | PASS |
| Telegram linking and phone by contact sharing (synthetic signed updates) | `SellerVerificationIntegrationTest`, `TelegramContactPhoneVerificationIntegrationTest`, `stores.spec.ts` | PASS (live clients: manual MV-01/02) |
| Submission and administrator review (method, masked phone, optional approval note) | `SellerVerificationIntegrationTest`, `admin.test.tsx` | PASS |
| Business profile: individual and business, conditional fields, validation, persistence, privacy | `DisclosureAndPublicationIntegrationTest`, `seller.acceptance.spec.ts` | PASS |
| Stores: creation, editing, branding, slugs, quota, multiple stores, selector persistence | `StoreManagementIntegrationTest`, `stores.spec.ts`, `stores.test.tsx`, `seller.acceptance.spec.ts` | PASS |
| Cross-store and cross-seller denial; RLS | `StoreManagementIntegrationTest`, `CatalogIntegrationTest`, `catalog.spec.ts` | PASS |
| Delivery, pickup, payment methods and evidence review, policies | `StoreManagementIntegrationTest`, `PaymentReviewAndAdminIntegrationTest`, `stores.spec.ts` | PASS |
| Disclosures (Khmer and English), pending legal approval | `DisclosureAndPublicationIntegrationTest`, `catalog.test.tsx` | PASS |
| Customer gateway allowlist | `gateway.spec.ts` | PASS |
| Migrations IM0→IM1→IM2→IM3 | `Im0ToIm1…`, `Im1ToIm2…`, `Im2ToIm3UpgradeIntegrationTest` | PASS |
| API contract conformance (routes) | `ContractRouteConformanceTest`, `check-contract.mjs` | PASS |

## 8. UI quality

| Check | Tests | Status |
|---|---|---|
| Layout findings (overflow, controls outside viewport, label alignment) on every screen, desktop and mobile, both themes | `visual.spec.ts` › `layout:` | PASS |
| Nine reference viewports, both languages | `visual.spec.ts` › `viewports:` (nightly in CI) | PASS (locally) |
| Keyboard reachability and visible focus | `visual.spec.ts` › `focus:` | PASS |
| Axe WCAG 2.1 A/AA rules (serious/critical), light and dark | `visual.spec.ts` › `a11y:`; per-flow axe in `stores.spec.ts`, `catalog.spec.ts`, acceptance specs | PASS (not a WCAG conformance claim) |
| Screenshot regression (Linux) | `visual.spec.ts` › `screenshot:` in CI | see verification report |
| Human usability and screen-reader review | MV-05, MV-07 | Manual |

## 9. PROMPT-014A — Telegram seller identity and Seller Mini App

Status "PASS (targeted)" means the tests ran and passed in the batch's targeted run; the final comprehensive run is recorded in [IMP-016](PROMPT_014A_IMPLEMENTATION_RECORD.md) §9.

| Area | Tests | Status |
|---|---|---|
| Telegram seller sign-in, registration, replay, forged, old and foreign launch data | `TelegramSellerIdentityIntegrationTest` | PASS (targeted) |
| Realm separation: customer tokens, website cookies and Mini App credentials never interchangeable; cookie plus bearer keeps CSRF | `TelegramSellerIdentityIntegrationTest`, `CustomerAuthenticationIntegrationTest` | PASS (targeted) |
| Linking with password proof, no merging, unlink with recent password, relink, last sign-in method, concurrent registrations and links | `TelegramSellerIdentityIntegrationTest` | PASS (targeted) |
| Mini App session expiry (30 min idle, 24 h), sign-out, link status on every request | `TelegramSellerIdentityIntegrationTest` | PASS (targeted) |
| First password, email codes (expiry, attempts, invalidation) | `TelegramSellerIdentityIntegrationTest` | PASS (targeted) |
| Recovery email publication gate (D-13) | `DisclosureAndPublicationIntegrationTest`, `checklist.test.ts` | PASS (targeted) |
| Variant idempotency (D-16), options in one step (D-15), quick product (D-14), stock history names and photos (D-17, D-18) | `VariantIdempotencyIntegrationTest`, `CatalogCompositesIntegrationTest`, `client.test.ts` | PASS (targeted) |
| AC-T008-039, 041, 043, 061 | `TelegramSellerIdentityIntegrationTest` | PASS (targeted) |
| Migration upgrade from a populated database | `TelegramSellerIdentityUpgradeIntegrationTest` | PASS (targeted) |
| Seller app states, memory-only credential, cookie-free requests, start values | `apps/seller-miniapp/src/App.test.tsx`, `packages/telegram/src/seller.test.ts` | PASS (targeted) |
| Seller gateway allowlist, cookie stripping, body limits; customer gateway unchanged | `seller-gateway.spec.ts`, `gateway.spec.ts` (isolated QA stack) | PASS (targeted) |
| Seller app layout, focus, axe, screenshots | `visual.spec.ts` (`seller-app-*`) | PASS (targeted; screenshots on Linux) |
| Seller code absent from the customer build | `pnpm check:bundles` | PASS (targeted) |
| Real Telegram clients (Android, iOS, Desktop) | PDV2-021 §6.4a | **Not executed** |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-18 | TASK-009.1 | Initial matrix. |
| 1.1.0 | 2026-12-21 | TASK-014A | §9 PROMPT-014A coverage. |
