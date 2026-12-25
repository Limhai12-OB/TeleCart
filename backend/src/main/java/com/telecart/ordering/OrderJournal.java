package com.telecart.ordering;

import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.outbox.OutboxEventDraft;
import com.telecart.platform.outbox.OutboxWriter;
import com.telecart.platform.web.CorrelationId;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Status history rows and outbox events of an order, written in the caller's transaction (PROMPT-016A to PROMPT-016C).
 * Shared by the SM-04 transitions and the payment and fulfillment settlement so both record changes the same way.
 */
@Component
class OrderJournal {

    /**
     * One customer-facing notice per logical event (RD-T01): consumed only by {@link CustomerOrderNotices}, which decides
     * whether a Telegram message may be queued. Payload: orderId, storeId, notice and optional facts (no personal data).
     */
    static final String CUSTOMER_NOTICE_EVENT = "ordering.customer_notice";

    private final JdbcClient jdbc;
    private final OutboxWriter outbox;
    private final IdGenerator ids;
    private final Clock clock;
    private final JsonMapper json;

    OrderJournal(JdbcClient jdbc, OutboxWriter outbox, IdGenerator ids, Clock clock, JsonMapper json) {
        this.jdbc = jdbc;
        this.outbox = outbox;
        this.ids = ids;
        this.clock = clock;
        this.json = json;
    }

    /** Microsecond precision, as PostgreSQL stores it, so instants compared later round-trip exactly. */
    Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MICROS);
    }

    UUID newId() {
        return ids.newId();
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

    /**
     * PROMPT-017: an after-sales change (cancellation request, return, refund, cash adjustment) bumps the order version, so a
     * seller acting on an older view of the order is refused with ORDER_CHANGED. The caller holds the order row lock.
     */
    void bumpVersion(UUID storeId, UUID orderId) {
        int updated = jdbc.sql("UPDATE customer_order SET version = version + 1 WHERE store_id = :s AND id = :o").param("s", storeId)
                .param("o", orderId).update();
        if (updated != 1) {
            throw new IllegalStateException("Order " + orderId + " not found");
        }
    }

    void event(String type, UUID storeId, UUID orderId, Map<String, Object> extra) {
        outbox.append(draft(type, storeId, orderId, extra));
    }

    void eventDue(String type, UUID storeId, UUID orderId, Map<String, Object> extra, Instant dueAt) {
        outbox.appendDue(draft(type, storeId, orderId, extra), dueAt);
    }

    int cancelPending(String type, UUID orderId) {
        return outbox.cancelPending(type, orderId);
    }

    /** Queues the customer-facing notice {@code notice} (see {@link CustomerOrderNotices} for the codes). */
    void customerNotice(UUID storeId, UUID orderId, String notice, Map<String, Object> extra) {
        Map<String, Object> payload = new LinkedHashMap<>(extra);
        payload.put("notice", notice);
        event(CUSTOMER_NOTICE_EVENT, storeId, orderId, payload);
    }

    private OutboxEventDraft draft(String type, UUID storeId, UUID orderId, Map<String, Object> extra) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("orderId", orderId.toString());
        payload.put("storeId", storeId.toString());
        payload.putAll(extra);
        return new OutboxEventDraft(type, 1, "customer_order", orderId, storeId, "LIVE", json.writeValueAsString(payload), null);
    }
}
