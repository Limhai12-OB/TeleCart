# TeleCart — Telegram Integration Architecture

| Attribute | Value |
|---|---|
| Document ID | TD-020 |
| Version | 1.4.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-23 |
| Purpose | Record Telegram platform verification (OI-029) and design the central bot and Mini App integration. |
| Related documents | [Integration Requirements](../01-requirements/INTEGRATION_REQUIREMENTS.md), [Telegram Bot Experience](../03-product-design/TELEGRAM_BOT_EXPERIENCE.md), [Authentication Architecture](AUTHENTICATION_ARCHITECTURE.md), [Event and Notification Architecture](EVENT_AND_NOTIFICATION_ARCHITECTURE.md) |
| Source references | PROMPT-005 §9.1, §28; RD-B11, RD-B12, RD-D07, RD-E15; OI-007, OI-029 |

---

> No live bot was created or configured. No Telegram account, token or chat was used.

## 1. Scope

One central TeleCart bot (no per-seller bots, P2 excluded), one Mini App (the customer storefront), webhook delivery of updates. The bot token and webhook secret exist only in server-side secret stores; frontends never see them.

## 2. Platform verification (OI-029)

Sources were read on **2026-12-17**. Bot API page dated "November 22, 2026, Bot API 10.5"; Mini Apps page top entry "June 11, 2026, Bot API 10.1". Status meanings: **Verified** = statement read verbatim on the official page; **Partially verified** = obtained from a summary of the official page during this task and must be re-read before implementation; **Unverified** = not stated on the pages read.

