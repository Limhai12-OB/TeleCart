package com.telecart.ordering;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.inventory.OrderReservations;
import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.outbox.OutboxEventDraft;
import com.telecart.platform.outbox.OutboxWriter;
import com.telecart.platform.web.CorrelationId;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.LinkedHashMap;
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
    private final OutboxWriter outbox;
    private final IdGenerator ids;
    private final Clock clock;
    private final JsonMapper json;

    OrderTransitions(JdbcClient jdbc, OrderReservations reservations, OrderRecords records, AuditRecorder audit, OutboxWriter outbox,
                     IdGenerator ids, Clock clock, JsonMapper json) {
        this.jdbc = jdbc;
        this.reservations = reservations;
        this.records = records;
        this.audit = audit;
        this.outbox = outbox;
        this.ids = ids;
        this.clock = clock;
        this.json = json;
    }

    /** Microsecond precision, as PostgreSQL stores it, so instants compared later round-trip exactly. */
    Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MICROS);
    }

    void history(UUID storeId, UUID orderId, String dimension, String from, String to, String actorType, UUID actorId, String reason,
                 Instant at) {
        history(storeId, orderId, dimension, from, to, actorType, actorId, reason, null, at);
    }

    void history(UUID storeId, UUID orderId, String dimension, String from, String to, String actorType, UUID actorId, String reason,
                 String note, Instant at) {
        jdbc.sql("""
                INSERT INTO order_status_history (id, store_id, order_id, dimension, from_state, to_state, actor_type, actor_id, reason_code,
                    note, correlation_id, occurred_at)
                VALUES (:id, :s, :o, :d, :f, :t, :a, :aid, :r, :note, :c, :at)
                """).param("id", ids.newId()).param("s", storeId).param("o", orderId).param("d", dimension).param("f", from).param("t", to)
                .param("a", actorType).param("aid", actorId).param("r", reason).param("note", note)
                .param("c", CorrelationId.current().orElse(null)).param("at", Timestamp.from(at)).update();
    }

    void event(String type, UUID storeId, UUID orderId, Map<String, Object> extra) {
        outbox.append(draft(type, storeId, orderId, extra));
    }

    private OutboxEventDraft draft(String type, UUID storeId, UUID orderId, Map<String, Object> extra) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("orderId", orderId.toString());
        payload.put("storeId", storeId.toString());
        payload.putAll(extra);
        return new OutboxEventDraft(type, 1, "customer_order", orderId, storeId, "LIVE", json.writeValueAsString(payload), null);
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
        UUID quoteId = ids.newId();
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
        remindAt.ifPresent(at -> outbox.appendDue(draft(QUOTE_REMINDER_EVENT, order.storeId(), order.id(), Map.of("version", version)), at));
        return new OrderRecords.QuoteRow(quoteId, version, "OPEN", order.merchandiseTotal(), order.discountTotal(), fee, total, estimate, now,
                expiresAt, remindAt.orElse(null));
    }

    // ---------------------------------------------------------------- PROMPT-016B: customer and system

    /**
     * The customer accepts the latest open quote (FR-ORDER-021, RD-O05): Confirmed, with the quote's fee and total fixed on
     * the order. Reservations stay Active; no payment stage starts here (PROMPT-016C).
     */
    void acceptQuote(OrderRecords.Row order, OrderRecords.QuoteRow quote) {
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
    }

    // ---------------------------------------------------------------- helpers

    /** Ends the open quote, if any, and cancels its pending reminder. Returns how many quotes changed (0 or 1). */
    private int endOpenQuote(OrderRecords.Row order, String status) {
        int ended = jdbc.sql("""
                UPDATE order_quote SET status = :st, ended_at = :now WHERE store_id = :s AND order_id = :o AND status = 'OPEN'
                """).param("st", status).param("now", Timestamp.from(now())).param("s", order.storeId()).param("o", order.id()).update();
        outbox.cancelPending(QUOTE_REMINDER_EVENT, order.id());
        return ended;
    }

    private void endQuote(OrderRecords.Row order, OrderRecords.QuoteRow quote, String status, Instant now) {
        int ended = jdbc.sql("""
                UPDATE order_quote SET status = :st, ended_at = :now WHERE store_id = :s AND id = :id AND status = 'OPEN'
                """).param("st", status).param("now", Timestamp.from(now)).param("s", order.storeId()).param("id", quote.id()).update();
        if (ended != 1) {
            throw new IllegalStateException("Quote " + quote.id() + " is no longer open");
        }
        outbox.cancelPending(QUOTE_REMINDER_EVENT, order.id());
    }

    private void end(OrderRecords.Row order, String from, String to, String endReason, String actorType, UUID actorId, String reasonCode,
                     String note, String rejectionReason) {
        Instant now = now();
        int updated = jdbc.sql("""
                UPDATE customer_order SET status = :to, ended_at = :now, end_reason = :reason, rejection_reason = :rr, quote_expires_at = NULL,
                       version = version + 1
                 WHERE store_id = :s AND id = :id AND status = :from
                """).param("to", to).param("now", Timestamp.from(now)).param("reason", endReason).param("rr", rejectionReason)
                .param("s", order.storeId()).param("id", order.id()).param("from", from).update();
        requireOne(updated, order);
        history(order.storeId(), order.id(), "ORDER", from, to, actorType, actorId, reasonCode == null ? endReason : reasonCode, note, now);
        int released = reservations.release(order.storeId(), order.id(), endReason);
        if (released > 0) {
            history(order.storeId(), order.id(), "RESERVATION", "ACTIVE", "RELEASED", actorType, actorId, endReason, now);
        }
    }

    private static void requireOne(int updated, OrderRecords.Row order) {
        if (updated != 1) {
            throw new IllegalStateException("Order " + order.id() + " changed concurrently");
        }
    }
}
