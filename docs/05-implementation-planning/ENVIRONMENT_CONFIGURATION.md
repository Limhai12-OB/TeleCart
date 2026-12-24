# TeleCart — Environment Configuration

| Attribute | Value |
|---|---|
| Document ID | IMP-004 |
| Version | 1.8.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-24 |
| Purpose | Configuration conventions, environment variable catalog, platform setting keys and fail-fast validation. |
| Related documents | [Infrastructure and Deployment](../04-technical-design/INFRASTRUCTURE_AND_DEPLOYMENT_ARCHITECTURE.md), [Security Architecture](../04-technical-design/SECURITY_ARCHITECTURE.md), [CI/CD Design](CI_CD_DESIGN.md) |
| Source references | PROMPT-005 §36; NFR-MAINT-005, NFR-MAINT-007, NFR-SEC-012 |

---

> Placeholders only. No real secret, hostname or account appears in this document or in any `.env.example`.

## 1. Conventions

- Deployment configuration via environment variables prefixed `TELECART_` (mapped to Spring properties); frontend build-time variables prefixed `VITE_` (public values only — never secrets).
- Secrets come from the environment's secret store; local development uses `.env` files ignored by Git (`.gitignore` already excludes `.env`).
- Business-adjustable values (limits, deadline bounds, rate limits, feature flags, retention) live in `platform_setting` (§3), not in environment variables.
- Each environment (local, staging, production) has **distinct** credentials, databases, buckets and Telegram bots (RD-D11).

## 2. Environment variable catalog

Secret classification: **S** secret, **C** confidential (not secret but not public), **P** public.

