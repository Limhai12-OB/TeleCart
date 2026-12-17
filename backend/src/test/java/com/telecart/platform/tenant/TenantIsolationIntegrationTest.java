package com.telecart.platform.tenant;

import com.telecart.support.PostgresTestSupport;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;

import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Tenant-isolation foundation (ADR-006, ADR-007). IM0 has no tenant-owned business tables, so a
 * test-only fixture table is created with the same RLS pattern TD-009 §6 prescribes, used through
 * the real runtime role and {@link TenantTransactions}, and dropped afterwards.
 */
@SpringBootTest(properties = "telecart.environment=test")
class TenantIsolationIntegrationTest extends PostgresTestSupport {

    // Fresh tenants per test so tests never see each other's rows.
    private final UUID STORE_A = UUID.randomUUID();
    private final UUID STORE_B = UUID.randomUUID();

    @Autowired
    TenantTransactions tenants;

    @Autowired
    JdbcClient jdbc;

    @Autowired
    TransactionTemplate tx;

    @BeforeAll
    static void createFixture() throws SQLException {
        try (Connection c = ownerConnection(); Statement s = c.createStatement()) {
            s.execute("""
                    CREATE TABLE telecart.rls_fixture (id uuid PRIMARY KEY, store_id uuid NOT NULL, label text NOT NULL);
                    ALTER TABLE telecart.rls_fixture ENABLE ROW LEVEL SECURITY;
                    ALTER TABLE telecart.rls_fixture FORCE ROW LEVEL SECURITY;
                    CREATE POLICY rls_fixture_tenant ON telecart.rls_fixture
                        USING (store_id = telecart.current_store_id() OR telecart.is_platform_scope())
                        WITH CHECK (store_id = telecart.current_store_id() OR telecart.is_platform_scope());
                    GRANT SELECT, INSERT, UPDATE, DELETE ON telecart.rls_fixture TO telecart_app;
                    """);
        }
    }

    @AfterAll
    static void dropFixture() throws SQLException {
        try (Connection c = ownerConnection(); Statement s = c.createStatement()) {
            s.execute("DROP TABLE telecart.rls_fixture");
        }
    }

    private void insert(UUID store, String label) {
        jdbc.sql("INSERT INTO rls_fixture (id, store_id, label) VALUES (:id, :store, :label)")
                .param("id", UUID.randomUUID()).param("store", store).param("label", label).update();
    }

    private long count() {
        return jdbc.sql("SELECT count(*) FROM rls_fixture").query(Long.class).single();
    }

    @Test
    void eachTenantSeesOnlyItsOwnRowsAndMissingContextSeesNothing() {
        tenants.inTenant(STORE_A, () -> { insert(STORE_A, "a1"); insert(STORE_A, "a2"); return null; });
        tenants.inTenant(STORE_B, () -> { insert(STORE_B, "b1"); return null; });

        assertThat(tenants.inTenant(STORE_A, this::count)).isEqualTo(2L);
        assertThat(tenants.inTenant(STORE_B, this::count)).isEqualTo(1L);
        Long withoutContext = tx.execute(s -> count());
        assertThat(withoutContext).as("no tenant context fails closed").isZero();
        assertThat(tenants.<Long>inPlatformScope(this::count)).isGreaterThanOrEqualTo(3L);
    }

    @Test
    void writingAnotherTenantsRowIsRejected() {
        assertThatThrownBy(() -> tenants.inTenant(STORE_A, () -> { insert(STORE_B, "forged"); return null; }))
                .rootCause().hasMessageContaining("violates row-level security policy");
    }

    @Test
    void updatesCannotReachAnotherTenantsRows() {
        tenants.inTenant(STORE_B, () -> { insert(STORE_B, "victim"); return null; });
        int changed = tenants.inTenant(STORE_A, () ->
                jdbc.sql("UPDATE rls_fixture SET label = 'tampered' WHERE store_id = :b").param("b", STORE_B).update());
        assertThat(changed).isZero();
    }

    @Test
    void tenantSettingsDoNotLeakAcrossPooledTransactions() {
        tenants.inTenant(STORE_A, () -> { insert(STORE_A, "pool"); return null; });
        String leaked = tx.<String>execute(s -> jdbc.sql("SELECT coalesce(current_setting('app.store_id', true), '')")
                .query(String.class).single());
        assertThat(leaked).isEmpty();
    }
}
