package com.telecart.identity.session;

import com.telecart.identity.ActorType;
import com.telecart.platform.crypto.SecureTokens;
import com.telecart.platform.id.IdGenerator;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * PostgreSQL-backed seller and administrator sessions (ADR-011, decision I1). Every request
 * resolves its session from the database, so revocation is immediate. Idle and absolute limits
 * are enforced here, on the server; client timers are only a convenience.
 */
@Component
public class SessionStore {

    /** Activity is written at most once per minute (TD-016 §2), and at least ten times per idle window. */
    static final Duration ACTIVITY_WRITE_INTERVAL = Duration.ofSeconds(60);

    static Duration activityWriteInterval(Duration idleTimeout) {
        Duration tenth = idleTimeout.dividedBy(10);
        return tenth.compareTo(ACTIVITY_WRITE_INTERVAL) < 0 ? tenth : ACTIVITY_WRITE_INTERVAL;
    }

    private static final String SELECT = """
            SELECT s.id, s.actor_type, COALESCE(s.seller_id, s.administrator_id) AS account_id,
                   COALESCE(sa.username_display, ad.username) AS username, s.state, s.created_at, s.last_activity_at,
                   s.idle_timeout_seconds, s.absolute_expires_at, s.challenge_expires_at, s.recent_auth_at,
                   s.mfa_verified_at, s.remembered_device_id, s.failed_challenge_attempts,
                   s.credential_version AS session_cv, COALESCE(sa.credential_version, ad.credential_version) AS account_cv,
                   COALESCE(sa.restriction_status, ad.status) AS account_status, s.credential_type, l.status AS link_status
              FROM auth_session s
              LEFT JOIN seller_account sa ON sa.id = s.seller_id
              LEFT JOIN administrator ad ON ad.id = s.administrator_id
              LEFT JOIN seller_telegram_auth_link l ON l.id = s.telegram_auth_link_id
            """;

    public enum Resolution { ACTIVE, LOCKED, CHALLENGE, EXPIRED, NONE }

    public record Resolved(Resolution resolution, AuthSession session) {
        static final Resolved NONE = new Resolved(Resolution.NONE, null);
    }

    private final JdbcClient jdbc;
    private final IdGenerator ids;
    private final Clock clock;
    private final TransactionTemplate tx;

    public SessionStore(JdbcClient jdbc, IdGenerator ids, Clock clock, PlatformTransactionManager tm) {
        this.jdbc = jdbc;
        this.ids = ids;
        this.clock = clock;
        this.tx = new TransactionTemplate(tm);
    }

    public IssuedSecret create(ActorType actorType, UUID accountId, int credentialVersion, AuthSession.State state,
                               Duration idleTimeout, Duration absoluteTimeout, Duration challengeTimeout,
                               boolean recentlyAuthenticated, Instant mfaVerifiedAt, UUID deviceId, String userAgentLabel) {
        Instant now = clock.instant();
        UUID id = ids.newId();
        String secret = SecureTokens.newToken();
        Instant absolute = now.plus(absoluteTimeout);
        jdbc.sql("""
                INSERT INTO auth_session (id, actor_type, seller_id, administrator_id, secret_hash, state, created_at,
                    last_activity_at, idle_timeout_seconds, absolute_expires_at, challenge_expires_at, authenticated_at,
                    recent_auth_at, mfa_verified_at, credential_version, remembered_device_id, user_agent_label)
                VALUES (:id, :actor, :seller, :admin, :hash, :state, :now, :now, :idle, :abs, :challenge, :now,
                    :recent, :mfa, :cv, :device, :ua)
                """)
                .param("id", id).param("actor", actorType == ActorType.SELLER ? "SELLER" : "ADMIN")
                .param("seller", actorType == ActorType.SELLER ? accountId : null)
                .param("admin", actorType == ActorType.ADMIN ? accountId : null)
                .param("hash", SecureTokens.digest(secret)).param("state", state.name()).param("now", ts(now))
                .param("idle", (int) idleTimeout.toSeconds()).param("abs", ts(absolute))
                .param("challenge", challengeTimeout == null ? null : ts(now.plus(challengeTimeout)))
                .param("recent", recentlyAuthenticated ? ts(now) : null)
                .param("mfa", mfaVerifiedAt == null ? null : ts(mfaVerifiedAt))
                .param("cv", credentialVersion).param("device", deviceId).param("ua", userAgentLabel)
                .update();
        return new IssuedSecret(id, secret, absolute);
    }

