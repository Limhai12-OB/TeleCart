#!/usr/bin/env bash
# TeleCart isolated Seller Mini App test environment (PROMPT-014A.1).
#
# A second, persistent stack for testing the Seller Mini App inside real Telegram clients with a
# DEDICATED test bot. It never uses the owner's development database, storage, Mailpit, .env or
# development bot:
#   - own Docker Compose project (telecart-sellertest): PostgreSQL volume, Mailpit, seller gateway,
#     optional Quick Tunnel; own ports
#   - backend run from a copied jar with generated secrets kept in .seller-test/ (git-ignored)
#   - Telegram bot messages disabled (delivery off) and the bot webhook not forwarded, unless the
#     owner turns on messaging mode for a confirmed testing session (PROMPT-014B batch L, RD-N02)
#   - in messaging mode the bot answers only enrolled test participants (Telegram accounts that sign
#     in to or are verified for a seller account here), and webhook requests are limited
#   - store links and QR codes are not generated: the test bot opens the seller app, not a storefront
#   - refuses to start if the configured bot token is the development bot's token
# Data survives `down` and `up`. Only `reset --yes-delete-test-data` removes it.
#
# Usage: scripts/seller-test.sh <command>
#   setup          create .seller-test/ with generated secrets and a synthetic bot token
#   set-bot        store the test bot's token and username (read from the terminal, never printed)
#   up             build, start database, Mailpit, backend and seller gateway (loopback only); the backend
#                  is rebuilt when its sources are newer than the copied jar (SELLER_TEST_REBUILD=1 forces it)
#   status         health of every service, the bot configuration state and the tunnel URL
#   seed           create a synthetic website seller with a verified email and a draft store
#   seed-policies  add synthetic TeleCart policies (marked test text; stores cannot go live on them)
#   verify         isolation check (development bot launches refused) and seller gateway tests
#   logs <what>    backend | gateway | tunnel | database | mail  (last 100 lines)
#   tunnel-start --confirmed   open the temporary public HTTPS tunnel to the seller gateway
#   tunnel-url     print the current tunnel URL
#   tunnel-stop    close the tunnel (turns messaging off first)
#   messaging-on --confirmed   register the test bot webhook at the tunnel and send bot messages
#   messaging-status           webhook state at Telegram (no secrets shown)
#   messaging-off  remove the test bot webhook and stop bot messages
#   down           stop everything (turns messaging off first); test data is kept
#   reset --yes-delete-test-data   delete this environment's database, mail and storage
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIR="$ROOT/.seller-test"
ENV_FILE="$DIR/seller-test.env"
BOT_FILE="$DIR/bot.env"
JAR="$DIR/telecart-backend.jar"
PID_FILE="$DIR/backend.pid"
MESSAGING_FLAG="$DIR/messaging-on"
PROJECT=telecart-sellertest
DB_PORT=55460 SMTP_PORT=11050 MAIL_UI_PORT=18050 HTTP_PORT=18380 MGMT_PORT=18381 GATEWAY_PORT=13230
cmd="${1:-help}"
cd "$ROOT"

# Never inherit the developer environment (database, storage, tokens) from the calling shell.
for v in $(compgen -v | grep '^TELECART_' || true); do unset "$v"; done

die() { echo "$*" >&2; exit 1; }
sha() { printf '%s' "$1" | shasum -a 256 | cut -d' ' -f1; }
need_setup() { [[ -f "$ENV_FILE" ]] || die "Run first: scripts/seller-test.sh setup"; }

