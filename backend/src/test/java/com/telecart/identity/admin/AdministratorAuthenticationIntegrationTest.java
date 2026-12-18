package com.telecart.identity.admin;

import com.telecart.identity.IdentityIntegrationTestSupport;
import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import org.apache.commons.codec.binary.Base32;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Administrator provisioning, mandatory TOTP, recovery codes, step-up and realm separation (decision I3). */
class AdministratorAuthenticationIntegrationTest extends IdentityIntegrationTestSupport {

    private static final String ADMIN_PASSWORD = "granite meadow signal 4040";

    @Autowired
    AdministratorProvisioning provisioning;
    @Autowired
    Totp totp;

    record Enrolled(String username, UUID id, byte[] secret, List<String> recoveryCodes, HttpClientSession client) {
    }

    private String newAdmin() {
        String username = "ops." + UUID.randomUUID().toString().substring(0, 8);
        provisioning.provision(username, "Ops Admin", ADMIN_PASSWORD.toCharArray());
        return username;
    }

    private Response login(HttpClientSession client, String username, String password) {
        return client.post("/api/v1/admin/auth/login", Map.of("username", username, "password", password));
    }

    private Enrolled enrol() {
        String username = newAdmin();
        HttpClientSession client = admin();
        Response r = login(client, username, ADMIN_PASSWORD);
        assertThat(r.body().get("state").asString()).isEqualTo("MFA_ENROLMENT_REQUIRED");
        String uri = client.post("/api/v1/admin/auth/mfa-enrolment", null).body().get("otpauthUri").asString();
        String encoded = uri.substring(uri.indexOf("secret=") + 7, uri.indexOf('&', uri.indexOf("secret=")));
        byte[] secret = new Base32().decode(encoded);
        Response confirmed = client.post("/api/v1/admin/auth/mfa-enrolment/confirmation", Map.of("code", totp.codeAt(secret, clock.instant())));
        assertThat(confirmed.status()).isEqualTo(200);
        List<String> codes = new ArrayList<>();
        confirmed.body().get("recoveryCodes").forEach(n -> codes.add(n.asString()));
        UUID id = jdbc.sql("SELECT id FROM administrator WHERE username = :u").param("u", username).query(UUID.class).single();
        return new Enrolled(username, id, secret, codes, client);
    }

    @Test
    void provisioningIsControlledAndRejectsWeakPasswordsAndDuplicates() {
        String username = newAdmin();
        assertThatThrownBy(() -> provisioning.provision(username, "Dup", ADMIN_PASSWORD.toCharArray()))
                .hasMessageContaining("already exists");
        assertThatThrownBy(() -> provisioning.provision("ops.weak", "Weak", "too short".toCharArray()))
                .hasMessageContaining("TOO_SHORT");
        String status = jdbc.sql("SELECT status FROM administrator WHERE username = :u").param("u", username).query(String.class).single();
        assertThat(status).isEqualTo("PROVISIONED");
        // there is no API registration path for administrators
        assertThat(admin().post("/api/v1/admin/administrators", Map.of("username", "x")).status()).isEqualTo(401);
    }