| # | Topic | Official source | Finding | Status | Design implication | Remaining uncertainty | Required implementation test |
|---|---|---|---|---|---|---|---|
| V-01 | Init data must be validated server-side | https://core.telegram.org/bots/webapps | `initData`: "A string with raw data transferred to the Mini App, convenient for validating data." Warning: "Validate data from this field before using it on the bot's server." `initDataUnsafe`: "Data from this field should not be trusted." | Verified | Only raw `initData` is accepted (ADR-014) | — | Tampered field rejected |
| V-02 | Validation algorithm | same | Secret key = HMAC-SHA-256 of bot token with key "WebAppData"; data-check-string = all fields except `hash`, sorted, `key=value`, joined by `\n`; compare hex HMAC with `hash` | Partially verified | Implement exactly; constant-time compare | Exact wording to re-read at IM1 | Known-answer test with a staging bot |
| V-03 | Third-party validation with `signature` (Ed25519) | same | Signature over `bot_id:WebAppData` + data-check-string with Telegram public keys (test and production keys listed on the page) | Partially verified | Not needed (TeleCart owns the bot token); optional later | Key values must be copied from the page, not from this document | — |
| V-04 | Freshness | same | "To prevent the use of outdated data, you can additionally check the auth_date field." No window prescribed | Partially verified | TeleCart window 5 min for session creation (RD-B11) | Client clock vs `auth_date` behavior on reopen | Reopen after > 5 min yields new init data |
| V-05 | Replay protection | — | No built-in replay protection described | Unverified (not stated) | Store payload hashes (§3) | — | Replay test |
| V-06 | Init data fields | same | Includes `query_id`, `user`, `auth_date`, `hash`, `signature`, `start_param`, `chat_instance`, `chat_type`, `can_send_after` | Partially verified | Parse defensively; ignore unknown fields | — | Field parsing tests |
| V-07 | `startapp` / `start_param` | same | "If a non-empty startapp parameter is included in the link, it will be passed to the Mini App in the start_param field and in the GET parameter tgWebAppStartParam." Link forms `https://t.me/botusername?startapp=command` and `https://t.me/botusername/appname?startapp=command&mode=compact` | Verified | Store links: `https://t.me/<bot>/<app>?startapp=<slug>`; slug ≤ 32 chars of `[a-z0-9-]` | Allowed characters and maximum length of `startapp` not stated on the pages read | Link with longest slug opens correct store |
| V-08 | `/start` deep link parameter | https://core.telegram.org/api/links | "Start parameter, up to 64 base64url characters." | Verified | Bot linking and Telegram verification tokens: 22-char base64url (fits) | — | Deep-link token round trip |
| V-09 | Webhook secret | https://core.telegram.org/bots/api | `secret_token`: "A secret token to be sent in a header 'X-Telegram-Bot-Api-Secret-Token' in every webhook request, 1-256 characters." Characters A-Z, a-z, 0-9, `_`, `-` | Verified | 64-char random secret; constant-time comparison | — | Missing/wrong header → 401, no processing |
| V-10 | Webhook ports, connections | same | Ports 443, 80, 88, 8443; `max_connections` 1–100 (default 40); `drop_pending_updates` | Verified | Use 443; `max_connections` ≈ 10 (proposed) to protect the single host | — | — |
| V-11 | Webhook retries and update retention | same | Telegram repeats failed requests and gives up "after a reasonable number of attempts"; undelivered updates "will not be kept longer than 24 hours" | Verified | Acknowledge quickly (200) after durable receipt; process idempotently | Exact retry count | Duplicate delivery test |
| V-12 | `update_id` | same | "Update identifiers start from a certain positive number and increase sequentially"; useful for ignoring repeated updates; after a week without updates the next id is random | Verified | De-duplicate by `update_id` primary key (not by "greater than last") | — | Same update twice → one effect |
| V-13 | Callback queries | same | Fields `id`, `from`, `message`, `inline_message_id`, `chat_instance`, `data`, `game_short_name`; `callback_data` "1-64 bytes"; must call `answerCallbackQuery` "even if no notification to the user is needed" | Verified | Opaque 22-char token in `callback_data`; always answer | — | Callback answered within limits |
| V-14 | Rate limits | https://core.telegram.org/bots/faq | Avoid > 1 message/s per chat; groups ≤ 20 messages/min; broadcasts ≈ 30 messages/s; 429 errors; `retry_after` in ResponseParameters | Verified | Sender throttle: 1/s per chat, 25/s global (proposed); honor `retry_after` | Paid broadcast limits differ between pages (not used) | 429 handling test |
| V-15 | Messaging users who have not started or blocked the bot | — | No explicit statement found; `my_chat_member` updates are received "when the bot is blocked or unblocked by the user" | Unverified | Treat 403 errors as `SUPPRESSED`; track `my_chat_member` to mark links BLOCKED; dashboard fallback (OI-007) | Exact error semantics | Blocked-bot test in staging |
| V-16 | Viewport | https://core.telegram.org/bots/webapps | `viewportHeight` "current height"; `viewportStableHeight` for pinned elements; `expand()`; `viewportChanged` with `isStateStable` | Verified | Layout uses stable height CSS variable | Desktop differences | Device matrix (OI-037) |
| V-17 | Safe areas | same | `safeAreaInset`, `contentSafeAreaInset`, events `safeAreaChanged`, `contentSafeAreaChanged` (Bot API 8.0) | Verified | CSS variables for insets; guard with `isVersionAtLeast('8.0')` | Older clients | Notch device test |
| V-18 | Back button | same | `BackButton` object controls a header back button; show/hide; click events | Verified (object); details partially verified | Bind to router history; hide at root | — | Back navigation test |
| V-19 | Theme | same | `themeParams`, `colorScheme` ("Either 'light' or 'dark'"), `themeChanged` event | Verified (colorScheme); event name partially verified | Map to tokens within contrast limits | — | Light/dark test |
| V-20 | Platform/version | same | `platform`, `version`, `isVersionAtLeast(version)` | Verified | Feature-gate newer APIs | — | — |
| V-21 | Phone sharing | same / Bot API | `requestContact` (Bot API 6.9+, partially verified); KeyboardButton `request_contact`: "the user's phone number will be sent as a contact when the button is pressed. Available in private chats only." (verified) | Verified (button) | Candidate phone verification method (OI-004); proof of control is an assumption | Whether a shared contact proves number ownership; spoofing via forwarded contacts must be rejected (contact `user_id` must equal sender) | Contact verification test |
| V-22 | Origin protection change | Bot API changelog | "The protection will be automatically enabled for all Mini Apps on July 20, 2026." (Mini App methods restricted to original origin) | Verified | Mini App must be served from the registered URL origin | Impact on staging origins | Staging bot with its own URL |
| V-23 | Notification provider acceptance | Bot API | A successful `sendMessage` returns the sent Message; delivery/reading not reported | Partially verified | "Provider accepted" = successful API response (RD-D07) | — | — |
| V-24 | Mobile vs desktop differences | — | Not documented as a list | Unverified | Test matrix (OI-037) | All | Device testing |

## 3. Store deep links and store resolution

