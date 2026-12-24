-- TeleCart PROMPT-016C — payments, fulfillment, inventory settlement and customer messaging
-- (SM-04 Completed; SM-05 payment states; SM-06 fulfillment states; SM-07 reservation consumption;
-- FR-PAY-006 to FR-PAY-030, FR-FUL-006 to FR-FUL-019, FR-NOTIF-015; RD-F01, RD-G01, RD-T01 to RD-T04).
--
-- Forward-only and additive. Existing orders keep satisfying every check:
--   * payment_status defaults to UNPAID and fulfillment_status to NOT_STARTED. Orders confirmed under PROMPT-016B
--     (synthetic test data only) stay UNPAID here; the application's idempotent payment start makes them payable
--     (instruction snapshot, deadlines) on its first sweep, because the snapshot needs the application's checks;
--   * ended orders (REJECTED, EXPIRED, CANCELLED) move to payment VOID, as SM-05 "Unpaid → Void when the order
--     ends before payment" requires.
-- No existing row is deleted. Delivery zones, policies and quotes are untouched.

-- ---------------------------------------------------------------- customer_order: SM-04 Completed

ALTER TABLE customer_order DROP CONSTRAINT ck_customer_order__status;
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__status CHECK (status IN (
    'PENDING_CONFIRMATION', 'AWAITING_ACCEPTANCE', 'CONFIRMED', 'COMPLETED', 'REJECTED', 'EXPIRED', 'CANCELLED'));

-- COMPLETED keeps confirmed_at (the order was confirmed) and order_total.
ALTER TABLE customer_order DROP CONSTRAINT ck_customer_order__confirmed;
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__confirmed CHECK (
    (status IN ('CONFIRMED', 'COMPLETED')) <= (confirmed_at IS NOT NULL));
ALTER TABLE customer_order DROP CONSTRAINT ck_customer_order__confirmed_total;
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__confirmed_total CHECK (
    status NOT IN ('CONFIRMED', 'COMPLETED') OR order_total IS NOT NULL);

ALTER TABLE customer_order
    -- SM-05 (STATE_MACHINES §6). Approved names, upper snake case.
    ADD COLUMN payment_status            varchar(32)    NOT NULL DEFAULT 'UNPAID',
    -- SM-06 (STATE_MACHINES §7).
    ADD COLUMN fulfillment_status        varchar(24)    NOT NULL DEFAULT 'NOT_STARTED',
    -- When the order became payable: seller confirmation (pickup) or customer acceptance of the quote (delivery).
    ADD COLUMN payable_at                timestamptz,
    -- Online methods only: payable_at + payments.online_window_minutes (FR-PAY-007), and + 24 h (FR-PAY-016).
    ADD COLUMN payment_deadline          timestamptz,
    ADD COLUMN reconciliation_deadline   timestamptz,
    ADD COLUMN completed_at              timestamptz,
    -- Fulfillment timestamps (FR-FUL-006 to FR-FUL-019).
    ADD COLUMN preparing_at              timestamptz,
    ADD COLUMN ready_at                  timestamptz,
    ADD COLUMN collection_deadline       timestamptz,
    ADD COLUMN dispatched_at             timestamptz,
    ADD COLUMN out_for_delivery_at       timestamptz,
    ADD COLUMN delivered_at              timestamptz,
    ADD COLUMN collected_at              timestamptz,
    ADD COLUMN collected_by              uuid,
    ADD COLUMN returned_at               timestamptz,
    ADD COLUMN delivery_failure_reason   varchar(24),
    ADD COLUMN delivery_attempts         integer        NOT NULL DEFAULT 0,
    -- Undelivered goods back with the seller wait for the inspection of the returns milestone (FR-INV-021).
    ADD COLUMN inspection_pending        boolean        NOT NULL DEFAULT false,
    -- RD-T03 pickup code: the 6 digits encrypted with the platform SecretBox (the customer sees it again in
    -- My orders); attempts and lock against guessing; used_at makes it single-use.
    ADD COLUMN pickup_code_ciphertext    bytea,
    ADD COLUMN pickup_code_failures      integer        NOT NULL DEFAULT 0,
    ADD COLUMN pickup_code_locked_until  timestamptz,
    ADD COLUMN pickup_code_used_at       timestamptz,
    ADD COLUMN collection_override_reason text,
    -- FR-PAY-018: cash received at handover; a difference from order_total blocks completion.
    ADD COLUMN cash_received             numeric(14,2),
    ADD COLUMN cash_collected_at         timestamptz;

ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__payment_status CHECK (payment_status IN (
    'UNPAID', 'AWAITING_PAYMENT', 'PENDING_VERIFICATION', 'VERIFICATION_FAILED', 'MISMATCH_RECONCILIATION',
    'RECONCILIATION_REQUIRED', 'RECONCILIATION_ESCALATED', 'VERIFIED', 'CASH_DUE', 'CASH_COLLECTED',
    'REFUND_PENDING', 'PARTIALLY_REFUNDED', 'REFUNDED', 'EXPIRED', 'VOID'));
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__fulfillment_status CHECK (fulfillment_status IN (
    'NOT_STARTED', 'PREPARING', 'DISPATCHED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'DELIVERY_FAILED',
    'RETURNED_TO_SELLER', 'READY_FOR_PICKUP', 'COLLECTED', 'CANCELLED'));
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__completed CHECK ((status = 'COMPLETED') = (completed_at IS NOT NULL));
-- Completion needs fulfillment done and payment settled (SM-04 guard), never a cash difference.
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__completion_guard CHECK (status <> 'COMPLETED' OR (
    fulfillment_status IN ('DELIVERED', 'COLLECTED')
    AND payment_status IN ('VERIFIED', 'CASH_COLLECTED')
    AND (cash_received IS NULL OR cash_received = order_total)));
