package com.telecart.seller;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.identity.SellerAccountOperations;
import com.telecart.identity.throttle.ThrottleService;
import com.telecart.platform.crypto.Digests;
import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.outbox.OutboxEventDraft;
import com.telecart.platform.outbox.OutboxWriter;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.FieldValidationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Seller verification (SM-01, FR-ONB-001 to FR-ONB-005). Approval is always a manual
 * administrator decision; nothing here approves automatically or simulates a verification.
 */
@Service
public class SellerVerificationService {

    public enum TelegramOutcome { VERIFIED, ALREADY_VERIFIED, IDENTITY_IN_USE, CHANGE_NOT_ALLOWED }

    /** Telegram contact phone verification (RD-K01). */
    public static final String TELEGRAM_CONTACT = "TELEGRAM_CONTACT";

    public enum PromptOutcome { PROMPT, INVALID, IDENTITY_MISMATCH }

    public enum ContactOutcome { VERIFIED, NO_CHALLENGE, NOT_OWN_CONTACT, FORWARDED, NUMBER_MISMATCH, LOCKED }

    public record ContactResult(ContactOutcome outcome, UUID sellerId) {
    }

    static final Duration PHONE_CODE_LIFETIME = Duration.ofMinutes(10);
    private static final SecureRandom RANDOM = new SecureRandom();

    private final SellerVerificationRepository repository;
    private final List<PhoneVerificationProvider> providers;
    private final ThrottleService throttle;
    private final SellerAccountOperations accounts;
    private final AuditRecorder audit;
    private final OutboxWriter outbox;
    private final IdGenerator ids;
    private final Clock clock;
    private final byte[] codeKey;
    private final boolean telegramContactEnabled;
    private final String botUsername;

    public SellerVerificationService(SellerVerificationRepository repository, List<PhoneVerificationProvider> providers,
                                     ThrottleService throttle, SellerAccountOperations accounts, AuditRecorder audit,
                                     OutboxWriter outbox, IdGenerator ids, Clock clock,
                                     com.telecart.platform.crypto.SecretBox secrets,
                                     @org.springframework.beans.factory.annotation.Value("${telecart.seller.phone-verification.telegram-contact-enabled:true}") boolean telegramContactEnabled,
                                     @org.springframework.beans.factory.annotation.Value("${telecart.telegram.bot-username:}") String botUsername) {
        this.telegramContactEnabled = telegramContactEnabled;
        this.botUsername = botUsername;
        this.repository = repository;
        this.providers = List.copyOf(providers);
        this.throttle = throttle;
        this.accounts = accounts;
        this.audit = audit;
        this.outbox = outbox;
        this.ids = ids;
        this.clock = clock;
        this.codeKey = secrets.derivedKey("phone-verification-codes");
    }

    @Transactional
    public SellerVerificationRecord current(UUID sellerId) {
        return repository.getOrCreate(sellerId);
    }

    public boolean phoneVerificationAvailable() {
        return telegramContactAvailable() || !providers.isEmpty();
    }

    boolean telegramContactAvailable() {
        return telegramContactEnabled && botUsername != null && botUsername.matches("^[A-Za-z][A-Za-z0-9_]{3,31}$");
    }

    // ------------------------------------------------------------ Telegram (FR-ONB-002)

