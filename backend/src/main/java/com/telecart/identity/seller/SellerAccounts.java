package com.telecart.identity.seller;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** seller_account persistence (TD-011). The password hash never leaves the identity module. */
@Component
public class SellerAccounts {

    public record SellerAccount(UUID id, String usernameNormalized, String usernameDisplay, String passwordHash,
                                int credentialVersion, String recoveryEmail, Instant recoveryEmailVerifiedAt,
                                String preferredLanguage, String restrictionStatus) {
        public boolean emailVerified() {
            return recoveryEmailVerifiedAt != null;
        }

        /** False for a Telegram-first seller who has not set a username and password yet (D-01, D-05). */
        public boolean passwordSet() {
            return passwordHash != null;
        }

        @Override
        public String toString() {
            return "SellerAccount[id=" + id + ", username=" + usernameDisplay + "]";
        }
    }

    private static final String COLUMNS = "id, username_normalized, username_display, password_hash, credential_version, "
            + "recovery_email, recovery_email_verified_at, preferred_language, restriction_status";

    private final JdbcClient jdbc;

    public SellerAccounts(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Inserts; returns false when the username is taken (no exception, no enumeration timing gap). */
    public boolean insert(UUID id, String normalized, String display, String passwordHash, String email,
                          String language, String termsVersion, Instant now) {
        return jdbc.sql("""
                INSERT INTO seller_account (id, username_normalized, username_display, password_hash, password_changed_at,
                    recovery_email, preferred_language, terms_version_accepted, created_at)
                VALUES (:id, :n, :d, :p, :now, :e, :l, :t, :now)
                ON CONFLICT (username_normalized) DO NOTHING
                """).param("id", id).param("n", normalized).param("d", display).param("p", passwordHash)
                .param("now", Timestamp.from(now)).param("e", email).param("l", language).param("t", termsVersion)
                .update() == 1;
    }

    /** A Telegram-first account: no username, password or email yet; terms version recorded (Q10). */
    public void insertTelegram(UUID id, String language, String termsVersion, Instant now) {
        jdbc.sql("""
                INSERT INTO seller_account (id, preferred_language, terms_version_accepted, created_via, created_at)
                VALUES (:id, :l, :t, 'TELEGRAM', :now)
                """).param("id", id).param("l", language).param("t", termsVersion).param("now", Timestamp.from(now)).update();
    }

    /**
     * First username and password (D-05). Only succeeds while no password exists, so two attempts
     * cannot both set one. Increments the credential version. Empty when a password already exists.
     */
    public Optional<Integer> enrolPassword(UUID id, String normalized, String display, String passwordHash, Instant now) {
        return jdbc.sql("""
                UPDATE seller_account SET username_normalized = :n, username_display = :d, password_hash = :p,
                       password_changed_at = :now, credential_version = credential_version + 1, version = version + 1
                 WHERE id = :id AND password_hash IS NULL RETURNING credential_version
                """).param("n", normalized).param("d", display).param("p", passwordHash).param("now", Timestamp.from(now))
                .param("id", id).query(Integer.class).optional();
    }

    public Optional<SellerAccount> byUsername(String normalized) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM seller_account WHERE username_normalized = :n")
                .param("n", normalized).query(SellerAccounts::map).optional();
    }

    public Optional<SellerAccount> byId(UUID id) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM seller_account WHERE id = :id").param("id", id)
                .query(SellerAccounts::map).optional();
    }

    public Optional<SellerAccount> byIdForUpdate(UUID id) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM seller_account WHERE id = :id FOR UPDATE").param("id", id)
                .query(SellerAccounts::map).optional();
    }

    public List<SellerAccount> byVerifiedEmail(String email) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM seller_account WHERE recovery_email = :e AND recovery_email_verified_at IS NOT NULL "
                        + "AND restriction_status <> 'DEACTIVATED' ORDER BY created_at LIMIT 5")
                .param("e", email).query(SellerAccounts::map).list();
    }

    /** Sets a new password and increments the credential version (invalidates other sessions and devices). */
    public int changePassword(UUID id, String passwordHash, Instant now) {
        return jdbc.sql("""
                UPDATE seller_account SET password_hash = :p, password_changed_at = :now,
                       credential_version = credential_version + 1, version = version + 1
                 WHERE id = :id RETURNING credential_version
                """).param("p", passwordHash).param("now", Timestamp.from(now)).param("id", id).query(Integer.class).single();
    }

    /** Transparent re-hash with current Argon2id parameters; does not change the credential version. */
    public void rehash(UUID id, String oldHash, String newHash) {
        jdbc.sql("UPDATE seller_account SET password_hash = :n WHERE id = :id AND password_hash = :o")
                .param("n", newHash).param("id", id).param("o", oldHash).update();
    }

    public void changeRecoveryEmail(UUID id, String email) {
        jdbc.sql("UPDATE seller_account SET recovery_email = :e, recovery_email_verified_at = NULL, version = version + 1 WHERE id = :id")
                .param("e", email).param("id", id).update();
    }

    public void markEmailVerified(UUID id, Instant now) {
        jdbc.sql("UPDATE seller_account SET recovery_email_verified_at = :now, version = version + 1 WHERE id = :id AND recovery_email_verified_at IS NULL")
                .param("now", Timestamp.from(now)).param("id", id).update();
    }

    private static SellerAccount map(ResultSet rs, int n) throws SQLException {
        OffsetDateTime verified = rs.getObject("recovery_email_verified_at", OffsetDateTime.class);
        return new SellerAccount(rs.getObject("id", UUID.class), rs.getString("username_normalized"),
                rs.getString("username_display"), rs.getString("password_hash"), rs.getInt("credential_version"),
                rs.getString("recovery_email"), verified == null ? null : verified.toInstant(),
                rs.getString("preferred_language"), rs.getString("restriction_status"));
    }
}
