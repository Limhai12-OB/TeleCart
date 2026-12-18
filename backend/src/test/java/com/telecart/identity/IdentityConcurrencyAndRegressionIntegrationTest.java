package com.telecart.identity;

import com.telecart.audit.AuditChainVerifier;
import com.telecart.identity.admin.AdministratorProvisioning;
import com.telecart.identity.admin.Totp;
import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.TelegramTestSigner;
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
import java.util.function.IntFunction;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Concurrency, expiry and regression checks across the identity module (PROMPT-007 Phase D tests
 * 8-10, Phase C4) on the real PostgreSQL database.
 */
class IdentityConcurrencyAndRegressionIntegrationTest extends IdentityIntegrationTestSupport {

    private static final String ADMIN_PASSWORD = "granite meadow signal 4040";

    @Autowired
    AuditChainVerifier auditChain;
    @Autowired
    AdministratorProvisioning provisioning;
    @Autowired
    Totp totp;

    private static <T> List<T> parallel(int n, IntFunction<Callable<T>> task) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(n);
        try {
            List<Callable<T>> tasks = new ArrayList<>();
            for (int i = 0; i < n; i++) {
                tasks.add(task.apply(i));
            }
            List<T> results = new ArrayList<>();
            for (Future<T> f : pool.invokeAll(tasks)) {
                results.add(f.get());
            }
            return results;
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void concurrentRegistrationsOfOneUsernameCreateExactlyOneAccount() throws Exception {
        String username = uniqueUsername();
        List<Integer> statuses = parallel(6, i -> () -> seller().post("/api/v1/seller/registrations", Map.of("username",
                i % 2 == 0 ? username : username.toUpperCase(), "password", STRONG_PASSWORD, "recoveryEmail", "c" + i + "@example.test",
                "acceptedTermsVersion", "provisional-2026-12")).status());
        assertThat(statuses).containsOnly(201, 409);
        assertThat(statuses.stream().filter(s -> s == 201).count()).isEqualTo(1);
        Long accounts = jdbc.sql("SELECT count(*) FROM seller_account WHERE username_normalized = :u").param("u", username)
                .query(Long.class).single();
        assertThat(accounts).isEqualTo(1);
    }

    @Test
    void concurrentRevocationsLeaveEverySessionRevokedWithoutErrors() throws Exception {
        String username = uniqueUsername();
        HttpClientSession owner = registeredSeller(username);
        List<HttpClientSession> others = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            HttpClientSession c = seller();
            c.post("/api/v1/seller/auth/login", Map.of("username", username, "password", STRONG_PASSWORD, "rememberDevice", true));
            others.add(c);
        }
        List<Integer> statuses = parallel(5, i -> () -> i == 0
                ? owner.post("/api/v1/seller/auth/sessions/revocation", null).status()
                : others.get(i - 1).post("/api/v1/seller/auth/logout", null).status());
        assertThat(statuses).allMatch(s -> s == 204 || s == 401);
        Long live = jdbc.sql("SELECT count(*) FROM auth_session WHERE seller_id = :s AND state IN ('ACTIVE', 'LOCKED')")
                .param("s", sellerId(username)).query(Long.class).single();
        Long devices = jdbc.sql("SELECT count(*) FROM remembered_device WHERE seller_id = :s AND revoked_at IS NULL")
                .param("s", sellerId(username)).query(Long.class).single();
        assertThat(live).isZero();
        assertThat(devices).isZero();
    }

    @Test
    void verificationTokensExpireAfterTwentyFourHours() {
        String username = uniqueUsername();
        HttpClientSession client = registeredSeller(username);
        String token = tokenFromLatestMail(sellerId(username), "EMAIL_VERIFICATION");
        clock.advance(Duration.ofHours(24).plusMinutes(1));
        // keep the session itself alive for the assertion by signing in again
        HttpClientSession fresh = seller();
        fresh.post("/api/v1/seller/auth/login", Map.of("username", username, "password", STRONG_PASSWORD));
        assertThat(fresh.post("/api/v1/seller/account/recovery-email/confirmations", Map.of("token", token)).code())
                .isEqualTo("TOKEN_INVALID");
        assertThat(client.get("/api/v1/seller/account").status()).isEqualTo(401);
    }

