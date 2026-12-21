package com.telecart.identity.seller;

import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im2TestSupport;
import com.telecart.support.TelegramTestSigner;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * PROMPT-014B batch A: FR-ONB-011 and owner decision Q-B3 (RD-N03). A seller who starts in the
 * Seller Mini App counts as Telegram-verified; nothing else is verified by it. Linking Telegram
 * sign-in never replaces a different verified identity, and a Telegram account that is already the
 * verified identity of a seller cannot create a second seller. Launch data is synthetic.
 */
class TelegramSellerVerificationIntegrationTest extends Im2TestSupport {

    private static final String TERMS = "provisional-2026-12";

    private HttpClientSession app() {
        return new HttpClientSession(mvc, SELLER_ORIGIN);
    }

    private Response start(long telegramUser) {
        return app().post("/api/v1/seller/telegram-auth/sessions",
                Map.of("initData", TelegramTestSigner.sign(TEST_BOT_TOKEN, telegramUser, "Dara", "en", clock.instant(), null)));
    }

    private String ticket(long telegramUser) {
        Response r = start(telegramUser);
        assertThat(r.body().get("state").asString()).as(r.body().toString()).isEqualTo("NOT_LINKED");
        return r.body().get("enrolmentTicket").asString();
    }

    private Response register(String ticket) {
        return app().post("/api/v1/seller/telegram-auth/registrations", Map.of("enrolmentTicket", ticket, "acceptedTermsVersion", TERMS));
    }

    private Response link(String ticket, String username) {
        return app().post("/api/v1/seller/telegram-auth/account-links",
                Map.of("enrolmentTicket", ticket, "username", username, "password", STRONG_PASSWORD));
    }

    private Map<String, Object> verification(UUID sellerId) {
        return platform(() -> jdbc.sql("SELECT status, telegram_user_id, telegram_verified_at, phone_verified_at FROM seller_verification WHERE seller_id = :s")
                .param("s", sellerId).query().singleRow());
    }

    private Map<String, Object> credentials(UUID sellerId) {
        return jdbc.sql("SELECT password_hash, credential_version, recovery_email, recovery_email_verified_at FROM seller_account WHERE id = :s")
                .param("s", sellerId).query().singleRow();
    }

    private long sellers() {
        return jdbc.sql("SELECT count(*) FROM seller_account").query(Long.class).single();
    }

    private long audits(UUID sellerId, String action, String outcome, String reason) {
        return jdbc.sql("SELECT count(*) FROM audit_event WHERE actor_id = :s AND action = :a AND outcome = :o "
                        + "AND (CAST(:r AS text) IS NULL OR reason = :r)")
                .param("s", sellerId).param("a", action).param("o", outcome).param("r", reason).query(Long.class).single();
    }

    @Test
    void aSellerWhoStartsInTelegramIsTelegramVerifiedAndNothingElse() {
        long tg = newTelegramUser();
        Response registered = register(ticket(tg));
        assertThat(registered.status()).as(registered.body().toString()).isEqualTo(201);
        UUID seller = UUID.fromString(registered.body().get("sellerId").asString());
        HttpClientSession client = app().bearer(registered.body().get("accessToken").asString());

        Map<String, Object> v = verification(seller);
        assertThat(((Number) v.get("telegram_user_id")).longValue()).isEqualTo(tg);
        assertThat(v.get("telegram_verified_at")).isNotNull();
        // Telegram verification is not phone verification, approval or publication (FR-ONB-011).
        assertThat(v.get("phone_verified_at")).isNull();
        assertThat(v.get("status")).isEqualTo("NOT_SUBMITTED");
        assertThat(audits(seller, "seller.telegram_verification", "SUCCESS", null)).isEqualTo(1);
        assertThat(client.get("/api/v1/seller/account/telegram-sign-in").body().get("verifiedTelegram").asString())
                .isEqualTo("SAME_AS_SIGN_IN");

        // Signing in again neither creates a seller nor records the verification again.
        long before = sellers();
        assertThat(start(tg).body().get("state").asString()).isEqualTo("SIGNED_IN");
        assertThat(sellers()).isEqualTo(before);
        assertThat(audits(seller, "seller.telegram_verification", "SUCCESS", null)).isEqualTo(1);
    }

