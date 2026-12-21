package com.telecart.identity.seller;

import com.telecart.identity.mail.IdentityMail;
import com.telecart.identity.token.OneTimeTokens;
import com.telecart.platform.crypto.Digests;
import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.web.BusinessRuleViolation;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/**
 * Short recovery-email codes for the seller Mini App (PROMPT-014A D-04, owner decision Q7). A code
 * is six digits, expires after ten minutes, works once, allows five attempts and is bound to the
 * address it was sent to: changing the address invalidates it. Only a digest salted with the row id
 * is stored; the code itself travels only inside the sealed outbox payload of the email.
 */
@Component
public class RecoveryEmailCodes {

    static final Duration LIFETIME = Duration.ofMinutes(10);
    static final int MAX_ATTEMPTS = 5;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final JdbcClient jdbc;
    private final OneTimeTokens tokens;
    private final IdentityMail mail;
    private final IdGenerator ids;
    private final Clock clock;

    public RecoveryEmailCodes(JdbcClient jdbc, OneTimeTokens tokens, IdentityMail mail, IdGenerator ids, Clock clock) {
        this.jdbc = jdbc;
        this.tokens = tokens;
        this.mail = mail;
        this.ids = ids;
        this.clock = clock;
    }

    /** Issues a new code (superseding earlier ones) and queues the email. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void send(UUID sellerId, String email, String username) {
        tokens.invalidateOutstanding(OneTimeTokens.Purpose.EMAIL_CODE, SellerAuthService.SUBJECT, sellerId);
        Instant now = clock.instant();
        UUID id = ids.newId();
        String code = String.format("%06d", RANDOM.nextInt(1_000_000));
        jdbc.sql("""
                INSERT INTO one_time_token (id, purpose, subject_type, subject_id, token_hash, bound_value_hash, expires_at, created_at)
                VALUES (:id, 'EMAIL_CODE', :st, :sid, :h, :b, :exp, :now)
                """).param("id", id).param("st", SellerAuthService.SUBJECT).param("sid", sellerId).param("h", digest(id, code))
                .param("b", Digests.sha256(email)).param("exp", Timestamp.from(now.plus(LIFETIME)))
                .param("now", Timestamp.from(now)).update();
        mail.enqueue(IdentityMail.Template.EMAIL_CODE, sellerId, email, username, code);
    }

    /**
     * Checks a code against the seller's latest outstanding one and consumes it on success. Every
     * attempt counts; after {@link #MAX_ATTEMPTS} the code is spent. The row is locked, so two
     * attempts at once are counted one after the other. Returns false instead of throwing, so the
     * caller's transaction commits the attempt count before the refusal is reported.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public boolean confirm(UUID sellerId, String email, String code) {
        Instant now = clock.instant();
        record Outstanding(UUID id, byte[] hash, byte[] bound, int attempts) {
        }
        Outstanding row = jdbc.sql("""
                SELECT id, token_hash, bound_value_hash, attempts FROM one_time_token
                 WHERE purpose = 'EMAIL_CODE' AND subject_type = :st AND subject_id = :sid AND consumed_at IS NULL AND expires_at > :now
                 ORDER BY created_at DESC LIMIT 1 FOR UPDATE
                """).param("st", SellerAuthService.SUBJECT).param("sid", sellerId).param("now", Timestamp.from(now))
                .query((rs, n) -> new Outstanding(rs.getObject(1, UUID.class), rs.getBytes(2), rs.getBytes(3), rs.getInt(4)))
                .optional().orElse(null);
        if (row == null) {
            return false;
        }
        int attempts = row.attempts() + 1;
        boolean matches = code != null && code.matches("^[0-9]{6}$") && Digests.equal(row.hash(), digest(row.id(), code))
                && email != null && Digests.equal(row.bound(), Digests.sha256(email));
        boolean spent = matches || attempts >= MAX_ATTEMPTS;
        jdbc.sql("UPDATE one_time_token SET attempts = :a, consumed_at = CASE WHEN :spent THEN CAST(:now AS timestamptz) END WHERE id = :id")
                .param("a", attempts).param("spent", spent).param("now", Timestamp.from(now)).param("id", row.id()).update();
        return matches;
    }

    private static byte[] digest(UUID id, String code) {
        return Digests.sha256(id + ":" + code);
    }

    static BusinessRuleViolation invalid() {
        return new BusinessRuleViolation(HttpStatus.BAD_REQUEST, "CODE_INVALID",
                "This code is incorrect or has expired. Request a new code.");
    }
}
