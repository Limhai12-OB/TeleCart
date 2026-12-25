package com.telecart.platform.calendar;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.HashSet;
import java.util.Set;

/**
 * Business days in Asia/Phnom_Penh (RD-V06): Monday to Friday, except the active {@code public_holiday} dates. The calendar
 * version ({@code platform_setting 'calendar.holidays_version'}, a plain JSON number) increases with every holiday change and is
 * recorded with each deadline computed from it; deadlines already computed are never recomputed. Runs in the caller's
 * transaction; the holiday tables carry no store data (no row-level security).
 */
@Component
public class BusinessCalendar {

    public static final ZoneId CAMBODIA = ZoneId.of("Asia/Phnom_Penh");
    public static final String VERSION_KEY = "calendar.holidays_version";

    /** A deadline and the calendar version it was computed from. */
    public record Deadline(Instant at, long calendarVersion) {
    }

    private final JdbcClient jdbc;

    public BusinessCalendar(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** The current calendar version (0 when never changed). */
    public long version() {
        return jdbc.sql("SELECT CAST(CAST(value AS text) AS bigint) FROM platform_setting WHERE key = :k").param("k", VERSION_KEY)
                .query(Long.class).optional().orElse(0L);
    }

    /** Active holiday dates between {@code from} and {@code to} inclusive. */
    public Set<LocalDate> holidays(LocalDate from, LocalDate to) {
        return new HashSet<>(jdbc.sql("""
                SELECT holiday_date FROM public_holiday WHERE removed_at IS NULL AND holiday_date BETWEEN :f AND :t
                """).param("f", from).param("t", to).query(LocalDate.class).list());
    }

    /** Whether an administrator marked the year's official calendar as complete. */
    public boolean yearConfigured(int year) {
        return jdbc.sql("SELECT configured FROM public_holiday_year WHERE year = :y").param("y", year).query(Boolean.class).optional()
                .orElse(false);
    }

    /**
     * {@code days} business days after {@code created}: starting the day after, keeping the Cambodian time of day, counting
     * Monday to Friday days that are not active holidays.
     */
    public Deadline addBusinessDays(Instant created, int days) {
        LocalDate start = created.atZone(CAMBODIA).toLocalDate();
        // Review finding 7: the version is read first under a share lock on its setting row. A holiday change holds that row for
        // update until it commits, so the holidays read next always belong to the version stamped on the deadline.
        long version = jdbc.sql("SELECT CAST(CAST(value AS text) AS bigint) FROM platform_setting WHERE key = :k FOR SHARE")
                .param("k", VERSION_KEY).query(Long.class).optional().orElse(0L);
        // Generous look-ahead: holidays never fill more than a few weeks in a row.
        Set<LocalDate> holidays = holidays(start, start.plusDays(days * 7L + 60));
        return new Deadline(addBusinessDays(created, days, holidays), version);
    }

    /** The pure rule (also used without holidays): Monday to Friday days that are not in {@code holidays}. */
    public static Instant addBusinessDays(Instant created, int days, Set<LocalDate> holidays) {
        ZonedDateTime t = created.atZone(CAMBODIA);
        int added = 0;
        while (added < days) {
            t = t.plusDays(1);
            if (t.getDayOfWeek() != DayOfWeek.SATURDAY && t.getDayOfWeek() != DayOfWeek.SUNDAY && !holidays.contains(t.toLocalDate())) {
                added++;
            }
        }
        return t.toInstant();
    }
}
