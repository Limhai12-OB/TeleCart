-- TeleCart IM1 — identity, sessions, MFA, Telegram customer identity, throttling (TD-011, TD-016,
-- Checkpoint I). Forward-only; IM0 tables are unchanged except two deferred FKs to administrator.
-- Deviations from TD-011 (recorded in the IM1 report): remembered devices get their own table
-- (devices outlive 24-hour sessions, decision I2); admin_recovery_code added (decision I3);
-- auth_throttle added (PostgreSQL-backed throttling, PROMPT-007 §22); auth_session extended with
-- challenge, credential-version and recent-authentication columns.

SET lock_timeout = '5s';

CREATE TABLE seller_account (
    id                          uuid         NOT NULL,
    username_normalized         varchar(32)  NOT NULL,
    username_display            varchar(32)  NOT NULL,
    password_hash               varchar(255) NOT NULL,
    password_changed_at         timestamptz  NOT NULL,
    credential_version          integer      NOT NULL DEFAULT 1,
    recovery_email              varchar(254) NOT NULL,
    recovery_email_verified_at  timestamptz,
    preferred_language          varchar(2)   NOT NULL DEFAULT 'km',
    restriction_status          varchar(24)  NOT NULL DEFAULT 'ACTIVE',
    restriction_reason          text,
    deactivated_at              timestamptz,
    terms_version_accepted      varchar(32)  NOT NULL,
    created_at                  timestamptz  NOT NULL,
    version                     bigint       NOT NULL DEFAULT 0,
    CONSTRAINT pk_seller_account PRIMARY KEY (id),
    CONSTRAINT uq_seller_account__username UNIQUE (username_normalized),
    CONSTRAINT ck_seller_account__username CHECK (username_normalized ~ '^[a-z0-9._]{3,32}$'),
    CONSTRAINT ck_seller_account__restriction CHECK (restriction_status IN ('ACTIVE', 'RESTRICTED', 'SECURITY_LOCKDOWN', 'DEACTIVATED')),
    CONSTRAINT ck_seller_account__credential_version CHECK (credential_version >= 1),
    CONSTRAINT ck_seller_account__language CHECK (preferred_language IN ('km', 'en'))
);
CREATE INDEX ix_seller_account__recovery_email ON seller_account (recovery_email);

CREATE TABLE administrator (
    id                             uuid         NOT NULL,
    username                       varchar(64)  NOT NULL,
    display_name                   varchar(128) NOT NULL,
    password_hash                  varchar(255) NOT NULL,
    password_changed_at            timestamptz  NOT NULL,
    credential_version             integer      NOT NULL DEFAULT 1,
    status                         varchar(16)  NOT NULL DEFAULT 'PROVISIONED',
    mfa_secret_ciphertext          bytea,
    mfa_pending_secret_ciphertext  bytea,
    mfa_enrolled_at                timestamptz,
    last_totp_step                 bigint,
    created_by                     uuid,
    created_at                     timestamptz  NOT NULL,
    deactivated_at                 timestamptz,
    version                        bigint       NOT NULL DEFAULT 0,
    CONSTRAINT pk_administrator PRIMARY KEY (id),
    CONSTRAINT uq_administrator__username UNIQUE (username),
    CONSTRAINT fk_administrator__created_by FOREIGN KEY (created_by) REFERENCES administrator (id) ON DELETE RESTRICT,
    CONSTRAINT ck_administrator__username CHECK (username ~ '^[a-z0-9._]{3,64}$'),
    CONSTRAINT ck_administrator__status CHECK (status IN ('PROVISIONED', 'ACTIVE', 'DEACTIVATED')),
    CONSTRAINT ck_administrator__active_requires_mfa CHECK (status <> 'ACTIVE' OR (mfa_enrolled_at IS NOT NULL AND mfa_secret_ciphertext IS NOT NULL)),
    CONSTRAINT ck_administrator__credential_version CHECK (credential_version >= 1)
);

CREATE TABLE admin_recovery_code (
    id                uuid        NOT NULL,
    administrator_id  uuid        NOT NULL,
    code_hash         bytea       NOT NULL,
    created_at        timestamptz NOT NULL,
    consumed_at       timestamptz,
    invalidated_at    timestamptz,
    CONSTRAINT pk_admin_recovery_code PRIMARY KEY (id),
    CONSTRAINT fk_admin_recovery_code__administrator FOREIGN KEY (administrator_id) REFERENCES administrator (id) ON DELETE CASCADE,
    CONSTRAINT uq_admin_recovery_code__hash UNIQUE (code_hash),
    CONSTRAINT ck_admin_recovery_code__hash CHECK (octet_length(code_hash) = 32)
);
CREATE INDEX ix_admin_recovery_code__usable ON admin_recovery_code (administrator_id) WHERE consumed_at IS NULL AND invalidated_at IS NULL;