```mermaid
sequenceDiagram
    autonumber
    participant U as Customer
    participant TG as Telegram client
    participant MA as Mini App
    participant API as TeleCart API
    U->>TG: taps https://t.me/<bot>/<app>?startapp=<slug>
    TG->>MA: open Mini App URL; initData.start_param = <slug>
    MA->>API: GET /public/stores/<slug>
    alt current slug
        API-->>MA: 200 store (Published or Paused)
    else retired slug within 90 days
        API-->>MA: 308 to current slug
    else unknown / Draft / Suspended / Closed
        API-->>MA: 404 or unavailable notice (SCR-CUS-020)
    end
    MA->>API: POST /customer/auth/telegram-sessions {initData} (when identity is needed)
```

`start_param` is validated against the slug pattern before use; it never carries ids, prices or other trusted data.

## 4. Seller bot linking and unlinking (RD-B12)

```mermaid
sequenceDiagram
    autonumber
    participant S as Seller (dashboard)
    participant API as TeleCart API
    participant TG as Telegram
    participant B as Bot webhook handler
    S->>API: POST /seller/telegram-link/tokens (session, CSRF)
    API-->>S: url = https://t.me/<bot>?start=<token22> (expires 10 min, single use)
    S->>TG: opens link, presses Start
    TG->>B: update {message: "/start <token22>", from.id, chat.id}
    B->>API: consume token (hash match, unexpired, unused)
    alt Telegram verification pending for this seller
        API->>API: verify from.id equals the verification identity or record it (FR-ONB-002)
    end
    API->>API: upsert bot_link(seller, from.id, chat.id) ACTIVE; previous link UNLINKED; audit
    B->>TG: sendMessage "Linked to TeleCart" (via outbox)
```

Unlink from the dashboard sets the link `UNLINKED` (orders, storefront and dashboard access unaffected). `my_chat_member` updates with status `kicked` mark the link `BLOCKED`. Relinking repeats the flow. Telegram verification for onboarding uses the same mechanism with purpose `TELEGRAM_VERIFICATION`; it never creates a login path.

## 5. Mini App initialization (client)

1. Load the Telegram WebApp script (CSP allow-listed origin) and call `ready()`.
2. Read `platform`, `version`, `colorScheme`, `themeParams`, insets; set CSS variables; subscribe to `themeChanged`, `viewportChanged`, `safeAreaChanged`, `contentSafeAreaChanged` when supported.
3. Resolve store from `start_param`; browse as guest.
4. Exchange `initData` for a session when needed; keep the token in memory.
5. Bind `BackButton` to router history; `enableClosingConfirmation()` during checkout submission and evidence upload (supported versions only).
6. Never use `initDataUnsafe` for authorization; display-only fallback for the user's first name is acceptable.

## 6. Webhook processing and callback authorization

```mermaid
sequenceDiagram
    autonumber
    participant TG as Telegram
    participant W as Webhook endpoint
    participant DB as PostgreSQL
    participant SVC as Order/Fulfillment services
    TG->>W: POST /api/v1/integrations/telegram/webhook (secret header)
    W->>W: constant-time secret check (else 401, no processing)
    W->>DB: INSERT telegram_update_receipt(update_id) ON CONFLICT DO NOTHING
    alt duplicate update
        W-->>TG: 200 (no effect)
    else new callback_query
        W->>DB: lookup bot_action_token(data) unexpired, unconsumed
        W->>DB: lookup ACTIVE bot_link with telegram_user_id = from.id and seller = token.seller
        W->>SVC: invoke command (e.g. acceptOrder) as the seller, with idempotency key = token id
        SVC->>DB: same guards as dashboard (restriction RD-G06, dispatch guard RD-G02, payment gate)
        W->>DB: mark token consumed (same transaction as the command)
        W->>TG: answerCallbackQuery + edit message (via outbox; immediate answer attempted inline with short timeout)
        W-->>TG: 200
    end
```

| Rule | Detail |
|---|---|
| Authentication | Secret header only; IP allow-listing not relied upon |
| Fast acknowledgment | Commands are short local transactions; outbound messages via outbox; the webhook returns 200 even when the business command is refused (refusal is communicated to the user) to prevent Telegram retries of a handled update |
| Authorization | `from.id` must equal the linked seller's Telegram id; token bound to seller, store, order and action; expired/consumed → "This action is no longer available" + dashboard link (TELEGRAM_BOT_EXPERIENCE) |
| Idempotency | Update de-duplication + single-use token + state-conditional transitions |
| Unknown updates | Logged (type only) and ignored |
| Text messages | Only `/start <token>`, `/help` and language commands; everything else returns a help message (no free-text processing) |

