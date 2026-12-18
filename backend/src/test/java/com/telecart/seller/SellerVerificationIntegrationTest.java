package com.telecart.seller;

import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im2TestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** FR-ONB-001 to FR-ONB-006, FR-NOTIF-002/003, SM-01, IR-TG-006 (IM2 seller onboarding and Telegram linking). */
class SellerVerificationIntegrationTest extends Im2TestSupport {

    @Test
    void telegramVerificationUsesTheIdentityFromTheWebhookAndLinksAreSingleUse() {
        Seller seller = sellerWithTelegram();
        Response account = seller.client().get("/api/v1/seller/account");
        assertThat(account.body().get("telegramVerified").asBoolean()).isTrue();
        assertThat(account.body().get("verification").asString()).isEqualTo("NOT_SUBMITTED");
        Long stored = jdbc.sql("SELECT telegram_user_id FROM seller_verification WHERE seller_id = :s").param("s", seller.id())
                .query(Long.class).single();
        assertThat(stored).isEqualTo(seller.telegramUserId());

        // The same link cannot be used twice; the token is stored only as a digest.
        Response link = seller.client().post("/api/v1/seller/verification/telegram-links", null);
        String url = link.body().get("url").asString();
        assertThat(url).startsWith("https://t.me/telecart_test_bot?start=v_");
        String token = url.substring(url.indexOf("start=v_") + 8);
        assertThat(jdbc.sql("SELECT count(*) FROM one_time_token WHERE token_hash = :t").param("t", token.getBytes())
                .query(Integer.class).single()).isZero();
        completeDeepLink(url, seller.telegramUserId());
        long other = newTelegramUser();
        completeDeepLink(url, other);
        assertThat(jdbc.sql("SELECT telegram_user_id FROM seller_verification WHERE seller_id = :s").param("s", seller.id())
                .query(Long.class).single()).isEqualTo(seller.telegramUserId());
    }

    @Test
    void oneTelegramAccountCannotVerifyTwoSellersAndExpiredLinksDoNothing() {
        Seller first = sellerWithTelegram();
        String username = uniqueUsername();
        HttpClientSession second = registeredSeller(username);
        Response link = second.post("/api/v1/seller/verification/telegram-links", null);
        completeDeepLink(link.body().get("url").asString(), first.telegramUserId());
        assertThat(second.get("/api/v1/seller/account").body().get("telegramVerified").asBoolean()).isFalse();
        assertThat(jdbc.sql("SELECT count(*) FROM audit_event WHERE action = 'seller.telegram_verification' AND outcome = 'REFUSED' "
                + "AND actor_id = :s").param("s", sellerId(username)).query(Integer.class).single()).isEqualTo(1);

        Response expired = second.post("/api/v1/seller/verification/telegram-links", null);
        clock.advance(Duration.ofMinutes(11));
        completeDeepLink(expired.body().get("url").asString(), newTelegramUser());
        assertThat(second.get("/api/v1/seller/account").body().get("telegramVerified").asBoolean()).isFalse();
    }

    @Test
    void webhookRequiresTheSecretAndProcessesEachUpdateOnce() {
        Response noSecret = telegramUpdate(Map.of("update_id", nextUpdateId()), null);
        assertThat(noSecret.status()).isEqualTo(401);
        Response wrong = telegramUpdate(Map.of("update_id", nextUpdateId()), "not-the-secret-value-000000");
        assertThat(wrong.status()).isEqualTo(401);
        Response invalid = telegramUpdate(Map.of("message", Map.of()), TEST_WEBHOOK_SECRET);
        assertThat(invalid.status()).isEqualTo(422);

        String username = uniqueUsername();
        HttpClientSession client = registeredSeller(username);
        String url = client.post("/api/v1/seller/verification/telegram-links", null).body().get("url").asString();
        long user = newTelegramUser();
        long updateId = nextUpdateId();
        Map<String, Object> update = startMessage(updateId, user, user, "private", "/start " + url.substring(url.indexOf("start=") + 6));
        assertThat(telegramUpdate(update, TEST_WEBHOOK_SECRET).status()).isEqualTo(204);
        assertThat(telegramUpdate(update, TEST_WEBHOOK_SECRET).status()).isEqualTo(204);
        assertThat(jdbc.sql("SELECT outcome FROM telegram_update_receipt WHERE update_id = :u").param("u", updateId)
                .query(String.class).single()).isEqualTo("PROCESSED");
        assertThat(jdbc.sql("SELECT count(*) FROM outbox_event WHERE event_type = 'telegram.message.requested' AND aggregate_id = :s")
                .param("s", sellerId(username)).query(Integer.class).single()).isEqualTo(1);
    }

