package com.telecart.ordering;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.platform.web.FieldValidationException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Cash differences (OI-095, RD-U02): a cash order whose recorded amount differs from the order total cannot complete until
 * the difference is resolved. Every adjustment appends an order_payment_event (the original CASH_COLLECTED event and every
 * earlier adjustment stay unchanged; a correction keeps the previous amount), updates the retained amount conditionally on
 * the expected payment state and amount, is audited, and then completion is re-evaluated in the same transaction. There is no
 * waiver: a shortfall is collected or corrected; an excess is returned, owed (a CASH_EXCESS refund obligation) or corrected; a
 * customer's refusal opens an administrator case and changes no amount.
 */
@Component
class CashDifferences {

    static final Set<String> KINDS = Set.of("ADDITIONAL_COLLECTED", "EXCESS_RETURNED", "EXCESS_OWED", "CORRECTION", "CUSTOMER_REFUSED");

    private final JdbcClient jdbc;
    private final OrderJournal journal;
    private final OrderTransitions transitions;
    private final OrderRefunds refunds;
    private final OrderEscalations escalations;
    private final AuditRecorder audit;
    private final FinancialCorrections corrections;

    CashDifferences(JdbcClient jdbc, OrderJournal journal, OrderTransitions transitions, OrderRefunds refunds,
                    OrderEscalations escalations, AuditRecorder audit, FinancialCorrections corrections) {
        this.corrections = corrections;
        this.jdbc = jdbc;
        this.journal = journal;
        this.transitions = transitions;
        this.refunds = refunds;
        this.escalations = escalations;
        this.audit = audit;
    }

    /** True when {@code next} lies further from {@code total} than {@code old}, on the same side (or old already equals total). */
    static boolean movesAway(BigDecimal old, BigDecimal next, BigDecimal total) {
        int side = old.compareTo(total);
        if (side > 0) {
            return next.compareTo(old) > 0;
        }
        if (side < 0) {
            return next.compareTo(old) < 0;
        }
        return next.compareTo(total) != 0;
    }

