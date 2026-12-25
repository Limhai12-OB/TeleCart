package com.telecart.ordering;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.platform.calendar.BusinessCalendar;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.FieldValidationException;
import com.fasterxml.jackson.annotation.JsonInclude;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Administration of the Cambodian public holidays (RD-V06, OI-101; SCR-ADM-010). Holidays are entered by administrators from
 * official sources (never fetched); removing one keeps the row. Every mutation increments {@code calendar.holidays_version}
 * (platform_setting with a history row; the setting row lock serializes concurrent changes), stamps the holiday row and is
 * audited. Deadlines computed earlier are never recomputed. Platform scope; no store data.
 */
@Component
class AdminHolidays {

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record PublicHolidayView(UUID holidayId, LocalDate date, String nameEn, String nameKm, String sourceReference, long calendarVersion,
                                    Instant createdAt) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record PublicHolidayCalendar(int year, boolean configured, Instant configuredAt, long version, long calendarVersion, String warning,
                                        List<PublicHolidayView> holidays) {
    }

    public record PublicHolidayCreate(String date, String nameEn, String nameKm, String sourceReference) {
    }

    public record PublicHolidayRemoval(String note) {
    }

    public record PublicHolidayYearUpdate(Long expectedVersion, Boolean configured) {
    }

    static final int MIN_YEAR = 2020;
    static final int MAX_YEAR = 2100;

    private final JdbcClient jdbc;
    private final BusinessCalendar calendar;
    private final OrderJournal journal;
    private final AuditRecorder audit;

    AdminHolidays(JdbcClient jdbc, BusinessCalendar calendar, OrderJournal journal, AuditRecorder audit) {
        this.jdbc = jdbc;
        this.calendar = calendar;
        this.journal = journal;
        this.audit = audit;
    }

    static int year(Integer year) {
        if (year == null || year < MIN_YEAR || year > MAX_YEAR) {
            throw new FieldValidationException("year", "VALIDATION_FAILED", "Use a year from " + MIN_YEAR + " to " + MAX_YEAR + ".");
        }
        return year;
    }

    PublicHolidayCalendar calendar(int year) {
        record YearRow(boolean configured, Instant configuredAt, long version) {
        }
        YearRow y = jdbc.sql("SELECT configured, configured_at, version FROM public_holiday_year WHERE year = :y").param("y", year)
                .query((rs, n) -> new YearRow(rs.getBoolean(1), OrderRecords.instant(rs, 2), rs.getLong(3))).optional()
                .orElse(new YearRow(false, null, 0));
        List<PublicHolidayView> holidays = jdbc.sql("""
                SELECT id, holiday_date, name_en, name_km, source_reference, calendar_version, created_at FROM public_holiday
                 WHERE removed_at IS NULL AND holiday_date BETWEEN :f AND :t ORDER BY holiday_date LIMIT 60
                """).param("f", LocalDate.of(year, 1, 1)).param("t", LocalDate.of(year, 12, 31)).query((rs, n) -> new PublicHolidayView(
                rs.getObject(1, UUID.class), rs.getObject(2, LocalDate.class), rs.getString(3), rs.getString(4), rs.getString(5), rs.getLong(6),
                OrderRecords.instant(rs, 7))).list();
        return new PublicHolidayCalendar(year, y.configured(), y.configuredAt(), y.version(), calendar.version(),
                y.configured() ? null : "YEAR_NOT_CONFIGURED", holidays);
    }

    PublicHolidayCalendar create(UUID adminId, PublicHolidayCreate body) {
        LocalDate date;
        try {
            date = body == null || body.date() == null ? null : LocalDate.parse(body.date());
        } catch (DateTimeParseException e) {
            date = null;
        }
        if (date == null || date.getYear() < MIN_YEAR || date.getYear() > MAX_YEAR) {
            throw new FieldValidationException("date", "VALIDATION_FAILED", "Enter a date from " + MIN_YEAR + " to " + MAX_YEAR + ".");
        }
        String nameEn = text(body.nameEn(), "nameEn", 120, true);
        String nameKm = text(body.nameKm(), "nameKm", 120, false);
        String source = text(body.sourceReference(), "sourceReference", 300, true);
        long version = bump(adminId, "Public holiday added: " + date);
        boolean exists = jdbc.sql("SELECT EXISTS (SELECT 1 FROM public_holiday WHERE holiday_date = :d AND removed_at IS NULL)").param("d", date)
                .query(Boolean.class).single();
        if (exists) {
            throw OrderErrors.holidayExists();
        }
        UUID id = journal.newId();
        jdbc.sql("""
                INSERT INTO public_holiday (id, holiday_date, name_en, name_km, source_reference, calendar_version, created_by, created_at)
                VALUES (:id, :d, :en, :km, :src, :v, :by, :now)
                """).param("id", id).param("d", date).param("en", nameEn).param("km", nameKm).param("src", source).param("v", version)
                .param("by", adminId).param("now", Timestamp.from(journal.now())).update();
        audit.record(new AuditEntry(AuditEntry.ActorType.ADMIN, adminId, null, "admin.public_holiday_added", "public_holiday", id.toString(),
                AuditEntry.Outcome.SUCCESS, null, Map.of("date", date.toString(), "calendarVersion", version)));
        return calendar(date.getYear());
    }

