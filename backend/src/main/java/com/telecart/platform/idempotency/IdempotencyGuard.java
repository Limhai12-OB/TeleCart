package com.telecart.platform.idempotency;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.Arrays;
import java.util.UUID;

/**
 * Idempotency-Key handling (ADR-018). {@link #begin} is the first statement of a command
 * transaction: it inserts the key or reports how an earlier use of the key ended.
 */
@Component
public class IdempotencyGuard {

    public enum Outcome { NEW, REPLAY, IN_PROGRESS, KEY_REUSED_WITH_DIFFERENT_REQUEST }

    public record Result(Outcome outcome, Integer storedStatus, String storedBodyJson, UUID resourceId) {
    }

    private final JdbcClient jdbc;

    public IdempotencyGuard(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public Result begin(IdempotencyScope scope, UUID actorId, UUID key, String operationId, byte[] requestHash,
                        Duration retention) {
        int inserted = jdbc.sql("""
                INSERT INTO idempotency_record (scope, actor_id, idempotency_key, operation_id, request_hash, expires_at)
                VALUES (:scope, :actor, :key, :op, :hash, now() + make_interval(secs => :ttl))
                ON CONFLICT DO NOTHING
                """)
                .param("scope", scope.name()).param("actor", actorId).param("key", key).param("op", operationId)
                .param("hash", requestHash).param("ttl", retention.toSeconds())
                .update();
        if (inserted == 1) {
            return new Result(Outcome.NEW, null, null, null);
        }
        return jdbc.sql("""
                SELECT operation_id, request_hash, response_status, response_body::text AS body, resource_id
                  FROM idempotency_record WHERE scope = :scope AND actor_id = :actor AND idempotency_key = :key
                """)
                .param("scope", scope.name()).param("actor", actorId).param("key", key)
                .query((rs, n) -> {
                    boolean same = operationId.equals(rs.getString("operation_id"))
                            && Arrays.equals(requestHash, rs.getBytes("request_hash"));
                    if (!same) {
                        return new Result(Outcome.KEY_REUSED_WITH_DIFFERENT_REQUEST, null, null, null);
                    }
                    Integer status = (Integer) rs.getObject("response_status", Integer.class);
                    return status == null
                            ? new Result(Outcome.IN_PROGRESS, null, null, null)
                            : new Result(Outcome.REPLAY, status, rs.getString("body"),
                                    rs.getObject("resource_id", UUID.class));
                })
                .single();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void complete(IdempotencyScope scope, UUID actorId, UUID key, int status, String bodyJson, UUID resourceId) {
        jdbc.sql("""
                UPDATE idempotency_record SET response_status = :status, response_body = CAST(:body AS jsonb),
                       resource_id = :resource
                 WHERE scope = :scope AND actor_id = :actor AND idempotency_key = :key AND response_status IS NULL
                """)
                .param("status", status).param("body", bodyJson).param("resource", resourceId)
                .param("scope", scope.name()).param("actor", actorId).param("key", key)
                .update();
    }

    /** SHA-256 of a canonical request representation. */
    /** Releases a reserved key whose command failed, so the client can retry with the same key. */
    public void release(IdempotencyScope scope, UUID actorId, UUID key) {
        jdbc.sql("DELETE FROM idempotency_record WHERE scope = :scope AND actor_id = :actor AND idempotency_key = :key AND response_status IS NULL")
                .param("scope", scope.name()).param("actor", actorId).param("key", key).update();
    }

    public static byte[] hash(String canonicalRequest) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(canonicalRequest.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
