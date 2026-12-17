# TeleCart — Frontend Architecture

| Attribute | Value |
|---|---|
| Document ID | TD-008 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Define the architecture of the customer Mini App, seller dashboard and administration dashboard. |
| Related documents | [Screen Inventory](../03-product-design/SCREEN_INVENTORY.md), [Design System](../03-product-design/DESIGN_SYSTEM.md), [Component Catalog](../03-product-design/COMPONENT_CATALOG.md), [Telegram Integration](TELEGRAM_INTEGRATION_ARCHITECTURE.md), [ADR-003](ARCHITECTURE_DECISION_RECORDS.md) |
| Source references | PROMPT-005 §16 |

---

## 1. Application arrangement (evaluation)

| Option | Security boundary | Bundle size | Independent deploy | Shared design system | Simplicity | Verdict |
|---|---|---|---|---|---|---|
| One SPA, role-based routes | Admin code shipped to every user; relies on route hiding | Large for Mini App | No | Easy | Simple | Rejected |
| One app, three entry points | Separate bundles but one build and origin; admin cookies on same origin | Good | Partly | Easy | Medium | Viable |
| **Three apps in one pnpm workspace + shared packages** | Admin on its own origin and build; Mini App bundle minimal | Best | Yes | Shared packages | Medium | **Proposed (ADR-003)** |

```mermaid
flowchart TB
    subgraph frontend["frontend/ (pnpm workspace)"]
        C[apps/customer-miniapp]
        S[apps/seller-dashboard]
        A[apps/admin-dashboard]
        UI[packages/ui\naccessible components + tokens]
        API[packages/api-client\ngenerated types + fetch wrapper]
        I18N[packages/i18n\nkm/en catalogs, formatters]
        TG[packages/telegram\nWebApp SDK wrapper]
    end
    C --> UI & API & I18N & TG
    S --> UI & API & I18N
    A --> UI & API & I18N
    API -->|generated from| OAS[(docs/04-technical-design/contracts/\ntelecart-api-v1.openapi.yaml)]
```

Hosting: customer app at `https://shop.<domain>` (Mini App URL registered with the bot), seller app at `https://seller.<domain>`, admin app at `https://admin.<domain>`; API at `https://api.<domain>/api/v1` or same-origin `/api` path per app (decision at IM0; same-origin proxying is preferred for cookie apps to avoid CORS entirely). Hostnames are placeholders.

## 2. Per-application design

| Aspect | Customer Mini App | Seller dashboard | Administration dashboard |
|---|---|---|---|
| Screens | 22 (SCR-CUS-001 to SCR-CUS-022) + shared | 47 (SCR-SEL-001 to SCR-SEL-047) + shared | 21 (SCR-ADM-001 to SCR-ADM-021) + shared |
| Authentication state | On launch, read `Telegram.WebApp.initData` (raw string) and exchange it for a bearer token (`createCustomerSession`); token held **in memory only**; on reload or expiry the app re-exchanges fresh init data; guest read-only browsing without token (RD-B02) | HttpOnly `__Host-tc_sid` cookie; `getSellerSession` returns state (`ACTIVE`/`LOCKED`) and CSRF token; `SESSION_LOCKED` → lock screen (SCR-SHR-001) | HttpOnly `__Host-tc_asid` cookie on admin origin; MFA step; `MFA_STEP_UP_REQUIRED` → TOTP dialog |
| Tenant context | Store slug from `start_param` / route; server resolves store; the app never sends a store id it was not given by the server | Store selector (SCR-SEL-010) sets route param `storeId`; server verifies ownership on every call | Explicit selection per case; data access through support grants |
| Routing | React Router; Telegram BackButton bound to history (TD-020 §5) | React Router, nested store routes `/stores/:storeId/...` | React Router |
| Server state | TanStack Query; keys include store slug and customer id | Keys include `storeId`; cache cleared on store switch, logout and lock | Keys include grant id where applicable |
| Local UI state | Component state; cart badge derived from server cart | Component state; unsaved-form guard on lock | Component state |
| Forms | React Hook Form + Zod schemas derived from generated types; server errors mapped by `errors[].field` | Same; `If-Match` versions carried in form state | Same |
| Telegram integration | Theme params → CSS variables, viewport/safe-area insets, BackButton, MainButton optional, haptics optional, `isVersionAtLeast` guards | Opens bot deep links for linking/verification | None |
| Bundle budget (proposed) | ≤ 170 KB gzip initial JS (supports NFR-PERF-001) | ≤ 300 KB gzip initial | ≤ 300 KB gzip initial |

