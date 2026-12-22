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
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * PROMPT-014B.1: the simplified fulfillment and policy migration applied to a populated database, on its OWN
 * container (never the owner's local database). Existing delivery becomes "delivery by store" only, no store is
 * classified as using a delivery app, and delivery zones, seller-written return policies and disclosure texts
 * survive unchanged.
 */
@SpringBootTest(properties = {"telecart.environment=test", "spring.flyway.target=202612210001"})
class SimplifiedFulfillmentUpgradeIntegrationTest {

    private static final String OWNER = "upgrade-owner-password";
    private static final String APP = "upgrade-app-password";
    private static final String SELLER = "00000000-0000-4000-8000-0000000001a1";
    private static final String DELIVERY_STORE = "00000000-0000-4000-8000-0000000001b1";
    private static final String PICKUP_STORE = "00000000-0000-4000-8000-0000000001b2";
    private static final String BOTH_STORE = "00000000-0000-4000-8000-0000000001b3";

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

    private Connection owner() throws Exception {
        Connection c = DriverManager.getConnection(DB.getJdbcUrl(), "telecart_owner", OWNER);
        try (Statement s = c.createStatement()) {
            s.execute("SET search_path TO telecart");
            s.execute("SELECT set_config('app.scope', 'platform', false)");
        }
        return c;
    }

    private static List<String> rows(Statement s, String sql) throws Exception {
        List<String> out = new ArrayList<>();
        try (ResultSet rs = s.executeQuery(sql)) {
            while (rs.next()) {
                out.add(rs.getString(1));
            }
        }
        return out;
    }

    private static final String FULFILLMENT_BEFORE = "SELECT CAST(ROW(store_id, delivery_enabled, pickup_enabled, pickup_location, "
            + "pickup_instructions, collection_period_hours, estimated_delivery, version) AS text) FROM fulfillment_config ORDER BY 1";
    private static final String POLICY_BEFORE = "SELECT CAST(ROW(id, store_id, version_number, return_window_days, return_conditions, "
            + "delivery_fee_refundable, delivery_fee_refund_treatment, disclosures, effective_from, created_by) AS text) "
            + "FROM store_policy_version ORDER BY 1";

    @Test
    void existingDeliveryBecomesDeliveryByStoreAndNothingIsLost() throws Exception {
        assertThat(flyway.info().current().getVersion().getVersion()).isEqualTo("202612210001");
        List<String> fulfillment;
        List<String> zones;
        List<String> policies;
        List<String> disclosures;
        try (Connection c = owner(); Statement s = c.createStatement()) {
            s.execute("INSERT INTO seller_account (id, username_normalized, username_display, password_hash, password_changed_at, "
                    + "recovery_email, terms_version_accepted, created_at) VALUES ('" + SELLER + "', 'upgrade_ful', 'Upgrade_Ful', "
                    + "'$argon2id$synthetic-hash', now(), 'upgrade-ful@example.test', 'provisional-2026-12', now())");
            for (String[] st : new String[][] {{DELIVERY_STORE, "delivery-shop"}, {PICKUP_STORE, "pickup-shop"}, {BOTH_STORE, "both-shop"}}) {
                s.execute("INSERT INTO store (id, owner_seller_id, name, slug, primary_currency, default_language, status) VALUES ('"
                        + st[0] + "', '" + SELLER + "', 'Synthetic " + st[1] + "', '" + st[1] + "', 'USD', 'km', 'DRAFT')");
            }
            s.execute("INSERT INTO fulfillment_config (store_id, delivery_enabled, pickup_enabled, version) VALUES ('" + DELIVERY_STORE
                    + "', true, false, 3)");
            s.execute("INSERT INTO fulfillment_config (store_id, delivery_enabled, pickup_enabled, pickup_location, pickup_instructions, "
                    + "collection_period_hours, version) VALUES ('" + PICKUP_STORE + "', false, true, 'Synthetic market stall 12', "
                    + "'{\"en\": \"Ask at the counter\", \"km\": \"សួរនៅបញ្ជរ\"}', 48, 2)");
            s.execute("INSERT INTO fulfillment_config (store_id, delivery_enabled, pickup_enabled, pickup_location, version) VALUES ('"
                    + BOTH_STORE + "', true, true, 'Synthetic shop front', 5)");
            s.execute("INSERT INTO delivery_zone (id, store_id, name, fee_amount, currency, estimated_period, active, position) VALUES "
                    + "(gen_random_uuid(), '" + DELIVERY_STORE + "', '{\"en\": \"Phnom Penh\"}', 1.50, 'USD', '{\"en\": \"1 day\"}', true, 0), "
                    + "(gen_random_uuid(), '" + DELIVERY_STORE + "', '{\"en\": \"Kandal\"}', 3.00, 'USD', NULL, false, 1), "
                    + "(gen_random_uuid(), '" + BOTH_STORE + "', '{\"km\": \"ភ្នំពេញ\"}', 2.00, 'USD', NULL, true, 0)");
            s.execute("INSERT INTO store_policy_version (id, store_id, version_number, return_window_days, return_conditions, "
                    + "delivery_fee_refundable, delivery_fee_refund_treatment, disclosures, effective_from, created_by) VALUES "
                    + "(gen_random_uuid(), '" + DELIVERY_STORE + "', 1, 14, '{\"en\": \"Unused items\"}', 'NO', "
                    + "'{\"en\": \"Not refunded\"}', NULL, now(), '" + SELLER + "')");
            s.execute("INSERT INTO store_disclosure (store_id, public_seller_name, privacy_notice, terms, show_registration, version, "
                    + "updated_at) VALUES ('" + DELIVERY_STORE + "', 'Synthetic Seller', '{\"en\": \"Synthetic privacy text\"}', "
                    + "'{\"en\": \"Synthetic terms text\"}', false, 1, now())");
            fulfillment = rows(s, FULFILLMENT_BEFORE);
            zones = rows(s, "SELECT CAST(t AS text) FROM delivery_zone t ORDER BY 1");
            policies = rows(s, POLICY_BEFORE);
            disclosures = rows(s, "SELECT CAST(t AS text) FROM store_disclosure t ORDER BY 1");
        }
        assertThat(fulfillment).hasSize(3);

        Flyway.configure().configuration(flyway.getConfiguration()).target(MigrationVersion.fromVersion("202612220001")).load().migrate();
        assertThat(flyway.info().current().getVersion().getVersion()).isEqualTo("202612220001");

        try (Connection c = owner(); Statement s = c.createStatement()) {
            // Earlier columns, zones, seller-written policies and disclosure texts are unchanged.
            assertThat(rows(s, FULFILLMENT_BEFORE)).isEqualTo(fulfillment);
            assertThat(rows(s, "SELECT CAST(t AS text) FROM delivery_zone t ORDER BY 1")).isEqualTo(zones);
            assertThat(rows(s, POLICY_BEFORE)).isEqualTo(policies);
            assertThat(rows(s, "SELECT CAST(t AS text) FROM store_disclosure t ORDER BY 1")).isEqualTo(disclosures);
            // Delivery maps to delivery by store; no store is classified as using a delivery app.
            assertThat(rows(s, "SELECT store_id || ':' || delivery_by_app_enabled || ':' || delivery_by_store_enabled FROM fulfillment_config "
                    + "ORDER BY store_id")).containsExactly(DELIVERY_STORE + ":false:true", PICKUP_STORE + ":false:false",
                    BOTH_STORE + ":false:true");
            assertThat(rows(s, "SELECT policy_model || ':' || coalesce(return_preference, '-') FROM store_policy_version"))
                    .containsExactly("CUSTOM:-");
            // One source of truth: delivery_enabled can no longer disagree with the two methods.
            assertThatThrownBy(() -> s.execute("UPDATE fulfillment_config SET delivery_enabled = false WHERE store_id = '"
                    + DELIVERY_STORE + "'")).hasMessageContaining("ck_fulfillment_config__delivery");
            // A standard version must match its preference; a half-filled legacy version is refused.
            assertThatThrownBy(() -> s.execute("INSERT INTO store_policy_version (id, store_id, version_number, return_window_days, "
                    + "delivery_fee_refundable, effective_from, created_by, policy_model, return_preference) VALUES (gen_random_uuid(), '"
                    + DELIVERY_STORE + "', 2, 30, 'CONDITIONAL', now(), '" + SELLER + "', 'STANDARD', 'RETURNS_7_DAYS')"))
                    .hasMessageContaining("ck_store_policy_version__shape");
            assertThatThrownBy(() -> s.execute("INSERT INTO store_policy_version (id, store_id, version_number, return_window_days, "
                    + "delivery_fee_refundable, effective_from, created_by) VALUES (gen_random_uuid(), '" + DELIVERY_STORE + "', 2, 7, 'NO', "
                    + "now(), '" + SELLER + "')")).hasMessageContaining("ck_store_policy_version__shape");
            // The application can read platform policies and nothing else; acknowledgments are tenant rows.
            assertThat(rows(s, "SELECT privilege_type FROM information_schema.role_table_grants WHERE grantee = 'telecart_app' "
                    + "AND table_name = 'platform_policy_version' ORDER BY 1")).containsExactly("SELECT");
            assertThat(rows(s, "SELECT privilege_type FROM information_schema.role_table_grants WHERE grantee = 'telecart_app' "
                    + "AND table_name = 'store_policy_acknowledgment' ORDER BY 1")).containsExactly("INSERT", "SELECT");
            assertThat(rows(s, "SELECT relrowsecurity::text || relforcerowsecurity::text FROM pg_class WHERE relname = "
                    + "'store_policy_acknowledgment'")).containsExactly("truetrue");
            assertThat(rows(s, "SELECT count(*)::text FROM platform_policy_version")).containsExactly("0");
        }
    }
}