load() {
  need_setup
  set -a
  # shellcheck disable=SC1090
  . "$ENV_FILE"
  # shellcheck disable=SC1090
  [[ -f "$BOT_FILE" ]] && . "$BOT_FILE"
  set +a
  # Messaging mode (owner-confirmed sessions only): bot delivery and the gateway webhook route.
  local messaging=false
  [[ -f "$MESSAGING_FLAG" ]] && messaging=true
  export TELECART_TELEGRAM_DELIVERY_ENABLED=$messaging TELECART_SELLER_WEBHOOK=$([[ $messaging == true ]] && echo on || echo off) \
    TELECART_TELEGRAM_KNOWN_SELLERS_ONLY=true TELECART_TELEGRAM_WEBHOOK_MAX_PER_MINUTE=120 TELECART_STORE_CUSTOMER_BOT_USERNAME=
  # Fixed values that the files cannot override.
  export TELECART_DB_PORT=$DB_PORT TELECART_HTTP_PORT=$HTTP_PORT TELECART_MANAGEMENT_PORT=$MGMT_PORT \
    TELECART_MAILPIT_SMTP_PORT=$SMTP_PORT TELECART_SMTP_PORT=$SMTP_PORT TELECART_MAILPIT_UI_PORT=$MAIL_UI_PORT \
    TELECART_SELLER_GATEWAY_PORT=$GATEWAY_PORT TELECART_DB_URL="jdbc:postgresql://127.0.0.1:$DB_PORT/telecart" \
    TELECART_STORAGE_DIR="$DIR/storage" TELECART_ENVIRONMENT=local \
    TELECART_MAIL_ENABLED=true TELECART_ALLOWED_ORIGINS="http://127.0.0.1:$GATEWAY_PORT" \
    TELECART_SELLER_APP_URL="http://127.0.0.1:$GATEWAY_PORT" TELECART_ADMIN_APP_URL="http://127.0.0.1:$GATEWAY_PORT"
}

# Isolation guards: run before anything starts.
guard() {
  [[ "$TELECART_DB_URL" == *":$DB_PORT/"* ]] || die "Refusing: database URL is not the isolated one."
  local dev_db_port=5432 dev_token=""
  if [[ -f "$ROOT/.env" ]]; then
    dev_db_port=$(grep -E '^TELECART_DB_PORT=' "$ROOT/.env" | tail -1 | cut -d= -f2- || true)
    dev_token=$(grep -E '^TELECART_TELEGRAM_BOT_TOKEN=' "$ROOT/.env" | tail -1 | cut -d= -f2- || true)
  fi
  [[ "${dev_db_port:-5432}" != "$DB_PORT" ]] || die "Refusing: the development database uses port $DB_PORT."
  [[ -n "${TELECART_TELEGRAM_BOT_TOKEN:-}" ]] || die "Refusing: no bot token configured."
  if [[ -n "$dev_token" && "$(sha "$dev_token")" == "$(sha "$TELECART_TELEGRAM_BOT_TOKEN")" ]]; then
    die "Refusing: the configured token is the development bot's token. Use a separate test bot (set-bot)."
  fi
}

compose() {
  docker compose -p "$PROJECT" --env-file "$ENV_FILE" --profile telegram-seller --profile telegram-seller-tunnel "$@"
}

backend_running() { [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; }

start_backend() {
  if backend_running; then
    echo "Backend already running (pid $(cat "$PID_FILE"))."
    return
  fi
  nohup java -jar "$JAR" > "$DIR/backend.log" 2>&1 &
  echo $! > "$PID_FILE"
  for _ in $(seq 1 60); do
    curl -fsS "http://127.0.0.1:$MGMT_PORT/actuator/health/readiness" >/dev/null 2>&1 && return
    backend_running || { tail -n 40 "$DIR/backend.log"; die "Backend stopped during start-up."; }
    sleep 2
  done
  die "Backend not ready; see: scripts/seller-test.sh logs backend"
}

stop_backend() {
  if backend_running; then
    kill "$(cat "$PID_FILE")"
    for _ in $(seq 1 30); do backend_running || break; sleep 1; done
  fi
  rm -f "$PID_FILE"
}

# Calls the Bot API for the TEST bot. The token and every parameter (name=value; write a quote as \")
# go to curl on stdin as its config, never in arguments or output; only
# Telegram's ok flag, description and webhook state are printed.
bot_api() {
  local method="$1"; shift
  {
    printf 'url = "https://api.telegram.org/bot%s/%s"\n' "$TELECART_TELEGRAM_BOT_TOKEN" "$method"
    for param in "$@"; do printf 'data-urlencode = "%s"\n' "$param"; done
  } | curl -sS --max-time 20 -K - \
    | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{const r=JSON.parse(d);const x=r.result||{};
        console.log(JSON.stringify({ok:r.ok,description:r.description,url:x.url,pending:x.pending_update_count,
          lastError:x.last_error_message,allowed:x.allowed_updates}));if(!r.ok)process.exit(1)})'
}