| Name | Purpose | Type | Required in | Class | Validation | Safe placeholder | Rotation |
|---|---|---|---|---|---|---|---|
| `TELECART_PROFILE` | `local`/`staging`/`production` | enum | all | P | one of list | `local` | — |
| `TELECART_ROLES` | `web`, `worker` or both | list | all | P | subset | `web,worker` | — |
| `TELECART_HTTP_PORT` | App port | int | all | P | 1024–65535 | `8080` | — |
| `TELECART_MANAGEMENT_PORT` | Actuator port (private) | int | all | P | ≠ HTTP port | `8081` | — |
| `TELECART_PUBLIC_API_BASE_URL` | Public API URL for links | URL | staging, prod | P | https in prod | `https://api.example.test` | — |
| `TELECART_APP_URLS` | Customer, seller, admin app origins | URL list | all | P | https in prod | `https://shop.example.test,…` | — |
| `TELECART_ALLOWED_ORIGINS` | CORS/Origin allow-list | URL list | all | P | no wildcard | same as app URLs | — |
| `TELECART_DB_URL` | JDBC URL | URL | all | C | `sslmode=require` in prod | `jdbc:postgresql://localhost:5432/telecart` | — |
| `TELECART_DB_USERNAME` / `TELECART_DB_PASSWORD` | App role `telecart_app` | string | all | S (password) | non-empty | `telecart_app` / `change-me-local-only` | On suspicion; yearly (proposed) |
| `TELECART_DB_MIGRATION_USERNAME` / `_PASSWORD` | Owner role for Flyway job | string | all | S | non-empty; not equal to app user | `telecart_owner` / `change-me-local-only` | As above |
| `TELECART_DB_POOL_MAX` | Hikari max pool | int | all | P | 2–100 | `20` | — |
| `TELECART_SESSION_COOKIE_DOMAIN` | Not used with `__Host-` cookies | — | — | — | must be empty | — | — |
| `TELECART_CSRF_SECRET` | CSRF token signing (if signed tokens) | base64 ≥ 32 bytes | all | S | length | `<generate-locally>` | On suspicion |
| `TELECART_CURSOR_HMAC_KEY` | Signs pagination cursors | base64 ≥ 32 bytes | all | S | length | `<generate-locally>` | Rotation with dual-key window |
| `TELECART_ENCRYPTION_KEYS` | Envelope encryption keys (bank account numbers, MFA secrets) with key ids | key list | all | S | ≥ 1 active key, 256-bit | `<generate-locally>` | Yearly + re-encryption job |
| `TELECART_IP_HASH_KEY` | Keyed hash of IP prefixes | base64 | all | S | length | `<generate-locally>` | Yearly |
| `TELECART_STORAGE_ENDPOINT` | S3 endpoint | URL | all | C | URL | `http://localhost:9000` | — |
| `TELECART_STORAGE_REGION` | Region | string | all | P | — | `local` | — |
| `TELECART_STORAGE_PUBLIC_BUCKET` / `_PRIVATE_BUCKET` | Bucket names | string | all | P | distinct | `tc-local-public-media` / `tc-local-private` | — |
| `TELECART_STORAGE_ACCESS_KEY` / `_SECRET_KEY` | Storage credentials | string | all | S | non-empty | `local-access-key` / `local-secret-key` | On suspicion; yearly |
| `TELECART_MEDIA_PUBLIC_BASE_URL` | CDN/public URL for derivatives | URL | all | P | https in prod | `http://localhost:9000/tc-local-public-media` | — |
| `TELECART_TELEGRAM_BOT_TOKEN` | Central bot token | string | staging, prod (local optional) | S | format check | `<test-bot-token-from-botfather>` | On suspicion (TD-020 §8) |
| `TELECART_TELEGRAM_BOT_USERNAME` | Bot username for links | string | all | P | — | `example_test_bot` | — |
| `TELECART_TELEGRAM_MINIAPP_SHORT_NAME` | Mini App short name for `t.me/<bot>/<app>` | string | all | P | — | `shop` | — |
| `TELECART_TELEGRAM_WEBHOOK_SECRET` | Webhook secret header value | 64 chars `[A-Za-z0-9_-]` | staging, prod | S | charset/length (V-09) | `<generate-locally>` | Quarterly (proposed) |
| `TELECART_TELEGRAM_API_BASE_URL` | Bot API base (stub in tests) | URL | all | P | https | `https://api.telegram.org` | — |
| `TELECART_EMAIL_PROVIDER` | `smtp` / provider adapter | enum | all | P | list | `smtp` | — |
| `TELECART_SMTP_HOST`/`_PORT`/`_USERNAME`/`_PASSWORD` | Email delivery | mixed | all | S (password) | — | `localhost` / `1025` / — / — | On suspicion |
| `TELECART_EMAIL_FROM` | Sender address | email | all | P | domain authenticated (SPF/DKIM) in prod | `no-reply@example.test` | — |
| `TELECART_MONITORING_DSN` | Error tracking DSN | string | staging, prod | C | — | empty | On suspicion |
| `TELECART_METRICS_EXPORT` | Metrics exporter config | string | staging, prod | C | — | `prometheus` | — |
| `TELECART_LOG_LEVEL` | Root level | enum | all | P | INFO in prod | `INFO` | — |
| `TELECART_BACKUP_*` | Backup tool targets and keys (ops host only, not app) | mixed | prod | S | — | — | Yearly |
| `TELECART_FEATURE_FLAGS_BOOTSTRAP` | Initial flag defaults on first start | JSON | all | P | schema | `{}` | — |
| `VITE_API_BASE_URL` | Frontend API base | URL | all | P | — | `/api/v1` | — |
| `VITE_APP_KIND` | `customer`/`seller`/`admin` | enum | all | P | — | `customer` | — |
| `VITE_MEDIA_BASE_URL` | Media CDN | URL | all | P | — | as above | — |

## 3. Platform setting keys (database, administrator-managed)

