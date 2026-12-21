package com.telecart.identity.seller;

import com.telecart.audit.AuditEntry;
import com.telecart.identity.ActorType;
import com.telecart.identity.audit.SecurityAuditor;
import com.telecart.identity.config.IdentityProperties;
import com.telecart.identity.mail.IdentityMail;
import com.telecart.identity.password.Emails;
import com.telecart.identity.password.PasswordHasher;
import com.telecart.identity.password.PasswordPolicy;
import com.telecart.identity.password.Usernames;
import com.telecart.identity.seller.SellerAccounts.SellerAccount;
import com.telecart.identity.session.AuthSession;
import com.telecart.identity.session.IssuedSecret;
import com.telecart.identity.session.RememberedDevices;
import com.telecart.identity.session.SessionStore;
import com.telecart.identity.throttle.ThrottleService;
import com.telecart.identity.token.OneTimeTokens;
import com.telecart.platform.crypto.Digests;
import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.ClientAddressResolver;
import com.telecart.platform.web.FieldValidationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Seller authentication and account security (FR-AUTH-001..019, TD-016 §2). Failures are generic
 * (no account enumeration), throttled per account and per network prefix, and audited.
 */
@Service
public class SellerAuthService {

    public static final String SUBJECT = "SELLER";

    /** Result of an operation that issues or keeps a session. */
    public record SessionGrant(UUID sessionId, UUID sellerId, IssuedSecret session, IssuedSecret device) {
    }

    private final SellerAccounts accounts;
    private final SessionStore sessions;
    private final RememberedDevices devices;
    private final PasswordHasher hasher;
    private final PasswordPolicy policy;
    private final ThrottleService throttle;
    private final OneTimeTokens tokens;
    private final IdentityMail mail;
    private final SecurityAuditor audit;
    private final IdentityProperties properties;
    private final RecoveryEmailCodes emailCodes;
    private final IdGenerator ids;
    private final Clock clock;

    public SellerAuthService(SellerAccounts accounts, SessionStore sessions, RememberedDevices devices, PasswordHasher hasher,
                             PasswordPolicy policy, ThrottleService throttle, OneTimeTokens tokens, IdentityMail mail,
                             SecurityAuditor audit, IdentityProperties properties, RecoveryEmailCodes emailCodes, IdGenerator ids,
                             Clock clock) {
        this.emailCodes = emailCodes;
        this.accounts = accounts;
        this.sessions = sessions;
        this.devices = devices;
        this.hasher = hasher;
        this.policy = policy;
        this.throttle = throttle;
        this.tokens = tokens;
        this.mail = mail;
        this.audit = audit;
        this.properties = properties;
        this.ids = ids;
        this.clock = clock;
    }

    // ---------------------------------------------------------------- registration

