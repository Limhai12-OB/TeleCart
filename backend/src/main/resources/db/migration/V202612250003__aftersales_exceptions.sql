-- PROMPT-017: cancellation requests (SM-08), returns and inspection (SM-09, FR-INV-021, FR-INV-024), refund obligations
-- (SM-10), cash differences (OI-095), payment escalation and the maximum unverified stock hold (OI-097), missing stock
-- cancellation (FR-INV-023). Decisions: Checkpoint U (OI-094 to OI-098), RD-Q03 return period, RD-G02, RD-G04.
--
-- Nothing is deleted. Existing refund obligations keep their amounts; OPEN becomes REQUIRED (SM-10 initial state).
-- TeleCart holds no funds: refund rows record what the seller owes and what the seller reports having paid.

-- ---------------------------------------------------------------- customer_order
ALTER TABLE customer_order DROP CONSTRAINT ck_customer_order__end_reason;
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__end_reason CHECK (end_reason IS NULL OR end_reason IN (
    'CUSTOMER_CANCELLED', 'CONFIRMATION_DEADLINE_PASSED', 'SELLER_REJECTED', 'QUOTE_DECLINED', 'QUOTE_EXPIRED',
    'PAYMENT_EXPIRED', 'PAYMENT_MISMATCH_CANCELLED', 'RETURNED_UNDELIVERED', 'UNCOLLECTED',
    -- SM-08 Executed (FR-RET-004), FR-INV-023, OI-097 payment established after the stock hold was released.
    'CANCELLATION_APPROVED', 'MISSING_STOCK', 'PAYMENT_AFTER_STOCK_RELEASE'));

-- SM-05: a completed order keeps its completion when a return is refunded later (Verified / Cash collected → Refund pending →
-- Partially refunded / Refunded). The fulfillment and cash conditions of completion are unchanged.
ALTER TABLE customer_order DROP CONSTRAINT ck_customer_order__completion_guard;
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__completion_guard CHECK (status <> 'COMPLETED' OR (
    fulfillment_status IN ('DELIVERED', 'COLLECTED')
    AND payment_status IN ('VERIFIED', 'CASH_COLLECTED', 'REFUND_PENDING', 'PARTIALLY_REFUNDED', 'REFUNDED')
    AND (cash_received IS NULL OR cash_received = order_total)));

ALTER TABLE customer_order
    -- OI-097: payable_at + payments.max_unverified_hold_hours (48), fixed when the order becomes payable with an online method;
    -- never moved by reports, retries, seller actions, restarts or escalation.
    ADD COLUMN stock_hold_deadline timestamptz,
    -- OI-097: when the job released the reservations of an order whose payment was still unresolved at the hold deadline.
    ADD COLUMN stock_released_at   timestamptz;
UPDATE customer_order SET stock_hold_deadline = payable_at + interval '48 hours' WHERE payment_deadline IS NOT NULL;
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__hold_deadline CHECK (
    (payment_deadline IS NULL) = (stock_hold_deadline IS NULL)
    AND (stock_hold_deadline IS NULL OR stock_hold_deadline > payable_at));
ALTER TABLE customer_order ADD CONSTRAINT ck_customer_order__stock_released CHECK (
    stock_released_at IS NULL OR stock_hold_deadline IS NOT NULL);
CREATE INDEX ix_customer_order__hold_due ON customer_order (stock_hold_deadline)
    WHERE status = 'CONFIRMED' AND stock_released_at IS NULL AND payment_status IN (
        'AWAITING_PAYMENT', 'PENDING_VERIFICATION', 'VERIFICATION_FAILED', 'MISMATCH_RECONCILIATION',
        'RECONCILIATION_REQUIRED', 'RECONCILIATION_ESCALATED');

INSERT INTO platform_setting (key, value) VALUES ('payments.max_unverified_hold_hours', '{"value": 48}');
-- OI-096: fault-based delivery-fee deductions stay off until legal approval (OI-019, OI-021). The database also refuses any
-- deduction (refund_obligation.delivery_fee_deduction = 0) so a configuration change alone cannot enable it.
INSERT INTO platform_setting (key, value) VALUES ('refunds.delivery_fee_deductions_enabled', '{"value": false}');

