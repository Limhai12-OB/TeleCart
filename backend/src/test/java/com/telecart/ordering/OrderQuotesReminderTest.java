package com.telecart.ordering;

import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * RD-T04 (corrects RD-R01): a quote reminder is due 30 minutes before expiry when at least 30 minutes are left at issue;
 * with exactly 30 minutes it is due at once; with less there is no reminder (the revision notice carries the exact expiry).
 * Deterministic boundary test at 29:59, 30:00 and 30:01.
 */
class OrderQuotesReminderTest {

    private static final Instant ISSUED = Instant.parse("2026-12-25T03:00:00Z");

    @Test
    void twentyNineMinutesFiftyNineSecondsLeftHasNoReminder() {
        assertThat(OrderQuotes.remindAt(ISSUED, ISSUED.plus(Duration.ofMinutes(29).plusSeconds(59)))).isEmpty();
    }

    @Test
    void exactlyThirtyMinutesLeftHasAReminderDueAtOnce() {
        assertThat(OrderQuotes.remindAt(ISSUED, ISSUED.plus(Duration.ofMinutes(30)))).contains(ISSUED);
    }

    @Test
    void thirtyMinutesOneSecondLeftHasAReminderThirtyMinutesBeforeExpiry() {
        Instant expires = ISSUED.plus(Duration.ofMinutes(30).plusSeconds(1));
        assertThat(OrderQuotes.remindAt(ISSUED, expires)).contains(expires.minus(Duration.ofMinutes(30)));
        assertThat(OrderQuotes.remindAt(ISSUED, expires)).contains(ISSUED.plusSeconds(1));
    }

    @Test
    void longQuotesAreRemindedThirtyMinutesBeforeExpiry() {
        Instant expires = ISSUED.plus(Duration.ofHours(4));
        assertThat(OrderQuotes.remindAt(ISSUED, expires)).contains(expires.minus(Duration.ofMinutes(30)));
    }
}
