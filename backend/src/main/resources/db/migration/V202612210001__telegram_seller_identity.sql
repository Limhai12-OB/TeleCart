-- TeleCart PROMPT-014A batch B: Telegram-first seller identity (PDV2-021 D-01..D-08, owner decisions
-- Q1-Q4, Q7). Forward-only. Existing rows are not rewritten: every existing seller keeps its username,
-- password and recovery email, and the new columns default to the website behaviour.

SET lock_timeout = '5s';

-- D-01: a seller who starts in Telegram has no username, password or email yet. Username and password
-- are set together (first password enrolment, D-05); website accounts always keep both.
ALTER TABLE seller_account
    ALTER COLUMN username_normalized DROP NOT NULL,
    ALTER COLUMN username_display DROP NOT NULL,
    ALTER COLUMN password_hash DROP NOT NULL,
    ALTER COLUMN password_changed_at DROP NOT NULL,
    ALTER COLUMN recovery_email DROP NOT NULL,
    ADD COLUMN created_via varchar(16) NOT NULL DEFAULT 'WEBSITE',
    ADD CONSTRAINT ck_seller_account__created_via CHECK (created_via IN ('WEBSITE', 'TELEGRAM')),
    ADD CONSTRAINT ck_seller_account__password_credentials CHECK (
        (username_normalized IS NULL AND username_display IS NULL AND password_hash IS NULL AND password_changed_at IS NULL)
        OR (username_normalized IS NOT NULL AND username_display IS NOT NULL AND password_hash IS NOT NULL
            AND password_changed_at IS NOT NULL)),
    ADD CONSTRAINT ck_seller_account__website_password CHECK (created_via <> 'WEBSITE' OR password_hash IS NOT NULL),
    ADD CONSTRAINT ck_seller_account__email_verified CHECK (recovery_email_verified_at IS NULL OR recovery_email IS NOT NULL);

-- D-02 (Q1, Q2): the Telegram sign-in link. Separate from the verified Telegram identity
-- (seller_verification) and from the notification destination (bot_link); neither of those is ever
-- converted into a sign-in link. One active link per seller and per Telegram account; history kept.
CREATE TABLE seller_telegram_auth_link (
    id                uuid         NOT NULL,
    seller_id         uuid         NOT NULL,
    telegram_user_id  bigint       NOT NULL,
    status            varchar(10)  NOT NULL DEFAULT 'ACTIVE',
    linked_via        varchar(16)  NOT NULL,
    linked_at         timestamptz  NOT NULL,
    unlinked_at       timestamptz,
    unlink_reason     varchar(32),
    CONSTRAINT pk_seller_telegram_auth_link PRIMARY KEY (id),
    CONSTRAINT fk_seller_telegram_auth_link__seller FOREIGN KEY (seller_id) REFERENCES seller_account (id) ON DELETE CASCADE,
    CONSTRAINT ck_seller_telegram_auth_link__user CHECK (telegram_user_id > 0),
    CONSTRAINT ck_seller_telegram_auth_link__status CHECK (status IN ('ACTIVE', 'UNLINKED')),
    CONSTRAINT ck_seller_telegram_auth_link__via CHECK (linked_via IN ('REGISTRATION', 'PASSWORD_PROOF')),
    CONSTRAINT ck_seller_telegram_auth_link__unlinked CHECK ((status = 'ACTIVE') = (unlinked_at IS NULL))
);
CREATE UNIQUE INDEX ux_seller_telegram_auth_link__seller_active ON seller_telegram_auth_link (seller_id) WHERE status = 'ACTIVE';
CREATE UNIQUE INDEX ux_seller_telegram_auth_link__user_active ON seller_telegram_auth_link (telegram_user_id) WHERE status = 'ACTIVE';

-- D-06, D-08 (Q3): the seller Mini App credential is a separate session type. It is a bearer token
-- held in memory, never a cookie; it lasts at most 24 hours, has no remembered device and is bound to
-- the sign-in link, so unlinking ends it.
ALTER TABLE auth_session
    ADD COLUMN credential_type varchar(16) NOT NULL DEFAULT 'COOKIE',
    ADD COLUMN telegram_auth_link_id uuid,
    ADD CONSTRAINT fk_auth_session__telegram_auth_link FOREIGN KEY (telegram_auth_link_id)
        REFERENCES seller_telegram_auth_link (id) ON DELETE CASCADE,
    ADD CONSTRAINT ck_auth_session__credential_type CHECK (credential_type IN ('COOKIE', 'MINI_APP')),
    ADD CONSTRAINT ck_auth_session__mini_app CHECK (credential_type <> 'MINI_APP' OR (actor_type = 'SELLER'
        AND telegram_auth_link_id IS NOT NULL AND remembered_device_id IS NULL
        AND absolute_expires_at <= created_at + interval '24 hours' AND idle_timeout_seconds <= 1800)),
    ADD CONSTRAINT ck_auth_session__cookie CHECK (credential_type <> 'COOKIE' OR telegram_auth_link_id IS NULL);
CREATE INDEX ix_auth_session__telegram_auth_link ON auth_session (telegram_auth_link_id) WHERE telegram_auth_link_id IS NOT NULL;

-- D-01: a validated Telegram launch that has no sign-in link yet receives a short-lived, single-use
-- enrolment ticket (the launch data itself can be used only once). The ticket only allows creating a
-- new account or proving ownership of an existing one; it is never a session.
CREATE TABLE telegram_enrolment_ticket (
    token_hash        bytea        NOT NULL,
    telegram_user_id  bigint       NOT NULL,
    language          varchar(2)   NOT NULL,
    created_at        timestamptz  NOT NULL,
    expires_at        timestamptz  NOT NULL,
    consumed_at       timestamptz,
    CONSTRAINT pk_telegram_enrolment_ticket PRIMARY KEY (token_hash),
    CONSTRAINT ck_telegram_enrolment_ticket__hash CHECK (octet_length(token_hash) = 32),
    CONSTRAINT ck_telegram_enrolment_ticket__user CHECK (telegram_user_id > 0),
    CONSTRAINT ck_telegram_enrolment_ticket__language CHECK (language IN ('km', 'en')),
    CONSTRAINT ck_telegram_enrolment_ticket__lifetime CHECK (expires_at > created_at AND expires_at <= created_at + interval '15 minutes')
);
CREATE INDEX ix_telegram_enrolment_ticket__expires_at ON telegram_enrolment_ticket (expires_at);

-- D-04 (Q7): short single-use email codes for the Mini App, bound to the address they were sent to.
ALTER TABLE one_time_token DROP CONSTRAINT ck_one_time_token__purpose;
ALTER TABLE one_time_token ADD CONSTRAINT ck_one_time_token__purpose
    CHECK (purpose IN ('PASSWORD_RESET', 'EMAIL_VERIFICATION', 'EMAIL_CODE', 'BOT_LINK', 'TELEGRAM_VERIFICATION', 'ADMIN_SETUP'));

GRANT SELECT, INSERT, UPDATE ON seller_telegram_auth_link TO telecart_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON telegram_enrolment_ticket TO telecart_app;
