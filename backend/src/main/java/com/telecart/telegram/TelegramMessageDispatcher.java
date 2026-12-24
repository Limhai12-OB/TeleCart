package com.telecart.telegram;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.identity.CustomerMessaging;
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
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Sends queued bot replies with the Bot API {@code sendMessage} (TD-020 §5). Enabled only with
 * {@code telecart.telegram.delivery-enabled=true} and a bot token. A 403 from Telegram means the
 * user blocked the bot: the chat's link becomes BLOCKED (and, for a customer notice, the customer's messaging permission
 * becomes BLOCKED, RD-T01) and the dashboard or Mini App remains the fallback. A non-2xx answer is retried with backoff;
 * delivery is at least once at best, never claimed to be exactly once.
 * The bot token is never logged.
 */
@Component
@ConditionalOnProperty(prefix = "telecart.telegram", name = "delivery-enabled", havingValue = "true")
public class TelegramMessageDispatcher {

    private static final Logger log = LoggerFactory.getLogger(TelegramMessageDispatcher.class);
    private static final int MAX_ATTEMPTS = 6;
    static final Duration CUSTOMER_NOTICE_MAX_AGE = Duration.ofHours(6);

    private final OutboxStore outbox;
    private final TelegramProperties properties;
    private final BotLinks links;
    private final JsonMapper json;
    private final TransactionTemplate transactions;
    private final Clock clock;
    private final CustomerMessaging customerMessaging;
    private final AuditRecorder audit;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final String workerId = "telegram-" + UUID.randomUUID();

    public TelegramMessageDispatcher(OutboxStore outbox, TelegramProperties properties, BotLinks links, JsonMapper json,
                                     org.springframework.transaction.PlatformTransactionManager tm, Clock clock,
                                     CustomerMessaging customerMessaging, AuditRecorder audit) {
        this.customerMessaging = customerMessaging;
        this.audit = audit;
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

    /**
     * M2 (RD-T01): a customer notice is sent only if, at send time, the customer still allows messages and the destination is
     * still their own validated Telegram user id, and only while it is at most {@link #CUSTOMER_NOTICE_MAX_AGE} old (a "pay
     * before" line must not arrive late). Returns the reason to drop, or null to send.
     */
    String customerDropReason(JsonNode payload, long chatId) {
        if (payload.hasNonNull("queuedAt")
                && Instant.parse(payload.get("queuedAt").asString()).isBefore(clock.instant().minus(CUSTOMER_NOTICE_MAX_AGE))) {
            return "STALE";
        }
        CustomerMessaging.Resolution now = customerMessaging.resolve(UUID.fromString(payload.get("customerId").asString()));
        if (now.destination() == null) {
            return now.refusal().name();
        }
        return now.destination().telegramUserId() == chatId ? null : "DESTINATION_CHANGED";
    }

    void send(ClaimedOutboxEvent event) {
        JsonNode payload = json.readTree(event.payloadJson());
        long chatId = payload.get("chatId").asLong();
        if (payload.hasNonNull("customerId")) {
            String dropped = customerDropReason(payload, chatId);
            if (dropped != null) {
                // Completed without sending (the caller marks the event done); never retried.
                UUID customerId = UUID.fromString(payload.get("customerId").asString());
                transactions.executeWithoutResult(s -> audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, null,
                        "customer.notice_dropped", "customer_identity", customerId.toString(), AuditEntry.Outcome.REFUSED, dropped, Map.of())));
                log.info("Customer notice {} dropped: {}", event.id(), dropped);
                return;
            }
        }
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
            transactions.executeWithoutResult(s -> {
                links.blockChat(chatId, clock.instant());
                if (payload.hasNonNull("customerId")) {
                    // RD-T01: the customer blocked the bot; no further customer notices are queued.
                    customerMessaging.block(UUID.fromString(payload.get("customerId").asString()));
                }
            });
            return;
        }
        if (response.statusCode() / 100 != 2) {
            throw new IllegalStateException("Telegram API status " + response.statusCode());
        }
    }
}