messaging_off() {
  if [[ -f "$BOT_FILE" ]]; then
    bot_api deleteWebhook "drop_pending_updates=true" >/dev/null || echo "Warning: Telegram did not confirm the webhook removal; run messaging-off again." >&2
  fi
  rm -f "$MESSAGING_FLAG"
}

tunnel_url() { compose logs seller-tunnel 2>/dev/null | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | tail -1; }

bot_state() {
  if [[ -f "$BOT_FILE" ]]; then echo "test bot configured (@${TELECART_TELEGRAM_BOT_USERNAME:-unknown}; token not shown)"
  else echo "synthetic token only: real Telegram launches will be refused until set-bot"; fi
}

case "$cmd" in
  setup)
    mkdir -p "$DIR/storage"; chmod 700 "$DIR"
    if [[ -f "$ENV_FILE" ]]; then echo "Already set up: $ENV_FILE (kept)."; exit 0; fi
    (
      umask 077
      cat > "$ENV_FILE" <<EOF
COMPOSE_PROJECT_NAME=$PROJECT
POSTGRES_SUPERUSER_PASSWORD=st-$(openssl rand -hex 16)
TELECART_DB_MIGRATION_PASSWORD=st-$(openssl rand -hex 16)
TELECART_DB_APP_PASSWORD=st-$(openssl rand -hex 16)
TELECART_DB_PORT=$DB_PORT
TELECART_MAILPIT_SMTP_PORT=$SMTP_PORT
TELECART_MAILPIT_UI_PORT=$MAIL_UI_PORT
TELECART_HTTP_PORT=$HTTP_PORT
TELECART_SELLER_GATEWAY_PORT=$GATEWAY_PORT
TELECART_ENCRYPTION_KEYS=k1:$(openssl rand -base64 32)
TELECART_TELEGRAM_BOT_TOKEN=123456789:SYNTHETIC$(openssl rand -hex 16)
TELECART_TELEGRAM_BOT_USERNAME=telecart_seller_test_synthetic_bot
TELECART_TELEGRAM_WEBHOOK_SECRET=$(openssl rand -hex 32)
EOF
    )
    echo "Created $ENV_FILE (secrets generated, never printed). Next: scripts/seller-test.sh up"
    ;;
  set-bot)
    need_setup
    [[ -t 0 ]] || die "Run set-bot in your own terminal (the token is read without echo)."
    read -r -p "Test bot username (without @): " username
    [[ "$username" =~ ^[A-Za-z][A-Za-z0-9_]{4,31}$ ]] || die "That is not a bot username."
    read -r -s -p "Test bot token (input hidden): " token; echo
    [[ "$token" =~ ^[0-9]{6,12}:[A-Za-z0-9_-]{30,}$ ]] || die "That does not look like a bot token. Nothing saved."
    if [[ -f "$ROOT/.env" ]]; then
      dev_token=$(grep -E '^TELECART_TELEGRAM_BOT_TOKEN=' "$ROOT/.env" | tail -1 | cut -d= -f2- || true)
      [[ -z "$dev_token" || "$(sha "$dev_token")" != "$(sha "$token")" ]] \
        || die "That is the development bot's token. Create a separate test bot. Nothing saved."
    fi
    ( umask 077; printf 'TELECART_TELEGRAM_BOT_TOKEN=%s\nTELECART_TELEGRAM_BOT_USERNAME=%s\n' "$token" "$username" > "$BOT_FILE" )
    unset token
    echo "Saved to $BOT_FILE (git-ignored, mode 600). Restart the backend: scripts/seller-test.sh down && scripts/seller-test.sh up"
    ;;
  up)
    load; guard
    mkdir -p "$DIR/storage"
    # Rebuild when asked, when there is no jar, or when any backend source is newer than the copied jar, so
    # a session never tests a stale build by accident (PROMPT-014B.1 workstream K).
    stale=""
    [[ -f "$JAR" ]] && stale=$(find backend/src/main backend/pom.xml -newer "$JAR" -type f -print -quit 2>/dev/null || true)
    if [[ ! -f "$JAR" || "${SELLER_TEST_REBUILD:-0}" == "1" || -n "$stale" ]]; then
      [[ -n "$stale" ]] && echo "Backend sources changed since the last build (for example ${stale#backend/}); rebuilding."
      if backend_running; then
        echo "The backend is running an older build. Stop it first: scripts/seller-test.sh down" >&2
        exit 1
      fi
      (cd backend && ./mvnw -B -q -DskipTests package)
      cp backend/target/telecart-backend.jar "$JAR"
    else
      echo "Backend build is up to date with its sources."
    fi
    (cd frontend && pnpm -s --filter @telecart/seller-miniapp build >/dev/null)
    compose up -d --wait postgres mailpit
    start_backend
    compose up -d --wait seller-gateway
    echo "Seller gateway: http://127.0.0.1:$GATEWAY_PORT (loopback). Mailpit: http://127.0.0.1:$MAIL_UI_PORT"
    echo "Bot: $(bot_state). Messaging: $TELECART_SELLER_WEBHOOK. Tunnel: $(tunnel_url || true)"
    ;;
  status)
    load
    compose ps
    printf 'backend   '; if backend_running; then curl -fsS "http://127.0.0.1:$MGMT_PORT/actuator/health/readiness" 2>/dev/null || printf 'not ready'; else printf 'stopped'; fi; echo
    printf 'gateway   HTTP %s\n' "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$GATEWAY_PORT/" || true)"
    echo "bot       $(bot_state)"
    echo "messaging $TELECART_SELLER_WEBHOOK"
    url=$(tunnel_url || true); echo "tunnel    ${url:-closed}"
    ;;
  seed)
    load
    backend_running || die "Start the environment first: scripts/seller-test.sh up"
    SELLER_TEST_API="http://127.0.0.1:$HTTP_PORT/api/v1" SELLER_TEST_MAILPIT="http://127.0.0.1:$MAIL_UI_PORT" \
      SELLER_TEST_OUT="$DIR/synthetic-sellers.txt" node "$ROOT/scripts/seller-test-seed.mjs"
    ;;
  seed-policies)
    # Synthetic platform policies, isolated database only (guard checks the port and the bot token).
    load; guard
    compose exec -T postgres psql -v ON_ERROR_STOP=1 -q -U postgres -d telecart < "$ROOT/scripts/seller-test-policies.sql"
    ;;
  verify)
    # Isolation and gateway checks against the running isolated environment (no tunnel needed).
    load; guard
    backend_running || die "Start the environment first: scripts/seller-test.sh up"
    dev_token=""
    [[ -f "$ROOT/.env" ]] && dev_token=$(grep -E '^TELECART_TELEGRAM_BOT_TOKEN=' "$ROOT/.env" | tail -1 | cut -d= -f2- || true)
    SELLER_TEST_GATEWAY="http://127.0.0.1:$GATEWAY_PORT" SELLER_TEST_DEV_TOKEN="$dev_token" \
      SELLER_TEST_TOKEN="$TELECART_TELEGRAM_BOT_TOKEN" node "$ROOT/scripts/seller-test-isolation.mjs"
    unset dev_token
    (cd frontend && TELECART_E2E_SELLER_GATEWAY_URL="http://127.0.0.1:$GATEWAY_PORT" \
      pnpm exec playwright test e2e/seller-gateway.spec.ts --project=desktop)
    ;;
  logs)
    load
    case "${2:-}" in
      backend) tail -n 100 "$DIR/backend.log" ;;
      gateway) compose logs --tail 100 seller-gateway ;;
      tunnel) compose logs --tail 100 seller-tunnel ;;
      database) compose logs --tail 100 postgres ;;
      mail) compose logs --tail 100 mailpit ;;
      *) die "Usage: scripts/seller-test.sh logs backend|gateway|tunnel|database|mail" ;;
    esac
    ;;
  tunnel-start)
    load; guard
    [[ "${2:-}" == "--confirmed" ]] || die "The tunnel makes the seller gateway reachable from the internet.
