package com.telecart.ordering;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.platform.calendar.BusinessCalendar;
import com.telecart.platform.config.PlatformSettings;
import com.telecart.platform.web.FieldValidationException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Refund obligations and their settlement records (SM-10; FR-RET-005, FR-RET-012 to FR-RET-014, FR-RET-019, FR-RET-020,
 * FR-RET-022; RD-U03). TeleCart never moves or holds money: an obligation records what the seller owes, and the completion
 * is the seller's own report of a refund made outside TeleCart (never a bank confirmation).
 *
 * <p>Every method runs in the caller's tenant transaction with the order row locked first and the refund row locked after it
 * (order → refund), so two completions, a completion and a dispute, or an administrator closure and a seller action
 * serialize; each update is also conditional on the expected refund state. Completion records exactly the obligation amount,
 * once: a second completion finds the refund no longer Initiated and is refused, so the refunded amount can never grow.
 *
 * <p>Entitlement guard: obligations against the order total (cancellation, missing stock, returns, uncollected, returned
 * undelivered) never add up to more than the order total. Obligations for money received separately (late payment, a
 * mismatch, a payment after the stock release, a cash excess) are the amount actually received and are not part of it.
 */
@Component
class OrderRefunds {

    /** Obligations that refund part of the order total (capped by it). */
    static final Set<String> CAPPED = Set.of("CANCELLATION", "MISSING_STOCK", "RETURN", "UNCOLLECTED", "RETURNED_UNDELIVERED",
            "EXCHANGE_DIFFERENCE");
    /**
     * SQL predicate (alias f) for obligations counted against the order total: a capped reason not replaced by an approved
     * correction, or a CORRECTED obligation that replaced a capped one (RD-V07).
     */
    static final String CAPPED_SQL = """
            ((f.reason IN ('CANCELLATION', 'MISSING_STOCK', 'RETURN', 'UNCOLLECTED', 'RETURNED_UNDELIVERED', 'EXCHANGE_DIFFERENCE')
              AND f.corrected_by_correction_id IS NULL)
             OR (f.reason = 'CORRECTED' AND f.corrected_by_correction_id IS NULL
                 AND EXISTS (SELECT 1 FROM refund_obligation x WHERE x.store_id = f.store_id
                   AND x.corrected_by_correction_id = f.source_id
                   AND x.reason IN ('CANCELLATION', 'MISSING_STOCK', 'RETURN', 'UNCOLLECTED', 'RETURNED_UNDELIVERED', 'EXCHANGE_DIFFERENCE'))))
            """;
    static final Set<String> METHODS = Set.of("BANK_TRANSFER", "KHQR", "CASH", "OTHER");
    static final Set<String> DISPUTE_REASONS = Set.of("NOT_RECEIVED", "WRONG_AMOUNT", "OTHER");
    static final String DEDUCTIONS_SETTING = "refunds.delivery_fee_deductions_enabled";
    static final Duration ACKNOWLEDGE_TARGET = Duration.ofHours(24);
    static final int INITIATE_BUSINESS_DAYS = 3;

    /** The breakdown of an obligation (FR-RET-013): merchandise plus delivery fee equals the amount. */
    record Breakdown(BigDecimal merchandise, BigDecimal deliveryFee) {
    }

    private final JdbcClient jdbc;
    private final OrderJournal journal;
    private final AuditRecorder audit;
    private final PlatformSettings settings;
    private final OrderEscalations escalations;
    private final OrderRecords records;
    private final BusinessCalendar calendar;

    OrderRefunds(JdbcClient jdbc, OrderJournal journal, AuditRecorder audit, PlatformSettings settings,
                 OrderEscalations escalations, OrderRecords records, BusinessCalendar calendar) {
        this.calendar = calendar;
        this.jdbc = jdbc;
        this.journal = journal;
        this.audit = audit;
        this.settings = settings;
        this.escalations = escalations;
        this.records = records;
    }

    // ================================================================ creation

