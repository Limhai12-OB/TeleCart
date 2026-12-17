package com.telecart.platform.outbox;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

/**
 * Claiming and completion of outbox events (TD-022 §1). Workers claim disjoint batches with
 * {@code FOR UPDATE SKIP LOCKED}; expired claims are reclaimed; an event is not claimed while an
 * earlier event of the same aggregate is unfinished (per-aggregate ordering). Delivery is
 * at-least-once; consumers must be idempotent. The relay/scheduler itself arrives with the first
 * consumer (IM5); no external message is sent in IM0.
 */
@Component
public class OutboxStore {

    static final int MAX_ERROR_LENGTH = 500;

    private final JdbcClient jdbc;

    public OutboxStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional
    public List<ClaimedOutboxEvent> claimDue(String workerId, int limit, Duration claimDuration) {
        return jdbc.sql("""
                UPDATE outbox_event e
                   SET status = 'PROCESSING', claimed_by = :worker,
                       claimed_until = now() + make_interval(secs => :claimSeconds), attempts = e.attempts + 1
                 WHERE e.id IN (
                       SELECT c.id FROM outbox_event c
                        WHERE (c.status = 'PENDING' OR (c.status = 'PROCESSING' AND c.claimed_until < now()))
                          AND c.next_attempt_at <= now()
                          AND NOT EXISTS (SELECT 1 FROM outbox_event p
                                           WHERE p.aggregate_id = c.aggregate_id
                                             AND p.status IN ('PENDING', 'PROCESSING')
                                             AND (p.occurred_at, p.id) < (c.occurred_at, c.id))
                        ORDER BY c.occurred_at, c.id
                        LIMIT :limit
                        FOR UPDATE SKIP LOCKED)
                RETURNING e.id, e.event_type, e.event_version, e.aggregate_type, e.aggregate_id, e.store_id,
                          e.payload::text AS payload, e.correlation_id, e.attempts
                """)
                .param("worker", workerId)
                .param("claimSeconds", claimDuration.toSeconds())
                .param("limit", limit)
                .query((rs, n) -> new ClaimedOutboxEvent(
                        rs.getObject("id", UUID.class), rs.getString("event_type"), rs.getInt("event_version"),
                        rs.getString("aggregate_type"), rs.getObject("aggregate_id", UUID.class),
                        rs.getObject("store_id", UUID.class), rs.getString("payload"),
                        rs.getString("correlation_id"), rs.getInt("attempts")))
                .list();
    }

    @Transactional
    public boolean markDone(UUID id, String workerId) {
        return jdbc.sql("""
                UPDATE outbox_event SET status = 'DONE', processed_at = now(), claimed_by = NULL,
                       claimed_until = NULL, last_error = NULL
                 WHERE id = :id AND status = 'PROCESSING' AND claimed_by = :worker
                """).param("id", id).param("worker", workerId).update() == 1;
    }

    /**
     * Records a failed attempt: retried after {@code retryAfter}, or marked FAILED once
     * {@code maxAttempts} is reached. The error text is truncated; callers must not pass secrets.
     */
    @Transactional
    public boolean markAttemptFailed(UUID id, String workerId, String error, Duration retryAfter, int maxAttempts) {
        String sanitized = error == null ? null
                : error.length() > MAX_ERROR_LENGTH ? error.substring(0, MAX_ERROR_LENGTH) : error;
        return jdbc.sql("""
                UPDATE outbox_event
                   SET status = CASE WHEN attempts >= :max THEN 'FAILED' ELSE 'PENDING' END,
                       next_attempt_at = now() + make_interval(secs => :retrySeconds),
                       claimed_by = NULL, claimed_until = NULL, last_error = :error
                 WHERE id = :id AND status = 'PROCESSING' AND claimed_by = :worker
                """)
                .param("id", id).param("worker", workerId).param("error", sanitized)
                .param("retrySeconds", retryAfter.toSeconds()).param("max", maxAttempts)
                .update() == 1;
    }
}
