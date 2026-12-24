-- TeleCart PROMPT-016B — seller confirmation and rejection, delivery quotes, customer acceptance, quote expiry
-- and reminders, pending-order limit (FR-ORDER-005, FR-ORDER-006, FR-ORDER-020 to FR-ORDER-023; SM-04 §5, §5a;
-- RD-O04 to RD-O06, RD-P02, RD-P05, RD-Q01, RD-Q02, RD-R01; OI-093).
--
-- Forward-only and additive: SM-04 states widened, three nullable order columns, one new table, one platform
-- setting. No existing row changes: every existing order is PENDING_CONFIRMATION, EXPIRED or CANCELLED and keeps
-- satisfying the widened checks.

-- ---------------------------------------------------------------- customer_order

ALTER TABLE customer_order DROP CONSTRAINT ck_customer_order__status;
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__status CHECK (status IN (
    'PENDING_CONFIRMATION', 'AWAITING_ACCEPTANCE', 'CONFIRMED', 'REJECTED', 'EXPIRED', 'CANCELLED'));

-- Only the terminal states carry ended_at and end_reason (CONFIRMED continues into payment and fulfillment, 016C).
ALTER TABLE customer_order DROP CONSTRAINT ck_customer_order__ended;
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__ended CHECK (
    (status IN ('REJECTED', 'EXPIRED', 'CANCELLED')) = (ended_at IS NOT NULL)
    AND (ended_at IS NULL) = (end_reason IS NULL));

ALTER TABLE customer_order
    ADD COLUMN confirmed_at      timestamptz,
    -- Acceptance deadline of the latest open quote; NULL unless AWAITING_ACCEPTANCE (copied from order_quote for
    -- the expiry job and the order lists).
    ADD COLUMN quote_expires_at  timestamptz,
    -- FR-ORDER-006: OUT_OF_STOCK, CANNOT_DELIVER_TO_AREA or OTHER (with a note in order_status_history).
    ADD COLUMN rejection_reason  varchar(24);

ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__confirmed CHECK ((status = 'CONFIRMED') = (confirmed_at IS NOT NULL));
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__quote_due CHECK ((status = 'AWAITING_ACCEPTANCE') = (quote_expires_at IS NOT NULL));
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__rejection CHECK (
    (rejection_reason IS NULL OR status = 'REJECTED')
    AND (status <> 'REJECTED' OR rejection_reason IN ('OUT_OF_STOCK', 'CANNOT_DELIVER_TO_AREA', 'OTHER')));
-- A confirmed order has a known fee and total (pickup from submission, delivery from the accepted quote).
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__confirmed_total CHECK (status <> 'CONFIRMED' OR order_total IS NOT NULL);

CREATE INDEX ix_customer_order__quote_due ON customer_order (quote_expires_at) WHERE status = 'AWAITING_ACCEPTANCE';
-- OI-093: open requests per customer per store (waiting for the seller or for the customer's acceptance).
CREATE INDEX ix_customer_order__open_per_customer ON customer_order (store_id, customer_id)
    WHERE status IN ('PENDING_CONFIRMATION', 'AWAITING_ACCEPTANCE');

-- ---------------------------------------------------------------- order_quote

-- Immutable delivery quote versions (RD-P02, RD-Q01): version 1 is the initial quote, 2 and 3 the revisions. Amounts
-- and times never change after insert; only status, ended_at and accepted/declined bookkeeping move forward.
CREATE TABLE order_quote (
    id                 uuid           NOT NULL,
    store_id           uuid           NOT NULL,
    order_id           uuid           NOT NULL,
    version            integer        NOT NULL,
    currency           char(3)        NOT NULL,
    merchandise_total  numeric(14,2)  NOT NULL,
    discount_total     numeric(14,2)  NOT NULL DEFAULT 0,
    delivery_fee       numeric(14,2)  NOT NULL,
    order_total        numeric(14,2)  NOT NULL,
    estimate           varchar(120),
    issued_by          uuid           NOT NULL,
    issued_at          timestamptz    NOT NULL,
    expires_at         timestamptz    NOT NULL,
    -- RD-R01: the reminder instant written with the version when more than 30 minutes remain; NULL otherwise.
    remind_at          timestamptz,
    status             varchar(12)    NOT NULL DEFAULT 'OPEN',
    ended_at           timestamptz,
    CONSTRAINT pk_order_quote PRIMARY KEY (id),
    CONSTRAINT uq_order_quote__tenant UNIQUE (store_id, id),
    CONSTRAINT uq_order_quote__version UNIQUE (order_id, version),
    CONSTRAINT fk_order_quote__order FOREIGN KEY (store_id, order_id) REFERENCES customer_order (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_order_quote__version CHECK (version BETWEEN 1 AND 3),
    CONSTRAINT ck_order_quote__currency CHECK (currency IN ('USD', 'KHR')),
    CONSTRAINT ck_order_quote__amounts CHECK (delivery_fee >= 0 AND discount_total >= 0
        AND order_total = merchandise_total - discount_total + delivery_fee),
    CONSTRAINT ck_order_quote__khr CHECK (currency <> 'KHR' OR (delivery_fee = trunc(delivery_fee) AND order_total = trunc(order_total))),
    CONSTRAINT ck_order_quote__window CHECK (expires_at > issued_at AND expires_at <= issued_at + interval '2 hours'),
    CONSTRAINT ck_order_quote__remind CHECK (remind_at IS NULL OR (remind_at > issued_at AND remind_at = expires_at - interval '30 minutes')),
    CONSTRAINT ck_order_quote__status CHECK (status IN ('OPEN', 'SUPERSEDED', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'WITHDRAWN')),
    CONSTRAINT ck_order_quote__ended CHECK ((status = 'OPEN') = (ended_at IS NULL))
);
-- Only the latest version can be open (RD-P02).
CREATE UNIQUE INDEX uq_order_quote__open ON order_quote (order_id) WHERE status = 'OPEN';

-- ---------------------------------------------------------------- settings

-- OI-093 (approved 2026-12-24): at most 5 open requests per customer per store; platform-configurable.
INSERT INTO platform_setting (key, value) VALUES ('orders.max_pending_per_customer', '{"value": 5}');

-- ---------------------------------------------------------------- row-level security and privileges

ALTER TABLE order_quote ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_quote FORCE ROW LEVEL SECURITY;
CREATE POLICY order_quote_tenant ON order_quote USING (store_id = current_store_id() OR is_platform_scope())
    WITH CHECK (store_id = current_store_id() OR is_platform_scope());

GRANT SELECT, INSERT, UPDATE ON order_quote TO telecart_app;