    @Test
    void enrolmentIsMandatoryBeforeAnyAdministratorAccessAndIssuesTenRecoveryCodes() {
        String username = newAdmin();
        HttpClientSession client = admin();
        login(client, username, ADMIN_PASSWORD);
        assertThat(client.get("/api/v1/admin/sellers").status()).isEqualTo(403);
        assertThat(client.post("/api/v1/admin/auth/mfa-verification", Map.of("code", "123456")).status()).isEqualTo(403);
        Enrolled e = enrol();
        assertThat(e.recoveryCodes()).hasSize(10).doesNotHaveDuplicates()
                .allSatisfy(c -> assertThat(c).matches("^[A-Z2-7]{4}-[A-Z2-7]{4}-[A-Z2-7]{4}-[A-Z2-7]{4}$"));
        Response state = e.client().get("/api/v1/admin/auth/session");
        assertThat(state.body().get("state").asString()).isEqualTo("ACTIVE");
        assertThat(state.body().get("recoveryCodesRemaining").asInt()).isEqualTo(10);
        byte[] stored = jdbc.sql("SELECT mfa_secret_ciphertext FROM administrator WHERE id = :id").param("id", e.id()).query(byte[].class).single();
        assertThat(new String(stored, java.nio.charset.StandardCharsets.ISO_8859_1)).doesNotContain(new String(e.secret(), java.nio.charset.StandardCharsets.ISO_8859_1));
        Long plainCodes = jdbc.sql("SELECT count(*) FROM admin_recovery_code WHERE encode(code_hash, 'escape') LIKE :c")
                .param("c", "%" + e.recoveryCodes().get(0).substring(0, 4) + "%").query(Long.class).single();
        assertThat(plainCodes).isZero();
        String audit = jdbc.sql("SELECT string_agg(CAST(details AS text), ' ') FROM audit_event WHERE actor_id = :id")
                .param("id", e.id()).query(String.class).single();
        assertThat(audit).contains("recoveryCodesIssued").doesNotContain(e.recoveryCodes().get(0));
    }

    @Test
    void signInRequiresPasswordThenTotpAndRejectsReplayedCodes() {
        Enrolled e = enrol();
        e.client().post("/api/v1/admin/auth/logout", null);
        HttpClientSession client = admin();
        Response pw = login(client, e.username(), ADMIN_PASSWORD);
        assertThat(pw.body().get("state").asString()).isEqualTo("MFA_REQUIRED");
        assertThat(client.get("/api/v1/admin/sellers").status()).isEqualTo(403);
        String usedAtEnrolment = totp.codeAt(e.secret(), clock.instant());
        assertThat(client.post("/api/v1/admin/auth/mfa-verification", Map.of("code", usedAtEnrolment)).code())
                .isEqualTo("AUTHENTICATION_FAILED"); // same step already used
        clock.advance(Duration.ofSeconds(30));
        String code = totp.codeAt(e.secret(), clock.instant());
        String challengeCookie = client.cookies().get("tc_asid");
        Response ok = client.post("/api/v1/admin/auth/mfa-verification", Map.of("code", code));
        assertThat(ok.body().get("state").asString()).isEqualTo("ACTIVE");
        assertThat(client.cookies().get("tc_asid")).isNotEqualTo(challengeCookie); // rotated after MFA
        assertThat(client.get("/api/v1/admin/auth/session").body().get("state").asString()).isEqualTo("ACTIVE");
        HttpClientSession other = admin();
        login(other, e.username(), ADMIN_PASSWORD);
        assertThat(other.post("/api/v1/admin/auth/mfa-verification", Map.of("code", code)).code()).isEqualTo("AUTHENTICATION_FAILED");
    }

    @Test
    void wrongPasswordsAndUnknownAdministratorsGetTheSameGenericFailure() {
        String username = newAdmin();
        Response wrong = login(admin(), username, "wrong admin password 1");
        Response unknown = login(admin(), "nobody." + username, "wrong admin password 1");
        assertThat(wrong.status()).isEqualTo(401).isEqualTo(unknown.status());
        assertThat(wrong.body().get("detail")).isEqualTo(unknown.body().get("detail"));
    }

