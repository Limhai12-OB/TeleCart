package com.telecart.telegram;

import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im2TestSupport;
import com.telecart.support.TelegramTestSigner;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.test.context.TestPropertySource;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * PROMPT-014B batch L: the isolated test bot answers only enrolled test participants (Telegram
 * accounts that sign in to or are verified for a seller account) and limits webhook requests.
 */
@TestPropertySource(properties = {"telecart.telegram.known-sellers-only=true", "telecart.telegram.webhook-max-per-minute=40"})
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class TelegramTestBotModeIntegrationTest extends Im2TestSupport {

    private String outcome(long updateId) {
        return jdbc.sql("SELECT outcome FROM telegram_update_receipt WHERE update_id = :u").param("u", updateId).query(String.class).single();
    }

    private long messagesTo(long chatId) {
        return jdbc.sql("SELECT count(*) FROM outbox_event WHERE event_type = 'telegram.message.requested' AND payload ->> 'chatId' = :c")
                .param("c", Long.toString(chatId)).query(Long.class).single();
    }

    @Test
    @Order(1)
    void accountsThatAreNotEnrolledGetNoAnswerAndEnrolledSellersDo() {
        long stranger = newTelegramUser();
        long id = nextUpdateId();
        assertThat(telegramUpdate(startMessage(id, stranger, stranger, "private", "/start hello"), TEST_WEBHOOK_SECRET).status())
                .isEqualTo(204);
        assertThat(outcome(id)).isEqualTo("IGNORED");
        assertThat(messagesTo(stranger)).isZero();
        assertThat(shareContact(stranger, stranger, "85512345678", false).status()).isEqualTo(204);
        assertThat(messagesTo(stranger)).isZero();

        long enrolled = newTelegramUser();
        HttpClientSession app = new HttpClientSession(mvc, SELLER_ORIGIN);
        String ticket = app.post("/api/v1/seller/telegram-auth/sessions",
                        Map.of("initData", TelegramTestSigner.sign(TEST_BOT_TOKEN, enrolled, "Dara", "en", clock.instant(), null)))
                .body().get("enrolmentTicket").asString();
        assertThat(app.post("/api/v1/seller/telegram-auth/registrations",
                Map.of("enrolmentTicket", ticket, "acceptedTermsVersion", "provisional-2026-12")).status()).isEqualTo(201);
        long next = nextUpdateId();
        telegramUpdate(startMessage(next, enrolled, enrolled, "private", "/start"), TEST_WEBHOOK_SECRET);
        assertThat(outcome(next)).isEqualTo("PROCESSED");
        assertThat(messagesTo(enrolled)).isEqualTo(1);
    }

    @Test
    @Order(2)
    void webhookRequestsAboveTheLimitAreRefusedWithoutProcessing() {
        int refused = 0;
        for (int i = 0; i < 45; i++) {
            Response r = telegramUpdate(Map.of("update_id", nextUpdateId()), "wrong-secret-0000000000");
            if (r.status() == 429) {
                refused++;
            } else {
                assertThat(r.status()).isEqualTo(401);
            }
        }
        assertThat(refused).isGreaterThan(0);
        Response limited = telegramUpdate(startMessage(nextUpdateId(), 1, 1, "private", "/start"), TEST_WEBHOOK_SECRET);
        assertThat(limited.status()).isEqualTo(429);
    }
}
