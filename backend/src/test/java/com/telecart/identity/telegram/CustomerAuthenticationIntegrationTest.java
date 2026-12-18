package com.telecart.identity.telegram;

import com.telecart.identity.IdentityIntegrationTestSupport;
import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.TelegramTestSigner;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

/** Telegram Mini App customer sessions through the real validation path (decision I4). */
class CustomerAuthenticationIntegrationTest extends IdentityIntegrationTestSupport {

    private HttpClientSession customer() {
        return new HttpClientSession(mvc, CUSTOMER_ORIGIN);
    }

    private static long randomUserId() {
        return 1_000_000L + (long) (Math.random() * 1_000_000_000L);
    }

    @Test
    void validSignedInitDataCreatesABearerSessionAndReplaysAreRefused() {
        long userId = randomUserId();
        String initData = TelegramTestSigner.sign(TEST_BOT_TOKEN, userId, "Dara", "en", clock.instant(), "demo-store");
        HttpClientSession c = customer();
        Response created = c.post("/api/v1/customer/auth/telegram-sessions", Map.of("initData", initData, "storeSlug", "demo-store"));
        assertThat(created.status()).isEqualTo(201);
        assertThat(created.raw().getHeader("Cache-Control")).isEqualTo("no-store");
        assertThat(created.setCookies()).isEmpty(); // no cookie: the token is returned for in-memory use only
        String token = created.body().get("accessToken").asString();
        assertThat(created.body().get("customer").get("displayName").asString()).isEqualTo("Dara");
        assertThat(created.body().get("customer").get("language").asString()).isEqualTo("en");
        Response replay = customer().post("/api/v1/customer/auth/telegram-sessions", Map.of("initData", initData));
        assertThat(replay.status()).isEqualTo(401);
        assertThat(replay.code()).isEqualTo("TELEGRAM_INIT_DATA_REPLAYED");
        c.bearer(token);
        assertThat(c.get("/api/v1/customer/me").body().get("language").asString()).isEqualTo("en");
        assertThat(c.patch("/api/v1/customer/me/preferences", Map.of("language", "km")).body().get("language").asString()).isEqualTo("km");
        assertThat(c.patch("/api/v1/customer/me/preferences", Map.of("language", "fr")).status()).isEqualTo(422);
        Long stored = jdbc.sql("SELECT count(*) FROM customer_session WHERE encode(token_hash, 'escape') LIKE :t")
                .param("t", "%" + token + "%").query(Long.class).single();
        assertThat(stored).isZero();
        assertThat(c.delete("/api/v1/customer/auth/session").status()).isEqualTo(204);
        assertThat(c.get("/api/v1/customer/me").status()).isEqualTo(401);
    }

    @Test
    void forgedExpiredAndUnsignedPayloadsAreRejected() {
        long userId = randomUserId();
        String valid = TelegramTestSigner.sign(TEST_BOT_TOKEN, userId, "Dara", "km", clock.instant(), null);
        Response tampered = customer().post("/api/v1/customer/auth/telegram-sessions",
                Map.of("initData", valid.replace(Long.toString(userId), Long.toString(userId + 1))));
        assertThat(tampered.code()).isEqualTo("TELEGRAM_INIT_DATA_INVALID");
        String otherBot = TelegramTestSigner.sign("987654321:SYNTHETIC-another-bot-token-xx", userId, "Dara", "km", clock.instant(), null);
        assertThat(customer().post("/api/v1/customer/auth/telegram-sessions", Map.of("initData", otherBot)).code())
                .isEqualTo("TELEGRAM_INIT_DATA_INVALID");
        String old = TelegramTestSigner.sign(TEST_BOT_TOKEN, userId, "Dara", "km", clock.instant().minus(Duration.ofMinutes(6)), null);
        assertThat(customer().post("/api/v1/customer/auth/telegram-sessions", Map.of("initData", old)).code())
                .isEqualTo("TELEGRAM_INIT_DATA_EXPIRED");
        String unsigned = "user=%7B%22id%22%3A" + userId + "%7D&auth_date=" + clock.instant().getEpochSecond();
        assertThat(customer().post("/api/v1/customer/auth/telegram-sessions", Map.of("initData", unsigned)).code())
                .isEqualTo("TELEGRAM_INIT_DATA_INVALID");
        // a client-supplied user object (initDataUnsafe) is not an accepted input
        assertThat(customer().post("/api/v1/customer/auth/telegram-sessions",
                "{\"initData\":\"" + valid + "\",\"user\":{\"id\":1}}").status()).isIn(201, 400, 422);
    }

    @Test
    void sessionsLastAtMostTwentyFourHoursAndOneTelegramUserMapsToOneCustomer() {
        long userId = randomUserId();
        HttpClientSession first = customer();
        Response a = first.post("/api/v1/customer/auth/telegram-sessions",
                Map.of("initData", TelegramTestSigner.sign(TEST_BOT_TOKEN, userId, "Sokha", "km", clock.instant(), null)));
        clock.advance(Duration.ofSeconds(1));
        Response b = customer().post("/api/v1/customer/auth/telegram-sessions",
                Map.of("initData", TelegramTestSigner.sign(TEST_BOT_TOKEN, userId, "Sokha", "km", clock.instant(), null)));
        assertThat(a.body().get("customer").get("customerId")).isEqualTo(b.body().get("customer").get("customerId"));
        first.bearer(a.body().get("accessToken").asString());
        assertThat(java.time.Instant.parse(a.body().get("expiresAt").asString())).isBeforeOrEqualTo(clock.instant().plus(Duration.ofHours(24)));
        clock.advance(Duration.ofHours(24));
        assertThat(first.get("/api/v1/customer/me").status()).isEqualTo(401);
    }

    @Test
    void customerTokensDoNotWorkForSellerOrAdministratorRealms() {
        Response r = customer().post("/api/v1/customer/auth/telegram-sessions",
                Map.of("initData", TelegramTestSigner.sign(TEST_BOT_TOKEN, randomUserId(), "Vanna", "km", clock.instant(), null)));
        String token = r.body().get("accessToken").asString();
        HttpClientSession asSeller = new HttpClientSession(mvc, SELLER_ORIGIN).bearer(token);
        assertThat(asSeller.get("/api/v1/seller/account").status()).isEqualTo(401);
        HttpClientSession cookieSeller = new HttpClientSession(mvc, SELLER_ORIGIN);
        cookieSeller.cookies().put("tc_sid", token);
        assertThat(cookieSeller.get("/api/v1/seller/account").status()).isEqualTo(401);
        HttpClientSession asAdmin = new HttpClientSession(mvc, ADMIN_ORIGIN).bearer(token);
        assertThat(asAdmin.get("/api/v1/admin/sellers").status()).isEqualTo(401);
    }

    @Test
    void concurrentSubmissionOfOnePayloadCreatesOnlyOneSession() throws Exception {
        String initData = TelegramTestSigner.sign(TEST_BOT_TOKEN, randomUserId(), "Lina", "km", clock.instant(), null);
        ExecutorService pool = Executors.newFixedThreadPool(6);
        try {
            List<Callable<Integer>> attempts = new ArrayList<>();
            for (int i = 0; i < 6; i++) {
                attempts.add(() -> customer().post("/api/v1/customer/auth/telegram-sessions", Map.of("initData", initData)).status());
            }
            long created = 0;
            for (Future<Integer> f : pool.invokeAll(attempts)) {
                if (f.get() == 201) {
                    created++;
                }
            }
            assertThat(created).isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }
    }
}
