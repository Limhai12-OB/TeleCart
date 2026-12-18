package com.telecart.identity.admin;

import com.telecart.audit.AuditEntry;
import com.telecart.identity.ActorType;
import com.telecart.identity.admin.Administrators.Administrator;
import com.telecart.identity.audit.SecurityAuditor;
import com.telecart.identity.config.IdentityProperties;
import com.telecart.identity.password.PasswordHasher;
import com.telecart.identity.password.PasswordPolicy;
import com.telecart.identity.session.AuthSession;
import com.telecart.identity.session.IssuedSecret;
import com.telecart.identity.session.SessionStore;
import com.telecart.identity.throttle.ThrottleService;
import com.telecart.platform.crypto.SecretBox;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.ClientAddressResolver;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.OptionalLong;
import java.util.UUID;

/**
 * Administrator authentication (decision I3, TD-016 §4): password, then mandatory TOTP (or a
 * single-use recovery code). A provisioned administrator must enrol MFA in a short restricted
 * session before any other action. No remembered devices for administrators.
 */
@Service
public class AdminAuthService {

    public static final String ISSUER = "TeleCart";

    public record Grant(UUID sessionId, UUID administratorId, IssuedSecret session, String rotatedSecret, List<String> recoveryCodes) {
    }

    public record Enrolment(String otpauthUri, Instant expiresAt) {
    }

    private final Administrators administrators;
    private final SessionStore sessions;
    private final PasswordHasher hasher;
    private final PasswordPolicy policy;
    private final ThrottleService throttle;
    private final Totp totp;
    private final RecoveryCodes recoveryCodes;
    private final SecretBox secrets;
    private final SecurityAuditor audit;
    private final IdentityProperties properties;
    private final Clock clock;

    public AdminAuthService(Administrators administrators, SessionStore sessions, PasswordHasher hasher, PasswordPolicy policy,
                            ThrottleService throttle, Totp totp, RecoveryCodes recoveryCodes, SecretBox secrets,
                            SecurityAuditor audit, IdentityProperties properties, Clock clock) {
        this.administrators = administrators;
        this.sessions = sessions;
        this.hasher = hasher;
        this.policy = policy;
        this.throttle = throttle;
        this.totp = totp;
        this.recoveryCodes = recoveryCodes;
        this.secrets = secrets;
        this.audit = audit;
        this.properties = properties;
        this.clock = clock;
    }

    @Transactional
    public Grant login(String rawUsername, String password, String clientAddress, String userAgent, UUID presentedSessionId) {
        String username = rawUsername.trim().toLowerCase(Locale.ROOT);
        String network = ClientAddressResolver.networkPrefix(clientAddress);
        throttle.check("login-account", "admin:" + username);
        throttle.check("login-ip", network);
        Optional<Administrator> found = administrators.byUsername(username);
        boolean bounded = policy.withinInputBound(password);
        boolean ok = found.isPresent() && bounded ? hasher.matches(password, found.get().passwordHash())
                : hasher.matchesNothing(bounded ? password : "");
        if (!ok || "DEACTIVATED".equals(found.get().status())) {
            boolean blocked = throttle.record("login-account", "admin:" + username);
            throttle.record("login-ip", network);
            audit.failure(found.isPresent() ? AuditEntry.ActorType.ADMIN : AuditEntry.ActorType.SYSTEM,
                    found.map(Administrator::id).orElse(null), "admin.login", "administrator", found.map(Administrator::id).orElse(null),
                    blocked ? "THROTTLE_BLOCK_STARTED" : "INVALID_CREDENTIALS");
            throw failed();
        }
        Administrator admin = found.get();
        throttle.reset("login-account", "admin:" + username);
        if (hasher.needsRehash(admin.passwordHash())) {
            administrators.rehash(admin.id(), admin.passwordHash(), hasher.hash(password));
        }
        if (presentedSessionId != null) {
            sessions.revoke(presentedSessionId, "REPLACED_BY_LOGIN");
        }
        boolean enrolled = "ACTIVE".equals(admin.status());
        IdentityProperties.Admin a = properties.admin();
        IssuedSecret session = sessions.create(ActorType.ADMIN, admin.id(), admin.credentialVersion(),
                enrolled ? AuthSession.State.MFA_REQUIRED : AuthSession.State.MFA_ENROLMENT_REQUIRED, a.idleTimeout(),
                a.absoluteTimeout(), enrolled ? a.challengeTimeout() : a.enrolmentTimeout(), false, null, null, null);
        audit.success(AuditEntry.ActorType.ADMIN, admin.id(), "admin.password_verified", "auth_session", session.id(),
                Map.of("next", enrolled ? "MFA" : "MFA_ENROLMENT"));
        return new Grant(session.id(), admin.id(), session, null, null);
    }

