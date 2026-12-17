-- TeleCart IM0 — platform foundation (TD-011: platform_setting, platform_setting_history,
-- idempotency_record, outbox_event, audit_event) and tenant-context helpers for RLS (ADR-007).
-- Runs as telecart_owner. The runtime role telecart_app receives only the grants listed here
-- (deny by default for every other table).
-- Deferred to the milestone that first needs them: stored_object (object storage, IM2/IM3),
-- shedlock and job_run (scheduled jobs, IM5). FKs to administrator are added in IM1.

SET lock_timeout = '5s';

-- ---------------------------------------------------------------------------
-- Tenant context helpers (transaction-local settings, fail-closed)
-- ---------------------------------------------------------------------------
CREATE FUNCTION current_store_id() RETURNS uuid
    LANGUAGE sql STABLE PARALLEL SAFE
AS $$ SELECT NULLIF(current_setting('app.store_id', true), '')::uuid $$;

CREATE FUNCTION is_platform_scope() RETURNS boolean
    LANGUAGE sql STABLE PARALLEL SAFE
AS $$ SELECT coalesce(current_setting('app.scope', true), '') = 'platform' $$;

COMMENT ON FUNCTION current_store_id() IS 'Tenant (store) of the current transaction; NULL when unset, so RLS predicates fail closed.';
COMMENT ON FUNCTION is_platform_scope() IS 'True only when a platform-scoped service explicitly set app.scope=platform in this transaction.';

-- ---------------------------------------------------------------------------
-- platform_setting / platform_setting_history
-- ---------------------------------------------------------------------------
CREATE TABLE platform_setting (
    key         varchar(64)  NOT NULL,
    value       jsonb        NOT NULL,
    updated_by  uuid,
    updated_at  timestamptz  NOT NULL DEFAULT now(),
    version     bigint       NOT NULL DEFAULT 0,
    CONSTRAINT pk_platform_setting PRIMARY KEY (key),
    CONSTRAINT ck_platform_setting__key CHECK (key ~ '^[a-z0-9]+([._-][a-z0-9]+)*$')
);

CREATE TABLE platform_setting_history (
    id          uuid         NOT NULL,
    key         varchar(64)  NOT NULL,
    old_value   jsonb,
    new_value   jsonb        NOT NULL,
    changed_by  uuid,
    reason      text         NOT NULL,
    changed_at  timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_platform_setting_history PRIMARY KEY (id),
    CONSTRAINT fk_platform_setting_history__key FOREIGN KEY (key) REFERENCES platform_setting (key) ON DELETE RESTRICT
);
CREATE INDEX ix_platform_setting_history__key_changed_at ON platform_setting_history (key, changed_at);

-- ---------------------------------------------------------------------------
-- idempotency_record
-- ---------------------------------------------------------------------------
CREATE TABLE idempotency_record (
    scope            varchar(16)  NOT NULL,
    actor_id         uuid         NOT NULL,
    idempotency_key  uuid         NOT NULL,
    operation_id     varchar(64)  NOT NULL,
    store_id         uuid,
    request_hash     bytea        NOT NULL,
    response_status  smallint,
    response_body    jsonb,
    resource_id      uuid,
    created_at       timestamptz  NOT NULL DEFAULT now(),
    expires_at       timestamptz  NOT NULL,
    CONSTRAINT pk_idempotency_record PRIMARY KEY (scope, actor_id, idempotency_key),
    CONSTRAINT ck_idempotency_record__scope CHECK (scope IN ('CUSTOMER', 'SELLER', 'ADMIN', 'SYSTEM')),
    CONSTRAINT ck_idempotency_record__expiry CHECK (expires_at > created_at),
    CONSTRAINT ck_idempotency_record__hash CHECK (octet_length(request_hash) = 32)
);
CREATE INDEX ix_idempotency_record__expires_at ON idempotency_record (expires_at);

