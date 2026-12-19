# TeleCart — Screenshot Evidence Index

| Attribute | Value |
|---|---|
| Document ID | PRV-020 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-19 |
| Task | TASK-011 (PROMPT-011, Batch B) |
| Related | [Screen inventory](SCREEN_INVENTORY_AND_COVERAGE_MATRIX.md), [UI/UX audit](UI_UX_AUDIT_REPORT.md), [UX issue register](UX_ISSUE_REGISTER.md) |

## 1. Where the evidence is

| Set | Location | Committed | Content |
|---|---|---|---|
| Curated evidence | [`audit-evidence/`](audit-evidence/) | Yes (26 JPEG files, about 2.5 MB) | Representative screens referenced by the register |
| Full capture | `frontend/qa-reports/audit/screens/<app>/<W>x<H>-<theme>-<lang>/<NN-name>.png` | No (git-ignored, generated) | 495 route screenshots + 6 journey screenshots |
| Journey counts | `frontend/qa-reports/audit/journeys.json` | No | J01–J14 interactions and screens |
| Accessibility | `frontend/qa-reports/audit/axe.json` | No | 132 axe runs |
| Feasibility | `frontend/qa-reports/feasibility/results-*.json` | No | Photo input harness results |

All data is synthetic (generated usernames such as `audit…`, "Sokha Audit Crafts", "Riel Audit Market", synthetic administrator `e2e.admin.desktop`, synthetic customer "Dara", solid-colour test images). The journey screenshots `admin-mfa-enrolment` and `admin-recovery-codes` show synthetic MFA material of the disposable run: they are **never** copied to the curated set or committed.

## 2. Regenerating

```
scripts/dev.sh qa audit            # builds, starts the isolated stack, runs journeys and capture, tears down (≈ 16 min)
QA_SKIP_BUILD=1 scripts/dev.sh qa audit   # reuse existing builds
```

The run uses the isolated Compose project `telecart-qa` with random per-run secrets; it never touches the development database or `.env`. Screenshots differ between runs (generated names, dates). Note: the run of 2026-12-19 used builds from before the QA-D08 fix and before the "Confirm email" harness correction, so overview screenshots show the old notice and the recovery email as not verified.

## 3. Accessibility summary (axe, 2026-12-19)

| Rule (impact) | Runs | Pages | Register |
|---|---|---|---|
| WCAG 2.0/2.1 A and AA rules | 0 violations | — | — |
| `region` (moderate, best practice) | 16 | Signed-out seller pages ×4, 390/1440, light/dark | AUD-20 |
| `page-has-heading-one` (moderate, best practice) | 8 | Seller planned Orders; customer unknown store | AUD-21 |

## 4. Curated files

| File | Shows | Issues |
|---|---|---|
| `seller_320x568-light-en_01-overview.jpg` | Overview, 3-row header, obsolete notice | UX-09, AUD-07 |
| `seller_320x568-light-en_09-products.jpg` | Tabs in 4 rows, stacked filters, product cards | UX-01, UX-06, UX-07 |
| `seller_320x568-light-en_10-product-new.jpg` | New product: two languages, truncated type select, no photo or stock | UX-03, UX-11, AUD-02 |
| `seller_320x568-light-en_11-product-variable.jpg` | 5,956 px editor; header overlap | UX-02, UX-04, AUD-01 |
| `seller_390x844-light-en_11-product-variable.jpg` | Squeezed card header at 390 | AUD-01 |
| `seller_320x568-light-en_14-inventory.jpg` | Tall SKU cards, "Low at 5" | UX-05, UX-07 |
| `seller_390x844-dark-en_14-inventory.jpg` | Inventory, dark | UX-07 |
| `seller_390x844-dark-en_18-publication.jpg` | "OI-019" in checklist; destructive actions below | UX-05, AUD-05 |
| `seller_390x844-light-km_01-overview.jpg` | Khmer underline crossing subscripts | AUD-06, UX-19 |
| `seller_390x844-light-km_10-product-new.jpg` | Khmer product form | UX-03, UX-19 |
| `seller_768x1024-light-en_09-products.jpg` | Tablet layout | UX-01 |
| `seller_1440x900-light-en_05-store-profile.jpg` | Duplicate navigation, "Soon", hex colour field | AUD-03, UX-10, AUD-04 |
| `seller_1440x900-light-en_09-products.jpg` | Desktop product list | UX-06 |
| `seller_1440x900-light-en_11-product-variable.jpg` | Desktop editor length | UX-02 |
| `seller_1440x900-dark-km_14-inventory.jpg` | Desktop inventory, dark Khmer | UX-19 |
| `seller_1920x1080-light-en_09-products.jpg` | Left-aligned column, empty right side | UX-15 |
| `seller-auth_390x844-light-en_02-register.jpg` | Web registration | J01 |
| `admin_1440x900-light-en_01-overview.jpg` | Static overview, obsolete notice | AUD-14, AUD-07 |
| `admin_1440x900-light-en_02-verification-queue.jpg` | Queue, "Audit log — Soon" | UX-10 |
| `admin_1440x900-light-en_04-stores.jpg` | Neutral status badges | AUD-13 |
| `admin_390x844-light-en_02-verification-queue.jpg` | Two-row header on phones | AUD-15 |
| `admin_1440x900-dark-km_03-sellers.jpg` | US date format in Khmer; neutral badge | AUD-22, AUD-13 |
| `customer_390x844-light-en_02-store-published.jpg` | Identity card, language switch, no products | AUD-17, AUD-18, AUD-19 |
| `customer_390x844-dark-km_02-store-published.jpg` | Same, dark Khmer | AUD-17 |
| `customer_320x568-light-en_02-store-published.jpg` | Same at 320 | AUD-17 |
| `customer_390x844-light-en_03-store-unknown.jpg` | Unavailable store message | AUD-21 |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-19 | TASK-011 | Initial index. |
