package com.telecart.identity.admin;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/** administrator persistence. MFA secrets are stored only as AES-GCM ciphertext. */
@Component
public class Administrators {

    public record Administrator(UUID id, String username, String displayName, String passwordHash, int credentialVersion,
                                String status, byte[] mfaSecretCiphertext, byte[] mfaPendingCiphertext, Long lastTotpStep) {
        @Override
        public String toString() {
            return "Administrator[id=" + id + ", username=" + username + ", status=" + status + "]";
        }
    }

    private static final String COLUMNS = "id, username, display_name, password_hash, credential_version, status, "
            + "mfa_secret_ciphertext, mfa_pending_secret_ciphertext, last_totp_step";

    private final JdbcClient jdbc;

    public Administrators(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public boolean insert(UUID id, String username, String displayName, String passwordHash, Instant now) {
        return jdbc.sql("""
                INSERT INTO administrator (id, username, display_name, password_hash, password_changed_at, status, created_at)
                VALUES (:id, :u, :d, :p, :now, 'PROVISIONED', :now) ON CONFLICT (username) DO NOTHING
                """).param("id", id).param("u", username).param("d", displayName).param("p", passwordHash)
                .param("now", Timestamp.from(now)).update() == 1;
    }

    public Optional<Administrator> byUsername(String username) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM administrator WHERE username = :u").param("u", username)
                .query(Administrators::map).optional();
    }

    public Optional<Administrator> byIdForUpdate(UUID id) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM administrator WHERE id = :id FOR UPDATE").param("id", id)
                .query(Administrators::map).optional();
    }

    public void setPendingSecret(UUID id, byte[] ciphertext) {
        jdbc.sql("UPDATE administrator SET mfa_pending_secret_ciphertext = :c WHERE id = :id").param("c", ciphertext).param("id", id).update();
    }

    public void completeEnrolment(UUID id, byte[] ciphertext, long step, Instant now) {
        jdbc.sql("""
                UPDATE administrator SET mfa_secret_ciphertext = :c, mfa_pending_secret_ciphertext = NULL, mfa_enrolled_at = :now,
                       last_totp_step = :step, status = 'ACTIVE', version = version + 1 WHERE id = :id
                """).param("c", ciphertext).param("now", Timestamp.from(now)).param("step", step).param("id", id).update();
    }

    /** Records a used TOTP step; false if an equal or newer step was already used (replay). */
    public boolean useStep(UUID id, long step) {
        return jdbc.sql("UPDATE administrator SET last_totp_step = :s WHERE id = :id AND (last_totp_step IS NULL OR last_totp_step < :s)")
                .param("s", step).param("id", id).update() == 1;
    }

    public void rehash(UUID id, String oldHash, String newHash) {
        jdbc.sql("UPDATE administrator SET password_hash = :n WHERE id = :id AND password_hash = :o")
                .param("n", newHash).param("id", id).param("o", oldHash).update();
    }

    private static Administrator map(ResultSet rs, int n) throws SQLException {
        long step = rs.getLong("last_totp_step");
        return new Administrator(rs.getObject("id", UUID.class), rs.getString("username"), rs.getString("display_name"),
                rs.getString("password_hash"), rs.getInt("credential_version"), rs.getString("status"),
                rs.getBytes("mfa_secret_ciphertext"), rs.getBytes("mfa_pending_secret_ciphertext"), rs.wasNull() ? null : step);
    }
}
