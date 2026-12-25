package com.telecart.ordering;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.platform.web.BusinessRuleViolation;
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
 * Financial corrections that need an administrator (RD-V07, OI-102): a cash CORRECTION that reduces an established difference
 * (or any cash correction on a completed order) and the reduction or removal of a refund obligation. A proposal changes no
 * amount: it records the seller's request with the order version after the proposal, opens a FINANCIAL_CORRECTION case and
 * blocks the order's completion (and the refund's initiation and completion) until decided. Approval revalidates everything
 * under the locks (order → correction → case → refund) and applies once; a changed order makes the correction STALE.
 *
 * <p>Order payment events allow only CUSTOMER, SELLER and SYSTEM actors, so the CASH_CORRECTED event of an approved correction
 * names the proposing seller and carries both notes; the history row and the audit event name the approving administrator.
 */
@Component
class FinancialCorrections {

    /** Outcome of an administrator decision: the refusal is raised after the transaction committed (STALE persisted). */
    record Decision(BusinessRuleViolation refusal) {
        static final Decision APPLIED = new Decision(null);
    }

    private final JdbcClient jdbc;
    private final OrderJournal journal;
    private final OrderRecords records;
    private final AftersalesRecords aftersales;
    private final OrderEscalations escalations;
    private final OrderRefunds refunds;
    private final OrderTransitions transitions;
    private final AuditRecorder audit;

    FinancialCorrections(JdbcClient jdbc, OrderJournal journal, OrderRecords records, AftersalesRecords aftersales, OrderEscalations escalations,
                         OrderRefunds refunds, OrderTransitions transitions, AuditRecorder audit) {
        this.jdbc = jdbc;
        this.journal = journal;
        this.records = records;
        this.aftersales = aftersales;
        this.escalations = escalations;
        this.refunds = refunds;
        this.transitions = transitions;
        this.audit = audit;
    }

    // ================================================================ seller proposals

    void requireNonePending(OrderRecords.Row o) {
        if (aftersales.pendingCorrection(o.storeId(), o.id()).isPresent()) {
            throw OrderErrors.correctionPending();
        }
    }

    /** A cash CORRECTION that needs approval; the recorded cash stays unchanged. Original = the effective recorded cash. */
    UUID proposeCash(OrderRecords.Row o, UUID sellerId, BigDecimal proposed, String reason) {
        requireNonePending(o);
        return insert(o, "CASH_AMOUNT", null, o.currency(), effectiveCash(o), proposed, reason, sellerId);
    }

    /**
     * The cash the store is recorded as holding (review finding 2). Before completion it is {@code cash_received}. A completed
     * order keeps {@code cash_received} = order total (completion guard), so an approved correction after completion is recorded
     * only in its CASH_CORRECTED event: when the order's latest cash event (by time, then time-ordered id) is a CASH_CORRECTED
     * event, its amount is the effective cash; otherwise {@code cash_received}. A CASH_CORRECTED event made before completion
     * necessarily equals the total, so the rule is consistent for both.
     */
    BigDecimal effectiveCash(OrderRecords.Row o) {
        if (!"COMPLETED".equals(o.status())) {
            return o.s().cashReceived();
        }
        return jdbc.sql("""
                SELECT kind, amount_received FROM order_payment_event
                 WHERE store_id = :s AND order_id = :o AND kind LIKE 'CASH\\_%'
                 ORDER BY occurred_at DESC, id DESC LIMIT 1
                """).param("s", o.storeId()).param("o", o.id())
                .query((rs, n) -> "CASH_CORRECTED".equals(rs.getString(1)) ? rs.getBigDecimal(2) : null).optional()
                .map(a -> a.setScale(o.s().cashReceived().scale(), java.math.RoundingMode.UNNECESSARY))
                .orElse(o.s().cashReceived());
    }