    /**
     * Resolves a presented secret and applies expiry, idle lock and credential-version checks.
     * {@code touch} refreshes activity (not done for the session-state endpoint, so polling it
     * cannot keep an idle session alive).
     */
    public Resolved resolve(ActorType actorType, String secret, boolean touch) {
        return resolve(actorType, "COOKIE", secret, touch);
    }

    /**
     * Resolves a seller Mini App bearer credential (PROMPT-014A D-06, D-08). Only MINI_APP rows match,
     * so a cookie secret is never accepted as a bearer token and the reverse. The session ends when
     * its sign-in link is no longer active; an idle session expires instead of locking, because it
     * is renewed with fresh Telegram launch data, not a password.
     */
    public Resolved resolveMiniApp(String secret, boolean touch) {
        return resolve(ActorType.SELLER, "MINI_APP", secret, touch);
    }

    private Resolved resolve(ActorType actorType, String credentialType, String secret, boolean touch) {
        if (secret == null || secret.length() < 32 || secret.length() > 200) {
            return Resolved.NONE;
        }
        return tx.execute(status -> {
            Instant now = clock.instant();
            Optional<Row> found = jdbc.sql(SELECT + " WHERE s.secret_hash = :h AND s.actor_type = :a AND s.credential_type = :ct")
                    .param("h", SecureTokens.digest(secret)).param("a", actorType == ActorType.SELLER ? "SELLER" : "ADMIN")
                    .param("ct", credentialType).query(SessionStore::row).optional();
            if (found.isEmpty()) {
                return Resolved.NONE;
            }
            Row row = found.get();
            AuthSession s = row.session();
            switch (s.state()) {
                case REVOKED:
                    return Resolved.NONE;
                case EXPIRED:
                    return new Resolved(Resolution.EXPIRED, s);
                default:
                    break;
            }
            if (row.sessionCredentialVersion() != row.accountCredentialVersion()
                    || "SECURITY_LOCKDOWN".equals(row.accountStatus()) || "DEACTIVATED".equals(row.accountStatus())) {
                revoke(s.id(), "CREDENTIALS_CHANGED");
                return Resolved.NONE;
            }
            if (s.miniApp() && !"ACTIVE".equals(row.linkStatus())) {
                revoke(s.id(), "TELEGRAM_UNLINKED");
                return Resolved.NONE;
            }
            if (!now.isBefore(s.absoluteExpiresAt())
                    || (s.challengeExpiresAt() != null && isChallenge(s) && !now.isBefore(s.challengeExpiresAt()))) {
                setState(s.id(), AuthSession.State.EXPIRED);
                return new Resolved(Resolution.EXPIRED, s.withState(AuthSession.State.EXPIRED));
            }
            if (isChallenge(s)) {
                return new Resolved(Resolution.CHALLENGE, s);
            }
            if (s.miniApp() && !now.isBefore(s.idleExpiresAt())) {
                setState(s.id(), AuthSession.State.EXPIRED);
                return new Resolved(Resolution.EXPIRED, s.withState(AuthSession.State.EXPIRED));
            }
            if (s.state() == AuthSession.State.ACTIVE && !now.isBefore(s.idleExpiresAt())) {
                jdbc.sql("UPDATE auth_session SET state = 'LOCKED' WHERE id = :id AND state = 'ACTIVE'").param("id", s.id()).update();
                return new Resolved(Resolution.LOCKED, s.withState(AuthSession.State.LOCKED));
            }
            if (s.state() == AuthSession.State.LOCKED) {
                return new Resolved(Resolution.LOCKED, s);
            }
            if (touch && !s.lastActivityAt().plus(activityWriteInterval(s.idleTimeout())).isAfter(now)) {
                jdbc.sql("UPDATE auth_session SET last_activity_at = :now WHERE id = :id AND state = 'ACTIVE'")
                        .param("now", ts(now)).param("id", s.id()).update();
                s = new AuthSession(s.id(), s.actorType(), s.accountId(), s.username(), s.state(), s.createdAt(), now,
                        s.idleTimeout(), s.absoluteExpiresAt(), s.challengeExpiresAt(), s.recentAuthAt(), s.mfaVerifiedAt(),
                        s.rememberedDeviceId(), s.failedChallengeAttempts(), s.miniApp());
            }
            return new Resolved(Resolution.ACTIVE, s);
        });
    }

