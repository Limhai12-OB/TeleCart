package com.telecart.ordering;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.inventory.OrderReservations;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * SM-04 transitions (STATE_MACHINES §5, §5a; PROMPT-016A and PROMPT-016B). Each runs in the caller's tenant transaction with
 * the order row already locked ({@code SELECT … FOR UPDATE}) and its guards already checked, so a transition, its quote
 * change, its history, its reservation effect, its audit event and its outbox events commit together or not at all, and two
 * competing transitions serialize on the row. Every order update is also conditional on the expected current status, as a
 * last line of defense. Nothing external (Telegram) is called here.
 *
 * <table>
 *   <caption>Transitions</caption>
 *   <tr><th>From</th><th>To</th><th>By</th><th>end_reason</th><th>Event</th></tr>
 *   <tr><td>Pending confirmation</td><td>Expired</td><td>system</td><td>CONFIRMATION_DEADLINE_PASSED</td><td>ordering.order.expired</td></tr>
 *   <tr><td>Pending confirmation</td><td>Cancelled</td><td>customer</td><td>CUSTOMER_CANCELLED</td><td>ordering.order.cancelled</td></tr>
 *   <tr><td>Pending confirmation (pickup)</td><td>Confirmed</td><td>seller</td><td>—</td><td>ordering.order.confirmed</td></tr>
 *   <tr><td>Pending confirmation, Awaiting acceptance</td><td>Rejected</td><td>seller</td><td>SELLER_REJECTED</td><td>ordering.order.rejected</td></tr>
 *   <tr><td>Pending confirmation (delivery), Awaiting acceptance</td><td>Awaiting acceptance</td><td>seller</td><td>—</td><td>ordering.quote.issued (+ ordering.quote.reminder_due, scheduled)</td></tr>
 *   <tr><td>Awaiting acceptance</td><td>Confirmed</td><td>customer</td><td>—</td><td>ordering.quote.accepted</td></tr>
 *   <tr><td>Awaiting acceptance</td><td>Cancelled</td><td>customer</td><td>QUOTE_DECLINED</td><td>ordering.quote.declined</td></tr>
 *   <tr><td>Awaiting acceptance</td><td>Expired</td><td>system</td><td>QUOTE_EXPIRED</td><td>ordering.quote.expired</td></tr>
 * </table>
 * Terminal transitions (Rejected, Expired, Cancelled) release the order's reservations exactly once; Confirmed keeps them
 * Active. On-hand stock is never changed here. Leaving Awaiting acceptance ends the open quote and cancels its pending
 * reminder in the same transaction.
 */
@Component
class OrderTransitions {

    static final String REQUESTED_EVENT = "ordering.order.requested";
    static final String CANCELLED_EVENT = "ordering.order.cancelled";
    static final String EXPIRED_EVENT = "ordering.order.expired";
    static final String CONFIRMED_EVENT = "ordering.order.confirmed";
    static final String REJECTED_EVENT = "ordering.order.rejected";
    static final String QUOTE_ISSUED_EVENT = "ordering.quote.issued";
    static final String QUOTE_REMINDER_EVENT = "ordering.quote.reminder_due";
    static final String QUOTE_ACCEPTED_EVENT = "ordering.quote.accepted";
    static final String QUOTE_DECLINED_EVENT = "ordering.quote.declined";
    static final String QUOTE_EXPIRED_EVENT = "ordering.quote.expired";

    static final String PENDING = "PENDING_CONFIRMATION";
    static final String AWAITING = "AWAITING_ACCEPTANCE";

    private final JdbcClient jdbc;
    private final OrderReservations reservations;
    private final OrderRecords records;
    private final AuditRecorder audit;
    private final OrderJournal journal;
    private final OrderPaymentStart paymentStart;
    private final ReplacementLifecycle replacements;

    OrderTransitions(JdbcClient jdbc, OrderReservations reservations, OrderRecords records, AuditRecorder audit, OrderJournal journal,
                     OrderPaymentStart paymentStart, ReplacementLifecycle replacements) {
        this.replacements = replacements;
        this.jdbc = jdbc;
        this.reservations = reservations;
        this.records = records;
        this.audit = audit;
        this.journal = journal;
        this.paymentStart = paymentStart;
    }

    /** Microsecond precision, as PostgreSQL stores it, so instants compared later round-trip exactly. */
    Instant now() {
        return journal.now();
    }

    void history(UUID storeId, UUID orderId, String dimension, String from, String to, String actorType, UUID actorId, String reason,
                 Instant at) {
        journal.history(storeId, orderId, dimension, from, to, actorType, actorId, reason, null, at);
    }

