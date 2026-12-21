package com.telecart.identity.seller;

import com.telecart.audit.AuditEntry;
import com.telecart.identity.ActorType;
import com.telecart.identity.audit.SecurityAuditor;
import com.telecart.identity.config.IdentityProperties;
import com.telecart.identity.mail.IdentityMail;
import com.telecart.identity.password.Emails;
import com.telecart.identity.password.PasswordHasher;
import com.telecart.identity.password.Usernames;
import com.telecart.identity.seller.SellerAccounts.SellerAccount;
import com.telecart.identity.session.AuthSession;
import com.telecart.identity.session.IssuedSecret;
import com.telecart.identity.session.SessionStore;
import com.telecart.identity.telegram.TelegramInitDataValidator;
import com.telecart.identity.telegram.TelegramLaunches;
import com.telecart.identity.throttle.ThrottleService;
import com.telecart.platform.crypto.SecureTokens;
import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.ClientAddressResolver;
import com.telecart.platform.web.FieldValidationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Telegram-first seller identity (PROMPT-014A batch B; PDV2-021 D-01..D-05, D-07, D-08; owner
 * decisions Q1-Q4, Q7).
 * <ul>
 * <li>The Telegram user comes only from launch data validated on the server, accepted once. A
 * Telegram user id sent by the client is never read.</li>
 * <li>Launch data signs a seller in only through an active sign-in link. The verified Telegram
 * identity (seller_verification) and the notification destination (bot_link) are never used for
 * sign-in and never converted into a link. Accounts are never merged automatically.</li>
 * <li>Without a link, the launch gives a ten-minute single-use enrolment ticket, which can create a new
 * account or prove ownership of an existing one with its password.</li>
 * <li>Telegram sign-in never counts as recent authentication: sensitive operations still need the
 * password.</li>
 * </ul>
 */
@Service
public class TelegramSellerAuthService {

    static final Duration ENROLMENT_TICKET = Duration.ofMinutes(10);
    private static final String PLACE = "the seller app";

    public enum Outcome { SIGNED_IN, NOT_LINKED }

    public record StartResult(Outcome outcome, IssuedSecret session, UUID sellerId, String enrolmentTicket, Instant ticketExpiresAt) {
    }

    /** verifiedTelegram: SAME_AS_SIGN_IN, DIFFERENT_FROM_SIGN_IN or NONE; null when not linked. */
    public record LinkStatus(boolean linked, Instant linkedAt, String linkedVia, boolean passwordSet, boolean recoveryEmailVerified,
                             String verifiedTelegram) {
    }

    private record ActiveLink(UUID id, UUID sellerId, Instant linkedAt, String linkedVia) {
    }

    private record Ticket(long telegramUserId, String language) {
    }

    private final TelegramLaunches launches;
    private final SellerAccounts accounts;
    private final SellerAuthService passwords;
    private final SessionStore sessions;
    private final PasswordHasher hasher;
    private final ThrottleService throttle;
    private final IdentityMail mail;
    private final RecoveryEmailCodes emailCodes;
    private final SecurityAuditor audit;
    private final IdentityProperties properties;
    private final JdbcClient jdbc;
    private final IdGenerator ids;
    private final Clock clock;
    private final org.springframework.beans.factory.ObjectProvider<com.telecart.identity.TelegramIdentityVerification> verification;

    public TelegramSellerAuthService(TelegramLaunches launches, SellerAccounts accounts, SellerAuthService passwords,
                                     SessionStore sessions, PasswordHasher hasher, ThrottleService throttle, IdentityMail mail,
                                     RecoveryEmailCodes emailCodes, SecurityAuditor audit, IdentityProperties properties,
                                     JdbcClient jdbc, IdGenerator ids, Clock clock,
                                     org.springframework.beans.factory.ObjectProvider<com.telecart.identity.TelegramIdentityVerification> verification) {
        this.verification = verification;
        this.launches = launches;
        this.accounts = accounts;
        this.passwords = passwords;
        this.sessions = sessions;
        this.hasher = hasher;
        this.throttle = throttle;
        this.mail = mail;
        this.emailCodes = emailCodes;
        this.audit = audit;
        this.properties = properties;
        this.jdbc = jdbc;
        this.ids = ids;
        this.clock = clock;
    }

    // ---------------------------------------------------------------- sign-in (D-01)

