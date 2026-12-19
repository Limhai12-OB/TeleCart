# TeleCart — Seller Website Navigation Specification

| Attribute | Value |
|---|---|
| Document ID | PRV-012C |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-19 |
| Task | TASK-011 (PROMPT-011, Batch G) |
| Related | [IA V2](INFORMATION_ARCHITECTURE_V2.md) §5, FR-AUTH-024, FR-STORE-025 |

## 1. Role

Optional. Everything ordinary can be done in the Seller Mini App; the website adds wide-screen comfort and (from R2) bulk import and export. Sign-in by username and password (website accounts created before RD-L01 keep working).

## 2. Shell

| Element | Specification |
|---|---|
| Top bar (one row) | Logo · store switcher · language · account menu (security, sign out) |
| Left navigation (≥ 1024 px) | Home · Products · Stock · Orders · Store settings |
| Narrow screens (< 1024 px) | Same items in a bottom bar (4 items) with Store settings under the account menu — identical to the Mini App |
| Content | Max width 1200 px; list + detail split view from 1280 px |

## 3. Screens

Same IDs and names as the Seller Mini App (SM-03 to SM-20) with these layout differences:

| Screen | Wide-screen layout |
|---|---|
| Products | Table with image, name, price, stock, visibility; detail opens in the right panel |
| Stock | Table with inline editable on-hand quantity per variant |
| Orders | List + order detail panel |
| Store settings | Left list of settings, form on the right; no tab rows |

## 4. Rules

1. No feature exists only on the website in R1.0.
2. The current nine store tabs are replaced by the store settings list (UX-01).
3. "Soon" items are removed (UX-10).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-19 | TASK-011 | Initial specification. |