## 3. API client architecture

1. `packages/api-client` generates TypeScript types from the OpenAPI contract (`openapi-typescript`) and wraps `openapi-fetch`.
2. Middleware adds: `X-Correlation-Id` (UUID per request), `Accept-Language`, `X-CSRF-Token` (cookie apps), `Authorization: Bearer` (Mini App), `Idempotency-Key` generated **once per user intent** and reused on retries of the same submission (FR-CHK-012).
3. Problem responses (`application/problem+json`) are parsed into a typed `ApiProblem` with `code`; UI maps codes to localized messages and patterns (PAT-xx); unknown codes fall back to a generic message with the correlation ID.
4. Retries: TanStack Query retries **only** safe GETs; mutations retry only on network failure with the same idempotency key, after user confirmation (PAT-23).
5. Contract drift is caught in CI: regenerated types must compile, and backend contract tests compare runtime OpenAPI with the design contract (TD-028).

## 4. Error boundaries and states

- App-level error boundary → SCR-SHR-004 (connection problem) or SCR-SHR-002/003 per status; route-level boundaries keep navigation usable.
- `401 SESSION_LOCKED` → lock screen preserving route; `401 SESSION_EXPIRED` → login; `403 REAUTHENTICATION_REQUIRED` → SCR-SEL-044 dialog then automatic retry of the command with the same idempotency key; `404` for cross-tenant or missing → SCR-SHR-002 (identical treatment, TD-017 §5).
- Every screen implements the loading, empty, error, success, disabled, unauthorized and offline states specified in the UX specifications.

## 5. Localization and accessibility

- i18next namespaces per app + shared; ICU messages; language order per RD-C10 (saved preference → Telegram `language_code` / browser → Khmer fallback). CI fails on missing keys (NFR-USE-003).
- Khmer font stack and line height per Design System; dates formatted in Asia/Phnom_Penh; money formatted per currency scale (USD 2, KHR 0) without conversion.
- Accessible primitives (Radix or React Aria, decided at IM0) wrapped in `packages/ui`; components follow Component Catalog accessibility rules; automated axe checks in Playwright; manual WCAG 2.1 AA audit before beta (RD-D09).

## 6. Design tokens and shared components

Design System tokens are emitted as CSS custom properties and a Tailwind preset in `packages/ui`; Telegram theme parameters override neutral surface tokens in the Mini App only, within contrast limits. Component ownership: `packages/ui` owns the 60 catalogued components (CMP-*); app-specific compositions stay in apps. Visual tokens remain proposals until design approval (TOD-15).

## 7. Security in the frontend

- **No privileged functionality by hiding navigation.** Every privileged call is authorized by the backend; the admin app is a separate bundle and origin.
- No tokens in `localStorage`/`sessionStorage`; Mini App bearer token in memory; cookies HttpOnly.
- Strict CSP (TD-018 §6): no inline scripts; `script-src 'self' https://telegram.org` for the Mini App (Telegram WebApp script origin to verify at IM0); images from the media CDN only.
- User content rendered as text (React escaping); no `dangerouslySetInnerHTML`; URLs validated before use in links.
- Payment evidence previews are fetched via presigned URLs on demand and never cached by service workers (no service worker in MVP).

## 8. Testing boundaries

| Level | Scope | Tool |
|---|---|---|
| Unit | Formatters, money display, state-label mapping, problem mapping | Vitest |
| Component | Components and screens with mocked API (MSW) incl. all screen states | Vitest + Testing Library |
| Contract | Generated types compile; MSW handlers typed from the contract | tsc |
| End-to-end | Journeys against staging-like backend; Mini App launched with test init data generated by a test bot token | Playwright |
| Accessibility | axe per screen state; keyboard flows | Playwright + axe; manual audit |

## 9. Screen preservation

All 95 screen specifications are preserved. Checkpoint G changed only conditional details on 17 specifications (collection deadline and uncollected cancellation on SCR-SEL-032; dispatch guard text; closure re-authentication; policy versioning; withdrawal disabled), recorded in the UX specifications' revision history.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
