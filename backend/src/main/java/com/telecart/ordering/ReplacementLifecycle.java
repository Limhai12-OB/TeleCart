package com.telecart.ordering;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/**
 * Effects of a replacement order's end or completion on its exchange (PROMPT-017.1 §2.3, RD-V02), in the transaction of the
 * replacement's own transition. Lock order: {@link OrderRecords#byId} / {@code byReference} with {@code lock} already locked the
 * original order row right after the replacement row, before any reservation or stock work (replacement → original →
 * proposal/request → inventory balances); the re-lock of the original here is a no-op. Paths on the original order lock
 * original → request/proposal → balances and never lock a replacement row, so no two paths wait on each other in opposite order.
 *
 * <ul>
 *   <li>Completion: the proposal becomes COMPLETED; the EXCHANGE or FAULT_CLAIM request becomes RESOLVED with resolution
 *       EXCHANGED.</li>
 *   <li>Ended before handover: the proposal becomes CANCELLED; the request stays INSPECTED with no active proposal, so the seller
 *       may propose again or resolve it as a refund. No obligation is created here; money paid on the replacement is refunded by
 *       the replacement's own paths.</li>
 * </ul>
 */
@Component
class ReplacementLifecycle {

    private final JdbcClient jdbc;
    private final OrderJournal journal;
    private final OrderRecords records;
    private final AuditRecorder audit;

    ReplacementLifecycle(JdbcClient jdbc, OrderJournal journal, OrderRecords records, AuditRecorder audit) {
        this.jdbc = jdbc;
        this.journal = journal;
        this.records = records;
        this.audit = audit;
    }

    void completed(OrderRecords.Row replacement) {
        if (!replacement.replacement()) {
            return;
        }
        OrderRecords.Row origin = records.byId(replacement.storeId(), replacement.originOrderId(), true).orElseThrow();
        Instant now = journal.now();
        UUID returnId = settle(replacement, "COMPLETED");
        if (returnId == null) {
            return;
        }
        int resolved = jdbc.sql("""
                UPDATE return_request SET status = 'RESOLVED', resolved_at = :now, resolution = 'EXCHANGED', version = version + 1
                 WHERE store_id = :s AND id = :id AND status = 'INSPECTED' AND kind IN ('EXCHANGE', 'FAULT_CLAIM')
                """).param("now", Timestamp.from(now)).param("s", origin.storeId()).param("id", returnId).update();
        journal.bumpVersion(origin.storeId(), origin.id());
        if (resolved == 1) {
            journal.history(origin.storeId(), origin.id(), "RETURN", "INSPECTED", "RESOLVED", "SYSTEM", null, "EXCHANGED", null, now);
            journal.customerNotice(origin.storeId(), origin.id(), "RETURN_RESOLVED", Map.of());
        }
        audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, origin.storeId(), "order.exchange_completed", "exchange_proposal",
                replacement.exchangeProposalId().toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("reference", origin.reference(),
                "replacement", replacement.reference(), "requestResolved", resolved == 1)));
    }

    void ended(OrderRecords.Row replacement, String endReason) {
        if (!replacement.replacement()) {
            return;
        }
        OrderRecords.Row origin = records.byId(replacement.storeId(), replacement.originOrderId(), true).orElseThrow();
        if (settle(replacement, "CANCELLED") == null) {
            return;
        }
        journal.bumpVersion(origin.storeId(), origin.id());
        audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, origin.storeId(), "order.exchange_cancelled", "exchange_proposal",
                replacement.exchangeProposalId().toString(), AuditEntry.Outcome.SUCCESS, endReason, Map.of("reference", origin.reference(),
                "replacement", replacement.reference())));
    }

    /** ACCEPTED → {@code to}, once; returns the proposal's return request, or null when it was not ACCEPTED. */
    private UUID settle(OrderRecords.Row replacement, String to) {
        return jdbc.sql("""
                UPDATE exchange_proposal SET status = :to WHERE store_id = :s AND id = :id AND status = 'ACCEPTED'
                RETURNING return_request_id
                """).param("to", to).param("s", replacement.storeId()).param("id", replacement.exchangeProposalId()).query(UUID.class)
                .optional().orElse(null);
    }
}