## 7. Notification delivery

Outbox consumer creates `notification` rows (TD-022); the sender calls `sendMessage` with inline keyboards carrying action tokens; success → `PROVIDER_ACCEPTED` with `message_id`; 429 → `RETRY_SCHEDULED` after `retry_after`; 5xx/network → retry with exponential backoff (1 s, 5 s, 30 s, 2 min, 10 min; max 6 attempts, proposed) within the 5-minute target where possible; 403/blocked/chat not found → `SUPPRESSED` and link marked BLOCKED; 400 invalid → `FAILED` + alert. Customer messages are sent only when permitted (OI-007): the customer has interacted with the bot or Mini App in a way that allows messages (`can_send_after` and `allows_write_to_pm` semantics to verify); otherwise suppressed with dashboard/Mini App fallback (FR-NOTIF-015). Test orders never produce customer messages.

```mermaid
sequenceDiagram
    participant O as Outbox relay
    participant N as Notification sender
    participant TG as Telegram Bot API
    O->>N: notification PENDING
    N->>TG: sendMessage
    TG-->>N: 429 retry_after=3
    N->>N: RETRY_SCHEDULED (+3 s)
    N->>TG: sendMessage
    TG-->>N: 403 bot was blocked
    N->>N: SUPPRESSED; bot_link BLOCKED; dashboard feed keeps the item
```

## 8. Secret rotation

| Secret | Rotation | Procedure |
|---|---|---|
| Bot token | On suspicion or yearly (proposed) | Revoke via BotFather, update secret store, restart; customer sessions created with the old token remain valid until expiry (validation happens only at creation) |
| Webhook secret | On suspicion or quarterly (proposed) | Generate, call `setWebhook` with new secret, accept old+new for 10 minutes |
| Action tokens | n/a | Short-lived, single use |

Bot token and webhook secret are never logged; staging uses a separate test bot (RD-D11).

## 9. Audit logging

Bot linking, unlinking, blocked detection, every bot-initiated business command (with `actor_type = BOT`, seller id, update id) and refused callbacks are audited or logged as security events.

## 10. Development bot, customer gateway and temporary tunnel (TASK-007.1)

Development only. Telegram opens Mini Apps from an HTTPS URL, so a temporary tunnel exposes **one** local service: the customer-only gateway. Nothing here is a deployment.

```
Telegram client ──HTTPS──▶ Cloudflare Quick Tunnel (random *.trycloudflare.com, no account)
                          └─▶ telegram-gateway (Caddy, 127.0.0.1:3100, compose profile "telegram")
                                ├─ built customer Mini App (frontend/apps/customer-miniapp/dist, read-only)
                                └─ allowlist → backend (host port TELECART_HTTP_PORT):
                                     POST   /api/v1/customer/auth/telegram-sessions
                                     DELETE /api/v1/customer/auth/session
                                     GET    /api/v1/customer/me
                                     PATCH  /api/v1/customer/me/preferences
```

| Control | Implementation (`infrastructure/telegram/Caddyfile`) |
|---|---|
| Route allowlist | Exact path + method; requests are rewritten to the canonical path; every other `/api/*` → 404 problem; `/actuator`, `/management`, `/mailpit`, `/admin`, `/seller` → 404 |
| Ambiguous paths | Any `%`, `..`, `//`, `\`, `;` or `/.` in the raw path → 400 before routing |
| Methods | Static content GET/HEAD only (others 405); API per allowlist |
| Credentials | `Cookie`, `Origin`, `Referer`, `X-Forwarded-Host` removed before forwarding; `Set-Cookie` removed from responses; bearer token only |
| Forwarding | Client `X-Forwarded-*` never trusted; gateway sets `X-Forwarded-For`; backend `TELECART_TRUSTED_PROXIES` stays empty (all tunnel users share one throttle bucket in development) |
| Limits and headers | 16 KB request bodies; CSP (`script-src 'self' https://telegram.org`, `frame-ancestors https://web.telegram.org`), nosniff, no-referrer, short HSTS, no `Server` |
| Container | Read-only filesystem, all capabilities dropped except `NET_BIND_SERVICE` (required by the Caddy binary), loopback port only |
| Tunnel | `cloudflare/cloudflared:2026.12.2` quick tunnel to `http://telegram-gateway:3100` only; testing-only service with no uptime guarantee, 200 in-flight requests, new hostname on every start (Cloudflare documentation, checked 2026-12-18) |

