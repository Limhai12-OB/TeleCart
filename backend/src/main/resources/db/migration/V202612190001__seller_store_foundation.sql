-- TeleCart IM2 — seller verification, Telegram linking, stores, store configuration, private
-- storage (TD-011 modules seller, store, telegram, platform). Forward-only; IM0/IM1 data untouched.
-- Recorded deviations from TD-011 (IM2 report): stored_object gains (store_id, id) uniqueness and
-- image dimensions; delivery_zone gains estimated_period (contract DeliveryZone); payment_method_config
-- gains verified_history_id (revert target); payment_config_review gains config_id (one open review
-- per method) and evidence_object_ids (TOD-07 manual review evidence).

SET lock_timeout = '5s';

-- Seller context for RLS on the store table (owner may list and create own stores).
CREATE FUNCTION current_seller_id() RETURNS uuid
    LANGUAGE sql STABLE
AS $$ SELECT NULLIF(current_setting('app.seller_id', true), '')::uuid $$;
COMMENT ON FUNCTION current_seller_id() IS 'Seller of the current transaction; NULL when unset (owner-only store policy fails closed).';
GRANT EXECUTE ON FUNCTION current_seller_id() TO telecart_app;

-- ---------------------------------------------------------------- seller (GLOBAL)

CREATE TABLE seller_verification (
    id                    uuid         NOT NULL,
    seller_id             uuid         NOT NULL,
    status                varchar(16)  NOT NULL DEFAULT 'NOT_SUBMITTED',
    telegram_user_id      bigint,
    telegram_verified_at  timestamptz,
    phone_e164            varchar(16),
    phone_verified_at     timestamptz,
    phone_method          varchar(24),
    submitted_at          timestamptz,
    decided_at            timestamptz,
    decided_by            uuid,
    rejection_reason      text,
    resubmission_allowed  boolean      NOT NULL DEFAULT false,
    version               bigint       NOT NULL DEFAULT 0,
    CONSTRAINT pk_seller_verification PRIMARY KEY (id),
    CONSTRAINT uq_seller_verification__seller UNIQUE (seller_id),
    CONSTRAINT uq_seller_verification__telegram_user UNIQUE (telegram_user_id),
    CONSTRAINT fk_seller_verification__seller FOREIGN KEY (seller_id) REFERENCES seller_account (id) ON DELETE CASCADE,
    CONSTRAINT fk_seller_verification__decided_by FOREIGN KEY (decided_by) REFERENCES administrator (id) ON DELETE RESTRICT,
    CONSTRAINT ck_seller_verification__status CHECK (status IN ('NOT_SUBMITTED', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'REVOKED')),
    CONSTRAINT ck_seller_verification__submittable CHECK (status <> 'PENDING_REVIEW' OR (telegram_verified_at IS NOT NULL AND phone_verified_at IS NOT NULL)),
    CONSTRAINT ck_seller_verification__rejection CHECK (status <> 'REJECTED' OR rejection_reason IS NOT NULL),
    CONSTRAINT ck_seller_verification__phone CHECK (phone_e164 IS NULL OR phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
    CONSTRAINT ck_seller_verification__telegram_user CHECK (telegram_user_id IS NULL OR telegram_user_id > 0)
);
CREATE INDEX ix_seller_verification__queue ON seller_verification (status, submitted_at) WHERE status = 'PENDING_REVIEW';

CREATE TABLE verification_decision (
    id                uuid         NOT NULL,
    seller_id         uuid         NOT NULL,
    event             varchar(16)  NOT NULL,
    reason            text,
    administrator_id  uuid,
    occurred_at       timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_verification_decision PRIMARY KEY (id),
    CONSTRAINT fk_verification_decision__seller FOREIGN KEY (seller_id) REFERENCES seller_account (id) ON DELETE CASCADE,
    CONSTRAINT fk_verification_decision__administrator FOREIGN KEY (administrator_id) REFERENCES administrator (id) ON DELETE RESTRICT,
    CONSTRAINT ck_verification_decision__event CHECK (event IN ('SUBMITTED', 'APPROVED', 'REJECTED', 'REVOKED'))
);
CREATE INDEX ix_verification_decision__seller ON verification_decision (seller_id, occurred_at);

CREATE TABLE phone_verification_challenge (
    id           uuid         NOT NULL,
    seller_id    uuid         NOT NULL,
    phone_e164   varchar(16)  NOT NULL,
    method       varchar(24)  NOT NULL,
    code_hash    bytea,
    attempts     smallint     NOT NULL DEFAULT 0,
    expires_at   timestamptz  NOT NULL,
    consumed_at  timestamptz,
    created_at   timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_phone_verification_challenge PRIMARY KEY (id),
    CONSTRAINT fk_phone_verification_challenge__seller FOREIGN KEY (seller_id) REFERENCES seller_account (id) ON DELETE CASCADE,
    CONSTRAINT ck_phone_verification_challenge__attempts CHECK (attempts <= 5),
    CONSTRAINT ck_phone_verification_challenge__phone CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$')
);
CREATE INDEX ix_phone_verification_challenge__seller ON phone_verification_challenge (seller_id, created_at);

-- ---------------------------------------------------------------- telegram (GLOBAL)

CREATE TABLE bot_link (
    id                uuid         NOT NULL,
    seller_id         uuid         NOT NULL,
    telegram_user_id  bigint       NOT NULL,
    telegram_chat_id  bigint       NOT NULL,
    status            varchar(10)  NOT NULL DEFAULT 'ACTIVE',
    linked_at         timestamptz  NOT NULL DEFAULT now(),
    unlinked_at       timestamptz,
    CONSTRAINT pk_bot_link PRIMARY KEY (id),
    CONSTRAINT fk_bot_link__seller FOREIGN KEY (seller_id) REFERENCES seller_account (id) ON DELETE CASCADE,
    CONSTRAINT ck_bot_link__status CHECK (status IN ('ACTIVE', 'UNLINKED', 'BLOCKED')),
    CONSTRAINT ck_bot_link__unlinked CHECK ((status = 'ACTIVE') = (unlinked_at IS NULL))
);
-- One active destination per seller and one seller per chat (FR-NOTIF-002).
CREATE UNIQUE INDEX ux_bot_link__seller_active ON bot_link (seller_id) WHERE status = 'ACTIVE';
CREATE UNIQUE INDEX ux_bot_link__chat_active ON bot_link (telegram_chat_id) WHERE status = 'ACTIVE';

CREATE TABLE telegram_update_receipt (
    update_id    bigint       NOT NULL,
    received_at  timestamptz  NOT NULL DEFAULT now(),
    update_type  varchar(24)  NOT NULL,
    outcome      varchar(16),
    CONSTRAINT pk_telegram_update_receipt PRIMARY KEY (update_id)
);
CREATE INDEX ix_telegram_update_receipt__received_at ON telegram_update_receipt (received_at);

-- ---------------------------------------------------------------- store (TENANT-ROOT and TENANT)

CREATE TABLE store (
    id                   uuid          NOT NULL,
    owner_seller_id      uuid          NOT NULL,
    name                 varchar(120)  NOT NULL,
    slug                 varchar(32)   NOT NULL,
    status               varchar(12)   NOT NULL DEFAULT 'DRAFT',
    primary_currency     char(3)       NOT NULL,
    default_language     varchar(2)    NOT NULL DEFAULT 'km',
    description          jsonb,
    contact              jsonb,
    theme_color          varchar(7),
    logo_object_id       uuid,
    banner_object_id     uuid,
    published_at         timestamptz,
    closing_started_at   timestamptz,
    closed_at            timestamptz,
    counts_toward_quota  boolean       GENERATED ALWAYS AS (status <> 'CLOSED') STORED,
    test_customer_id     uuid,
    created_at           timestamptz   NOT NULL DEFAULT now(),
    version              bigint        NOT NULL DEFAULT 0,
    CONSTRAINT pk_store PRIMARY KEY (id),
    CONSTRAINT uq_store__slug UNIQUE (slug),
    CONSTRAINT fk_store__owner FOREIGN KEY (owner_seller_id) REFERENCES seller_account (id) ON DELETE RESTRICT,
    CONSTRAINT fk_store__test_customer FOREIGN KEY (test_customer_id) REFERENCES customer_identity (id) ON DELETE RESTRICT,
    CONSTRAINT ck_store__status CHECK (status IN ('DRAFT', 'PUBLISHED', 'PAUSED', 'SUSPENDED', 'CLOSING', 'CLOSED')),
    CONSTRAINT ck_store__currency CHECK (primary_currency IN ('USD', 'KHR')),
    CONSTRAINT ck_store__slug CHECK (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$'),
    CONSTRAINT ck_store__closed CHECK ((status = 'CLOSED') = (closed_at IS NOT NULL)),
    CONSTRAINT ck_store__language CHECK (default_language IN ('km', 'en')),
    CONSTRAINT ck_store__theme_color CHECK (theme_color IS NULL OR theme_color ~ '^#[0-9A-Fa-f]{6}$'),
    CONSTRAINT ck_store__name CHECK (char_length(btrim(name)) BETWEEN 1 AND 80)
);
CREATE INDEX ix_store__owner_counted ON store (owner_seller_id) WHERE counts_toward_quota;
CREATE INDEX ix_store__owner ON store (owner_seller_id);
CREATE INDEX ix_store__status ON store (status);

-- Every slug a store has ever used, including the current one (retired_at IS NULL); the UNIQUE
-- constraint makes slugs globally non-reusable (FR-STORE-020) without cross-tenant reads.
CREATE TABLE store_slug_history (
    id              uuid         NOT NULL,
    store_id        uuid         NOT NULL,
    slug            varchar(32)  NOT NULL,
    active_from     timestamptz  NOT NULL,
    retired_at      timestamptz,
    redirect_until  timestamptz,
    CONSTRAINT pk_store_slug_history PRIMARY KEY (id),
    CONSTRAINT uq_store_slug_history__slug UNIQUE (slug),
    CONSTRAINT fk_store_slug_history__store FOREIGN KEY (store_id) REFERENCES store (id) ON DELETE RESTRICT,
    CONSTRAINT ck_store_slug_history__redirect CHECK ((retired_at IS NULL) = (redirect_until IS NULL))
);
CREATE INDEX ix_store_slug_history__store ON store_slug_history (store_id);
CREATE UNIQUE INDEX ux_store_slug_history__current ON store_slug_history (store_id) WHERE retired_at IS NULL;

CREATE TABLE store_lifecycle_event (
    id                     uuid         NOT NULL,
    store_id               uuid         NOT NULL,
    from_status            varchar(12),
    to_status              varchar(12)  NOT NULL,
    actor_type             varchar(12)  NOT NULL,
    actor_id               uuid,
    reason                 text,
    reauthenticated_at     timestamptz,
    confirmation_captured  boolean      NOT NULL DEFAULT false,
    occurred_at            timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_store_lifecycle_event PRIMARY KEY (id),
    CONSTRAINT fk_store_lifecycle_event__store FOREIGN KEY (store_id) REFERENCES store (id) ON DELETE RESTRICT,
    CONSTRAINT ck_store_lifecycle_event__closure CHECK (to_status NOT IN ('CLOSING', 'CLOSED') OR actor_type <> 'SELLER'
        OR (reauthenticated_at IS NOT NULL AND confirmation_captured)),
    CONSTRAINT ck_store_lifecycle_event__actor CHECK (actor_type IN ('SELLER', 'ADMIN', 'SYSTEM'))
);
CREATE INDEX ix_store_lifecycle_event__store ON store_lifecycle_event (store_id, occurred_at);

CREATE TABLE store_policy_version (
    id                             uuid         NOT NULL,
    store_id                       uuid         NOT NULL,
    version_number                 integer      NOT NULL,
    return_window_days             integer      NOT NULL,
    return_conditions              jsonb        NOT NULL,
    delivery_fee_refundable        varchar(12)  NOT NULL,
    delivery_fee_refund_treatment  jsonb        NOT NULL,
    disclosures                    jsonb,
    effective_from                 timestamptz  NOT NULL,
    created_by                     uuid         NOT NULL,
    CONSTRAINT pk_store_policy_version PRIMARY KEY (id),
    CONSTRAINT uq_store_policy_version__number UNIQUE (store_id, version_number),
    CONSTRAINT uq_store_policy_version__tenant UNIQUE (store_id, id),
    CONSTRAINT fk_store_policy_version__store FOREIGN KEY (store_id) REFERENCES store (id) ON DELETE RESTRICT,
    CONSTRAINT fk_store_policy_version__created_by FOREIGN KEY (created_by) REFERENCES seller_account (id) ON DELETE RESTRICT,
    CONSTRAINT ck_store_policy_version__window CHECK (return_window_days >= 0 AND return_window_days <= 365),
    CONSTRAINT ck_store_policy_version__refundable CHECK (delivery_fee_refundable IN ('YES', 'NO', 'CONDITIONAL'))
);

CREATE TABLE stored_object (
    id            uuid          NOT NULL,
    store_id      uuid,
    bucket_class  varchar(16)   NOT NULL,
    object_key    varchar(200)  NOT NULL,
    content_type  varchar(64)   NOT NULL,
    bytes         bigint        NOT NULL,
    sha256        bytea         NOT NULL,
    width         integer,
    height        integer,
    owner_type    varchar(24),
    owner_id      uuid,
    status        varchar(10)   NOT NULL DEFAULT 'PENDING',
    scan_status   varchar(12)   NOT NULL DEFAULT 'NOT_SCANNED',
    delete_after  timestamptz,
    created_at    timestamptz   NOT NULL DEFAULT now(),
    CONSTRAINT pk_stored_object PRIMARY KEY (id),
    CONSTRAINT uq_stored_object__key UNIQUE (object_key),
    CONSTRAINT uq_stored_object__tenant UNIQUE (store_id, id),
    CONSTRAINT fk_stored_object__store FOREIGN KEY (store_id) REFERENCES store (id) ON DELETE RESTRICT,
    CONSTRAINT ck_stored_object__bytes CHECK (bytes > 0),
    CONSTRAINT ck_stored_object__status CHECK (status IN ('PENDING', 'ATTACHED', 'DELETED')),
    CONSTRAINT ck_stored_object__bucket CHECK (bucket_class IN ('PUBLIC_MEDIA', 'PRIVATE_MEDIA', 'EVIDENCE', 'VERIFICATION', 'IMPORT', 'EXPORT')),
    CONSTRAINT ck_stored_object__scan CHECK (scan_status IN ('NOT_SCANNED', 'CLEAN', 'INFECTED', 'QUARANTINED')),
    CONSTRAINT ck_stored_object__sha CHECK (octet_length(sha256) = 32),
    CONSTRAINT ck_stored_object__key CHECK (object_key ~ '^[a-z_]+/[0-9a-f]{2}/[0-9a-f]{64}$')
);
CREATE INDEX ix_stored_object__store ON stored_object (store_id, status);
CREATE INDEX ix_stored_object__pending ON stored_object (created_at) WHERE status = 'PENDING';

ALTER TABLE store ADD CONSTRAINT fk_store__logo FOREIGN KEY (id, logo_object_id) REFERENCES stored_object (store_id, id) ON DELETE RESTRICT;
ALTER TABLE store ADD CONSTRAINT fk_store__banner FOREIGN KEY (id, banner_object_id) REFERENCES stored_object (store_id, id) ON DELETE RESTRICT;

CREATE TABLE payment_method_config (
    id                         uuid          NOT NULL,
    store_id                   uuid          NOT NULL,
    method                     varchar(20)   NOT NULL,
    enabled                    boolean       NOT NULL DEFAULT false,
    status                     varchar(24)   NOT NULL DEFAULT 'DISABLED',
    account_name               varchar(128),
    bank_name                  varchar(128),
    account_number_ciphertext  bytea,
    account_number_last4       varchar(4),
    khqr_object_id             uuid,
    verified_history_id        uuid,
    version                    bigint        NOT NULL DEFAULT 0,
    updated_at                 timestamptz   NOT NULL DEFAULT now(),
    CONSTRAINT pk_payment_method_config PRIMARY KEY (id),
    CONSTRAINT uq_payment_method_config__method UNIQUE (store_id, method),
    CONSTRAINT uq_payment_method_config__tenant UNIQUE (store_id, id),
    CONSTRAINT fk_payment_method_config__store FOREIGN KEY (store_id) REFERENCES store (id) ON DELETE RESTRICT,
    CONSTRAINT fk_payment_method_config__khqr FOREIGN KEY (store_id, khqr_object_id) REFERENCES stored_object (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_payment_method_config__method CHECK (method IN ('KHQR', 'BANK_TRANSFER', 'CASH_ON_DELIVERY', 'CASH_ON_PICKUP')),
    CONSTRAINT ck_payment_method_config__status CHECK (status IN ('ACTIVE', 'PENDING_REVIEW', 'TEMPORARILY_DISABLED', 'DISABLED')),
    -- An online method is ACTIVE only with verified details (RD-J08).
    CONSTRAINT ck_payment_method_config__verified CHECK (status <> 'ACTIVE' OR method NOT IN ('KHQR', 'BANK_TRANSFER') OR verified_history_id IS NOT NULL),
    CONSTRAINT ck_payment_method_config__active_enabled CHECK (status <> 'ACTIVE' OR enabled)
);

CREATE TABLE payment_method_config_history (
    id                  uuid          NOT NULL,
    store_id            uuid          NOT NULL,
    config_id           uuid          NOT NULL,
    change_type         varchar(16)   NOT NULL,
    values_ciphertext   bytea         NOT NULL,
    changed_by          uuid          NOT NULL,
    reauthenticated_at  timestamptz   NOT NULL,
    flagged             boolean       NOT NULL DEFAULT false,
    occurred_at         timestamptz   NOT NULL DEFAULT now(),
    CONSTRAINT pk_payment_method_config_history PRIMARY KEY (id),
    CONSTRAINT uq_payment_method_config_history__tenant UNIQUE (store_id, id),
    CONSTRAINT fk_payment_method_config_history__config FOREIGN KEY (store_id, config_id) REFERENCES payment_method_config (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_payment_method_config_history__type CHECK (change_type IN ('DETAILS', 'ENABLE', 'DISABLE', 'REVERT'))
);
CREATE INDEX ix_payment_method_config_history__store ON payment_method_config_history (store_id, occurred_at);

ALTER TABLE payment_method_config ADD CONSTRAINT fk_payment_method_config__verified_history
    FOREIGN KEY (store_id, verified_history_id) REFERENCES payment_method_config_history (store_id, id) ON DELETE RESTRICT;

CREATE TABLE payment_config_review (
    id                   uuid          NOT NULL,
    store_id             uuid          NOT NULL,
    config_id            uuid          NOT NULL,
    history_id           uuid          NOT NULL,
    status               varchar(16)   NOT NULL DEFAULT 'FLAGGED',
    flag_reasons         text[]        NOT NULL,
    evidence_object_ids  uuid[]        NOT NULL DEFAULT '{}',
    decided_by           uuid,
    decision_reason      text,
    decided_at           timestamptz,
    created_at           timestamptz   NOT NULL DEFAULT now(),
    CONSTRAINT pk_payment_config_review PRIMARY KEY (id),
    CONSTRAINT fk_payment_config_review__history FOREIGN KEY (store_id, history_id) REFERENCES payment_method_config_history (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_payment_config_review__config FOREIGN KEY (store_id, config_id) REFERENCES payment_method_config (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_payment_config_review__decided_by FOREIGN KEY (decided_by) REFERENCES administrator (id) ON DELETE RESTRICT,
    CONSTRAINT ck_payment_config_review__status CHECK (status IN ('FLAGGED', 'VERIFIED', 'KEPT_DISABLED', 'REVERTED')),
    CONSTRAINT ck_payment_config_review__decision CHECK ((status = 'FLAGGED') = (decided_at IS NULL)),
    CONSTRAINT ck_payment_config_review__reason CHECK (status = 'FLAGGED' OR decision_reason IS NOT NULL)
);
CREATE INDEX ix_payment_config_review__flagged ON payment_config_review (status, created_at) WHERE status = 'FLAGGED';
CREATE UNIQUE INDEX ux_payment_config_review__open ON payment_config_review (store_id, config_id) WHERE status = 'FLAGGED';

CREATE TABLE fulfillment_config (
    store_id                 uuid         NOT NULL,
    delivery_enabled         boolean      NOT NULL DEFAULT false,
    pickup_enabled           boolean      NOT NULL DEFAULT false,
    pickup_location          text,
    pickup_instructions      jsonb,
    collection_period_hours  integer,
    estimated_delivery       jsonb,
    version                  bigint       NOT NULL DEFAULT 0,
    CONSTRAINT pk_fulfillment_config PRIMARY KEY (store_id),
    CONSTRAINT fk_fulfillment_config__store FOREIGN KEY (store_id) REFERENCES store (id) ON DELETE RESTRICT,
    CONSTRAINT ck_fulfillment_config__period CHECK (collection_period_hours IS NULL OR collection_period_hours > 0),
    CONSTRAINT ck_fulfillment_config__pickup CHECK (NOT pickup_enabled OR pickup_location IS NOT NULL)
);

CREATE TABLE delivery_zone (
    id                uuid           NOT NULL,
    store_id          uuid           NOT NULL,
    name              jsonb          NOT NULL,
    fee_amount        numeric(14,2)  NOT NULL,
    currency          char(3)        NOT NULL,
    estimated_period  jsonb,
    active            boolean        NOT NULL DEFAULT true,
    position          integer        NOT NULL DEFAULT 0,
    version           bigint         NOT NULL DEFAULT 0,
    CONSTRAINT pk_delivery_zone PRIMARY KEY (id),
    CONSTRAINT uq_delivery_zone__tenant UNIQUE (store_id, id),
    CONSTRAINT fk_delivery_zone__store FOREIGN KEY (store_id) REFERENCES store (id) ON DELETE RESTRICT,
    CONSTRAINT ck_delivery_zone__fee CHECK (fee_amount >= 0),
    CONSTRAINT ck_delivery_zone__currency CHECK (currency IN ('USD', 'KHR')),
    CONSTRAINT ck_delivery_zone__khr CHECK (currency <> 'KHR' OR fee_amount = trunc(fee_amount))
);
CREATE INDEX ix_delivery_zone__store ON delivery_zone (store_id, active);

CREATE TABLE limit_override (
    id          uuid         NOT NULL,
    seller_id   uuid         NOT NULL,
    store_id    uuid,
    limit_key   varchar(32)  NOT NULL,
    value       integer      NOT NULL,
    reason      text         NOT NULL,
    granted_by  uuid         NOT NULL,
    revoked_at  timestamptz,
    created_at  timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_limit_override PRIMARY KEY (id),
    CONSTRAINT fk_limit_override__seller FOREIGN KEY (seller_id) REFERENCES seller_account (id) ON DELETE RESTRICT,
    CONSTRAINT fk_limit_override__store FOREIGN KEY (store_id) REFERENCES store (id) ON DELETE RESTRICT,
    CONSTRAINT fk_limit_override__granted_by FOREIGN KEY (granted_by) REFERENCES administrator (id) ON DELETE RESTRICT,
    CONSTRAINT ck_limit_override__value CHECK (value > 0),
    CONSTRAINT ck_limit_override__key CHECK (limit_key IN ('STORES_PER_SELLER', 'PRODUCTS_PER_STORE', 'VARIANTS_PER_PRODUCT', 'IMAGES_PER_PRODUCT')),
    CONSTRAINT ck_limit_override__reason CHECK (char_length(btrim(reason)) > 0)
);
CREATE INDEX ix_limit_override__seller ON limit_override (seller_id, limit_key) WHERE revoked_at IS NULL;

-- Platform default store quota (RD-J09); administrators change it through platform settings.
INSERT INTO platform_setting (key, value) VALUES ('limits.stores_per_seller', '{"value": 3}');

-- ---------------------------------------------------------------- row-level security (ADR-007)

ALTER TABLE store ENABLE ROW LEVEL SECURITY;
ALTER TABLE store FORCE ROW LEVEL SECURITY;
CREATE POLICY store_tenant ON store
    USING (id = current_store_id() OR owner_seller_id = current_seller_id() OR is_platform_scope())
    WITH CHECK (id = current_store_id() OR owner_seller_id = current_seller_id() OR is_platform_scope());

DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['store_slug_history', 'store_lifecycle_event', 'store_policy_version', 'payment_method_config',
                             'payment_method_config_history', 'payment_config_review', 'fulfillment_config', 'delivery_zone',
                             'stored_object']
    LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
        EXECUTE format('CREATE POLICY %I ON %I USING (store_id = current_store_id() OR is_platform_scope()) '
                       'WITH CHECK (store_id = current_store_id() OR is_platform_scope())', t || '_tenant', t);
    END LOOP;
END $$;

-- ---------------------------------------------------------------- public resolution (narrow, read-only)
-- Anonymous storefront requests know only a slug or a media id. These functions return the minimum
-- needed to enter the right tenant context: only readable stores (Published or Paused) and only
-- attached public media. Everything else is then read under that store's tenant context.

CREATE FUNCTION resolve_public_store(p_slug text)
    RETURNS TABLE (store_id uuid, canonical_slug varchar, redirected boolean)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = telecart, pg_temp
AS $$
    SELECT s.id, s.slug, false FROM store s
     WHERE s.slug = p_slug AND s.status IN ('PUBLISHED', 'PAUSED')
    UNION ALL
    SELECT s.id, s.slug, true FROM store_slug_history h JOIN store s ON s.id = h.store_id
     WHERE h.slug = p_slug AND h.retired_at IS NOT NULL AND h.redirect_until > now() AND s.status IN ('PUBLISHED', 'PAUSED')
    LIMIT 1
$$;

CREATE FUNCTION resolve_public_media(p_media_id uuid)
    RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = telecart, pg_temp
AS $$
    SELECT o.store_id FROM stored_object o JOIN store s ON s.id = o.store_id
     WHERE o.id = p_media_id AND o.bucket_class = 'PUBLIC_MEDIA' AND o.status = 'ATTACHED'
       AND s.status IN ('PUBLISHED', 'PAUSED')
$$;

-- The functions run as the migration owner. These read-only policies apply to that role alone (the
-- runtime role never matches them), so only the two functions above can see across tenants.
CREATE POLICY store_definer_read ON store FOR SELECT TO CURRENT_USER USING (true);
CREATE POLICY store_slug_history_definer_read ON store_slug_history FOR SELECT TO CURRENT_USER USING (true);
CREATE POLICY stored_object_definer_read ON stored_object FOR SELECT TO CURRENT_USER USING (true);

REVOKE ALL ON FUNCTION resolve_public_store(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION resolve_public_media(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION resolve_public_store(text) TO telecart_app;
GRANT EXECUTE ON FUNCTION resolve_public_media(uuid) TO telecart_app;

-- ---------------------------------------------------------------- runtime privileges

GRANT SELECT, INSERT, UPDATE ON seller_verification, bot_link, store, payment_method_config, payment_config_review,
    fulfillment_config, limit_override, stored_object, store_slug_history TO telecart_app;
-- Delivery zones are removable until orders reference them (IM5 changes removal to deactivation).
GRANT SELECT, INSERT, UPDATE, DELETE ON delivery_zone TO telecart_app;
GRANT SELECT, INSERT ON verification_decision, store_lifecycle_event, store_policy_version, payment_method_config_history
    TO telecart_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON phone_verification_challenge TO telecart_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON telegram_update_receipt TO telecart_app;
