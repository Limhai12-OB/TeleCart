package com.telecart.identity;

import com.telecart.support.PostgresTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** IM1 schema: least-privilege grants and constraints that back the security rules. */
@SpringBootTest(properties = "telecart.environment=test")
class IdentitySchemaIntegrationTest extends PostgresTestSupport {

    @Test
    void runtimeRoleCannotDeleteAccountsOrRewriteAuditHistory() throws SQLException {
        try (Connection c = appConnection(); Statement s = c.createStatement()) {
            assertThatThrownBy(() -> s.execute("DELETE FROM telecart.seller_account")).hasMessageContaining("permission denied");
            assertThatThrownBy(() -> s.execute("DELETE FROM telecart.administrator")).hasMessageContaining("permission denied");
            assertThatThrownBy(() -> s.execute("DELETE FROM telecart.admin_recovery_code")).hasMessageContaining("permission denied");
            assertThatThrownBy(() -> s.execute("UPDATE telecart.telegram_init_data_receipt SET auth_date = now()"))
                    .hasMessageContaining("permission denied");
        }
    }

    @Test
    void constraintsRejectUnsafeStates() throws SQLException {
        try (Connection c = ownerConnection(); Statement s = c.createStatement()) {
            s.execute("SET search_path = telecart");
            // an administrator cannot be ACTIVE without an enrolled MFA secret
            assertThatThrownBy(() -> s.execute("""
                    INSERT INTO administrator (id, username, display_name, password_hash, password_changed_at, status, created_at)
                    VALUES (gen_random_uuid(), 'no.mfa', 'x', 'h', now(), 'ACTIVE', now())""")).hasMessageContaining("ck_administrator__active_requires_mfa");
            // customer sessions cannot exceed 24 hours; remembered devices cannot exceed 30 days
            assertThat(constraintOf(s, "customer_session", "ck_customer_session__lifetime")).contains("24:00:00");
            assertThat(constraintOf(s, "remembered_device", "ck_remembered_device__lifetime")).contains("30 days");
            // usernames are normalized to the documented character set
            assertThatThrownBy(() -> s.execute("""
                    INSERT INTO seller_account (id, username_normalized, username_display, password_hash, password_changed_at,
                        recovery_email, terms_version_accepted, created_at)
                    VALUES (gen_random_uuid(), 'Upper Case', 'Upper Case', 'h', now(), 'a@b.test', 't', now())"""))
                    .hasMessageContaining("ck_seller_account__username");
        }
    }

    private static String constraintOf(Statement s, String table, String name) throws SQLException {
        try (var rs = s.executeQuery("SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = '" + name + "'")) {
            rs.next();
            return rs.getString(1);
        }
    }
}