Automated checks: `frontend/e2e/gateway.spec.ts` (allowlist, private routes, methods, encoded/traversal paths, body limit, forwarding with a signed payload and replay refusal); runs in CI against the gateway (no tunnel in CI).

### 10.1 Commands

| Command | Effect |
|---|---|
| `scripts/dev.sh telegram-up` | Builds the customer Mini App and starts the gateway on `127.0.0.1:3100` (backend must be running) |
| `scripts/dev.sh telegram-tunnel` | Starts the quick tunnel and prints the temporary `https://…trycloudflare.com` URL |
| `scripts/dev.sh telegram-menu` | Sets the bot menu button "Open TeleCart" to the current tunnel URL (Bot API `setChatMenuButton`) |
| `scripts/dev.sh telegram-status` | Gateway/tunnel state, tunnel URL, bot username and menu-button URL (`getMe`, `getChatMenuButton`); the token is never printed |
| `scripts/dev.sh telegram-down` | Stops tunnel and gateway; the old URL stops working (verified: Cloudflare 530) |
| `scripts/dev.sh telegram-webhook` | Registers `<tunnel URL>/api/v1/integrations/telegram/webhook` with the secret token from `.env` after readiness checks (§10.5); pending updates are kept |
| `scripts/dev.sh telegram-webhook-off` | Deletes the webhook (Bot API `deleteWebhook`); pending updates are kept |

After changing the Mini App, run `telegram-up` again (rebuild); the tunnel can stay up. Each new tunnel has a new URL: run `telegram-menu` (or update BotFather) again.

### 10.2 Development bot (owner actions)

1. In Telegram open **@BotFather** → `/newbot` → name `TeleCart Dev` → a username ending in `bot` (for example `TeleCartDevBot`, if available). BotFather returns the token.
2. Put the token **only** in the Git-ignored `.env`: `TELECART_TELEGRAM_BOT_TOKEN=<token>` (replaces the synthetic value). Never paste it into chat, screenshots, code or commits. Restart the backend (`scripts/dev.sh backend`).
3. `scripts/dev.sh telegram-up`, then `scripts/dev.sh telegram-tunnel`.
4. Set the launch button: either `scripts/dev.sh telegram-menu`, or in BotFather `/mybots` → the bot → **Bot Settings → Menu Button** → enter the tunnel URL and the title `Open TeleCart`. (BotFather also offers **Configure Mini App / Main Mini App**; the menu button is the simplest launch path for this test.)
5. `scripts/dev.sh telegram-status` must show the bot username and the menu button URL.
6. Open the bot in Telegram, tap **Open TeleCart**, and check: the app opens, the greeting shows your Telegram first name, light and dark Telegram themes, close and reopen, reload.
7. When finished: `scripts/dev.sh telegram-down`. To stop using the real bot locally, put the synthetic token back (or run `scripts/dev.sh setup` after removing the line).

Automated tests keep using synthetic tokens; the real token is used only by the locally running backend.

### 10.3 Known behaviour to confirm live (OI-052, OI-060)

Reopening a Mini App gives fresh `initData`. A **reload inside the same launch** may present the same `initData` again; the server then refuses it as a replay (decision I4: consumed payloads are rejected), and the app asks the customer to close and reopen TeleCart. If live testing shows reloads are common, an owner decision is needed (OI-060); the code does not weaken replay protection.

### 10.4 Live verification record (owner-confirmed, 2026-12-18)

| Check | Result |
|---|---|
| Development bot | `@TeleCartDevBot` (BotFather); real token only in the Git-ignored `.env`; `getMe` accepted the token; menu button "Open TeleCart" (`web_app`) pointed at the temporary tunnel URL (URL not recorded) |
| Launch from the bot menu inside the Telegram app | PASS (owner) |
| Automatic Telegram authentication (server-validated `initData`, customer session) | PASS (owner) |
| Light and dark Telegram themes | PASS (owner) |
| Close and reopen | PASS (owner) |
| Reload | PASS (owner) — replay protection unchanged (OI-060 mitigated for this client) |
| English and Khmer switching | PASS (owner) |

