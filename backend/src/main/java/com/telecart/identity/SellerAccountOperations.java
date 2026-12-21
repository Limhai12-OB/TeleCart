package com.telecart.identity;

import com.telecart.identity.mail.IdentityMail;
import com.telecart.identity.seller.SellerAccounts;
import com.telecart.identity.session.RememberedDevices;
import com.telecart.identity.session.SessionStore;
import com.telecart.platform.web.BusinessRuleViolation;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Public identity API for other modules: seller account facts, restriction state (SM-01b) and
 * session revocation. Callers run inside their own transaction (MANDATORY), so account changes
 * commit atomically with their business change and audit event.
 */
@Component
public class SellerAccountOperations {

    public record SellerSummary(UUID sellerId, String username, String restriction, String termsVersionAccepted,
                                Instant passwordChangedAt, Instant createdAt, boolean emailVerified) {
    }

    private final JdbcClient jdbc;
    private final SessionStore sessions;
    private final RememberedDevices devices;
    private final SellerAccounts accounts;
    private final IdentityMail mail;
    private final com.telecart.identity.config.IdentityProperties properties;

    public SellerAccountOperations(JdbcClient jdbc, SessionStore sessions, RememberedDevices devices, SellerAccounts accounts,
                                   IdentityMail mail, com.telecart.identity.config.IdentityProperties properties) {
        this.properties = properties;
        this.jdbc = jdbc;
        this.sessions = sessions;
        this.devices = devices;
        this.accounts = accounts;
        this.mail = mail;
    }

    /** Contract SellerAccount fields owned by identity (recovery email masked, never in full). */
    public record AccountFacts(UUID sellerId, String username, String recoveryEmailMasked, boolean recoveryEmailVerified,
                               String restriction) {
    }

    public Optional<AccountFacts> facts(UUID sellerId) {
        return accounts.byId(sellerId).map(a -> new AccountFacts(a.id(), a.usernameDisplay(),
                com.telecart.identity.password.Emails.masked(a.recoveryEmail()), a.emailVerified(), a.restrictionStatus()));
    }

    /** Version of the seller terms that must be accepted (FR-ONB-005 submission guard). */
    public String currentTermsVersion() {
        return properties.currentTermsVersion();
    }

    public Optional<SellerSummary> find(UUID sellerId) {
        return jdbc.sql("""
                SELECT id, username_display, restriction_status, terms_version_accepted, password_changed_at, created_at,
                       recovery_email_verified_at IS NOT NULL AS verified
                  FROM seller_account WHERE id = :id
                """).param("id", sellerId).query((rs, n) -> new SellerSummary(rs.getObject(1, UUID.class), rs.getString(2),
                rs.getString(3), rs.getString(4), instantOrNull(rs.getObject(5, java.time.OffsetDateTime.class)),
                rs.getObject(6, java.time.OffsetDateTime.class).toInstant(), rs.getBoolean(7))).optional();
    }

    public List<SellerSummary> search(String query, int limit, Instant before) {
        String like = query == null || query.isBlank() ? null : "%" + query.trim().toLowerCase(java.util.Locale.ROOT) + "%";
        return jdbc.sql("""
                SELECT id, username_display, restriction_status, terms_version_accepted, password_changed_at, created_at,
                       recovery_email_verified_at IS NOT NULL AS verified
                  FROM seller_account
                 WHERE (CAST(:like AS text) IS NULL OR username_normalized LIKE :like)
                   AND (CAST(:before AS timestamptz) IS NULL OR created_at < :before)
                 ORDER BY created_at DESC LIMIT :limit
                """).param("like", like).param("before", before == null ? null : java.sql.Timestamp.from(before)).param("limit", limit)
                .query((rs, n) -> new SellerSummary(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3), rs.getString(4),
                        instantOrNull(rs.getObject(5, java.time.OffsetDateTime.class)),
                        rs.getObject(6, java.time.OffsetDateTime.class).toInstant(), rs.getBoolean(7))).list();
    }

    /** Changes the restriction state if it is currently {@code expectedFrom}; returns false otherwise. */
    @Transactional(propagation = Propagation.MANDATORY)
    public boolean changeRestriction(UUID sellerId, List<String> expectedFrom, String to) {
        return jdbc.sql("""
                UPDATE seller_account SET restriction_status = :to, version = version + 1
                 WHERE id = :id AND restriction_status IN (:from)
                """).param("to", to).param("id", sellerId).param("from", expectedFrom).update() == 1;
    }

    /** Revokes every session and remembered device of a seller (restriction, lockdown). */
    @Transactional(propagation = Propagation.MANDATORY)
    public int revokeAllSessions(UUID sellerId, String reason) {
        devices.revokeAll(sellerId, reason);
        return sessions.revokeAll(ActorType.SELLER, sellerId, null, reason);
    }

    /** Revokes the seller's other sessions after a sensitive change (FR-PAY-005). */
    @Transactional(propagation = Propagation.MANDATORY)
    public int revokeOtherSessions(UUID sellerId, UUID keepSessionId, String reason) {
        return sessions.revokeAll(ActorType.SELLER, sellerId, keepSessionId, reason);
    }

    /** Queues a security notice to the seller's recovery email (never contains secrets). */
    @Transactional(propagation = Propagation.MANDATORY)
    public void notifySeller(UUID sellerId, IdentityMail.Template template) {
        SellerAccounts.SellerAccount account = accounts.byId(sellerId)
                .orElseThrow(() -> new BusinessRuleViolation(HttpStatus.NOT_FOUND, "NOT_FOUND", "Seller not found."));
        mail.enqueue(template, sellerId, account.recoveryEmail(), account.usernameDisplay(), null);
    }

    private static Instant instantOrNull(java.time.OffsetDateTime value) {
        return value == null ? null : value.toInstant(); // no password yet (Telegram-first seller)
    }
}