    /** Whether the seller may (re)verify a Telegram identity now. */
    @Transactional
    public void requireTelegramChangeAllowed(UUID sellerId) {
        SellerVerificationRecord v = repository.getOrCreate(sellerId);
        if (List.of("PENDING_REVIEW", "APPROVED").contains(v.status()) && v.telegramVerified()) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION",
                    "Your Telegram account is part of a submitted or approved verification and cannot be changed now.");
        }
    }

    /** Records the server-validated Telegram user id (from the bot) as the seller's verified identity. */
    @Transactional
    public TelegramOutcome recordTelegramIdentity(UUID sellerId, long telegramUserId) {
        SellerVerificationRecord v = repository.lock(sellerId);
        if (v.telegramUserId() != null && v.telegramUserId() == telegramUserId) {
            return TelegramOutcome.ALREADY_VERIFIED;
        }
        if (List.of("PENDING_REVIEW", "APPROVED").contains(v.status()) && v.telegramVerified()) {
            return TelegramOutcome.CHANGE_NOT_ALLOWED;
        }
        lockTelegramIdentity(telegramUserId);
        boolean taken = repository.jdbc().sql("SELECT EXISTS (SELECT 1 FROM seller_verification WHERE telegram_user_id = :tg AND seller_id <> :s)")
                .param("tg", telegramUserId).param("s", sellerId).query(Boolean.class).single();
        if (taken) {
            audit(sellerId, "seller.telegram_verification", AuditEntry.Outcome.REFUSED, "TELEGRAM_IDENTITY_IN_USE", Map.of());
            return TelegramOutcome.IDENTITY_IN_USE;
        }
        try {
            repository.jdbc().sql("""
                    UPDATE seller_verification SET telegram_user_id = :tg, telegram_verified_at = :now, version = version + 1
                     WHERE seller_id = :s
                    """).param("tg", telegramUserId).param("now", Timestamp.from(clock.instant())).param("s", sellerId).update();
        } catch (DuplicateKeyException e) {
            audit(sellerId, "seller.telegram_verification", AuditEntry.Outcome.REFUSED, "TELEGRAM_IDENTITY_IN_USE", Map.of());
            return TelegramOutcome.IDENTITY_IN_USE;
        }
        audit(sellerId, "seller.telegram_verification", AuditEntry.Outcome.SUCCESS, null, Map.of());
        return TelegramOutcome.VERIFIED;
    }

    /**
     * FR-ONB-011 (RD-N03): records the Telegram identity proven by Seller Mini App launch data, used on
     * registration and on linking Telegram sign-in. Unlike {@link #recordTelegramIdentity}, this never
     * replaces a different verified identity: that needs the bot verification workflow.
     */
    @Transactional
    public TelegramOutcome recordFromTelegramSignIn(UUID sellerId, long telegramUserId) {
        SellerVerificationRecord v = repository.lock(sellerId);
        if (v.telegramUserId() != null && v.telegramVerified()) {
            if (v.telegramUserId() == telegramUserId) {
                return TelegramOutcome.ALREADY_VERIFIED;
            }
            audit(sellerId, "seller.telegram_verification", AuditEntry.Outcome.REFUSED, "VERIFIED_IDENTITY_KEPT",
                    Map.of("source", "TELEGRAM_SIGN_IN"));
            return TelegramOutcome.CHANGE_NOT_ALLOWED;
        }
        lockTelegramIdentity(telegramUserId);
        boolean taken = repository.jdbc().sql("SELECT EXISTS (SELECT 1 FROM seller_verification WHERE telegram_user_id = :tg AND seller_id <> :s)")
                .param("tg", telegramUserId).param("s", sellerId).query(Boolean.class).single();
        if (taken) {
            audit(sellerId, "seller.telegram_verification", AuditEntry.Outcome.REFUSED, "TELEGRAM_IDENTITY_IN_USE",
                    Map.of("source", "TELEGRAM_SIGN_IN"));
            return TelegramOutcome.IDENTITY_IN_USE;
        }
        repository.jdbc().sql("UPDATE seller_verification SET telegram_user_id = :tg, telegram_verified_at = :now, "
                        + "version = version + 1 WHERE seller_id = :s")
                .param("tg", telegramUserId).param("now", Timestamp.from(clock.instant())).param("s", sellerId).update();
        audit(sellerId, "seller.telegram_verification", AuditEntry.Outcome.SUCCESS, null, Map.of("source", "TELEGRAM_SIGN_IN"));
        return TelegramOutcome.VERIFIED;
    }

    /**
     * Serializes writers of one Telegram identity until commit, so the uniqueness check is reliable and
     * a concurrent writer never hits the unique index (which would abort the caller's whole
     * transaction, for example a registration).
     */
    private void lockTelegramIdentity(long telegramUserId) {
        repository.jdbc().sql("SELECT pg_advisory_xact_lock(hashtextextended(:k, 0))")
                .param("k", "telegram-verified-identity:" + telegramUserId).query((rs, n) -> 1).single();
    }

    /** Telegram identity currently verified for a seller (used by bot linking, FR-NOTIF-002). */
    public Optional<Long> verifiedTelegramUser(UUID sellerId) {
        return repository.find(sellerId).map(SellerVerificationRecord::telegramUserId);
    }

    // ------------------------------------------------------------ Phone (FR-ONB-001, TOD-09)

    /** telegramLink is set for TELEGRAM_CONTACT: the bot deep link where the seller shares the number. */
    public record PhoneChallenge(UUID challengeId, Instant expiresAt, String method, String telegramLink) {
    }

    @Transactional
    public PhoneChallenge startPhoneVerification(UUID sellerId, String rawPhone, String requestedMethod) {
        String phone = PhoneNumbers.normalize(rawPhone);
        boolean contact = TELEGRAM_CONTACT.equalsIgnoreCase(requestedMethod == null ? "" : requestedMethod.trim())
                || ((requestedMethod == null || requestedMethod.isBlank()) && telegramContactAvailable());
        if (contact) {
            return startTelegramContact(sellerId, phone);
        }
        PhoneVerificationProvider provider = provider(requestedMethod);
        SellerVerificationRecord v = repository.lock(sellerId);
        requireEditable(v, "phone");
        throttle.consume("phone-verification", sellerId.toString());
        String code = String.format(Locale.ROOT, "%06d", RANDOM.nextInt(1_000_000));
        UUID id = ids.newId();
        Instant expires = clock.instant().plus(PHONE_CODE_LIFETIME);
        repository.jdbc().sql("UPDATE phone_verification_challenge SET consumed_at = :now WHERE seller_id = :s AND consumed_at IS NULL")
                .param("now", Timestamp.from(clock.instant())).param("s", sellerId).update();
        repository.jdbc().sql("""
                INSERT INTO phone_verification_challenge (id, seller_id, phone_e164, method, code_hash, expires_at)
                VALUES (:id, :s, :p, :m, :h, :exp)
                """).param("id", id).param("s", sellerId).param("p", phone).param("m", provider.method())
                .param("h", codeHash(id, code)).param("exp", Timestamp.from(expires)).update();
        provider.deliver(phone, code);
        audit(sellerId, "seller.phone_verification_started", AuditEntry.Outcome.SUCCESS, null, Map.of("method", provider.method()));
        return new PhoneChallenge(id, expires, provider.method(), null);
    }

    private PhoneChallenge startTelegramContact(UUID sellerId, String phone) {
        if (!telegramContactAvailable()) {
            throw new BusinessRuleViolation(HttpStatus.SERVICE_UNAVAILABLE, "PROVIDER_UNAVAILABLE",
                    "Phone verification through Telegram is not available right now. Try again later.");
        }
        SellerVerificationRecord v = repository.lock(sellerId);
        requireEditable(v, "phone");
        if (!v.telegramVerified()) {
            throw new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "VERIFICATION_INCOMPLETE",
                    "Verify your Telegram account first; the number is shared from that account.");
        }
        throttle.consume("phone-verification", sellerId.toString());
        Instant now = clock.instant();
        String token = com.telecart.platform.crypto.SecureTokens.newToken();
        UUID id = ids.newId();
        Instant expires = now.plus(PHONE_CODE_LIFETIME);
        repository.jdbc().sql("UPDATE phone_verification_challenge SET consumed_at = :now WHERE seller_id = :s AND consumed_at IS NULL")
                .param("now", Timestamp.from(now)).param("s", sellerId).update();
        repository.jdbc().sql("""
                INSERT INTO phone_verification_challenge (id, seller_id, phone_e164, method, code_hash, expires_at)
                VALUES (:id, :s, :p, :m, :h, :exp)
                """).param("id", id).param("s", sellerId).param("p", phone).param("m", TELEGRAM_CONTACT)
                .param("h", Digests.sha256(token)).param("exp", Timestamp.from(expires)).update();
        audit(sellerId, "seller.phone_verification_started", AuditEntry.Outcome.SUCCESS, null, Map.of("method", TELEGRAM_CONTACT));
        return new PhoneChallenge(id, expires, TELEGRAM_CONTACT, "https://t.me/" + botUsername + "?start=p_" + token);
    }

    /** /start p_<token> in the bot: whether to show the share-contact button to this Telegram user. */
    @Transactional
    public PromptOutcome telegramContactPrompt(String token, long telegramUserId) {
        if (token == null || token.length() > 64) {
            return PromptOutcome.INVALID;
        }
        Optional<UUID> seller = repository.jdbc().sql("""
                SELECT seller_id FROM phone_verification_challenge
                 WHERE code_hash = :h AND method = :m AND consumed_at IS NULL AND expires_at > :now
                """).param("h", Digests.sha256(token)).param("m", TELEGRAM_CONTACT).param("now", Timestamp.from(clock.instant()))
                .query(UUID.class).optional();
        if (seller.isEmpty()) {
            return PromptOutcome.INVALID;
        }
        Optional<Long> verified = verifiedTelegramUser(seller.get());
        if (verified.isEmpty() || verified.get() != telegramUserId) {
            audit(seller.get(), "seller.phone_verification", AuditEntry.Outcome.REFUSED, "TELEGRAM_IDENTITY_MISMATCH", Map.of());
            return PromptOutcome.IDENTITY_MISMATCH;
        }
        return PromptOutcome.PROMPT;
    }

    /**
     * A contact shared in the bot (RD-K01). Accepted only from the seller's verified Telegram account in a
     * private chat, not forwarded, describing the sender, matching the submitted number, for an open challenge.
     */
    @Transactional
    public ContactResult acceptTelegramContact(long fromUserId, Long contactUserId, String contactPhone, boolean forwarded) {
        Optional<UUID> found = repository.jdbc().sql("SELECT seller_id FROM seller_verification WHERE telegram_user_id = :tg")
                .param("tg", fromUserId).query(UUID.class).optional();
        if (found.isEmpty()) {
            return new ContactResult(ContactOutcome.NO_CHALLENGE, null);
        }
        UUID sellerId = found.get();
        SellerVerificationRecord v = repository.lock(sellerId);
        Instant now = clock.instant();
        record Open(UUID id, String phone, int attempts) {
        }
        Optional<Open> open = repository.jdbc().sql("""
                SELECT id, phone_e164, attempts FROM phone_verification_challenge
                 WHERE seller_id = :s AND method = :m AND consumed_at IS NULL AND expires_at > :now
                 ORDER BY created_at DESC LIMIT 1 FOR UPDATE
                """).param("s", sellerId).param("m", TELEGRAM_CONTACT).param("now", Timestamp.from(now))
                .query((rs, n) -> new Open(rs.getObject(1, UUID.class), rs.getString(2), rs.getInt(3))).optional();
        if (open.isEmpty()) {
            return new ContactResult(ContactOutcome.NO_CHALLENGE, sellerId);
        }
        if (List.of("PENDING_REVIEW", "APPROVED").contains(v.status())) {
            return refuse(sellerId, open.get().id(), ContactOutcome.LOCKED);
        }
        if (forwarded) {
            return refuse(sellerId, open.get().id(), ContactOutcome.FORWARDED);
        }
        if (contactUserId == null || contactUserId != fromUserId) {
            return refuse(sellerId, open.get().id(), ContactOutcome.NOT_OWN_CONTACT);
        }
        String shared;
        try {
            String digits = contactPhone == null ? "" : contactPhone.trim();
            shared = PhoneNumbers.normalize(digits.startsWith("+") ? digits : "+" + digits);
        } catch (FieldValidationException e) {
            shared = null;
        }
        if (shared == null || !shared.equals(open.get().phone())) {
            return refuse(sellerId, open.get().id(), ContactOutcome.NUMBER_MISMATCH);
        }
        int consumed = repository.jdbc().sql("UPDATE phone_verification_challenge SET consumed_at = :now, attempts = attempts + 1 "
                        + "WHERE id = :id AND consumed_at IS NULL")
                .param("now", Timestamp.from(now)).param("id", open.get().id()).update();
        if (consumed == 0) {
            return new ContactResult(ContactOutcome.NO_CHALLENGE, sellerId);
        }
        repository.jdbc().sql("""
                UPDATE seller_verification SET phone_e164 = :p, phone_verified_at = :now, phone_method = :m, version = version + 1
                 WHERE seller_id = :s
                """).param("p", shared).param("now", Timestamp.from(now)).param("m", TELEGRAM_CONTACT).param("s", sellerId).update();
        audit(sellerId, "seller.phone_verification", AuditEntry.Outcome.SUCCESS, null, Map.of("method", TELEGRAM_CONTACT));
        return new ContactResult(ContactOutcome.VERIFIED, sellerId);
    }

    private ContactResult refuse(UUID sellerId, UUID challengeId, ContactOutcome outcome) {
        // Each refused contact counts as an attempt; after five the challenge is spent.
        repository.jdbc().sql("UPDATE phone_verification_challenge SET attempts = attempts + 1, "
                        + "consumed_at = CASE WHEN attempts + 1 >= 5 THEN :now ELSE consumed_at END WHERE id = :id")
                .param("now", Timestamp.from(clock.instant())).param("id", challengeId).update();
        audit(sellerId, "seller.phone_verification", AuditEntry.Outcome.REFUSED, outcome.name(), Map.of("method", TELEGRAM_CONTACT));
        return new ContactResult(outcome, sellerId);
    }

    @Transactional(noRollbackFor = BusinessRuleViolation.class)
    public SellerVerificationRecord confirmPhoneVerification(UUID sellerId, UUID challengeId, String code) {
        throttle.check("phone-confirmation", sellerId.toString());
        record Challenge(String phone, String method, byte[] hash, int attempts, Instant expires, Instant consumed) {
        }
        Challenge c = repository.jdbc().sql("""
                SELECT phone_e164, method, code_hash, attempts, expires_at, consumed_at FROM phone_verification_challenge
                 WHERE id = :id AND seller_id = :s FOR UPDATE
                """).param("id", challengeId).param("s", sellerId)
                .query((rs, n) -> new Challenge(rs.getString(1), rs.getString(2), rs.getBytes(3), rs.getInt(4),
                        rs.getObject(5, java.time.OffsetDateTime.class).toInstant(),
                        rs.getObject(6, java.time.OffsetDateTime.class) == null ? null
                                : rs.getObject(6, java.time.OffsetDateTime.class).toInstant()))
                .optional().orElseThrow(() -> new BusinessRuleViolation(HttpStatus.NOT_FOUND, "NOT_FOUND",
                        "The requested resource was not found."));
        if (TELEGRAM_CONTACT.equals(c.method()) || c.consumed() != null || !c.expires().isAfter(clock.instant()) || c.attempts() >= 5) {
            throw challengeInvalid();
        }
        boolean ok = code != null && code.matches("^[0-9]{6}$") && Digests.equal(codeHash(challengeId, code), c.hash());
        repository.jdbc().sql("UPDATE phone_verification_challenge SET attempts = attempts + 1"
                        + (ok ? ", consumed_at = :now" : "") + " WHERE id = :id")
                .param("now", Timestamp.from(clock.instant())).param("id", challengeId).update();
        if (!ok) {
            throttle.record("phone-confirmation", sellerId.toString());
            audit(sellerId, "seller.phone_verification", AuditEntry.Outcome.REFUSED, "CODE_INCORRECT", Map.of());
            throw new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "TOKEN_INVALID",
                    "The code is incorrect. Check the code and try again.");
        }
        SellerVerificationRecord v = repository.lock(sellerId);
        requireEditable(v, "phone");
        repository.jdbc().sql("""
                UPDATE seller_verification SET phone_e164 = :p, phone_verified_at = :now, phone_method = :m, version = version + 1
                 WHERE seller_id = :s
                """).param("p", c.phone()).param("now", Timestamp.from(clock.instant())).param("m", c.method())
                .param("s", sellerId).update();
        audit(sellerId, "seller.phone_verification", AuditEntry.Outcome.SUCCESS, null, Map.of("method", c.method()));
        return repository.find(sellerId).orElseThrow();
    }

    // ------------------------------------------------------------ Submission (FR-ONB-003, FR-ONB-005)

    @Transactional
    public SellerVerificationRecord submit(UUID sellerId) {
        SellerVerificationRecord v = repository.lock(sellerId);
        if (!List.of("NOT_SUBMITTED", "REJECTED", "REVOKED").contains(v.status())) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION", switch (v.status()) {
                case "PENDING_REVIEW" -> "Your verification is already waiting for review.";
                case "APPROVED" -> "Your verification is already approved.";
                default -> "Your verification cannot be resubmitted now. Contact TeleCart support.";
            });
        }
        if (!v.telegramVerified() || !v.phoneVerified()) {
            throw new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "VERIFICATION_INCOMPLETE",
                    "Verify your Telegram account and phone number before submitting.");
        }
        SellerAccountOperations.SellerSummary seller = accounts.find(sellerId).orElseThrow();
        if (!accounts.currentTermsVersion().equals(seller.termsVersionAccepted())) {
            throw new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "VERIFICATION_INCOMPLETE",
                    "Accept the current seller terms before submitting.");
        }
        if (!"ACTIVE".equals(seller.restriction())) {
            throw new BusinessRuleViolation(HttpStatus.FORBIDDEN, "FORBIDDEN", "Your account is restricted. Contact TeleCart support.");
        }
        Instant now = clock.instant();
        repository.jdbc().sql("""
                UPDATE seller_verification SET status = 'PENDING_REVIEW', submitted_at = :now, decided_at = NULL, decided_by = NULL,
                       rejection_reason = NULL, version = version + 1 WHERE seller_id = :s
                """).param("now", Timestamp.from(now)).param("s", sellerId).update();
        repository.recordDecision(sellerId, "SUBMITTED", null, null, now);
        audit(sellerId, "seller.verification_submitted", AuditEntry.Outcome.SUCCESS, null,
                Map.of("resubmission", !"NOT_SUBMITTED".equals(v.status())));
        return repository.find(sellerId).orElseThrow();
    }

    // ------------------------------------------------------------ Administrator decision (FR-ONB-004)

    @Transactional
    public SellerVerificationRecord decide(UUID verificationId, UUID administratorId, boolean approve, String reason) {
        SellerVerificationRecord v = repository.findById(verificationId)
                .orElseThrow(() -> new BusinessRuleViolation(HttpStatus.NOT_FOUND, "NOT_FOUND", "The requested resource was not found."));
        String trimmed = reason == null ? null : reason.trim();
        if (!approve && (trimmed == null || trimmed.isEmpty())) {
            throw new FieldValidationException("reason", "REASON_REQUIRED", "A rejection reason is required.");
        }
        Instant now = clock.instant();
        int updated = repository.jdbc().sql("""
                UPDATE seller_verification SET status = :to, decided_at = :now, decided_by = :admin, rejection_reason = :reason,
                       version = version + 1
                 WHERE id = :id AND status = 'PENDING_REVIEW' AND telegram_verified_at IS NOT NULL AND phone_verified_at IS NOT NULL
                """).param("to", approve ? "APPROVED" : "REJECTED").param("now", Timestamp.from(now)).param("admin", administratorId)
                .param("reason", approve ? null : trimmed).param("id", verificationId).update();
        if (updated == 0) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION",
                    "This submission is no longer waiting for review.");
        }
        repository.recordDecision(v.sellerId(), approve ? "APPROVED" : "REJECTED", trimmed, administratorId, now);
        audit.record(new AuditEntry(AuditEntry.ActorType.ADMIN, administratorId, null,
                approve ? "seller.verification_approved" : "seller.verification_rejected", "seller_verification",
                verificationId.toString(), AuditEntry.Outcome.SUCCESS, approve ? null : trimmed, Map.of("sellerId", v.sellerId().toString())));
        outbox.append(new OutboxEventDraft("seller.verification_decided", 1, "seller_account", v.sellerId(), null, null,
                "{\"decision\":\"" + (approve ? "APPROVED" : "REJECTED") + "\"}", null));
        return repository.findById(verificationId).orElseThrow();
    }

    /** Approved → Revoked with a reason (SM-01); the caller restricts the account (SM-01b). */
    @Transactional
    public boolean revoke(UUID sellerId, UUID administratorId, String reason) {
        Instant now = clock.instant();
        int updated = repository.jdbc().sql("""
                UPDATE seller_verification SET status = 'REVOKED', decided_at = :now, decided_by = :admin, rejection_reason = :r,
                       version = version + 1 WHERE seller_id = :s AND status = 'APPROVED'
                """).param("now", Timestamp.from(now)).param("admin", administratorId).param("r", reason).param("s", sellerId).update();
        if (updated == 1) {
            repository.recordDecision(sellerId, "REVOKED", reason, administratorId, now);
        }
        return updated == 1;
    }

    // ------------------------------------------------------------ helpers

    private void requireEditable(SellerVerificationRecord v, String element) {
        if (List.of("PENDING_REVIEW", "APPROVED").contains(v.status())) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION",
                    "Your verification is submitted or approved; the " + element + " cannot be changed now.");
        }
    }

    private PhoneVerificationProvider provider(String requested) {
        if (providers.isEmpty()) {
            throw new BusinessRuleViolation(HttpStatus.SERVICE_UNAVAILABLE, "PROVIDER_UNAVAILABLE",
                    "Phone verification is not available yet. TeleCart has not enabled a verification method.");
        }
        if (requested == null || requested.isBlank()) {
            return providers.getFirst();
        }
        return providers.stream().filter(p -> p.method().equalsIgnoreCase(requested.trim())).findFirst()
                .orElseThrow(() -> new FieldValidationException("method", "METHOD_NOT_SUPPORTED", "This verification method is not available."));
    }

    private byte[] codeHash(UUID challengeId, String code) {
        return Digests.hmacSha256(codeKey, (challengeId + ":" + code).getBytes(StandardCharsets.US_ASCII));
    }

    private static BusinessRuleViolation challengeInvalid() {
        return new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "TOKEN_INVALID",
                "This code has expired or was already used. Request a new code.");
    }

    private void audit(UUID sellerId, String action, AuditEntry.Outcome outcome, String reason, Map<String, Object> details) {
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, null, action, "seller_account", sellerId.toString(),
                outcome, reason, details));
    }
}
