package com.telecart.support;

import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.MountableFile;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;

/**
 * Shared PostgreSQL 18 container initialized with the same role bootstrap script as local
 * Docker Compose (infrastructure/postgres/init). The application connects as telecart_app and
 * migrates as telecart_owner, exactly as in local development.
 */
public abstract class PostgresTestSupport {

    public static final String OWNER_PASSWORD = "test-only-owner-password";
    public static final String APP_PASSWORD = "test-only-app-password";

    @SuppressWarnings("resource")
    protected static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18.7-alpine")
            .withDatabaseName("telecart")
            .withUsername("postgres")
            .withPassword("test-only-superuser-password")
            // Several cached Spring test contexts share this container.
            .withCommand("postgres", "-c", "max_connections=300")
            .withEnv("TELECART_DB_OWNER_PASSWORD", OWNER_PASSWORD)
            .withEnv("TELECART_DB_APP_PASSWORD", APP_PASSWORD)
            .withCopyFileToContainer(
                    MountableFile.forHostPath("../infrastructure/postgres/init/01-telecart-roles.sh", 0755),
                    "/docker-entrypoint-initdb.d/01-telecart-roles.sh");

    static {
        POSTGRES.start();
    }

    @DynamicPropertySource
    static void databaseProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", () -> "telecart_app");
        registry.add("spring.datasource.password", () -> APP_PASSWORD);
        registry.add("spring.flyway.user", () -> "telecart_owner");
        registry.add("spring.flyway.password", () -> OWNER_PASSWORD);
        registry.add("telecart.crypto.keys", () -> TEST_ENCRYPTION_KEYS);
        registry.add("telecart.identity.telegram.bot-token", () -> TEST_BOT_TOKEN);
        registry.add("telecart.storage.local-root", () -> TEST_STORAGE_ROOT);
        registry.add("spring.datasource.hikari.maximum-pool-size", () -> 20);
        registry.add("telecart.telegram.bot-username", () -> "telecart_test_bot");
        registry.add("telecart.telegram.webhook-secret", () -> TEST_WEBHOOK_SECRET);
    }

    /** Per-JVM temporary storage root; never inside the repository or the developer's storage. */
    public static final String TEST_STORAGE_ROOT = createStorageRoot();

    /** Synthetic webhook secret (tests only). */
    public static final String TEST_WEBHOOK_SECRET = "test-only-webhook-secret-0123456789";

    private static String createStorageRoot() {
        try {
            java.nio.file.Path dir = java.nio.file.Files.createTempDirectory("telecart-test-storage-");
            dir.toFile().deleteOnExit();
            return dir.toString();
        } catch (java.io.IOException e) {
            throw new java.io.UncheckedIOException(e);
        }
    }

    /** Random per test JVM; never a real key. */
    protected static final String TEST_ENCRYPTION_KEYS = "k1:" + java.util.Base64.getEncoder()
            .encodeToString(new java.security.SecureRandom().generateSeed(32));

    /** Synthetic Telegram bot token for signed test fixtures (not a real bot). */
    public static final String TEST_BOT_TOKEN = "123456789:SYNTHETIC-test-token-not-a-real-bot";

    protected static Connection ownerConnection() throws SQLException {
        return DriverManager.getConnection(POSTGRES.getJdbcUrl(), "telecart_owner", OWNER_PASSWORD);
    }

    protected static Connection appConnection() throws SQLException {
        return DriverManager.getConnection(POSTGRES.getJdbcUrl(), "telecart_app", APP_PASSWORD);
    }
}