    @Test
    void aSellerWhoSignedInBeforeFrOnb011IsVerifiedOnTheNextSignInAndOnlyOnce() {
        long tg = newTelegramUser();
        Response registered = register(ticket(tg));
        UUID seller = UUID.fromString(registered.body().get("sellerId").asString());
        // As before FR-ONB-011: the sign-in link exists, the verification does not.
        platform(() -> jdbc.sql("UPDATE seller_verification SET telegram_user_id = NULL, telegram_verified_at = NULL WHERE seller_id = :s")
                .param("s", seller).update());
        assertThat(verification(seller).get("telegram_verified_at")).isNull();

        assertThat(start(tg).body().get("state").asString()).isEqualTo("SIGNED_IN");
        assertThat(verification(seller).get("telegram_verified_at")).isNotNull();
        long successes = audits(seller, "seller.telegram_verification", "SUCCESS", null);
        assertThat(start(tg).body().get("state").asString()).isEqualTo("SIGNED_IN");
        assertThat(audits(seller, "seller.telegram_verification", "SUCCESS", null)).isEqualTo(successes);
        assertThat(verification(seller).get("phone_verified_at")).isNull();
    }

    @Test
    void linkingAWebsiteSellerWithoutTelegramVerificationRecordsItAndKeepsTheWebsiteAccount() {
        String username = uniqueUsername();
        HttpClientSession website = registeredSeller(username);
        UUID seller = sellerId(username);
        long tg = newTelegramUser();
        long before = sellers();
        Map<String, Object> credentials = credentials(seller);

        Response linked = link(ticket(tg), username);
        assertThat(linked.status()).as(linked.body().toString()).isEqualTo(201);
        assertThat(linked.body().get("sellerId").asString()).isEqualTo(seller.toString());
        assertThat(sellers()).isEqualTo(before);
        assertThat(((Number) verification(seller).get("telegram_user_id")).longValue()).isEqualTo(tg);
        // The website session keeps working; password, credential version and recovery email are unchanged.
        assertThat(website.get("/api/v1/seller/account").status()).isEqualTo(200);
        assertThat(credentials(seller)).isEqualTo(credentials);
    }

    @Test
    void linkingWithAnotherTelegramAccountKeepsTheVerifiedIdentityAndTheNotificationDestination() {
        Seller website = sellerWithTelegram(); // verified identity A through the bot deep link
        long other = newTelegramUser();
        Response linked = link(ticket(other), website.username());
        assertThat(linked.status()).as(linked.body().toString()).isEqualTo(201);
        HttpClientSession client = app().bearer(linked.body().get("accessToken").asString());

        Map<String, Object> v = verification(website.id());
        assertThat(((Number) v.get("telegram_user_id")).longValue()).isEqualTo(website.telegramUserId());
        assertThat(audits(website.id(), "seller.telegram_verification", "REFUSED", "VERIFIED_IDENTITY_KEPT")).isEqualTo(1);
        assertThat(client.get("/api/v1/seller/account/telegram-sign-in").body().get("verifiedTelegram").asString())
                .isEqualTo("DIFFERENT_FROM_SIGN_IN");
        // No notification destination was created for the sign-in account.
        assertThat(platform(() -> jdbc.sql("SELECT count(*) FROM bot_link WHERE seller_id = :s").param("s", website.id())
                .query(Long.class).single())).isZero();
    }

    @Test
    void aVerifiedTelegramIdentityCannotCreateASecondSellerAndItsTicketStillLinks() {
        Seller website = sellerWithTelegram();
        String ticket = ticket(website.telegramUserId());
        long before = sellers();

        Response refused = register(ticket);
        assertThat(refused.status()).isEqualTo(409);
        assertThat(refused.code()).isEqualTo("TELEGRAM_IDENTITY_HAS_ACCOUNT");
        assertThat(sellers()).isEqualTo(before);

        Response linked = link(ticket, website.username());
        assertThat(linked.status()).as(linked.body().toString()).isEqualTo(201);
        assertThat(linked.body().get("sellerId").asString()).isEqualTo(website.id().toString());
        assertThat(sellers()).isEqualTo(before);
    }

    @Test
    void registrationAndBotVerificationOfOneTelegramUserAtOnceVerifyAtMostOneSeller() throws Exception {
        for (int round = 0; round < 3; round++) {
            long tg = newTelegramUser();
            String ticket = ticket(tg);
            String username = uniqueUsername();
            HttpClientSession website = registeredSeller(username);
            String deepLink = website.post("/api/v1/seller/verification/telegram-links", null).body().get("url").asString();

            List<Callable<Integer>> tasks = List.of(() -> register(ticket).status(), () -> completeDeepLink(deepLink, tg).status());
            ExecutorService pool = Executors.newFixedThreadPool(2);
            List<Integer> statuses = new ArrayList<>();
            try {
                for (Future<Integer> f : pool.invokeAll(tasks)) {
                    statuses.add(f.get());
                }
            } finally {
                pool.shutdownNow();
            }
            assertThat(statuses).allSatisfy(s -> assertThat(s).isLessThan(500));
            long verified = platform(() -> jdbc.sql("SELECT count(*) FROM seller_verification WHERE telegram_user_id = :tg")
                    .param("tg", tg).query(Long.class).single());
            assertThat(verified).isLessThanOrEqualTo(1);
        }
    }
}
