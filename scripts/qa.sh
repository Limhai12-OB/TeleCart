#!/usr/bin/env bash
# TeleCart automated acceptance runner (PROMPT-009.1 Batch G).
#
# Runs browser acceptance suites against a REAL backend and PostgreSQL in an ISOLATED stack:
#   - own Docker Compose project (telecart-qa), own ports, own volume, own storage directory
#   - fresh random database passwords, encryption key, synthetic Telegram bot token and
#     administrator password for every run (kept in .qa/, which Git ignores; never printed)
#   - only test-owned resources are removed afterwards (the telecart-qa project and .qa/storage)
# The owner's development database, Mailpit, storage directory and .env are never used.
#
# Usage: scripts/qa.sh <suite>   suites: all, seller, admin, customer, catalog, visual, a11y, audit, backend
#        scripts/qa.sh report    open the latest Playwright HTML report
# Environment: QA_KEEP=1 keeps the stack running afterwards; QA_SKIP_BUILD=1 reuses the backend jar.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
QA="$ROOT/.qa"
REPORTS="$ROOT/frontend/qa-reports"
PROJECT=telecart-qa
DB_PORT=55440 SMTP_PORT=11030 MAIL_UI_PORT=18030 HTTP_PORT=18180 MGMT_PORT=18181 GATEWAY_PORT=13110 SELLER_GATEWAY_PORT=13120
CUSTOMER_PORT=14100 SELLER_PORT=14101 ADMIN_PORT=14102 SELLER_APP_PORT=14103
suite="${1:-all}"
# Never inherit the developer environment (database, storage, tokens) from the calling shell.
for v in $(compgen -v | grep '^TELECART_' || true); do unset "$v"; done

if [[ "$suite" == "report" ]]; then
  exec bash -c "cd '$ROOT/frontend' && pnpm exec playwright show-report qa-reports/playwright-html"
fi

case "$suite" in
  all) specs=() ;;
  seller) specs=(e2e/identity.spec.ts e2e/stores.spec.ts e2e/catalog.spec.ts e2e/acceptance) ;;
  admin) specs=(e2e/identity.spec.ts e2e/acceptance/admin.acceptance.spec.ts) ;;
  customer) specs=(e2e/smoke.spec.ts e2e/gateway.spec.ts e2e/seller-gateway.spec.ts e2e/seller-app-catalog.spec.ts e2e/acceptance/customer.acceptance.spec.ts e2e/storefront.spec.ts e2e/checkout.spec.ts e2e/seller-orders.spec.ts e2e/payments-fulfillment.spec.ts e2e/aftersales.spec.ts) ;;
  catalog) specs=(e2e/catalog.spec.ts e2e/seller-app-catalog.spec.ts e2e/acceptance/catalog.acceptance.spec.ts) ;;
  visual) specs=(e2e/visual/visual.spec.ts) ;;
  a11y) specs=(e2e/visual/visual.spec.ts --grep "a11y:|focus:") ;;
  # UX audit capture (test-only harness, PROMPT-011): journeys, screenshots and axe results in qa-reports/audit
  audit) specs=(e2e/audit/audit.spec.ts --project=desktop) ;;
  backend)
    # Backend unit, integration, architecture and database tests: Testcontainers creates and
    # removes its own PostgreSQL containers; nothing else is touched.
    cd "$ROOT/backend" && ./mvnw -B verify
    node "$ROOT/frontend/scripts/qa-summary.mjs" "$REPORTS" "$ROOT/backend/target/surefire-reports" || true
    exit 0
    ;;
  *) echo "Unknown suite '$suite'. Use: all, seller, admin, customer, catalog, visual, a11y, audit, backend, report" >&2; exit 2 ;;
esac

mkdir -p "$QA/storage" "$REPORTS"
chmod 700 "$QA"
ENV_FILE="$QA/qa.env"
(
  umask 077
  cat > "$ENV_FILE" <<EOF
COMPOSE_PROJECT_NAME=$PROJECT
POSTGRES_SUPERUSER_PASSWORD=qa-$(openssl rand -hex 16)
TELECART_DB_MIGRATION_PASSWORD=qa-$(openssl rand -hex 16)
TELECART_DB_APP_PASSWORD=qa-$(openssl rand -hex 16)
TELECART_DB_PORT=$DB_PORT
TELECART_MAILPIT_SMTP_PORT=$SMTP_PORT
TELECART_MAILPIT_UI_PORT=$MAIL_UI_PORT
TELECART_HTTP_PORT=$HTTP_PORT
TELECART_MANAGEMENT_PORT=$MGMT_PORT
TELECART_TELEGRAM_GATEWAY_PORT=$GATEWAY_PORT
TELECART_SELLER_GATEWAY_PORT=$SELLER_GATEWAY_PORT
TELECART_ENCRYPTION_KEYS=k1:$(openssl rand -base64 32)
TELECART_TELEGRAM_BOT_TOKEN=123456789:SYNTHETIC$(openssl rand -hex 16)
TELECART_TELEGRAM_BOT_USERNAME=telecart_qa_bot
TELECART_TELEGRAM_WEBHOOK_SECRET=$(openssl rand -hex 32)
TELECART_DB_URL=jdbc:postgresql://127.0.0.1:$DB_PORT/telecart
TELECART_SMTP_PORT=$SMTP_PORT
TELECART_STORAGE_DIR=$QA/storage
TELECART_ENVIRONMENT=local
TELECART_E2E_ADMIN_PASSWORD="qa admin $(openssl rand -hex 12)"
EOF
)
set -a; . "$ENV_FILE"; set +a