    /**
     * Records an obligation (status Required) with its provisional targets. {@code breakdown} may be null when the amount is not
     * a split of the order (money received separately). The delivery-fee deduction is always zero (RD-U03, OI-096).
     */
    UUID create(OrderRecords.Row o, String reason, UUID sourceId, String currency, BigDecimal amount, Breakdown breakdown, String fault,
                String actorType, UUID actorId, Instant now) {
        if (amount == null || amount.signum() <= 0) {
            throw new IllegalArgumentException("amount");
        }
        if (CAPPED.contains(reason) && currency.equals(o.currency())) {
            BigDecimal already = jdbc.sql("SELECT COALESCE(sum(f.amount), 0) FROM refund_obligation f"
                    + " WHERE f.store_id = :s AND f.order_id = :o AND f.currency = :c AND " + CAPPED_SQL)
                    .param("s", o.storeId()).param("o", o.id()).param("c", currency).query(BigDecimal.class).single();
            if (already.add(amount).compareTo(o.orderTotal()) > 0) {
                throw OrderErrors.refundExceedsRefundable();
            }
        }
        BigDecimal fee = breakdown == null ? null : breakdown.deliveryFee();
        BigDecimal deduction = deliveryFeeDeduction(settings.flag(DEDUCTIONS_SETTING), fault, false, fee);
        UUID id = journal.newId();
        // RD-V06: 3 business days (weekends and configured public holidays excluded), persisted with the calendar version.
        BusinessCalendar.Deadline due = calendar.addBusinessDays(now, INITIATE_BUSINESS_DAYS);
        jdbc.sql("""
                INSERT INTO refund_obligation (id, store_id, order_id, reason, currency, amount, status, created_by, created_at, source_id,
                    merchandise_amount, delivery_fee_amount, fault, delivery_fee_deduction, acknowledge_due_at, initiate_due_at,
                    initiate_calendar_version)
                VALUES (:id, :s, :o, :r, :c, :a, 'REQUIRED', :by, :now, :src, :m, :fee, :fault, :ded, :ack, :init, :cv)
                """).param("id", id).param("s", o.storeId()).param("o", o.id()).param("r", reason).param("c", currency).param("a", amount)
                .param("by", "SYSTEM".equals(actorType) ? null : actorId).param("now", Timestamp.from(now)).param("src", sourceId)
                .param("m", breakdown == null ? null : breakdown.merchandise()).param("fee", fee).param("fault", fault).param("ded", deduction)
                .param("ack", Timestamp.from(now.plus(ACKNOWLEDGE_TARGET))).param("init", Timestamp.from(due.at()))
                .param("cv", due.calendarVersion()).update();
        journal.history(o.storeId(), o.id(), "REFUND", null, "REQUIRED", actorType, "SYSTEM".equals(actorType) ? null : actorId, reason, null, now);
        audit.record(new AuditEntry(actor(actorType), "SYSTEM".equals(actorType) ? null : actorId, o.storeId(), "refund.obligation_created",
                "refund_obligation", id.toString(), AuditEntry.Outcome.SUCCESS, reason, Map.of("reference", o.reference(), "amount",
                amount.toPlainString(), "currency", currency, "fault", fault)));
        return id;
    }

    /** Full-order breakdown: merchandise = total − fee, fee = the order's delivery fee. */
    static Breakdown wholeOrder(OrderRecords.Row o) {
        BigDecimal fee = o.deliveryFee() == null ? BigDecimal.ZERO.setScale(2) : o.deliveryFee();
        return new Breakdown(o.orderTotal().subtract(fee), fee);
    }

    /**
     * RD-U03 (OI-096): a delivery-fee deduction would need deductions enabled by the platform AND customer fault confirmed by
     * an administrator; no confirmation path exists, so the result is zero. Even a non-zero result is refused by the database
     * (ck_refund_obligation__no_deduction) until a reviewed migration lifts it.
     */
    static BigDecimal deliveryFeeDeduction(boolean enabled, String fault, boolean adminConfirmedCustomerFault, BigDecimal fee) {
        if (!enabled || !"CUSTOMER".equals(fault) || !adminConfirmedCustomerFault || fee == null) {
            return BigDecimal.ZERO.setScale(2);
        }
        return fee;
    }

