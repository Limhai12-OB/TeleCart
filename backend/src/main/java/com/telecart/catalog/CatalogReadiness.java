package com.telecart.catalog;

import com.telecart.store.ProductReadiness;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * ACTIVE_PRODUCT (FR-STORE-009, IM3 Batch G): an Active, not moderation-hidden product of this store
 * with at least one active SKU whose price (own or the product's base price) is above zero. Stock is
 * not required (no approved rule demands it). Runs in the caller's tenant transaction.
 */
@Component
class CatalogReadiness implements ProductReadiness {

    private final JdbcClient jdbc;

    CatalogReadiness(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public boolean hasEligibleActiveProduct(UUID storeId) {
        return jdbc.sql("""
                SELECT EXISTS (SELECT 1 FROM product p JOIN product_variant v ON v.store_id = p.store_id AND v.product_id = p.id
                                WHERE p.store_id = :s AND p.status = 'ACTIVE' AND NOT p.moderation_hidden AND v.active
                                  AND coalesce(v.price, p.base_price) > 0
                                  AND (p.product_type = 'SIMPLE' OR v.combination_key <> ''))
                """).param("s", storeId).query(Boolean.class).single();
    }
}
