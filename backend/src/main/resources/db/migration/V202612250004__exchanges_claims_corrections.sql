-- TeleCart PROMPT-017.1 — exchanges with linked replacement orders, late faulty-product claims, proportional
-- delivery-fee refunds, the Cambodian business-day calendar and financial correction approval (Checkpoint V,
-- RD-V01 to RD-V07). Forward only. Synthetic data only in tests.

-- ---------------------------------------------------------------- replacement orders (RD-V02)
-- A replacement order is a customer_order linked to the original order and to the accepted exchange proposal. It
-- reuses payment, fulfillment and settlement; its total is what the customer still pays: replacement merchandise minus
-- the exchange credit applied, plus any accepted replacement delivery fee. Never counted as a new purchase.
ALTER TABLE customer_order
    ADD COLUMN order_kind            varchar(12)    NOT NULL DEFAULT 'STANDARD',
    ADD COLUMN origin_order_id       uuid,
    ADD COLUMN exchange_proposal_id  uuid,
    ADD COLUMN exchange_credit       numeric(14,2)  NOT NULL DEFAULT 0;
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__kind CHECK (order_kind IN ('STANDARD', 'REPLACEMENT')
    AND (order_kind = 'REPLACEMENT') = (origin_order_id IS NOT NULL)
    AND (order_kind = 'REPLACEMENT') = (exchange_proposal_id IS NOT NULL)
    AND exchange_credit >= 0 AND (order_kind = 'REPLACEMENT' OR exchange_credit = 0)
    AND exchange_credit <= merchandise_total - discount_total);
ALTER TABLE customer_order ADD CONSTRAINT fk_customer_order__origin FOREIGN KEY (store_id, origin_order_id)
    REFERENCES customer_order (store_id, id) ON DELETE RESTRICT;
-- One replacement order per accepted proposal, whatever happens to idempotency records.
CREATE UNIQUE INDEX uq_customer_order__proposal ON customer_order (exchange_proposal_id) WHERE exchange_proposal_id IS NOT NULL;
CREATE INDEX ix_customer_order__origin ON customer_order (store_id, origin_order_id) WHERE origin_order_id IS NOT NULL;
ALTER TABLE customer_order DROP CONSTRAINT ck_customer_order__total;
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__total CHECK (order_total IS NULL
    OR (delivery_fee >= 0 AND order_total = merchandise_total - discount_total - exchange_credit + delivery_fee AND order_total >= 0));
-- Nothing to pay (the credit covers the replacement and no fee): payment NOT_REQUIRED, never a fake verification.
ALTER TABLE customer_order DROP CONSTRAINT ck_customer_order__payment_status;
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__payment_status CHECK (payment_status IN (
    'UNPAID', 'AWAITING_PAYMENT', 'PENDING_VERIFICATION', 'VERIFICATION_FAILED', 'MISMATCH_RECONCILIATION',
    'RECONCILIATION_REQUIRED', 'RECONCILIATION_ESCALATED', 'VERIFIED', 'CASH_DUE', 'CASH_COLLECTED',
    'REFUND_PENDING', 'PARTIALLY_REFUNDED', 'REFUNDED', 'EXPIRED', 'VOID', 'NOT_REQUIRED'));
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__not_required CHECK (payment_status <> 'NOT_REQUIRED'
    OR (order_kind = 'REPLACEMENT' AND order_total = 0));
ALTER TABLE customer_order DROP CONSTRAINT ck_customer_order__completion_guard;
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__completion_guard CHECK (status <> 'COMPLETED' OR (
    fulfillment_status IN ('DELIVERED', 'COLLECTED')
    AND payment_status IN ('VERIFIED', 'CASH_COLLECTED', 'REFUND_PENDING', 'PARTIALLY_REFUNDED', 'REFUNDED', 'NOT_REQUIRED')
    AND (cash_received IS NULL OR cash_received = order_total)));
ALTER TABLE customer_order DROP CONSTRAINT ck_customer_order__end_reason;
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__end_reason CHECK (end_reason IS NULL OR end_reason IN (
    'CUSTOMER_CANCELLED', 'CONFIRMATION_DEADLINE_PASSED', 'SELLER_REJECTED', 'QUOTE_DECLINED', 'QUOTE_EXPIRED',
    'PAYMENT_EXPIRED', 'PAYMENT_MISMATCH_CANCELLED', 'RETURNED_UNDELIVERED', 'UNCOLLECTED',
    'CANCELLATION_APPROVED', 'MISSING_STOCK', 'PAYMENT_AFTER_STOCK_RELEASE'));

