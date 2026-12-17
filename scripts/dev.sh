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

usage() {
  cat <<'USAGE'
Usage: scripts/dev.sh <command>

  setup            Create .env from .env.example (if missing) and install frontend dependencies
  up               Start PostgreSQL (Docker) and wait until healthy
  down             Stop local containers (data volume is kept)
  backend          Run the Spring Boot backend natively (http://localhost:8080)
  frontend [app]   Run frontend dev servers: customer | seller | admin | all (default: all)
  full-up          Start PostgreSQL + backend + frontends in Docker (profile "full")
  full-down        Stop the "full" profile containers (data volume is kept)
  test             Run backend tests (needs Docker) and frontend unit tests
  e2e              Run Playwright smoke tests (backend must be running)
  contract         Validate the OpenAPI contract and catalog consistency
  build            Build the backend jar and the three frontend apps
  status           Show container status and probe the backend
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
    (cd frontend && corepack enable && pnpm install --frozen-lockfile)
    ;;
  up)
    load_env
    docker compose up -d --wait postgres
    docker compose ps postgres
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
    (cd frontend && pnpm e2e)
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
