package com.telecart.ordering;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * Opens and closes administrator cases (order_escalation; OI-097, FR-PAY-027, OI-095, FR-RET-020, OI-098). A case is only a
 * record that needs attention: opening one never changes the order, the payment, the stock or a refund amount. At most one
 * open case exists per order, kind and refund (unique index); every caller holds the order row lock, so the existence check
 * and the insert cannot race. Administrator actions are in {@link AdminEscalations}.
 */
@Component
class OrderEscalations {

    static final Set<String> KINDS = Set.of("PAYMENT_RECONCILIATION", "PAYMENT_MISMATCH", "CASH_DIFFERENCE", "REFUND_DISPUTE", "REFUND_OVERDUE",
            "SELLER_LOCKDOWN", "FINANCIAL_CORRECTION", "FAULT_CLAIM_DECLINED");

    private final JdbcClient jdbc;
    private final OrderJournal journal;
    private final AuditRecorder audit;

    OrderEscalations(JdbcClient jdbc, OrderJournal journal, AuditRecorder audit) {
        this.jdbc = jdbc;
        this.journal = journal;
        this.audit = audit;
    }

    /** Opens a case unless one is already open for this order, kind and refund. Returns the new case id, or empty. */
    Optional<UUID> open(OrderRecords.Row o, String kind, String reason, UUID refundId, AuditEntry.ActorType actorType, UUID actorId) {
        return open(o, kind, reason, refundId, null, actorType, actorId);
    }

    /** {@code correctionId}: required for (and only for) FINANCIAL_CORRECTION cases (RD-V07). */
    Optional<UUID> open(OrderRecords.Row o, String kind, String reason, UUID refundId, UUID correctionId, AuditEntry.ActorType actorType,
                        UUID actorId) {
        if (!KINDS.contains(kind) || ("FINANCIAL_CORRECTION".equals(kind)) != (correctionId != null)) {
            throw new IllegalArgumentException("kind");
        }
        boolean exists = jdbc.sql("""
                SELECT EXISTS (SELECT 1 FROM order_escalation WHERE store_id = :s AND order_id = :o AND kind = :k AND status <> 'RESOLVED'
                                  AND refund_obligation_id IS NOT DISTINCT FROM CAST(:f AS uuid))
                """).param("s", o.storeId()).param("o", o.id()).param("k", kind).param("f", refundId).query(Boolean.class).single();
        if (exists) {
            return Optional.empty();
        }
        UUID id = journal.newId();
        Instant now = journal.now();
        OrderRecords.Settlement st = o.s();
        jdbc.sql("""
                INSERT INTO order_escalation (id, store_id, order_id, kind, status, reason_code, refund_obligation_id, payable_at, payment_deadline,
                    reconciliation_deadline, stock_hold_deadline, opened_at, correction_id)
                VALUES (:id, :s, :o, :k, 'OPEN', :r, :f, :pa, :pd, :rd, :hd, :now, :cid)
                """).param("id", id).param("cid", correctionId).param("s", o.storeId()).param("o", o.id()).param("k", kind).param("r", reason).param("f", refundId)
                .param("pa", ts(st.payableAt())).param("pd", ts(st.paymentDeadline())).param("rd", ts(st.reconciliationDeadline()))
                .param("hd", ts(st.stockHoldDeadline())).param("now", Timestamp.from(now)).update();
        audit.record(new AuditEntry(actorType, actorType == AuditEntry.ActorType.SYSTEM ? null : actorId, o.storeId(), "order.escalation_opened",
                "order_escalation", id.toString(), AuditEntry.Outcome.SUCCESS, reason, Map.of("reference", o.reference(), "kind", kind)));
        return Optional.of(id);
    }

    /** The seller closed a disputed refund (SM-10): its open REFUND_DISPUTE case is resolved as SELLER_RESOLVED. */
    int resolveRefundDispute(UUID storeId, UUID refundId, UUID sellerId, String note) {
        return jdbc.sql("""
                UPDATE order_escalation SET status = 'RESOLVED', resolved_by = :by, resolved_at = :now, resolution_code = 'SELLER_RESOLVED',
                       resolution_note = :note, version = version + 1
                 WHERE store_id = :s AND refund_obligation_id = :f AND kind = 'REFUND_DISPUTE' AND status <> 'RESOLVED'
                """).param("by", sellerId).param("now", Timestamp.from(journal.now())).param("note", note).param("s", storeId).param("f", refundId)
                .update();
    }

    private static Timestamp ts(Instant at) {
        return at == null ? null : Timestamp.from(at);
    }
}
