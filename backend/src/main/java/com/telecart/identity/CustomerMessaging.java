package com.telecart.identity;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * The customer's choice about transactional Telegram order messages (RD-T01, FR-NOTIF-015; PROMPT-016C). One row per
 * customer identity; no row means the customer was never asked (NOT_ASKED).
 *
 * <ul>
 *   <li>The destination is never a client value: it is always the validated Telegram user of the customer identity
 *       ({@code customer_identity.telegram_user_id}). TEST customers and anonymized identities have none.</li>
 *   <li>Messages are allowed only while the status is ALLOWED. DECLINED and TURNED_OFF stop them; BLOCKED is set when
 *       Telegram refuses delivery (403) or the user blocks the bot ({@code my_chat_member}). From BLOCKED, ALLOWED is
 *       accepted again only as the customer's explicit later opt-in (updateCustomerNotificationPermission).</li>
 *   <li>{@code allows_write_seen_at} records when validated launch data last carried {@code allows_write_to_pm = true}
 *       (corroborating evidence only; it never turns messages on by itself).</li>
 * </ul>
 */
@Service
public class CustomerMessaging {

    public static final Set<String> DECISIONS = Set.of("ALLOWED", "DECLINED", "TURNED_OFF");

    public record Permission(String status, boolean mayPrompt, Instant updatedAt) {
    }

    /** Where and in which language an allowed customer may be messaged. Never logged. */
    public record Destination(UUID customerId, long telegramUserId, String language) {
        @Override
        public String toString() {
            return "Destination[" + customerId + ", <redacted>]";
        }
    }

    /** Why a customer cannot be messaged now. */
    public enum Refusal { NO_CUSTOMER_DESTINATION, MESSAGING_NOT_ALLOWED }

    public record Resolution(Destination destination, Refusal refusal) {
    }

    private final JdbcClient jdbc;
    private final AuditRecorder audit;
    private final Clock clock;

    public CustomerMessaging(JdbcClient jdbc, AuditRecorder audit, Clock clock) {
        this.jdbc = jdbc;
        this.audit = audit;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Permission permission(UUID customerId) {
        return jdbc.sql("SELECT status, updated_at FROM customer_messaging_permission WHERE customer_id = :c").param("c", customerId)
                .query((rs, n) -> new Permission(rs.getString(1), "NOT_ASKED".equals(rs.getString(1)),
                        rs.getObject(2, OffsetDateTime.class).toInstant())).optional()
                .orElse(new Permission("NOT_ASKED", true, null));
    }

    /** The customer's own decision (idempotent by state); audited when it changes. */
    @Transactional
    public Permission decide(UUID customerId, String decision) {
        if (!DECISIONS.contains(decision)) {
            throw new IllegalArgumentException("decision");
        }
        Instant now = clock.instant();
        String previous = jdbc.sql("SELECT status FROM customer_messaging_permission WHERE customer_id = :c FOR UPDATE").param("c", customerId)
                .query(String.class).optional().orElse("NOT_ASKED");
        if (previous.equals(decision)) {
            return permission(customerId);
        }
        jdbc.sql("""
                INSERT INTO customer_messaging_permission (customer_id, status, blocked_at, updated_at) VALUES (:c, :s, NULL, :now)
                ON CONFLICT (customer_id) DO UPDATE SET status = EXCLUDED.status, blocked_at = NULL, updated_at = EXCLUDED.updated_at
                """).param("c", customerId).param("s", decision).param("now", Timestamp.from(now)).update();
        audit.record(new AuditEntry(AuditEntry.ActorType.CUSTOMER, customerId, null, "customer.messaging_permission_changed",
                "customer_identity", customerId.toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("from", previous, "to", decision)));
        return permission(customerId);
    }

    /** Validated launch data carried {@code allows_write_to_pm = true} (CustomerAuthService, validated data only). */
    @Transactional
    public void writeAccessSeen(UUID customerId) {
        Instant now = clock.instant();
        jdbc.sql("""
                INSERT INTO customer_messaging_permission (customer_id, status, allows_write_seen_at, updated_at) VALUES (:c, 'NOT_ASKED', :now, :now)
                ON CONFLICT (customer_id) DO UPDATE SET allows_write_seen_at = EXCLUDED.allows_write_seen_at
                """).param("c", customerId).param("now", Timestamp.from(now)).update();
    }

    /**
     * Whether the customer may be messaged now, and where. The destination comes only from the customer identity (never
     * from a request); a TEST or anonymized customer has none.
     */
    @Transactional(readOnly = true)
    public Resolution resolve(UUID customerId) {
        record Identity(String kind, Long telegramUserId, String language, boolean anonymized, String status) {
        }
        Optional<Identity> found = jdbc.sql("""
                SELECT i.kind, i.telegram_user_id, i.language, i.anonymized_at IS NOT NULL, p.status
                  FROM customer_identity i LEFT JOIN customer_messaging_permission p ON p.customer_id = i.id WHERE i.id = :c
                """).param("c", customerId).query((rs, n) -> new Identity(rs.getString(1), (Long) rs.getObject(2), rs.getString(3),
                rs.getBoolean(4), rs.getString(5))).optional();
        if (found.isEmpty() || !"REAL".equals(found.get().kind()) || found.get().telegramUserId() == null || found.get().anonymized()) {
            return new Resolution(null, Refusal.NO_CUSTOMER_DESTINATION);
        }
        Identity i = found.get();
        if (!"ALLOWED".equals(i.status())) {
            return new Resolution(null, Refusal.MESSAGING_NOT_ALLOWED);
        }
        return new Resolution(new Destination(customerId, i.telegramUserId(), "en".equals(i.language()) ? "en" : "km"), null);
    }

    /** Telegram refused delivery to this customer (403): no further sends until the customer opts in again. */
    @Transactional
    public boolean block(UUID customerId) {
        Instant now = clock.instant();
        int changed = jdbc.sql("""
                INSERT INTO customer_messaging_permission (customer_id, status, blocked_at, updated_at) VALUES (:c, 'BLOCKED', :now, :now)
                ON CONFLICT (customer_id) DO UPDATE SET status = 'BLOCKED', blocked_at = EXCLUDED.blocked_at, updated_at = EXCLUDED.updated_at
                 WHERE customer_messaging_permission.status <> 'BLOCKED'
                """).param("c", customerId).param("now", Timestamp.from(now)).update();
        if (changed > 0) {
            audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, null, "customer.messaging_blocked", "customer_identity",
                    customerId.toString(), AuditEntry.Outcome.SUCCESS, "TELEGRAM_REFUSED", Map.of()));
        }
        return changed > 0;
    }

    /** The Telegram user blocked the bot ({@code my_chat_member} kicked or left in the private chat). */
    @Transactional
    public boolean blockTelegramUser(long telegramUserId) {
        return jdbc.sql("SELECT id FROM customer_identity WHERE telegram_user_id = :u AND kind = 'REAL'").param("u", telegramUserId)
                .query(UUID.class).optional().map(this::block).orElse(false);
    }
}
