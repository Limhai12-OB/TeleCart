package com.telecart.telegram;

import com.telecart.platform.outbox.ClaimedOutboxEvent;
import com.telecart.platform.outbox.OutboxStore;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Clock;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Sends queued bot replies with the Bot API {@code sendMessage} (TD-020 §5). Enabled only with
 * {@code telecart.telegram.delivery-enabled=true} and a bot token. A 403 from Telegram means the
 * user blocked the bot: the chat's link becomes BLOCKED and the dashboard remains the fallback.
 * The bot token is never logged.
 */
@Component
@ConditionalOnProperty(prefix = "telecart.telegram", name = "delivery-enabled", havingValue = "true")
public class TelegramMessageDispatcher {

    private static final Logger log = LoggerFactory.getLogger(TelegramMessageDispatcher.class);
    private static final int MAX_ATTEMPTS = 6;

    private final OutboxStore outbox;
    private final TelegramProperties properties;
    private final BotLinks links;
    private final JsonMapper json;
    private final TransactionTemplate transactions;
    private final Clock clock;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final String workerId = "telegram-" + UUID.randomUUID();

    public TelegramMessageDispatcher(OutboxStore outbox, TelegramProperties properties, BotLinks links, JsonMapper json,
                                     org.springframework.transaction.PlatformTransactionManager tm, Clock clock) {
        this.outbox = outbox;
        this.properties = properties;
        this.links = links;
        this.json = json;
        this.transactions = new TransactionTemplate(tm);
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${telecart.telegram.poll-interval:3s}")
    public void dispatch() {
        if (properties.botToken() == null || properties.botToken().isBlank()) {
            return;
        }
        List<ClaimedOutboxEvent> events = outbox.claimDue(workerId, 20, Duration.ofMinutes(2), List.of(TelegramMessages.EVENT_TYPE));
        for (ClaimedOutboxEvent event : events) {
            try {
                send(event);
                outbox.markDone(event.id(), workerId);
            } catch (RuntimeException e) {
                log.warn("Telegram delivery failed for outbox event {} (attempt {}): {}", event.id(), event.attempts(),
                        e.getClass().getSimpleName());
                outbox.markAttemptFailed(event.id(), workerId, e.getClass().getSimpleName(),
                        Duration.ofSeconds(15L * (1L << Math.min(event.attempts(), 6))), MAX_ATTEMPTS);
            }
        }
    }

    void send(ClaimedOutboxEvent event) {
        JsonNode payload = json.readTree(event.payloadJson());
        long chatId = payload.get("chatId").asLong();
        String text = payload.has("text") ? payload.get("text").asString()
                : TelegramMessages.text(TelegramMessages.Key.valueOf(payload.get("key").asString()), payload.get("language").asString());
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("chat_id", chatId);
        body.put("text", text);
        String keyboard = payload.has("keyboard") ? payload.get("keyboard").asString() : "NONE";
        if ("REQUEST_CONTACT".equals(keyboard)) {
            boolean km = "km".equals(payload.get("language").asString());
            body.put("reply_markup", Map.of("keyboard", List.of(List.of(Map.of("text", km ? "ចែករំលែកលេខទូរស័ព្ទរបស់ខ្ញុំ" : "Share my phone number",
                    "request_contact", true))), "one_time_keyboard", true, "resize_keyboard", true));
        } else if ("REMOVE".equals(keyboard)) {
            body.put("reply_markup", Map.of("remove_keyboard", true));
        } else if (payload.has("webAppUrl")) {
            // One Mini App button (RD-P03 "View order"); web_app buttons open the app with signed launch data.
            body.put("reply_markup", Map.of("inline_keyboard", List.of(List.of(Map.of("text", payload.get("buttonLabel").asString(),
                    "web_app", Map.of("url", payload.get("webAppUrl").asString()))))));
        }
        HttpRequest request = HttpRequest.newBuilder(URI.create(properties.apiBaseUrl() + "/bot" + properties.botToken() + "/sendMessage"))
                .timeout(Duration.ofSeconds(10)).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body))).build();
        HttpResponse<String> response;
        try {
            response = http.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (java.io.IOException e) {
            throw new IllegalStateException("Telegram API unreachable");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted");
        }
        if (response.statusCode() == 403) {
            transactions.executeWithoutResult(s -> links.blockChat(chatId, clock.instant()));
            return;
        }
        if (response.statusCode() / 100 != 2) {
            throw new IllegalStateException("Telegram API status " + response.statusCode());
        }
    }
}
