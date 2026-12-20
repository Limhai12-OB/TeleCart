# TeleCart — QA Defect Register

| Attribute | Value |
|---|---|
| Document ID | IMP-013 |
| Version | 1.1.2 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-20 |
| Task | TASK-009.1 (PROMPT-009.1) |
| Related documents | [IM3 Automated Verification Report](IM3_AUTOMATED_VERIFICATION_REPORT.md), [Acceptance Test Coverage Matrix](ACCEPTANCE_TEST_COVERAGE_MATRIX.md) |

Defects found by the automated acceptance work in IM0–IM3 scope. No approved business policy was changed.

| ID | Severity | Area | Observed | Expected (source) | Regression test | Fix | Status |
|---|---|---|---|---|---|---|---|
| QA-D01 | Low | Seller UI text | The overview said "selling tools arrive in later releases" and the sign-in panel said store setup comes after onboarding, although stores, products and stock exist | Text matches the implemented scope (prompt §7 "obsolete UI text") | `seller.acceptance.spec.ts` › overview (QA-D01) | Overview, stores card and sign-in note updated (English and Khmer) | Fixed, verified |
| QA-D02 | Medium | Variant pricing | A variant price override could not be removed: an absent price kept the old one and the dialog omitted an emptied field | Variant price is optional; without it the SKU uses the product price (FR-PRICE-002) | `CatalogAcceptanceIntegrationTest` › override removal; `catalog.acceptance.spec.ts` › override removed | PATCH semantics: explicit `null` clears `price`/`costPrice`; dialog sends null when emptied; contract allows null | Fixed, verified |
| QA-D03 | Medium | Product editing | Choosing "No category" or emptying the cost price did not remove them | Category and cost price are optional (FR-CAT-001, FR-PRICE-004) | `CatalogAcceptanceIntegrationTest` › category and cost cleared; `catalog.acceptance.spec.ts` › category and cost removed | Explicit `null` clears `categoryId`/`costPrice`; editor sends null | Fixed, verified |
| QA-D04 | Medium | Category API | PATCH of a subcategory without `parentId` silently moved it to the top level | PATCH changes only the fields sent (API Design Standard) | `CatalogAcceptanceIntegrationTest` › renaming keeps the parent | Absent `parentId` keeps the parent; explicit `null` makes it top-level; name optional on PATCH | Fixed, verified |
| QA-D05 | Medium | Accessibility | In dark theme the active store tab text failed colour contrast (axe `color-contrast`) on 12 store screens | WCAG 2.1 AA contrast (UI definition of done) | `visual.spec.ts` › `a11y:` (all screens, light and dark) | Active tab uses the link colour token | Fixed, verified |
| QA-D06 | Low | Accessibility | The "Soon" label inside the active navigation item failed contrast in light theme | WCAG 2.1 AA contrast | `visual.spec.ts` › `a11y: seller-planned` (since TASK-013 `a11y: seller-not-found`; the planned pages and "Soon" items were removed) | Muted text colour on the active item | Fixed, verified |
| QA-D07 | Low | Seller UI text | The publication checklist said "Products arrive in the next release, so stores cannot be published yet" although products exist and stores can be published | Text matches the implemented scope | `catalog.acceptance.spec.ts` › publication readiness (no "arrive in the next release") | Text replaced in English and Khmer | Fixed; regression assertion added (run reported in TASK-011) |
| QA-D08 | Low | Seller and admin UI text | The overview notice said "Early build (IM1) … shop and order features are not available yet" although stores, products and stock exist; shows an internal milestone name | Text matches the implemented scope; no internal identifiers (terminology guide) | `catalog.acceptance.spec.ts` › publication readiness (overview notice) | Shared notice replaced: "Early build. Orders and payments arrive in a later release." (English and provisional Khmer) | Fixed; regression assertion added (run reported in TASK-011) |
| QA-D09 | Low | Test reliability | The ledger test sometimes failed on Linux (CI runs on `22852de` and `b23add0`) | A test result does not depend on the platform clock | `InventoryAcceptanceIntegrationTest` › `theLedgerRecordsType…` (the clock now always has a nanosecond part) | The test compared a nanosecond time with the microsecond time PostgreSQL stores. Test fixed; product unchanged | Fixed, verified |

Test-infrastructure faults found and fixed while building the runner (not product defects): unquoted generated password in the runner environment file; empty argument array under macOS bash 3.2.

## Open findings (not defects; recorded issues)

| ID | Topic | Reference |
|---|---|---|
| OI-069 | Resolved 2026-12-19 by RD-L05 (archive stays permanent; reversible hiding is the normal action) | Risks |
| OI-070 | No administrator screens for moderation and the business profile | Risks |
| OI-071 | Low-stock alerts recorded, not delivered | Risks |
| OI-074 | Bulk adjustment, per-SKU thresholds and image-to-variant linking have no screen | Risks |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-18 | TASK-009.1 | Initial register (QA-D01 to QA-D06). |
| 1.1.0 | 2026-12-19 | TASK-011 | QA-D07 and QA-D08 (obsolete texts found in the UX audit); OI-069 resolved. |
| 1.1.1 | 2026-12-20 | TASK-013 | QA-D06 regression test name updated. |
| 1.1.2 | 2026-12-20 | TASK-013 | QA-D09 added (timing fault in a backend test). |
