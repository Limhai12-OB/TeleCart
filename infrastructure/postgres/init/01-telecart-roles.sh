#!/bin/sh
# TeleCart — PostgreSQL role and schema bootstrap (runs once, on an empty data directory).
# Creates:
#   telecart_owner : owns the schema; used ONLY by Flyway migrations.
#   telecart_app   : runtime role; not superuser, not owner, NOBYPASSRLS.
# Passwords come from environment variables supplied by compose/.env (never committed).
set -eu

: "${POSTGRES_DB:?POSTGRES_DB is required}"
: "${TELECART_DB_OWNER_PASSWORD:?TELECART_DB_OWNER_PASSWORD is required}"
: "${TELECART_DB_APP_PASSWORD:?TELECART_DB_APP_PASSWORD is required}"

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v owner_pw="$TELECART_DB_OWNER_PASSWORD" -v app_pw="$TELECART_DB_APP_PASSWORD" -v db="$POSTGRES_DB" <<'SQL'
CREATE ROLE telecart_owner LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS PASSWORD :'owner_pw';
CREATE ROLE telecart_app   LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOINHERIT PASSWORD :'app_pw';

REVOKE ALL ON DATABASE :"db" FROM PUBLIC;
GRANT CONNECT, TEMPORARY ON DATABASE :"db" TO telecart_owner, telecart_app;

REVOKE CREATE ON SCHEMA public FROM PUBLIC;
CREATE SCHEMA telecart AUTHORIZATION telecart_owner;
GRANT USAGE ON SCHEMA telecart TO telecart_app;

ALTER ROLE telecart_owner SET search_path = telecart;
ALTER ROLE telecart_app   SET search_path = telecart;
ALTER ROLE telecart_owner SET timezone = 'UTC';
ALTER ROLE telecart_app   SET timezone = 'UTC';
SQL
