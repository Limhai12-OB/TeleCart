package com.telecart.ordering;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;

import static org.assertj.core.api.Assertions.assertThat;

/** PROMPT-017 pure rules: RD-Q03 return period, cumulative refund allocation, RD-U03 deductions, FR-RET-019 targets. */
class AftersalesRulesTest {

    private static final ZoneId PP = ZoneId.of("Asia/Phnom_Penh");

    @Test
    void returnPeriodFollowsTheCambodiaCalendar() {
        // RD-Q03 example: completed 2026-12-25 23:30 Phnom Penh → last moment 2027-01-01 23:59:59.999999, refused from 2027-01-02 00:00.
        Instant completed = LocalDateTime.of(2026, 12, 25, 23, 30).atZone(PP).toInstant();
        Instant end = AftersalesRecords.periodEnd(completed, 7);
        assertThat(end).isEqualTo(LocalDateTime.of(2027, 1, 2, 0, 0).atZone(PP).toInstant());
        assertThat(AftersalesRecords.lastMoment(end)).isEqualTo(end.minus(1, ChronoUnit.MICROS));
        // Completion just after Phnom Penh midnight counts from that (local) day, not the UTC day.
        Instant early = LocalDateTime.of(2026, 12, 26, 0, 10).atZone(PP).toInstant();
        assertThat(AftersalesRecords.periodEnd(early, 7)).isEqualTo(LocalDateTime.of(2027, 1, 3, 0, 0).atZone(PP).toInstant());
    }

    @Test
    void cumulativeAllocationNeverExceedsTheLineTotal() {
        BigDecimal total = new BigDecimal("10.00");
        BigDecimal one = OrderReturns.cumulative(total, 1, 3, 2);
        BigDecimal two = OrderReturns.cumulative(total, 2, 3, 2).subtract(one);
        BigDecimal three = OrderReturns.cumulative(total, 3, 3, 2).subtract(one).subtract(two);
        assertThat(one).isEqualByComparingTo("3.33");
        assertThat(two).isEqualByComparingTo("3.34");
        assertThat(three).isEqualByComparingTo("3.33");
        assertThat(one.add(two).add(three)).isEqualByComparingTo(total);
        assertThat(OrderReturns.cumulative(new BigDecimal("10001"), 1, 3, 0)).isEqualByComparingTo("3334");
        assertThat(OrderReturns.cumulative(total, 5, 3, 2)).isEqualByComparingTo(total);
    }

    @Test
    void deliveryFeeDeductionIsAlwaysZeroWithoutAdministratorConfirmation() {
        BigDecimal fee = new BigDecimal("1.50");
        assertThat(OrderRefunds.deliveryFeeDeduction(true, "CUSTOMER", false, fee)).isEqualByComparingTo("0");
        assertThat(OrderRefunds.deliveryFeeDeduction(false, "CUSTOMER", true, fee)).isEqualByComparingTo("0");
        assertThat(OrderRefunds.deliveryFeeDeduction(true, "SELLER", true, fee)).isEqualByComparingTo("0");
    }

    @Test
    void initiationTargetCountsCambodiaBusinessDays() {
        // Friday 10:00 Phnom Penh → Wednesday 10:00 (Saturday and Sunday skipped).
        Instant friday = LocalDateTime.of(2026, 12, 25, 10, 0).atZone(PP).toInstant();
        assertThat(OrderRefunds.initiateDue(friday)).isEqualTo(LocalDateTime.of(2026, 12, 30, 10, 0).atZone(PP).toInstant());
        Instant monday = LocalDateTime.of(2026, 12, 28, 10, 0).atZone(PP).toInstant();
        assertThat(OrderRefunds.initiateDue(monday)).isEqualTo(LocalDateTime.of(2026, 12, 31, 10, 0).atZone(PP).toInstant());
    }
}
