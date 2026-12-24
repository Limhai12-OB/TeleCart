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

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * SM-04 transitions available in PROMPT-016A (STATE_MACHINES §5). Each runs in the caller's tenant transaction with the
 * order row already locked ({@code SELECT … FOR UPDATE}), so a transition, its history, its reservation effect, its audit
 * event and its outbox event commit together or not at all, and two competing transitions serialize on the row.
 *
 * <ul>
 *   <li>Pending confirmation → Expired (system, confirmation deadline passed, FR-ORDER-008).</li>
 *   <li>Pending confirmation → Cancelled (the order's customer, before confirmation, FR-RET-001).</li>
 * </ul>
 * Both release the order's reservations exactly once; on-hand stock is never changed here.
 */
@Component
class OrderTransitions {

    static final String REQUESTED_EVENT = "ordering.order.requested";
    static final String CANCELLED_EVENT = "ordering.order.cancelled";
    static final String EXPIRED_EVENT = "ordering.order.expired";

    private final JdbcClient jdbc;
    private final OrderReservations reservations;
    private final AuditRecorder audit;
    private final OutboxWriter outbox;
    private final IdGenerator ids;
    private final Clock clock;
    private final JsonMapper json;

    OrderTransitions(JdbcClient jdbc, OrderReservations reservations, AuditRecorder audit, OutboxWriter outbox, IdGenerator ids, Clock clock,
                     JsonMapper json) {
        this.jdbc = jdbc;
        this.reservations = reservations;
        this.audit = audit;
        this.outbox = outbox;
        this.ids = ids;
        this.clock = clock;
        this.json = json;
    }

    void history(UUID storeId, UUID orderId, String dimension, String from, String to, String actorType, UUID actorId, String reason,
                 Instant at) {
        jdbc.sql("""
                INSERT INTO order_status_history (id, store_id, order_id, dimension, from_state, to_state, actor_type, actor_id, reason_code,
                    correlation_id, occurred_at)
                VALUES (:id, :s, :o, :d, :f, :t, :a, :aid, :r, :c, :at)
                """).param("id", ids.newId()).param("s", storeId).param("o", orderId).param("d", dimension).param("f", from).param("t", to)
                .param("a", actorType).param("aid", actorId).param("r", reason).param("c", CorrelationId.current().orElse(null))
                .param("at", Timestamp.from(at)).update();
    }

    void event(String type, UUID storeId, UUID orderId, Map<String, Object> extra) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("orderId", orderId.toString());
        payload.put("storeId", storeId.toString());
        payload.putAll(extra);
        outbox.append(new OutboxEventDraft(type, 1, "customer_order", orderId, storeId, "LIVE", json.writeValueAsString(payload), null));
    }

    /** Customer cancels a pending request. The row must be locked and PENDING_CONFIRMATION. */
    void cancelByCustomer(OrderRecords.Row order, String reasonCode) {
        end(order, "CANCELLED", "CUSTOMER_CANCELLED", "CUSTOMER", order.customerId(), reasonCode);
        audit.record(new AuditEntry(AuditEntry.ActorType.CUSTOMER, order.customerId(), order.storeId(), "order.cancelled_by_customer",
                "customer_order", order.id().toString(), AuditEntry.Outcome.SUCCESS, reasonCode, Map.of("reference", order.reference())));
        event(CANCELLED_EVENT, order.storeId(), order.id(), Map.of("by", "CUSTOMER"));
    }

    /** The confirmation deadline passed. The row must be locked and PENDING_CONFIRMATION with a past deadline. */
    void expire(OrderRecords.Row order) {
        end(order, "EXPIRED", "CONFIRMATION_DEADLINE_PASSED", "SYSTEM", null, null);
        audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, order.storeId(), "order.expired", "customer_order",
                order.id().toString(), AuditEntry.Outcome.SUCCESS, "CONFIRMATION_DEADLINE_PASSED", Map.of("reference", order.reference())));
        event(EXPIRED_EVENT, order.storeId(), order.id(), Map.of());
    }

    private void end(OrderRecords.Row order, String to, String endReason, String actorType, UUID actorId, String reasonCode) {
        Instant now = clock.instant();
        int updated = jdbc.sql("""
                UPDATE customer_order SET status = :to, ended_at = :now, end_reason = :reason, version = version + 1
                 WHERE store_id = :s AND id = :id AND status = 'PENDING_CONFIRMATION'
                """).param("to", to).param("now", Timestamp.from(now)).param("reason", endReason).param("s", order.storeId())
                .param("id", order.id()).update();
        if (updated != 1) {
            throw new IllegalStateException("Order " + order.id() + " is no longer pending");
        }
        history(order.storeId(), order.id(), "ORDER", "PENDING_CONFIRMATION", to, actorType, actorId, reasonCode == null ? endReason : reasonCode,
                now);
        int released = reservations.release(order.storeId(), order.id(), endReason);
        if (released > 0) {
            history(order.storeId(), order.id(), "RESERVATION", "ACTIVE", "RELEASED", actorType, actorId, endReason, now);
        }
    }
}