-- Payable states only after the order became payable.
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__payable CHECK (
    payment_status IN ('UNPAID', 'VOID') OR payable_at IS NOT NULL);
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__online_deadline CHECK (
    (payment_deadline IS NULL) = (reconciliation_deadline IS NULL)
    AND (payment_deadline IS NULL OR reconciliation_deadline > payment_deadline));
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__delivery_failure CHECK (
    delivery_failure_reason IS NULL OR delivery_failure_reason IN ('FAILED_DELIVERY', 'CUSTOMER_REFUSED'));
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__attempts CHECK (delivery_attempts >= 0 AND pickup_code_failures >= 0);
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__cash_received CHECK (
    (cash_received IS NULL) = (cash_collected_at IS NULL) AND (cash_received IS NULL OR cash_received >= 0));
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__collected CHECK (
    (collected_at IS NULL) = (collected_by IS NULL));

-- New end reasons (SM-04): payment expiry after reconciliation, cancellation after a payment mismatch,
-- undelivered goods returned, uncollected pickup.
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__end_reason CHECK (end_reason IS NULL OR end_reason IN (
    'CUSTOMER_CANCELLED', 'CONFIRMATION_DEADLINE_PASSED', 'SELLER_REJECTED', 'QUOTE_DECLINED', 'QUOTE_EXPIRED',
    'PAYMENT_EXPIRED', 'PAYMENT_MISMATCH_CANCELLED', 'RETURNED_UNDELIVERED', 'UNCOLLECTED'));

-- Existing ended orders: payment Void (SM-05).
UPDATE customer_order SET payment_status = 'VOID' WHERE status IN ('REJECTED', 'EXPIRED', 'CANCELLED');

CREATE INDEX ix_customer_order__payment_due ON customer_order (payment_deadline)
    WHERE payment_status IN ('AWAITING_PAYMENT', 'PENDING_VERIFICATION', 'VERIFICATION_FAILED');
CREATE INDEX ix_customer_order__reconciliation_due ON customer_order (reconciliation_deadline)
    WHERE payment_status IN ('RECONCILIATION_REQUIRED', 'MISMATCH_RECONCILIATION');

-- ---------------------------------------------------------------- order_payment_instruction (FR-PAY-029)

