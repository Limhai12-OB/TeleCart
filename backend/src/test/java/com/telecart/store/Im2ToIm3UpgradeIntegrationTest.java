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
 * IM2 → IM3 forward-only upgrade on its OWN container: IM2 stores, settings and media survive
 * unchanged; catalog, inventory, business-profile and disclosure tables, RLS, grants, templates
 * and limits are added; the legal gate starts closed.
 */
@SpringBootTest(properties = {"telecart.environment=test", "spring.flyway.target=202612190001"})
class Im2ToIm3UpgradeIntegrationTest {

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
    void upgradesAnIm2DatabaseWithoutChangingStoreData() throws Exception {
        assertThat(flyway.info().current().getVersion().getVersion()).isEqualTo("202612190001");
        try (Connection c = DriverManager.getConnection(DB.getJdbcUrl(), "telecart_owner", OWNER); Statement s = c.createStatement()) {
            s.execute("SET search_path = telecart");
            s.execute("SELECT set_config('app.scope', 'platform', false)");
            s.execute("""
                    INSERT INTO seller_account (id, username_normalized, username_display, password_hash, password_changed_at, recovery_email,
                        terms_version_accepted, created_at)
                    VALUES ('0190a0b0-0000-7000-8000-0000000000a1', 'upgradeseller', 'UpgradeSeller', 'synthetic-hash', now(),
                        'upgrade@example.test', 'provisional-2026-12', now())
                    """);
            s.execute("""
                    INSERT INTO store (id, owner_seller_id, name, slug, primary_currency, default_language, status)
                    VALUES ('0190a0b0-0000-7000-8000-0000000000b1', '0190a0b0-0000-7000-8000-0000000000a1', 'Upgrade Shop', 'upgrade-shop',
                        'USD', 'km', 'DRAFT')
                    """);
            List<String> sellers = rows(s, "SELECT CAST(t AS text) FROM seller_account t ORDER BY 1");
            List<String> stores = rows(s, "SELECT CAST(t AS text) FROM store t ORDER BY 1");
            List<String> settings = rows(s, "SELECT key || '=' || CAST(value AS text) FROM platform_setting ORDER BY 1");

            // IM2 to IM3 only: later upgrades have their own tests (e.g. TelegramSellerIdentityUpgradeIntegrationTest),
            // and the whole-row comparison below would change with every added column.
            Flyway.configure().configuration(flyway.getConfiguration()).target(MigrationVersion.fromVersion("202612200001")).load().migrate();
            assertThat(flyway.info().current().getVersion().getVersion()).isEqualTo("202612200001");

            assertThat(rows(s, "SELECT CAST(t AS text) FROM seller_account t ORDER BY 1")).isEqualTo(sellers);
            assertThat(rows(s, "SELECT CAST(t AS text) FROM store t ORDER BY 1")).isEqualTo(stores);
            assertThat(rows(s, "SELECT key || '=' || CAST(value AS text) FROM platform_setting ORDER BY 1")).containsAll(settings);
            assertThat(rows(s, "SELECT key || '=' || CAST(value AS text) FROM platform_setting WHERE key LIKE 'limits.%' OR key LIKE 'legal.%' ORDER BY 1"))
                    .containsExactly("legal.disclosures_approved={\"value\": false}", "limits.images_per_product={\"value\": 10}",
                            "limits.products_per_store={\"value\": 500}", "limits.stores_per_seller={\"value\": 3}",
                            "limits.variants_per_product={\"value\": 100}");
            assertThat(rows(s, "SELECT code FROM attribute_template ORDER BY position")).containsExactly("FASHION_SIZE", "COLOR", "FOOTWEAR_SIZE",
                    "ELECTRONICS_STORAGE", "BEAUTY_VOLUME", "GROCERY_WEIGHT");
            List<String> tenantTables = List.of("category", "inventory_balance", "inventory_integrity_result", "inventory_movement",
                    "inventory_settings", "product", "product_media", "product_media_variant", "product_variant", "store_disclosure",
                    "store_disclosure_version");
            assertThat(rows(s, "SELECT relname FROM pg_class WHERE relnamespace = 'telecart'::regnamespace AND relkind = 'r' "
                    + "AND relrowsecurity AND relforcerowsecurity ORDER BY 1")).containsAll(tenantTables);
            assertThat(rows(s, "SELECT privilege_type FROM information_schema.role_table_grants WHERE grantee = 'telecart_app' "
                    + "AND table_name = 'inventory_movement' ORDER BY 1")).containsExactly("INSERT", "SELECT");
            assertThat(rows(s, "SELECT conname FROM pg_constraint WHERE conname IN ('uq_product_variant__sku', 'ck_inventory_balance__reserved', "
                    + "'fk_product__category', 'fk_inventory_balance__variant') ORDER BY 1"))
                    .containsExactly("ck_inventory_balance__reserved", "fk_inventory_balance__variant", "fk_product__category", "uq_product_variant__sku");
            assertThat(rows(s, "SELECT rolbypassrls::text FROM pg_roles WHERE rolname = 'telecart_app'")).containsExactly("false");
        }
    }
}
