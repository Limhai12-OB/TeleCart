# TeleCart — Telegram Seller Architecture Proposal (PROPOSED)

| Attribute | Value |
|---|---|
| Document ID | PRV-006 |
| Version | 1.0.0 |
| Status | **Approved direction** (RD-L01, RD-L02, 2026-12-19; ADR-033, ADR-034). Not implemented. |
| Last updated | 2026-12-19 |
| Task | TASK-010 (PROMPT-010) |
| Related documents | [Telegram Integration Architecture](../04-technical-design/TELEGRAM_INTEGRATION_ARCHITECTURE.md) (TD-020), [Authentication Architecture](../04-technical-design/AUTHENTICATION_ARCHITECTURE.md), [Authorization and Tenant Isolation](../04-technical-design/AUTHORIZATION_AND_TENANT_ISOLATION.md), [Decision Register](PRODUCT_REVISION_DECISION_REGISTER.md) PR-01, PR-02 |

## 1. Platform facts used (official documentation, read 2026-12-18)

Source: <https://core.telegram.org/bots/webapps> and <https://core.telegram.org/api/links>. Latest Bot API in the changelog: 10.1 (11 June 2026).

| Fact | Status |
|---|---|
| Seven launch methods: main Mini App, direct link, menu button, keyboard button, inline button, inline mode, attachment menu | Documented |
| One bot can expose a main Mini App (`t.me/<bot>?startapp=<param>`) and named direct-link Mini Apps (`t.me/<bot>/<short_name>?startapp=<param>`) | Documented |
| `start_param` is delivered for main and direct-link launches | Documented |
| initData validation: HMAC-SHA-256 with the key derived from the bot token and "WebAppData"; third-party Ed25519 signature check with Telegram's public key | Documented |
| Keyboard-button and inline-mode launches have no user identity in initData | Documented (from summary) |
| CloudStorage (per user, 1024 items), DeviceStorage (Bot API 9.0, local), SecureStorage (Bot API 9.0, Keychain/Keystore, 10 items) | Documented |
| requestContact, requestWriteAccess, BackButton, SettingsButton, Main/Secondary bottom buttons, fullscreen, safe-area insets, home-screen shortcut | Documented |
| Maximum age for `auth_date`; allowed characters and length of `startapp` | **Not stated** — TeleCart keeps its own limits (NFR-SEC-004; ≤ 64 URL-safe characters assumed) |
| Choosing photos or files from the device inside a Mini App (`<input type="file">`) | **Not stated** — must be verified on Android, iOS and Desktop before the seller product flow depends on it (spike S-1, risk R-1) |

## 2. Options compared

| Criterion | A. One Mini App, seller and customer modes | B. Separate seller and customer Mini Apps on one bot (shared packages) | C. Separate bots |
|---|---|---|---|
| Telegram capability | Main Mini App only | Main Mini App (customer storefront) + named direct-link Mini App (seller) | Two bots |
| Security boundary | Mode switch inside one bundle; seller code shipped to every customer | **Separate bundles, origins and session cookies/tokens; seller code never served to customers** | Separate, but two bot tokens and webhooks |
| Deep links | One `startapp` namespace for both | Customer: `?startapp=<store slug>`; seller: `/<seller app>?startapp=<task>` | Two namespaces |
| Notifications | One bot | **One bot, one chat for both roles** | Seller and customer chats split |
| Identity relationship | Same Telegram user may be customer and seller in one session | Same Telegram user, separate role contexts | Same |
| Gateway | Seller APIs exposed through the public customer gateway | Seller Mini App served by its own gateway route set; customer gateway allowlist unchanged | Same as B |
| Development effort | Medium (role switching, conditional bundles) | **Low to medium: reuse `seller-dashboard` components in a new Mini App shell** | High (two bot integrations) |
| Reuse | Customer app reused | **Customer app unchanged; seller dashboard code reused** | Reuse but duplicated bot logic |
| Maintainability | Mixed concerns in one app | **Clear ownership per app** | Two operational bots |

**Recommendation: option B** — one central bot, a customer Mini App (the existing main Mini App) and a separate seller Mini App (named direct link), built from shared packages (`@telecart/ui`, `@telecart/i18n`, `@telecart/api-client`, `@telecart/telegram`) with separate application shells. The existing seller web dashboard and the seller Mini App share screen components where the layout allows (mobile-first components work in both).

## 3. Applications after the change