    void history(UUID storeId, UUID orderId, String dimension, String from, String to, String actorType, UUID actorId, String reason,
                 String note, Instant at) {
        journal.history(storeId, orderId, dimension, from, to, actorType, actorId, reason, note, at);
    }

    void event(String type, UUID storeId, UUID orderId, Map<String, Object> extra) {
        journal.event(type, storeId, orderId, extra);
    }

    void customerNotice(UUID storeId, UUID orderId, String notice, Map<String, Object> extra) {
        journal.customerNotice(storeId, orderId, notice, extra);
    }

    // ---------------------------------------------------------------- PROMPT-016A

    /** Customer cancels a pending request. The row must be locked and PENDING_CONFIRMATION. */
    void cancelByCustomer(OrderRecords.Row order, String reasonCode) {
        end(order, PENDING, "CANCELLED", "CUSTOMER_CANCELLED", "CUSTOMER", order.customerId(), reasonCode, null, null);
        audit.record(new AuditEntry(AuditEntry.ActorType.CUSTOMER, order.customerId(), order.storeId(), "order.cancelled_by_customer",
                "customer_order", order.id().toString(), AuditEntry.Outcome.SUCCESS, reasonCode, Map.of("reference", order.reference())));
        event(CANCELLED_EVENT, order.storeId(), order.id(), Map.of("by", "CUSTOMER"));
    }

