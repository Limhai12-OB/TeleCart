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
        return claimDue(workerId, limit, claimDuration, null);
    }

    /**
     * Claims only events whose type is in {@code eventTypes} (all types when null). Per-aggregate order is kept among the
     * consumer's own types: another consumer's earlier event that is waiting for a retry does not hold these back
     * (PROMPT-016B review finding 3: a quote reminder must not be delayed by a failing seller Telegram notice).
     */
    @Transactional
    public List<ClaimedOutboxEvent> claimDue(String workerId, int limit, Duration claimDuration, java.util.Collection<String> eventTypes) {
        return claimDue(workerId, limit, claimDuration, eventTypes, null);
    }

    /**
     * Like {@link #claimDue(String, int, Duration, java.util.Collection)}, but an event is due when its
     * {@code next_attempt_at} is at or before {@code dueBy} (the application clock). Scheduled events (a quote reminder,
     * PROMPT-016B) use it so their due time and the business deadline they are checked against come from the same clock
     * and are never claimed early because the database clock runs ahead (review finding 4). {@code null} means the
     * database clock, as for ordinary events.
     */
    @Transactional
    public List<ClaimedOutboxEvent> claimDue(String workerId, int limit, Duration claimDuration, java.util.Collection<String> eventTypes,
                                             java.time.Instant dueBy) {
        return jdbc.sql("""
                UPDATE outbox_event e
                   SET status = 'PROCESSING', claimed_by = :worker,
                       claimed_until = now() + make_interval(secs => :claimSeconds), attempts = e.attempts + 1
                 WHERE e.id IN (
                       SELECT c.id FROM outbox_event c
                        WHERE (c.status = 'PENDING' OR (c.status = 'PROCESSING' AND c.claimed_until < now()))
                          AND c.next_attempt_at <= COALESCE(CAST(:dueBy AS timestamptz), now())
                          AND (CAST(:filtered AS boolean) = false OR c.event_type IN (:types))
                          AND NOT EXISTS (SELECT 1 FROM outbox_event p
                                           WHERE p.aggregate_id = c.aggregate_id
                                             AND p.status IN ('PENDING', 'PROCESSING')
                                             AND (CAST(:filtered AS boolean) = false OR p.event_type IN (:types))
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
                .param("filtered", eventTypes != null)
                .param("dueBy", dueBy == null ? null : java.sql.Timestamp.from(dueBy))
                .param("types", eventTypes == null || eventTypes.isEmpty() ? List.of("-") : List.copyOf(eventTypes))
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
     * Completes an event and removes the listed payload fields (for example sealed secrets that
     * were only needed for delivery), so processed events keep no recoverable token material.
     */
    @Transactional
    public boolean markDoneAndScrub(UUID id, String workerId, String... payloadFields) {
        return jdbc.sql("""
                UPDATE outbox_event SET status = 'DONE', processed_at = now(), claimed_by = NULL,
                       claimed_until = NULL, last_error = NULL, payload = payload - CAST(:fields AS text[])
                 WHERE id = :id AND status = 'PROCESSING' AND claimed_by = :worker
                """).param("id", id).param("worker", workerId).param("fields", payloadFields).update() == 1;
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
