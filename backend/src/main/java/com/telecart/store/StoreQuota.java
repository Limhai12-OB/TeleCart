package com.telecart.store;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.util.Optional;
import java.util.UUID;

/**
 * Store limit per seller (FR-STORE-002, RD-G07, RD-J09): platform setting
 * {@code limits.stores_per_seller} (default 3) or the newest active per-seller override.
 * Closed stores do not count. Lowering the limit never closes or deletes stores.
 */
@Component
public class StoreQuota {

    public record Quota(int counted, int limit, boolean overrideApplied) {
    }

    static final int DEFAULT_LIMIT = 3;

    private final JdbcClient jdbc;

    public StoreQuota(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Requires a transaction with the seller (or platform) scope so the seller's stores are visible. */
    public Quota quota(UUID sellerId) {
        int counted = jdbc.sql("SELECT count(*) FROM store WHERE owner_seller_id = :s AND counts_toward_quota")
                .param("s", sellerId).query(Integer.class).single();
        Optional<Integer> override = jdbc.sql("""
                SELECT value FROM limit_override WHERE seller_id = :s AND limit_key = 'STORES_PER_SELLER' AND revoked_at IS NULL
                 ORDER BY created_at DESC, id DESC LIMIT 1
                """).param("s", sellerId).query(Integer.class).optional();
        int platform = jdbc.sql("SELECT CAST(value ->> 'value' AS integer) FROM platform_setting WHERE key = 'limits.stores_per_seller'")
                .query(Integer.class).optional().orElse(DEFAULT_LIMIT);
        return new Quota(counted, override.orElse(platform), override.isPresent());
    }
}