| Application | Audience | Delivery | Authentication |
|---|---|---|---|
| Customer Mini App (existing) | Customers | Public customer gateway (unchanged allowlist) | Validated initData → customer session (FR-AUTH-005/006, unchanged) |
| **Seller Mini App (new)** | Sellers | Separate seller Mini App gateway route set (seller APIs only, no administrator routes) | Validated initData **plus** an active seller–Telegram link → seller session (§4) |
| Seller web dashboard (existing, optional) | Sellers preferring desktop | Seller web origin | Username and password (RD-B01) |
| Administrator dashboard (existing) | TeleCart staff | Internal only; never through any Mini App gateway | Password + mandatory TOTP |
| Central bot (existing) | Everyone | Webhook | Callback authorization per action (FR-NOTIF-013) |

## 4. Seller identity, linking, recovery and authorization

A validated Telegram identity **never grants seller permissions by itself**. Seller authority comes only from an explicit, active link between a Telegram user ID and a seller account (the IM2 `bot_link`/verification link model, extended).

| Scenario | Proposed flow (owner decision PR-01) |
|---|---|
| New seller starts in Telegram | Seller Mini App → validated initData → "Create your seller account": TeleCart creates a seller account bound to this Telegram user ID (unique), asks for terms acceptance; the Telegram account is verified at the same moment; phone by contact sharing (RD-K01). Recovery email and web password are requested as a recommended step after the first store (or required at publication — PR-01 option) |
| Existing seller (web account) | In the seller Mini App: "Link my existing account" → sign in once with username and password (in the Mini App) **or** confirm via the existing bot deep link from the web dashboard → link created; later launches sign in automatically |
| Daily use | initData validated server-side (HMAC; freshness; replay protection as IM1) → active link found → short-lived seller session scoped to the Mini App origin; sensitive actions still require recent re-authentication (FR-AUTH-017: in Telegram, a fresh initData plus a confirmation, or the password for payment-detail changes — PR-01) |
| Telegram account lost or changed | Recovery through the verified recovery email (FR-AUTH-009) and re-linking; if no recovery email exists, support-assisted recovery with verification evidence (OI-004) — the reason the recovery email should be required before publication |
| Unlinking | From either app; ends seller Mini App sessions immediately; audited |
| Same person as customer | Customer and seller contexts stay separate: separate sessions, separate origins, customer data never visible in seller contexts beyond store-scoped order data |

Authorization is unchanged: every seller API call checks store ownership and RLS tenant context server-side; bot callbacks keep single-use action tokens bound to seller, store, order and action.

## 5. Required changes (documented, not implemented)

| Area | Change |
|---|---|
| Backend — identity | `POST /seller/telegram-sessions` (initData → seller session when an active link exists); seller-account creation from validated initData; link existing account from the Mini App; seller-Mini-App session type with its own cookie or bearer scope; re-authentication rules for Telegram sessions |
| Backend — existing APIs | Reused as-is for stores, catalog, inventory, payments, fulfillment (they are role- and tenant-checked already); new endpoints later for orders and sales summary |
| Gateway | New seller Mini App route set (seller APIs only); customer allowlist unchanged; administrator routes never exposed |
| Frontend | New `apps/seller-miniapp` shell (Telegram theme, BackButton, bottom buttons, safe areas) reusing seller screens after the UX redesign; image capture/upload verified on all clients (spike S-1) |
| Bot | BotFather: register the seller Mini App short name; bot messages gain "Open in seller app" buttons; `startapp` routing to tasks (order, product, setup step) |
| Contract | New operations and security scheme for seller Telegram sessions; `x-telecart` metadata |
| Tests | Identity validation and linking tests (forged, replayed, unlinked, revoked), gateway allowlist tests for the new route set, acceptance suites for the seller Mini App |

## 6. Risks

| ID | Risk | Mitigation |
|---|---|---|
| R-1 | Photo upload inside Mini Apps may behave differently across Telegram clients | Spike S-1 on Android, iOS, Desktop before design approval; fallback: send the photo to the bot and pick it in the app |
| R-2 | Account takeover through a stolen Telegram account | Recovery email, re-authentication for payment details, alerts on new links, unlink everywhere |
| R-3 | Two Mini Apps confuse sellers who are also customers | Distinct names and icons; the bot menu button opens the right app per role |
| R-4 | initData freshness rules not specified by Telegram | Keep TeleCart's maximum age and replay protection (IM1, OI-060) |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 0.1.0 | 2026-12-18 | TASK-010 | Initial proposal. |
| 1.0.0 | 2026-12-19 | TASK-011 | Approved direction (RD-L01, RD-L02; ADR-033, ADR-034). |
