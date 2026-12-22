-- PROMPT-014B.1: simplified fulfillment methods and platform-managed policies (RD-O02, RD-O01, RD-O07, RD-O08).
-- Forward-only. Existing data is kept: delivery zones, seller-written return policies and disclosure texts stay
-- stored and readable; nothing is deleted or rewritten except the backfill of the two new method flags.

-- ---------------------------------------------------------------------------
-- 1. Fulfillment methods (RD-O02): store pickup, delivery by app, delivery by store.
-- ---------------------------------------------------------------------------
-- Existing delivery meant seller-managed delivery (BD A7, D3.4), which is "delivery by store". No existing store
-- is classified as using a delivery app: delivery_by_app_enabled starts false everywhere.
ALTER TABLE fulfillment_config
    ADD COLUMN delivery_by_app_enabled   boolean NOT NULL DEFAULT false,
    ADD COLUMN delivery_by_store_enabled boolean NOT NULL DEFAULT false;

-- fulfillment_config has FORCE ROW LEVEL SECURITY; the backfill runs in platform scope for this transaction only.
SELECT set_config('app.scope', 'platform', true);
UPDATE fulfillment_config SET delivery_by_store_enabled = delivery_enabled WHERE delivery_enabled;
SELECT set_config('app.scope', '', true);

-- delivery_enabled stays for compatibility and is always derived from the two methods (one source of truth).
ALTER TABLE fulfillment_config
    ADD CONSTRAINT ck_fulfillment_config__delivery
        CHECK (delivery_enabled = (delivery_by_app_enabled OR delivery_by_store_enabled));

COMMENT ON COLUMN fulfillment_config.delivery_enabled IS
    'Derived: delivery_by_app_enabled OR delivery_by_store_enabled (PROMPT-014B.1). Kept for compatibility.';
COMMENT ON COLUMN fulfillment_config.delivery_by_app_enabled IS
    'Seller arranges delivery through an external delivery app chosen per order (manual, no integration, RD-O10).';
COMMENT ON COLUMN fulfillment_config.delivery_by_store_enabled IS
    'Seller delivers with own staff or service; fee and timing confirmed per order (RD-O04).';
COMMENT ON TABLE delivery_zone IS
    'Legacy predefined zones and fees (FR-FUL-002, superseded by per-order delivery fees, RD-O04). Kept, not used for new setup.';

-- ---------------------------------------------------------------------------
-- 2. Return preferences (RD-O07, RD-O08): standard versions next to legacy seller-written versions.
-- ---------------------------------------------------------------------------
ALTER TABLE store_policy_version
    ADD COLUMN policy_model      varchar(12) NOT NULL DEFAULT 'CUSTOM',
    ADD COLUMN return_preference varchar(24),
    ALTER COLUMN return_conditions DROP NOT NULL,
    ALTER COLUMN delivery_fee_refund_treatment DROP NOT NULL;

ALTER TABLE store_policy_version
    ADD CONSTRAINT ck_store_policy_version__model CHECK (policy_model IN ('CUSTOM', 'STANDARD')),
    ADD CONSTRAINT ck_store_policy_version__shape CHECK (
        (policy_model = 'CUSTOM'
            AND return_preference IS NULL
            AND return_conditions IS NOT NULL
            AND delivery_fee_refund_treatment IS NOT NULL)
        OR (policy_model = 'STANDARD'
            AND return_preference IN ('RETURNS_7_DAYS', 'EXCHANGES_7_DAYS', 'STANDARD_ONLY')
            AND return_conditions IS NULL
            AND delivery_fee_refund_treatment IS NULL
            AND delivery_fee_refundable = 'CONDITIONAL'
            AND return_window_days = CASE return_preference WHEN 'STANDARD_ONLY' THEN 0 ELSE 7 END));

COMMENT ON COLUMN store_policy_version.policy_model IS
    'CUSTOM: legacy seller-written version (FR-RET-009 before PROMPT-014B.1). STANDARD: return preference plus platform rules.';
