package com.telecart.platform.outbox;

import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.web.CorrelationId;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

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
}