    @Test
    void mfaChallengesExpireAndAdministratorSessionsHaveAnAbsoluteLimit() {
        String username = "ops." + UUID.randomUUID().toString().substring(0, 8);
        provisioning.provision(username, "Ops", ADMIN_PASSWORD.toCharArray());
        HttpClientSession client = admin();
        client.post("/api/v1/admin/auth/login", Map.of("username", username, "password", ADMIN_PASSWORD));
        String uri = client.post("/api/v1/admin/auth/mfa-enrolment", null).body().get("otpauthUri").asString();
        byte[] secret = new Base32().decode(uri.substring(uri.indexOf("secret=") + 7, uri.indexOf('&', uri.indexOf("secret="))));
        client.post("/api/v1/admin/auth/mfa-enrolment/confirmation", Map.of("code", totp.codeAt(secret, clock.instant())));
        client.post("/api/v1/admin/auth/logout", null);

        HttpClientSession challenge = admin();
        challenge.post("/api/v1/admin/auth/login", Map.of("username", username, "password", ADMIN_PASSWORD));
        clock.advance(Duration.ofMinutes(5).plusSeconds(1));
        Response late = challenge.post("/api/v1/admin/auth/mfa-verification", Map.of("code", totp.codeAt(secret, clock.instant())));
        assertThat(late.status()).isEqualTo(401);
        assertThat(challenge.get("/api/v1/admin/auth/session").body().get("state").asString()).isEqualTo("ANONYMOUS");

        HttpClientSession active = admin();
        active.post("/api/v1/admin/auth/login", Map.of("username", username, "password", ADMIN_PASSWORD));
        clock.advance(Duration.ofSeconds(30));
        assertThat(active.post("/api/v1/admin/auth/mfa-verification", Map.of("code", totp.codeAt(secret, clock.instant())))
                .body().get("state").asString()).isEqualTo("ACTIVE");
        for (int i = 0; i < 34; i++) { // just over 8 hours of continuous activity
            clock.advance(Duration.ofMinutes(14).plusSeconds(30));
            active.get("/api/v1/admin/auth/session");
            active.get("/api/v1/admin/sellers");
        }
        Response expired = active.get("/api/v1/admin/sellers");
        assertThat(expired.status()).isEqualTo(401);
        assertThat(expired.code()).isEqualTo("SESSION_EXPIRED");
    }

    @Test
    void equivalentEncodingsOfAUsedPayloadAreStillReplays() {
        long userId = 5_000_000L + (long) (Math.random() * 1_000_000_000L);
        String initData = TelegramTestSigner.sign(TEST_BOT_TOKEN, userId, "Dara Kim", "km", clock.instant(), null);
        assertThat(new HttpClientSession(mvc, CUSTOMER_ORIGIN).post("/api/v1/customer/auth/telegram-sessions",
                Map.of("initData", initData)).status()).isEqualTo(201);
        // same fields in another order, with '+' instead of '%20' and upper-case percent escapes
        List<String> pairs = new ArrayList<>(List.of(initData.split("&")));
        java.util.Collections.reverse(pairs);
        String reordered = String.join("&", pairs).replace("%20", "+").replace("%7b", "%7B");
        Response replay = new HttpClientSession(mvc, CUSTOMER_ORIGIN).post("/api/v1/customer/auth/telegram-sessions",
                Map.of("initData", reordered));
        assertThat(replay.code()).isEqualTo("TELEGRAM_INIT_DATA_REPLAYED");
    }

    @Test
    void concurrentFirstSignInsOfOneTelegramUserCreateOneCustomerIdentity() throws Exception {
        long userId = 6_000_000L + (long) (Math.random() * 1_000_000_000L);
        List<String> payloads = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            payloads.add(TelegramTestSigner.sign(TEST_BOT_TOKEN, userId, "Vanna", "km", clock.instant().minusSeconds(i), null));
        }
        List<Integer> statuses = parallel(6, i -> () -> new HttpClientSession(mvc, CUSTOMER_ORIGIN)
                .post("/api/v1/customer/auth/telegram-sessions", Map.of("initData", payloads.get(i))).status());
        assertThat(statuses).containsOnly(201);
        Long identities = jdbc.sql("SELECT count(*) FROM customer_identity WHERE telegram_user_id = :u").param("u", userId)
                .query(Long.class).single();
        assertThat(identities).isEqualTo(1);
    }

    @Test
    void auditChainStaysIntactUnderConcurrentAuthenticationActivity() throws Exception {
        String username = uniqueUsername();
        registeredSeller(username);
        long before = System.nanoTime();
        List<Integer> statuses = parallel(8, i -> () -> seller().post("/api/v1/seller/auth/login",
                Map.of("username", i % 2 == 0 ? username : uniqueUsername(), "password", i < 4 ? STRONG_PASSWORD : "wrong password value " + i))
                .status());
        long elapsedMs = (System.nanoTime() - before) / 1_000_000;
        assertThat(statuses).contains(200, 401);
        assertThat(auditChain.firstBrokenEvent()).isEmpty();
        // recorded for the IM1 report (C4): audit writes are serialized by one advisory lock
        System.out.println("IM1-C4 8 concurrent logins incl. audit writes took " + elapsedMs + " ms");
    }
}
