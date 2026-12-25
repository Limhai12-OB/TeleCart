package com.telecart.platform.calendar;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * PROMPT-017.1 RD-V06 business-day counting (mandatory tests 23 to 25): Asia/Phnom_Penh, Monday to Friday except configured
 * public holidays, starting the day after creation and keeping the time of day. Synthetic holiday dates.
 */
class BusinessCalendarTest {

    private static Instant pp(String localDateTime) {
        return LocalDateTime.parse(localDateTime).atZone(BusinessCalendar.CAMBODIA).toInstant();
    }

    private static Instant due(String created, Set<LocalDate> holidays) {
        return BusinessCalendar.addBusinessDays(pp(created), 3, holidays);
    }

    // (23) weekdays and weekends
    @Test
    void scenario23_weekdaysCountAndWeekendsAreSkipped() {
        assertThat(due("2027-01-04T10:00", Set.of())).isEqualTo(pp("2027-01-07T10:00"));
        assertThat(due("2027-01-07T10:00", Set.of())).isEqualTo(pp("2027-01-12T10:00"));
        // Created on a Saturday: Monday is the first business day.
        assertThat(due("2027-01-09T15:30", Set.of())).isEqualTo(pp("2027-01-13T15:30"));
    }

    // (24) single and consecutive holidays, a holiday next to a weekend
    @Test
    void scenario24_singleAndConsecutiveHolidaysAndHolidaysNextToWeekends() {
        LocalDate monday = LocalDate.parse("2027-01-11");
        assertThat(due("2027-01-07T10:00", Set.of(monday))).isEqualTo(pp("2027-01-13T10:00"));
        assertThat(due("2027-01-07T10:00", Set.of(monday, monday.plusDays(1), monday.plusDays(2)))).isEqualTo(pp("2027-01-15T10:00"));
        // A Friday holiday followed by the weekend.
        assertThat(due("2027-01-06T09:00", Set.of(LocalDate.parse("2027-01-08")))).isEqualTo(pp("2027-01-12T09:00"));
        // A holiday on a weekend changes nothing.
        assertThat(due("2027-01-07T10:00", Set.of(LocalDate.parse("2027-01-09")))).isEqualTo(pp("2027-01-12T10:00"));
    }

    // (25) the Phnom Penh midnight boundary and the year transition
    @Test
    void scenario25_phnomPenhMidnightBoundaryAndYearTransition() {
        // 23:59:59 Thursday in Phnom Penh (16:59:59 UTC) counts from Friday; one second later counts from Monday.
        assertThat(BusinessCalendar.addBusinessDays(Instant.parse("2027-01-07T16:59:59Z"), 3, Set.of()))
                .isEqualTo(pp("2027-01-12T23:59:59"));
        assertThat(BusinessCalendar.addBusinessDays(Instant.parse("2027-01-07T17:00:00Z"), 3, Set.of()))
                .isEqualTo(pp("2027-01-13T00:00"));
        // Across the new year with a 1 January holiday.
        assertThat(due("2026-12-30T10:00", Set.of(LocalDate.parse("2027-01-01")))).isEqualTo(pp("2027-01-05T10:00"));
        assertThat(due("2026-12-30T10:00", Set.of())).isEqualTo(pp("2027-01-04T10:00"));
    }
}
