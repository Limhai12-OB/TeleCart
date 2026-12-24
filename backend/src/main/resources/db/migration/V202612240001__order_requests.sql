-- TeleCart PROMPT-016A — order requests with transactional stock reservation (TD-011 modules `ordering`
-- and `inventory`; FR-CHK-001 to FR-CHK-013, FR-CHK-020, FR-CHK-021, FR-ORDER-001 to FR-ORDER-003,
-- FR-ORDER-007, FR-ORDER-008, FR-INV-003 to FR-INV-006, FR-RET-001).
--
-- Forward-only and additive: five new tables and one platform setting; no existing row changes.
--
-- Deviations from TD-011 (recorded in IMP-025), all because the specification predates Checkpoint O:
--   * fulfillment_method has the three approved methods (RD-O02) instead of DELIVERY/PICKUP.
--   * delivery_fee and order_total are NULL while the seller has not quoted the delivery fee (RD-O04,
--     FR-CHK-021): an unknown fee is never stored as zero. Pickup orders carry no fee (RD-O06), so their
--     total is the merchandise total from the start.
--   * payment_status, fulfillment_status, payment/reconciliation/collection deadlines, received and
--     refunded totals, map pin, delivery zone snapshot, cancellation request and legal hold columns
--     are not created yet; the milestones that use them add them (PROMPT-016B/016C). Only states this
--     milestone can reach are allowed by the checks; later migrations widen them.
--   * checkout_quote is not created: the customer's reviewed lines and subtotal are compared with the
--     server's recalculation at submission (FR-CHK-009), so no stored quote is needed.
--   * submission_key keeps the Idempotency-Key of the submission on the order (unique per customer and
--     store) as a second guard behind idempotency_record.
--   * contact_name, preferred_delivery_service, customer_note and pickup_snapshot hold the order request
--     fields of FR-CHK-020.

-- ---------------------------------------------------------------- ordering

CREATE TABLE store_customer (
    id                uuid         NOT NULL,
    store_id          uuid         NOT NULL,
    customer_id       uuid         NOT NULL,
    first_order_at    timestamptz  NOT NULL,
    last_order_at     timestamptz  NOT NULL,
    live_order_count  integer      NOT NULL DEFAULT 0,
    CONSTRAINT pk_store_customer PRIMARY KEY (id),
    CONSTRAINT uq_store_customer__tenant UNIQUE (store_id, id),
    -- RD-E06: one record per customer per store, never shared across stores.
    CONSTRAINT uq_store_customer__customer UNIQUE (store_id, customer_id),
    CONSTRAINT fk_store_customer__store FOREIGN KEY (store_id) REFERENCES store (id) ON DELETE RESTRICT,
    CONSTRAINT fk_store_customer__customer FOREIGN KEY (customer_id) REFERENCES customer_identity (id) ON DELETE RESTRICT,
    CONSTRAINT ck_store_customer__count CHECK (live_order_count >= 0)
);

