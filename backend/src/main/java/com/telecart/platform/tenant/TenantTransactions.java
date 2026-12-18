package com.telecart.platform.tenant;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Objects;
import java.util.UUID;
import java.util.function.Supplier;

/**
 * Transaction-scoped tenant context for PostgreSQL row-level security (ADR-007). Settings are
 * transaction-local ({@code set_config(..., true)}), so a pooled connection never carries a
 * previous tenant into the next transaction. Without context every tenant predicate fails closed.
 */
@Component
public class TenantTransactions {

    private final TransactionTemplate transactions;
    private final JdbcClient jdbc;

    public TenantTransactions(PlatformTransactionManager transactionManager, JdbcClient jdbc) {
        this.transactions = new TransactionTemplate(transactionManager);
        this.jdbc = jdbc;
    }

    /** Executes {@code work} with tenant scope for {@code storeId}. */
    public <T> T inTenant(UUID storeId, Supplier<T> work) {
        Objects.requireNonNull(storeId, "storeId");
        return transactions.execute(status -> {
            bind(TenantScope.TENANT, storeId, null);
            return work.get();
        });
    }

    /** Store tenant scope plus the owning seller (store row policy; used by owner operations). */
    public <T> T inStore(UUID sellerId, UUID storeId, Supplier<T> work) {
        Objects.requireNonNull(storeId, "storeId");
        Objects.requireNonNull(sellerId, "sellerId");
        return transactions.execute(status -> {
            bind(TenantScope.TENANT, storeId, sellerId);
            return work.get();
        });
    }

    /** Seller scope: only the seller's own store rows are visible (listing, quota, creation). */
    public <T> T inSellerScope(UUID sellerId, Supplier<T> work) {
        Objects.requireNonNull(sellerId, "sellerId");
        return transactions.execute(status -> {
            bind(TenantScope.TENANT, null, sellerId);
            return work.get();
        });
    }

    /**
     * Narrows the current seller-scoped transaction to a store the seller has just created, so
     * the store's first tenant rows (slug history, settings) pass the tenant policies.
     */
    @org.springframework.transaction.annotation.Transactional(propagation = org.springframework.transaction.annotation.Propagation.MANDATORY)
    public void bindCreatedStore(UUID storeId) {
        Objects.requireNonNull(storeId, "storeId");
        jdbc.sql("SELECT set_config('app.store_id', :store, true)").param("store", storeId.toString()).query().listOfRows();
    }

    /** Executes {@code work} with explicit platform scope. Use only in audited platform services. */
    public <T> T inPlatformScope(Supplier<T> work) {
        return transactions.execute(status -> {
            bind(TenantScope.PLATFORM, null, null);
            return work.get();
        });
    }

    private void bind(TenantScope scope, UUID storeId, UUID sellerId) {
        jdbc.sql("SELECT set_config('app.scope', :scope, true), set_config('app.store_id', :store, true), "
                        + "set_config('app.seller_id', :seller, true)")
                .param("scope", scope.name().toLowerCase(java.util.Locale.ROOT))
                .param("store", storeId == null ? "" : storeId.toString())
                .param("seller", sellerId == null ? "" : sellerId.toString())
                .query()
                .listOfRows();
    }
}
