package com.telecart.store;

import com.telecart.identity.authorization.StoreOwnership;
import com.telecart.platform.tenant.TenantTransactions;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Store ownership from {@code store.owner_seller_id} (FR-STORE-006). Runs in seller scope, so
 * RLS itself only returns the seller's own stores. Closed stores stay owned (read-only views).
 */
@Component
class StoreOwnershipAdapter implements StoreOwnership {

    private final TenantTransactions tenants;
    private final JdbcClient jdbc;

    StoreOwnershipAdapter(TenantTransactions tenants, JdbcClient jdbc) {
        this.tenants = tenants;
        this.jdbc = jdbc;
    }

    @Override
    public boolean isOwner(UUID sellerId, UUID storeId) {
        if (sellerId == null || storeId == null) {
            return false;
        }
        return Boolean.TRUE.equals(tenants.inSellerScope(sellerId, () -> jdbc.sql(
                        "SELECT EXISTS (SELECT 1 FROM store WHERE id = :id AND owner_seller_id = :s)")
                .param("id", storeId).param("s", sellerId).query(Boolean.class).single()));
    }
}