-- ---------------------------------------------------------------- order_payment_event: cash differences (OI-095)
ALTER TABLE order_payment_event DROP CONSTRAINT ck_order_payment_event__kind;
ALTER TABLE order_payment_event ADD CONSTRAINT ck_order_payment_event__kind CHECK (kind IN ('CUSTOMER_REPORT', 'VERIFIED',
    'EVIDENCE_REJECTED', 'MISMATCH', 'MISMATCH_CANCELLED', 'RECONCILIATION_STARTED', 'RECONCILIATION_ESCALATED', 'PAYMENT_EXPIRED',
    'LATE_PAYMENT', 'CASH_COLLECTED',
    'CASH_ADDITIONAL_COLLECTED', 'CASH_EXCESS_RETURNED', 'CASH_EXCESS_OWED', 'CASH_CORRECTED', 'CASH_CUSTOMER_REFUSED',
    'STOCK_HOLD_RELEASED'));
-- CASH_CORRECTED: the amount recorded before the correction (the corrected amount is amount_received). Never overwritten.
ALTER TABLE order_payment_event ADD COLUMN previous_amount numeric(14,2);
ALTER TABLE order_payment_event ADD CONSTRAINT ck_order_payment_event__correction CHECK (
    (kind = 'CASH_CORRECTED') = (previous_amount IS NOT NULL) AND (previous_amount IS NULL OR previous_amount >= 0));