-- ---------------------------------------------------------------------------
-- outbox_event (ADR-019)
-- ---------------------------------------------------------------------------
CREATE TABLE outbox_event (
    id               uuid          NOT NULL,
    event_type       varchar(64)   NOT NULL,
    event_version    smallint      NOT NULL DEFAULT 1,
    aggregate_type   varchar(32)   NOT NULL,
    aggregate_id     uuid          NOT NULL,
    store_id         uuid,
    order_mode       varchar(4),
    payload          jsonb         NOT NULL,
    correlation_id   varchar(64),
    causation_id     uuid,
    occurred_at      timestamptz   NOT NULL DEFAULT now(),
    status           varchar(12)   NOT NULL DEFAULT 'PENDING',
    attempts         integer       NOT NULL DEFAULT 0,
    next_attempt_at  timestamptz   NOT NULL DEFAULT now(),
    claimed_by       varchar(64),
    claimed_until    timestamptz,
    last_error       varchar(500),
    processed_at     timestamptz,
    CONSTRAINT pk_outbox_event PRIMARY KEY (id),
    CONSTRAINT ck_outbox_event__status CHECK (status IN ('PENDING', 'PROCESSING', 'DONE', 'FAILED')),
    CONSTRAINT ck_outbox_event__attempts CHECK (attempts >= 0),
    CONSTRAINT ck_outbox_event__version CHECK (event_version >= 1),
    CONSTRAINT ck_outbox_event__type CHECK (event_type ~ '^[a-z]+(\.[a-z_]+)+$'),
    CONSTRAINT ck_outbox_event__order_mode CHECK (order_mode IS NULL OR order_mode IN ('LIVE', 'TEST')),
    CONSTRAINT ck_outbox_event__processed CHECK ((status = 'DONE') = (processed_at IS NOT NULL)),
    CONSTRAINT ck_outbox_event__claim CHECK (status <> 'PROCESSING' OR (claimed_by IS NOT NULL AND claimed_until IS NOT NULL))
);
CREATE INDEX ix_outbox_event__due ON outbox_event (next_attempt_at) WHERE status IN ('PENDING', 'PROCESSING');
CREATE INDEX ix_outbox_event__aggregate ON outbox_event (aggregate_id, occurred_at);

-- ---------------------------------------------------------------------------
-- audit_event (append-only, hash-chained; FR-GOV-001, FR-GOV-002)
-- ---------------------------------------------------------------------------
CREATE TABLE audit_event (
    id              uuid          NOT NULL,
    sequence_no     bigint        GENERATED ALWAYS AS IDENTITY,
    occurred_at     timestamptz   NOT NULL DEFAULT clock_timestamp(),
    actor_type      varchar(10)   NOT NULL,
    actor_id        uuid,
    store_id        uuid,
    action          varchar(64)   NOT NULL,
    target_type     varchar(32)   NOT NULL,
    target_id       varchar(64),
    outcome         varchar(8)    NOT NULL,
    reason          text,
    correlation_id  varchar(64),
    ip_prefix_hash  bytea,
    details         jsonb,
    prev_hash       bytea,
    hash            bytea         NOT NULL,
    CONSTRAINT pk_audit_event PRIMARY KEY (id),
    CONSTRAINT uq_audit_event__sequence_no UNIQUE (sequence_no),
    CONSTRAINT ck_audit_event__actor_type CHECK (actor_type IN ('SELLER', 'CUSTOMER', 'ADMIN', 'SYSTEM', 'BOT')),
    CONSTRAINT ck_audit_event__outcome CHECK (outcome IN ('SUCCESS', 'REFUSED', 'FAILED')),
    CONSTRAINT ck_audit_event__action CHECK (action ~ '^[a-z]+(\.[a-z_]+)+$'),
    CONSTRAINT ck_audit_event__hash CHECK (octet_length(hash) = 32 AND (prev_hash IS NULL OR octet_length(prev_hash) = 32))
);
CREATE INDEX ix_audit_event__store_occurred ON audit_event (store_id, occurred_at);
CREATE INDEX ix_audit_event__actor_occurred ON audit_event (actor_type, actor_id, occurred_at);
CREATE INDEX ix_audit_event__action_occurred ON audit_event (action, occurred_at);

-- ---------------------------------------------------------------------------
-- Seed data (non-secret platform defaults)
-- ---------------------------------------------------------------------------
INSERT INTO platform_setting (key, value) VALUES
    ('platform.maintenance', '{"scheduled": false}'::jsonb);

-- ---------------------------------------------------------------------------
-- Runtime privileges (least privilege; insert-only tables get no UPDATE/DELETE)
-- ---------------------------------------------------------------------------
REVOKE ALL ON ALL TABLES IN SCHEMA telecart FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE ON platform_setting TO telecart_app;
GRANT SELECT, INSERT ON platform_setting_history TO telecart_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON idempotency_record TO telecart_app;
GRANT SELECT, INSERT, UPDATE ON outbox_event TO telecart_app;
GRANT SELECT, INSERT ON audit_event TO telecart_app;
GRANT EXECUTE ON FUNCTION current_store_id(), is_platform_scope() TO telecart_app;