-- Immutable snapshot of what the customer was told to pay and to whom, taken when the order became payable.
-- Online methods carry the verified destination; cash methods carry amount and currency only.
CREATE TABLE order_payment_instruction (
    id                         uuid           NOT NULL,
    store_id                   uuid           NOT NULL,
    order_id                   uuid           NOT NULL,
    method                     varchar(20)    NOT NULL,
    config_history_id          uuid,
    account_name               varchar(128),
    bank_name                  varchar(128),
    account_number_ciphertext  bytea,
    account_number_last4       varchar(4),
    khqr_object_id             uuid,
    currency                   char(3)        NOT NULL,
    amount                     numeric(14,2)  NOT NULL,
    reference                  varchar(20)    NOT NULL,
    created_at                 timestamptz    NOT NULL,
    CONSTRAINT pk_order_payment_instruction PRIMARY KEY (id),
    CONSTRAINT uq_order_payment_instruction__order UNIQUE (order_id),
    CONSTRAINT uq_order_payment_instruction__tenant UNIQUE (store_id, id),
    CONSTRAINT fk_order_payment_instruction__order FOREIGN KEY (store_id, order_id) REFERENCES customer_order (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_order_payment_instruction__history FOREIGN KEY (store_id, config_history_id)
        REFERENCES payment_method_config_history (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_order_payment_instruction__khqr FOREIGN KEY (store_id, khqr_object_id) REFERENCES stored_object (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_order_payment_instruction__method CHECK (method IN ('KHQR', 'BANK_TRANSFER', 'CASH_ON_DELIVERY', 'CASH_ON_PICKUP')),
    CONSTRAINT ck_order_payment_instruction__online CHECK (method NOT IN ('KHQR', 'BANK_TRANSFER')
        OR (config_history_id IS NOT NULL AND account_name IS NOT NULL)),
    CONSTRAINT ck_order_payment_instruction__currency CHECK (currency IN ('USD', 'KHR')),
    CONSTRAINT ck_order_payment_instruction__amount CHECK (amount >= 0)
);

-- ---------------------------------------------------------------- order_payment_event

-- Append-only record of customer reports and seller payment decisions (FR-PAY-009 to FR-PAY-018, FR-PAY-028,
-- FR-PAY-030). The order row holds the current payment status; this table holds the evidence trail.
CREATE TABLE order_payment_event (
    id                                uuid           NOT NULL,
    store_id                          uuid           NOT NULL,
    order_id                          uuid           NOT NULL,
    kind                              varchar(32)    NOT NULL,
    transaction_reference             varchar(64),
    amount_received                   numeric(14,2),
    currency_received                 char(3),
    checklist                         jsonb,
    reason_code                       varchar(32),
    note                              text,
    duplicate_reference_acknowledged  boolean        NOT NULL DEFAULT false,
    actor_type                        varchar(12)    NOT NULL,
    actor_id                          uuid,
    occurred_at                       timestamptz    NOT NULL,
    CONSTRAINT pk_order_payment_event PRIMARY KEY (id),
    CONSTRAINT uq_order_payment_event__tenant UNIQUE (store_id, id),
    CONSTRAINT fk_order_payment_event__order FOREIGN KEY (store_id, order_id) REFERENCES customer_order (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_order_payment_event__kind CHECK (kind IN ('CUSTOMER_REPORT', 'VERIFIED', 'EVIDENCE_REJECTED', 'MISMATCH',
        'MISMATCH_CANCELLED', 'RECONCILIATION_STARTED', 'RECONCILIATION_ESCALATED', 'PAYMENT_EXPIRED', 'LATE_PAYMENT',
        'CASH_COLLECTED')),
    CONSTRAINT ck_order_payment_event__currency CHECK (currency_received IS NULL OR currency_received IN ('USD', 'KHR')),
    CONSTRAINT ck_order_payment_event__amount CHECK (amount_received IS NULL OR amount_received >= 0),
    CONSTRAINT ck_order_payment_event__actor CHECK (actor_type IN ('CUSTOMER', 'SELLER', 'SYSTEM')
        AND (actor_type = 'SYSTEM') = (actor_id IS NULL))
);
CREATE INDEX ix_order_payment_event__order ON order_payment_event (store_id, order_id, occurred_at);
-- FR-PAY-013: references of verified payments, per store, for the duplicate warning.
CREATE INDEX ix_order_payment_event__verified_reference ON order_payment_event (store_id, transaction_reference)
    WHERE kind = 'VERIFIED' AND transaction_reference IS NOT NULL;

-- ---------------------------------------------------------------- refund_obligation

-- Money the seller owes the customer (FR-PAY-016, FR-PAY-028, FR-PAY-030, FR-FUL-018, FR-FUL-019). Created by this milestone so
-- no obligation is lost; settled by the refunds milestone (FR-RET-005). TeleCart holds no funds.
CREATE TABLE refund_obligation (
    id          uuid           NOT NULL,
    store_id    uuid           NOT NULL,
    order_id    uuid           NOT NULL,
    reason      varchar(24)    NOT NULL,
    currency    char(3)        NOT NULL,
    amount      numeric(14,2)  NOT NULL,
    status      varchar(12)    NOT NULL DEFAULT 'OPEN',
    created_by  uuid,
    created_at  timestamptz    NOT NULL,
    CONSTRAINT pk_refund_obligation PRIMARY KEY (id),
    CONSTRAINT uq_refund_obligation__tenant UNIQUE (store_id, id),
    -- One obligation per order and reason: a retried command cannot create a second one.
    CONSTRAINT uq_refund_obligation__order_reason UNIQUE (order_id, reason),
    CONSTRAINT fk_refund_obligation__order FOREIGN KEY (store_id, order_id) REFERENCES customer_order (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_refund_obligation__reason CHECK (reason IN ('LATE_PAYMENT', 'MISMATCH_CANCELLED', 'RETURNED_UNDELIVERED', 'UNCOLLECTED')),
    CONSTRAINT ck_refund_obligation__currency CHECK (currency IN ('USD', 'KHR')),
    CONSTRAINT ck_refund_obligation__amount CHECK (amount > 0),
    CONSTRAINT ck_refund_obligation__status CHECK (status IN ('OPEN', 'SETTLED'))
);
CREATE INDEX ix_refund_obligation__open ON refund_obligation (store_id, created_at) WHERE status = 'OPEN';

-- ---------------------------------------------------------------- customer messaging permission (RD-T01)

-- One row per customer identity. The destination is never stored from the client: it is the customer's validated
-- Telegram user (customer_identity.telegram_user_id). allows_write_seen_at records when validated launch data last
-- carried allows_write_to_pm = true (corroborating evidence; Telegram itself refuses delivery without permission).
CREATE TABLE customer_messaging_permission (
    customer_id          uuid           NOT NULL,
    status               varchar(12)    NOT NULL,
    allows_write_seen_at timestamptz,
    blocked_at           timestamptz,
    updated_at           timestamptz    NOT NULL,
    CONSTRAINT pk_customer_messaging_permission PRIMARY KEY (customer_id),
    CONSTRAINT fk_customer_messaging_permission__customer FOREIGN KEY (customer_id) REFERENCES customer_identity (id) ON DELETE CASCADE,
    CONSTRAINT ck_customer_messaging_permission__status CHECK (status IN ('NOT_ASKED', 'DECLINED', 'ALLOWED', 'TURNED_OFF', 'BLOCKED')),
    CONSTRAINT ck_customer_messaging_permission__blocked CHECK ((status = 'BLOCKED') = (blocked_at IS NOT NULL))
);

-- ---------------------------------------------------------------- order_quote: RD-T04 reminder at exactly 30 minutes

-- RD-T04 corrects RD-R01: a quote that leaves exactly 30 minutes gets a reminder due at once (remind_at = issued_at).
ALTER TABLE order_quote DROP CONSTRAINT ck_order_quote__remind;
ALTER TABLE order_quote ADD CONSTRAINT ck_order_quote__remind CHECK (
    remind_at IS NULL OR (remind_at >= issued_at AND remind_at = expires_at - interval '30 minutes'));

-- ---------------------------------------------------------------- settings

-- FR-PAY-007 default 30 minutes (no per-store value exists yet; the platform default applies to every store).
INSERT INTO platform_setting (key, value) VALUES ('payments.online_window_minutes', '{"value": 30}');
-- FR-PAY-016: reconciliation window 24 hours from the payment deadline.
INSERT INTO platform_setting (key, value) VALUES ('payments.reconciliation_window_hours', '{"value": 24}');

-- ---------------------------------------------------------------- row-level security and privileges

ALTER TABLE order_payment_instruction ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_payment_instruction FORCE ROW LEVEL SECURITY;
CREATE POLICY order_payment_instruction_tenant ON order_payment_instruction USING (store_id = current_store_id() OR is_platform_scope())
    WITH CHECK (store_id = current_store_id() OR is_platform_scope());

ALTER TABLE order_payment_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_payment_event FORCE ROW LEVEL SECURITY;
CREATE POLICY order_payment_event_tenant ON order_payment_event USING (store_id = current_store_id() OR is_platform_scope())
    WITH CHECK (store_id = current_store_id() OR is_platform_scope());

ALTER TABLE refund_obligation ENABLE ROW LEVEL SECURITY;
ALTER TABLE refund_obligation FORCE ROW LEVEL SECURITY;
CREATE POLICY refund_obligation_tenant ON refund_obligation USING (store_id = current_store_id() OR is_platform_scope())
    WITH CHECK (store_id = current_store_id() OR is_platform_scope());

-- Instructions and payment events are append-only for the application.
GRANT SELECT, INSERT ON order_payment_instruction, order_payment_event TO telecart_app;
GRANT SELECT, INSERT, UPDATE ON refund_obligation TO telecart_app;
-- Customer identity data is platform-level (like customer_identity, no RLS).
GRANT SELECT, INSERT, UPDATE ON customer_messaging_permission TO telecart_app;
