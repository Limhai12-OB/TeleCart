package com.telecart.identity;

import com.telecart.audit.AuditChainVerifier;
import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.platform.idempotency.IdempotencyGuard;
import com.telecart.platform.idempotency.IdempotencyScope;
import com.telecart.platform.outbox.OutboxEventDraft;
import com.telecart.platform.outbox.OutboxWriter;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationVersion;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.MountableFile;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * AC-T007-013: upgrade from an IM0 database with representative data to IM1 without data loss.
 * Uses its OWN PostgreSQL container (never the owner's local database). The application starts
 * at the IM0 schema (Flyway target), writes IM0 data through the real audit, outbox and
 * idempotency components, then the IM1 migration is applied and everything is re-verified.
 */
@SpringBootTest(properties = {"telecart.environment=test", "spring.flyway.target=202612170001"})
class Im0ToIm1UpgradeIntegrationTest {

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
    JdbcClient jdbc;
    @Autowired
    Flyway flyway;
    @Autowired
    AuditRecorder audit;
    @Autowired
    AuditChainVerifier chain;
    @Autowired
    OutboxWriter outbox;
    @Autowired
    IdempotencyGuard idempotency;
    @Autowired
    TransactionTemplate tx;

    private Map<String, List<String>> snapshot() throws Exception {
        Map<String, List<String>> tables = new LinkedHashMap<>();
        try (Connection c = DriverManager.getConnection(DB.getJdbcUrl(), "telecart_owner", OWNER); Statement s = c.createStatement()) {
            for (String table : List.of("platform_setting", "platform_setting_history", "idempotency_record", "outbox_event", "audit_event")) {
                List<String> rows = new java.util.ArrayList<>();
                try (ResultSet rs = s.executeQuery("SELECT CAST(t AS text) FROM telecart." + table + " t ORDER BY 1")) {
                    while (rs.next()) {
                        rows.add(rs.getString(1));
                    }
                }
                tables.put(table, rows);
            }
        }
        return tables;
    }

    @Test
    void upgradesARepresentativeIm0DatabaseWithoutLosingOrChangingData() throws Exception {
        assertThat(flyway.info().current().getVersion().getVersion()).isEqualTo("202612170001");
        assertThat(jdbc.sql("SELECT to_regclass('telecart.seller_account') IS NULL").query(Boolean.class).single()).isTrue();

        // Representative IM0 data written through the real components
        UUID actor = UUID.randomUUID();
        tx.executeWithoutResult(status -> {
            for (int i = 0; i < 5; i++) {
                audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, null, "platform.check_" + (char) ('a' + i), "platform", "p" + i,
                        AuditEntry.Outcome.SUCCESS, null, Map.of("n", i)));
            }
            outbox.append(new OutboxEventDraft("platform.test_event", 1, "platform", UUID.randomUUID(), null, null, "{\"a\":1}", null));
            idempotency.begin(IdempotencyScope.SYSTEM, actor, UUID.randomUUID(), "testOperation",
                    IdempotencyGuard.hash("request"), Duration.ofHours(24));
        });
        try (Connection c = DriverManager.getConnection(DB.getJdbcUrl(), "telecart_owner", OWNER); Statement s = c.createStatement()) {
            s.execute("UPDATE telecart.platform_setting SET value = '{\"scheduled\":true,\"message\":\"im0\"}' WHERE key = 'platform.maintenance'");
            s.execute("INSERT INTO telecart.platform_setting_history (id, key, old_value, new_value, reason, changed_at) "
                    + "SELECT gen_random_uuid(), 'platform.maintenance', '{\"scheduled\":false}', value, 'IM0 maintenance test', now() FROM telecart.platform_setting "
                    + "WHERE key = 'platform.maintenance'");
        }
        assertThat(chain.firstBrokenEvent()).isEmpty();
        Map<String, List<String>> before = snapshot();
        assertThat(before.values()).allSatisfy(rows -> assertThat(rows).isNotEmpty());

        // Apply IM1
        Flyway.configure().configuration(flyway.getConfiguration()).target(MigrationVersion.fromVersion("202612180001")).load().migrate();
        assertThat(flyway.info().current().getVersion().getVersion()).isEqualTo("202612180001");

        // Same rows, same values; audit chain still intact
        assertThat(snapshot()).isEqualTo(before);
        assertThat(chain.firstBrokenEvent()).isEmpty();

        // New references are enforced without affecting historical rows (updated_by stayed NULL)
        try (Connection c = DriverManager.getConnection(DB.getJdbcUrl(), "telecart_owner", OWNER); Statement s = c.createStatement()) {
            assertThatThrownBy(() -> s.execute("UPDATE telecart.platform_setting SET updated_by = gen_random_uuid()"))
                    .hasMessageContaining("fk_platform_setting__updated_by");
        }
        // The application keeps working on the upgraded schema: IM0 components and IM1 tables
        tx.executeWithoutResult(status -> audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, null, "platform.after_upgrade",
                "platform", "x", AuditEntry.Outcome.SUCCESS, null, Map.of())));
        assertThat(chain.firstBrokenEvent()).isEmpty();
        assertThat(jdbc.sql("SELECT count(*) FROM seller_account").query(Long.class).single()).isZero();
        assertThat(jdbc.sql("SELECT count(*) FROM auth_session").query(Long.class).single()).isZero();
    }
}