-- ---------------------------------------------------------------- cancellation_request (SM-08)
CREATE TABLE cancellation_request (
    id            uuid          NOT NULL,
    store_id      uuid          NOT NULL,
    order_id      uuid          NOT NULL,
    customer_id   uuid          NOT NULL,
    -- APPROVED is transient (approval and execution are one transaction, SM-08); it appears in history only.
    status        varchar(20)   NOT NULL DEFAULT 'SUBMITTED',
    reason_code   varchar(24)   NOT NULL,
    note          text,
    decision_note text,
    decided_by    uuid,
    decided_at    timestamptz,
    created_at    timestamptz   NOT NULL,
    CONSTRAINT pk_cancellation_request PRIMARY KEY (id),
    CONSTRAINT uq_cancellation_request__tenant UNIQUE (store_id, id),
    CONSTRAINT fk_cancellation_request__order FOREIGN KEY (store_id, order_id) REFERENCES customer_order (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_cancellation_request__status CHECK (status IN ('SUBMITTED', 'DECLINED', 'EXECUTED', 'WITHDRAWN_BY_SYSTEM')),
    CONSTRAINT ck_cancellation_request__reason CHECK (reason_code IN ('CHANGED_MIND', 'ORDERED_BY_MISTAKE', 'FOUND_ELSEWHERE', 'OTHER')),
    CONSTRAINT ck_cancellation_request__decided CHECK ((status = 'SUBMITTED') = (decided_at IS NULL)),
    -- A decline always carries the seller's reason (FR-RET-003).
    CONSTRAINT ck_cancellation_request__decline_note CHECK (status <> 'DECLINED' OR decision_note IS NOT NULL)
);
-- FR-RET-002: only one open request per order.
CREATE UNIQUE INDEX uq_cancellation_request__open ON cancellation_request (order_id) WHERE status = 'SUBMITTED';
CREATE INDEX ix_cancellation_request__store ON cancellation_request (store_id, created_at DESC);

-- ---------------------------------------------------------------- return_request (SM-09)
CREATE TABLE return_request (
    id                   uuid          NOT NULL,
    store_id             uuid          NOT NULL,
    order_id             uuid          NOT NULL,
    customer_id          uuid          NOT NULL,
    -- RETURN for a refund; EXCHANGE only under an "Exchanges within 7 days" policy version (settlement pending OI-100).
    kind                 varchar(12)   NOT NULL,
    status               varchar(16)   NOT NULL DEFAULT 'REQUESTED',
    reason_code          varchar(24)   NOT NULL,
    -- VOLUNTARY (the store's return preference) or STANDARD_RULES (faulty, wrong or not as described; always available).
    basis                varchar(16)   NOT NULL,
    note                 text,
    -- Immutable snapshot: the policy version stored with the order and the deadline computed from the server-recorded
    -- completion time (RD-Q03). A later policy change never alters either.
    policy_version_id    uuid          NOT NULL,
    return_preference    varchar(24),
    eligible_until       timestamptz   NOT NULL,
    decision_note        text,
    decided_by           uuid,
    decided_at           timestamptz,
    received_at          timestamptz,
    inspected_at         timestamptz,
    resolved_at          timestamptz,
    resolution           varchar(20),
    refund_obligation_id uuid,
    version              bigint        NOT NULL DEFAULT 0,
    created_at           timestamptz   NOT NULL,
    CONSTRAINT pk_return_request PRIMARY KEY (id),
    CONSTRAINT uq_return_request__tenant UNIQUE (store_id, id),
    CONSTRAINT fk_return_request__order FOREIGN KEY (store_id, order_id) REFERENCES customer_order (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_return_request__policy FOREIGN KEY (store_id, policy_version_id) REFERENCES store_policy_version (store_id, id)
        ON DELETE RESTRICT,
    CONSTRAINT ck_return_request__kind CHECK (kind IN ('RETURN', 'EXCHANGE')),
    CONSTRAINT ck_return_request__status CHECK (status IN ('REQUESTED', 'APPROVED', 'DECLINED', 'GOODS_RECEIVED', 'INSPECTED', 'RESOLVED')),
    CONSTRAINT ck_return_request__reason CHECK (reason_code IN ('CHANGED_MIND', 'DEFECTIVE', 'WRONG_ITEM', 'NOT_AS_DESCRIBED', 'MISSING_PARTS')),
    CONSTRAINT ck_return_request__basis CHECK (basis IN ('VOLUNTARY', 'STANDARD_RULES')
        AND (basis = 'VOLUNTARY') = (reason_code = 'CHANGED_MIND')),
    CONSTRAINT ck_return_request__decline_note CHECK (status <> 'DECLINED' OR decision_note IS NOT NULL),
    CONSTRAINT ck_return_request__received CHECK ((status IN ('GOODS_RECEIVED', 'INSPECTED', 'RESOLVED')) = (received_at IS NOT NULL)),
    CONSTRAINT ck_return_request__inspected CHECK ((status IN ('INSPECTED', 'RESOLVED')) = (inspected_at IS NOT NULL)),
    CONSTRAINT ck_return_request__resolved CHECK ((status = 'RESOLVED') = (resolved_at IS NOT NULL)
        AND (status = 'RESOLVED') = (resolution IS NOT NULL)),
    CONSTRAINT ck_return_request__resolution CHECK (resolution IS NULL OR resolution IN ('REFUND', 'NO_PAYMENT_RECEIVED', 'NOTHING_RECEIVED'))
);
-- One open return per order at a time (duplicate submissions cannot race past the quantity check).
-- An exchange stops at INSPECTED until its settlement is decided (OI-100); it must not block later return claims.
CREATE UNIQUE INDEX uq_return_request__open ON return_request (order_id)
    WHERE status IN ('REQUESTED', 'APPROVED', 'GOODS_RECEIVED') OR (status = 'INSPECTED' AND kind = 'RETURN');
CREATE INDEX ix_return_request__store ON return_request (store_id, created_at DESC);

CREATE TABLE return_request_line (
    id                     uuid     NOT NULL,
    store_id               uuid     NOT NULL,
    return_id              uuid     NOT NULL,
    order_line_id          uuid     NOT NULL,
    quantity               integer  NOT NULL,
    received_quantity      integer,
    sellable_quantity      integer,
    not_sellable_quantity  integer,
    CONSTRAINT pk_return_request_line PRIMARY KEY (id),
    CONSTRAINT uq_return_request_line__line UNIQUE (return_id, order_line_id),
    CONSTRAINT fk_return_request_line__return FOREIGN KEY (store_id, return_id) REFERENCES return_request (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_return_request_line__order_line FOREIGN KEY (store_id, order_line_id) REFERENCES order_line (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_return_request_line__quantity CHECK (quantity > 0),
    CONSTRAINT ck_return_request_line__received CHECK (received_quantity IS NULL OR (received_quantity >= 0 AND received_quantity <= quantity)),
    -- Inspection is recorded once, for exactly the units received (FR-RET-011); nothing restocks before it.
    CONSTRAINT ck_return_request_line__inspection CHECK ((sellable_quantity IS NULL) = (not_sellable_quantity IS NULL)
        AND (sellable_quantity IS NULL OR (received_quantity IS NOT NULL AND sellable_quantity >= 0 AND not_sellable_quantity >= 0
             AND sellable_quantity + not_sellable_quantity = received_quantity)))
);

-- ---------------------------------------------------------------- undelivered goods inspection (FR-FUL-018, FR-INV-021, FR-INV-024)
CREATE TABLE undelivered_goods_inspection (
    id                     uuid         NOT NULL,
    store_id               uuid         NOT NULL,
    order_id               uuid         NOT NULL,
    order_line_id          uuid         NOT NULL,
    sellable_quantity      integer      NOT NULL,
    not_sellable_quantity  integer      NOT NULL,
    inspected_by           uuid         NOT NULL,
    inspected_at           timestamptz  NOT NULL,
    CONSTRAINT pk_undelivered_goods_inspection PRIMARY KEY (id),
    -- Once per order line: a repeated inspection can never restock twice.
    CONSTRAINT uq_undelivered_goods_inspection__line UNIQUE (order_line_id),
    CONSTRAINT fk_undelivered_goods_inspection__order FOREIGN KEY (store_id, order_id) REFERENCES customer_order (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_undelivered_goods_inspection__line FOREIGN KEY (store_id, order_line_id) REFERENCES order_line (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_undelivered_goods_inspection__quantities CHECK (sellable_quantity >= 0 AND not_sellable_quantity >= 0
        AND sellable_quantity + not_sellable_quantity > 0)
);

-- A sellable-return movement is recorded once per return line or inspected undelivered line.
ALTER TABLE inventory_movement ADD COLUMN source_line_id uuid;
CREATE UNIQUE INDEX uq_inventory_movement__sellable_return ON inventory_movement (source_line_id)
    WHERE type = 'SELLABLE_RETURN' AND source_line_id IS NOT NULL;

-- ---------------------------------------------------------------- refund_obligation (SM-10)
DROP INDEX ix_refund_obligation__open;
ALTER TABLE refund_obligation DROP CONSTRAINT uq_refund_obligation__order_reason;
ALTER TABLE refund_obligation DROP CONSTRAINT ck_refund_obligation__status;
ALTER TABLE refund_obligation ALTER COLUMN status DROP DEFAULT;
UPDATE refund_obligation SET status = 'REQUIRED' WHERE status = 'OPEN';
UPDATE refund_obligation SET status = 'COMPLETED' WHERE status = 'SETTLED';
ALTER TABLE refund_obligation ALTER COLUMN status TYPE varchar(16);
ALTER TABLE refund_obligation ALTER COLUMN status SET DEFAULT 'REQUIRED';
ALTER TABLE refund_obligation ADD CONSTRAINT ck_refund_obligation__status CHECK (status IN (
    'REQUIRED', 'ACKNOWLEDGED', 'INITIATED', 'COMPLETED', 'FAILED', 'DISPUTED', 'ESCALATED', 'CLOSED'));
ALTER TABLE refund_obligation DROP CONSTRAINT ck_refund_obligation__reason;
ALTER TABLE refund_obligation ALTER COLUMN reason TYPE varchar(32);
ALTER TABLE refund_obligation ADD CONSTRAINT ck_refund_obligation__reason CHECK (reason IN ('LATE_PAYMENT', 'MISMATCH_CANCELLED',
    'RETURNED_UNDELIVERED', 'UNCOLLECTED', 'CANCELLATION', 'MISSING_STOCK', 'RETURN', 'CASH_EXCESS', 'PAYMENT_AFTER_STOCK_RELEASE'));
-- Several returns of one order each create their own obligation; other reasons stay one per order.
ALTER TABLE refund_obligation ADD COLUMN source_id uuid;
CREATE UNIQUE INDEX uq_refund_obligation__order_reason_source ON refund_obligation (order_id, reason,
    COALESCE(source_id, '00000000-0000-0000-0000-000000000000'::uuid));
-- RETURN: the return request; CASH_EXCESS: the CASH_EXCESS_OWED payment event (an excess can reappear after a correction).
ALTER TABLE refund_obligation ADD CONSTRAINT ck_refund_obligation__source CHECK ((reason IN ('RETURN', 'CASH_EXCESS')) = (source_id IS NOT NULL));
CREATE INDEX ix_refund_obligation__open ON refund_obligation (store_id, created_at) WHERE status NOT IN ('CLOSED');

ALTER TABLE refund_obligation
    -- Breakdown (FR-RET-013); NULL for obligations created before PROMPT-017 (their amount stays as recorded).
    ADD COLUMN merchandise_amount      numeric(14,2),
    ADD COLUMN delivery_fee_amount     numeric(14,2),
    -- OI-096 fault attribution, recorded for audit; it never reduces the amount while deductions are not legally approved.
    ADD COLUMN fault                   varchar(16)    NOT NULL DEFAULT 'NOT_APPLICABLE',
    ADD COLUMN delivery_fee_deduction  numeric(14,2)  NOT NULL DEFAULT 0,
    -- FR-RET-019 provisional targets (OI-017): acknowledge within 24 h, initiate within 3 business days.
    ADD COLUMN acknowledge_due_at      timestamptz,
    ADD COLUMN initiate_due_at         timestamptz,
    ADD COLUMN acknowledged_at         timestamptz,
    ADD COLUMN initiated_at            timestamptz,
    ADD COLUMN failed_at               timestamptz,
    ADD COLUMN failure_note            text,
    -- The seller's own record of the refund made outside TeleCart; never a bank confirmation.
    ADD COLUMN refunded_amount         numeric(14,2),
    ADD COLUMN refund_method           varchar(16),
    ADD COLUMN refund_reference        varchar(64),
    ADD COLUMN refunded_on             date,
    ADD COLUMN completed_at            timestamptz,
    ADD COLUMN completed_by            uuid,
    ADD COLUMN disputed_at             timestamptz,
    ADD COLUMN dispute_reason          varchar(24),
    ADD COLUMN dispute_note            text,
    ADD COLUMN escalated_at            timestamptz,
    ADD COLUMN closed_at               timestamptz,
    ADD COLUMN closed_by_type          varchar(12),
    ADD COLUMN closure_note            text,
    ADD COLUMN version                 bigint         NOT NULL DEFAULT 0;
UPDATE refund_obligation SET acknowledge_due_at = created_at + interval '24 hours' WHERE acknowledge_due_at IS NULL;
ALTER TABLE refund_obligation ALTER COLUMN acknowledge_due_at SET NOT NULL;
-- FR-RET-019: 3 Monday-to-Friday days (Asia/Phnom_Penh, holidays not modeled, OI-101) after creation, as in the code.
UPDATE refund_obligation f SET initiate_due_at = (
    SELECT (d.day + ((f.created_at AT TIME ZONE 'Asia/Phnom_Penh')::time)) AT TIME ZONE 'Asia/Phnom_Penh'
      FROM (SELECT g::date AS day FROM generate_series((f.created_at AT TIME ZONE 'Asia/Phnom_Penh')::date + 1,
                                                        (f.created_at AT TIME ZONE 'Asia/Phnom_Penh')::date + 7, interval '1 day') g
             WHERE extract(isodow FROM g) < 6 ORDER BY g OFFSET 2 LIMIT 1) d)
 WHERE initiate_due_at IS NULL;
ALTER TABLE refund_obligation ADD CONSTRAINT ck_refund_obligation__breakdown CHECK ((merchandise_amount IS NULL) = (delivery_fee_amount IS NULL)
    AND (merchandise_amount IS NULL OR (merchandise_amount >= 0 AND delivery_fee_amount >= 0
         AND merchandise_amount + delivery_fee_amount = amount)));
ALTER TABLE refund_obligation ADD CONSTRAINT ck_refund_obligation__fault CHECK (fault IN ('SELLER', 'NOT_CUSTOMER', 'CUSTOMER', 'DISPUTED', 'NOT_APPLICABLE'));
-- OI-096: no delivery-fee deduction until legally approved policies exist; a later migration is required to lift this.
ALTER TABLE refund_obligation ADD CONSTRAINT ck_refund_obligation__no_deduction CHECK (delivery_fee_deduction = 0);
ALTER TABLE refund_obligation ADD CONSTRAINT ck_refund_obligation__method CHECK (refund_method IS NULL
    OR refund_method IN ('BANK_TRANSFER', 'KHQR', 'CASH', 'OTHER'));
-- FR-RET-013/014: the recorded refund is exactly the obligation (never more, never a silent shortfall); recorded once.
ALTER TABLE refund_obligation ADD CONSTRAINT ck_refund_obligation__completed CHECK (
    (status IN ('COMPLETED', 'DISPUTED', 'ESCALATED', 'CLOSED')) = (completed_at IS NOT NULL)
    AND (completed_at IS NULL) = (refunded_amount IS NULL)
    AND (refunded_amount IS NULL OR (refunded_amount = amount AND refund_method IS NOT NULL AND refunded_on IS NOT NULL)));
ALTER TABLE refund_obligation ADD CONSTRAINT ck_refund_obligation__disputed CHECK (
    (dispute_reason IS NULL) = (disputed_at IS NULL) AND (status <> 'DISPUTED' OR disputed_at IS NOT NULL));
ALTER TABLE refund_obligation ADD CONSTRAINT ck_refund_obligation__closed CHECK ((status = 'CLOSED') = (closed_at IS NOT NULL)
    AND (closed_by_type IS NULL OR closed_by_type IN ('CUSTOMER', 'SELLER', 'ADMIN', 'SYSTEM')));

-- ---------------------------------------------------------------- order_escalation (OI-097, FR-PAY-027, OI-095, FR-RET-020, OI-098)
-- Administrator queue of cases needing attention. An escalation never changes order, payment, stock or refund amounts by
-- itself; resolution is recorded, and resolving requires the underlying condition to be resolved.
CREATE TABLE order_escalation (
    id                       uuid          NOT NULL,
    store_id                 uuid          NOT NULL,
    order_id                 uuid          NOT NULL,
    kind                     varchar(32)   NOT NULL,
    status                   varchar(16)   NOT NULL DEFAULT 'OPEN',
    reason_code              varchar(48)   NOT NULL,
    refund_obligation_id     uuid,
    -- Snapshots when opened (the order row holds the live values).
    payable_at               timestamptz,
    payment_deadline         timestamptz,
    reconciliation_deadline  timestamptz,
    stock_hold_deadline      timestamptz,
    acknowledged_by          uuid,
    acknowledged_at          timestamptz,
    resolved_by              uuid,
    resolved_at              timestamptz,
    resolution_code          varchar(32),
    resolution_note          text,
    version                  bigint        NOT NULL DEFAULT 0,
    opened_at                timestamptz   NOT NULL,
    CONSTRAINT pk_order_escalation PRIMARY KEY (id),
    CONSTRAINT uq_order_escalation__tenant UNIQUE (store_id, id),
    CONSTRAINT fk_order_escalation__order FOREIGN KEY (store_id, order_id) REFERENCES customer_order (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_order_escalation__refund FOREIGN KEY (store_id, refund_obligation_id) REFERENCES refund_obligation (store_id, id)
        ON DELETE RESTRICT,
    CONSTRAINT ck_order_escalation__kind CHECK (kind IN ('PAYMENT_RECONCILIATION', 'PAYMENT_MISMATCH', 'CASH_DIFFERENCE',
        'REFUND_DISPUTE', 'REFUND_OVERDUE', 'SELLER_LOCKDOWN')),
    CONSTRAINT ck_order_escalation__status CHECK (status IN ('OPEN', 'ACKNOWLEDGED', 'RESOLVED')),
    CONSTRAINT ck_order_escalation__acknowledged CHECK ((acknowledged_at IS NULL) = (acknowledged_by IS NULL)),
    CONSTRAINT ck_order_escalation__resolved CHECK ((status = 'RESOLVED') = (resolved_at IS NOT NULL)
        AND (status = 'RESOLVED') = (resolution_code IS NOT NULL) AND (resolved_at IS NULL OR resolution_note IS NOT NULL))
);
CREATE UNIQUE INDEX uq_order_escalation__open ON order_escalation (order_id, kind, COALESCE(refund_obligation_id,
    '00000000-0000-0000-0000-000000000000'::uuid)) WHERE status <> 'RESOLVED';
CREATE INDEX ix_order_escalation__queue ON order_escalation (status, opened_at);

-- Append-only administrator notes on a case.
CREATE TABLE order_escalation_note (
    id             uuid          NOT NULL,
    store_id       uuid          NOT NULL,
    escalation_id  uuid          NOT NULL,
    admin_id       uuid          NOT NULL,
    action         varchar(16)   NOT NULL,
    note           text          NOT NULL,
    created_at     timestamptz   NOT NULL,
    CONSTRAINT pk_order_escalation_note PRIMARY KEY (id),
    CONSTRAINT fk_order_escalation_note__case FOREIGN KEY (store_id, escalation_id) REFERENCES order_escalation (store_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_order_escalation_note__action CHECK (action IN ('ACKNOWLEDGE', 'NOTE', 'RESOLVE', 'ESCALATE_REFUND', 'CLOSE_REFUND'))
);
CREATE INDEX ix_order_escalation_note__case ON order_escalation_note (escalation_id, created_at);

-- ---------------------------------------------------------------- row-level security and privileges
ALTER TABLE cancellation_request ENABLE ROW LEVEL SECURITY;
ALTER TABLE cancellation_request FORCE ROW LEVEL SECURITY;
CREATE POLICY cancellation_request_tenant ON cancellation_request USING (store_id = current_store_id() OR is_platform_scope())
    WITH CHECK (store_id = current_store_id() OR is_platform_scope());
ALTER TABLE return_request ENABLE ROW LEVEL SECURITY;
ALTER TABLE return_request FORCE ROW LEVEL SECURITY;
CREATE POLICY return_request_tenant ON return_request USING (store_id = current_store_id() OR is_platform_scope())
    WITH CHECK (store_id = current_store_id() OR is_platform_scope());
ALTER TABLE return_request_line ENABLE ROW LEVEL SECURITY;
ALTER TABLE return_request_line FORCE ROW LEVEL SECURITY;
CREATE POLICY return_request_line_tenant ON return_request_line USING (store_id = current_store_id() OR is_platform_scope())
    WITH CHECK (store_id = current_store_id() OR is_platform_scope());
ALTER TABLE undelivered_goods_inspection ENABLE ROW LEVEL SECURITY;
ALTER TABLE undelivered_goods_inspection FORCE ROW LEVEL SECURITY;
CREATE POLICY undelivered_goods_inspection_tenant ON undelivered_goods_inspection USING (store_id = current_store_id() OR is_platform_scope())
    WITH CHECK (store_id = current_store_id() OR is_platform_scope());
ALTER TABLE order_escalation ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_escalation FORCE ROW LEVEL SECURITY;
CREATE POLICY order_escalation_tenant ON order_escalation USING (store_id = current_store_id() OR is_platform_scope())
    WITH CHECK (store_id = current_store_id() OR is_platform_scope());
ALTER TABLE order_escalation_note ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_escalation_note FORCE ROW LEVEL SECURITY;
CREATE POLICY order_escalation_note_tenant ON order_escalation_note USING (store_id = current_store_id() OR is_platform_scope())
    WITH CHECK (store_id = current_store_id() OR is_platform_scope());

GRANT SELECT, INSERT, UPDATE ON cancellation_request, return_request, return_request_line, order_escalation TO telecart_app;
-- Inspections and administrator notes are append-only for the application.
GRANT SELECT, INSERT ON undelivered_goods_inspection, order_escalation_note TO telecart_app;