| Key | Default | Source |
|---|---|---|
| `limits.stores_per_seller` | 3 | RD-E02 |
| `limits.products_per_store` | 500 | RD-E02 |
| `limits.variants_per_product` | 100 | RD-E02 |
| `limits.images_per_product` | 10 | RD-E02 |
| `deadlines.confirmation_hours` (+ min/max bounds) | 24 | RD-A01, RD-B10 |
| `deadlines.payment_minutes` (+ bounds) | 30 | RD-A02, RD-B10 |
| `deadlines.reconciliation_window_hours` | 24 | RD-A02 |
| `ratelimits.*` | RD-D08 values | RD-D08 |
| `security.reauth_window_minutes` | 10 (proposed) | OI-036 |
| `cancellation.system-withdrawal.enabled-conditions` | `[]` (empty — disabled) | RD-G04 |
| `features.converted_price_display` | false | RD-C05 |
| `features.customer_directory_export` | false | OI-042 |
| `features.map_pin` | false until OI-040 | RD-E15 |
| `retention.*` | RD-E07 provisional values; destructive jobs `enabled=false` | RD-E07, OI-008 |
| `refunds.acknowledge_target_hours` / `initiate_target_business_days` | 24 / 3 | RD-A10 |
| `support.ack_targets` | RD-E10 values | RD-E10 |

## 4. Fail-fast startup validation

In `staging` and `production` the application refuses to start when: any **S** variable is missing or equals a placeholder; DB URL lacks TLS; allowed origins contain `*` or `http://`; Telegram token/secret missing; encryption keys shorter than 256 bits; bucket names equal across public/private; management port equals HTTP port; the app DB user is the migration owner; RLS is not enabled on tenant tables (startup check query); Flyway reports pending migrations. Local profile warns instead of failing for optional integrations.

## 5. Variables implemented in IM0

The implemented names refine §2 (§2 remains the long-term catalog). Templates: `/.env.example` (placeholders only); local `.env` is Git-ignored.

| Variable | Used by | Purpose |
|---|---|---|
| `POSTGRES_SUPERUSER_PASSWORD` | Compose PostgreSQL | Container bootstrap only; never used by the application |
| `TELECART_DB_MIGRATION_USER` / `TELECART_DB_MIGRATION_PASSWORD` | Flyway | Schema owner `telecart_owner` |
| `TELECART_DB_APP_USER` / `TELECART_DB_APP_PASSWORD` | Application datasource | Runtime role `telecart_app` (no superuser, no BYPASSRLS) |
| `TELECART_DB_URL`, `TELECART_DB_POOL_MAX` | Application | JDBC URL and pool size |
| `TELECART_ENVIRONMENT` | Application | `local`, `test`, `ci`, `staging`, `production` (validated) |
| `TELECART_ALLOWED_ORIGINS` | Application | CORS allow-list (no wildcard; https only outside local/test/ci) |
| `TELECART_HTTP_PORT` / `TELECART_HTTP_ADDRESS` | Application | Default `8080` on `127.0.0.1` (`0.0.0.0` only inside containers) |
| `TELECART_MANAGEMENT_PORT` / `TELECART_MANAGEMENT_ADDRESS` | Actuator | Health probes on `8081`, `127.0.0.1` by default |
| `TELECART_DB_PORT`, `TELECART_CUSTOMER_PORT`, `TELECART_SELLER_PORT`, `TELECART_ADMIN_PORT` | Compose, Vite | Alternative ports when defaults are occupied |
| `TELECART_API_PROXY_TARGET` | Vite dev/preview, Playwright | Backend URL for the `/api` proxy (default `http://localhost:8080`) |
| `VITE_API_BASE_URL` | Frontend build | Overrides the same-origin `/api/v1` base |

Fail-fast in IM0: missing database passwords stop startup (no defaults); `TeleCartProperties` rejects unknown environments, wildcard or malformed origins, and plain-HTTP origins outside local/test/ci; Flyway validates migrations on start. The remaining §4 checks (secret placeholders, TLS, RLS presence) are added with the staging configuration.

## 6. Variables added in IM1

