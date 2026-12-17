package com.telecart.platform.status;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/** Reads the maintenance notice from {@code platform_setting} (key {@code platform.maintenance}). */
@Service
class PlatformStatusService {

    static final String MAINTENANCE_KEY = "platform.maintenance";

    private final JdbcClient jdbc;
    private final JsonMapper json;

    PlatformStatusService(JdbcClient jdbc, JsonMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    @Transactional(readOnly = true)
    PlatformStatusResponse current() {
        return jdbc.sql("SELECT value::text FROM platform_setting WHERE key = :key")
                .param("key", MAINTENANCE_KEY)
                .query(String.class)
                .optional()
                .map(this::parse)
                .orElse(new PlatformStatusResponse(false, null, null, null));
    }

    private PlatformStatusResponse parse(String value) {
        JsonNode node = json.readTree(value);
        Map<String, String> message = null;
        JsonNode msg = node.get("message");
        if (msg != null && msg.isObject()) {
            message = new LinkedHashMap<>();
            for (String lang : new String[] {"km", "en"}) {
                if (msg.hasNonNull(lang)) {
                    message.put(lang, msg.get(lang).asString());
                }
            }
        }
        return new PlatformStatusResponse(
                node.path("scheduled").asBoolean(false),
                instant(node, "startsAt"),
                instant(node, "endsAt"),
                message);
    }

    private static Instant instant(JsonNode node, String field) {
        return node.hasNonNull(field) ? Instant.parse(node.get(field).asString()) : null;
    }
}