-- ---------------------------------------------------------------- returns, exchanges and late faulty claims
-- FAULT_CLAIM (RD-V03): a faulty, wrong, incomplete or not-as-described item reported after the 7-day period; reviewed
-- by the seller, never approved automatically; no time limit is enforced in the app (legal and warranty review, OI-019).
ALTER TABLE return_request DROP CONSTRAINT ck_return_request__kind;
ALTER TABLE return_request ADD CONSTRAINT ck_return_request__kind CHECK (kind IN ('RETURN', 'EXCHANGE', 'FAULT_CLAIM')
    AND (kind <> 'FAULT_CLAIM' OR reason_code <> 'CHANGED_MIND'));
ALTER TABLE return_request ALTER COLUMN eligible_until DROP NOT NULL;
ALTER TABLE return_request ADD CONSTRAINT ck_return_request__window CHECK ((kind = 'FAULT_CLAIM') = (eligible_until IS NULL));
-- EXCHANGED: the replacement order completed. An exchange may instead be resolved as a refund (REFUND).
ALTER TABLE return_request DROP CONSTRAINT ck_return_request__resolution;
ALTER TABLE return_request ADD CONSTRAINT ck_return_request__resolution CHECK (resolution IS NULL
    OR resolution IN ('REFUND', 'NO_PAYMENT_RECEIVED', 'NOTHING_RECEIVED', 'EXCHANGED'));
ALTER TABLE return_request ADD CONSTRAINT ck_return_request__exchanged CHECK (resolution IS DISTINCT FROM 'EXCHANGED' OR kind IN ('EXCHANGE', 'FAULT_CLAIM'));
-- Open claims: an inspected RETURN or FAULT_CLAIM still waits for resolution; an inspected EXCHANGE does not block others.
DROP INDEX uq_return_request__open;
CREATE UNIQUE INDEX uq_return_request__open ON return_request (order_id)
    WHERE status IN ('REQUESTED', 'APPROVED', 'GOODS_RECEIVED') OR (status = 'INSPECTED' AND kind IN ('RETURN', 'FAULT_CLAIM'));