compose() { docker compose -p "$PROJECT" --env-file "$ENV_FILE" --profile telegram --profile telegram-seller "$@"; }
backend_pid=""
cleanup() {
  [[ -n "$backend_pid" ]] && kill "$backend_pid" 2>/dev/null || true
  if [[ "${QA_KEEP:-0}" != "1" ]]; then
    compose down --volumes >/dev/null 2>&1 || true
    rm -rf "$QA/storage" "$ENV_FILE"
  fi
}
trap cleanup EXIT

echo "QA stack: project $PROJECT, database 127.0.0.1:$DB_PORT, backend 127.0.0.1:$HTTP_PORT (isolated)"
compose down --volumes >/dev/null 2>&1 || true
compose up -d --wait postgres mailpit
if [[ "${QA_SKIP_BUILD:-0}" != "1" || ! -f "$ROOT/backend/target/telecart-backend.jar" ]]; then
  (cd "$ROOT/backend" && ./mvnw -B -q -DskipTests package)
fi
for who in mobile desktop; do
  printf '%s\n%s\n' "$TELECART_E2E_ADMIN_PASSWORD" "$TELECART_E2E_ADMIN_PASSWORD" | java -jar "$ROOT/backend/target/telecart-backend.jar" \
    --spring.main.web-application-type=none --telecart.admin-provisioning.username="e2e.admin.$who" \
    --telecart.mail.enabled=false > "$QA/provision-$who.log" 2>&1 || { tail -n 30 "$QA/provision-$who.log"; exit 1; }
done
SPRING_PROFILES_ACTIVE=e2e TELECART_MAIL_ENABLED=true \
  TELECART_ALLOWED_ORIGINS="http://127.0.0.1:$CUSTOMER_PORT,http://127.0.0.1:$SELLER_PORT,http://127.0.0.1:$ADMIN_PORT,http://127.0.0.1:$SELLER_APP_PORT" \
  TELECART_SELLER_APP_URL="http://127.0.0.1:$SELLER_PORT" TELECART_ADMIN_APP_URL="http://127.0.0.1:$ADMIN_PORT" \
  java -jar "$ROOT/backend/target/telecart-backend.jar" > "$QA/backend.log" 2>&1 &
backend_pid=$!
for _ in $(seq 1 60); do
  curl -fsS "http://127.0.0.1:$MGMT_PORT/actuator/health/readiness" >/dev/null 2>&1 && break
  kill -0 "$backend_pid" 2>/dev/null || { tail -n 40 "$QA/backend.log"; exit 1; }
  sleep 2
done
curl -fsS "http://127.0.0.1:$MGMT_PORT/actuator/health/readiness" >/dev/null || { tail -n 40 "$QA/backend.log"; exit 1; }

(cd "$ROOT/frontend" && pnpm -s build >/dev/null)
compose up -d --wait telegram-gateway seller-gateway

status=0
(
  cd "$ROOT/frontend"
  export TELECART_API_PROXY_TARGET="http://127.0.0.1:$HTTP_PORT" TELECART_E2E_CUSTOMER_PORT=$CUSTOMER_PORT \
    TELECART_E2E_SELLER_PORT=$SELLER_PORT TELECART_E2E_ADMIN_PORT=$ADMIN_PORT TELECART_E2E_SELLER_APP_PORT=$SELLER_APP_PORT \
    TELECART_E2E_MAILPIT_URL="http://127.0.0.1:$MAIL_UI_PORT" TELECART_E2E_GATEWAY_URL="http://127.0.0.1:$GATEWAY_PORT" \
    TELECART_E2E_SELLER_GATEWAY_URL="http://127.0.0.1:$SELLER_GATEWAY_PORT" \
    TELECART_E2E_BOT_TOKEN="$TELECART_TELEGRAM_BOT_TOKEN" TELECART_QA_REPORTS=1
  # Test-only published-store fixture (e2e/storefront.spec.ts): the throwaway QA database's own superuser.
  export TELECART_E2E_PSQL="docker exec -i $PROJECT-postgres-1 psql -U postgres -d telecart -v ON_ERROR_STOP=1 -q"
  [[ "$suite" == "audit" ]] && export TELECART_UX_AUDIT=1 TELECART_E2E_WEBHOOK_SECRET="$TELECART_TELEGRAM_WEBHOOK_SECRET"
  if [[ "$suite" == "visual" || "$suite" == "all" ]]; then
    # Screenshot baselines are Linux images (CI and the Playwright container): compare them only on
    # Linux; elsewhere the layout, focus, accessibility and nine-viewport checks still run.
    if [[ "$(uname -s)" == "Linux" ]]; then export TELECART_VISUAL_SNAPSHOTS=1
    else echo "Note: screenshot comparison skipped on $(uname -s) (Linux baselines); it runs in CI."; fi
    [[ "$suite" == "visual" ]] && export TELECART_VISUAL_VIEWPORTS=1
  fi
  pnpm exec playwright test ${specs[@]+"${specs[@]}"}
) || status=$?

node "$ROOT/frontend/scripts/qa-summary.mjs" "$REPORTS" "$ROOT/backend/target/surefire-reports" || true
echo "HTML report: frontend/qa-reports/playwright-html/index.html (open with: scripts/dev.sh qa report)"
echo "Summary:     frontend/qa-reports/QA_SUMMARY.md"
exit "$status"