    @Transactional
    public StartResult start(String initData, String clientAddress, String userAgent) {
        throttle.consume("telegram-ip", ClientAddressResolver.networkPrefix(clientAddress));
        TelegramInitDataValidator.ValidatedInitData data = launches.accept(initData, PLACE);
        Optional<ActiveLink> link = activeLinkOfUser(data.telegramUserId());
        if (link.isEmpty()) {
            Instant now = clock.instant();
            String ticket = SecureTokens.newToken();
            jdbc.sql("DELETE FROM telegram_enrolment_ticket WHERE expires_at < :now").param("now", Timestamp.from(now)).update();
            jdbc.sql("""
                    INSERT INTO telegram_enrolment_ticket (token_hash, telegram_user_id, language, created_at, expires_at)
                    VALUES (:h, :u, :l, :now, :exp)
                    """).param("h", SecureTokens.digest(ticket)).param("u", data.telegramUserId())
                    .param("l", "en".equals(data.languageCode()) ? "en" : "km").param("now", Timestamp.from(now))
                    .param("exp", Timestamp.from(now.plus(ENROLMENT_TICKET))).update();
            return new StartResult(Outcome.NOT_LINKED, null, null, ticket, now.plus(ENROLMENT_TICKET));
        }
        SellerAccount account = usable(accounts.byId(link.get().sellerId()).orElseThrow(), "seller.telegram_sign_in");
        IssuedSecret session = sessions.createMiniApp(account.id(), account.credentialVersion(), link.get().id(),
                properties.seller().idleTimeout(), properties.seller().absoluteTimeout(), false, label(userAgent));
        audit.success(AuditEntry.ActorType.SELLER, account.id(), "seller.telegram_sign_in", "auth_session", session.id(), Map.of());
        if (verifier().relation(account.id(), data.telegramUserId()) == com.telecart.identity.TelegramIdentityVerification.Relation.NONE) {
            // FR-ONB-011 for sellers who signed in before it existed: the validated launch data proves
            // this Telegram identity. A seller with a verified identity keeps it (no call, no audit noise).
            recordVerification(account.id(), data.telegramUserId());
        }
        return new StartResult(Outcome.SIGNED_IN, session, account.id(), null, null);
    }

    // ---------------------------------------------------------------- new account (D-01, Q10)

