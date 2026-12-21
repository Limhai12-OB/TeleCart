package com.telecart.identity;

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
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * PROMPT-014A B1: the Telegram seller identity migration applied to a populated database. Uses its
 * OWN PostgreSQL container, never the owner's local database. The schema starts at the previous
 * release, synthetic website sellers with sessions, verification and notification links are written,
 * then the migration is applied and existing rows are compared column by column.
 */
@SpringBootTest(properties = {"telecart.environment=test", "spring.flyway.target=202612200001"})
class TelegramSellerIdentityUpgradeIntegrationTest {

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

    private Connection owner() throws Exception {
        return DriverManager.getConnection(DB.getJdbcUrl(), "telecart_owner", OWNER);
    }

    private Map<String, List<String>> snapshot(String... tables) throws Exception {
        Map<String, List<String>> result = new LinkedHashMap<>();
        try (Connection c = owner(); Statement s = c.createStatement()) {
            for (String table : tables) {
                List<String> rows = new ArrayList<>();
                // Only the columns that existed before the migration are compared.
                String columns = switch (table) {
                    case "seller_account" -> "id, username_normalized, username_display, password_hash, password_changed_at, "
                            + "credential_version, recovery_email, recovery_email_verified_at, preferred_language, restriction_status, "
                            + "terms_version_accepted, created_at, version";
                    case "auth_session" -> "id, actor_type, seller_id, secret_hash, state, created_at, last_activity_at, "
                            + "idle_timeout_seconds, absolute_expires_at, authenticated_at, recent_auth_at, credential_version";
                    default -> null;
                };
                String select = columns == null ? "SELECT CAST(t AS text) FROM telecart." + table + " t ORDER BY 1"
                        : "SELECT CAST(ROW(" + columns + ") AS text) FROM telecart." + table + " ORDER BY 1";
                try (ResultSet rs = s.executeQuery(select)) {
                    while (rs.next()) {
                        rows.add(rs.getString(1));
                    }
                }
                result.put(table, rows);
            }
        }
        return result;
    }

