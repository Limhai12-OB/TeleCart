-- TeleCart IM3 (with IM2 closure, Checkpoint K): seller business profile (RD-K03), store
-- disclosures (RD-K04), catalog (categories, attribute templates, products, variants = SKUs,
-- product media) and inventory (balances, append-only ledger, settings, integrity results).
-- Forward-only; no existing row changes meaning. Existing approved sellers are not affected.

SET lock_timeout = '5s';

-- ---------------------------------------------------------------- seller business profile (GLOBAL, seller-owned)

CREATE TABLE seller_business_profile (
    seller_id            uuid          NOT NULL,
    seller_type          varchar(12)   NOT NULL,
    legal_name           varchar(160)  NOT NULL,
    trading_name         varchar(160),
    registration_number  varchar(64),
    business_address     text,
    province             varchar(64),
    version              bigint        NOT NULL DEFAULT 0,
    updated_at           timestamptz   NOT NULL DEFAULT now(),
    CONSTRAINT pk_seller_business_profile PRIMARY KEY (seller_id),
    CONSTRAINT fk_seller_business_profile__seller FOREIGN KEY (seller_id) REFERENCES seller_account (id) ON DELETE CASCADE,
    CONSTRAINT ck_seller_business_profile__type CHECK (seller_type IN ('INDIVIDUAL', 'BUSINESS')),
    CONSTRAINT ck_seller_business_profile__legal_name CHECK (char_length(btrim(legal_name)) BETWEEN 2 AND 160),
    CONSTRAINT ck_seller_business_profile__registration CHECK (registration_number IS NULL OR registration_number ~ '^[A-Za-z0-9./ -]{2,64}$')
);
COMMENT ON TABLE seller_business_profile IS 'Private seller identity (RD-K03); never public unless the seller opts in through store disclosures.';

CREATE TABLE seller_business_profile_history (
    id          uuid         NOT NULL,
    seller_id   uuid         NOT NULL,
    snapshot    jsonb        NOT NULL,
    changed_at  timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_seller_business_profile_history PRIMARY KEY (id),
    CONSTRAINT fk_seller_business_profile_history__seller FOREIGN KEY (seller_id) REFERENCES seller_account (id) ON DELETE CASCADE
);
CREATE INDEX ix_seller_business_profile_history__seller ON seller_business_profile_history (seller_id, changed_at);

-- ---------------------------------------------------------------- store disclosures (TENANT)

CREATE TABLE store_disclosure (
    store_id            uuid          NOT NULL,
    public_seller_name  varchar(160),
    privacy_notice      jsonb,
    terms               jsonb,
    show_registration   boolean       NOT NULL DEFAULT false,
    version             bigint        NOT NULL DEFAULT 0,
    updated_at          timestamptz   NOT NULL DEFAULT now(),
    CONSTRAINT pk_store_disclosure PRIMARY KEY (store_id),
    CONSTRAINT fk_store_disclosure__store FOREIGN KEY (store_id) REFERENCES store (id) ON DELETE RESTRICT
);

CREATE TABLE store_disclosure_version (
    id              uuid         NOT NULL,
    store_id        uuid         NOT NULL,
    version_number  integer      NOT NULL,
    snapshot        jsonb        NOT NULL,
    created_by      uuid         NOT NULL,
    created_at      timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_store_disclosure_version PRIMARY KEY (id),
    CONSTRAINT uq_store_disclosure_version__number UNIQUE (store_id, version_number),
    CONSTRAINT fk_store_disclosure_version__store FOREIGN KEY (store_id) REFERENCES store (id) ON DELETE RESTRICT
);

-- ---------------------------------------------------------------- catalog