    PublicHolidayCalendar remove(UUID adminId, UUID holidayId, PublicHolidayRemoval body) {
        String note = text(body == null ? null : body.note(), "note", 500, false);
        LocalDate date = jdbc.sql("SELECT holiday_date FROM public_holiday WHERE id = :id AND removed_at IS NULL").param("id", holidayId)
                .query(LocalDate.class).optional().orElseThrow(OrderErrors::notFound);
        long version = bump(adminId, "Public holiday removed: " + date + (note == null ? "" : " — " + note));
        int updated = jdbc.sql("""
                UPDATE public_holiday SET removed_by = :by, removed_at = :now, removed_version = :v WHERE id = :id AND removed_at IS NULL
                """).param("by", adminId).param("now", Timestamp.from(journal.now())).param("v", version).param("id", holidayId).update();
        if (updated != 1) {
            throw OrderErrors.notFound();
        }
        audit.record(new AuditEntry(AuditEntry.ActorType.ADMIN, adminId, null, "admin.public_holiday_removed", "public_holiday",
                holidayId.toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("date", date.toString(), "calendarVersion", version)));
        return calendar(date.getYear());
    }

    PublicHolidayCalendar confirmYear(UUID adminId, int year, PublicHolidayYearUpdate body) {
        if (body == null || body.configured() == null) {
            throw new FieldValidationException("configured", "VALIDATION_FAILED", "Say whether the year's calendar is complete.");
        }
        if (body.expectedVersion() == null || body.expectedVersion() < 0) {
            throw new FieldValidationException("expectedVersion", "VALIDATION_FAILED", "Refresh the calendar and try again.");
        }
        long calendarVersion = bump(adminId, "Public holiday year " + year + (body.configured() ? " confirmed" : " reopened"));
        jdbc.sql("INSERT INTO public_holiday_year (year) VALUES (:y) ON CONFLICT (year) DO NOTHING").param("y", year).update();
        long current = jdbc.sql("SELECT version FROM public_holiday_year WHERE year = :y FOR UPDATE").param("y", year).query(Long.class).single();
        if (current != body.expectedVersion()) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "VERSION_CONFLICT", "The calendar was changed by someone else. Reload and try again.",
                    Map.of("currentVersion", current));
        }
        boolean configured = body.configured();
        jdbc.sql("""
                UPDATE public_holiday_year SET configured = :c, configured_by = :by, configured_at = :at, version = version + 1 WHERE year = :y
                """).param("c", configured).param("by", configured ? adminId : null)
                .param("at", configured ? Timestamp.from(journal.now()) : null).param("y", year).update();
        audit.record(new AuditEntry(AuditEntry.ActorType.ADMIN, adminId, null, "admin.public_holiday_year_" + (configured ? "confirmed" : "reopened"),
                "public_holiday_year", String.valueOf(year), AuditEntry.Outcome.SUCCESS, null, Map.of("calendarVersion", calendarVersion)));
        return calendar(year);
    }

    /** Increments the calendar version under the setting row lock and records the change; returns the new version. */
    private long bump(UUID adminId, String reason) {
        jdbc.sql("INSERT INTO platform_setting (key, value) VALUES (:k, '0') ON CONFLICT (key) DO NOTHING").param("k", BusinessCalendar.VERSION_KEY)
                .update();
        long old = jdbc.sql("SELECT CAST(CAST(value AS text) AS bigint) FROM platform_setting WHERE key = :k FOR UPDATE")
                .param("k", BusinessCalendar.VERSION_KEY).query(Long.class).single();
        long next = old + 1;
        jdbc.sql("""
                UPDATE platform_setting SET value = CAST(:v AS jsonb), updated_by = :by, updated_at = :now, version = version + 1 WHERE key = :k
                """).param("v", String.valueOf(next)).param("by", adminId).param("now", Timestamp.from(journal.now()))
                .param("k", BusinessCalendar.VERSION_KEY).update();
        jdbc.sql("""
                INSERT INTO platform_setting_history (id, key, old_value, new_value, changed_by, reason, changed_at)
                VALUES (:id, :k, CAST(:old AS jsonb), CAST(:new AS jsonb), :by, :reason, :now)
                """).param("id", journal.newId()).param("k", BusinessCalendar.VERSION_KEY).param("old", String.valueOf(old))
                .param("new", String.valueOf(next)).param("by", adminId).param("reason", reason).param("now", Timestamp.from(journal.now())).update();
        return next;
    }

    private static String text(String raw, String field, int max, boolean required) {
        String v = raw == null || raw.isBlank() ? null : raw.strip();
        if (v == null) {
            if (required) {
                throw new FieldValidationException(field, "VALIDATION_FAILED", "This field is required.");
            }
            return null;
        }
        if (v.length() > max || v.chars().anyMatch(Character::isISOControl)) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "Use at most " + max + " characters.");
        }
        return v;
    }
}