CREATE TABLE remembered_device (
    id                  uuid         NOT NULL,
    seller_id           uuid         NOT NULL,
    secret_hash         bytea        NOT NULL,
    credential_version  integer      NOT NULL,
    label               varchar(128),
    created_at          timestamptz  NOT NULL,
    last_used_at        timestamptz  NOT NULL,
    expires_at          timestamptz  NOT NULL,
    revoked_at          timestamptz,
    revoke_reason       varchar(32),
    CONSTRAINT pk_remembered_device PRIMARY KEY (id),
    CONSTRAINT fk_remembered_device__seller FOREIGN KEY (seller_id) REFERENCES seller_account (id) ON DELETE CASCADE,
    CONSTRAINT uq_remembered_device__secret UNIQUE (secret_hash),
    CONSTRAINT ck_remembered_device__secret CHECK (octet_length(secret_hash) = 32),
    CONSTRAINT ck_remembered_device__lifetime CHECK (expires_at > created_at AND expires_at <= created_at + interval '30 days')
);
CREATE INDEX ix_remembered_device__seller ON remembered_device (seller_id) WHERE revoked_at IS NULL;

CREATE TABLE auth_session (
    id                         uuid         NOT NULL,
    actor_type                 varchar(8)   NOT NULL,
    seller_id                  uuid,
    administrator_id           uuid,
    secret_hash                bytea        NOT NULL,
    state                      varchar(24)  NOT NULL,
    created_at                 timestamptz  NOT NULL,
    last_activity_at           timestamptz  NOT NULL,
    idle_timeout_seconds       integer      NOT NULL,
    absolute_expires_at        timestamptz  NOT NULL,
    challenge_expires_at       timestamptz,
    authenticated_at           timestamptz  NOT NULL,
    recent_auth_at             timestamptz,
    mfa_verified_at            timestamptz,
    credential_version         integer      NOT NULL,
    remembered_device_id       uuid,
    failed_challenge_attempts  smallint     NOT NULL DEFAULT 0,
    revoked_at                 timestamptz,
    revoke_reason              varchar(32),
    user_agent_label           varchar(128),
    CONSTRAINT pk_auth_session PRIMARY KEY (id),
    CONSTRAINT uq_auth_session__secret UNIQUE (secret_hash),
    CONSTRAINT fk_auth_session__seller FOREIGN KEY (seller_id) REFERENCES seller_account (id) ON DELETE CASCADE,
    CONSTRAINT fk_auth_session__administrator FOREIGN KEY (administrator_id) REFERENCES administrator (id) ON DELETE CASCADE,
    CONSTRAINT fk_auth_session__device FOREIGN KEY (remembered_device_id) REFERENCES remembered_device (id) ON DELETE SET NULL,
    CONSTRAINT ck_auth_session__actor CHECK ((actor_type = 'SELLER' AND seller_id IS NOT NULL AND administrator_id IS NULL)
        OR (actor_type = 'ADMIN' AND administrator_id IS NOT NULL AND seller_id IS NULL)),
    CONSTRAINT ck_auth_session__state CHECK (state IN ('ACTIVE', 'LOCKED', 'MFA_REQUIRED', 'MFA_ENROLMENT_REQUIRED', 'REVOKED', 'EXPIRED')),
    CONSTRAINT ck_auth_session__challenge CHECK (state NOT IN ('MFA_REQUIRED', 'MFA_ENROLMENT_REQUIRED') OR (actor_type = 'ADMIN' AND challenge_expires_at IS NOT NULL)),
    CONSTRAINT ck_auth_session__admin_mfa CHECK (actor_type <> 'ADMIN' OR state <> 'ACTIVE' OR mfa_verified_at IS NOT NULL),
    CONSTRAINT ck_auth_session__revoked CHECK ((state = 'REVOKED') = (revoked_at IS NOT NULL)),
    CONSTRAINT ck_auth_session__secret CHECK (octet_length(secret_hash) = 32),
    CONSTRAINT ck_auth_session__lifetime CHECK (absolute_expires_at > created_at AND idle_timeout_seconds > 0)
);
CREATE INDEX ix_auth_session__seller ON auth_session (seller_id) WHERE state IN ('ACTIVE', 'LOCKED');
CREATE INDEX ix_auth_session__administrator ON auth_session (administrator_id) WHERE state IN ('ACTIVE', 'MFA_REQUIRED', 'MFA_ENROLMENT_REQUIRED');
CREATE INDEX ix_auth_session__absolute_expires_at ON auth_session (absolute_expires_at);

CREATE TABLE customer_identity (
    id                uuid          NOT NULL,
    kind              varchar(8)    NOT NULL DEFAULT 'REAL',
    telegram_user_id  bigint,
    display_name      varchar(128),
    language          varchar(2)    NOT NULL DEFAULT 'km',
    owner_seller_id   uuid,
    last_seen_at      timestamptz,
    anonymized_at     timestamptz,
    created_at        timestamptz   NOT NULL,
    CONSTRAINT pk_customer_identity PRIMARY KEY (id),
    CONSTRAINT uq_customer_identity__telegram_user UNIQUE (telegram_user_id),
    CONSTRAINT fk_customer_identity__owner FOREIGN KEY (owner_seller_id) REFERENCES seller_account (id) ON DELETE CASCADE,
    CONSTRAINT ck_customer_identity__kind CHECK ((kind = 'REAL' AND telegram_user_id IS NOT NULL AND owner_seller_id IS NULL)
        OR (kind = 'TEST' AND telegram_user_id IS NULL AND owner_seller_id IS NOT NULL)),
    CONSTRAINT ck_customer_identity__telegram_user CHECK (telegram_user_id IS NULL OR telegram_user_id > 0),
    CONSTRAINT ck_customer_identity__language CHECK (language IN ('km', 'en'))
);

