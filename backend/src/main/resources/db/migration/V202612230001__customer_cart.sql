-- TeleCart PROMPT-015 — persistent per-store customer carts (TD-011 module `cart`, FR-CART-001 to FR-CART-011).
--
-- Forward-only and additive: two new tables, no change to existing data.
-- A cart never reserves stock (FR-CART-006, XI-06); reservation starts at order submission (later milestone).
-- Deviation from TD-011 (recorded in IMP-024): cart_item.seen_unit_price keeps the unit price the
-- customer last saw for the line, so a later price change can be shown to them (FR-CART-008). It is
-- never used as the price of an order (FR-PRICE-010 snapshots are taken at order submission).

CREATE TABLE cart (
    id           uuid         NOT NULL,
    store_id     uuid         NOT NULL,
    customer_id  uuid         NOT NULL,
    updated_at   timestamptz  NOT NULL DEFAULT now(),
    -- updated_at + 90 days (RD-E07 proposal, OI-008); refreshed on every change.
    expires_at   timestamptz  NOT NULL,
    CONSTRAINT pk_cart PRIMARY KEY (id),
    CONSTRAINT uq_cart__tenant UNIQUE (store_id, id),
    -- FR-CART-001: one cart per customer per store.
    CONSTRAINT uq_cart__customer UNIQUE (store_id, customer_id),
    CONSTRAINT fk_cart__store FOREIGN KEY (store_id) REFERENCES store (id) ON DELETE CASCADE,
    CONSTRAINT fk_cart__customer FOREIGN KEY (customer_id) REFERENCES customer_identity (id) ON DELETE CASCADE
);
CREATE INDEX ix_cart__expires ON cart (expires_at);

CREATE TABLE cart_item (
    store_id         uuid           NOT NULL,
    cart_id          uuid           NOT NULL,
    variant_id       uuid           NOT NULL,
    quantity         integer        NOT NULL,
    seen_unit_price  numeric(14,2)  NOT NULL,
    added_at         timestamptz    NOT NULL DEFAULT now(),
    CONSTRAINT pk_cart_item PRIMARY KEY (cart_id, variant_id),
    -- FR-CART-011: a line can only point at a SKU of the cart's own store (composite tenant keys).
    CONSTRAINT fk_cart_item__cart FOREIGN KEY (store_id, cart_id) REFERENCES cart (store_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_cart_item__variant FOREIGN KEY (store_id, variant_id) REFERENCES product_variant (store_id, id) ON DELETE CASCADE,
    CONSTRAINT ck_cart_item__quantity CHECK (quantity BETWEEN 1 AND 999),
    CONSTRAINT ck_cart_item__price CHECK (seen_unit_price >= 0)
);
CREATE INDEX ix_cart_item__variant ON cart_item (store_id, variant_id);

-- ---------------------------------------------------------------- row-level security

DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['cart', 'cart_item']
    LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
        EXECUTE format('CREATE POLICY %I ON %I USING (store_id = current_store_id() OR is_platform_scope()) '
                       'WITH CHECK (store_id = current_store_id() OR is_platform_scope())', t || '_tenant', t);
    END LOOP;
END $$;

-- ---------------------------------------------------------------- runtime privileges

GRANT SELECT, INSERT, UPDATE, DELETE ON cart, cart_item TO telecart_app;