Evidence is the product owner's confirmation on their own Telegram client; client platform and version were not recorded. No token or tunnel URL is stored in Git. Security behaviour was not changed for this test.

### 10.5 Webhook registration, hostname changes and the Main Mini App (IM2 closure A8, RD-K09)

The development environment keeps Cloudflare Quick Tunnels (RD-K09). Each tunnel has a new random hostname, so every new tunnel needs the menu button (or Main Mini App URL) and the webhook registered again.

| Step | What `scripts/dev.sh` does |
|---|---|
| URL validation | The tunnel URL must be an `https://` origin (host, optional port, no path); anything else stops with exit code 2 |
| Readiness | Before calling the Bot API, the script waits until the hostname resolves locally **and** the gateway answers through the tunnel with HTTP 200: up to `TELECART_TUNNEL_READY_ATTEMPTS` (default 12) checks, 5 s apart; failure stops with exit code 1 |
| Bounded retries | `setWebhook`, `setChatMenuButton` and `deleteWebhook` are attempted up to `TELECART_BOT_API_ATTEMPTS` (default 4) times; only "failed to resolve host" is retried (20 s apart). Any other refusal stops at once with a nonzero exit |
| Secrets | The bot token and webhook secret are read from `.env` and never printed; error output contains only Telegram's description |
| Updates | `drop_pending_updates` is false: registering or removing the webhook does not discard updates waiting at Telegram |
| No automation beyond the Bot API | The script never restarts a tunnel on its own and does not automate BotFather |

**"Failed to resolve host" from `setWebhook`.** Observed during IM2 live testing right after a new tunnel was created, while the hostname already resolved locally. Working hypothesis (not verified): Telegram's resolvers cached the brand-new hostname as non-existent. Mitigation: wait for readiness (above), retry a few times, and if it persists, start a fresh tunnel (`telegram-down`, `telegram-up`, `telegram-tunnel`), wait about 60 s, then register again.

**Main Mini App (owner action in BotFather; no API exists for it).** For the deep link `https://t.me/<bot>?startapp=<slug>` the bot needs a Main Mini App: BotFather → `/mybots` → the bot → **Bot Settings → Configure Mini App → Enable Mini App** → enter the current tunnel URL. After every new tunnel, edit that URL again (BotFather → the bot → **Bot Settings → Configure Mini App → Edit Mini App URL**). The menu button can be updated with `scripts/dev.sh telegram-menu`. Both point only at the customer gateway; the seller and administrator dashboards are never exposed through the tunnel.

**After a hostname change, in order:** `telegram-tunnel` (new URL) → BotFather Main Mini App URL → `telegram-menu` → `telegram-webhook` → `telegram-status` shows the new URL for menu and webhook.

### 10.6 IM2 live verification record (owner-reported, 2026-12-18)

| Check | Result |
|---|---|
| Gateway, tunnel, menu button and webhook | PASS (owner) |
| Telegram account verification by deep link | PASS (owner) |
| Phone verification by Telegram contact sharing (RD-K01) | PASS (owner); the recorded number is the one Telegram holds for the account, not proof of SIM possession |
| Submission, administrator approval with a fresh TOTP, "Verified seller" shown, duplicate submission disabled | PASS (owner) |
| Unpublished store opened through the Main Mini App deep link | PASS (owner): unavailable screen without private information. A screenshot is not proof of backend authorization; automated tests cover the server refusal |

Evidence is the product owner's report; client platform and version were not recorded. No token, secret, tunnel URL or phone number is stored in Git.

## PROMPT-014B.3 note

For the MVP the bot sends seller order notifications with a View order action only (RD-P03, D5.3-A1); no callback changes an order. Callback handling that remains (for example notification preferences) keeps its authentication, authorization and idempotency.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft; OI-029 verification record. |
| 1.1.0 | 2026-12-18 | TASK-007.1 | §10 development bot, customer-only gateway, temporary tunnel and live-verification procedure. |
| 1.2.0 | 2026-12-18 | TASK-007.1 | §10.4 owner-confirmed live verification record. |
| 1.3.0 | 2026-12-18 | TASK-009 | §10.1 webhook commands; §10.5 webhook readiness, bounded retries, hostname changes and the BotFather Main Mini App (A8, RD-K09); §10.6 IM2 live verification record (owner-reported). |
| 1.4.0 | 2026-12-23 | TASK-014B.3 | View order only for seller order notifications (RD-P03). |
