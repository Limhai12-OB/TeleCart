package com.telecart.identity.seller;

import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im2TestSupport;
import com.telecart.support.TelegramTestSigner;
import com.telecart.telegram.SecurityNoticeRelay;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * PROMPT-014B batch B: Seller Mini App account security. Security notices reach only authorized,
 * verified destinations (owner decision Q-B6, RD-N06); password confirmation works from a Mini App
 * session and gates payment-detail changes (FR-AUTH-025, PAC-AUTH-017); the account view carries the
 * verification state. All Telegram data is synthetic.
 */
class SellerAppAccountSecurityIntegrationTest extends Im2TestSupport {

    private static final String TERMS = "provisional-2026-12";

    @Autowired
    private SecurityNoticeRelay relay;

    private HttpClientSession app() {
        return new HttpClientSession(mvc, SELLER_ORIGIN);
    }

    private String ticket(long telegramUser) {
        Response r = app().post("/api/v1/seller/telegram-auth/sessions",
                Map.of("initData", TelegramTestSigner.sign(TEST_BOT_TOKEN, telegramUser, "Dara", "en", clock.instant(), null)));
        return r.body().get("enrolmentTicket").asString();
    }

    private HttpClientSession telegramSeller(long telegramUser) {
        Response r = app().post("/api/v1/seller/telegram-auth/registrations",
                Map.of("enrolmentTicket", ticket(telegramUser), "acceptedTermsVersion", TERMS));
        assertThat(r.status()).as(r.body().toString()).isEqualTo(201);
        return app().bearer(r.body().get("accessToken").asString());
    }

    private long botMessages(long chatId, String key) {
        return jdbc.sql("SELECT count(*) FROM outbox_event WHERE event_type = 'telegram.message.requested' "
                        + "AND payload ->> 'chatId' = :c AND payload ->> 'key' = :k")
                .param("c", Long.toString(chatId)).param("k", key).query(Long.class).single();
    }

    private long botMessagesWithKey(String key) {
        return jdbc.sql("SELECT count(*) FROM outbox_event WHERE event_type = 'telegram.message.requested' AND payload ->> 'key' = :k")
                .param("k", key).query(Long.class).single();
    }

    private long notices(UUID sellerId, String template) {
        return jdbc.sql("SELECT count(*) FROM outbox_event WHERE event_type = 'identity.security_notice.requested' "
                        + "AND payload ->> 'sellerId' = :s AND payload ->> 'template' = :t")
                .param("s", sellerId.toString()).param("t", template).query(Long.class).single();
    }

    @Test
    void aLinkNoticeGoesToTheVerifiedNotificationChatNeverToTheNewSignInAccountAndOnlyOnce() {
        Seller seller = sellerWithTelegram();
        verifyRecoveryEmail(seller.client(), seller.id());
        String url = seller.client().post("/api/v1/seller/telegram-link/tokens", null).body().get("url").asString();
        completeDeepLink(url, seller.telegramUserId());
        assertThat(seller.client().get("/api/v1/seller/telegram-link").body().get("linked").asBoolean()).isTrue();

        long signInAccount = newTelegramUser();
        Response linked = app().post("/api/v1/seller/telegram-auth/account-links",
                Map.of("enrolmentTicket", ticket(signInAccount), "username", seller.username(), "password", STRONG_PASSWORD));
        assertThat(linked.status()).as(linked.body().toString()).isEqualTo(201);
        assertThat(notices(seller.id(), "TELEGRAM_SIGN_IN_LINKED")).isEqualTo(1);

        relay.relay();
        relay.relay(); // a second pass (or a retried worker) never sends the notice again
        assertThat(botMessages(seller.telegramUserId(), "SECURITY_TELEGRAM_SIGN_IN_LINKED")).isEqualTo(1);
        assertThat(botMessages(signInAccount, "SECURITY_TELEGRAM_SIGN_IN_LINKED")).isZero();
        // The verified email still receives its notice as before.
        assertThat(latestMail(seller.id(), "TELEGRAM_SIGN_IN_LINKED").get("to").asString()).endsWith("@example.test");
    }

