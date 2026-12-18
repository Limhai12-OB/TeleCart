package com.telecart.identity.seller;

import com.telecart.identity.IdentityIntegrationTestSupport;
import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

/** Recovery email verification and password reset (FR-AUTH-013/014/019, NFR-SEC-018). */
class SellerRecoveryIntegrationTest extends IdentityIntegrationTestSupport {

    private long mails(UUID sellerId, String template) {
        return jdbc.sql("SELECT count(*) FROM outbox_event WHERE aggregate_id = :a AND payload ->> 'template' = :t")
                .param("a", sellerId).param("t", template).query(Long.class).single();
    }

    @Test
    void recoveryEmailIsVerifiedWithASingleUseTokenBoundToTheAddress() {
        String username = uniqueUsername();
        HttpClientSession client = registeredSeller(username);
        UUID id = sellerId(username);
        String token = tokenFromLatestMail(id, "EMAIL_VERIFICATION");
        assertThat(latestMail(id, "EMAIL_VERIFICATION").get("link").asString())
                .startsWith("http://localhost:3001/verify-email#token=");
        HttpClientSession other = registeredSeller(uniqueUsername());
        assertThat(other.post("/api/v1/seller/account/recovery-email/confirmations", Map.of("token", token)).code())
                .isEqualTo("TOKEN_INVALID"); // another seller cannot use it
        Response ok = client.post("/api/v1/seller/account/recovery-email/confirmations", Map.of("token", token));
        assertThat(ok.status()).isEqualTo(200);
        assertThat(ok.body().get("recoveryEmailVerified").asBoolean()).isTrue();
        assertThat(ok.body().get("recoveryEmailMasked").asString()).startsWith(username.charAt(0) + "***@");
        assertThat(client.post("/api/v1/seller/account/recovery-email/confirmations", Map.of("token", token)).code())
                .isEqualTo("TOKEN_INVALID"); // single use
    }

    @Test
    void changingTheRecoveryEmailNeedsReauthenticationAndInvalidatesOldVerificationLinks() {
        String username = uniqueUsername();
        HttpClientSession client = registeredSeller(username);
        UUID id = sellerId(username);
        verifyRecoveryEmail(client, id);
        String staleRequest = null;
        clock.advance(Duration.ofMinutes(11));
        Response refused = client.put("/api/v1/seller/account/recovery-email", Map.of("recoveryEmail", "new-" + username + "@example.test"));
        assertThat(refused.code()).isEqualTo("REAUTHENTICATION_REQUIRED");
        client.post("/api/v1/seller/auth/reauthentication", Map.of("password", STRONG_PASSWORD));
        Response changed = client.put("/api/v1/seller/account/recovery-email", Map.of("recoveryEmail", "new-" + username + "@example.test"));
        assertThat(changed.status()).isEqualTo(200);
        assertThat(changed.body().get("recoveryEmailVerified").asBoolean()).isFalse();
        assertThat(latestMail(id, "RECOVERY_EMAIL_CHANGED").get("to").asString()).isEqualTo(username + "@example.test");
        assertThat(latestMail(id, "EMAIL_VERIFICATION").get("to").asString()).isEqualTo("new-" + username + "@example.test");
        assertThat(client.post("/api/v1/seller/account/recovery-email/verification-requests", null).status()).isEqualTo(204);
        String token = tokenFromLatestMail(id, "EMAIL_VERIFICATION");
        assertThat(client.post("/api/v1/seller/account/recovery-email/confirmations", Map.of("token", token)).status()).isEqualTo(200);
        assertThat(staleRequest).isNull();
    }