COMMENT ON COLUMN store_policy_version.return_preference IS
    'RETURNS_7_DAYS, EXCHANGES_7_DAYS or STANDARD_ONLY (RD-O07). Delivery fee refunds follow the platform standard rule (RD-O08).';

-- ---------------------------------------------------------------------------
-- 3. Platform-managed policies (RD-O01): versioned, bilingual, read-only for the application.
-- ---------------------------------------------------------------------------
-- Content is inserted only by an operator (migration owner) from reviewed text. The application role can read
-- it and nothing else, so no seller or API call can change platform legal content. Synthetic test content is
-- flagged and is never presented as legally approved.
CREATE TABLE platform_policy_version (
    id                       uuid         NOT NULL,
    policy_code              varchar(32)  NOT NULL,
    version_number           integer      NOT NULL,
    title                    jsonb        NOT NULL,
    body                     jsonb        NOT NULL,
    seller_ack_required      boolean      NOT NULL,
    synthetic                boolean      NOT NULL,
    effective_from           timestamptz  NOT NULL,
    created_at               timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_platform_policy_version PRIMARY KEY (id),
    CONSTRAINT uq_platform_policy_version__number UNIQUE (policy_code, version_number),
    CONSTRAINT ck_platform_policy_version__code CHECK (policy_code IN ('PLATFORM_TERMS', 'PRIVACY_NOTICE', 'COMMERCE_STANDARDS')),
    CONSTRAINT ck_platform_policy_version__number CHECK (version_number >= 1),
    CONSTRAINT ck_platform_policy_version__title CHECK (jsonb_typeof(title) = 'object' AND title ? 'km' AND title ? 'en'),
    CONSTRAINT ck_platform_policy_version__body CHECK (jsonb_typeof(body) = 'object' AND body ? 'km' AND body ? 'en')
);
CREATE INDEX ix_platform_policy_version__current ON platform_policy_version (policy_code, effective_from DESC);
COMMENT ON TABLE platform_policy_version IS
    'Platform terms, privacy notice and commerce standards (RD-O01). Insert-only by an operator; read-only for telecart_app.';

-- ---------------------------------------------------------------------------
-- 4. Seller acknowledgment of platform policies, per store and policy version.
-- ---------------------------------------------------------------------------
CREATE TABLE store_policy_acknowledgment (
    id                          uuid         NOT NULL,
    store_id                    uuid         NOT NULL,
    platform_policy_version_id  uuid         NOT NULL,
    seller_id                   uuid         NOT NULL,
    acknowledged_at             timestamptz  NOT NULL,
    CONSTRAINT pk_store_policy_acknowledgment PRIMARY KEY (id),
    CONSTRAINT uq_store_policy_acknowledgment__version UNIQUE (store_id, platform_policy_version_id),
    CONSTRAINT fk_store_policy_acknowledgment__store FOREIGN KEY (store_id) REFERENCES store (id) ON DELETE RESTRICT,
    CONSTRAINT fk_store_policy_acknowledgment__policy FOREIGN KEY (platform_policy_version_id)
        REFERENCES platform_policy_version (id) ON DELETE RESTRICT,
    CONSTRAINT fk_store_policy_acknowledgment__seller FOREIGN KEY (seller_id) REFERENCES seller_account (id) ON DELETE RESTRICT
);
ALTER TABLE store_policy_acknowledgment ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_policy_acknowledgment FORCE ROW LEVEL SECURITY;
CREATE POLICY store_policy_acknowledgment_tenant ON store_policy_acknowledgment
    USING (store_id = current_store_id() OR is_platform_scope())
    WITH CHECK (store_id = current_store_id() OR is_platform_scope());

GRANT SELECT ON platform_policy_version TO telecart_app;
GRANT SELECT, INSERT ON store_policy_acknowledgment TO telecart_app;
