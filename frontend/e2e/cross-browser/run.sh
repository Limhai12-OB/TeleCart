#!/usr/bin/env bash
# Cross-browser check (TASK-013.2): runs the browser suites in the official Playwright container,
# which holds matching Chromium, Firefox and WebKit builds. Nothing is installed on this machine.
# Playwright WebKit is not Safari: see docs/05-implementation-planning/MANUAL_BROWSER_CHECKLIST.md.
#
# Usage: frontend/e2e/cross-browser/run.sh stub        synthetic fixtures, no backend
#        frontend/e2e/cross-browser/run.sh real        isolated telecart-qa stack (scripts/qa.sh), real backend
#        frontend/e2e/cross-browser/run.sh <mode> -- <playwright arguments>   replaces the selection
# Reports: .qa/cross-browser/<time>/ (git-ignored, never deleted here), with <phase>/proxy.log: one line per
# /api request through the preview proxy (path without query, status, time; no headers or bodies). The backend
# log of every phase is appended to .qa/backend-cross-browser.log. Do not run beside another QA run.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
IMAGE=mcr.microsoft.com/playwright:v1.66.0-noble
mode="${1:-}"; shift || true
[[ "${1:-}" == "--" ]] && shift
QA="$ROOT/.qa"
OUT="$QA/cross-browser/$(date +%Y%m%d-%H%M%S)"
PROJECTS=(firefox-desktop firefox-phone webkit-desktop webkit-phone)
WINDOW=5

# Starts one container with an isolated copy of frontend/ (its node_modules are Linux builds).
container() {
  local name=$1; shift
  mkdir -p "$OUT/$name/frontend"
  tar -C "$ROOT/frontend" --exclude node_modules --exclude dist --exclude qa-reports --exclude test-results -cf - . |
    tar -x -C "$OUT/$name/frontend"
  docker run --rm --name "telecart-cross-browser-$name" --ipc=host --memory=5g \
    -e TELECART_E2E_BROWSERS=firefox,webkit -e TELECART_QA_REPORTS=1 -e TELECART_PROXY_LOG=/work/proxy.log "${ENVIRONMENT[@]}" \
    -v "$OUT/$name:/work" -w /work/frontend "$IMAGE" bash -c '
      set -e
      npm i -g pnpm@12.29.0 >/dev/null 2>&1
      # Real mode only (PROMPT-016A): the published-store fixture needs psql, which the image lacks.
      if [ -n "${TELECART_E2E_PSQL:-}" ]; then
        { apt-get update -qq && apt-get install -y -qq --no-install-recommends postgresql-client; } >/tmp/apt.log 2>&1 ||
          { tail -20 /tmp/apt.log; exit 1; }
      fi
      pnpm install --frozen-lockfile >/tmp/install.log 2>&1 || { tail -20 /tmp/install.log; exit 1; }
      pnpm -s build >/tmp/build.log 2>&1 || { tail -30 /tmp/build.log; exit 1; }
      exec pnpm exec playwright test --workers=1 "$@"' run "$@"
}
projects() { printf -- '--project=%s\n' "$@"; }