    /**
     * Creates a seller Mini App session (Q3): never recently authenticated by Telegram alone, no
     * remembered device, bound to the active sign-in link.
     */
    public IssuedSecret createMiniApp(UUID sellerId, int credentialVersion, UUID linkId, Duration idleTimeout,
                                      Duration absoluteTimeout, boolean recentlyAuthenticated, String userAgentLabel) {
        Instant now = clock.instant();
        UUID id = ids.newId();
        String secret = SecureTokens.newToken();
        Instant absolute = now.plus(absoluteTimeout);
        jdbc.sql("""
                INSERT INTO auth_session (id, actor_type, seller_id, secret_hash, state, created_at, last_activity_at,
                    idle_timeout_seconds, absolute_expires_at, authenticated_at, recent_auth_at, credential_version,
                    user_agent_label, credential_type, telegram_auth_link_id)
                VALUES (:id, 'SELLER', :seller, :hash, 'ACTIVE', :now, :now, :idle, :abs, :now, :recent, :cv, :ua, 'MINI_APP', :link)
                """).param("id", id).param("seller", sellerId).param("hash", SecureTokens.digest(secret)).param("now", ts(now))
                .param("idle", (int) idleTimeout.toSeconds()).param("abs", ts(absolute))
                .param("recent", recentlyAuthenticated ? ts(now) : null).param("cv", credentialVersion)
                .param("ua", userAgentLabel).param("link", linkId).update();
        return new IssuedSecret(id, secret, absolute);
    }

    /** Ends every live Mini App session of a seller (unlink, Q2). Returns the count. */
    public int revokeMiniAppSessions(UUID sellerId, String reason) {
        return jdbc.sql("""
                UPDATE auth_session SET state = 'REVOKED', revoked_at = :now, revoke_reason = :r
                 WHERE seller_id = :s AND credential_type = 'MINI_APP' AND state NOT IN ('REVOKED', 'EXPIRED')
                """).param("now", ts(clock.instant())).param("r", reason).param("s", sellerId).update();
    }

    public Optional<AuthSession> find(UUID id) {
        return jdbc.sql(SELECT + " WHERE s.id = :id").param("id", id).query(SessionStore::row).optional().map(Row::session);
    }

    /** Rotates the secret (fixation prevention) and activates the session. */
    public String activate(UUID id, boolean recentlyAuthenticated, Instant mfaVerifiedAt) {
        Instant now = clock.instant();
        String secret = SecureTokens.newToken();
        jdbc.sql("""
                UPDATE auth_session SET secret_hash = :h, state = 'ACTIVE', last_activity_at = :now,
                       recent_auth_at = CASE WHEN :recent THEN CAST(:now AS timestamptz) ELSE recent_auth_at END,
                       mfa_verified_at = COALESCE(:mfa, mfa_verified_at), challenge_expires_at = NULL,
                       failed_challenge_attempts = 0
                 WHERE id = :id AND state IN ('ACTIVE', 'LOCKED', 'MFA_REQUIRED', 'MFA_ENROLMENT_REQUIRED')
                """).param("h", SecureTokens.digest(secret)).param("now", ts(now)).param("recent", recentlyAuthenticated)
                .param("mfa", mfaVerifiedAt == null ? null : ts(mfaVerifiedAt)).param("id", id).update();
        return secret;
    }

    public void markRecentAuthentication(UUID id) {
        jdbc.sql("UPDATE auth_session SET recent_auth_at = :now, last_activity_at = :now WHERE id = :id AND state = 'ACTIVE'")
                .param("now", ts(clock.instant())).param("id", id).update();
    }

    public void markMfaVerified(UUID id) {
        jdbc.sql("UPDATE auth_session SET mfa_verified_at = :now, last_activity_at = :now WHERE id = :id AND state = 'ACTIVE'")
                .param("now", ts(clock.instant())).param("id", id).update();
    }