    /** proposeRefundCorrection (RD-V07): REQUIRED or ACKNOWLEDGED, 0 ≤ proposed < amount, reason required. */
    void proposeRefund(OrderRecords.Row o, AftersalesRecords.RefundRow f, UUID sellerId, AftersalesViews.RefundCorrectionCreate body) {
        String reason = OrderSettlement.note(body.reason(), "reason", true);
        if (body.proposedAmount() == null || !OrderSettlement.amountFormat(body.proposedAmount())) {
            throw new FieldValidationException("proposedAmount", "VALIDATION_FAILED", "Enter the corrected amount, for example 12.50.");
        }
        BigDecimal proposed = OrderSettlement.amount(body.proposedAmount(), f.currency(), "proposedAmount");
        if (!Set.of("REQUIRED", "ACKNOWLEDGED").contains(f.status())) {
            throw OrderErrors.invalidTransition(f.status());
        }
        // Review finding 6: an obligation that already is an approved correction is not corrected again (no correction chains).
        if ("CORRECTED".equals(f.reason())) {
            throw OrderErrors.invalidTransition("CORRECTED");
        }
        if (proposed.signum() < 0 || proposed.compareTo(f.amount()) >= 0) {
            throw new FieldValidationException("proposedAmount", "VALIDATION_FAILED", "Enter an amount below the amount owed (0 removes it).");
        }
        requireNonePending(o);
        insert(o, "REFUND_OBLIGATION", f.id(), f.currency(), f.amount(), proposed, reason, sellerId);
    }

