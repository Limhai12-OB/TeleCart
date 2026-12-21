#!/usr/bin/env bash
# TeleCart local developer commands (macOS and Linux). Run from anywhere: scripts/dev.sh <command>
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

load_env() {
  if [[ ! -f .env ]]; then
    echo "Missing .env — run: scripts/dev.sh setup" >&2
    exit 1
  fi
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
}

# Fills generated local-only values into .env (never printed): the encryption key ring and a
# synthetic Telegram bot token. Adds missing keys to an existing .env without touching others.
generate_local_secrets() {
  local key token
  if ! grep -q '^TELECART_ENCRYPTION_KEYS=' .env || grep -q '^TELECART_ENCRYPTION_KEYS=k1:change-me' .env; then
    key="k1:$(openssl rand -base64 32)"
    grep -v '^TELECART_ENCRYPTION_KEYS=' .env > .env.tmp && mv .env.tmp .env
    printf 'TELECART_ENCRYPTION_KEYS=%s\n' "$key" >> .env
    echo "Generated a local encryption key in .env"
  fi
  if ! grep -q '^TELECART_TELEGRAM_BOT_TOKEN=' .env || grep -q '^TELECART_TELEGRAM_BOT_TOKEN=change-me' .env; then
    token="$((RANDOM % 900000000 + 100000000)):SYNTHETIC$(openssl rand -hex 16)"
    grep -v '^TELECART_TELEGRAM_BOT_TOKEN=' .env > .env.tmp && mv .env.tmp .env
    printf 'TELECART_TELEGRAM_BOT_TOKEN=%s\n' "$token" >> .env
    echo "Generated a synthetic local Telegram bot token in .env (not a real bot)"
  fi
  if ! grep -q '^TELECART_TELEGRAM_WEBHOOK_SECRET=' .env || grep -q '^TELECART_TELEGRAM_WEBHOOK_SECRET=change-me' .env; then
    grep -v '^TELECART_TELEGRAM_WEBHOOK_SECRET=' .env > .env.tmp && mv .env.tmp .env
    printf 'TELECART_TELEGRAM_WEBHOOK_SECRET=%s\n' "$(openssl rand -hex 32)" >> .env
    echo "Generated a local Telegram webhook secret in .env"
  fi
  chmod 600 .env
}

gateway_port() { echo "${TELECART_TELEGRAM_GATEWAY_PORT:-3100}"; }

# Prints the current Quick Tunnel URL from the tunnel container log (empty if none).
tunnel_url() {
  docker compose --profile telegram --profile telegram-tunnel logs telegram-tunnel 2>/dev/null \
    | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | tail -1
}

# Calls a Bot API method with the token from .env; the token is never echoed or logged.
bot_api() {
  local method="$1"; shift
  if [[ -z "${TELECART_TELEGRAM_BOT_TOKEN:-}" || "$TELECART_TELEGRAM_BOT_TOKEN" == *SYNTHETIC* ]]; then
    echo "No real development bot token in .env (TELECART_TELEGRAM_BOT_TOKEN is synthetic or empty)." >&2
    return 1
  fi
  curl -sS --max-time 15 "https://api.telegram.org/bot${TELECART_TELEGRAM_BOT_TOKEN}/${method}" "$@"
}