| Variable | Default (local) | Purpose |
|---|---|---|
| `TELECART_ENCRYPTION_KEYS` | none — required; `scripts/dev.sh setup` generates a random local key | Key ring `keyId:base64(32 bytes)[,…]` for AES-256-GCM (TOTP secrets, queued email recipients/links) and derived HMAC keys (CSRF, throttle digests). Never in the database or Git |
| `TELECART_ENCRYPTION_ACTIVE_KEY_ID` | `k1` | Key used for new encryptions (rotation: add a key, switch the id, keep the old key for decryption) |
| `TELECART_TELEGRAM_BOT_TOKEN` | empty (Telegram sign-in refused) | Bot token for Mini App init-data validation. Local and CI use a **synthetic** token generated by `scripts/dev.sh setup`; required outside local/test/ci; never sent to the frontend |
| `TELECART_MAIL_ENABLED` | `false` (`.env.example`: `true`) | Enables outbox email delivery |
| `TELECART_SMTP_HOST` / `TELECART_SMTP_PORT` / `TELECART_SMTP_USERNAME` / `TELECART_SMTP_PASSWORD` | `127.0.0.1` / `1025` / empty | SMTP server (local Mailpit; production provider open, OI-056) |
| `TELECART_MAIL_FROM` | `TeleCart <no-reply@telecart.invalid>` | Sender address |
| `TELECART_SELLER_APP_URL` / `TELECART_ADMIN_APP_URL` | `http://localhost:3001` / `http://localhost:3002` | Base of email links (never derived from the request Host header); https required outside local/test/ci |
| `TELECART_TELEGRAM_SELLER_APP_URL` | empty | HTTPS address of the Seller Mini App for the "View order" button in the seller's order notice (PROMPT-016A). Empty or not HTTPS: the notice is sent as text only, never with a broken link |
| `TELECART_RATE_LIMIT_PUBLIC_CATALOG` / `_AUTHENTICATED` / `_CHECKOUT` / `_CHECKOUT_NETWORK` | `120` / `120` / `5` / `60` per minute | Backend rate limits (PROMPT-016A): public store reads per network prefix; customer calls per customer; new order requests per customer and per network prefix. Provisional until load testing (OI-036); `0` disables one; the e2e profile raises them |
| `TELECART_ORDER_EXPIRY_INTERVAL` | `30s` | How often the job expires order requests past their seller confirmation deadline |
| `TELECART_TRUSTED_PROXIES` | empty | Exact peer addresses whose `X-Forwarded-For` is trusted (otherwise ignored) |
| `TELECART_COOKIE_SECURE`, `TELECART_SELLER_COOKIE_NAME`/`_PATH`, `TELECART_ADMIN_COOKIE_NAME`/`_PATH`, `TELECART_DEVICE_COOKIE_NAME`/`_PATH`, `TELECART_CSRF_COOKIE_NAME` | local values (`tc_sid` …) | Production must set `Secure` and `__Host-` names with `Path=/` (startup check) |
| `TELECART_SELLER_IDLE_TIMEOUT` | `30m` (hard limit ≤ 30 min) | Seller idle lock |
| `TELECART_ARGON2_MEMORY_KIB` / `TELECART_ARGON2_ITERATIONS` | `19456` / `2` (minimums enforced) | Argon2id cost (re-benchmark per host, OI-053) |
| `TELECART_TERMS_VERSION` | `provisional-2026-12` | Seller terms version accepted at registration (OI-057) |
| `TELECART_MAILPIT_SMTP_PORT` / `TELECART_MAILPIT_UI_PORT` | `1025` / `8025` | Local Mailpit ports (Compose) |
| `TELECART_E2E_*` (`ADMIN_PASSWORD`, `ADMIN_PREFIX`, `CUSTOMER_PORT`, `SELLER_PORT`, `ADMIN_PORT`, `MAILPIT_URL`) | — | Browser tests only; the administrator test password is generated per run and never stored |

All other security parameters are under `telecart.identity.*` in `application.yml` (TD-018 §3) and validated at startup (hard limits cannot be exceeded). Profile `e2e` (browser tests only) shortens the seller idle lock to 1 minute and relaxes per-network limits; it is refused outside local/test/ci.