    private UUID insert(OrderRecords.Row o, String kind, UUID refundId, String currency, BigDecimal original, BigDecimal proposed, String reason,
                        UUID sellerId) {
        Instant now = journal.now();
        UUID id = journal.newId();
        // The stored version is the one after this proposal's own bump: any later order change makes the correction stale.
        long version = o.version() + 1;
        journal.bumpVersion(o.storeId(), o.id());
        jdbc.sql("""
                INSERT INTO financial_correction (id, store_id, order_id, kind, refund_obligation_id, currency, original_amount, proposed_amount,
                    reason, status, order_version, requested_by, requested_at)
                VALUES (:id, :s, :o, :k, :f, :c, :orig, :prop, :reason, 'PENDING', :v, :by, :now)
                """).param("id", id).param("s", o.storeId()).param("o", o.id()).param("k", kind).param("f", refundId).param("c", currency)
                .param("orig", original).param("prop", proposed).param("reason", reason).param("v", version).param("by", sellerId)
                .param("now", Timestamp.from(now)).update();
        // A case left open by an earlier stale correction is superseded by the new proposal's case.
        jdbc.sql("""
                UPDATE order_escalation e SET status = 'RESOLVED', resolved_at = :now, resolution_code = 'NO_FURTHER_ACTION',
                       resolution_note = 'Superseded by a new correction proposal.', version = version + 1
                 WHERE e.store_id = :s AND e.order_id = :o AND e.kind = 'FINANCIAL_CORRECTION' AND e.status <> 'RESOLVED'
                   AND EXISTS (SELECT 1 FROM financial_correction c WHERE c.id = e.correction_id AND c.status <> 'PENDING')
                """).param("now", Timestamp.from(now)).param("s", o.storeId()).param("o", o.id()).update();
        escalations.open(o, "FINANCIAL_CORRECTION", "CASH_AMOUNT".equals(kind) ? "CASH_CORRECTION" : "REFUND_REDUCTION", refundId, id,
                AuditEntry.ActorType.SELLER, sellerId);
        journal.history(o.storeId(), o.id(), "CASH_AMOUNT".equals(kind) ? "PAYMENT" : "REFUND", null, "CORRECTION_PENDING", "SELLER", sellerId,
                "CORRECTION_PROPOSED", reason, now);
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), "payment.correction_proposed", "financial_correction",
                id.toString(), AuditEntry.Outcome.SUCCESS, kind, Map.of("reference", o.reference(), "original", original.toPlainString(),
                "proposed", proposed.toPlainString(), "currency", currency)));
        return id;
    }

    // ================================================================ administrator decision

    /**
     * APPROVE_CORRECTION or REJECT_CORRECTION under the order lock (held by the caller); the correction row is locked here.
     * Returns a refusal for a stale correction (already marked STALE in this transaction, which commits).
     */
    Decision decide(OrderRecords.Row o, UUID correctionId, boolean approve, UUID adminId, String note) {
        AftersalesRecords.CorrectionRow c = aftersales.correction(o.storeId(), correctionId, true).orElseThrow(OrderErrors::notFound);
        if (!"PENDING".equals(c.status())) {
            throw OrderErrors.invalidTransition(c.status());
        }
        Instant now = journal.now();
        if (!approve) {
            finish(c, "REJECTED", adminId, note, now);
            journal.bumpVersion(o.storeId(), o.id());
            journal.history(o.storeId(), o.id(), "CASH_AMOUNT".equals(c.kind()) ? "PAYMENT" : "REFUND", "CORRECTION_PENDING", "CORRECTION_REJECTED",
                    "ADMIN", adminId, "CORRECTION_REJECTED", note, now);
            audit(o, c, adminId, "payment.correction_rejected", now);
            if (OrderGuards.confirmed(o)) {
                transitions.completeIfSettled(o.storeId(), o.id(), "ADMIN", adminId);
            }
            return Decision.APPLIED;
        }
        String stale = staleness(o, c);
        if (stale != null) {
            finish(c, "STALE", adminId, "STALE: " + stale + (note == null ? "" : " — " + note), now);
            audit.record(new AuditEntry(AuditEntry.ActorType.ADMIN, adminId, o.storeId(), "payment.correction_stale", "financial_correction",
                    c.id().toString(), AuditEntry.Outcome.REFUSED, stale, Map.of("reference", o.reference())));
            return new Decision(OrderErrors.correctionStale());
        }
        finish(c, "APPROVED", adminId, note, now);
        String combined = c.reason() + (note == null ? "" : " / Administrator: " + note);
        if ("CASH_AMOUNT".equals(c.kind())) {
            applyCash(o, c, adminId, combined, now);
        } else {
            AftersalesRecords.RefundRow f = aftersales.refund(o.storeId(), c.refundId(), true).orElseThrow(OrderErrors::notFound);
            refunds.applyCorrection(o, f, c.id(), c.proposed(), adminId, combined);
        }
        audit(o, c, adminId, "payment.correction_approved", now);
        return Decision.APPLIED;
    }

    /**
     * Why the correction can no longer be applied, or null (review finding 4): staleness follows the affected record, not the
     * whole order version, so unrelated order actions (refund acknowledgment, notes, fulfillment steps) do not invalidate it. Cash:
     * the order still holds collected cash and the effective recorded cash still equals the original. Refund: the obligation is
     * still REQUIRED or ACKNOWLEDGED with the original amount and not already corrected.
     */
    private String staleness(OrderRecords.Row o, AftersalesRecords.CorrectionRow c) {
        if ("CASH_AMOUNT".equals(c.kind())) {
            BigDecimal effective = OrderGuards.confirmed(o) || OrderGuards.mayCorrectCompletedCash(o) ? effectiveCash(o) : null;
            return effective == null || effective.compareTo(c.original()) != 0 ? "CASH_CHANGED" : null;
        }
        AftersalesRecords.RefundRow f = aftersales.refund(o.storeId(), c.refundId(), true).orElse(null);
        if (f == null || !Set.of("REQUIRED", "ACKNOWLEDGED").contains(f.status()) || f.amount().compareTo(c.original()) != 0
                || f.correctedByCorrectionId() != null) {
            return "REFUND_CHANGED";
        }
        return null;
    }

    private void applyCash(OrderRecords.Row o, AftersalesRecords.CorrectionRow c, UUID adminId, String note, Instant now) {
        BigDecimal previous = c.original();
        BigDecimal next = c.proposed();
        // A completed order keeps cash_received = order total (completion guard): the corrected count is recorded in the
        // CASH_CORRECTED event and its difference becomes a CASH_EXCESS obligation or a shortfall case below.
        int updated = jdbc.sql("""
                UPDATE customer_order SET cash_received = CASE WHEN status = 'COMPLETED' THEN cash_received ELSE :next END, version = version + 1
                 WHERE store_id = :s AND id = :id AND ((status = 'CONFIRMED' AND cash_received = :prev) OR status = 'COMPLETED')
                """).param("next", next).param("s", o.storeId()).param("id", o.id()).param("prev", previous).update();
        if (updated != 1) {
            throw new IllegalStateException("Order " + o.id() + " changed concurrently");
        }
        UUID eventId = journal.newId();
        jdbc.sql("""
                INSERT INTO order_payment_event (id, store_id, order_id, kind, amount_received, currency_received, previous_amount, note,
                    actor_type, actor_id, occurred_at)
                VALUES (:id, :s, :o, 'CASH_CORRECTED', :amt, :cur, :prev, :note, 'SELLER', :aid, :now)
                """).param("id", eventId).param("s", o.storeId()).param("o", o.id()).param("amt", next).param("cur", o.currency())
                .param("prev", previous).param("note", note).param("aid", c.requestedBy()).param("now", Timestamp.from(now)).update();
        journal.history(o.storeId(), o.id(), "PAYMENT", o.paymentStatus(), o.paymentStatus(), "ADMIN", adminId, "CASH_CORRECTED", note, now);
        if (OrderGuards.confirmed(o)) {
            transitions.completeIfSettled(o.storeId(), o.id(), "ADMIN", adminId);
            return;
        }
        // COMPLETED stays COMPLETED; the original records are kept. The change is measured against the effective cash before this
        // correction, so a later correction never re-creates an excess already owed: only an increase of the excess creates a new
        // CASH_EXCESS obligation. A reduced excess does not reduce an existing obligation (that is the customer's money; the
        // seller may propose a refund correction for an administrator). A shortfall opens a case (once while one is open).
        BigDecimal total = o.orderTotal();
        BigDecimal newExcess = next.subtract(total).max(BigDecimal.ZERO).subtract(previous.subtract(total).max(BigDecimal.ZERO));
        OrderRecords.Row fresh = records.byId(o.storeId(), o.id(), false).orElseThrow();
        if (newExcess.signum() > 0) {
            refunds.create(fresh, "CASH_EXCESS", eventId, o.currency(), newExcess, null, "NOT_APPLICABLE", "ADMIN", adminId, now);
        }
        if (next.compareTo(total) < 0) {
            escalations.open(fresh, "CASH_DIFFERENCE", "POST_COMPLETION_SHORTFALL", null, AuditEntry.ActorType.ADMIN, adminId);
        }
    }

    private void finish(AftersalesRecords.CorrectionRow c, String to, UUID adminId, String note, Instant now) {
        int updated = jdbc.sql("""
                UPDATE financial_correction SET status = :to, decided_by = :by, decided_at = :now, decision_note = :note
                 WHERE id = :id AND status = 'PENDING'
                """).param("to", to).param("by", adminId).param("now", Timestamp.from(now)).param("note", note == null ? to : note)
                .param("id", c.id()).update();
        if (updated != 1) {
            throw OrderErrors.invalidTransition(c.status());
        }
    }

    private void audit(OrderRecords.Row o, AftersalesRecords.CorrectionRow c, UUID adminId, String action, Instant now) {
        Map<String, Object> details = new HashMap<>();
        details.put("reference", o.reference());
        details.put("kind", c.kind());
        details.put("original", c.original().toPlainString());
        details.put("proposed", c.proposed().toPlainString());
        details.put("currency", c.currency());
        audit.record(new AuditEntry(AuditEntry.ActorType.ADMIN, adminId, o.storeId(), action, "financial_correction", c.id().toString(),
                AuditEntry.Outcome.SUCCESS, null, details));
    }

    /** Escalation detail (RD-V07): the correction with the difference before and after, and the affected refund. */
    AftersalesViews.CorrectionDetail detail(OrderRecords.Row o, UUID correctionId) {
        return aftersales.correction(o.storeId(), correctionId, false).map(c -> {
            String cur = c.currency();
            AftersalesViews.RefundView refund = c.refundId() == null ? null
                    : aftersales.refund(o.storeId(), c.refundId(), false).map(f -> aftersales.view(f, java.util.List.of())).orElse(null);
            boolean cash = "CASH_AMOUNT".equals(c.kind());
            BigDecimal before = cash ? c.original().subtract(o.orderTotal()) : c.original();
            BigDecimal after = cash ? c.proposed().subtract(o.orderTotal()) : c.proposed();
            return new AftersalesViews.CorrectionDetail(c.id(), c.kind(), c.status(), com.telecart.store.StoreViews.Money.of(c.original(), cur),
                    com.telecart.store.StoreViews.Money.of(c.proposed(), cur), com.telecart.store.StoreViews.Money.of(before, cur),
                    com.telecart.store.StoreViews.Money.of(after, cur), refund, c.reason(), c.requestedAt(), c.decidedAt(), c.decisionNote());
        }).orElse(null);
    }
}
