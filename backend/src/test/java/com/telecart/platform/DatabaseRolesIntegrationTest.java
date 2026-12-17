package com.telecart.platform;

import com.telecart.support.PostgresTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** The runtime role is least-privileged and cannot bypass RLS (ADR-007, TD-011 §2). */
@SpringBootTest(properties = "telecart.environment=test")
class DatabaseRolesIntegrationTest extends PostgresTestSupport {

    @Test
    void flywayAppliedTheFoundationMigrationAsTheOwnerRole() throws SQLException {
        try (Connection c = ownerConnection(); Statement s = c.createStatement();
             ResultSet rs = s.executeQuery("SELECT version, success, installed_by FROM telecart.flyway_schema_history WHERE version IS NOT NULL")) {
            assertThat(rs.next()).isTrue();
            assertThat(rs.getString("version")).isEqualTo("202612170001");
            assertThat(rs.getBoolean("success")).isTrue();
            assertThat(rs.getString("installed_by")).isEqualTo("telecart_owner");
        }
    }

    @Test
    void runtimeRoleIsNotSuperuserAndCannotBypassRls() throws SQLException {
        try (Connection c = appConnection(); Statement s = c.createStatement();
             ResultSet rs = s.executeQuery("SELECT rolsuper, rolbypassrls, rolcreaterole, rolcreatedb FROM pg_roles WHERE rolname = current_user")) {
            assertThat(rs.next()).isTrue();
            assertThat(rs.getBoolean("rolsuper")).isFalse();
            assertThat(rs.getBoolean("rolbypassrls")).isFalse();
            assertThat(rs.getBoolean("rolcreaterole")).isFalse();
            assertThat(rs.getBoolean("rolcreatedb")).isFalse();
        }
    }

    @Test
    void runtimeRoleCannotChangeSchemaOrAuditHistory() throws SQLException {
        try (Connection c = appConnection(); Statement s = c.createStatement()) {
            assertThatThrownBy(() -> s.execute("CREATE TABLE telecart.should_not_exist (id int)"))
                    .hasMessageContaining("permission denied");
            assertThatThrownBy(() -> s.execute("UPDATE telecart.audit_event SET reason = 'x'"))
                    .hasMessageContaining("permission denied");
            assertThatThrownBy(() -> s.execute("DELETE FROM telecart.audit_event"))
                    .hasMessageContaining("permission denied");
            assertThatThrownBy(() -> s.execute("DELETE FROM telecart.platform_setting_history"))
                    .hasMessageContaining("permission denied");
            assertThatThrownBy(() -> s.executeQuery("SELECT * FROM telecart.flyway_schema_history"))
                    .hasMessageContaining("permission denied");
            assertThatThrownBy(() -> s.execute("CREATE TABLE public.should_not_exist (id int)"))
                    .hasMessageContaining("permission denied");
        }
    }

    @org.springframework.beans.factory.annotation.Autowired
    org.springframework.jdbc.core.simple.JdbcClient jdbc;

    @Test
    void applicationConnectionsUseUtcRegardlessOfTheHostTimezone() {
        // pgjdbc sends the JVM zone at connect time; the pool forces UTC on every connection.
        assertThat(jdbc.sql("SHOW timezone").query(String.class).single()).isEqualTo("UTC");
    }
}
