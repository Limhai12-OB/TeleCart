package com.telecart.identity.session;

import com.telecart.platform.crypto.SecureTokens;
import com.telecart.platform.id.IdGenerator;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/** Customer bearer sessions (TD-016 §3): opaque 256-bit token, digest stored, at most 24 hours. */
@Component
public class CustomerSessionStore {

    public record CustomerSession(UUID sessionId, UUID customerId) {
    }

    private final JdbcClient jdbc;
    private final IdGenerator ids;
    private final Clock clock;

    public CustomerSessionStore(JdbcClient jdbc, IdGenerator ids, Clock clock) {
        this.jdbc = jdbc;
        this.ids = ids;
        this.clock = clock;
    }

    public IssuedSecret create(UUID customerId, Instant initDataAuthDate, Duration lifetime) {
        Instant now = clock.instant();
        UUID id = ids.newId();
        String token = SecureTokens.newToken();
        Instant expires = now.plus(lifetime);
        jdbc.sql("""
                INSERT INTO customer_session (id, customer_id, token_hash, init_data_auth_date, created_at, expires_at)
                VALUES (:id, :c, :h, :auth, :now, :exp)
                """).param("id", id).param("c", customerId).param("h", SecureTokens.digest(token))
                .param("auth", Timestamp.from(initDataAuthDate)).param("now", Timestamp.from(now))
                .param("exp", Timestamp.from(expires)).update();
        return new IssuedSecret(id, token, expires);
    }

    public Optional<CustomerSession> resolve(String token) {
        if (token == null || token.length() < 32 || token.length() > 200) {
            return Optional.empty();
        }
        return jdbc.sql("""
                SELECT s.id, s.customer_id FROM customer_session s JOIN customer_identity c ON c.id = s.customer_id
                 WHERE s.token_hash = :h AND s.revoked_at IS NULL AND s.expires_at > :now AND c.anonymized_at IS NULL
                """).param("h", SecureTokens.digest(token)).param("now", Timestamp.from(clock.instant()))
                .query((rs, n) -> new CustomerSession(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class))).optional();
    }

    public void revoke(UUID sessionId) {
        jdbc.sql("UPDATE customer_session SET revoked_at = :now WHERE id = :id AND revoked_at IS NULL")
                .param("now", Timestamp.from(clock.instant())).param("id", sessionId).update();
    }
}