# Checks that a tunnel URL is a plain https origin, resolves in DNS and answers HTTP 200 (bounded).
tunnel_ready() {
  local url="$1" host attempts="${TELECART_TUNNEL_READY_ATTEMPTS:-12}"
  if [[ ! "$url" =~ ^https://[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:[0-9]+)?/?$ ]]; then
    echo "Not a valid https origin: $url (expected for example https://name.trycloudflare.com)" >&2
    return 2
  fi
  host="${url#https://}"; host="${host%%/*}"; host="${host%%:*}"
  for ((i = 1; i <= attempts; i++)); do
    if python3 -c 'import socket,sys;socket.getaddrinfo(sys.argv[1],443)' "$host" 2>/dev/null \
      && [[ "$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "${url%/}/")" == 200 ]]; then
      return 0
    fi
    echo "Waiting for $host to resolve and answer (attempt $i/$attempts)..." >&2
    sleep 5
  done
  echo "The tunnel URL does not resolve or answer yet. Check: scripts/dev.sh telegram-status" >&2
  return 1
}

# Calls a Bot API method with bounded retries for Telegram-side DNS failures; prints the outcome
# and returns nonzero when Telegram refuses. The token is never printed.
bot_api_retry() {
  local method="$1" payload="$2" ok_message="$3" attempts="${TELECART_BOT_API_ATTEMPTS:-4}" result description
  for ((i = 1; i <= attempts; i++)); do
    result="$(bot_api "$method" -H 'Content-Type: application/json' -d "$payload")" || { echo "Bot API unreachable." >&2; return 1; }
    if python3 -c 'import sys,json;sys.exit(0 if json.loads(sys.argv[1]).get("ok") else 1)' "$result"; then
      echo "$ok_message"
      return 0
    fi
    description="$(python3 -c 'import sys,json;print(json.loads(sys.argv[1]).get("description",""))' "$result")"
    if [[ "$description" == *"resolve host"* && $i -lt $attempts ]]; then
      echo "Telegram could not resolve the tunnel host yet (attempt $i/$attempts); retrying in 20 s..." >&2
      sleep 20
      continue
    fi
    echo "Bot API refused $method: $description" >&2
    if [[ "$description" == *"resolve host"* ]]; then
      echo "Telegram may have cached a failed lookup of this new hostname. Start a fresh tunnel" >&2
      echo "(scripts/dev.sh telegram-down; telegram-up; telegram-tunnel), wait about 60 s, then register again." >&2
    fi
    return 1
  done
}

usage() {
  cat <<'USAGE'
Usage: scripts/dev.sh <command>

  setup            Create .env from .env.example (if missing), generate local-only keys, install frontend deps
  up               Start PostgreSQL and Mailpit (Docker) and wait until healthy
  down             Stop local containers (data volume is kept)
  backend          Run the Spring Boot backend natively (http://localhost:8080)
  frontend [app]   Run frontend dev servers: customer | seller | admin | seller-app | all (default: all)
                   (seller-app = Seller Mini App on http://localhost:3003)
  full-up          Start PostgreSQL + backend + frontends in Docker (profile "full")
  full-down        Stop the "full" profile containers (data volume is kept)
  test             Run backend tests (needs Docker) and frontend unit tests
  e2e              Run Playwright smoke tests (backend must be running)
  qa <suite>       Automated acceptance tests on an ISOLATED stack (own project, ports, volume, storage):
                   all | seller | admin | customer | catalog | visual | a11y | backend
  qa report        Open the latest Playwright HTML report (frontend/qa-reports/)
  contract         Validate the OpenAPI contract and catalog consistency
  build            Build the backend jar and the three frontend apps
  status           Show container status and probe the backend
  provision-admin <username> [display name]
                   Create a platform administrator (password read from the terminal, MFA enrolment
                   required at first sign-in). Needs PostgreSQL running.
  deps-scan        Generate the backend SBOM and scan backend + frontend dependencies with OSV-Scanner
  telegram-up      Build the customer Mini App and start the customer-only gateway (127.0.0.1:3100)
  telegram-tunnel  Start a temporary Cloudflare Quick Tunnel to the gateway and print its HTTPS URL
  telegram-status  Show gateway/tunnel state, the tunnel URL and the dev bot's configuration (token never printed)
  telegram-menu    Point the dev bot's menu button "Open TeleCart" at the current tunnel URL (Bot API)
  telegram-webhook Register the bot webhook at <tunnel URL>/api/v1/integrations/telegram/webhook with
                   the local webhook secret (Bot API setWebhook; token and secret never printed)
  telegram-webhook-off
                   Remove the bot webhook (Bot API deleteWebhook)
  telegram-down    Stop the tunnel and the gateway
  seller-gateway-up
                   Build the Seller Mini App and start the seller-only gateway (127.0.0.1:3200). No tunnel:
                   a seller test tunnel is opened only for an owner-confirmed session (PDV2-021 §6)
  seller-gateway-down
                   Stop the seller-only gateway
  seller-test <cmd>
                   Isolated Seller Mini App test environment with a dedicated test bot (own database,
                   Mailpit, backend, gateway, tunnel): see scripts/seller-test.sh help
  reset-db         DESTRUCTIVE: delete the local database volume (asks for confirmation)
USAGE
}

cmd="${1:-help}"
case "$cmd" in
  setup)
    if [[ ! -f .env ]]; then
      cp .env.example .env
      echo "Created .env from .env.example — edit the change-me values before first start."
    fi
    generate_local_secrets
    (cd frontend && corepack enable && pnpm install --frozen-lockfile)
    ;;
  up)
    load_env
    docker compose up -d --wait postgres mailpit
    docker compose ps postgres mailpit
    ;;
  down)
    docker compose --profile full down
    ;;
  backend)
    load_env
    (cd backend && ./mvnw -q spring-boot:run)
    ;;
  frontend)
    app="${2:-all}"
    case "$app" in
      customer) (cd frontend && pnpm dev:customer) ;;
      seller) (cd frontend && pnpm dev:seller) ;;
      admin) (cd frontend && pnpm dev:admin) ;;
      seller-app) (cd frontend && pnpm dev:seller-app) ;;
      all) (cd frontend && pnpm dev) ;;
      *) echo "Unknown app: $app" >&2; exit 2 ;;
    esac
    ;;
  full-up)
    load_env
    docker compose --profile full up -d --build --wait
    docker compose --profile full ps
    ;;
  full-down)
    docker compose --profile full down
    ;;
  test)
    (cd backend && ./mvnw -B test)
    (cd frontend && pnpm test)
    ;;
  e2e)
    # Needs: scripts/dev.sh up, and the backend started with the e2e profile, e.g.
    #   SPRING_PROFILES_ACTIVE=e2e TELECART_MAIL_ENABLED=true scripts/dev.sh backend
    # Administrator tests need provisioned e2e.admin.mobile / e2e.admin.desktop and
    # TELECART_E2E_ADMIN_PASSWORD in the environment (never stored in files).
    load_env
    (cd frontend && pnpm e2e)
    ;;
  qa)
    # Automated acceptance suites on an isolated stack (see scripts/qa.sh); never uses .env or the dev database.
    exec "$(dirname "$0")/qa.sh" "${@:2}"
    ;;
  contract)
    (cd frontend && pnpm contract:validate && pnpm contract:check-types)
    ;;
  build)
    (cd backend && ./mvnw -B -q -DskipTests package)
    (cd frontend && pnpm build)
    ;;
  status)
    docker compose --profile full ps
    curl -fsS "http://127.0.0.1:${TELECART_MANAGEMENT_PORT:-8081}/actuator/health" && echo
    curl -fsS "http://127.0.0.1:${TELECART_HTTP_PORT:-8080}/api/v1/public/platform-status" && echo
    ;;
  provision-admin)
    load_env
    username="${2:?Usage: scripts/dev.sh provision-admin <username> [display name]}"
    display="${3:-$username}"
    (cd backend && ./mvnw -q -B -DskipTests package \
      && java -jar target/telecart-backend.jar --spring.main.web-application-type=none \
        --telecart.admin-provisioning.username="$username" \
        --telecart.admin-provisioning.display-name="$display" --telecart.mail.enabled=false)
    ;;
  deps-scan)
    (cd backend && ./mvnw -q -B org.cyclonedx:cyclonedx-maven-plugin:2.9.3:makeAggregateBom)
    docker run --rm -v "$PWD:/src:ro" ghcr.io/google/osv-scanner:v2.8.0 scan source \
      -L /src/frontend/pnpm-lock.yaml -L /src/backend/target/bom.json
    ;;
  telegram-up)
    load_env
    (cd frontend && pnpm --filter @telecart/customer-miniapp build)
    docker compose --profile telegram up -d --wait telegram-gateway
    echo "Customer-only gateway: http://127.0.0.1:$(gateway_port) (loopback only)."
    echo "Backend must be running on port ${TELECART_HTTP_PORT:-8080} (scripts/dev.sh backend)."
    ;;
  seller-gateway-up)
    load_env
    (cd frontend && pnpm --filter @telecart/seller-miniapp build)
    docker compose --profile telegram-seller up -d --wait seller-gateway
    echo "Seller-only gateway: http://127.0.0.1:${TELECART_SELLER_GATEWAY_PORT:-3200} (loopback only, no tunnel)."
    echo "Backend must be running on port ${TELECART_HTTP_PORT:-8080} (scripts/dev.sh backend)."
    ;;
  seller-test)
    shift; exec scripts/seller-test.sh "$@"
    ;;
  seller-gateway-down)
    docker compose --profile telegram-seller stop seller-gateway
    ;;
  telegram-tunnel)
    load_env
    docker compose --profile telegram up -d --wait telegram-gateway
    docker compose --profile telegram --profile telegram-tunnel up -d telegram-tunnel
    url=""
    for _ in $(seq 1 30); do url="$(tunnel_url)"; [[ -n "$url" ]] && break; sleep 2; done
    if [[ -z "$url" ]]; then
      echo "Tunnel URL not found; see: docker compose --profile telegram --profile telegram-tunnel logs telegram-tunnel" >&2
      exit 1
    fi
    echo "Temporary public URL (internet-accessible, customer gateway only): $url"
    echo "Configure it with BotFather or run: scripts/dev.sh telegram-menu"
    ;;
  telegram-status)
    load_env
    docker compose --profile telegram --profile telegram-tunnel ps telegram-gateway telegram-tunnel
    echo "Tunnel URL: $(tunnel_url)"
    if bot_api getMe > /dev/null 2>&1; then
      bot_api getMe | python3 -c 'import sys,json;r=json.load(sys.stdin);print("Bot:", "@"+r["result"]["username"] if r.get("ok") else "token rejected: "+r.get("description",""))'
      bot_api getWebhookInfo | python3 -c 'import sys,json;r=json.load(sys.stdin).get("result",{});print("Webhook:", r.get("url") or "(none)", "| pending:", r.get("pending_update_count"), "| last error:", r.get("last_error_message") or "none")'
      bot_api getChatMenuButton | python3 -c 'import sys,json;r=json.load(sys.stdin).get("result",{});print("Menu button:", r.get("type"), r.get("text",""), (r.get("web_app") or {}).get("url",""))'
    fi
    ;;
  telegram-menu)
    load_env
    url="${2:-$(tunnel_url)}"
    [[ -n "$url" ]] || { echo "Start the tunnel first (scripts/dev.sh telegram-tunnel) or pass an https URL." >&2; exit 1; }
    tunnel_ready "$url" || exit 1
    payload=$(python3 -c 'import json,sys;print(json.dumps({"menu_button":{"type":"web_app","text":"Open TeleCart","web_app":{"url":sys.argv[1]}}}))' "${url%/}")
    bot_api_retry setChatMenuButton "$payload" "Menu button updated. The Main Mini App (BotFather) is configured separately; see TD-020 §10." || exit 1
    ;;
  telegram-webhook)
    load_env
    url="${2:-$(tunnel_url)}"
    [[ -n "$url" ]] || { echo "Start the tunnel first (scripts/dev.sh telegram-tunnel) or pass an https URL." >&2; exit 1; }
    if [[ -z "${TELECART_TELEGRAM_WEBHOOK_SECRET:-}" || "$TELECART_TELEGRAM_WEBHOOK_SECRET" == change-me* ]]; then
      echo "No webhook secret in .env; run scripts/dev.sh setup first." >&2
      exit 1
    fi
    tunnel_ready "$url" || exit 1
    # Pending updates are kept (not dropped) so that retries never discard messages silently.
    payload=$(python3 -c 'import json,sys;print(json.dumps({"url":sys.argv[1]+"/api/v1/integrations/telegram/webhook","secret_token":sys.argv[2],"allowed_updates":["message","my_chat_member","callback_query"],"drop_pending_updates":False}))' "${url%/}" "$TELECART_TELEGRAM_WEBHOOK_SECRET")
    bot_api_retry setWebhook "$payload" "Webhook registered (restart the backend with the same .env so it knows the secret)" || exit 1
    ;;
  telegram-webhook-off)
    load_env
    bot_api_retry deleteWebhook '{}' "Webhook removed" || exit 1
    ;;
  telegram-down)
    docker compose --profile telegram --profile telegram-tunnel stop telegram-tunnel telegram-gateway
    docker compose --profile telegram --profile telegram-tunnel rm -f telegram-tunnel telegram-gateway
    echo "Tunnel and gateway stopped. The old tunnel URL no longer works."
    ;;
  reset-db)
    echo "WARNING: this permanently deletes the local TeleCart database volume (telecart_telecart-pgdata)."
    read -r -p "Type 'delete local data' to continue: " answer
    if [[ "$answer" == "delete local data" ]]; then
      docker compose --profile full down --volumes
      echo "Local database volume deleted."
    else
      echo "Cancelled."
    fi
    ;;
  help | -h | --help) usage ;;
  *) usage; exit 2 ;;
esac