    @Transactional
    public SessionGrant register(String rawUsername, String password, String rawEmail, String termsVersion, String language,
                                 String clientAddress, String userAgent) {
        throttle.consume("registration-ip", ClientAddressResolver.networkPrefix(clientAddress));
        String display = Usernames.display(rawUsername);
        if (!Usernames.valid(display)) {
            throw new FieldValidationException("username", "USERNAME_INVALID",
                    "Use 3 to 32 letters, digits, dots or underscores.");
        }
        String email = Emails.normalize(rawEmail);
        if (!Emails.valid(email)) {
            throw new FieldValidationException("recoveryEmail", "EMAIL_INVALID", "Enter a valid email address.");
        }
        if (!properties.currentTermsVersion().equals(termsVersion)) {
            throw new FieldValidationException("acceptedTermsVersion", "TERMS_VERSION_MISMATCH",
                    "Accept the current terms to continue.");
        }
        checkNewPassword(password, display, "password");
        Instant now = clock.instant();
        UUID id = ids.newId();
        if (!accounts.insert(id, Usernames.normalized(display), display, hasher.hash(password), email,
                "en".equals(language) ? "en" : "km", termsVersion, now)) {
            audit.failure(AuditEntry.ActorType.SYSTEM, null, "seller.register", "seller_account", null, "USERNAME_UNAVAILABLE");
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "REGISTRATION_REFUSED",
                    "This username cannot be used. Choose another username.");
        }
        sendVerification(id, email, display);
        IssuedSecret session = sessions.create(ActorType.SELLER, id, 1, AuthSession.State.ACTIVE,
                properties.seller().idleTimeout(), properties.seller().absoluteTimeout(), null, true, null, null, label(userAgent));
        audit.success(AuditEntry.ActorType.SELLER, id, "seller.register", "seller_account", id,
                Map.of("termsVersion", termsVersion));
        return new SessionGrant(session.id(), id, session, null);
    }

    // ---------------------------------------------------------------- login

    @Transactional
    public SessionGrant login(String rawUsername, String password, boolean remember, String clientAddress, String userAgent,
                              UUID presentedSessionId) {
        String normalized = Usernames.normalized(rawUsername);
        String network = ClientAddressResolver.networkPrefix(clientAddress);
        throttle.check("login-account", normalized);
        throttle.check("login-ip", network);
        SellerAccount account = verifyPassword(normalized, password, network, "seller.login");
        if (presentedSessionId != null) {
            sessions.revoke(presentedSessionId, "REPLACED_BY_LOGIN");
        }
        IssuedSecret device = remember
                ? devices.create(account.id(), account.credentialVersion(), properties.seller().rememberedDevice(), label(userAgent))
                : null;
        IssuedSecret session = sessions.create(ActorType.SELLER, account.id(), account.credentialVersion(), AuthSession.State.ACTIVE,
                properties.seller().idleTimeout(), properties.seller().absoluteTimeout(), null, true, null,
                device == null ? null : device.id(), label(userAgent));
        audit.success(AuditEntry.ActorType.SELLER, account.id(), "seller.login", "auth_session", session.id(),
                Map.of("rememberDevice", remember));
        return new SessionGrant(session.id(), account.id(), session, device);
    }

    /**
     * Unlocks an idle-locked session, or (remembered device, decision I2) starts a new session for
     * the device's seller. The password is always required.
     */
    @Transactional
    public SessionGrant unlock(AuthSession lockedSession, RememberedDevices.Device device, String password,
                               String clientAddress, String userAgent) {
        UUID sellerId = lockedSession != null ? lockedSession.accountId() : device != null ? device.sellerId() : null;
        if (sellerId == null) {
            throw new BusinessRuleViolation(HttpStatus.UNAUTHORIZED, "SESSION_EXPIRED", "Your session has ended. Sign in again.");
        }
        SellerAccount known = accounts.byId(sellerId).orElseThrow(() ->
                new BusinessRuleViolation(HttpStatus.UNAUTHORIZED, "SESSION_EXPIRED", "Your session has ended. Sign in again."));
        String network = ClientAddressResolver.networkPrefix(clientAddress);
        throttle.check("login-account", known.usernameNormalized());
        throttle.check("login-ip", network);
        SellerAccount account = verifyPassword(known.usernameNormalized(), password, network, "seller.unlock");
        UUID deviceId = lockedSession != null ? lockedSession.rememberedDeviceId() : device.id();
        IssuedSecret rotatedDevice = deviceId == null ? null : devices.rotate(deviceId).orElse(null);
        if (lockedSession != null && lockedSession.state() == AuthSession.State.LOCKED) {
            String secret = sessions.activate(lockedSession.id(), true, null);
            audit.success(AuditEntry.ActorType.SELLER, account.id(), "seller.unlock", "auth_session", lockedSession.id(), Map.of());
            return new SessionGrant(lockedSession.id(), account.id(),
                    new IssuedSecret(lockedSession.id(), secret, lockedSession.absoluteExpiresAt()), rotatedDevice);
        }
        IssuedSecret session = sessions.create(ActorType.SELLER, account.id(), account.credentialVersion(), AuthSession.State.ACTIVE,
                properties.seller().idleTimeout(), properties.seller().absoluteTimeout(), null, true, null,
                rotatedDevice == null ? null : rotatedDevice.id(), label(userAgent));
        audit.success(AuditEntry.ActorType.SELLER, account.id(), "seller.unlock", "auth_session", session.id(),
                Map.of("rememberedDevice", true));
        return new SessionGrant(session.id(), account.id(), session, rotatedDevice);
    }

    @Transactional
    public void reauthenticate(UUID sellerId, UUID sessionId, String password, String clientAddress) {
        SellerAccount known = requirePassword(accounts.byId(sellerId).orElseThrow());
        String network = ClientAddressResolver.networkPrefix(clientAddress);
        throttle.check("login-account", known.usernameNormalized());
        throttle.check("login-ip", network);
        verifyPassword(known.usernameNormalized(), password, network, "seller.reauthenticate");
        sessions.markRecentAuthentication(sessionId);
        audit.success(AuditEntry.ActorType.SELLER, sellerId, "seller.reauthenticate", "auth_session", sessionId, Map.of());
    }

    @Transactional
    public void logout(AuthSession session) {
        if (session == null) {
            return;
        }
        if (sessions.revoke(session.id(), "LOGOUT")) {
            if (session.rememberedDeviceId() != null) {
                devices.revoke(session.rememberedDeviceId(), "LOGOUT");
            }
            audit.success(AuditEntry.ActorType.SELLER, session.accountId(), "seller.logout", "auth_session", session.id(), Map.of());
        }
    }

    @Transactional
    public void logoutDevice(RememberedDevices.Device device) {
        devices.revoke(device.id(), "LOGOUT");
    }

    @Transactional
    public void logoutAll(UUID sellerId) {
        int sessionCount = sessions.revokeAll(ActorType.SELLER, sellerId, null, "LOGOUT_ALL");
        int deviceCount = devices.revokeAll(sellerId, "LOGOUT_ALL");
        audit.success(AuditEntry.ActorType.SELLER, sellerId, "seller.logout_all", "seller_account", sellerId,
                Map.of("sessions", sessionCount, "devices", deviceCount));
    }

    @Transactional
    public boolean revokeSession(UUID sellerId, UUID sessionId) {
        Optional<AuthSession> target = sessions.find(sessionId)
                .filter(s -> s.actorType() == ActorType.SELLER && s.accountId().equals(sellerId));
        if (target.isEmpty()) {
            return false;
        }
        if (sessions.revoke(sessionId, "REVOKED_BY_SELLER") && target.get().rememberedDeviceId() != null) {
            devices.revoke(target.get().rememberedDeviceId(), "REVOKED_BY_SELLER");
        }
        audit.success(AuditEntry.ActorType.SELLER, sellerId, "seller.session_revoke", "auth_session", sessionId, Map.of());
        return true;
    }

    // ---------------------------------------------------------------- password change and recovery

    @Transactional
    public void changePassword(UUID sellerId, UUID currentSessionId, String currentPassword, String newPassword, String clientAddress) {
        SellerAccount known = requirePassword(accounts.byId(sellerId).orElseThrow());
        String network = ClientAddressResolver.networkPrefix(clientAddress);
        throttle.check("login-account", known.usernameNormalized());
        verifyPassword(known.usernameNormalized(), currentPassword, network, "seller.password_change");
        checkNewPassword(newPassword, known.usernameDisplay(), "newPassword");
        if (hasher.matches(newPassword, known.passwordHash())) {
            throw new FieldValidationException("newPassword", "PASSWORD_REUSED", "Choose a password different from the current one.");
        }
        int version = accounts.changePassword(sellerId, hasher.hash(newPassword), clock.instant());
        sessions.updateCredentialVersion(currentSessionId, version);
        int revoked = sessions.revokeAll(ActorType.SELLER, sellerId, currentSessionId, "PASSWORD_CHANGED");
        devices.revokeAll(sellerId, "PASSWORD_CHANGED");
        tokens.invalidateOutstanding(OneTimeTokens.Purpose.PASSWORD_RESET, SUBJECT, sellerId);
        mail.enqueue(IdentityMail.Template.PASSWORD_CHANGED, sellerId, known.recoveryEmail(), known.usernameDisplay(), null);
        audit.success(AuditEntry.ActorType.SELLER, sellerId, "seller.password_change", "seller_account", sellerId,
                Map.of("otherSessionsRevoked", revoked));
    }

    /** Always completes silently (FR-AUTH-019, no enumeration); tokens go only to verified emails. */
    @Transactional
    public void requestPasswordReset(String identifier, String clientAddress) {
        String value = identifier.trim();
        throttle.consume("password-reset-ip", ClientAddressResolver.networkPrefix(clientAddress));
        throttle.consume("password-reset-identifier", value.toLowerCase(Locale.ROOT));
        java.util.List<SellerAccount> targets = value.contains("@")
                ? accounts.byVerifiedEmail(Emails.normalize(value))
                : accounts.byUsername(Usernames.normalized(value)).filter(SellerAccount::emailVerified)
                        .filter(a -> !"DEACTIVATED".equals(a.restrictionStatus())).stream().toList();
        // A Telegram-first seller without a password sets the first one in the seller app (D-05), not by reset.
        targets = targets.stream().filter(SellerAccount::passwordSet).toList();
        for (SellerAccount account : targets) {
            String token = tokens.issue(OneTimeTokens.Purpose.PASSWORD_RESET, SUBJECT, account.id(),
                    properties.passwordResetToken(), null);
            mail.enqueue(IdentityMail.Template.PASSWORD_RESET, account.id(), account.recoveryEmail(), account.usernameDisplay(),
                    properties.urls().sellerApp() + "/reset-password#token=" + token);
            audit.success(AuditEntry.ActorType.SYSTEM, null, "seller.password_reset_request", "seller_account", account.id(), Map.of());
        }
    }

    @Transactional
    public void completePasswordReset(String token, String newPassword, String clientAddress) {
        throttle.consume("token-ip", ClientAddressResolver.networkPrefix(clientAddress));
        UUID sellerId = tokens.peek(OneTimeTokens.Purpose.PASSWORD_RESET, token).orElseThrow(SellerAuthService::tokenInvalid);
        SellerAccount account = accounts.byIdForUpdate(sellerId).filter(SellerAccount::passwordSet)
                .orElseThrow(SellerAuthService::tokenInvalid);
        checkNewPassword(newPassword, account.usernameDisplay(), "newPassword");
        tokens.consume(OneTimeTokens.Purpose.PASSWORD_RESET, token).orElseThrow(SellerAuthService::tokenInvalid);
        accounts.changePassword(sellerId, hasher.hash(newPassword), clock.instant());
        int revoked = sessions.revokeAll(ActorType.SELLER, sellerId, null, "PASSWORD_RESET");
        devices.revokeAll(sellerId, "PASSWORD_RESET");
        tokens.invalidateOutstanding(OneTimeTokens.Purpose.PASSWORD_RESET, SUBJECT, sellerId);
        mail.enqueue(IdentityMail.Template.PASSWORD_CHANGED, sellerId, account.recoveryEmail(), account.usernameDisplay(), null);
        audit.success(AuditEntry.ActorType.SELLER, sellerId, "seller.password_reset", "seller_account", sellerId,
                Map.of("sessionsRevoked", revoked));
    }

    // ---------------------------------------------------------------- recovery email

    @Transactional
    public SellerAccount changeRecoveryEmail(UUID sellerId, String rawEmail) {
        return changeRecoveryEmail(sellerId, rawEmail, false);
    }

    /**
     * {@code code}: the seller app confirms with a short code instead of a link (Q7). Any outstanding
     * link or code is invalidated, because both are bound to the previous address.
     */
    @Transactional
    public SellerAccount changeRecoveryEmail(UUID sellerId, String rawEmail, boolean code) {
        String email = Emails.normalize(rawEmail);
        if (!Emails.valid(email)) {
            throw new FieldValidationException("recoveryEmail", "EMAIL_INVALID", "Enter a valid email address.");
        }
        SellerAccount account = accounts.byIdForUpdate(sellerId).orElseThrow();
        if (email.equals(account.recoveryEmail())) {
            return account;
        }
        accounts.changeRecoveryEmail(sellerId, email);
        if (account.emailVerified()) {
            mail.enqueue(IdentityMail.Template.RECOVERY_EMAIL_CHANGED, sellerId, account.recoveryEmail(), account.usernameDisplay(), null);
        }
        tokens.invalidateOutstanding(OneTimeTokens.Purpose.EMAIL_CODE, SUBJECT, sellerId);
        tokens.invalidateOutstanding(OneTimeTokens.Purpose.EMAIL_VERIFICATION, SUBJECT, sellerId);
        if (code) {
            emailCodes.send(sellerId, email, account.usernameDisplay());
        } else {
            sendVerification(sellerId, email, account.usernameDisplay());
        }
        audit.success(AuditEntry.ActorType.SELLER, sellerId, "seller.recovery_email_change", "seller_account", sellerId, Map.of());
        return accounts.byId(sellerId).orElseThrow();
    }

    @Transactional
    public void resendVerification(UUID sellerId) {
        throttle.consume("verification-resend", sellerId.toString());
        SellerAccount account = accounts.byIdForUpdate(sellerId).orElseThrow();
        if (!account.emailVerified() && account.recoveryEmail() != null) {
            sendVerification(sellerId, account.recoveryEmail(), account.usernameDisplay());
        }
    }

    @Transactional
    public SellerAccount confirmRecoveryEmail(UUID sellerId, String token, String clientAddress) {
        throttle.consume("token-ip", ClientAddressResolver.networkPrefix(clientAddress));
        SellerAccount account = accounts.byIdForUpdate(sellerId).orElseThrow();
        UUID subject = tokens.peek(OneTimeTokens.Purpose.EMAIL_VERIFICATION, token).orElseThrow(SellerAuthService::tokenInvalid);
        if (!subject.equals(sellerId)) {
            throw tokenInvalid();
        }
        OneTimeTokens.Consumed consumed = tokens.consume(OneTimeTokens.Purpose.EMAIL_VERIFICATION, token)
                .orElseThrow(SellerAuthService::tokenInvalid);
        if (consumed.boundValueHash() == null || account.recoveryEmail() == null
                || !Digests.equal(consumed.boundValueHash(), Digests.sha256(account.recoveryEmail()))) {
            throw tokenInvalid();
        }
        accounts.markEmailVerified(sellerId, clock.instant());
        audit.success(AuditEntry.ActorType.SELLER, sellerId, "seller.recovery_email_verified", "seller_account", sellerId, Map.of());
        return accounts.byId(sellerId).orElseThrow();
    }

    // ---------------------------------------------------------------- helpers

    SellerAccount verifyPassword(String normalized, String password, String network, String action) {
        Optional<SellerAccount> found = accounts.byUsername(normalized);
        boolean bounded = policy.withinInputBound(password);
        boolean ok = found.isPresent() && bounded
                ? hasher.matches(password, found.get().passwordHash())
                : hasher.matchesNothing(bounded ? password : "");
        if (!ok || "DEACTIVATED".equals(found.get().restrictionStatus())) {
            boolean accountBlocked = throttle.record("login-account", normalized);
            throttle.record("login-ip", network);
            audit.failure(found.isPresent() ? AuditEntry.ActorType.SELLER : AuditEntry.ActorType.SYSTEM,
                    found.map(SellerAccount::id).orElse(null), action, "seller_account", found.map(SellerAccount::id).orElse(null),
                    accountBlocked ? "THROTTLE_BLOCK_STARTED" : "INVALID_CREDENTIALS");
            throw new BusinessRuleViolation(HttpStatus.UNAUTHORIZED, "AUTHENTICATION_FAILED", "The username or password is incorrect.");
        }
        SellerAccount account = found.get();
        if ("SECURITY_LOCKDOWN".equals(account.restrictionStatus())) {
            audit.failure(AuditEntry.ActorType.SELLER, account.id(), action, "seller_account", account.id(), "ACCOUNT_LOCKED_DOWN");
            throw new BusinessRuleViolation(HttpStatus.FORBIDDEN, "ACCOUNT_LOCKED_DOWN",
                    "This account is locked for security review. Contact TeleCart support.");
        }
        throttle.reset("login-account", normalized);
        if (hasher.needsRehash(account.passwordHash())) {
            accounts.rehash(account.id(), account.passwordHash(), hasher.hash(password));
        }
        return account;
    }

    void checkNewPassword(String password, String username, String field) {
        if (!policy.withinInputBound(password)) {
            throw new FieldValidationException(field, "PASSWORD_TOO_LONG", "Use at most " + policy.maxLength() + " characters.");
        }
        policy.check(password, username).ifPresent(v -> {
            throw switch (v) {
                case TOO_SHORT -> new FieldValidationException(field, "PASSWORD_TOO_SHORT",
                        "Use at least " + policy.minLength() + " characters.");
                case TOO_LONG -> new FieldValidationException(field, "PASSWORD_TOO_LONG", "Use at most " + policy.maxLength() + " characters.");
                case COMMON_PASSWORD -> new FieldValidationException(field, "PASSWORD_TOO_COMMON",
                        "This password is too common. Choose another one.");
                case CONTAINS_USERNAME -> new FieldValidationException(field, "PASSWORD_CONTAINS_USERNAME",
                        "Do not include your username in the password.");
                case CONTAINS_SERVICE_NAME -> new FieldValidationException(field, "PASSWORD_CONTAINS_SERVICE_NAME",
                        "Do not include the service name in the password.");
                case REPETITIVE -> new FieldValidationException(field, "PASSWORD_REPETITIVE", "Avoid repeated characters.");
            };
        });
    }

    private void sendVerification(UUID sellerId, String email, String username) {
        String token = tokens.issue(OneTimeTokens.Purpose.EMAIL_VERIFICATION, SUBJECT, sellerId,
                properties.emailVerificationToken(), email);
        mail.enqueue(IdentityMail.Template.EMAIL_VERIFICATION, sellerId, email, username,
                properties.urls().sellerApp() + "/verify-email#token=" + token);
    }

    static SellerAccount requirePassword(SellerAccount account) {
        if (!account.passwordSet()) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "PASSWORD_NOT_SET",
                    "Set a username and password for your account first.");
        }
        return account;
    }

    private static BusinessRuleViolation tokenInvalid() {
        return new BusinessRuleViolation(HttpStatus.BAD_REQUEST, "TOKEN_INVALID",
                "This link is invalid or has expired. Request a new one.");
    }

    static String label(String userAgent) {
        if (userAgent == null || userAgent.isBlank()) {
            return null;
        }
        String ua = userAgent.toLowerCase(Locale.ROOT);
        String browser = ua.contains("edg/") ? "Edge" : ua.contains("firefox") ? "Firefox" : ua.contains("chrome") ? "Chrome"
                : ua.contains("safari") ? "Safari" : "Browser";
        String os = ua.contains("android") ? "Android" : ua.contains("iphone") || ua.contains("ipad") ? "iOS"
                : ua.contains("windows") ? "Windows" : ua.contains("mac os") ? "macOS" : ua.contains("linux") ? "Linux" : "";
        return os.isEmpty() ? browser : browser + " on " + os;
    }
}