    /**
     * MFA challenge after password, or step-up during an active session. Failure bookkeeping
     * (attempt count, revocation) is committed although the request fails.
     */
    @Transactional(noRollbackFor = BusinessRuleViolation.class)
    public Grant verifyMfa(AuthSession session, String code) {
        Administrator admin = administrators.byIdForUpdate(session.accountId()).orElseThrow(AdminAuthService::failed);
        throttle.check("mfa-account", admin.id().toString());
        boolean ok = false;
        String method = "TOTP";
        if (admin.mfaSecretCiphertext() != null) {
            byte[] secret = secrets.open(admin.mfaSecretCiphertext(), aad(admin.id()));
            OptionalLong step = totp.verify(secret, code == null ? null : code.trim(), admin.lastTotpStep());
            ok = step.isPresent() && administrators.useStep(admin.id(), step.getAsLong());
            if (!ok && RecoveryCodes.looksLikeRecoveryCode(code)) {
                method = "RECOVERY_CODE";
                ok = recoveryCodes.consume(admin.id(), code);
            }
        }
        if (!ok) {
            throttle.record("mfa-account", admin.id().toString());
            int failures = sessions.recordChallengeFailure(session.id());
            boolean revoke = session.state() == AuthSession.State.MFA_REQUIRED && failures >= properties.admin().maxChallengeFailures();
            if (revoke) {
                sessions.revoke(session.id(), "MFA_FAILURES");
            }
            audit.failure(AuditEntry.ActorType.ADMIN, admin.id(), "admin.mfa_verify", "auth_session", session.id(),
                    revoke ? "MFA_FAILED_SESSION_REVOKED" : "MFA_FAILED");
            throw failed();
        }
        throttle.reset("mfa-account", admin.id().toString());
        Instant now = clock.instant();
        Map<String, Object> details = Map.of("method", method, "stepUp", session.state() == AuthSession.State.ACTIVE);
        if (session.state() == AuthSession.State.ACTIVE) {
            sessions.markMfaVerified(session.id());
            audit.success(AuditEntry.ActorType.ADMIN, admin.id(), "admin.mfa_step_up", "auth_session", session.id(), details);
            return new Grant(session.id(), admin.id(), null, null, null);
        }
        String rotated = sessions.activate(session.id(), true, now);
        audit.success(AuditEntry.ActorType.ADMIN, admin.id(), "admin.login", "auth_session", session.id(), details);
        return new Grant(session.id(), admin.id(), null, rotated, null);
    }

    @Transactional
    public Enrolment startEnrolment(AuthSession session) {
        Administrator admin = administrators.byIdForUpdate(session.accountId()).orElseThrow(AdminAuthService::failed);
        byte[] secret;
        if (admin.mfaPendingCiphertext() != null) {
            secret = secrets.open(admin.mfaPendingCiphertext(), pendingAad(admin.id()));
        } else {
            secret = totp.newSecret();
            administrators.setPendingSecret(admin.id(), secrets.seal(secret, pendingAad(admin.id())));
            audit.success(AuditEntry.ActorType.ADMIN, admin.id(), "admin.mfa_enrolment_started", "administrator", admin.id(), Map.of());
        }
        return new Enrolment(totp.otpauthUri(ISSUER, admin.username(), secret), session.challengeExpiresAt());
    }

    @Transactional(noRollbackFor = BusinessRuleViolation.class)
    public Grant confirmEnrolment(AuthSession session, String code) {
        Administrator admin = administrators.byIdForUpdate(session.accountId()).orElseThrow(AdminAuthService::failed);
        throttle.check("mfa-account", admin.id().toString());
        if (admin.mfaPendingCiphertext() == null) {
            throw new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "VALIDATION_FAILED", "Start MFA enrolment first.");
        }
        byte[] secret = secrets.open(admin.mfaPendingCiphertext(), pendingAad(admin.id()));
        OptionalLong step = totp.verify(secret, code == null ? null : code.trim(), null);
        if (step.isEmpty()) {
            throttle.record("mfa-account", admin.id().toString());
            sessions.recordChallengeFailure(session.id());
            audit.failure(AuditEntry.ActorType.ADMIN, admin.id(), "admin.mfa_enrolment_confirm", "administrator", admin.id(), "MFA_FAILED");
            throw failed();
        }
        Instant now = clock.instant();
        administrators.completeEnrolment(admin.id(), secrets.seal(secret, aad(admin.id())), step.getAsLong(), now);
        List<String> codes = recoveryCodes.replace(admin.id(), properties.recoveryCodes());
        String rotated = sessions.activate(session.id(), true, now);
        audit.success(AuditEntry.ActorType.ADMIN, admin.id(), "admin.mfa_enrolled", "administrator", admin.id(),
                Map.of("recoveryCodesIssued", codes.size()));
        return new Grant(session.id(), admin.id(), null, rotated, codes);
    }

    /** Requires MFA step-up (checked by the caller through RecentAuthentication). */
    @Transactional
    public List<String> regenerateRecoveryCodes(UUID administratorId) {
        List<String> codes = recoveryCodes.replace(administratorId, properties.recoveryCodes());
        audit.success(AuditEntry.ActorType.ADMIN, administratorId, "admin.recovery_codes_regenerated", "administrator",
                administratorId, Map.of("count", codes.size()));
        return codes;
    }

    @Transactional
    public void logout(AuthSession session) {
        if (session != null && sessions.revoke(session.id(), "LOGOUT")) {
            audit.success(AuditEntry.ActorType.ADMIN, session.accountId(), "admin.logout", "auth_session", session.id(), Map.of());
        }
    }

    public int remainingRecoveryCodes(UUID administratorId) {
        return recoveryCodes.remaining(administratorId);
    }

    static String aad(UUID administratorId) {
        return "admin-mfa-secret:" + administratorId;
    }

    static String pendingAad(UUID administratorId) {
        return "admin-mfa-pending-secret:" + administratorId;
    }

    private static BusinessRuleViolation failed() {
        return new BusinessRuleViolation(HttpStatus.UNAUTHORIZED, "AUTHENTICATION_FAILED", "The sign-in details are incorrect.");
    }
}
