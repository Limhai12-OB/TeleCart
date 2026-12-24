package com.telecart.platform.outbox;

import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.web.CorrelationId;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;

/**
 * Appends an event in the caller's transaction (ADR-019). Propagation MANDATORY: an event can
 * only be written together with the business change that caused it, so a rollback removes both.
 */
@Component
public class OutboxWriter {

    private final JdbcClient jdbc;
    private final IdGenerator ids;

    public OutboxWriter(JdbcClient jdbc, IdGenerator ids) {
        this.jdbc = jdbc;
        this.ids = ids;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public UUID append(OutboxEventDraft event) {
        UUID id = ids.newId();
        jdbc.sql("""
                INSERT INTO outbox_event (id, event_type, event_version, aggregate_type, aggregate_id, store_id,
                                          order_mode, payload, correlation_id, causation_id)
                VALUES (:id, :type, :version, :aggType, :aggId, :storeId, :mode, CAST(:payload AS jsonb),
                        :correlationId, :causationId)
                """)
                .param("id", id)
                .param("type", event.eventType())
                .param("version", event.eventVersion())
                .param("aggType", event.aggregateType())
                .param("aggId", event.aggregateId())
                .param("storeId", event.storeId())
                .param("mode", event.orderMode())
                .param("payload", event.payloadJson())
                .param("correlationId", CorrelationId.current().orElse(null))
                .param("causationId", event.causationId())
                .update();
        return id;
    }

    /**
     * Appends an event that must not be processed before {@code dueAt} (a scheduled reminder, PROMPT-016B). Its
     * {@code next_attempt_at} and {@code occurred_at} are both the due time, so {@link OutboxStore#claimDue} leaves it
     * alone until then and it does not hold back the aggregate's earlier, immediately due events (per-aggregate
     * ordering compares {@code occurred_at}). Same transaction rules as {@link #append}.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public UUID appendDue(OutboxEventDraft event, Instant dueAt) {
        UUID id = ids.newId();
        jdbc.sql("""
                INSERT INTO outbox_event (id, event_type, event_version, aggregate_type, aggregate_id, store_id,
                                          order_mode, payload, correlation_id, causation_id, occurred_at, next_attempt_at)
                VALUES (:id, :type, :version, :aggType, :aggId, :storeId, :mode, CAST(:payload AS jsonb),
                        :correlationId, :causationId, :due, :due)
                """)
                .param("id", id)
                .param("type", event.eventType())
                .param("version", event.eventVersion())
                .param("aggType", event.aggregateType())
                .param("aggId", event.aggregateId())
                .param("storeId", event.storeId())
                .param("mode", event.orderMode())
                .param("payload", event.payloadJson())
                .param("correlationId", CorrelationId.current().orElse(null))
                .param("causationId", event.causationId())
                .param("due", Timestamp.from(dueAt))
                .update();
        return id;
    }

    /**
     * Cancels the aggregate's unfinished events of one type in the caller's transaction (an obsolete scheduled
     * reminder, PROMPT-016B): they become DONE with {@code last_error = 'CANCELLED_OBSOLETE'} and are never delivered.
     * An event a worker has already claimed is also marked DONE, so that worker's later {@code markDone} finds nothing to
     * complete; the reminder handler locks the order row first, so it either runs before the cancelling transition or
     * sees the version is no longer open. Returns how many events were cancelled.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public int cancelPending(String eventType, UUID aggregateId) {
        return jdbc.sql("""
                UPDATE outbox_event SET status = 'DONE', processed_at = now(), claimed_by = NULL, claimed_until = NULL,
                       last_error = :reason
                 WHERE event_type = :type AND aggregate_id = :aggId AND status IN ('PENDING', 'PROCESSING')
                """).param("reason", CANCELLED_OBSOLETE).param("type", eventType).param("aggId", aggregateId).update();
    }

    /** {@code last_error} of an event cancelled by {@link #cancelPending}. */
    public static final String CANCELLED_OBSOLETE = "CANCELLED_OBSOLETE";
}