Fail-fast additions in IM1: missing or malformed encryption keys; missing throttle policies; outside local/test/ci also non-`__Host-` or non-`Secure` cookies, plain-HTTP application URLs, a missing Telegram bot token and the `e2e` profile.

## 7. Variables added in TASK-007.1

| Variable | Default | Purpose |
|---|---|---|
| `TELECART_TELEGRAM_BOT_TOKEN` | synthetic (generated) | Existing variable. For live Mini App tests the owner replaces it with the **development** bot's token in `.env` only; tests keep synthetic tokens |
| `TELECART_TELEGRAM_GATEWAY_PORT` | `3100` | Loopback port of the customer-only gateway |
| `TELECART_E2E_GATEWAY_URL` | unset | Enables `e2e/gateway.spec.ts` (CI: `http://127.0.0.1:3100`) |

## 8. Variables added in TASK-014A

| Variable | Default | Purpose |
|---|---|---|
| `TELECART_SELLER_MINIAPP_PORT` | `3003` | Dev and preview port of the Seller Mini App |
| `TELECART_SELLER_GATEWAY_PORT` | `3200` | Loopback port of the seller-only gateway (compose profile `telegram-seller`) |
| `TELECART_E2E_SELLER_APP_PORT` | `3003` | Seller Mini App port for the browser tests |
| `TELECART_E2E_SELLER_GATEWAY_URL` | unset | Enables `e2e/seller-gateway.spec.ts` (CI: `http://127.0.0.1:3200`) |
| `TELECART_ALLOWED_ORIGINS` | adds `http://localhost:3003` | The default and `.env.example` include the Seller Mini App. An existing `.env` that sets this variable keeps its own list: add `http://localhost:3003` there by hand if needed |

## 9. Isolated Seller Mini App test environment (TASK-014A.1)

