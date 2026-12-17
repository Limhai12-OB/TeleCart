package com.telecart.audit;

import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.web.CorrelationId;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Writes hash-chained audit events in the caller's transaction (FR-GOV-001, FR-GOV-002). The
 * chain is serialized with a transaction-scoped advisory lock; each hash covers the canonical
 * event and the previous hash. The runtime role can only INSERT and SELECT audit rows.
 */
@Component
public class AuditRecorder {

    /** Advisory lock key reserved for the audit chain. */
    static final long AUDIT_CHAIN_LOCK = 0x7465_6C65_6361_7274L;
    static final String REDACTED = "[REDACTED]";
    private static final Pattern SENSITIVE_KEY = Pattern.compile(
            "(?i).*(password|passwd|secret|token|otp|pin|cookie|authorization|evidence|init_?data|account_?number).*");

    private final JdbcClient jdbc;
    private final IdGenerator ids;
    private final Clock clock;
    private final JsonMapper json;

    public AuditRecorder(JdbcClient jdbc, IdGenerator ids, Clock clock, JsonMapper json) {
        this.jdbc = jdbc;
        this.ids = ids;
        this.clock = clock;
        this.json = json;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public UUID record(AuditEntry entry) {
        jdbc.sql("SELECT pg_advisory_xact_lock(:key)").param("key", AUDIT_CHAIN_LOCK).query().listOfRows();
        byte[] previous = jdbc.sql("SELECT hash FROM audit_event ORDER BY sequence_no DESC LIMIT 1")
                .query(byte[].class).optional().orElse(null);
        UUID id = ids.newId();
        Instant occurredAt = clock.instant().truncatedTo(ChronoUnit.MICROS);
        String details = json.writeValueAsString(redact(entry.details()));
        String correlationId = CorrelationId.current().orElse(null);
        byte[] hash = chainHash(previous, id, occurredAt, entry, details, correlationId);
        jdbc.sql("""
                INSERT INTO audit_event (id, occurred_at, actor_type, actor_id, store_id, action, target_type, target_id,
                                         outcome, reason, correlation_id, details, prev_hash, hash)
                VALUES (:id, :at, :actorType, :actorId, :storeId, :action, :targetType, :targetId, :outcome, :reason,
                        :correlationId, CAST(:details AS jsonb), :prev, :hash)
                """)
                .param("id", id).param("at", Timestamp.from(occurredAt))
                .param("actorType", entry.actorType().name()).param("actorId", entry.actorId())
                .param("storeId", entry.storeId()).param("action", entry.action())
                .param("targetType", entry.targetType()).param("targetId", entry.targetId())
                .param("outcome", entry.outcome().name()).param("reason", entry.reason())
                .param("correlationId", correlationId).param("details", details)
                .param("prev", previous).param("hash", hash)
                .update();
        return id;
    }

    static Map<String, Object> redact(Map<String, Object> details) {
        Map<String, Object> result = new TreeMap<>();
        details.forEach((key, value) -> result.put(key, SENSITIVE_KEY.matcher(key).matches() ? REDACTED : value));
        return result;
    }

    static byte[] chainHash(byte[] previous, UUID id, Instant occurredAt, AuditEntry entry, String details,
                            String correlationId) {
        String canonical = String.join("\u001f",
                id.toString(), occurredAt.toString(), entry.actorType().name(), String.valueOf(entry.actorId()),
                String.valueOf(entry.storeId()), entry.action(), entry.targetType(), String.valueOf(entry.targetId()),
                entry.outcome().name(), String.valueOf(entry.reason()), String.valueOf(correlationId), details)
                .toLowerCase(Locale.ROOT);
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            digest.update(previous == null ? new byte[32] : previous);
            digest.update(canonical.getBytes(StandardCharsets.UTF_8));
            return digest.digest();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
