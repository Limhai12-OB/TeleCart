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

/**
 * Remembered seller devices (decision I2, RD-G08): at most 30 days. A remembered device only
 * lets the browser show the locked state with the username and submit the password to unlock;
 * it never authorizes any other request and never bypasses password re-entry.
 */
@Component
public class RememberedDevices {

    public record Device(UUID id, UUID sellerId, String username) {
    }

    private final JdbcClient jdbc;
    private final IdGenerator ids;
    private final Clock clock;

    public RememberedDevices(JdbcClient jdbc, IdGenerator ids, Clock clock) {
        this.jdbc = jdbc;
        this.ids = ids;
        this.clock = clock;
    }

    public IssuedSecret create(UUID sellerId, int credentialVersion, Duration lifetime, String label) {
        Instant now = clock.instant();
        UUID id = ids.newId();
        String secret = SecureTokens.newToken();
        Instant expires = now.plus(lifetime);
        jdbc.sql("""
                INSERT INTO remembered_device (id, seller_id, secret_hash, credential_version, label, created_at, last_used_at, expires_at)
                VALUES (:id, :s, :h, :cv, :l, :now, :now, :exp)
                """).param("id", id).param("s", sellerId).param("h", SecureTokens.digest(secret)).param("cv", credentialVersion)
                .param("l", label).param("now", Timestamp.from(now)).param("exp", Timestamp.from(expires)).update();
        return new IssuedSecret(id, secret, expires);
    }

    /** A valid (unrevoked, unexpired, same credential version, usable account) device. */
    public Optional<Device> resolve(String secret) {
        if (secret == null) {
            return Optional.empty();
        }
        return jdbc.sql("""
                SELECT d.id, d.seller_id, a.username_display FROM remembered_device d JOIN seller_account a ON a.id = d.seller_id
                 WHERE d.secret_hash = :h AND d.revoked_at IS NULL AND d.expires_at > :now
                   AND d.credential_version = a.credential_version AND a.restriction_status NOT IN ('SECURITY_LOCKDOWN', 'DEACTIVATED')
                """).param("h", SecureTokens.digest(secret)).param("now", Timestamp.from(clock.instant()))
                .query((rs, n) -> new Device(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3))).optional();
    }

    /** Replaces the device secret (on every unlock); the expiry is never extended. */
    public Optional<IssuedSecret> rotate(UUID id) {
        String secret = SecureTokens.newToken();
        Instant now = clock.instant();
        return jdbc.sql("UPDATE remembered_device SET secret_hash = :h, last_used_at = :now WHERE id = :id AND revoked_at IS NULL RETURNING expires_at")
                .param("h", SecureTokens.digest(secret)).param("now", Timestamp.from(now)).param("id", id)
                .query((rs, n) -> rs.getObject(1, java.time.OffsetDateTime.class).toInstant()).optional()
                .map(expires -> new IssuedSecret(id, secret, expires));
    }

    public void revoke(UUID id, String reason) {
        jdbc.sql("UPDATE remembered_device SET revoked_at = :now, revoke_reason = :r WHERE id = :id AND revoked_at IS NULL")
                .param("now", Timestamp.from(clock.instant())).param("r", reason).param("id", id).update();
    }

    public int revokeAll(UUID sellerId, String reason) {
        return jdbc.sql("UPDATE remembered_device SET revoked_at = :now, revoke_reason = :r WHERE seller_id = :s AND revoked_at IS NULL")
                .param("now", Timestamp.from(clock.instant())).param("r", reason).param("s", sellerId).update();
    }
}