    @Test
    void existingSellersSessionsAndLinksSurviveUnchangedAndTheNewRulesHold() throws Exception {
        assertThat(flyway.info().current().getVersion().getVersion()).isEqualTo("202612200001");
        try (Connection c = owner(); Statement s = c.createStatement()) {
            s.execute("SET search_path TO telecart");
            for (int i = 0; i < 5; i++) {
                String id = "00000000-0000-4000-8000-00000000000" + i;
                s.execute("INSERT INTO seller_account (id, username_normalized, username_display, password_hash, password_changed_at, "
                        + "recovery_email, recovery_email_verified_at, terms_version_accepted, created_at) VALUES ('" + id + "', 'upgrade_"
                        + i + "', 'Upgrade_" + i + "', '$argon2id$synthetic-hash-" + i + "', now(), 'upgrade" + i + "@example.test', "
                        + (i % 2 == 0 ? "now()" : "NULL") + ", 'provisional-2026-12', now())");
                s.execute("INSERT INTO auth_session (id, actor_type, seller_id, secret_hash, state, created_at, last_activity_at, "
                        + "idle_timeout_seconds, absolute_expires_at, authenticated_at, credential_version) VALUES (gen_random_uuid(), "
                        + "'SELLER', '" + id + "', sha256(convert_to('secret-" + i + "', 'UTF8')), 'ACTIVE', now(), now(), 1800, "
                        + "now() + interval '24 hours', now(), 1)");
                s.execute("INSERT INTO seller_verification (id, seller_id, telegram_user_id, telegram_verified_at) VALUES "
                        + "(gen_random_uuid(), '" + id + "', " + (700000000L + i) + ", now())");
                s.execute("INSERT INTO bot_link (id, seller_id, telegram_user_id, telegram_chat_id) VALUES (gen_random_uuid(), '"
                        + id + "', " + (700000000L + i) + ", " + (700000000L + i) + ")");
            }
        }
        Map<String, List<String>> before = snapshot("seller_account", "auth_session", "seller_verification", "bot_link");
        assertThat(before.get("seller_account")).hasSize(5);

        Flyway.configure().configuration(flyway.getConfiguration()).target(MigrationVersion.fromVersion("202612210001")).load().migrate();
        assertThat(flyway.info().current().getVersion().getVersion()).isEqualTo("202612210001");
        assertThat(snapshot("seller_account", "auth_session", "seller_verification", "bot_link")).isEqualTo(before);

        try (Connection c = owner(); Statement s = c.createStatement()) {
            s.execute("SET search_path TO telecart");
            try (ResultSet rs = s.executeQuery("SELECT count(*) FILTER (WHERE created_via = 'WEBSITE'), count(*) FROM seller_account")) {
                rs.next();
                assertThat(rs.getLong(1)).isEqualTo(rs.getLong(2)).isEqualTo(5);
            }
            try (ResultSet rs = s.executeQuery("SELECT count(*) FILTER (WHERE credential_type = 'COOKIE'), count(*) FROM auth_session")) {
                rs.next();
                assertThat(rs.getLong(1)).isEqualTo(rs.getLong(2)).isEqualTo(5);
            }
            // Verification and notification links were not converted into sign-in links (Q1).
            try (ResultSet rs = s.executeQuery("SELECT count(*) FROM seller_telegram_auth_link")) {
                rs.next();
                assertThat(rs.getLong(1)).isZero();
            }
            // Telegram-first accounts may lack username, password and email; website accounts may not lose them.
            s.execute("INSERT INTO seller_account (id, terms_version_accepted, created_via, created_at) VALUES "
                    + "('00000000-0000-4000-8000-0000000000aa', 'provisional-2026-12', 'TELEGRAM', now())");
            assertThatThrownBy(() -> s.execute("UPDATE seller_account SET password_hash = NULL, password_changed_at = NULL, "
                    + "username_normalized = NULL, username_display = NULL WHERE id = '00000000-0000-4000-8000-000000000000'"))
                    .hasMessageContaining("ck_seller_account__website_password");
            assertThatThrownBy(() -> s.execute("UPDATE seller_account SET username_normalized = 'only_name', username_display = 'only_name' "
                    + "WHERE id = '00000000-0000-4000-8000-0000000000aa'"))
                    .hasMessageContaining("ck_seller_account__password_credentials");
            assertThatThrownBy(() -> s.execute("UPDATE seller_account SET recovery_email_verified_at = now() "
                    + "WHERE id = '00000000-0000-4000-8000-0000000000aa'"))
                    .hasMessageContaining("ck_seller_account__email_verified");
            // One active sign-in link per seller and per Telegram account.
            s.execute("INSERT INTO seller_telegram_auth_link (id, seller_id, telegram_user_id, linked_via, linked_at) VALUES "
                    + "(gen_random_uuid(), '00000000-0000-4000-8000-0000000000aa', 800000001, 'REGISTRATION', now())");
            assertThatThrownBy(() -> s.execute("INSERT INTO seller_telegram_auth_link (id, seller_id, telegram_user_id, linked_via, linked_at) "
                    + "VALUES (gen_random_uuid(), '00000000-0000-4000-8000-000000000001', 800000001, 'PASSWORD_PROOF', now())"))
                    .hasMessageContaining("ux_seller_telegram_auth_link__user_active");
            // A seller app session cannot outlive 24 hours or exist without a link.
            assertThatThrownBy(() -> s.execute("INSERT INTO auth_session (id, actor_type, seller_id, secret_hash, state, created_at, "
                    + "last_activity_at, idle_timeout_seconds, absolute_expires_at, authenticated_at, credential_version, credential_type) "
                    + "VALUES (gen_random_uuid(), 'SELLER', '00000000-0000-4000-8000-0000000000aa', sha256(convert_to('m', 'UTF8')), "
                    + "'ACTIVE', now(), now(), 1800, now() + interval '2 days', now(), 1, 'MINI_APP')"))
                    .hasMessageContaining("ck_auth_session__mini_app");
        }
    }
}
