package com.telecart.ordering;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.inventory.OrderReservations;
import com.telecart.platform.web.FieldValidationException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Cancellation of a confirmed order (SM-08; FR-RET-002 to FR-RET-006, RD-G02, RD-G04) and cancellation for missing stock
 * (FR-INV-023). Every method runs in the caller's tenant transaction with the order row locked first; the request row is
 * locked after it. Approval and execution are one transaction: the order is Cancelled, fulfillment Cancelled, the
 * reservations released exactly once and, when the payment was verified, the whole amount becomes a refund obligation
 * (RD-U03 full protection). A payment claim the seller has not decided yet blocks cancellation (PAYMENT_DECISION_REQUIRED):
 * claims are never discarded. There is no automatic withdrawal of a request (RD-G04): the seller declines a request whose
 * order ended by another path.
 */
@Component
class OrderCancellations {

    static final Set<String> REASONS = Set.of("CHANGED_MIND", "ORDERED_BY_MISTAKE", "FOUND_ELSEWHERE", "OTHER");
    /** SM-06 states after handover: a cancellation request is refused (the customer requests a return later). */
    static final Set<String> HANDED_OVER = Set.of("DISPATCHED", "OUT_FOR_DELIVERY", "DELIVERED", "DELIVERY_FAILED", "RETURNED_TO_SELLER",
            "COLLECTED");

    private final JdbcClient jdbc;
    private final OrderJournal journal;
    private final OrderTransitions transitions;
    private final OrderRefunds refunds;
    private final OrderReservations reservations;
    private final AftersalesRecords aftersales;
    private final AuditRecorder audit;

    OrderCancellations(JdbcClient jdbc, OrderJournal journal, OrderTransitions transitions, OrderRefunds refunds, OrderReservations reservations,
                       AftersalesRecords aftersales, AuditRecorder audit) {
        this.jdbc = jdbc;
        this.journal = journal;
        this.transitions = transitions;
        this.refunds = refunds;
        this.reservations = reservations;
        this.aftersales = aftersales;
        this.audit = audit;
    }

    /** submitCancellationRequest (FR-RET-002): the customer's own confirmed order, before handover, one open request. */
    void submit(OrderRecords.Row o, AftersalesViews.CancellationRequestCreate body) {
        String reason = body == null ? null : body.reasonCode();
        if (reason == null || !REASONS.contains(reason)) {
            throw new FieldValidationException("reasonCode", "VALIDATION_FAILED", "Choose a reason from the list.");
        }
        String note = OrderSettlement.note(body.note(), "note", "OTHER".equals(reason));
        if ("COMPLETED".equals(o.status()) || OrderGuards.confirmed(o) && HANDED_OVER.contains(o.fulfillmentStatus())) {
            throw OrderErrors.cancellationNotAllowedAfterHandover();
        }
        if (!OrderGuards.confirmed(o) || !OrderGuards.PRE_HANDOVER.contains(o.fulfillmentStatus())) {
            throw OrderErrors.invalidTransition(o.status());
        }
        if (o.replacement()) {
            // RD-V02: a replacement order is not cancelled on request; the exchange is settled with the seller.
            throw OrderErrors.invalidTransition("REPLACEMENT_ORDER");
        }
        if (aftersales.cancellationPending(o.storeId(), o.id())) {
            throw OrderErrors.cancellationRequestExists();
        }
        Instant now = journal.now();
        UUID id = journal.newId();
        jdbc.sql("""
                INSERT INTO cancellation_request (id, store_id, order_id, customer_id, status, reason_code, note, created_at)
                VALUES (:id, :s, :o, :c, 'SUBMITTED', :r, :note, :now)
                """).param("id", id).param("s", o.storeId()).param("o", o.id()).param("c", o.customerId()).param("r", reason).param("note", note)
                .param("now", Timestamp.from(now)).update();
        journal.bumpVersion(o.storeId(), o.id());
        journal.history(o.storeId(), o.id(), "CANCELLATION", null, "SUBMITTED", "CUSTOMER", o.customerId(), reason, null, now);
        audit.record(new AuditEntry(AuditEntry.ActorType.CUSTOMER, o.customerId(), o.storeId(), "order.cancellation_requested", "cancellation_request",
                id.toString(), AuditEntry.Outcome.SUCCESS, reason, Map.of("reference", o.reference(), "withNote", note != null)));
        journal.event("ordering.cancellation.requested", o.storeId(), o.id(), Map.of());
    }