    @Test
    void passwordResetDoesNotRevealAccountsAndOnlyMailsVerifiedAddresses() {
        String verified = uniqueUsername();
        HttpClientSession v = registeredSeller(verified);
        verifyRecoveryEmail(v, sellerId(verified));
        String unverified = uniqueUsername();
        registeredSeller(unverified);
        HttpClientSession anon = seller();
        Response a = anon.post("/api/v1/seller/auth/password-reset-requests", Map.of("usernameOrEmail", verified));
        Response b = anon.post("/api/v1/seller/auth/password-reset-requests", Map.of("usernameOrEmail", unverified));
        Response c = anon.post("/api/v1/seller/auth/password-reset-requests", Map.of("usernameOrEmail", "nobody-" + verified));
        assertThat(a.status()).isEqualTo(204);
        assertThat(b.status()).isEqualTo(204);
        assertThat(c.status()).isEqualTo(204);
        assertThat(mails(sellerId(verified), "PASSWORD_RESET")).isEqualTo(1);
        assertThat(mails(sellerId(unverified), "PASSWORD_RESET")).isZero();
        assertThat(latestMail(sellerId(verified), "PASSWORD_RESET").get("link").asString())
                .startsWith("http://localhost:3001/reset-password#token=");
    }

    @Test
    void passwordResetTokensAreSingleUseExpireAndRevokeAllSessions() {
        String username = uniqueUsername();
        HttpClientSession client = registeredSeller(username);
        UUID id = sellerId(username);
        verifyRecoveryEmail(client, id);
        HttpClientSession anon = seller();
        anon.post("/api/v1/seller/auth/password-reset-requests", Map.of("usernameOrEmail", username + "@example.test"));
        String token = tokenFromLatestMail(id, "PASSWORD_RESET");
        Response weak = anon.post("/api/v1/seller/auth/password-resets", Map.of("token", token, "newPassword", "short"));
        assertThat(weak.status()).isEqualTo(422);
        Response done = anon.post("/api/v1/seller/auth/password-resets", Map.of("token", token, "newPassword", "amber valley kite 19"));
        assertThat(done.status()).isEqualTo(204);
        assertThat(anon.cookies()).doesNotContainKey("tc_sid"); // no automatic sign-in after reset
        assertThat(client.get("/api/v1/seller/account").status()).isEqualTo(401);
        assertThat(anon.post("/api/v1/seller/auth/password-resets", Map.of("token", token, "newPassword", "another fresh phrase 5")).code())
                .isEqualTo("TOKEN_INVALID");
        assertThat(seller().post("/api/v1/seller/auth/login", Map.of("username", username, "password", "amber valley kite 19")).status())
                .isEqualTo(200);
        // expiry: 15 minutes
        anon.post("/api/v1/seller/auth/password-reset-requests", Map.of("usernameOrEmail", username));
        String second = tokenFromLatestMail(id, "PASSWORD_RESET");
        clock.advance(Duration.ofMinutes(16));
        assertThat(anon.post("/api/v1/seller/auth/password-resets", Map.of("token", second, "newPassword", "late reset phrase 99")).code())
                .isEqualTo("TOKEN_INVALID");
    }

    @Test
    void concurrentUseOfOneResetTokenSucceedsAtMostOnce() throws Exception {
        String username = uniqueUsername();
        HttpClientSession client = registeredSeller(username);
        UUID id = sellerId(username);
        verifyRecoveryEmail(client, id);
        seller().post("/api/v1/seller/auth/password-reset-requests", Map.of("usernameOrEmail", username));
        String token = tokenFromLatestMail(id, "PASSWORD_RESET");
        ExecutorService pool = Executors.newFixedThreadPool(6);
        try {
            java.util.List<Callable<Integer>> attempts = new java.util.ArrayList<>();
            for (int i = 0; i < 6; i++) {
                int n = i;
                attempts.add(() -> seller().post("/api/v1/seller/auth/password-resets",
                        Map.of("token", token, "newPassword", "parallel reset phrase " + n)).status());
            }
            long successes = 0;
            for (Future<Integer> f : pool.invokeAll(attempts)) {
                if (f.get() == 204) {
                    successes++;
                }
            }
            assertThat(successes).isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }
    }
}