CREATE TABLE customer_order (
    id                          uuid           NOT NULL,
    store_id                    uuid           NOT NULL,
    -- FR-ORDER-002: random public reference; never an authorization token.
    reference                   varchar(14)    NOT NULL,
    mode                        varchar(4)     NOT NULL DEFAULT 'LIVE',
    customer_id                 uuid           NOT NULL,
    store_customer_id           uuid           NOT NULL,
    submission_key              uuid           NOT NULL,
    status                      varchar(24)    NOT NULL DEFAULT 'PENDING_CONFIRMATION',
    fulfillment_method          varchar(20)    NOT NULL,
    -- FR-CHK-007: the customer's eligible preference, revalidated when the seller confirms (PROMPT-016B).
    payment_method              varchar(20)    NOT NULL,
    currency                    char(3)        NOT NULL,
    merchandise_total           numeric(14,2)  NOT NULL,
    discount_total              numeric(14,2)  NOT NULL DEFAULT 0,
    delivery_fee                numeric(14,2),
    order_total                 numeric(14,2),
    contact_name                varchar(64)    NOT NULL,
    contact_phone               varchar(16)    NOT NULL,
    delivery_address            text,
    delivery_instructions       text,
    preferred_delivery_service  varchar(60),
    customer_note               text,
    pickup_snapshot             jsonb,
    policy_version_id           uuid           NOT NULL,
    confirmation_deadline       timestamptz    NOT NULL,
    ended_at                    timestamptz,
    end_reason                  varchar(32),
    created_at                  timestamptz    NOT NULL DEFAULT now(),
    version                     bigint         NOT NULL DEFAULT 0,
    CONSTRAINT pk_customer_order PRIMARY KEY (id),
    CONSTRAINT uq_customer_order__tenant UNIQUE (store_id, id),
    CONSTRAINT uq_customer_order__tenant_mode UNIQUE (store_id, id, mode),
    CONSTRAINT uq_customer_order__reference UNIQUE (store_id, reference),
    -- FR-CHK-012: one order per submission, whatever happens to idempotency_record.
    CONSTRAINT uq_customer_order__submission UNIQUE (store_id, customer_id, submission_key),
    CONSTRAINT fk_customer_order__store FOREIGN KEY (store_id) REFERENCES store (id) ON DELETE RESTRICT,
    CONSTRAINT fk_customer_order__customer FOREIGN KEY (customer_id) REFERENCES customer_identity (id) ON DELETE RESTRICT,
    CONSTRAINT fk_customer_order__store_customer FOREIGN KEY (store_id, store_customer_id)
        REFERENCES store_customer (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_customer_order__policy FOREIGN KEY (store_id, policy_version_id)
        REFERENCES store_policy_version (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_customer_order__mode CHECK (mode = 'LIVE'),
    CONSTRAINT ck_customer_order__reference CHECK (reference ~ '^TC-[0-9A-Z]{8}$'),
    -- SM-04 states reachable in PROMPT-016A; PROMPT-016B adds the confirmation states.
    CONSTRAINT ck_customer_order__status CHECK (status IN ('PENDING_CONFIRMATION', 'EXPIRED', 'CANCELLED')),
    CONSTRAINT ck_customer_order__fulfillment CHECK (fulfillment_method IN ('PICKUP', 'DELIVERY_BY_APP', 'DELIVERY_BY_STORE')),
    CONSTRAINT ck_customer_order__payment CHECK (payment_method IN ('KHQR', 'BANK_TRANSFER', 'CASH_ON_DELIVERY', 'CASH_ON_PICKUP')),
    -- FR-CHK-007: cash on delivery only for delivery, cash on pickup only for pickup.
    CONSTRAINT ck_customer_order__cash CHECK ((payment_method <> 'CASH_ON_PICKUP' OR fulfillment_method = 'PICKUP')
        AND (payment_method <> 'CASH_ON_DELIVERY' OR fulfillment_method <> 'PICKUP')),
    CONSTRAINT ck_customer_order__currency CHECK (currency IN ('USD', 'KHR')),
    CONSTRAINT ck_customer_order__amounts CHECK (merchandise_total > 0 AND discount_total >= 0 AND discount_total <= merchandise_total),
    CONSTRAINT ck_customer_order__khr CHECK (currency <> 'KHR' OR merchandise_total = trunc(merchandise_total)),
    -- RD-O04 / RD-O06: a fee is either unknown (NULL, delivery waiting for a quote) or known; never a hidden zero.
    CONSTRAINT ck_customer_order__fee_known CHECK ((delivery_fee IS NULL) = (order_total IS NULL)),
    CONSTRAINT ck_customer_order__pickup_fee CHECK (fulfillment_method <> 'PICKUP' OR delivery_fee = 0),
    CONSTRAINT ck_customer_order__total CHECK (order_total IS NULL
        OR (delivery_fee >= 0 AND order_total = merchandise_total - discount_total + delivery_fee)),
    -- FR-CHK-004: delivery needs an address; pickup keeps the pickup location it was submitted with.
    CONSTRAINT ck_customer_order__address CHECK (fulfillment_method = 'PICKUP' OR delivery_address IS NOT NULL),
    CONSTRAINT ck_customer_order__pickup CHECK (fulfillment_method <> 'PICKUP' OR pickup_snapshot IS NOT NULL),
    CONSTRAINT ck_customer_order__service CHECK (fulfillment_method = 'DELIVERY_BY_APP' OR preferred_delivery_service IS NULL),
    CONSTRAINT ck_customer_order__phone CHECK (contact_phone ~ '^\+[1-9][0-9]{7,14}$'),
    CONSTRAINT ck_customer_order__ended CHECK ((status = 'PENDING_CONFIRMATION') = (ended_at IS NULL)
        AND (ended_at IS NULL) = (end_reason IS NULL)),
    CONSTRAINT ck_customer_order__deadline CHECK (confirmation_deadline > created_at)
);
CREATE INDEX ix_customer_order__store_status ON customer_order (store_id, status, created_at DESC);
CREATE INDEX ix_customer_order__customer ON customer_order (store_id, customer_id, created_at DESC);
CREATE INDEX ix_customer_order__confirmation_due ON customer_order (confirmation_deadline) WHERE status = 'PENDING_CONFIRMATION';

CREATE TABLE order_line (
    id                  uuid           NOT NULL,
    store_id            uuid           NOT NULL,
    order_id            uuid           NOT NULL,
    variant_id          uuid           NOT NULL,
    product_id          uuid           NOT NULL,
    -- FR-PRICE-010, DR-017: snapshots; later catalog changes never alter them.
    product_name        jsonb          NOT NULL,
    variant_label       jsonb,
    sku_code            varchar(64)    NOT NULL,
    quantity            integer        NOT NULL,
    unit_price          numeric(14,2)  NOT NULL,
    discount_amount     numeric(14,2)  NOT NULL DEFAULT 0,
    line_total          numeric(14,2)  NOT NULL,
    unit_cost_snapshot  numeric(14,2),
    position            integer        NOT NULL,
    CONSTRAINT pk_order_line PRIMARY KEY (id),
    CONSTRAINT uq_order_line__tenant UNIQUE (store_id, id),
    CONSTRAINT uq_order_line__variant UNIQUE (order_id, variant_id),
    CONSTRAINT fk_order_line__order FOREIGN KEY (store_id, order_id) REFERENCES customer_order (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_order_line__variant FOREIGN KEY (store_id, variant_id) REFERENCES product_variant (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_order_line__quantity CHECK (quantity > 0),
    CONSTRAINT ck_order_line__price CHECK (unit_price >= 0 AND discount_amount >= 0),
    CONSTRAINT ck_order_line__total CHECK (line_total = unit_price * quantity - discount_amount AND line_total >= 0)
);
CREATE INDEX ix_order_line__variant ON order_line (store_id, variant_id);

CREATE TABLE order_status_history (
    id              uuid         NOT NULL,
    store_id        uuid         NOT NULL,
    order_id        uuid         NOT NULL,
    dimension       varchar(16)  NOT NULL,
    subject_id      uuid,
    from_state      varchar(28),
    to_state        varchar(28)  NOT NULL,
    actor_type      varchar(12)  NOT NULL,
    actor_id        uuid,
    reason_code     varchar(48),
    note            text,
    correlation_id  varchar(64),
    occurred_at     timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_order_status_history PRIMARY KEY (id),
    CONSTRAINT fk_order_status_history__order FOREIGN KEY (store_id, order_id) REFERENCES customer_order (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_order_status_history__dimension CHECK (dimension IN ('ORDER', 'PAYMENT', 'FULFILLMENT', 'CANCELLATION', 'RETURN',
        'REFUND', 'RESERVATION')),
    CONSTRAINT ck_order_status_history__actor CHECK (actor_type IN ('SELLER', 'CUSTOMER', 'ADMIN', 'SYSTEM', 'BOT'))
);
CREATE INDEX ix_order_status_history__order ON order_status_history (store_id, order_id, occurred_at);

-- ---------------------------------------------------------------- inventory

CREATE TABLE inventory_reservation (
    id             uuid         NOT NULL,
    store_id       uuid         NOT NULL,
    order_id       uuid         NOT NULL,
    order_mode     varchar(4)   NOT NULL,
    order_line_id  uuid         NOT NULL,
    variant_id     uuid         NOT NULL,
    quantity       integer      NOT NULL,
    status         varchar(20)  NOT NULL DEFAULT 'ACTIVE',
    ended_at       timestamptz,
    end_reason     varchar(32),
    created_at     timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_inventory_reservation PRIMARY KEY (id),
    -- FR-INV-005: one reservation per order line, ever.
    CONSTRAINT uq_inventory_reservation__line UNIQUE (order_line_id),
    CONSTRAINT fk_inventory_reservation__order FOREIGN KEY (store_id, order_id, order_mode)
        REFERENCES customer_order (store_id, id, mode) ON DELETE RESTRICT,
    CONSTRAINT fk_inventory_reservation__line FOREIGN KEY (store_id, order_line_id) REFERENCES order_line (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_inventory_reservation__variant FOREIGN KEY (store_id, variant_id) REFERENCES product_variant (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_inventory_reservation__quantity CHECK (quantity > 0),
    -- SM-07; PROMPT-016A reaches ACTIVE and RELEASED only (CONSUMED and RECONCILIATION_HOLD come with 016C).
    CONSTRAINT ck_inventory_reservation__status CHECK (status IN ('ACTIVE', 'RECONCILIATION_HOLD', 'RELEASED', 'CONSUMED')),
    CONSTRAINT ck_inventory_reservation__ended CHECK ((status IN ('RELEASED', 'CONSUMED')) = (ended_at IS NOT NULL)
        AND (ended_at IS NULL) = (end_reason IS NULL))
);
CREATE INDEX ix_inventory_reservation__open ON inventory_reservation (store_id, variant_id)
    WHERE status IN ('ACTIVE', 'RECONCILIATION_HOLD') AND order_mode = 'LIVE';
CREATE INDEX ix_inventory_reservation__order ON inventory_reservation (order_id);

-- A reservation movement and its release are each recorded once per reservation (TD-011 inventory_movement).
CREATE UNIQUE INDEX uq_inventory_movement__reservation ON inventory_movement (reservation_id, type) WHERE reservation_id IS NOT NULL;

-- ---------------------------------------------------------------- settings

-- FR-ORDER-007: platform default 24 hours (D1.5); store-level values within administrator bounds come later.
INSERT INTO platform_setting (key, value) VALUES ('orders.confirmation_deadline_hours', '{"value": 24}');

-- ---------------------------------------------------------------- row-level security

DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['store_customer', 'customer_order', 'order_line', 'order_status_history', 'inventory_reservation']
    LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
        EXECUTE format('CREATE POLICY %I ON %I USING (store_id = current_store_id() OR is_platform_scope()) '
                       'WITH CHECK (store_id = current_store_id() OR is_platform_scope())', t || '_tenant', t);
    END LOOP;
END $$;

-- ---------------------------------------------------------------- runtime privileges

-- Snapshots and history are insert-only (no UPDATE or DELETE grant).
GRANT SELECT, INSERT, UPDATE ON store_customer, customer_order, inventory_reservation TO telecart_app;
GRANT SELECT, INSERT ON order_line, order_status_history TO telecart_app;