    @Test
    void groupChatsCannotCompleteALink() {
        String username = uniqueUsername();
        HttpClientSession client = registeredSeller(username);
        String url = client.post("/api/v1/seller/verification/telegram-links", null).body().get("url").asString();
        long user = newTelegramUser();
        telegramUpdate(startMessage(nextUpdateId(), user, -100123L, "group", "/start " + url.substring(url.indexOf("start=") + 6)),
                TEST_WEBHOOK_SECRET);
        assertThat(client.get("/api/v1/seller/account").body().get("telegramVerified").asBoolean()).isFalse();
    }

    @Test
    void botLinkRequiresTheVerifiedTelegramAccountAndOneSellerPerChat() {
        String username = uniqueUsername();
        HttpClientSession unverified = registeredSeller(username);
        assertThat(unverified.post("/api/v1/seller/telegram-link/tokens", null).code()).isEqualTo("VERIFICATION_INCOMPLETE");

        Seller seller = sellerWithTelegram();
        String url = seller.client().post("/api/v1/seller/telegram-link/tokens", null).body().get("url").asString();
        assertThat(url).contains("start=b_");
        completeDeepLink(url, newTelegramUser()); // a different Telegram account
        assertThat(seller.client().get("/api/v1/seller/telegram-link").body().get("linked").asBoolean()).isFalse();

        url = seller.client().post("/api/v1/seller/telegram-link/tokens", null).body().get("url").asString();
        completeDeepLink(url, seller.telegramUserId());
        assertThat(seller.client().get("/api/v1/seller/telegram-link").body().get("linked").asBoolean()).isTrue();

        // Blocking the bot marks the link BLOCKED; unlinking is idempotent.
        telegramUpdate(Map.of("update_id", nextUpdateId(), "my_chat_member", Map.of("chat", Map.of("id", seller.telegramUserId(), "type", "private"),
                "new_chat_member", Map.of("status", "kicked"))), TEST_WEBHOOK_SECRET);
        assertThat(seller.client().get("/api/v1/seller/telegram-link").body().get("linked").asBoolean()).isFalse();
        assertThat(jdbc.sql("SELECT status FROM bot_link WHERE seller_id = :s").param("s", seller.id()).query(String.class).single())
                .isEqualTo("BLOCKED");
        assertThat(seller.client().delete("/api/v1/seller/telegram-link").status()).isEqualTo(204);
    }

    @Test
    void phoneVerificationLimitsAttemptsAndNeverReturnsTheCode() {
        Seller seller = sellerWithTelegram();
        assertThat(seller.client().post("/api/v1/seller/verification/phone-challenges", Map.of("phoneE164", "12345", "method", "SMS")).status())
                .isEqualTo(422);
        String phone = uniquePhone();
        Response started = seller.client().post("/api/v1/seller/verification/phone-challenges", Map.of("phoneE164", phone, "method", "SMS"));
        assertThat(started.status()).isEqualTo(200);
        assertThat(started.body().toString()).doesNotContain(phones.lastCode.get(phone));
        String challenge = started.body().get("challengeId").asString();
        String correct = phones.lastCode.get(phone);
        String wrongCode = correct.equals("000000") ? "111111" : "000000";
        for (int i = 0; i < 5; i++) {
            assertThat(seller.client().post("/api/v1/seller/verification/phone-challenges/" + challenge + "/confirmation",
                    Map.of("code", wrongCode)).code()).isIn("TOKEN_INVALID", "RATE_LIMITED");
        }
        // After five attempts the challenge is spent, even with the right code.
        Response late = seller.client().post("/api/v1/seller/verification/phone-challenges/" + challenge + "/confirmation",
                Map.of("code", correct));
        assertThat(late.status()).isIn(422, 429);
        assertThat(seller.client().get("/api/v1/seller/account").body().get("phoneVerified").asBoolean()).isFalse();
        assertThat(jdbc.sql("SELECT count(*) FROM audit_event WHERE CAST(details AS text) LIKE :c").param("c", "%" + correct + "%")
                .query(Integer.class).single()).isZero();

        // Code requests are limited to 3 per 15 minutes (FR-ONB-001).
        jdbc.sql("DELETE FROM auth_throttle").update();
        for (int i = 0; i < 3; i++) {
            assertThat(seller.client().post("/api/v1/seller/verification/phone-challenges", Map.of("phoneE164", phone, "method", "SMS")).status()).isEqualTo(200);
        }
        assertThat(seller.client().post("/api/v1/seller/verification/phone-challenges", Map.of("phoneE164", phone, "method", "SMS")).status()).isEqualTo(429);
    }

