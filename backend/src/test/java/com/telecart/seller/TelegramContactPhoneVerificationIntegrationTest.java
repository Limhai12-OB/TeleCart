package com.telecart.seller;

import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im2TestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import static org.assertj.core.api.Assertions.assertThat;

/** RD-K01: phone verification by sharing the Telegram contact of the verified account (FR-ONB-001). */
class TelegramContactPhoneVerificationIntegrationTest extends Im2TestSupport {

    private String start(Seller seller, String phone) {
        Response r = seller.client().post("/api/v1/seller/verification/phone-challenges", Map.of("phoneE164", phone));
        assertThat(r.status()).isEqualTo(200);
        assertThat(r.body().get("method").asString()).isEqualTo("TELEGRAM_CONTACT");
        String link = r.body().get("telegramLink").asString();
        assertThat(link).startsWith("https://t.me/telecart_test_bot?start=p_");
        return link.substring(link.indexOf("start=") + 6);
    }

    private boolean phoneVerified(Seller seller) {
        return seller.client().get("/api/v1/seller/account").body().get("phoneVerified").asBoolean();
    }

    @Test
    void theVerifiedTelegramAccountSharesItsOwnNumberAndOnlyThatVerifies() {
        Seller seller = sellerWithTelegram();
        String phone = uniquePhone();
        String payload = start(seller, phone);
        // Entering the number alone verifies nothing.
        assertThat(phoneVerified(seller)).isFalse();
        // The bot answers /start with the share-contact keyboard.
        telegramUpdate(startMessage(nextUpdateId(), seller.telegramUserId(), seller.telegramUserId(), "private", "/start " + payload),
                TEST_WEBHOOK_SECRET);
        assertThat(jdbc.sql("SELECT count(*) FROM outbox_event WHERE event_type = 'telegram.message.requested' "
                + "AND payload ->> 'key' = 'PHONE_SHARE_PROMPT' AND payload ->> 'keyboard' = 'REQUEST_CONTACT' AND payload ->> 'chatId' = :c")
                .param("c", String.valueOf(seller.telegramUserId())).query(Integer.class).single()).isEqualTo(1);

        // Refused: another person's contact, a contact without user id, a forwarded contact, a different number,
        // a contact from a different Telegram account.
        shareContact(seller.telegramUserId(), newTelegramUser(), phone.substring(1), false);
        shareContact(seller.telegramUserId(), null, phone.substring(1), false);
        shareContact(seller.telegramUserId(), seller.telegramUserId(), phone.substring(1), true);
        long stranger = newTelegramUser();
        shareContact(stranger, stranger, phone.substring(1), false);
        assertThat(phoneVerified(seller)).isFalse();
        assertThat(jdbc.sql("SELECT count(*) FROM audit_event WHERE action = 'seller.phone_verification' AND outcome = 'REFUSED' "
                + "AND actor_id = :s").param("s", seller.id()).query(Integer.class).single()).isEqualTo(3);

        Response ok = shareContact(seller.telegramUserId(), seller.telegramUserId(), phone.substring(1), false);
        assertThat(ok.status()).isEqualTo(204);
        assertThat(phoneVerified(seller)).isTrue();
        assertThat(jdbc.sql("SELECT phone_method FROM seller_verification WHERE seller_id = :s").param("s", seller.id())
                .query(String.class).single()).isEqualTo("TELEGRAM_CONTACT");
        // The code-confirmation operation cannot be used for a Telegram contact challenge.
        UUID challenge = jdbc.sql("SELECT id FROM phone_verification_challenge WHERE seller_id = :s").param("s", seller.id())
                .query(UUID.class).single();
        assertThat(seller.client().post("/api/v1/seller/verification/phone-challenges/" + challenge + "/confirmation",
                Map.of("code", "000000")).code()).isEqualTo("TOKEN_INVALID");
    }

    @Test
    void aDifferentNumberExpiryAndReplayDoNotVerify() {
        Seller seller = sellerWithTelegram();
        String phone = uniquePhone();
        start(seller, phone);
        shareContact(seller.telegramUserId(), seller.telegramUserId(), "85599999999", false);
        assertThat(phoneVerified(seller)).isFalse();

        clock.advance(Duration.ofMinutes(11));
        shareContact(seller.telegramUserId(), seller.telegramUserId(), phone.substring(1), false);
        assertThat(phoneVerified(seller)).isFalse();

        // An expired deep link no longer shows the share button.
        jdbc.sql("DELETE FROM auth_throttle").update();
        String payload = start(seller, phone);
        clock.advance(Duration.ofMinutes(11));
        telegramUpdate(startMessage(nextUpdateId(), seller.telegramUserId(), seller.telegramUserId(), "private", "/start " + payload),
                TEST_WEBHOOK_SECRET);
        assertThat(jdbc.sql("SELECT payload ->> 'key' FROM outbox_event WHERE event_type = 'telegram.message.requested' "
                + "AND payload ->> 'chatId' = :c ORDER BY occurred_at DESC, id DESC LIMIT 1")
                .param("c", String.valueOf(seller.telegramUserId())).query(String.class).single()).isEqualTo("LINK_INVALID");
    }

    @Test
    void concurrentContactsConsumeTheChallengeOnceAndALaterContactChangesNothing() throws Exception {
        Seller seller = sellerWithTelegram();
        String phone = uniquePhone();
        start(seller, phone);
        ExecutorService pool = Executors.newFixedThreadPool(4);
        List<Callable<Integer>> sends = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            sends.add(() -> shareContact(seller.telegramUserId(), seller.telegramUserId(), phone.substring(1), false).status());
        }
        for (var f : pool.invokeAll(sends)) {
            assertThat(f.get()).isEqualTo(204);
        }
        pool.shutdown();
        assertThat(phoneVerified(seller)).isTrue();
        assertThat(jdbc.sql("SELECT count(*) FROM audit_event WHERE action = 'seller.phone_verification' AND outcome = 'SUCCESS' "
                + "AND actor_id = :s").param("s", seller.id()).query(Integer.class).single()).isEqualTo(1);
    }

    @Test
    void sellersAreApprovedOnlyAfterTelegramAndPhoneAndAnAdministratorDecision() {
        Admin admin = enrolledAdmin();
        Seller seller = sellerWithTelegram();
        assertThat(submit(seller).code()).isEqualTo("VERIFICATION_INCOMPLETE");
        verifyPhone(seller, uniquePhone());
        assertThat(submit(seller).status()).isEqualTo(201);
        UUID submission = jdbc.sql("SELECT id FROM seller_verification WHERE seller_id = :s").param("s", seller.id())
                .query(UUID.class).single();
        // Phone cannot change while under review.
        assertThat(seller.client().post("/api/v1/seller/verification/phone-challenges", Map.of("phoneE164", uniquePhone())).code())
                .isEqualTo("INVALID_STATE_TRANSITION");
        Response approved = admin.client().send(HttpMethod.POST, "/api/v1/admin/verification-submissions/" + submission + "/decision",
                Map.of("decision", "APPROVE"), Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(approved.body().get("status").asString()).isEqualTo("APPROVED");
        assertThat(seller.client().get("/api/v1/seller/account").body().get("verification").asString()).isEqualTo("APPROVED");
    }
}