    @Transactional
    public StartResult register(String ticket, String termsVersion, String clientAddress, String userAgent) {
        throttle.consume("registration-ip", ClientAddressResolver.networkPrefix(clientAddress));
        if (!properties.currentTermsVersion().equals(termsVersion)) {
            throw new FieldValidationException("acceptedTermsVersion", "TERMS_VERSION_MISMATCH", "Accept the current terms to continue.");
        }
        Ticket t = consumeTicket(ticket);
        if (verifier().verifiedForAnySeller(t.telegramUserId())) {
            // RD-N03: this Telegram account is the verified identity of an existing seller account. A new
            // account would duplicate that seller; connect the existing account instead. The rollback keeps
            // the ticket usable for linking.
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "TELEGRAM_IDENTITY_HAS_ACCOUNT",
                    "This Telegram account is already verified for a TeleCart seller account. Connect that account instead.");
        }
        Instant now = clock.instant();
        UUID sellerId = ids.newId();
        accounts.insertTelegram(sellerId, t.language(), termsVersion, now);
        UUID linkId = insertLink(sellerId, t.telegramUserId(), "REGISTRATION", now)
                .orElseThrow(() -> new BusinessRuleViolation(HttpStatus.CONFLICT, "TELEGRAM_ALREADY_LINKED",
                        "This Telegram account already signs in to a seller account. Close and reopen the seller app."));
        IssuedSecret session = sessions.createMiniApp(sellerId, 1, linkId, properties.seller().idleTimeout(),
                properties.seller().absoluteTimeout(), false, label(userAgent));
        audit.success(AuditEntry.ActorType.SELLER, sellerId, "seller.register", "seller_account", sellerId,
                Map.of("termsVersion", termsVersion, "via", "TELEGRAM", "telegramVerification", recordVerification(sellerId, t.telegramUserId())));
        return new StartResult(Outcome.SIGNED_IN, session, sellerId, null, null);
    }

    // ---------------------------------------------------------------- existing account (D-02, D-03, Q1)

    /**
     * Proves ownership of an existing account with its password, then links this Telegram account for
     * sign-in. Uses the password sign-in limits. The ticket is spent only after the password is proven,
     * so a mistyped password does not force the seller to reopen the app.
     */
    @Transactional
    public StartResult linkExisting(String ticket, String username, String password, String clientAddress, String userAgent) {
        String normalized = Usernames.normalized(username);
        String network = ClientAddressResolver.networkPrefix(clientAddress);
        throttle.check("login-account", normalized);
        throttle.check("login-ip", network);
        peekTicket(ticket);
        SellerAccount account = passwords.verifyPassword(normalized, password, network, "seller.telegram_link");
        account = usable(accounts.byIdForUpdate(account.id()).orElseThrow(), "seller.telegram_link");
        Ticket t = consumeTicket(ticket);
        Instant now = clock.instant();
        if (activeLinkOfSeller(account.id()).isPresent()) {
            audit.failure(AuditEntry.ActorType.SELLER, account.id(), "seller.telegram_link", "seller_account", account.id(),
                    "SELLER_ALREADY_LINKED");
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "SELLER_ALREADY_LINKED",
                    "Telegram sign-in is already turned on for this account with another Telegram account. "
                            + "Turn it off on the website first.");
        }
        UUID linkId = insertLink(account.id(), t.telegramUserId(), "PASSWORD_PROOF", now)
                .orElseThrow(() -> new BusinessRuleViolation(HttpStatus.CONFLICT, "TELEGRAM_ALREADY_LINKED",
                        "This Telegram account already signs in to a seller account."));
        IssuedSecret session = sessions.createMiniApp(account.id(), account.credentialVersion(), linkId,
                properties.seller().idleTimeout(), properties.seller().absoluteTimeout(), true, label(userAgent));
        mail.enqueue(IdentityMail.Template.TELEGRAM_SIGN_IN_LINKED, account.id(),
                account.emailVerified() ? account.recoveryEmail() : null, account.usernameDisplay(), null);
        audit.success(AuditEntry.ActorType.SELLER, account.id(), "seller.telegram_link", "seller_telegram_auth_link", linkId,
                Map.of("via", "PASSWORD_PROOF", "telegramVerification", recordVerification(account.id(), t.telegramUserId())));
        return new StartResult(Outcome.SIGNED_IN, session, account.id(), null, null);
    }

    public LinkStatus status(UUID sellerId) {
        SellerAccount account = accounts.byId(sellerId).orElseThrow();
        Optional<ActiveLink> link = activeLinkOfSeller(sellerId);
        String relation = link.flatMap(l -> signInUser(l.id()))
                .map(user -> verifier().relation(sellerId, user).name()).orElse(null);
        return new LinkStatus(link.isPresent(), link.map(ActiveLink::linkedAt).orElse(null),
                link.map(ActiveLink::linkedVia).orElse(null), account.passwordSet(), account.emailVerified(), relation);
    }

    /**
     * FR-ONB-011 (RD-N03): the Telegram identity proven by the launch data becomes the verified
     * identity, unless the seller already has a different one (kept) or another seller has it.
     * The sign-in link itself does not depend on the outcome.
     */
    private String recordVerification(UUID sellerId, long telegramUserId) {
        return verifier().recordFromTelegramSignIn(sellerId, telegramUserId).name();
    }

    private com.telecart.identity.TelegramIdentityVerification verifier() {
        return verification.getIfAvailable(() -> new com.telecart.identity.TelegramIdentityVerification() {
            @Override
            public Result recordFromTelegramSignIn(UUID sellerId, long telegramUserId) {
                throw new IllegalStateException("Telegram verification is not available");
            }

            @Override
            public Relation relation(UUID sellerId, long signInTelegramUserId) {
                return Relation.NONE;
            }

            @Override
            public boolean verifiedForAnySeller(long telegramUserId) {
                return false;
            }
        });
    }

    private Optional<Long> signInUser(UUID linkId) {
        return jdbc.sql("SELECT telegram_user_id FROM seller_telegram_auth_link WHERE id = :id").param("id", linkId)
                .query(Long.class).optional();
    }

    /**
     * Turns Telegram sign-in off (Q2). The caller has checked recent password authentication. The last
     * usable way to sign in cannot be removed. Every Mini App session ends.
     */
    @Transactional
    public void unlink(UUID sellerId) {
        SellerAccount account = accounts.byIdForUpdate(sellerId).orElseThrow();
        if (!account.passwordSet()) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "LAST_SIGN_IN_METHOD",
                    "Telegram is the only way to sign in to this account. Set a username and password first.");
        }
        ActiveLink link = activeLinkOfSeller(sellerId).orElseThrow(() ->
                new BusinessRuleViolation(HttpStatus.NOT_FOUND, "NOT_FOUND", "Telegram sign-in is not turned on."));
        jdbc.sql("""
                UPDATE seller_telegram_auth_link SET status = 'UNLINKED', unlinked_at = :now, unlink_reason = 'SELLER_REQUEST'
                 WHERE id = :id AND status = 'ACTIVE'
                """).param("now", Timestamp.from(clock.instant())).param("id", link.id()).update();
        int ended = sessions.revokeMiniAppSessions(sellerId, "TELEGRAM_UNLINKED");
        mail.enqueue(IdentityMail.Template.TELEGRAM_SIGN_IN_UNLINKED, sellerId, account.emailVerified() ? account.recoveryEmail() : null,
                account.usernameDisplay(), null);
        audit.success(AuditEntry.ActorType.SELLER, sellerId, "seller.telegram_unlink", "seller_telegram_auth_link", link.id(),
                Map.of("sessionsEnded", ended));
    }

    // ---------------------------------------------------------------- first password (D-05, Q4)

    /**
     * Sets the first username and password of a Telegram-first account. Allowed only from a Mini App
     * session that signed in with Telegram within the recent-authentication window, and only while no
     * password exists. Other sessions end. The new password does not grant recent authentication.
     */
    @Transactional
    public SellerAccount enrolPassword(UUID sellerId, AuthSession current, String rawUsername, String password) {
        throttle.consume("password-enrolment", sellerId.toString());
        if (current == null || !current.miniApp()
                || current.createdAt().plus(properties.recentAuthentication()).isBefore(clock.instant())) {
            throw new BusinessRuleViolation(HttpStatus.FORBIDDEN, "TELEGRAM_SIGN_IN_REQUIRED",
                    "Close the seller app and open it again from Telegram, then set your password.");
        }
        SellerAccount account = accounts.byIdForUpdate(sellerId).orElseThrow();
        if (account.passwordSet()) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "PASSWORD_ALREADY_SET",
                    "This account already has a password. Change it in account security.");
        }
        String display = Usernames.display(rawUsername);
        if (!Usernames.valid(display)) {
            throw new FieldValidationException("username", "USERNAME_INVALID", "Use 3 to 32 letters, digits, dots or underscores.");
        }
        passwords.checkNewPassword(password, display, "password");
        if (accounts.byUsername(Usernames.normalized(display)).isPresent()) {
            throw usernameUnavailable();
        }
        int version;
        try {
            version = accounts.enrolPassword(sellerId, Usernames.normalized(display), display, hasher.hash(password), clock.instant())
                    .orElseThrow(() -> new BusinessRuleViolation(HttpStatus.CONFLICT, "PASSWORD_ALREADY_SET",
                            "This account already has a password."));
        } catch (DuplicateKeyException e) {
            throw usernameUnavailable();
        }
        sessions.updateCredentialVersion(current.id(), version);
        int ended = sessions.revokeAll(ActorType.SELLER, sellerId, current.id(), "PASSWORD_SET");
        mail.enqueue(IdentityMail.Template.PASSWORD_SET, sellerId, account.emailVerified() ? account.recoveryEmail() : null,
                display, null);
        audit.success(AuditEntry.ActorType.SELLER, sellerId, "seller.password_enrol", "seller_account", sellerId,
                Map.of("otherSessionsEnded", ended));
        return accounts.byId(sellerId).orElseThrow();
    }

    // ---------------------------------------------------------------- recovery email codes (D-04, Q7)

    @Transactional
    public void sendEmailCode(UUID sellerId) {
        throttle.consume("email-code-send", sellerId.toString());
        SellerAccount account = accounts.byIdForUpdate(sellerId).orElseThrow();
        if (account.recoveryEmail() == null || account.emailVerified()) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "NO_EMAIL_TO_CONFIRM", "There is no unconfirmed recovery email.");
        }
        emailCodes.send(sellerId, account.recoveryEmail(), account.usernameDisplay());
    }

    /** Empty when the code is refused; the attempt is still counted (committed). */
    @Transactional
    public Optional<SellerAccount> confirmEmailCode(UUID sellerId, String code) {
        throttle.consume("email-code-confirm", sellerId.toString());
        SellerAccount account = accounts.byIdForUpdate(sellerId).orElseThrow();
        if (account.recoveryEmail() == null || !emailCodes.confirm(sellerId, account.recoveryEmail(), code)) {
            audit.failure(AuditEntry.ActorType.SELLER, sellerId, "seller.recovery_email_verified", "seller_account", sellerId,
                    "CODE_INVALID");
            return Optional.empty();
        }
        accounts.markEmailVerified(sellerId, clock.instant());
        audit.success(AuditEntry.ActorType.SELLER, sellerId, "seller.recovery_email_verified", "seller_account", sellerId,
                Map.of("method", "CODE"));
        return accounts.byId(sellerId);
    }

    /** Whether setting the address needs recent password authentication: only when one exists (Q4). */
    public boolean hasRecoveryEmail(UUID sellerId) {
        return accounts.byId(sellerId).map(a -> a.recoveryEmail() != null).orElse(false);
    }

    /** Masks for responses. */
    static String masked(SellerAccount account) {
        return Emails.masked(account.recoveryEmail());
    }

    // ---------------------------------------------------------------- helpers

    private SellerAccount usable(SellerAccount account, String action) {
        if ("DEACTIVATED".equals(account.restrictionStatus())) {
            audit.failure(AuditEntry.ActorType.SELLER, account.id(), action, "seller_account", account.id(), "ACCOUNT_DEACTIVATED");
            throw new BusinessRuleViolation(HttpStatus.UNAUTHORIZED, "AUTHENTICATION_FAILED", "Sign-in is not possible for this account.");
        }
        if ("SECURITY_LOCKDOWN".equals(account.restrictionStatus())) {
            audit.failure(AuditEntry.ActorType.SELLER, account.id(), action, "seller_account", account.id(), "ACCOUNT_LOCKED_DOWN");
            throw new BusinessRuleViolation(HttpStatus.FORBIDDEN, "ACCOUNT_LOCKED_DOWN",
                    "This account is locked for security review. Contact TeleCart support.");
        }
        return account;
    }

    private Optional<ActiveLink> activeLinkOfUser(long telegramUserId) {
        return jdbc.sql("SELECT id, seller_id, linked_at, linked_via FROM seller_telegram_auth_link WHERE telegram_user_id = :u AND status = 'ACTIVE'")
                .param("u", telegramUserId).query(TelegramSellerAuthService::link).optional();
    }

    private Optional<ActiveLink> activeLinkOfSeller(UUID sellerId) {
        return jdbc.sql("SELECT id, seller_id, linked_at, linked_via FROM seller_telegram_auth_link WHERE seller_id = :s AND status = 'ACTIVE'")
                .param("s", sellerId).query(TelegramSellerAuthService::link).optional();
    }

    /** Empty when either side already has an active link (unique indexes decide, also under concurrency). */
    private Optional<UUID> insertLink(UUID sellerId, long telegramUserId, String via, Instant now) {
        UUID id = ids.newId();
        int inserted = jdbc.sql("""
                INSERT INTO seller_telegram_auth_link (id, seller_id, telegram_user_id, status, linked_via, linked_at)
                VALUES (:id, :s, :u, 'ACTIVE', :via, :now) ON CONFLICT DO NOTHING
                """).param("id", id).param("s", sellerId).param("u", telegramUserId).param("via", via)
                .param("now", Timestamp.from(now)).update();
        return inserted == 1 ? Optional.of(id) : Optional.empty();
    }

    private void peekTicket(String ticket) {
        boolean valid = ticket != null && ticket.length() >= 32 && ticket.length() <= 128 && jdbc.sql("""
                SELECT count(*) FROM telegram_enrolment_ticket WHERE token_hash = :h AND consumed_at IS NULL AND expires_at > :now
                """).param("h", SecureTokens.digest(ticket)).param("now", Timestamp.from(clock.instant())).query(Long.class).single() == 1;
        if (!valid) {
            throw ticketInvalid();
        }
    }

    private Ticket consumeTicket(String ticket) {
        if (ticket == null || ticket.length() < 32 || ticket.length() > 128) {
            throw ticketInvalid();
        }
        return jdbc.sql("""
                UPDATE telegram_enrolment_ticket SET consumed_at = :now
                 WHERE token_hash = :h AND consumed_at IS NULL AND expires_at > :now
                RETURNING telegram_user_id, language
                """).param("now", Timestamp.from(clock.instant())).param("h", SecureTokens.digest(ticket))
                .query((rs, n) -> new Ticket(rs.getLong(1), rs.getString(2))).optional().orElseThrow(TelegramSellerAuthService::ticketInvalid);
    }

    private static ActiveLink link(java.sql.ResultSet rs, int n) throws java.sql.SQLException {
        return new ActiveLink(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class),
                rs.getObject(3, OffsetDateTime.class).toInstant(), rs.getString(4));
    }

    private static BusinessRuleViolation ticketInvalid() {
        return new BusinessRuleViolation(HttpStatus.UNAUTHORIZED, "ENROLMENT_TICKET_INVALID",
                "This step has expired. Close the seller app and open it again from Telegram.");
    }

    private static BusinessRuleViolation usernameUnavailable() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "REGISTRATION_REFUSED", "This username cannot be used. Choose another username.");
    }

    private static String label(String userAgent) {
        String base = SellerAuthService.label(userAgent);
        return base == null ? "Seller app in Telegram" : "Seller app in Telegram (" + base + ")";
    }
}