    @Test
    void submissionNeedsBothVerificationsAndApprovalNeedsAnAdministratorWithFreshMfa() {
        Seller seller = sellerWithTelegram();
        assertThat(submit(seller).code()).isEqualTo("VERIFICATION_INCOMPLETE");
        verifyPhone(seller, uniquePhone());
        Response submitted = submit(seller);
        assertThat(submitted.status()).isEqualTo(201);
        assertThat(submitted.body().get("verification").asString()).isEqualTo("PENDING_REVIEW");
        assertThat(submit(seller).code()).isEqualTo("INVALID_STATE_TRANSITION");
        // A seller cannot change verified elements while under review.
        assertThat(seller.client().post("/api/v1/seller/verification/telegram-links", null).code()).isEqualTo("INVALID_STATE_TRANSITION");

        // Sellers cannot reach administrator review endpoints.
        assertThat(seller.client().get("/api/v1/admin/verification-submissions").status()).isIn(401, 403);

        Admin admin = enrolledAdmin();
        Response queue = admin.client().get("/api/v1/admin/verification-submissions");
        assertThat(queue.status()).isEqualTo(200);
        UUID submission = jdbc.sql("SELECT id FROM seller_verification WHERE seller_id = :s").param("s", seller.id()).query(UUID.class).single();
        assertThat(queue.body().get("items").toString()).contains(submission.toString());

        Response noReason = admin.client().send(HttpMethod.POST, "/api/v1/admin/verification-submissions/" + submission + "/decision",
                Map.of("decision", "REJECT"), Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(noReason.status()).isEqualTo(422);
        // A3: a whitespace-only note is no reason; approval never needs one (below).
        Response blankReason = admin.client().send(HttpMethod.POST, "/api/v1/admin/verification-submissions/" + submission + "/decision",
                Map.of("decision", "REJECT", "note", "   "), Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(blankReason.status()).isEqualTo(422);
        assertThat(blankReason.body().get("errors").toString()).contains("REASON_REQUIRED");
        // A2: the review shows how the phone was verified, with the number masked.
        Response detail = admin.client().get("/api/v1/admin/verification-submissions/" + submission);
        assertThat(detail.body().get("phoneMethod").asString()).isEqualTo("TELEGRAM_CONTACT");
        assertThat(detail.body().get("phoneMasked").asString()).contains("•");

        clock.advance(Duration.ofMinutes(6)); // MFA step-up is 5 minutes (RD-J05)
        Response stale = admin.client().send(HttpMethod.POST, "/api/v1/admin/verification-submissions/" + submission + "/decision",
                Map.of("decision", "APPROVE"), Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(stale.code()).isEqualTo("MFA_STEP_UP_REQUIRED");
        admin.client().post("/api/v1/admin/auth/mfa-verification", Map.of("code", totp.codeAt(admin.secret(), clock.instant())));

        Response rejected = admin.client().send(HttpMethod.POST, "/api/v1/admin/verification-submissions/" + submission + "/decision",
                Map.of("decision", "REJECT", "note", "The phone number belongs to someone else."),
                Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(rejected.status()).isEqualTo(200);
        assertThat(rejected.body().get("status").asString()).isEqualTo("REJECTED");
        Response account = seller.client().get("/api/v1/seller/account");
        assertThat(account.body().get("rejectionReason").asString()).contains("someone else");

        // Resubmission after rejection, then approval.
        assertThat(submit(seller).status()).isEqualTo(201);
        String key = UUID.randomUUID().toString();
        Response approved = admin.client().send(HttpMethod.POST, "/api/v1/admin/verification-submissions/" + submission + "/decision",
                Map.of("decision", "APPROVE"), Map.of("Idempotency-Key", key));
        assertThat(approved.body().get("status").asString()).isEqualTo("APPROVED");
        Response replay = admin.client().send(HttpMethod.POST, "/api/v1/admin/verification-submissions/" + submission + "/decision",
                Map.of("decision", "APPROVE"), Map.of("Idempotency-Key", key));
        assertThat(replay.status()).isEqualTo(200);
        assertThat(replay.raw().getHeader("Idempotency-Replayed")).isEqualTo("true");
        assertThat(jdbc.sql("SELECT count(*) FROM verification_decision WHERE seller_id = :s").param("s", seller.id())
                .query(Integer.class).single()).isEqualTo(4);
        assertThat(jdbc.sql("SELECT count(*) FROM audit_event WHERE action = 'seller.verification_approved' AND target_id = :t")
                .param("t", submission.toString()).query(Integer.class).single()).isEqualTo(1);
    }
}
