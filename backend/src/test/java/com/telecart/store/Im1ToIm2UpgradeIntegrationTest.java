package com.telecart.store;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationVersion;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.MountableFile;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * IM1 → IM2 forward-only upgrade on its OWN container: IM1 seller and session data survive
 * unchanged, the new tables, policies, functions and the store-quota default are added.
 */
@SpringBootTest(properties = {"telecart.environment=test", "spring.flyway.target=202612180001"})
class Im1ToIm2UpgradeIntegrationTest {

    private static final String OWNER = "upgrade-owner-password";
    private static final String APP = "upgrade-app-password";

    @SuppressWarnings("resource")
    static final PostgreSQLContainer DB = new PostgreSQLContainer("postgres:18.7-alpine")
            .withDatabaseName("telecart").withUsername("postgres").withPassword("upgrade-superuser-password")
            .withEnv("TELECART_DB_OWNER_PASSWORD", OWNER).withEnv("TELECART_DB_APP_PASSWORD", APP)
            .withCopyFileToContainer(MountableFile.forHostPath("../infrastructure/postgres/init/01-telecart-roles.sh", 0755),
                    "/docker-entrypoint-initdb.d/01-telecart-roles.sh");

    static {
        DB.start();
    }

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", DB::getJdbcUrl);
        registry.add("spring.datasource.username", () -> "telecart_app");
        registry.add("spring.datasource.password", () -> APP);
        registry.add("spring.flyway.user", () -> "telecart_owner");
        registry.add("spring.flyway.password", () -> OWNER);
        registry.add("telecart.crypto.keys", () -> "k1:" + java.util.Base64.getEncoder()
                .encodeToString(new java.security.SecureRandom().generateSeed(32)));
        registry.add("telecart.storage.local-root", () -> com.telecart.support.PostgresTestSupport.TEST_STORAGE_ROOT);
    }

    @Autowired
    Flyway flyway;

    private List<String> rows(Statement s, String sql) throws Exception {
        List<String> out = new ArrayList<>();
        try (ResultSet rs = s.executeQuery(sql)) {
            while (rs.next()) {
                out.add(rs.getString(1));
            }
        }
        return out;
    }

    @Test
    void upgradesAnIm1DatabaseWithoutChangingSellerData() throws Exception {
        assertThat(flyway.info().current().getVersion().getVersion()).isEqualTo("202612180001");
        try (Connection c = DriverManager.getConnection(DB.getJdbcUrl(), "telecart_owner", OWNER); Statement s = c.createStatement()) {
            s.execute("SET search_path = telecart");
            s.execute("""
                    INSERT INTO seller_account (id, username_normalized, username_display, password_hash, password_changed_at, recovery_email,
                        terms_version_accepted, created_at)
                    VALUES (gen_random_uuid(), 'upgradeseller', 'UpgradeSeller', 'synthetic-hash', now(), 'upgrade@example.test',
                        'provisional-2026-12', now())
                    """);
            List<String> before = rows(s, "SELECT CAST(t AS text) FROM seller_account t ORDER BY 1");

            Flyway.configure().configuration(flyway.getConfiguration()).target(MigrationVersion.fromVersion("202612190001")).load().migrate();
            assertThat(flyway.info().current().getVersion().getVersion()).isEqualTo("202612190001");

            assertThat(rows(s, "SELECT CAST(t AS text) FROM seller_account t ORDER BY 1")).isEqualTo(before);
            assertThat(rows(s, "SELECT CAST(value AS text) FROM platform_setting WHERE key = 'limits.stores_per_seller'"))
                    .containsExactly("{\"value\": 3}");
            assertThat(rows(s, "SELECT tablename FROM pg_tables WHERE schemaname = 'telecart' AND rowsecurity ORDER BY 1"))
                    .contains("store", "stored_object", "payment_method_config", "delivery_zone", "store_policy_version");
            assertThat(rows(s, "SELECT relname FROM pg_class WHERE relname IN ('store','payment_method_config') AND relforcerowsecurity ORDER BY 1"))
                    .containsExactly("payment_method_config", "store");
            assertThat(rows(s, "SELECT rolbypassrls::text FROM pg_roles WHERE rolname = 'telecart_app'")).containsExactly("false");
            assertThat(rows(s, "SELECT proname FROM pg_proc WHERE proname LIKE 'resolve_public_%' AND prosecdef ORDER BY 1"))
                    .containsExactly("resolve_public_media", "resolve_public_store");
        }
    }
}
