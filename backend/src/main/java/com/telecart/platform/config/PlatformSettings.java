package com.telecart.platform.config;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.util.Optional;
import java.util.UUID;

/**
 * Reads platform settings ({@code platform_setting}, value {@code {"value": ...}}) and per-seller
 * limit overrides. Values are read on each call (settings change rarely; no cache invalidation).
 */
@Component
public class PlatformSettings {

    private final JdbcClient jdbc;

    public PlatformSettings(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public int intValue(String key, int fallback) {
        return jdbc.sql("SELECT CAST(value ->> 'value' AS integer) FROM platform_setting WHERE key = :k").param("k", key)
                .query(Integer.class).optional().orElse(fallback);
    }

    public boolean flag(String key) {
        return jdbc.sql("SELECT CAST(value ->> 'value' AS boolean) FROM platform_setting WHERE key = :k").param("k", key)
                .query(Boolean.class).optional().orElse(false);
    }

    /** The newest active override of {@code limitKey} for a seller (optionally per store), if any. */
    public Optional<Integer> override(UUID sellerId, UUID storeId, String limitKey) {
        return jdbc.sql("""
                SELECT value FROM limit_override
                 WHERE seller_id = :s AND limit_key = :k AND revoked_at IS NULL
                   AND (store_id IS NULL OR store_id = CAST(:store AS uuid))
                 ORDER BY (store_id IS NULL), created_at DESC, id DESC LIMIT 1
                """).param("s", sellerId).param("k", limitKey).param("store", storeId).query(Integer.class).optional();
    }
}
