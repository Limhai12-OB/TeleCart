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
    }

    protected static Connection ownerConnection() throws SQLException {
        return DriverManager.getConnection(POSTGRES.getJdbcUrl(), "telecart_owner", OWNER_PASSWORD);
    }

    protected static Connection appConnection() throws SQLException {
        return DriverManager.getConnection(POSTGRES.getJdbcUrl(), "telecart_app", APP_PASSWORD);
    }
}