    /**
     * approveCancellationRequest (FR-RET-004): SM-08 Submitted → Approved → Executed in one transaction; SM-04 Confirmed →
     * Cancelled (CANCELLATION_APPROVED); reservations released once; Verified → Refund pending with a CANCELLATION obligation
     * for the whole amount received; an unpaid or cash-due payment becomes Void.
     */
    void approve(OrderRecords.Row o, AftersalesRecords.CancelRow request, UUID sellerId) {
        if (!"SUBMITTED".equals(request.status())) {
            throw OrderErrors.invalidTransition(request.status());
        }
        if (!OrderGuards.confirmed(o) || !OrderGuards.PRE_HANDOVER.contains(o.fulfillmentStatus())) {
            throw OrderErrors.invalidTransition(o.status());
        }
        requireCancellablePayment(o);
        Instant now = journal.now();
        decide(o, request, "EXECUTED", null, sellerId, now);
        journal.history(o.storeId(), o.id(), "CANCELLATION", "SUBMITTED", "APPROVED", "SELLER", sellerId, request.reasonCode(), null, now);
        journal.history(o.storeId(), o.id(), "CANCELLATION", "APPROVED", "EXECUTED", "SELLER", sellerId, request.reasonCode(), null, now);
        boolean paid = "VERIFIED".equals(o.paymentStatus());
        transitions.end(o, "CONFIRMED", "CANCELLED", "CANCELLATION_APPROVED", "SELLER", sellerId, request.reasonCode(), null, null,
                paid ? "REFUND_PENDING" : "VOID");
        if (paid) {
            refunds.create(o, "CANCELLATION", null, o.currency(), o.orderTotal(), OrderRefunds.wholeOrder(o), "NOT_APPLICABLE", "SELLER", sellerId, now);
        }
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), "order.cancellation_approved", "cancellation_request",
                request.id().toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("reference", o.reference(), "refundObligation", paid)));
        journal.customerNotice(o.storeId(), o.id(), "CANCELLED_BY_REQUEST", Map.of());
    }

    /** declineCancellationRequest (FR-RET-003): the seller's reason is required; the order is unchanged. */
    void decline(OrderRecords.Row o, AftersalesRecords.CancelRow request, UUID sellerId, String rawNote) {
        String note = OrderSettlement.note(rawNote, "note", true);
        if (!"SUBMITTED".equals(request.status())) {
            throw OrderErrors.invalidTransition(request.status());
        }
        Instant now = journal.now();
        decide(o, request, "DECLINED", note, sellerId, now);
        journal.bumpVersion(o.storeId(), o.id());
        journal.history(o.storeId(), o.id(), "CANCELLATION", "SUBMITTED", "DECLINED", "SELLER", sellerId, "SELLER_DECLINED", note, now);
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), "order.cancellation_declined", "cancellation_request",
                request.id().toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("reference", o.reference())));
        journal.customerNotice(o.storeId(), o.id(), "CANCELLATION_DECLINED", Map.of());
    }

    /**
     * cancelForMissingStock (FR-INV-023): the reservations are released once, then the missing units are recorded as a
     * MISSING_STOCK_CORRECTION (on-hand decreases; it can never go below what other orders hold). The order is Cancelled
     * (MISSING_STOCK); a verified payment becomes a MISSING_STOCK obligation (seller fault). An open cancellation request
     * stays for the seller to decline (no automatic withdrawal).
     */
    void missingStock(OrderRecords.Row o, UUID sellerId, AftersalesViews.MissingStockCancellation body) {
        String note = OrderSettlement.note(body.note(), "note", true);
        if (body.lines() == null || body.lines().isEmpty() || body.lines().size() > 100) {
            throw new FieldValidationException("lines", "VALIDATION_FAILED", "Choose the missing items.");
        }
        if (!OrderGuards.confirmed(o) || !OrderGuards.PRE_HANDOVER.contains(o.fulfillmentStatus()) || OrderGuards.stockReleased(o)) {
            throw OrderErrors.invalidTransition(o.status());
        }
        requireCancellablePayment(o);
        Map<UUID, AftersalesRecords.LineRow> lines = new HashMap<>();
        aftersales.lines(o.storeId(), o.id()).forEach(l -> lines.put(l.id(), l));
        Map<UUID, Integer> missingByVariant = new LinkedHashMap<>();
        Set<UUID> seen = new HashSet<>();
        for (AftersalesViews.MissingLine m : body.lines()) {
            AftersalesRecords.LineRow line = m == null || m.lineId() == null ? null : lines.get(m.lineId());
            if (line == null || !seen.add(line.id())) {
                throw new FieldValidationException("lines", "VALIDATION_FAILED", "Choose items of this order, each once.");
            }
            if (m.missingQuantity() == null || m.missingQuantity() < 1) {
                throw new FieldValidationException("lines", "VALIDATION_FAILED", "Enter how many units are missing.");
            }
            if (m.missingQuantity() > line.quantity()) {
                throw OrderErrors.missingQuantityExceeded(line.id(), line.quantity());
            }
            missingByVariant.merge(line.variantId(), m.missingQuantity(), Integer::sum);
        }
        Instant now = journal.now();
        boolean paid = "VERIFIED".equals(o.paymentStatus());
        transitions.end(o, "CONFIRMED", "CANCELLED", "MISSING_STOCK", "SELLER", sellerId, "MISSING_STOCK", note, null, paid ? "REFUND_PENDING" : "VOID");
        Map<UUID, Integer> applied = reservations.correctMissingStock(o.storeId(), o.id(), missingByVariant, sellerId, note);
        // Finding A: one record per line of what was requested and what was actually removed from on hand.
        Map<UUID, Integer> left = new HashMap<>(applied);
        int requestedUnits = 0;
        int appliedUnits = 0;
        for (AftersalesViews.MissingLine m : body.lines()) {
            AftersalesRecords.LineRow line = lines.get(m.lineId());
            int lineApplied = Math.min(m.missingQuantity(), left.getOrDefault(line.variantId(), 0));
            left.merge(line.variantId(), -lineApplied, Integer::sum);
            requestedUnits += m.missingQuantity();
            appliedUnits += lineApplied;
            jdbc.sql("""
                    INSERT INTO missing_stock_correction (id, store_id, order_id, order_line_id, requested_quantity, applied_quantity, created_at)
                    VALUES (:id, :s, :o, :l, :rq, :aq, :now)
                    """).param("id", journal.newId()).param("s", o.storeId()).param("o", o.id()).param("l", line.id())
                    .param("rq", m.missingQuantity()).param("aq", lineApplied).param("now", Timestamp.from(now)).update();
        }
        if (paid) {
            refunds.create(o, "MISSING_STOCK", null, o.currency(), o.orderTotal(), OrderRefunds.wholeOrder(o), "SELLER", "SELLER", sellerId, now);
        }
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), "order.cancelled_missing_stock", "customer_order",
                o.id().toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("reference", o.reference(), "correctedVariants",
                (int) applied.values().stream().filter(q -> q > 0).count(), "requestedUnits", requestedUnits, "appliedUnits", appliedUnits,
                "unappliedUnits", requestedUnits - appliedUnits, "refundObligation", paid)));
        journal.customerNotice(o.storeId(), o.id(), "CANCELLED_MISSING_STOCK", Map.of());
    }

    private static void requireCancellablePayment(OrderRecords.Row o) {
        if (OrderGuards.PAYMENT_DECISION.contains(o.paymentStatus())) {
            throw OrderErrors.paymentDecisionRequired();
        }
        if (!OrderGuards.CANCELLABLE_PAYMENT.contains(o.paymentStatus())) {
            throw OrderErrors.invalidTransition(o.status());
        }
    }

    private void decide(OrderRecords.Row o, AftersalesRecords.CancelRow request, String to, String note, UUID sellerId, Instant now) {
        int updated = jdbc.sql("""
                UPDATE cancellation_request SET status = :to, decision_note = :note, decided_by = :by, decided_at = :now
                 WHERE store_id = :s AND id = :id AND order_id = :o AND status = 'SUBMITTED'
                """).param("to", to).param("note", note).param("by", sellerId).param("now", Timestamp.from(now)).param("s", o.storeId())
                .param("id", request.id()).param("o", o.id()).update();
        if (updated != 1) {
            throw new IllegalStateException("Cancellation request " + request.id() + " changed concurrently");
        }
    }

    static List<String> reasons() {
        return List.copyOf(REASONS);
    }
}