    /** FR-RET-019 without holidays (Monday to Friday, Asia/Phnom_Penh) after creation. */
    static Instant initiateDue(Instant created) {
        return initiateDue(created, Set.of());
    }

    /** RD-V06: 3 business days after creation, Monday to Friday, excluding {@code holidays} (Asia/Phnom_Penh dates). */
    static Instant initiateDue(Instant created, Set<LocalDate> holidays) {
        return BusinessCalendar.addBusinessDays(created, INITIATE_BUSINESS_DAYS, holidays);
    }

    // ================================================================ seller

    /** advanceRefund: ACKNOWLEDGE, INITIATE, RECORD_FAILURE (note required) or RETRY (SM-10). */
    void progress(OrderRecords.Row o, AftersalesRecords.RefundRow f, UUID sellerId, String action, String rawNote) {
        if (action == null || !Set.of("ACKNOWLEDGE", "INITIATE", "RECORD_FAILURE", "RETRY").contains(action)) {
            throw new FieldValidationException("action", "VALIDATION_FAILED", "Choose an action from the list.");
        }
        String note = OrderSettlement.note(rawNote, "note", "RECORD_FAILURE".equals(action));
        Instant now = journal.now();
        String from = f.status();
        String to;
        String set;
        switch (action) {
            case "ACKNOWLEDGE" -> {
                require(f, "REQUIRED");
                to = "ACKNOWLEDGED";
                set = "acknowledged_at = :now";
            }
            case "INITIATE" -> {
                require(f, "REQUIRED", "ACKNOWLEDGED");
                requireNoPendingCorrection(f);
                to = "INITIATED";
                set = "initiated_at = :now, acknowledged_at = COALESCE(acknowledged_at, :now)";
            }
            case "RECORD_FAILURE" -> {
                require(f, "INITIATED");
                to = "FAILED";
                set = "failed_at = :now, failure_note = :note";
            }
            default -> {
                require(f, "FAILED");
                to = "INITIATED";
                set = "initiated_at = :now";
            }
        }
        update(o, f, from, to, set, Map.of("now", Timestamp.from(now), "note", note == null ? "" : note));
        journal.history(o.storeId(), o.id(), "REFUND", from, to, "SELLER", sellerId, action, note, now);
        journal.bumpVersion(o.storeId(), o.id());
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), "refund." + action.toLowerCase(), "refund_obligation",
                f.id().toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("reference", o.reference(), "from", from, "to", to)));
    }

    /**
     * recordRefundCompletion (FR-RET-013, FR-RET-014): Initiated → Completed with exactly the obligation amount, the method,
     * the date (not in the future, Cambodia date) and an optional reference. The payment then becomes Refunded or Partially
     * refunded once no obligation of the order is still outstanding.
     */
    void complete(OrderRecords.Row o, AftersalesRecords.RefundRow f, UUID sellerId, AftersalesViews.RefundCompletion body) {
        BigDecimal amount = OrderSettlement.amount(body.amount(), f.currency(), "amount");
        String method = body.method();
        if (method == null || !METHODS.contains(method)) {
            throw new FieldValidationException("method", "VALIDATION_FAILED", "Choose how you refunded the customer.");
        }
        LocalDate refundedOn = refundedOn(body.refundedOn());
        String reference = OrderSettlement.reference(body.reference(), "reference");
        String note = OrderSettlement.note(body.note(), "note", false);
        require(f, "INITIATED");
        requireNoPendingCorrection(f);
        int cmp = amount.compareTo(f.amount());
        if (cmp > 0) {
            throw OrderErrors.refundExceedsRefundable();
        }
        if (cmp < 0) {
            throw OrderErrors.refundAmountMismatch();
        }
        Instant now = journal.now();
        int updated = jdbc.sql("""
                UPDATE refund_obligation SET status = 'COMPLETED', refunded_amount = :a, refund_method = :m, refund_reference = :ref,
                       refunded_on = :on, completed_at = :now, completed_by = :by, version = version + 1
                 WHERE store_id = :s AND id = :id AND status = 'INITIATED' AND refunded_amount IS NULL
                """).param("a", amount).param("m", method).param("ref", reference).param("on", refundedOn).param("now", Timestamp.from(now))
                .param("by", sellerId).param("s", o.storeId()).param("id", f.id()).update();
        requireOne(updated, f);
        journal.history(o.storeId(), o.id(), "REFUND", "INITIATED", "COMPLETED", "SELLER", sellerId, method, note, now);
        journal.bumpVersion(o.storeId(), o.id());
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), "refund.completed", "refund_obligation", f.id().toString(),
                AuditEntry.Outcome.SUCCESS, null, Map.of("reference", o.reference(), "amount", amount.toPlainString(), "currency", f.currency(),
                "method", method, "withReference", reference != null, "sellerReported", true)));
        journal.customerNotice(o.storeId(), o.id(), "REFUND_RECORDED", Map.of());
        settlePayment(o.storeId(), o.id(), "SELLER", sellerId);
    }

    /** resolveRefundDispute: the seller closes a disputed refund with a note (SM-10); its open case is resolved. */
    void resolveDispute(OrderRecords.Row o, AftersalesRecords.RefundRow f, UUID sellerId, String rawNote) {
        String note = OrderSettlement.note(rawNote, "note", true);
        require(f, "DISPUTED");
        close(o, f, "DISPUTED", "SELLER", sellerId, note);
        escalations.resolveRefundDispute(o.storeId(), f.id(), sellerId, note);
    }

    // ================================================================ customer

    /** acknowledgeRefund: Completed → Closed by the customer. */
    void acknowledge(OrderRecords.Row o, AftersalesRecords.RefundRow f) {
        require(f, "COMPLETED");
        close(o, f, "COMPLETED", "CUSTOMER", o.customerId(), null);
    }

    /** disputeRefund: Completed → Disputed; an administrator case (REFUND_DISPUTE) opens and the seller is told. */
    void dispute(OrderRecords.Row o, AftersalesRecords.RefundRow f, String reason, String rawNote) {
        if (reason == null || !DISPUTE_REASONS.contains(reason)) {
            throw new FieldValidationException("reasonCode", "VALIDATION_FAILED", "Choose a reason from the list.");
        }
        String note = OrderSettlement.note(rawNote, "note", "OTHER".equals(reason));
        require(f, "COMPLETED");
        Instant now = journal.now();
        Map<String, Object> p = new HashMap<>();
        p.put("now", Timestamp.from(now));
        p.put("reason", reason);
        p.put("note", note);
        update(o, f, "COMPLETED", "DISPUTED", "disputed_at = :now, dispute_reason = :reason, dispute_note = :note", p);
        journal.history(o.storeId(), o.id(), "REFUND", "COMPLETED", "DISPUTED", "CUSTOMER", o.customerId(), reason, null, now);
        journal.bumpVersion(o.storeId(), o.id());
        escalations.open(o, "REFUND_DISPUTE", reason, f.id(), AuditEntry.ActorType.CUSTOMER, o.customerId());
        audit.record(new AuditEntry(AuditEntry.ActorType.CUSTOMER, o.customerId(), o.storeId(), "refund.disputed", "refund_obligation",
                f.id().toString(), AuditEntry.Outcome.SUCCESS, reason, Map.of("reference", o.reference())));
        journal.event("ordering.refund.disputed", o.storeId(), o.id(), Map.of());
    }

    // ================================================================ administrator (through a REFUND_DISPUTE case)

    void adminEscalate(OrderRecords.Row o, AftersalesRecords.RefundRow f, UUID adminId, String note) {
        require(f, "DISPUTED");
        Instant now = journal.now();
        update(o, f, "DISPUTED", "ESCALATED", "escalated_at = :now", Map.of("now", Timestamp.from(now)));
        journal.history(o.storeId(), o.id(), "REFUND", "DISPUTED", "ESCALATED", "ADMIN", adminId, "ADMIN_ESCALATED", note, now);
        journal.bumpVersion(o.storeId(), o.id());
    }

    void adminClose(OrderRecords.Row o, AftersalesRecords.RefundRow f, UUID adminId, String note) {
        require(f, "DISPUTED", "ESCALATED");
        close(o, f, f.status(), "ADMIN", adminId, note);
    }

    // ================================================================ administrator (through a FINANCIAL_CORRECTION case, RD-V07)

    /**
     * Applies an approved reduction: the obligation is closed by the administrator with a CORRECTED closure that points to the
     * correction, and a CORRECTED obligation for the proposed amount (when above zero, no breakdown) replaces it. The payment
     * status then settles as usual. The caller holds the order, correction and refund locks and has revalidated.
     */
    UUID applyCorrection(OrderRecords.Row o, AftersalesRecords.RefundRow f, UUID correctionId, BigDecimal proposed, UUID adminId, String note) {
        Instant now = journal.now();
        Map<String, Object> p = new HashMap<>();
        p.put("now", Timestamp.from(now));
        p.put("by", "ADMIN");
        p.put("note", note);
        p.put("cid", correctionId);
        update(o, f, f.status(), "CLOSED", "closed_at = :now, closed_by_type = :by, closure_note = :note, corrected_by_correction_id = :cid", p);
        journal.history(o.storeId(), o.id(), "REFUND", f.status(), "CLOSED", "ADMIN", adminId, "CORRECTED", note, now);
        audit.record(new AuditEntry(AuditEntry.ActorType.ADMIN, adminId, o.storeId(), "refund.corrected", "refund_obligation", f.id().toString(),
                AuditEntry.Outcome.SUCCESS, null, Map.of("reference", o.reference(), "previous", f.amount().toPlainString(), "current",
                proposed.toPlainString(), "currency", f.currency(), "correctionId", correctionId.toString())));
        UUID replacement = null;
        if (proposed.signum() > 0) {
            replacement = create(o, "CORRECTED", correctionId, f.currency(), proposed, null, f.fault(), "ADMIN", adminId, now);
        }
        journal.bumpVersion(o.storeId(), o.id());
        settlePayment(o.storeId(), o.id(), "ADMIN", adminId);
        return replacement;
    }

    // ================================================================ shared

    /** RD-V07: a refund with a pending reduction cannot be initiated or completed. */
    private void requireNoPendingCorrection(AftersalesRecords.RefundRow f) {
        boolean pending = jdbc.sql("""
                SELECT EXISTS (SELECT 1 FROM financial_correction WHERE refund_obligation_id = :f AND status = 'PENDING')
                """).param("f", f.id()).query(Boolean.class).single();
        if (pending) {
            throw OrderErrors.correctionPending();
        }
    }

    private void close(OrderRecords.Row o, AftersalesRecords.RefundRow f, String from, String by, UUID actorId, String note) {
        Instant now = journal.now();
        Map<String, Object> p = new HashMap<>();
        p.put("now", Timestamp.from(now));
        p.put("by", by);
        p.put("note", note);
        update(o, f, from, "CLOSED", "closed_at = :now, closed_by_type = :by, closure_note = :note", p);
        journal.history(o.storeId(), o.id(), "REFUND", from, "CLOSED", by, actorId, "CLOSED_BY_" + by, note, now);
        journal.bumpVersion(o.storeId(), o.id());
        audit.record(new AuditEntry(actor(by), actorId, o.storeId(), "refund.closed", "refund_obligation", f.id().toString(),
                AuditEntry.Outcome.SUCCESS, by, Map.of("reference", o.reference(), "from", from)));
        settlePayment(o.storeId(), o.id(), by, actorId);
    }

    /**
     * SM-05 Refund pending → Refunded or Partially refunded, once no obligation of the order is outstanding (Required,
     * Acknowledged, Initiated, Failed). An ended order was refunded in full (its obligations are the money received); a
     * completed order is Refunded only when the refunded share of the order total reaches the total.
     */
    void settlePayment(UUID storeId, UUID orderId, String actorType, UUID actorId) {
        OrderRecords.Row r = records.byId(storeId, orderId, false).orElseThrow();
        if (!"REFUND_PENDING".equals(r.paymentStatus())) {
            return;
        }
        // Uncapped aggregates over every obligation of the order (no list limit).
        boolean outstanding = jdbc.sql("""
                SELECT EXISTS (SELECT 1 FROM refund_obligation WHERE store_id = :s AND order_id = :o
                                  AND status IN ('REQUIRED', 'ACKNOWLEDGED', 'INITIATED', 'FAILED'))
                """).param("s", storeId).param("o", orderId).query(Boolean.class).single();
        if (outstanding) {
            return;
        }
        String to = "REFUNDED";
        if ("COMPLETED".equals(r.status())) {
            BigDecimal refunded = jdbc.sql("SELECT COALESCE(sum(f.refunded_amount), 0) FROM refund_obligation f"
                    + " WHERE f.store_id = :s AND f.order_id = :o AND f.currency = :c AND f.refunded_amount IS NOT NULL AND " + CAPPED_SQL)
                    .param("s", storeId).param("o", orderId).param("c", r.currency()).query(BigDecimal.class).single();
            to = refunded.compareTo(r.orderTotal()) >= 0 ? "REFUNDED" : "PARTIALLY_REFUNDED";
        }
        int updated = jdbc.sql("""
                UPDATE customer_order SET payment_status = :to, version = version + 1
                 WHERE store_id = :s AND id = :id AND payment_status = 'REFUND_PENDING'
                """).param("to", to).param("s", storeId).param("id", orderId).update();
        if (updated != 1) {
            throw new IllegalStateException("Order " + orderId + " changed concurrently");
        }
        journal.history(storeId, orderId, "PAYMENT", "REFUND_PENDING", to, actorType, "SYSTEM".equals(actorType) ? null : actorId, "REFUNDS_RECORDED",
                null, journal.now());
    }

    private void update(OrderRecords.Row o, AftersalesRecords.RefundRow f, String from, String to, String set, Map<String, Object> params) {
        var spec = jdbc.sql("UPDATE refund_obligation SET status = :to, " + set + ", version = version + 1"
                + " WHERE store_id = :s AND order_id = :o AND id = :id AND status = :from").param("to", to).param("s", o.storeId())
                .param("o", o.id()).param("id", f.id()).param("from", from);
        for (Map.Entry<String, Object> e : params.entrySet()) {
            spec = spec.param(e.getKey(), e.getValue());
        }
        requireOne(spec.update(), f);
    }

    private static void require(AftersalesRecords.RefundRow f, String... states) {
        if (!List.of(states).contains(f.status())) {
            throw OrderErrors.invalidTransition(f.status());
        }
    }

    private static void requireOne(int updated, AftersalesRecords.RefundRow f) {
        if (updated != 1) {
            throw new IllegalStateException("Refund " + f.id() + " changed concurrently");
        }
    }

    private LocalDate refundedOn(String raw) {
        LocalDate date;
        try {
            date = raw == null ? null : LocalDate.parse(raw);
        } catch (DateTimeParseException e) {
            date = null;
        }
        if (date == null) {
            throw new FieldValidationException("refundedOn", "VALIDATION_FAILED", "Enter the date of the refund.");
        }
        if (date.isAfter(journal.now().atZone(AftersalesRecords.CAMBODIA).toLocalDate())) {
            throw new FieldValidationException("refundedOn", "VALIDATION_FAILED", "The refund date cannot be in the future.");
        }
        return date;
    }

    private static AuditEntry.ActorType actor(String type) {
        return switch (type) {
            case "SELLER" -> AuditEntry.ActorType.SELLER;
            case "CUSTOMER" -> AuditEntry.ActorType.CUSTOMER;
            case "ADMIN" -> AuditEntry.ActorType.ADMIN;
            default -> AuditEntry.ActorType.SYSTEM;
        };
    }
}
