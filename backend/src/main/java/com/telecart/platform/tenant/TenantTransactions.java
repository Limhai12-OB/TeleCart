package com.telecart.platform.tenant;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Objects;
import java.util.UUID;
import java.util.function.Supplier;

/**
 * Runs work in a transaction whose first statement binds the tenant context with
 * transaction-local settings ({@code set_config(..., true)}), so nothing leaks to the next user of
 * a pooled connection. Without a binding, RLS policies see no tenant and return no rows.
 * Callers must already have verified that the actor may act for the store (TD-017 §2).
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
            bind(TenantScope.TENANT, storeId);
            return work.get();
        });
    }

    /** Executes {@code work} with explicit platform scope. Use only in audited platform services. */
    public <T> T inPlatformScope(Supplier<T> work) {
        return transactions.execute(status -> {
            bind(TenantScope.PLATFORM, null);
            return work.get();
        });
    }

    private void bind(TenantScope scope, UUID storeId) {
        jdbc.sql("SELECT set_config('app.scope', :scope, true), set_config('app.store_id', :store, true)")
                .param("scope", scope.name().toLowerCase(java.util.Locale.ROOT))
                .param("store", storeId == null ? "" : storeId.toString())
                .query()
                .listOfRows();
    }
}