case "$mode" in
  stub)
    ENVIRONMENT=(-e TELECART_API_PROXY_TARGET=http://127.0.0.1:9)
    if [[ $# -gt 0 ]]; then container stub "$@"
    else container stub e2e/visual/visual.spec.ts e2e/cross-browser/interaction.spec.ts $(projects "${PROJECTS[@]}"); fi
    ;;
  real)
    backend_pid=""
    # Same clean-up as scripts/qa.sh: only the telecart-qa project, its storage and its secrets. Both
    # profiles that qa.sh starts are named, or Compose leaves the QA seller gateway running (it belongs to
    # the telegram-seller profile; found in PROMPT-014B, fixed in PROMPT-014B.1).
    cleanup() {
      [[ -n "$backend_pid" ]] && kill "$backend_pid" 2>/dev/null || true
      docker compose -p telecart-qa --env-file "$QA/qa.env" --profile telegram --profile telegram-seller \
        -f "$ROOT/compose.yaml" down --volumes || true
      left=$(docker ps -aq --filter label=com.docker.compose.project=telecart-qa)
      [[ -z "$left" ]] || echo "Warning: telecart-qa containers still present: $left" >&2
      rm -f "${QA:?}/qa.env"
      rm -rf "${QA:?}/storage"
    }
    trap cleanup EXIT
    # The normal runner creates the isolated database, mail, secrets and administrators (and runs the
    # Chromium customer suite on the way); QA_KEEP=1 leaves the containers but stops the backend.
    QA_KEEP=1 "$ROOT/scripts/qa.sh" customer
    set -a; . "$QA/qa.env"; set +a
    JAR="$ROOT/backend/target/telecart-backend.jar"
    for admin in "${PROJECTS[@]}" step.desktop "${PROJECTS[@]/#/step.}"; do
      printf '%s\n%s\n' "$TELECART_E2E_ADMIN_PASSWORD" "$TELECART_E2E_ADMIN_PASSWORD" | java -jar "$JAR" \
        --spring.main.web-application-type=none --telecart.admin-provisioning.username="e2e.admin.${admin//-/.}" \
        --telecart.mail.enabled=false >"$QA/provision-extra.log" 2>&1 || { tail -n 30 "$QA/provision-extra.log"; exit 1; }
    done
    backend() {
      if [[ -n "$backend_pid" ]]; then kill "$backend_pid"; wait "$backend_pid" 2>/dev/null || true; fi
      SPRING_PROFILES_ACTIVE=e2e TELECART_MAIL_ENABLED=true \
        TELECART_ALLOWED_ORIGINS="http://127.0.0.1:14100,http://127.0.0.1:14101,http://127.0.0.1:14102" \
        TELECART_SELLER_APP_URL=http://127.0.0.1:14101 TELECART_ADMIN_APP_URL=http://127.0.0.1:14102 \
        java -jar "$JAR" "$@" >>"$QA/backend-cross-browser.log" 2>&1 &
      backend_pid=$!
      for _ in $(seq 1 60); do
        curl -fsS "http://127.0.0.1:$TELECART_MANAGEMENT_PORT/actuator/health/readiness" >/dev/null 2>&1 && return
        kill -0 "$backend_pid" 2>/dev/null || break
        sleep 2
      done
      tail -n 40 "$QA/backend-cross-browser.log"; return 1
    }
    # The browser and the preview servers run inside the container on 127.0.0.1 (same origins and
    # cookies as on the host); only the API proxy and Mailpit reach out to the host.
    ENVIRONMENT=(-e "TELECART_API_PROXY_TARGET=http://host.docker.internal:$TELECART_HTTP_PORT"
      -e "TELECART_E2E_MAILPIT_URL=http://host.docker.internal:$TELECART_MAILPIT_UI_PORT"
      -e TELECART_E2E_CUSTOMER_PORT=14100 -e TELECART_E2E_SELLER_PORT=14101 -e TELECART_E2E_ADMIN_PORT=14102
      -e TELECART_E2E_ADMIN_PASSWORD -e TELECART_TELEGRAM_BOT_TOKEN
      # Test-only published-store fixture (storefront and checkout specs): the throwaway telecart-qa
      # database's own superuser, reached through the host port; never the development database.
      -e "TELECART_E2E_PSQL=psql -h host.docker.internal -p $TELECART_DB_PORT -U postgres -d telecart -v ON_ERROR_STOP=1 -q"
      -e "PGPASSWORD=$POSTGRES_SUPERUSER_PASSWORD")
    SHORT=(--telecart.identity.recent-authentication="${WINDOW}s" --telecart.identity.admin.step-up="${WINDOW}s")
    SENSITIVE=(-e TELECART_E2E_ADMIN_PREFIX=e2e.admin.step. -e "TELECART_E2E_CONFIRMATION_WINDOW=$WINDOW")
    status=0
    if [[ $# -gt 0 ]]; then
      if [[ "$*" == *sensitive* ]]; then backend "${SHORT[@]}"; ENVIRONMENT+=("${SENSITIVE[@]}"); else backend; fi
      container real "$@" || status=$?
    else
      backend
      container real-desktop e2e/smoke.spec.ts e2e/identity.spec.ts e2e/stores.spec.ts e2e/catalog.spec.ts \
        e2e/storefront.spec.ts e2e/checkout.spec.ts e2e/acceptance $(projects firefox-desktop webkit-desktop) || status=$?
      container real-phone e2e/identity.spec.ts e2e/stores.spec.ts e2e/catalog.spec.ts \
        e2e/storefront.spec.ts e2e/checkout.spec.ts \
        $(projects firefox-phone webkit-phone) || status=$?
      # Short confirmation windows: the server asks for the password or the code again after seconds.
      backend "${SHORT[@]}"
      ENVIRONMENT+=("${SENSITIVE[@]}")
      container sensitive e2e/cross-browser/sensitive.spec.ts $(projects desktop "${PROJECTS[@]}") || status=$?
    fi
    exit "$status"
    ;;
  *) sed -n '2,14p' "${BASH_SOURCE[0]}"; exit 2 ;;
esac