    @Test
    void aTelegramFirstSellerWithoutAnyDestinationGetsNoMessageAndTheOutcomeIsRecorded() {
        long tg = newTelegramUser();
        HttpClientSession client = telegramSeller(tg);
        UUID seller = UUID.fromString(client.get("/api/v1/seller/account/identity").body().get("sellerId").asString());
        String username = uniqueUsername();
        Response enrolled = client.post("/api/v1/seller/account/password-enrolment", Map.of("username", username, "password", STRONG_PASSWORD));
        assertThat(enrolled.status()).as(enrolled.body().toString()).isEqualTo(200);
        assertThat(notices(seller, "PASSWORD_SET")).isEqualTo(1);

        long before = botMessagesWithKey("SECURITY_PASSWORD_SET");
        relay.relay();
        assertThat(botMessagesWithKey("SECURITY_PASSWORD_SET")).isEqualTo(before);
        assertThat(jdbc.sql("SELECT count(*) FROM audit_event WHERE action = 'telegram.security_notice' AND target_id = :s "
                        + "AND outcome = 'REFUSED' AND reason = 'NO_NOTIFICATION_DESTINATION'")
                .param("s", seller.toString()).query(Long.class).single()).isEqualTo(1);
        // No email without a verified address; no notice text contains a password.
        assertThat(jdbc.sql("SELECT count(*) FROM outbox_event WHERE aggregate_id = :s AND CAST(payload AS text) LIKE :p")
                .param("s", seller).param("p", "%" + STRONG_PASSWORD + "%").query(Long.class).single()).isZero();
    }

    @Test
    void paymentDetailsFromTheSellerAppNeedThePasswordAndASellerWithoutOneIsToldToSetIt() {
        long tg = newTelegramUser();
        HttpClientSession client = telegramSeller(tg);
        Response created = createStore(client, "App Pay Shop", uniqueSlug(), "USD");
        assertThat(created.status()).as(created.body().toString()).isEqualTo(201);
        String store = created.body().get("storeId").asString();
        String path = "/api/v1/seller/stores/" + store + "/payment-settings/methods/BANK_TRANSFER";
        Map<String, Object> details = Map.of("enabled", true, "accountName", "SOK DARA", "bankName", "Synthetic Bank",
                "accountNumber", "000 111 222 333");

        Response refused = client.send(HttpMethod.PUT, path, details, Map.of("If-Match", "\"0\""));
        assertThat(refused.code()).isEqualTo("REAUTHENTICATION_REQUIRED");
        assertThat(client.post("/api/v1/seller/auth/reauthentication", Map.of("password", STRONG_PASSWORD)).code())
                .isEqualTo("PASSWORD_NOT_SET");

        assertThat(client.post("/api/v1/seller/account/password-enrolment", Map.of("username", uniqueUsername(), "password", STRONG_PASSWORD))
                .status()).isEqualTo(200);
        clock.advance(Duration.ofMinutes(11)); // outside the recent-authentication window, inside the idle time
        assertThat(client.send(HttpMethod.PUT, path, details, Map.of("If-Match", "\"0\"")).code()).isEqualTo("REAUTHENTICATION_REQUIRED");
        assertThat(client.post("/api/v1/seller/auth/reauthentication", Map.of("password", "not the password 1234")).code())
                .isEqualTo("AUTHENTICATION_FAILED");
        assertThat(client.post("/api/v1/seller/auth/reauthentication", Map.of("password", STRONG_PASSWORD)).status()).isEqualTo(200);
        Response saved = client.send(HttpMethod.PUT, path, details, Map.of("If-Match", "\"0\""));
        assertThat(saved.status()).as(saved.body().toString()).isEqualTo(200);
        // Ownership review still applies (RD-J08): saving details never makes the method available.
        assertThat(saved.body().toString()).contains("PENDING_REVIEW").doesNotContain("111222333");
    }

    @Test
    void theAccountViewShowsVerificationStateWithoutIdentifiersOrPhoneNumbers() {
        long tg = newTelegramUser();
        HttpClientSession client = telegramSeller(tg);
        Response identity = client.get("/api/v1/seller/account/identity");
        assertThat(identity.status()).isEqualTo(200);
        assertThat(identity.body().get("verificationStatus").asString()).isEqualTo("NOT_SUBMITTED");
        assertThat(identity.body().get("telegramVerified").asBoolean()).isTrue();
        assertThat(identity.body().get("phoneVerified").asBoolean()).isFalse();
        assertThat(identity.body().toString()).doesNotContain(Long.toString(tg));
    }
}