CREATE TABLE customer_session (
    id                    uuid         NOT NULL,
    customer_id           uuid         NOT NULL,
    token_hash            bytea        NOT NULL,
    init_data_auth_date   timestamptz  NOT NULL,
    created_at            timestamptz  NOT NULL,
    expires_at            timestamptz  NOT NULL,
    revoked_at            timestamptz,
    CONSTRAINT pk_customer_session PRIMARY KEY (id),
    CONSTRAINT fk_customer_session__customer FOREIGN KEY (customer_id) REFERENCES customer_identity (id) ON DELETE CASCADE,
    CONSTRAINT uq_customer_session__token UNIQUE (token_hash),
    CONSTRAINT ck_customer_session__token CHECK (octet_length(token_hash) = 32),
    CONSTRAINT ck_customer_session__lifetime CHECK (expires_at > created_at AND expires_at <= created_at + interval '24 hours')
);
CREATE INDEX ix_customer_session__expires_at ON customer_session (expires_at);

CREATE TABLE telegram_init_data_receipt (
    init_data_hash    bytea        NOT NULL,
    telegram_user_id  bigint       NOT NULL,
    auth_date         timestamptz  NOT NULL,
    accepted_at       timestamptz  NOT NULL,
    expires_at        timestamptz  NOT NULL,
    CONSTRAINT pk_telegram_init_data_receipt PRIMARY KEY (init_data_hash),
    CONSTRAINT ck_telegram_init_data_receipt__hash CHECK (octet_length(init_data_hash) = 32)
);
CREATE INDEX ix_telegram_init_data_receipt__expires_at ON telegram_init_data_receipt (expires_at);

CREATE TABLE one_time_token (
    id                uuid         NOT NULL,
    purpose           varchar(24)  NOT NULL,
    subject_type      varchar(16)  NOT NULL,
    subject_id        uuid         NOT NULL,
    token_hash        bytea        NOT NULL,
    bound_value_hash  bytea,
    expires_at        timestamptz  NOT NULL,
    consumed_at       timestamptz,
    attempts          smallint     NOT NULL DEFAULT 0,
    created_at        timestamptz  NOT NULL,
    CONSTRAINT pk_one_time_token PRIMARY KEY (id),
    CONSTRAINT uq_one_time_token__hash UNIQUE (token_hash),
    CONSTRAINT ck_one_time_token__purpose CHECK (purpose IN ('PASSWORD_RESET', 'EMAIL_VERIFICATION', 'BOT_LINK', 'TELEGRAM_VERIFICATION', 'ADMIN_SETUP')),
    CONSTRAINT ck_one_time_token__hash CHECK (octet_length(token_hash) = 32),
    CONSTRAINT ck_one_time_token__expiry CHECK (expires_at > created_at)
);
CREATE INDEX ix_one_time_token__subject ON one_time_token (subject_type, subject_id, purpose) WHERE consumed_at IS NULL;
CREATE INDEX ix_one_time_token__expires_at ON one_time_token (expires_at);

CREATE TABLE auth_throttle (
    scope              varchar(32)  NOT NULL,
    key_hash           bytea        NOT NULL,
    attempts           integer      NOT NULL,
    window_started_at  timestamptz  NOT NULL,
    blocked_until      timestamptz,
    block_count        integer      NOT NULL DEFAULT 0,
    updated_at         timestamptz  NOT NULL,
    CONSTRAINT pk_auth_throttle PRIMARY KEY (scope, key_hash),
    CONSTRAINT ck_auth_throttle__counts CHECK (attempts >= 0 AND block_count >= 0),
    CONSTRAINT ck_auth_throttle__key CHECK (octet_length(key_hash) = 32)
);
CREATE INDEX ix_auth_throttle__updated_at ON auth_throttle (updated_at);

-- Deferred IM0 references (TD-011): platform settings changed by administrators.
ALTER TABLE platform_setting ADD CONSTRAINT fk_platform_setting__updated_by
    FOREIGN KEY (updated_by) REFERENCES administrator (id) ON DELETE RESTRICT;
ALTER TABLE platform_setting_history ADD CONSTRAINT fk_platform_setting_history__changed_by
    FOREIGN KEY (changed_by) REFERENCES administrator (id) ON DELETE RESTRICT;

-- Runtime privileges: no DELETE on accounts; credential columns never readable by other roles.
GRANT SELECT, INSERT, UPDATE ON seller_account, administrator, admin_recovery_code, remembered_device, customer_identity TO telecart_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON auth_session, customer_session, one_time_token, auth_throttle TO telecart_app;
GRANT SELECT, INSERT, DELETE ON telegram_init_data_receipt TO telecart_app;
