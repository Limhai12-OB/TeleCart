package com.telecart.identity.throttle;

import com.telecart.identity.config.IdentityProperties;
import com.telecart.platform.crypto.Digests;
import com.telecart.platform.crypto.SecretBox;
import com.telecart.platform.web.RateLimitedException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;

/**
 * PostgreSQL-backed throttling with progressive backoff (RD-D08, Checkpoint I5). State survives
 * restarts and is shared by all instances; keys are HMAC digests (no raw usernames or IPs).
 * Blocks are temporary only: there is no permanent lockout. Updates run in their own
 * transaction so failed attempts are counted even when the request itself fails.
 */
@Component
public class ThrottleService {

    private final JdbcClient jdbc;
    private final TransactionTemplate tx;
    private final IdentityProperties properties;
    private final Clock clock;
    private final byte[] keyMaterial;

    public ThrottleService(JdbcClient jdbc, PlatformTransactionManager tm, IdentityProperties properties, Clock clock,
                           SecretBox secrets) {
        this.jdbc = jdbc;
        this.tx = new TransactionTemplate(tm);
        this.tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.properties = properties;
        this.clock = clock;
        this.keyMaterial = secrets.derivedKey("auth-throttle-keys");
    }

    /** Throws {@link RateLimitedException} when the key is currently blocked. */
    public void check(String scope, String key) {
        Instant now = clock.instant();
        byte[] hash = keyHash(scope, key);
        jdbc.sql("SELECT blocked_until FROM auth_throttle WHERE scope = :s AND key_hash = :k")
                .param("s", scope).param("k", hash)
                .query((rs, n) -> rs.getObject(1, OffsetDateTime.class)).optional()
                .filter(until -> until != null && until.toInstant().isAfter(now))
                .ifPresent(until -> {
                    throw new RateLimitedException(Duration.between(now, until.toInstant()));
                });
    }

    /**
     * Counts one attempt. Returns true when this attempt reached the limit and started a block
     * (callers audit the start of a block once, not every hostile request).
     */
    public boolean record(String scope, String key) {
        IdentityProperties.ThrottlePolicy policy = policy(scope);
        Instant now = clock.instant();
        byte[] hash = keyHash(scope, key);
        Boolean blocked = tx.execute(status -> {
            jdbc.sql("""
                    INSERT INTO auth_throttle (scope, key_hash, attempts, window_started_at, block_count, updated_at)
                    VALUES (:s, :k, 0, :now, 0, :now) ON CONFLICT DO NOTHING
                    """).param("s", scope).param("k", hash).param("now", Timestamp.from(now)).update();
            Row row = jdbc.sql("""
                    SELECT attempts, window_started_at, blocked_until, block_count, updated_at
                      FROM auth_throttle WHERE scope = :s AND key_hash = :k FOR UPDATE
                    """).param("s", scope).param("k", hash)
                    .query((rs, n) -> new Row(rs.getInt(1), rs.getObject(2, OffsetDateTime.class).toInstant(),
                            rs.getObject(3, OffsetDateTime.class) == null ? null : rs.getObject(3, OffsetDateTime.class).toInstant(),
                            rs.getInt(4), rs.getObject(5, OffsetDateTime.class).toInstant()))
                    .single();
            int blockCount = row.updatedAt().isBefore(now.minus(Duration.ofHours(24))) ? 0 : row.blockCount();
            boolean windowExpired = !row.windowStartedAt().isAfter(now.minus(policy.window()));
            int attempts = windowExpired ? 1 : row.attempts() + 1;
            Instant windowStart = windowExpired ? now : row.windowStartedAt();
            Instant blockedUntil = row.blockedUntil();
            boolean startedBlock = false;
            if (attempts >= policy.maxAttempts()) {
                Duration block = policy.block().multipliedBy(1L << Math.min(blockCount, 16));
                if (block.compareTo(policy.maxBlock()) > 0) {
                    block = policy.maxBlock();
                }
                blockedUntil = now.plus(block);
                blockCount++;
                attempts = 0;
                windowStart = now;
                startedBlock = true;
            }
            jdbc.sql("""
                    UPDATE auth_throttle SET attempts = :a, window_started_at = :w, blocked_until = :b, block_count = :c,
                           updated_at = :now WHERE scope = :s AND key_hash = :k
                    """).param("a", attempts).param("w", Timestamp.from(windowStart))
                    .param("b", blockedUntil == null ? null : Timestamp.from(blockedUntil)).param("c", blockCount)
                    .param("now", Timestamp.from(now)).param("s", scope).param("k", hash).update();
            return startedBlock;
        });
        return Boolean.TRUE.equals(blocked);
    }

    /** check + record for request-count limits (registration, resend, reset requests). */
    public void consume(String scope, String key) {
        check(scope, key);
        record(scope, key);
    }

    /** Clears the counter after a successful authentication. */
    public void reset(String scope, String key) {
        byte[] hash = keyHash(scope, key);
        tx.executeWithoutResult(status -> jdbc.sql("DELETE FROM auth_throttle WHERE scope = :s AND key_hash = :k")
                .param("s", scope).param("k", hash).update());
    }

    private IdentityProperties.ThrottlePolicy policy(String scope) {
        IdentityProperties.ThrottlePolicy policy = properties.throttle().get(scope);
        if (policy == null) {
            throw new IllegalStateException("Unknown throttle scope " + scope);
        }
        return policy;
    }

    private byte[] keyHash(String scope, String key) {
        return Digests.hmacSha256(keyMaterial, (scope + "\u0000" + key).getBytes(StandardCharsets.UTF_8));
    }

    private record Row(int attempts, Instant windowStartedAt, Instant blockedUntil, int blockCount, Instant updatedAt) {
    }
}