Open it only for an owner-confirmed testing session: scripts/seller-test.sh tunnel-start --confirmed"
    [[ -f "$BOT_FILE" ]] || die "Configure the test bot first (scripts/seller-test.sh set-bot)."
    backend_running || die "Start the environment first: scripts/seller-test.sh up"
    compose up -d seller-tunnel
    for _ in $(seq 1 30); do url=$(tunnel_url || true); [[ -n "$url" ]] && break; sleep 2; done
    [[ -n "${url:-}" ]] || die "No tunnel URL yet; see: scripts/seller-test.sh logs tunnel"
    echo "Temporary public URL (seller gateway only): $url"
    echo "Set it as the test bot's Mini App URL in BotFather. Close it with: scripts/seller-test.sh tunnel-stop"
    ;;
  tunnel-url) load; url=$(tunnel_url || true); echo "${url:-closed}" ;;
  tunnel-stop)
    load
    [[ -f "$MESSAGING_FLAG" ]] && "$0" messaging-off
    compose stop seller-tunnel; compose rm -f seller-tunnel >/dev/null; echo "Tunnel closed."
    ;;
  messaging-on)
    load; guard
    [[ "${2:-}" == "--confirmed" ]] || die "Messaging registers the test bot's webhook at the public tunnel and sends bot