CREATE TABLE category (
    id         uuid         NOT NULL,
    store_id   uuid         NOT NULL,
    parent_id  uuid,
    name       jsonb        NOT NULL,
    position   integer      NOT NULL DEFAULT 0,
    version    bigint       NOT NULL DEFAULT 0,
    CONSTRAINT pk_category PRIMARY KEY (id),
    CONSTRAINT uq_category__tenant UNIQUE (store_id, id),
    CONSTRAINT fk_category__store FOREIGN KEY (store_id) REFERENCES store (id) ON DELETE RESTRICT,
    CONSTRAINT fk_category__parent FOREIGN KEY (store_id, parent_id) REFERENCES category (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_category__parent CHECK (parent_id IS NULL OR parent_id <> id),
    CONSTRAINT ck_category__position CHECK (position >= 0)
);
CREATE INDEX ix_category__store_parent ON category (store_id, parent_id, position);

CREATE TABLE attribute_template (
    id      uuid         NOT NULL,
    code    varchar(32)  NOT NULL,
    name    jsonb        NOT NULL,
    "values" jsonb       NOT NULL,
    position integer     NOT NULL DEFAULT 0,
    CONSTRAINT pk_attribute_template PRIMARY KEY (id),
    CONSTRAINT uq_attribute_template__code UNIQUE (code)
);

CREATE TABLE product (
    id                   uuid           NOT NULL,
    store_id             uuid           NOT NULL,
    category_id          uuid,
    product_type         varchar(8)     NOT NULL DEFAULT 'SIMPLE',
    status               varchar(10)    NOT NULL DEFAULT 'DRAFT',
    moderation_hidden    boolean        NOT NULL DEFAULT false,
    moderation_reason    text,
    name                 jsonb          NOT NULL,
    description          jsonb,
    search_text          text           NOT NULL DEFAULT '',
    currency             char(3)        NOT NULL,
    base_price           numeric(14,2)  NOT NULL,
    cost_price           numeric(14,2),
    discount_type        varchar(12),
    discount_value       numeric(14,2),
    discount_active      boolean        NOT NULL DEFAULT false,
    attributes           jsonb,
    ever_ordered         boolean        NOT NULL DEFAULT false,
    counts_toward_quota  boolean        GENERATED ALWAYS AS (status <> 'ARCHIVED') STORED,
    archived_at          timestamptz,
    created_at           timestamptz    NOT NULL DEFAULT now(),
    version              bigint         NOT NULL DEFAULT 0,
    CONSTRAINT pk_product PRIMARY KEY (id),
    CONSTRAINT uq_product__tenant UNIQUE (store_id, id),
    CONSTRAINT fk_product__store FOREIGN KEY (store_id) REFERENCES store (id) ON DELETE RESTRICT,
    CONSTRAINT fk_product__category FOREIGN KEY (store_id, category_id) REFERENCES category (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_product__type CHECK (product_type IN ('SIMPLE', 'VARIABLE')),
    CONSTRAINT ck_product__status CHECK (status IN ('DRAFT', 'ACTIVE', 'HIDDEN', 'ARCHIVED')),
    CONSTRAINT ck_product__currency CHECK (currency IN ('USD', 'KHR')),
    CONSTRAINT ck_product__base_price CHECK (base_price >= 0),
    CONSTRAINT ck_product__khr_whole CHECK (currency <> 'KHR' OR (base_price = trunc(base_price)
        AND (cost_price IS NULL OR cost_price = trunc(cost_price)))),
    CONSTRAINT ck_product__cost CHECK (cost_price IS NULL OR cost_price >= 0),
    CONSTRAINT ck_product__discount CHECK (discount_type IS NULL OR (discount_type IN ('PERCENTAGE', 'FIXED_AMOUNT')
        AND discount_value IS NOT NULL AND discount_value >= 0
        AND (discount_type <> 'PERCENTAGE' OR discount_value <= 100))),
    CONSTRAINT ck_product__moderation CHECK (NOT moderation_hidden OR (status IN ('HIDDEN', 'ARCHIVED') AND moderation_reason IS NOT NULL)),
    CONSTRAINT ck_product__archived CHECK ((status = 'ARCHIVED') = (archived_at IS NOT NULL))
);
CREATE INDEX ix_product__store_status ON product (store_id, status, created_at DESC);
CREATE INDEX ix_product__store_quota ON product (store_id) WHERE counts_toward_quota;
CREATE INDEX ix_product__store_category ON product (store_id, category_id);
-- Search is a store-scoped ILIKE on search_text (at most 500 products per store by default);
-- no extension is required.

CREATE TABLE product_variant (
    id                uuid           NOT NULL,
    store_id          uuid           NOT NULL,
    product_id        uuid           NOT NULL,
    sku_code          varchar(64)    NOT NULL,
    attribute_values  jsonb,
    combination_key   varchar(600)   NOT NULL DEFAULT '',
    price             numeric(14,2),
    cost_price        numeric(14,2),
    active            boolean        NOT NULL DEFAULT true,
    position          integer        NOT NULL DEFAULT 0,
    created_at        timestamptz    NOT NULL DEFAULT now(),
    version           bigint         NOT NULL DEFAULT 0,
    CONSTRAINT pk_product_variant PRIMARY KEY (id),
    CONSTRAINT uq_product_variant__tenant UNIQUE (store_id, id),
    CONSTRAINT uq_product_variant__sku UNIQUE (store_id, sku_code),
    CONSTRAINT uq_product_variant__combination UNIQUE (store_id, product_id, combination_key),
    CONSTRAINT fk_product_variant__product FOREIGN KEY (store_id, product_id) REFERENCES product (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_product_variant__sku CHECK (sku_code ~ '^[A-Z0-9][A-Z0-9._-]{0,63}$'),
    CONSTRAINT ck_product_variant__price CHECK (price IS NULL OR price >= 0),
    CONSTRAINT ck_product_variant__cost CHECK (cost_price IS NULL OR cost_price >= 0)
);
CREATE INDEX ix_product_variant__product ON product_variant (store_id, product_id, position);

CREATE TABLE product_media (
    id                   uuid         NOT NULL,
    store_id             uuid         NOT NULL,
    product_id           uuid         NOT NULL,
    original_object_id   uuid         NOT NULL,
    display_object_id    uuid,
    thumbnail_object_id  uuid,
    width                integer,
    height               integer,
    alt_text             jsonb,
    position             integer      NOT NULL DEFAULT 0,
    status               varchar(12)  NOT NULL DEFAULT 'PROCESSING',
    created_at           timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_product_media PRIMARY KEY (id),
    CONSTRAINT uq_product_media__tenant UNIQUE (store_id, id),
    CONSTRAINT fk_product_media__product FOREIGN KEY (store_id, product_id) REFERENCES product (store_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_product_media__original FOREIGN KEY (store_id, original_object_id) REFERENCES stored_object (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_product_media__display FOREIGN KEY (store_id, display_object_id) REFERENCES stored_object (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_product_media__thumbnail FOREIGN KEY (store_id, thumbnail_object_id) REFERENCES stored_object (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_product_media__status CHECK (status IN ('PROCESSING', 'READY', 'FAILED')),
    CONSTRAINT ck_product_media__position CHECK (position >= 0)
);
CREATE INDEX ix_product_media__product ON product_media (store_id, product_id, position);

CREATE TABLE product_media_variant (
    store_id    uuid  NOT NULL,
    media_id    uuid  NOT NULL,
    variant_id  uuid  NOT NULL,
    CONSTRAINT pk_product_media_variant PRIMARY KEY (store_id, media_id, variant_id),
    CONSTRAINT fk_product_media_variant__media FOREIGN KEY (store_id, media_id) REFERENCES product_media (store_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_product_media_variant__variant FOREIGN KEY (store_id, variant_id) REFERENCES product_variant (store_id, id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------- inventory

CREATE TABLE inventory_balance (
    store_id             uuid         NOT NULL,
    variant_id           uuid         NOT NULL,
    on_hand              integer      NOT NULL DEFAULT 0,
    reserved             integer      NOT NULL DEFAULT 0,
    low_stock_threshold  integer,
    -- FR-INV-015: one alert per crossing; reset when availability rises above the threshold.
    low_stock_alerted    boolean      NOT NULL DEFAULT false,
    version              bigint       NOT NULL DEFAULT 0,
    updated_at           timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_inventory_balance PRIMARY KEY (store_id, variant_id),
    CONSTRAINT fk_inventory_balance__variant FOREIGN KEY (store_id, variant_id) REFERENCES product_variant (store_id, id) ON DELETE RESTRICT,
    -- INV-001 to INV-004: available = on_hand - reserved is never negative.
    CONSTRAINT ck_inventory_balance__on_hand CHECK (on_hand >= 0),
    CONSTRAINT ck_inventory_balance__reserved CHECK (reserved >= 0 AND reserved <= on_hand),
    CONSTRAINT ck_inventory_balance__threshold CHECK (low_stock_threshold IS NULL OR low_stock_threshold >= 0)
);
CREATE INDEX ix_inventory_balance__available ON inventory_balance (store_id, (on_hand - reserved));

CREATE TABLE inventory_movement (
    id                 uuid         NOT NULL,
    store_id           uuid         NOT NULL,
    variant_id         uuid         NOT NULL,
    type               varchar(28)  NOT NULL,
    on_hand_delta      integer      NOT NULL,
    reserved_delta     integer      NOT NULL DEFAULT 0,
    on_hand_after      integer      NOT NULL,
    reserved_after     integer      NOT NULL,
    order_id           uuid,
    order_mode         varchar(4),
    reservation_id     uuid,
    return_request_id  uuid,
    actor_type         varchar(12)  NOT NULL,
    actor_id           uuid,
    reason             text,
    occurred_at        timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_inventory_movement PRIMARY KEY (id),
    CONSTRAINT fk_inventory_movement__variant FOREIGN KEY (store_id, variant_id) REFERENCES product_variant (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_inventory_movement__order CHECK ((order_id IS NULL) = (order_mode IS NULL) AND (order_mode IS NULL OR order_mode = 'LIVE')),
    CONSTRAINT ck_inventory_movement__after CHECK (on_hand_after >= 0 AND reserved_after >= 0 AND reserved_after <= on_hand_after),
    CONSTRAINT ck_inventory_movement__nonzero CHECK (on_hand_delta <> 0 OR reserved_delta <> 0),
    CONSTRAINT ck_inventory_movement__type CHECK (type IN ('INITIAL_STOCK', 'RESTOCK', 'EXTERNAL_SALE', 'DAMAGED', 'LOST',
        'MANUAL_CORRECTION', 'MISSING_STOCK_CORRECTION', 'ORDER_RESERVATION', 'RESERVATION_RELEASE', 'DISPATCH',
        'CUSTOMER_COLLECTION', 'SELLABLE_RETURN')),
    CONSTRAINT ck_inventory_movement__actor CHECK (actor_type IN ('SELLER', 'ADMIN', 'SYSTEM'))
);
CREATE INDEX ix_inventory_movement__variant ON inventory_movement (store_id, variant_id, occurred_at);
CREATE INDEX ix_inventory_movement__store ON inventory_movement (store_id, occurred_at);

CREATE TABLE inventory_settings (
    store_id                     uuid         NOT NULL,
    default_low_stock_threshold  integer      NOT NULL DEFAULT 5,
    quantity_display             varchar(8)   NOT NULL DEFAULT 'STATE',
    sold_out_display             varchar(8)   NOT NULL DEFAULT 'SHOW',
    version                      bigint       NOT NULL DEFAULT 0,
    CONSTRAINT pk_inventory_settings PRIMARY KEY (store_id),
    CONSTRAINT fk_inventory_settings__store FOREIGN KEY (store_id) REFERENCES store (id) ON DELETE RESTRICT,
    CONSTRAINT ck_inventory_settings__threshold CHECK (default_low_stock_threshold BETWEEN 0 AND 100000),
    CONSTRAINT ck_inventory_settings__quantity CHECK (quantity_display IN ('STATE', 'EXACT')),
    CONSTRAINT ck_inventory_settings__sold_out CHECK (sold_out_display IN ('SHOW', 'HIDE'))
);

CREATE TABLE inventory_integrity_result (
    id                uuid         NOT NULL,
    store_id          uuid         NOT NULL,
    run_id            uuid         NOT NULL,
    variant_id        uuid         NOT NULL,
    expected_on_hand  integer      NOT NULL,
    actual_on_hand    integer      NOT NULL,
    expected_reserved integer      NOT NULL,
    actual_reserved   integer      NOT NULL,
    detected_at       timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_inventory_integrity_result PRIMARY KEY (id),
    CONSTRAINT fk_inventory_integrity_result__store FOREIGN KEY (store_id) REFERENCES store (id) ON DELETE RESTRICT
);
CREATE INDEX ix_inventory_integrity_result__run ON inventory_integrity_result (run_id);

-- ---------------------------------------------------------------- settings, templates

INSERT INTO platform_setting (key, value) VALUES
    ('limits.products_per_store', '{"value": 500}'),
    ('limits.variants_per_product', '{"value": 100}'),
    ('limits.images_per_product', '{"value": 10}'),
    -- Legal gate (OI-019, RD-K04): no API sets it; it changes only after legal approval.
    ('legal.disclosures_approved', '{"value": false}'),
    -- Policy gates (RD-K03): off until legal requirements are known.
    ('business.registration_required', '{"value": false}'),
    ('business.address_required', '{"value": false}');

INSERT INTO attribute_template (id, code, name, "values", position) VALUES
    ('0190a0b0-0000-7000-8000-00000000f001', 'FASHION_SIZE', '{"en": "Size", "km": "ទំហំ"}',
     '[{"en": "XS"}, {"en": "S"}, {"en": "M"}, {"en": "L"}, {"en": "XL"}, {"en": "XXL"}]', 1),
    ('0190a0b0-0000-7000-8000-00000000f002', 'COLOR', '{"en": "Color", "km": "ពណ៌"}',
     '[{"en": "Black", "km": "ខ្មៅ"}, {"en": "White", "km": "ស"}, {"en": "Red", "km": "ក្រហម"}, {"en": "Blue", "km": "ខៀវ"}, {"en": "Green", "km": "បៃតង"}]', 2),
    ('0190a0b0-0000-7000-8000-00000000f003', 'FOOTWEAR_SIZE', '{"en": "Shoe size (EU)", "km": "ទំហំស្បែកជើង (EU)"}',
     '[{"en": "36"}, {"en": "37"}, {"en": "38"}, {"en": "39"}, {"en": "40"}, {"en": "41"}, {"en": "42"}, {"en": "43"}, {"en": "44"}]', 3),
    ('0190a0b0-0000-7000-8000-00000000f004', 'ELECTRONICS_STORAGE', '{"en": "Storage", "km": "ទំហំផ្ទុក"}',
     '[{"en": "64 GB"}, {"en": "128 GB"}, {"en": "256 GB"}, {"en": "512 GB"}]', 4),
    ('0190a0b0-0000-7000-8000-00000000f005', 'BEAUTY_VOLUME', '{"en": "Volume", "km": "ចំណុះ"}',
     '[{"en": "30 ml"}, {"en": "50 ml"}, {"en": "100 ml"}, {"en": "200 ml"}]', 5),
    ('0190a0b0-0000-7000-8000-00000000f006', 'GROCERY_WEIGHT', '{"en": "Weight", "km": "ទម្ងន់"}',
     '[{"en": "250 g"}, {"en": "500 g"}, {"en": "1 kg"}, {"en": "5 kg"}]', 6);

-- ---------------------------------------------------------------- public media: product images only when the product is visible

-- Replaces the IM2 resolver (same signature): product images are public only while their product is
-- ACTIVE and not moderation-hidden; branding images keep the IM2 rule.
CREATE OR REPLACE FUNCTION resolve_public_media(p_media_id uuid)
    RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = telecart, pg_temp
AS $$
    SELECT o.store_id FROM stored_object o JOIN store s ON s.id = o.store_id
     WHERE o.id = p_media_id AND o.bucket_class = 'PUBLIC_MEDIA' AND o.status = 'ATTACHED'
       AND s.status IN ('PUBLISHED', 'PAUSED')
       AND (o.owner_type IS DISTINCT FROM 'PRODUCT_IMAGE' OR EXISTS (
            SELECT 1 FROM product p WHERE p.store_id = o.store_id AND p.id = o.owner_id
               AND p.status = 'ACTIVE' AND NOT p.moderation_hidden))
$$;
CREATE POLICY product_definer_read ON product FOR SELECT TO CURRENT_USER USING (true);

-- ---------------------------------------------------------------- row-level security

DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['store_disclosure', 'store_disclosure_version', 'category', 'product', 'product_variant',
                             'product_media', 'product_media_variant', 'inventory_balance', 'inventory_movement',
                             'inventory_settings', 'inventory_integrity_result']
    LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
        EXECUTE format('CREATE POLICY %I ON %I USING (store_id = current_store_id() OR is_platform_scope()) '
                       'WITH CHECK (store_id = current_store_id() OR is_platform_scope())', t || '_tenant', t);
    END LOOP;
END $$;

-- ---------------------------------------------------------------- runtime privileges

GRANT SELECT, INSERT, UPDATE ON seller_business_profile, store_disclosure, category, product, product_variant,
    product_media, inventory_settings TO telecart_app;
GRANT DELETE ON category, product, product_variant, product_media, product_media_variant TO telecart_app;
GRANT SELECT, INSERT ON product_media_variant, seller_business_profile_history, store_disclosure_version,
    inventory_integrity_result TO telecart_app;
GRANT SELECT ON attribute_template TO telecart_app;
-- Balances change only by conditional UPDATE; the ledger is insert-only (no UPDATE or DELETE).
GRANT SELECT, INSERT, UPDATE ON inventory_balance TO telecart_app;
-- DELETE only for zero balances of never-moved SKUs of deleted drafts (enforced in code, FR-CAT-016).
GRANT DELETE ON inventory_balance TO telecart_app;
GRANT SELECT, INSERT ON inventory_movement TO telecart_app;