`scripts/seller-test.sh` keeps its own configuration in `.seller-test/` (git-ignored, mode 600): `seller-test.env` (generated database passwords, encryption key, webhook secret, a synthetic bot token) and `bot.env` (the dedicated test bot's token and username, written by `set-bot`). Ports are fixed: PostgreSQL 55460, Mailpit 11050/18050, backend 18380/18381, seller gateway 13230. The script ignores `TELECART_*` variables of the calling shell, forces Telegram message delivery off, and refuses the development bot's token. See [PDV2-021](../07-product-design-v2/SELLER_MINI_APP_READINESS.md) §6.4a.

## 10. Variables added in PROMPT-014B

| Variable | Default | Purpose |
|---|---|---|
| `TELECART_TELEGRAM_KNOWN_SELLERS_ONLY` | `false` | When `true`, the bot handles messages only from enrolled test participants (Telegram accounts with an active seller sign-in link, or verified for a seller); others are ignored and get no answer. Set by `seller-test.sh`; not for production |
| `TELECART_TELEGRAM_WEBHOOK_MAX_PER_MINUTE` | `0` (off) | Webhook requests accepted per minute per backend instance (in memory); more get 429 before the secret is checked. `seller-test.sh` sets 120 |
| `TELECART_STORE_CUSTOMER_BOT_USERNAME` | the bot username | Bot used for customer store links (`telegramLink`). Empty: no store link is generated. `seller-test.sh` sets it empty, so the seller test bot never appears in a customer link |
| `TELECART_SELLER_WEBHOOK` (seller gateway) | `off` | `on` makes the seller gateway forward `POST /api/v1/integrations/telegram/webhook` (64 KB). Only `seller-test.sh messaging-on --confirmed` sets it |

`seller-test.sh` messaging mode also sets `TELECART_TELEGRAM_DELIVERY_ENABLED=true` while the flag file `.seller-test/messaging-on` exists; `messaging-off`, `tunnel-stop` and `down` remove the webhook and the flag (PDV2-021 §6.4a step 3).

## 11. Background process and environment lifecycle

Operational detail for [AGENTS.md §14b](../../AGENTS.md#14b-background-processes-and-environment-lifecycle).

### 11.1 TeleCart environments

| Environment | What runs | Started by | Ports (loopback) | Stop without losing data |
|---|---|---|---|---|
| Development | `telecart-postgres-1`, `telecart-mailpit-1`, `telecart-seller-gateway-1`; `scripts/dev.sh backend` (8080), `scripts/dev.sh frontend` (3000 to 3002), `scripts/dev.sh frontend seller-app` (3003) | Owner | 5432, 1025, 8025, 3200, 8080, 3000 to 3003 | Owner's decision; agents leave it alone |
| Isolated seller test | `telecart-sellertest-*` (postgres, mailpit, seller gateway, optional tunnel), backend `java -jar .seller-test/telecart-backend.jar` | Owner for device sessions; an agent only when asked | 55460, 11050, 18050, 13230 | `scripts/seller-test.sh messaging-off`, `tunnel-stop`, `down` (volume and `.seller-test/` kept) |
| QA (Chromium) | `telecart-qa` compose project and its backend | Agent, `scripts/qa.sh` | per script | Removed by the script at the end; check `docker ps -a` |
| Cross-browser | Playwright container plus `telecart-qa` backend and gateway | Agent, `frontend/e2e/cross-browser/run.sh` | 14100 to 14103 | Removed by the script; check `docker ps -a` |

Other Docker containers on the machine (for example other projects' databases) are not TeleCart's and are never touched.

### 11.2 Inventory commands (read-only)

```
docker ps --format '{{.Names}}\t{{.Status}}\t{{.Ports}}'
docker stats --no-stream --format '{{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}'
docker ps -a --format '{{.Names}}' | grep -E 'telecart-qa|cross-browser'   # should print nothing after a run
lsof -nP -iTCP -sTCP:LISTEN | grep -E ':(300[0-3]|8080|13230|1410[0-3])'
ps -eo pid,etime,command | grep -E 'dev.sh|seller-test|java -jar|cloudflared' | grep -v grep
scripts/seller-test.sh status
scripts/seller-test.sh messaging-status
```

### 11.3 Stopping what an agent started

- Background shells: stop by task id; other processes: `kill <pid>` of the exact process started. Never `pkill`, `killall` or a name pattern.
- QA and cross-browser stacks: let the script finish, which removes the `telecart-qa` containers, networks and its throwaway synthetic volumes. If a run was interrupted, rerun the same script (it clears the previous `telecart-qa` stack first); never use `down -v` on any other project.
- Seller test environment opened by an agent: `scripts/seller-test.sh messaging-off`, `scripts/seller-test.sh tunnel-stop`, `scripts/seller-test.sh down`.
- Forbidden on the development and seller-test environments: `docker volume rm`, `docker system prune`, `docker compose down -v`, deleting `.seller-test/`, `.env` or upload folders.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
| 1.1.0 | 2026-12-18 | TASK-006 | §5 variables implemented in IM0. |
| 1.2.0 | 2026-12-18 | TASK-007 | §6 variables added in IM1. |
| 1.3.0 | 2026-12-18 | TASK-007.1 | §7 Telegram development variables. |
| 1.4.0 | 2026-12-21 | TASK-014A | §8 Seller Mini App and seller gateway variables. |
| 1.5.0 | 2026-12-21 | TASK-014A.1 | §9 isolated Seller Mini App test environment. |
| 1.6.0 | 2026-12-21 | PROMPT-014B | §10 test-bot messaging, webhook limit and customer store bot variables. |
| 1.7.0 | 2026-12-22 | PROMPT-014B.1 | §11 background process and environment lifecycle (AGENTS.md §14b). |
| 1.8.0 | 2026-12-24 | PROMPT-016A | Seller Mini App address for order notices, backend rate limits and the order expiry interval. |