messages to enrolled test participants. Turn it on only for an owner-confirmed testing session:
scripts/seller-test.sh messaging-on --confirmed"
    [[ -f "$BOT_FILE" ]] || die "Configure the test bot first (scripts/seller-test.sh set-bot)."
    backend_running || die "Start the environment first: scripts/seller-test.sh up"
    url=$(tunnel_url || true)
    [[ -n "$url" ]] || die "Open the tunnel first: scripts/seller-test.sh tunnel-start --confirmed"
    touch "$MESSAGING_FLAG"; load
    stop_backend; start_backend
    compose up -d --wait --force-recreate seller-gateway
    bot_api setWebhook "url=$url/api/v1/integrations/telegram/webhook" \
      "secret_token=$TELECART_TELEGRAM_WEBHOOK_SECRET" 'allowed_updates=[\"message\",\"my_chat_member\"]' \
      "drop_pending_updates=true" "max_connections=5" >/dev/null \
      || { "$0" messaging-off; die "Telegram refused the webhook. Messaging is off."; }
    echo "Messaging on: the test bot's webhook points at the tunnel; bot messages are sent to enrolled test participants."
    echo "Turn it off after the session: scripts/seller-test.sh messaging-off"
    ;;
  messaging-status)
    load
    echo "messaging $TELECART_SELLER_WEBHOOK (this environment)"
    if [[ -f "$BOT_FILE" ]]; then bot_api getWebhookInfo; else echo "No test bot configured."; fi
    ;;
  messaging-off)
    load
    messaging_off; load
    if backend_running; then stop_backend; start_backend; fi
    if [[ -n "$(compose ps -q seller-gateway 2>/dev/null)" ]]; then compose up -d --wait --force-recreate seller-gateway; fi
    echo "Messaging off: webhook removed at Telegram, bot messages disabled, webhook route closed."
    ;;
  down)
    load
    if [[ -f "$MESSAGING_FLAG" ]]; then messaging_off; load; fi
    stop_backend
    compose stop
    echo "Stopped. Test data is kept (database volume, Mailpit messages until restart, $DIR/storage)."
    ;;
  reset)
    [[ "${2:-}" == "--yes-delete-test-data" ]] || die "Deletes this environment's database, mail and storage only:
scripts/seller-test.sh reset --yes-delete-test-data"
    load
    "$0" down || true
    compose down --volumes
    rm -rf "$DIR/storage" "$DIR/synthetic-sellers.txt" "$DIR/backend.log"
    echo "Isolated test data deleted. Secrets and bot configuration kept."
    ;;
  *) sed -n '2,35p' "$0" | sed 's/^# \{0,1\}//' ;;
esac