    void adjust(OrderRecords.Row o, UUID sellerId, AftersalesViews.CashAdjustmentRequest body) {
        String kind = body.kind();
        if (kind == null || !KINDS.contains(kind)) {
            throw new FieldValidationException("kind", "VALIDATION_FAILED", "Choose how the difference was resolved.");
        }
        String note = OrderSettlement.note(body.note(), "note", Set.of("CORRECTION", "CUSTOMER_REFUSED").contains(kind));
        // RD-V07: a cash CORRECTION on a completed order is always a proposal for an administrator.
        if ("CORRECTION".equals(kind) && OrderGuards.mayCorrectCompletedCash(o)) {
            BigDecimal amount = OrderSettlement.amount(body.amount(), o.currency(), "amount");
            // Review finding 2: compared with the effective recorded cash (an earlier approved correction), so a correction back
            // to the total is possible.
            if (amount.compareTo(corrections.effectiveCash(o)) == 0) {
                throw new FieldValidationException("amount", "VALIDATION_FAILED", "Enter an amount different from the cash recorded.");
            }
            corrections.proposeCash(o, sellerId, amount, note);
            return;
        }
        if (!OrderGuards.confirmed(o) || !"CASH_COLLECTED".equals(o.paymentStatus()) || o.s().cashReceived() == null) {
            throw OrderErrors.invalidTransition(o.status());
        }
        // RD-V07: nothing else changes the cash while a correction waits for an administrator.
        corrections.requireNonePending(o);
        BigDecimal retained = o.s().cashReceived();
        BigDecimal difference = retained.subtract(o.orderTotal());
        if (difference.signum() == 0 && !"CORRECTION".equals(kind)) {
            throw OrderErrors.noCashDifference();
        }
        boolean needsAmount = Set.of("ADDITIONAL_COLLECTED", "EXCESS_RETURNED", "CORRECTION").contains(kind);
        BigDecimal amount = needsAmount ? OrderSettlement.amount(body.amount(), o.currency(), "amount") : null;
        Instant now = journal.now();
        BigDecimal next;
        String eventKind;
        switch (kind) {
            case "ADDITIONAL_COLLECTED" -> {
                if (difference.signum() > 0) {
                    throw OrderErrors.invalidTransition("CASH_EXCESS");
                }
                if (amount.signum() <= 0 || amount.compareTo(difference.negate()) > 0) {
                    throw new FieldValidationException("amount", "VALIDATION_FAILED", "Enter an amount up to the amount still owed.");
                }
                next = retained.add(amount);
                eventKind = "CASH_ADDITIONAL_COLLECTED";
            }
            case "EXCESS_RETURNED" -> {
                if (difference.signum() < 0) {
                    throw OrderErrors.invalidTransition("CASH_SHORTFALL");
                }
                if (amount.signum() <= 0 || amount.compareTo(difference) > 0) {
                    throw new FieldValidationException("amount", "VALIDATION_FAILED", "Enter an amount up to the excess received.");
                }
                next = retained.subtract(amount);
                eventKind = "CASH_EXCESS_RETURNED";
            }
            case "EXCESS_OWED" -> {
                if (difference.signum() < 0) {
                    throw OrderErrors.invalidTransition("CASH_SHORTFALL");
                }
                amount = difference;
                next = o.orderTotal();
                eventKind = "CASH_EXCESS_OWED";
            }
            case "CORRECTION" -> {
                // RD-V07 (review finding 1): any correction that moves the recorded cash toward the total, onto it or across it
                // needs an administrator's approval; only a move away from the total on the same side stays a direct correction.
                // (Otherwise 110 → 90 on a total of 100 would turn an excess owed into a shortfall without approval.)
                if (amount.compareTo(retained) == 0) {
                    throw new FieldValidationException("amount", "VALIDATION_FAILED", "Enter an amount different from the cash recorded.");
                }
                if (!movesAway(retained, amount, o.orderTotal())) {
                    corrections.proposeCash(o, sellerId, amount, note);
                    return;
                }
                next = amount;
                eventKind = "CASH_CORRECTED";
            }
            default -> {
                next = retained;
                eventKind = "CASH_CUSTOMER_REFUSED";
            }
        }
        if (next.compareTo(retained) != 0) {
            int updated = jdbc.sql("""
                    UPDATE customer_order SET cash_received = :next, version = version + 1
                     WHERE store_id = :s AND id = :id AND status = 'CONFIRMED' AND payment_status = 'CASH_COLLECTED' AND cash_received = :prev
                    """).param("next", next).param("s", o.storeId()).param("id", o.id()).param("prev", retained).update();
            if (updated != 1) {
                throw new IllegalStateException("Order " + o.id() + " changed concurrently");
            }
        } else {
            journal.bumpVersion(o.storeId(), o.id());
        }
        BigDecimal eventAmount = "CASH_CORRECTED".equals(eventKind) ? next : amount;
        UUID eventId = journal.newId();
        jdbc.sql("""
                INSERT INTO order_payment_event (id, store_id, order_id, kind, amount_received, currency_received, previous_amount, note,
                    actor_type, actor_id, occurred_at)
                VALUES (:id, :s, :o, :k, :amt, :cur, :prev, :note, 'SELLER', :aid, :now)
                """).param("id", eventId).param("s", o.storeId()).param("o", o.id()).param("k", eventKind).param("amt", eventAmount)
                .param("cur", eventAmount == null ? null : o.currency()).param("prev", "CASH_CORRECTED".equals(eventKind) ? retained : null)
                .param("note", note).param("aid", sellerId).param("now", Timestamp.from(now)).update();
        journal.history(o.storeId(), o.id(), "PAYMENT", "CASH_COLLECTED", "CASH_COLLECTED", "SELLER", sellerId, eventKind, note, now);
        if ("EXCESS_OWED".equals(kind)) {
            refunds.create(o, "CASH_EXCESS", eventId, o.currency(), amount, null, "NOT_APPLICABLE", "SELLER", sellerId, now);
        }
        if ("CUSTOMER_REFUSED".equals(kind)) {
            escalations.open(o, "CASH_DIFFERENCE", "CUSTOMER_REFUSED", null, AuditEntry.ActorType.SELLER, sellerId);
        }
        Map<String, Object> details = new HashMap<>();
        details.put("reference", o.reference());
        details.put("kind", kind);
        details.put("previous", retained.toPlainString());
        details.put("current", next.toPlainString());
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), "payment.cash_adjusted", "customer_order",
                o.id().toString(), AuditEntry.Outcome.SUCCESS, kind, details));
        transitions.completeIfSettled(o.storeId(), o.id(), "SELLER", sellerId);
    }
}