-- Exchange proposals (RD-V02, RD-V04 2 hours, RD-V05 replacement delivery fee). Immutable once decided; no stock is held
-- before acceptance. At most one open proposal per exchange.
CREATE TABLE exchange_proposal (
    id                    uuid           NOT NULL,
    store_id              uuid           NOT NULL,
    return_request_id     uuid           NOT NULL,
    order_id              uuid           NOT NULL,
    number                integer        NOT NULL,
    status                varchar(12)    NOT NULL DEFAULT 'OPEN',
    currency              char(3)        NOT NULL,
    credit_value          numeric(14,2)  NOT NULL,
    replacement_value     numeric(14,2)  NOT NULL,
    delivery_fee          numeric(14,2)  NOT NULL DEFAULT 0,
    additional_payment    numeric(14,2)  NOT NULL,
    refund_difference     numeric(14,2)  NOT NULL,
    fulfillment_method    varchar(20)    NOT NULL,
    note                  text,
    issued_by             uuid           NOT NULL,
    issued_at             timestamptz    NOT NULL,
    expires_at            timestamptz    NOT NULL,
    remind_at             timestamptz,
    reminded_at           timestamptz,
    decided_at            timestamptz,
    payment_method        varchar(20),
    replacement_order_id  uuid,
    CONSTRAINT pk_exchange_proposal PRIMARY KEY (id),
    CONSTRAINT uq_exchange_proposal__tenant UNIQUE (store_id, id),
    CONSTRAINT uq_exchange_proposal__number UNIQUE (return_request_id, number),
    CONSTRAINT fk_exchange_proposal__return FOREIGN KEY (store_id, return_request_id) REFERENCES return_request (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_exchange_proposal__order FOREIGN KEY (store_id, order_id) REFERENCES customer_order (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_exchange_proposal__replacement FOREIGN KEY (store_id, replacement_order_id) REFERENCES customer_order (store_id, id)
        ON DELETE RESTRICT,
    CONSTRAINT ck_exchange_proposal__status CHECK (status IN ('OPEN', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'WITHDRAWN', 'CANCELLED', 'COMPLETED')),
    CONSTRAINT ck_exchange_proposal__fulfillment CHECK (fulfillment_method IN ('PICKUP', 'DELIVERY_BY_APP', 'DELIVERY_BY_STORE')),
    CONSTRAINT ck_exchange_proposal__fee CHECK (delivery_fee >= 0 AND (fulfillment_method <> 'PICKUP' OR delivery_fee = 0)),
    -- Exactly one of: pay the difference, receive the difference, or neither (equal value).
    CONSTRAINT ck_exchange_proposal__money CHECK (credit_value >= 0 AND replacement_value > 0
        AND additional_payment = greatest(replacement_value - credit_value, 0) + delivery_fee
        AND refund_difference = greatest(credit_value - replacement_value, 0)),
    CONSTRAINT ck_exchange_proposal__window CHECK (expires_at > issued_at AND expires_at <= issued_at + interval '2 hours'),
    CONSTRAINT ck_exchange_proposal__remind CHECK (remind_at IS NULL OR (remind_at >= issued_at AND remind_at = expires_at - interval '30 minutes')),
    CONSTRAINT ck_exchange_proposal__decided CHECK ((status = 'OPEN') = (decided_at IS NULL)),
    CONSTRAINT ck_exchange_proposal__accepted CHECK ((status IN ('ACCEPTED', 'CANCELLED', 'COMPLETED')) = (replacement_order_id IS NOT NULL)),
    CONSTRAINT ck_exchange_proposal__payment CHECK (payment_method IS NULL OR payment_method IN ('KHQR', 'BANK_TRANSFER', 'CASH_ON_DELIVERY', 'CASH_ON_PICKUP'))
);
CREATE UNIQUE INDEX uq_exchange_proposal__open ON exchange_proposal (return_request_id) WHERE status IN ('OPEN', 'ACCEPTED');
CREATE INDEX ix_exchange_proposal__due ON exchange_proposal (expires_at) WHERE status = 'OPEN';

CREATE TABLE exchange_proposal_line (
    id             uuid           NOT NULL,
    store_id       uuid           NOT NULL,
    proposal_id    uuid           NOT NULL,
    variant_id     uuid           NOT NULL,
    product_id     uuid           NOT NULL,
    product_name   jsonb          NOT NULL,
    variant_label  jsonb,
    quantity       integer        NOT NULL,
    unit_price     numeric(14,2)  NOT NULL,
    line_total     numeric(14,2)  NOT NULL,
    position       integer        NOT NULL,
    CONSTRAINT pk_exchange_proposal_line PRIMARY KEY (id),
    CONSTRAINT uq_exchange_proposal_line__variant UNIQUE (proposal_id, variant_id),
    CONSTRAINT fk_exchange_proposal_line__proposal FOREIGN KEY (store_id, proposal_id) REFERENCES exchange_proposal (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_exchange_proposal_line__variant FOREIGN KEY (store_id, variant_id) REFERENCES product_variant (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_exchange_proposal_line__amounts CHECK (quantity > 0 AND unit_price >= 0 AND line_total = unit_price * quantity)
);

-- ---------------------------------------------------------------- refund obligations
ALTER TABLE refund_obligation DROP CONSTRAINT ck_refund_obligation__reason;
ALTER TABLE refund_obligation ADD CONSTRAINT ck_refund_obligation__reason CHECK (reason IN ('LATE_PAYMENT', 'MISMATCH_CANCELLED',
    'RETURNED_UNDELIVERED', 'UNCOLLECTED', 'CANCELLATION', 'MISSING_STOCK', 'RETURN', 'CASH_EXCESS', 'PAYMENT_AFTER_STOCK_RELEASE',
    'EXCHANGE_DIFFERENCE', 'EXCHANGE_CANCELLED', 'CORRECTED'));
ALTER TABLE refund_obligation DROP CONSTRAINT ck_refund_obligation__source;
-- RETURN: the return request; CASH_EXCESS: the payment event; EXCHANGE_*: the proposal; CORRECTED: the approved correction.
ALTER TABLE refund_obligation ADD CONSTRAINT ck_refund_obligation__source CHECK (
    (reason IN ('RETURN', 'CASH_EXCESS', 'EXCHANGE_DIFFERENCE', 'EXCHANGE_CANCELLED', 'CORRECTED')) = (source_id IS NOT NULL));
-- RD-V06: the deadline is persisted with the calendar version it was computed from; calendar changes never move it.
ALTER TABLE refund_obligation ADD COLUMN initiate_calendar_version bigint;
-- RD-V07: an approved correction closes the obligation (CORRECTED closure) and may replace it with a CORRECTED one.
ALTER TABLE refund_obligation ADD COLUMN corrected_by_correction_id uuid;
-- An obligation closed by an approved correction was never paid: it is CLOSED without completion data.
ALTER TABLE refund_obligation DROP CONSTRAINT ck_refund_obligation__completed;
ALTER TABLE refund_obligation ADD CONSTRAINT ck_refund_obligation__completed CHECK (
    (status IN ('COMPLETED', 'DISPUTED', 'ESCALATED') OR (status = 'CLOSED' AND corrected_by_correction_id IS NULL)) = (completed_at IS NOT NULL)
    AND (completed_at IS NULL) = (refunded_amount IS NULL)
    AND (refunded_amount IS NULL OR (refunded_amount = amount AND refund_method IS NOT NULL AND refunded_on IS NOT NULL)));

-- ---------------------------------------------------------------- Cambodian public holidays (RD-V06)
-- Maintained by administrators from official sources; never fetched from an external API. Removing a holiday keeps the row.
CREATE TABLE public_holiday (
    id                 uuid          NOT NULL,
    holiday_date       date          NOT NULL,
    name_en            varchar(120)  NOT NULL,
    name_km            varchar(120),
    source_reference   varchar(300)  NOT NULL,
    calendar_version   bigint        NOT NULL,
    created_by         uuid          NOT NULL,
    created_at         timestamptz   NOT NULL,
    removed_by         uuid,
    removed_at         timestamptz,
    removed_version    bigint,
    CONSTRAINT pk_public_holiday PRIMARY KEY (id),
    CONSTRAINT ck_public_holiday__removed CHECK ((removed_at IS NULL) = (removed_by IS NULL) AND (removed_at IS NULL) = (removed_version IS NULL))
);
CREATE UNIQUE INDEX uq_public_holiday__date ON public_holiday (holiday_date) WHERE removed_at IS NULL;
-- Per calendar year: whether an administrator has confirmed the official calendar as complete.
CREATE TABLE public_holiday_year (
    year            integer       NOT NULL,
    configured      boolean       NOT NULL DEFAULT false,
    configured_by   uuid,
    configured_at   timestamptz,
    version         bigint        NOT NULL DEFAULT 0,
    CONSTRAINT pk_public_holiday_year PRIMARY KEY (year),
    CONSTRAINT ck_public_holiday_year__range CHECK (year BETWEEN 2020 AND 2100),
    CONSTRAINT ck_public_holiday_year__configured CHECK (configured = (configured_at IS NOT NULL) AND configured = (configured_by IS NOT NULL))
);
-- Calendar version: increases with every holiday change; recorded on each deadline computed from it.
INSERT INTO platform_setting (key, value) VALUES ('calendar.holidays_version', '0') ON CONFLICT (key) DO NOTHING;

-- ---------------------------------------------------------------- financial corrections (RD-V07)
-- A seller's proposal to change a recorded cash amount (reducing an established difference, or on a completed order) or
-- to reduce or remove a refund obligation. Nothing changes until an administrator approves; approval revalidates.
CREATE TABLE financial_correction (
    id                   uuid           NOT NULL,
    store_id             uuid           NOT NULL,
    order_id             uuid           NOT NULL,
    kind                 varchar(20)    NOT NULL,
    refund_obligation_id uuid,
    currency             char(3)        NOT NULL,
    original_amount      numeric(14,2)  NOT NULL,
    proposed_amount      numeric(14,2)  NOT NULL,
    reason               text           NOT NULL,
    status               varchar(10)    NOT NULL DEFAULT 'PENDING',
    order_version        bigint         NOT NULL,
    requested_by         uuid           NOT NULL,
    requested_at         timestamptz    NOT NULL,
    decided_by           uuid,
    decided_at           timestamptz,
    decision_note        text,
    CONSTRAINT pk_financial_correction PRIMARY KEY (id),
    CONSTRAINT uq_financial_correction__tenant UNIQUE (store_id, id),
    CONSTRAINT fk_financial_correction__order FOREIGN KEY (store_id, order_id) REFERENCES customer_order (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_financial_correction__refund FOREIGN KEY (store_id, refund_obligation_id) REFERENCES refund_obligation (store_id, id)
        ON DELETE RESTRICT,
    CONSTRAINT ck_financial_correction__kind CHECK (kind IN ('CASH_AMOUNT', 'REFUND_OBLIGATION')
        AND (kind = 'REFUND_OBLIGATION') = (refund_obligation_id IS NOT NULL)),
    CONSTRAINT ck_financial_correction__amounts CHECK (original_amount >= 0 AND proposed_amount >= 0 AND proposed_amount <> original_amount
        AND (kind <> 'REFUND_OBLIGATION' OR proposed_amount < original_amount)),
    CONSTRAINT ck_financial_correction__status CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'STALE')),
    CONSTRAINT ck_financial_correction__decided CHECK ((status = 'PENDING') = (decided_at IS NULL)
        AND (decided_at IS NULL) = (decision_note IS NULL))
);
-- One pending correction per order at a time.
CREATE UNIQUE INDEX uq_financial_correction__pending ON financial_correction (order_id) WHERE status = 'PENDING';

ALTER TABLE order_escalation ADD COLUMN correction_id uuid;
ALTER TABLE order_escalation ADD CONSTRAINT fk_order_escalation__correction FOREIGN KEY (store_id, correction_id)
    REFERENCES financial_correction (store_id, id) ON DELETE RESTRICT;
ALTER TABLE order_escalation DROP CONSTRAINT ck_order_escalation__kind;
ALTER TABLE order_escalation ADD CONSTRAINT ck_order_escalation__kind CHECK (kind IN ('PAYMENT_RECONCILIATION', 'PAYMENT_MISMATCH',
    'CASH_DIFFERENCE', 'REFUND_DISPUTE', 'REFUND_OVERDUE', 'SELLER_LOCKDOWN', 'FINANCIAL_CORRECTION', 'FAULT_CLAIM_DECLINED')
    AND (kind = 'FINANCIAL_CORRECTION') = (correction_id IS NOT NULL));
ALTER TABLE order_escalation_note ALTER COLUMN action TYPE varchar(32);
ALTER TABLE order_escalation_note DROP CONSTRAINT ck_order_escalation_note__action;
ALTER TABLE order_escalation_note ADD CONSTRAINT ck_order_escalation_note__action CHECK (action IN ('ACKNOWLEDGE', 'NOTE', 'RESOLVE',
    'ESCALATE_REFUND', 'CLOSE_REFUND', 'APPROVE_CORRECTION', 'REJECT_CORRECTION'));

-- ---------------------------------------------------------------- missing-stock correction feedback (review finding A)
CREATE TABLE missing_stock_correction (
    id                  uuid          NOT NULL,
    store_id            uuid          NOT NULL,
    order_id            uuid          NOT NULL,
    order_line_id       uuid          NOT NULL,
    requested_quantity  integer       NOT NULL,
    applied_quantity    integer       NOT NULL,
    created_at          timestamptz   NOT NULL,
    CONSTRAINT pk_missing_stock_correction PRIMARY KEY (id),
    CONSTRAINT uq_missing_stock_correction__line UNIQUE (order_line_id),
    CONSTRAINT fk_missing_stock_correction__order FOREIGN KEY (store_id, order_id) REFERENCES customer_order (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_missing_stock_correction__line FOREIGN KEY (store_id, order_line_id) REFERENCES order_line (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_missing_stock_correction__quantities CHECK (requested_quantity > 0 AND applied_quantity >= 0
        AND applied_quantity <= requested_quantity)
);

-- ---------------------------------------------------------------- row-level security and privileges
ALTER TABLE exchange_proposal ENABLE ROW LEVEL SECURITY;
ALTER TABLE exchange_proposal FORCE ROW LEVEL SECURITY;
CREATE POLICY exchange_proposal_tenant ON exchange_proposal USING (store_id = current_store_id() OR is_platform_scope())
    WITH CHECK (store_id = current_store_id() OR is_platform_scope());
ALTER TABLE exchange_proposal_line ENABLE ROW LEVEL SECURITY;
ALTER TABLE exchange_proposal_line FORCE ROW LEVEL SECURITY;
CREATE POLICY exchange_proposal_line_tenant ON exchange_proposal_line USING (store_id = current_store_id() OR is_platform_scope())
    WITH CHECK (store_id = current_store_id() OR is_platform_scope());
ALTER TABLE financial_correction ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_correction FORCE ROW LEVEL SECURITY;
CREATE POLICY financial_correction_tenant ON financial_correction USING (store_id = current_store_id() OR is_platform_scope())
    WITH CHECK (store_id = current_store_id() OR is_platform_scope());
ALTER TABLE missing_stock_correction ENABLE ROW LEVEL SECURITY;
ALTER TABLE missing_stock_correction FORCE ROW LEVEL SECURITY;
CREATE POLICY missing_stock_correction_tenant ON missing_stock_correction USING (store_id = current_store_id() OR is_platform_scope())
    WITH CHECK (store_id = current_store_id() OR is_platform_scope());

GRANT SELECT, INSERT, UPDATE ON exchange_proposal, financial_correction, public_holiday, public_holiday_year TO telecart_app;
GRANT SELECT, INSERT ON exchange_proposal_line, missing_stock_correction TO telecart_app;