    @Test
    void recoveryCodesWorkOnceAndRepeatedMfaFailuresEndTheChallenge() {
        Enrolled e = enrol();
        HttpClientSession client = admin();
        login(client, e.username(), ADMIN_PASSWORD);
        String code = e.recoveryCodes().get(3).toLowerCase().replace("-", " ");
        assertThat(client.post("/api/v1/admin/auth/mfa-verification", Map.of("code", code)).body().get("state").asString())
                .isEqualTo("ACTIVE");
        assertThat(client.get("/api/v1/admin/auth/session").body().get("recoveryCodesRemaining").asInt()).isEqualTo(9);
        HttpClientSession again = admin();
        login(again, e.username(), ADMIN_PASSWORD);
        assertThat(again.post("/api/v1/admin/auth/mfa-verification", Map.of("code", e.recoveryCodes().get(3))).status()).isEqualTo(401);
        for (int i = 0; i < 4; i++) {
            again.post("/api/v1/admin/auth/mfa-verification", Map.of("code", "000000"));
        }
        // fifth failure revoked the challenge session; even a valid code no longer works on it
        clock.advance(Duration.ofSeconds(30));
        jdbc.sql("DELETE FROM auth_throttle").update();
        assertThat(again.post("/api/v1/admin/auth/mfa-verification", Map.of("code", totp.codeAt(e.secret(), clock.instant()))).status())
                .isEqualTo(401);
    }

    @Test
    void concurrentUseOfOneRecoveryCodeSucceedsAtMostOnce() throws Exception {
        Enrolled e = enrol();
        List<HttpClientSession> clients = new ArrayList<>();
        for (int i = 0; i < 5; i++) {
            HttpClientSession c = admin();
            login(c, e.username(), ADMIN_PASSWORD);
            clients.add(c);
        }
        ExecutorService pool = Executors.newFixedThreadPool(5);
        try {
            List<Callable<Integer>> attempts = new ArrayList<>();
            for (HttpClientSession c : clients) {
                attempts.add(() -> c.post("/api/v1/admin/auth/mfa-verification", Map.of("code", e.recoveryCodes().get(0))).status());
            }
            long ok = 0;
            for (Future<Integer> f : pool.invokeAll(attempts)) {
                if (f.get() == 200) {
                    ok++;
                }
            }
            assertThat(ok).isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void sensitiveActionsRequireAFreshMfaStepUp() {
        Enrolled e = enrol();
        HttpClientSession client = e.client();
        assertThat(client.post("/api/v1/admin/auth/recovery-codes", null).status()).isEqualTo(200);
        clock.advance(Duration.ofMinutes(6));
        client.get("/api/v1/admin/auth/session");
        Response refused = client.post("/api/v1/admin/auth/recovery-codes", null);
        assertThat(refused.status()).isEqualTo(403);
        assertThat(refused.code()).isEqualTo("MFA_STEP_UP_REQUIRED");
        assertThat(client.post("/api/v1/admin/auth/mfa-verification", Map.of("code", totp.codeAt(e.secret(), clock.instant()))).status())
                .isEqualTo(200);
        Response regenerated = client.post("/api/v1/admin/auth/recovery-codes", null);
        assertThat(regenerated.body().get("recoveryCodes")).hasSize(10);
        // the previous set is no longer valid
        HttpClientSession other = admin();
        login(other, e.username(), ADMIN_PASSWORD);
        assertThat(other.post("/api/v1/admin/auth/mfa-verification", Map.of("code", e.recoveryCodes().get(5))).status()).isEqualTo(401);
    }

    @Test
    void administratorSessionsHaveShorterIdleLimitsAndAreSeparateFromSellerSessions() {
        Enrolled e = enrol();
        HttpClientSession client = e.client();
        clock.advance(Duration.ofMinutes(16));
        Response locked = client.get("/api/v1/admin/sellers");
        assertThat(locked.status()).isEqualTo(401);
        assertThat(locked.code()).isEqualTo("SESSION_LOCKED");
        HttpClientSession asSeller = new HttpClientSession(mvc, SELLER_ORIGIN);
        asSeller.cookies().put("tc_sid", client.cookies().get("tc_asid"));
        assertThat(asSeller.get("/api/v1/seller/account").status()).isEqualTo(401);
        HttpClientSession sellerClient = registeredSeller(uniqueUsername());
        HttpClientSession sellerAsAdmin = new HttpClientSession(mvc, ADMIN_ORIGIN);
        sellerAsAdmin.cookies().putAll(sellerClient.cookies());
        assertThat(sellerAsAdmin.get("/api/v1/admin/sellers").status()).isEqualTo(401);
    }
}
