package com.telecart.identity.token;

import com.telecart.platform.crypto.Digests;
import com.telecart.platform.crypto.SecureTokens;
import com.telecart.platform.id.IdGenerator;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/**
 * Single-use, expiring tokens (NFR-SEC-018). Only SHA-256 digests are stored; consumption is one
 * conditional UPDATE, so concurrent attempts consume a token at most once. Issuing a token
 * supersedes earlier outstanding tokens of the same purpose and subject.
 */
@Component
public class OneTimeTokens {

    public enum Purpose { PASSWORD_RESET, EMAIL_VERIFICATION, EMAIL_CODE, TELEGRAM_VERIFICATION, BOT_LINK }

    public record Consumed(UUID subjectId, byte[] boundValueHash) {
    }

    private final JdbcClient jdbc;
    private final IdGenerator ids;
    private final Clock clock;

    public OneTimeTokens(JdbcClient jdbc, IdGenerator ids, Clock clock) {
        this.jdbc = jdbc;
        this.ids = ids;
        this.clock = clock;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public String issue(Purpose purpose, String subjectType, UUID subjectId, Duration ttl, String boundValue) {
        Instant now = clock.instant();
        invalidateOutstanding(purpose, subjectType, subjectId);
        String token = SecureTokens.newToken();
        jdbc.sql("""
                INSERT INTO one_time_token (id, purpose, subject_type, subject_id, token_hash, bound_value_hash, expires_at, created_at)
                VALUES (:id, :p, :st, :sid, :h, :b, :exp, :now)
                """).param("id", ids.newId()).param("p", purpose.name()).param("st", subjectType).param("sid", subjectId)
                .param("h", SecureTokens.digest(token)).param("b", boundValue == null ? null : Digests.sha256(boundValue))
                .param("exp", Timestamp.from(now.plus(ttl))).param("now", Timestamp.from(now)).update();
        return token;
    }

    /** Subject of a currently valid token, without consuming it. */
    @Transactional(propagation = Propagation.MANDATORY)
    public Optional<UUID> peek(Purpose purpose, String token) {
        if (token == null || token.length() < 32 || token.length() > 128) {
            return Optional.empty();
        }
        return jdbc.sql("""
                SELECT subject_id FROM one_time_token
                 WHERE token_hash = :h AND purpose = :p AND consumed_at IS NULL AND expires_at > :now
                """).param("h", SecureTokens.digest(token)).param("p", purpose.name())
                .param("now", Timestamp.from(clock.instant())).query(UUID.class).optional();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public Optional<Consumed> consume(Purpose purpose, String token) {
        if (token == null || token.length() < 32 || token.length() > 128) {
            return Optional.empty();
        }
        Instant now = clock.instant();
        return jdbc.sql("""
                UPDATE one_time_token SET consumed_at = :now
                 WHERE token_hash = :h AND purpose = :p AND consumed_at IS NULL AND expires_at > :now
                RETURNING subject_id, bound_value_hash
                """).param("now", Timestamp.from(now)).param("h", SecureTokens.digest(token)).param("p", purpose.name())
                .query((rs, n) -> new Consumed(rs.getObject(1, UUID.class), rs.getBytes(2))).optional();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void invalidateOutstanding(Purpose purpose, String subjectType, UUID subjectId) {
        jdbc.sql("""
                UPDATE one_time_token SET consumed_at = :now
                 WHERE subject_type = :st AND subject_id = :sid AND purpose = :p AND consumed_at IS NULL
                """).param("now", Timestamp.from(clock.instant())).param("st", subjectType).param("sid", subjectId)
                .param("p", purpose.name()).update();
    }
}
