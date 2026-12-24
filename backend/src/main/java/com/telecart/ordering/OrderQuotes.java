package com.telecart.ordering;

import com.telecart.platform.web.FieldValidationException;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

/**
 * Delivery quote rules (PROMPT-016B; FR-ORDER-020 to FR-ORDER-023, RD-O04, RD-O05, RD-P02, RD-Q01, RD-Q02, RD-R01). Pure
 * calculations, so the rules are the same wherever they are applied.
 *
 * <ul>
 *   <li>Version 1 is the initial quote; versions 2 and 3 are revisions; there is no version 4.</li>
 *   <li>A version expires at min(issuedAt + 2 h, version 1 issuedAt + 4 h).</li>
 *   <li>RD-T04 (corrects RD-R01): a reminder is due 30 minutes before expiry when at least 30 minutes are left at issue.
 *       With exactly 30 minutes left it is due at once (remind_at = issued_at); with less than 30 minutes there is no
 *       separate reminder (the revision notice itself carries the exact expiry time).</li>
 * </ul>
 */
final class OrderQuotes {

    static final int MAX_VERSION = 3;
    static final Duration VALIDITY = Duration.ofHours(2);
    static final Duration ABSOLUTE_CAP = Duration.ofHours(4);
    static final Duration REMINDER_LEAD = Duration.ofMinutes(30);
    static final int MAX_ESTIMATE = 120;
    private static final String FEE_PATTERN = "^[0-9]{1,10}(\\.[0-9]{1,2})?$";

    private OrderQuotes() {
    }

    static Instant expiresAt(Instant issuedAt, Instant firstIssuedAt) {
        Instant own = issuedAt.plus(VALIDITY);
        Instant cap = firstIssuedAt.plus(ABSOLUTE_CAP);
        return own.isBefore(cap) ? own : cap;
    }

    static Optional<Instant> remindAt(Instant issuedAt, Instant expiresAt) {
        Instant remind = expiresAt.minus(REMINDER_LEAD);
        return remind.isBefore(issuedAt) ? Optional.empty() : Optional.of(remind);
    }

    /**
     * Parses the delivery fee exactly: a non-negative decimal string with at most two decimals; whole riel for KHR (no
     * decimal part at all). Never through floating point.
     */
    static BigDecimal fee(String raw, String currency) {
        if (raw == null || !raw.matches(FEE_PATTERN)) {
            throw new FieldValidationException("deliveryFee", "VALIDATION_FAILED", "Enter the delivery fee as an amount, for example 1.50.");
        }
        BigDecimal fee = new BigDecimal(raw);
        if ("KHR".equals(currency) && raw.contains(".")) {
            throw new FieldValidationException("deliveryFee", "VALIDATION_FAILED", "Enter the delivery fee in whole riel.");
        }
        return fee.setScale(2);
    }

    /** The optional delivery estimate: trimmed, at most 120 characters, one line; blank means none. */
    static String estimate(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String value = raw.strip();
        if (value.length() > MAX_ESTIMATE || value.chars().anyMatch(Character::isISOControl)) {
            throw new FieldValidationException("estimate", "VALIDATION_FAILED", "Use at most " + MAX_ESTIMATE + " characters on one line.");
        }
        return value;
    }
}