    /** The confirmation deadline passed. The row must be locked and PENDING_CONFIRMATION with a past deadline. */
    void expire(OrderRecords.Row order) {
        end(order, PENDING, "EXPIRED", "CONFIRMATION_DEADLINE_PASSED", "SYSTEM", null, null, null, null);
        audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, order.storeId(), "order.expired", "customer_order",
                order.id().toString(), AuditEntry.Outcome.SUCCESS, "CONFIRMATION_DEADLINE_PASSED", Map.of("reference", order.reference())));
        event(EXPIRED_EVENT, order.storeId(), order.id(), Map.of());
    }

    // ---------------------------------------------------------------- PROMPT-016B: seller

    /** Seller confirms a pickup request (FR-ORDER-005, RD-O06): the amount is final; reservations stay Active. */
    void confirm(OrderRecords.Row order, UUID sellerId) {
        // PROMPT-016C: an online method that cannot be paid now refuses the confirmation before anything changes.
        var destination = paymentStart.requireAvailable(order);
        Instant now = now();
        int updated = jdbc.sql("""
                UPDATE customer_order SET status = 'CONFIRMED', confirmed_at = :now, version = version + 1
                 WHERE store_id = :s AND id = :id AND status = 'PENDING_CONFIRMATION'
                """).param("now", Timestamp.from(now)).param("s", order.storeId()).param("id", order.id()).update();
        requireOne(updated, order);
        history(order.storeId(), order.id(), "ORDER", PENDING, "CONFIRMED", "SELLER", sellerId, "SELLER_CONFIRMED", now);
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, order.storeId(), "order.confirmed", "customer_order",
                order.id().toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("reference", order.reference())));
        event(CONFIRMED_EVENT, order.storeId(), order.id(), Map.of("by", "SELLER"));
        paymentStart.start(reread(order), order.orderTotal(), destination, "SELLER", sellerId, now);
    }

    private OrderRecords.Row reread(OrderRecords.Row order) {
        return records.byId(order.storeId(), order.id(), false).orElseThrow();
    }

    /**
     * Seller rejects a pending request, or withdraws an unaccepted quote (FR-ORDER-006). An open quote becomes WITHDRAWN and
     * its reminder is cancelled; reservations are released once. The note is kept in the history (seller-only).
     */
    void reject(OrderRecords.Row order, UUID sellerId, String reason, String note) {
        boolean withdrawn = AWAITING.equals(order.status()) && endOpenQuote(order, "WITHDRAWN") > 0;
        end(order, order.status(), "REJECTED", "SELLER_REJECTED", "SELLER", sellerId, reason, note, reason);
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, order.storeId(), "order.rejected", "customer_order",
                order.id().toString(), AuditEntry.Outcome.SUCCESS, reason, Map.of("reference", order.reference(), "quoteWithdrawn", withdrawn)));
        event(REJECTED_EVENT, order.storeId(), order.id(), Map.of("reason", reason, "quoteWithdrawn", withdrawn));
    }

    /**
     * Issues the next quote version (FR-ORDER-020, FR-ORDER-021, RD-P02, RD-Q01, RD-R01). The guards (state, version limit,
     * deadlines, delivery order) are the caller's. Version 1 ends the confirmation stage; a revision supersedes the
     * previous version and cancels its reminder. Items and prices never change; the total is computed here.
     */
    OrderRecords.QuoteRow issueQuote(OrderRecords.Row order, List<OrderRecords.QuoteRow> quotes, UUID sellerId, BigDecimal fee, String estimate) {
        Instant now = now();
        int version = quotes.isEmpty() ? 1 : quotes.getLast().version() + 1;
        Instant firstIssued = quotes.isEmpty() ? now : quotes.getFirst().issuedAt();
        Instant expiresAt = OrderQuotes.expiresAt(now, firstIssued);
        Optional<Instant> remindAt = OrderQuotes.remindAt(now, expiresAt);
        BigDecimal total = order.merchandiseTotal().subtract(order.discountTotal()).add(fee);
        boolean revision = version > 1;
        if (revision) {
            endOpenQuote(order, "SUPERSEDED");
        }
        UUID quoteId = journal.newId();
        jdbc.sql("""
                INSERT INTO order_quote (id, store_id, order_id, version, currency, merchandise_total, discount_total, delivery_fee, order_total,
                    estimate, issued_by, issued_at, expires_at, remind_at)
                VALUES (:id, :s, :o, :v, :cur, :mt, :dt, :fee, :total, :est, :by, :now, :exp, :remind)
                """).param("id", quoteId).param("s", order.storeId()).param("o", order.id()).param("v", version).param("cur", order.currency())
                .param("mt", order.merchandiseTotal()).param("dt", order.discountTotal()).param("fee", fee).param("total", total)
                .param("est", estimate).param("by", sellerId).param("now", Timestamp.from(now)).param("exp", Timestamp.from(expiresAt))
                .param("remind", remindAt.map(Timestamp::from).orElse(null)).update();
        int updated = jdbc.sql("""
                UPDATE customer_order SET status = 'AWAITING_ACCEPTANCE', quote_expires_at = :exp, version = version + 1
                 WHERE store_id = :s AND id = :id AND status = :from
                """).param("exp", Timestamp.from(expiresAt)).param("s", order.storeId()).param("id", order.id()).param("from", order.status())
                .update();
        requireOne(updated, order);
        history(order.storeId(), order.id(), "ORDER", order.status(), AWAITING, "SELLER", sellerId, revision ? "QUOTE_REVISED" : "QUOTE_ISSUED",
                now);
        Map<String, Object> details = new HashMap<>(Map.of("reference", order.reference(), "version", version, "deliveryFee", fee.toPlainString(),
                "currency", order.currency()));
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, order.storeId(), revision ? "order.quote_revised" : "order.quote_issued",
                "customer_order", order.id().toString(), AuditEntry.Outcome.SUCCESS, null, details));
        event(QUOTE_ISSUED_EVENT, order.storeId(), order.id(), Map.of("version", version, "expiresAt", expiresAt.toString(), "revision", revision,
                "reminderScheduled", remindAt.isPresent()));
        // Appended after the issue event; its occurred_at is its due time, so it never holds back earlier events.
        remindAt.ifPresent(at -> journal.eventDue(QUOTE_REMINDER_EVENT, order.storeId(), order.id(), Map.of("version", version), at));
        return new OrderRecords.QuoteRow(quoteId, version, "OPEN", order.merchandiseTotal(), order.discountTotal(), fee, total, estimate, now,
                expiresAt, remindAt.orElse(null));
    }

    // ---------------------------------------------------------------- PROMPT-016B: customer and system

    /**
     * The customer accepts the latest open quote (FR-ORDER-021, RD-O05): Confirmed, with the quote's fee and total fixed on
     * the order. Reservations stay Active; no payment stage starts here (PROMPT-016C).
     */
    void acceptQuote(OrderRecords.Row order, OrderRecords.QuoteRow quote) {
        var destination = paymentStart.requireAvailable(order);
        Instant now = now();
        endQuote(order, quote, "ACCEPTED", now);
        int updated = jdbc.sql("""
                UPDATE customer_order SET status = 'CONFIRMED', confirmed_at = :now, delivery_fee = :fee, order_total = :total,
                       quote_expires_at = NULL, version = version + 1
                 WHERE store_id = :s AND id = :id AND status = 'AWAITING_ACCEPTANCE'
                """).param("now", Timestamp.from(now)).param("fee", quote.deliveryFee()).param("total", quote.orderTotal())
                .param("s", order.storeId()).param("id", order.id()).update();
        requireOne(updated, order);
        history(order.storeId(), order.id(), "ORDER", AWAITING, "CONFIRMED", "CUSTOMER", order.customerId(), "QUOTE_ACCEPTED", now);
        audit.record(new AuditEntry(AuditEntry.ActorType.CUSTOMER, order.customerId(), order.storeId(), "order.quote_accepted", "customer_order",
                order.id().toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("reference", order.reference(), "version", quote.version())));
        event(QUOTE_ACCEPTED_EVENT, order.storeId(), order.id(), Map.of("version", quote.version()));
        paymentStart.start(reread(order), quote.orderTotal(), destination, "CUSTOMER", order.customerId(), now);
    }

    /** The customer declines the latest open quote: Cancelled (QUOTE_DECLINED); reservations released once. */
    void declineQuote(OrderRecords.Row order, OrderRecords.QuoteRow quote) {
        endQuote(order, quote, "DECLINED", now());
        end(order, AWAITING, "CANCELLED", "QUOTE_DECLINED", "CUSTOMER", order.customerId(), null, null, null);
        audit.record(new AuditEntry(AuditEntry.ActorType.CUSTOMER, order.customerId(), order.storeId(), "order.quote_declined", "customer_order",
                order.id().toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("reference", order.reference(), "version", quote.version())));
        event(QUOTE_DECLINED_EVENT, order.storeId(), order.id(), Map.of("version", quote.version()));
    }

    /** The open quote's acceptance deadline passed: Expired (QUOTE_EXPIRED); reservations released once. */
    void expireQuote(OrderRecords.Row order) {
        int version = records.openQuote(order.storeId(), order.id()).map(OrderRecords.QuoteRow::version).orElse(0);
        endOpenQuote(order, "EXPIRED");
        end(order, AWAITING, "EXPIRED", "QUOTE_EXPIRED", "SYSTEM", null, null, null, null);
        audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, order.storeId(), "order.quote_expired", "customer_order",
                order.id().toString(), AuditEntry.Outcome.SUCCESS, "QUOTE_EXPIRED", Map.of("reference", order.reference(), "version", version)));
        event(QUOTE_EXPIRED_EVENT, order.storeId(), order.id(), Map.of("version", version));
        journal.customerNotice(order.storeId(), order.id(), "QUOTE_EXPIRED", Map.of());
    }

    // ---------------------------------------------------------------- helpers

    /** Ends the open quote, if any, and cancels its pending reminder. Returns how many quotes changed (0 or 1). */
    private int endOpenQuote(OrderRecords.Row order, String status) {
        int ended = jdbc.sql("""
                UPDATE order_quote SET status = :st, ended_at = :now WHERE store_id = :s AND order_id = :o AND status = 'OPEN'
                """).param("st", status).param("now", Timestamp.from(now())).param("s", order.storeId()).param("o", order.id()).update();
        journal.cancelPending(QUOTE_REMINDER_EVENT, order.id());
        return ended;
    }

    private void endQuote(OrderRecords.Row order, OrderRecords.QuoteRow quote, String status, Instant now) {
        int ended = jdbc.sql("""
                UPDATE order_quote SET status = :st, ended_at = :now WHERE store_id = :s AND id = :id AND status = 'OPEN'
                """).param("st", status).param("now", Timestamp.from(now)).param("s", order.storeId()).param("id", quote.id()).update();
        if (ended != 1) {
            throw new IllegalStateException("Quote " + quote.id() + " is no longer open");
        }
        journal.cancelPending(QUOTE_REMINDER_EVENT, order.id());
    }

    private void end(OrderRecords.Row order, String from, String to, String endReason, String actorType, UUID actorId, String reasonCode,
                     String note, String rejectionReason) {
        end(order, from, to, endReason, actorType, actorId, reasonCode, note, rejectionReason, null);
    }

    /**
     * Ends the order (Rejected, Expired, Cancelled) and releases its open reservations once. {@code paymentTo} sets the payment
     * status in the same update; when null, an UNPAID payment becomes VOID (SM-05) and any other is kept. A fulfillment that
     * never reached handover becomes CANCELLED (SM-06); one that did (dispatched, returned) is left to its caller.
     */
    void end(OrderRecords.Row order, String from, String to, String endReason, String actorType, UUID actorId, String reasonCode,
             String note, String rejectionReason, String paymentTo) {
        Instant now = now();
        int updated = jdbc.sql("""
                UPDATE customer_order SET status = :to, ended_at = :now, end_reason = :reason, rejection_reason = :rr, quote_expires_at = NULL,
                       payment_status = COALESCE(CAST(:pay AS varchar), CASE WHEN payment_status = 'UNPAID' THEN 'VOID' ELSE payment_status END),
                       fulfillment_status = CASE WHEN fulfillment_status IN ('NOT_STARTED', 'PREPARING', 'READY_FOR_PICKUP') THEN 'CANCELLED'
                                                 ELSE fulfillment_status END,
                       version = version + 1
                 WHERE store_id = :s AND id = :id AND status = :from
                """).param("to", to).param("now", Timestamp.from(now)).param("reason", endReason).param("rr", rejectionReason)
                .param("pay", paymentTo).param("s", order.storeId()).param("id", order.id()).param("from", from).update();
        requireOne(updated, order);
        history(order.storeId(), order.id(), "ORDER", from, to, actorType, actorId, reasonCode == null ? endReason : reasonCode, note, now);
        if (paymentTo != null && !paymentTo.equals(order.paymentStatus())) {
            history(order.storeId(), order.id(), "PAYMENT", order.paymentStatus(), paymentTo, actorType, actorId, endReason, now);
        }
        if (List.of("NOT_STARTED", "PREPARING", "READY_FOR_PICKUP").contains(order.fulfillmentStatus()) && order.confirmedAt() != null) {
            history(order.storeId(), order.id(), "FULFILLMENT", order.fulfillmentStatus(), "CANCELLED", actorType, actorId, endReason, now);
        }
        // L6: the history records the reservations' actual prior state (RECONCILIATION_HOLD when held). Read under the order
        // row lock, which every reservation change of this order also takes first.
        String priorReservation = jdbc.sql("""
                SELECT status FROM inventory_reservation WHERE store_id = :s AND order_id = :o AND status IN ('ACTIVE', 'RECONCILIATION_HOLD')
                 ORDER BY (status = 'RECONCILIATION_HOLD') DESC LIMIT 1
                """).param("s", order.storeId()).param("o", order.id()).query(String.class).optional().orElse("ACTIVE");
        int released = reservations.release(order.storeId(), order.id(), endReason);
        if (released > 0) {
            history(order.storeId(), order.id(), "RESERVATION", priorReservation, "RELEASED", actorType, actorId, endReason, now);
        }
        // PROMPT-017.1: a replacement order ended before handover cancels its exchange proposal (same transaction).
        replacements.ended(order, endReason);
    }

    /**
     * SM-04 Confirmed → Completed, automatically in the transaction of whichever condition arrives last (PROMPT-016C): fulfillment
     * Delivered or Collected and payment Verified or Cash collected without a cash difference. The completion time is the
     * server time. Re-reads the row (locked by the caller). Returns true when the order completed now.
     */
    boolean completeIfSettled(UUID storeId, UUID orderId, String actorType, UUID actorId) {
        OrderRecords.Row r = records.byId(storeId, orderId, false).orElseThrow();
        boolean fulfilled = List.of("DELIVERED", "COLLECTED").contains(r.fulfillmentStatus());
        boolean paid = List.of("VERIFIED", "CASH_COLLECTED", "NOT_REQUIRED").contains(r.paymentStatus())
                && (r.s().cashReceived() == null || r.s().cashReceived().compareTo(r.orderTotal()) == 0);
        if (!"CONFIRMED".equals(r.status()) || !fulfilled || !paid) {
            return false;
        }
        // RD-V07: a pending financial correction blocks completion on every path.
        boolean correctionPending = jdbc.sql("""
                SELECT EXISTS (SELECT 1 FROM financial_correction WHERE store_id = :s AND order_id = :o AND status = 'PENDING')
                """).param("s", storeId).param("o", orderId).query(Boolean.class).single();
        if (correctionPending) {
            return false;
        }
        Instant now = now();
        int updated = jdbc.sql("""
                UPDATE customer_order SET status = 'COMPLETED', completed_at = :now, version = version + 1
                 WHERE store_id = :s AND id = :id AND status = 'CONFIRMED'
                """).param("now", Timestamp.from(now)).param("s", storeId).param("id", orderId).update();
        requireOne(updated, r);
        history(storeId, orderId, "ORDER", "CONFIRMED", "COMPLETED", actorType, actorId, "SETTLED", now);
        audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, storeId, "order.completed", "customer_order", orderId.toString(),
                AuditEntry.Outcome.SUCCESS, null, Map.of("reference", r.reference())));
        journal.customerNotice(storeId, orderId, "COMPLETED", Map.of());
        replacements.completed(r);
        return true;
    }

    private static void requireOne(int updated, OrderRecords.Row order) {
        if (updated != 1) {
            throw new IllegalStateException("Order " + order.id() + " changed concurrently");
        }
    }
}