    /** Counts a failed MFA attempt; returns the new count. */
    public int recordChallengeFailure(UUID id) {
        return jdbc.sql("UPDATE auth_session SET failed_challenge_attempts = failed_challenge_attempts + 1 WHERE id = :id RETURNING failed_challenge_attempts")
                .param("id", id).query(Integer.class).optional().orElse(0);
    }

    public void updateCredentialVersion(UUID id, int credentialVersion) {
        jdbc.sql("UPDATE auth_session SET credential_version = :cv WHERE id = :id").param("cv", credentialVersion).param("id", id).update();
    }

    public boolean revoke(UUID id, String reason) {
        return jdbc.sql("""
                UPDATE auth_session SET state = 'REVOKED', revoked_at = :now, revoke_reason = :r
                 WHERE id = :id AND state <> 'REVOKED'
                """).param("now", ts(clock.instant())).param("r", reason).param("id", id).update() == 1;
    }

    /** Revokes every live session of an account except {@code keep} (may be null). Returns the count. */
    public int revokeAll(ActorType actorType, UUID accountId, UUID keep, String reason) {
        String column = actorType == ActorType.SELLER ? "seller_id" : "administrator_id";
        return jdbc.sql("UPDATE auth_session SET state = 'REVOKED', revoked_at = :now, revoke_reason = :r WHERE " + column
                        + " = :acc AND state NOT IN ('REVOKED', 'EXPIRED') AND (CAST(:keep AS uuid) IS NULL OR id <> :keep)")
                .param("now", ts(clock.instant())).param("r", reason).param("acc", accountId).param("keep", keep).update();
    }

    public List<AuthSession> liveSessions(ActorType actorType, UUID accountId) {
        String column = actorType == ActorType.SELLER ? "s.seller_id" : "s.administrator_id";
        return jdbc.sql(SELECT + " WHERE " + column + " = :acc AND s.state IN ('ACTIVE', 'LOCKED') AND s.absolute_expires_at > :now ORDER BY s.last_activity_at DESC")
                .param("acc", accountId).param("now", ts(clock.instant())).query(SessionStore::row).list()
                .stream().map(Row::session).toList();
    }

    public Optional<String> deviceLabel(UUID sessionId) {
        return jdbc.sql("SELECT user_agent_label FROM auth_session WHERE id = :id").param("id", sessionId)
                .query(String.class).optional();
    }

    private void setState(UUID id, AuthSession.State state) {
        jdbc.sql("UPDATE auth_session SET state = :s WHERE id = :id AND state NOT IN ('REVOKED', 'EXPIRED')")
                .param("s", state.name()).param("id", id).update();
    }

    private static boolean isChallenge(AuthSession s) {
        return s.state() == AuthSession.State.MFA_REQUIRED || s.state() == AuthSession.State.MFA_ENROLMENT_REQUIRED;
    }

    static Timestamp ts(Instant instant) {
        return Timestamp.from(instant);
    }

    static Instant instant(ResultSet rs, String column) throws SQLException {
        OffsetDateTime value = rs.getObject(column, OffsetDateTime.class);
        return value == null ? null : value.toInstant();
    }

    private static Row row(ResultSet rs, int n) throws SQLException {
        AuthSession session = new AuthSession(
                rs.getObject("id", UUID.class),
                "SELLER".equals(rs.getString("actor_type")) ? ActorType.SELLER : ActorType.ADMIN,
                rs.getObject("account_id", UUID.class), rs.getString("username"),
                AuthSession.State.valueOf(rs.getString("state")), instant(rs, "created_at"), instant(rs, "last_activity_at"),
                Duration.ofSeconds(rs.getInt("idle_timeout_seconds")), instant(rs, "absolute_expires_at"),
                instant(rs, "challenge_expires_at"), instant(rs, "recent_auth_at"), instant(rs, "mfa_verified_at"),
                rs.getObject("remembered_device_id", UUID.class), rs.getInt("failed_challenge_attempts"),
                "MINI_APP".equals(rs.getString("credential_type")));
        return new Row(session, rs.getInt("session_cv"), rs.getInt("account_cv"), rs.getString("account_status"),
                rs.getString("link_status"));
    }

    private record Row(AuthSession session, int sessionCredentialVersion, int accountCredentialVersion, String accountStatus,
                       String linkStatus) {
    }
}
