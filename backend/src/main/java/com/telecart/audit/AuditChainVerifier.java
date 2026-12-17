package com.telecart.audit;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** Recomputes the audit hash chain and reports the first inconsistent event, if any. */
@Component
public class AuditChainVerifier {

    private final JdbcClient jdbc;
    private final JsonMapper json;

    public AuditChainVerifier(JdbcClient jdbc, JsonMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    @Transactional(readOnly = true)
    public Optional<UUID> firstBrokenEvent() {
        byte[][] previous = {null};
        return jdbc.sql("""
                SELECT id, occurred_at, actor_type, actor_id, store_id, action, target_type, target_id, outcome, reason,
                       correlation_id, details::text AS details, prev_hash, hash
                  FROM audit_event ORDER BY sequence_no
                """)
                .query((rs, n) -> {
                    AuditEntry entry = new AuditEntry(AuditEntry.ActorType.valueOf(rs.getString("actor_type")),
                            rs.getObject("actor_id", UUID.class), rs.getObject("store_id", UUID.class),
                            rs.getString("action"), rs.getString("target_type"), rs.getString("target_id"),
                            AuditEntry.Outcome.valueOf(rs.getString("outcome")), rs.getString("reason"), Map.of());
                    UUID id = rs.getObject("id", UUID.class);
                    Instant at = rs.getObject("occurred_at", OffsetDateTime.class).toInstant();
                    String details = canonicalJson(rs.getString("details"));
                    byte[] expected = AuditRecorder.chainHash(previous[0], id, at, entry, details,
                            rs.getString("correlation_id"));
                    boolean ok = Arrays.equals(expected, rs.getBytes("hash"))
                            && Arrays.equals(previous[0], rs.getBytes("prev_hash"));
                    previous[0] = rs.getBytes("hash");
                    return ok ? null : id;
                })
                .list().stream().filter(java.util.Objects::nonNull).findFirst();
    }

    private String canonicalJson(String stored) {
        JsonNode node = json.readTree(stored == null ? "{}" : stored);
        Map<String, Object> sorted = new java.util.TreeMap<>(json.convertValue(node, LinkedHashMap.class));
        return json.writeValueAsString(sorted);
    }
}
