package com.telecart.telegram;

import com.telecart.platform.crypto.Digests;
import com.telecart.platform.web.BusinessRuleViolation;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;

/**
 * receiveTelegramUpdate (IR-TG-006). Authenticated by the {@code X-Telegram-Bot-Api-Secret-Token}
 * header, compared in constant time. Disabled (404) while no webhook secret is configured.
 */
@RestController
public class TelegramWebhookController {

    private static final Logger log = LoggerFactory.getLogger(TelegramWebhookController.class);
    private static final int MAX_BYTES = 64 * 1024;

    private final TelegramProperties properties;
    private final TelegramUpdateProcessor processor;
    private final JsonMapper json;

    private final java.util.concurrent.atomic.AtomicLong window = new java.util.concurrent.atomic.AtomicLong();
    private final java.util.concurrent.atomic.AtomicInteger inWindow = new java.util.concurrent.atomic.AtomicInteger();

    /** Fixed one-minute window per backend; only when a limit is configured. */
    private boolean withinRate() {
        int limit = properties.webhookMaxPerMinute();
        if (limit <= 0) {
            return true;
        }
        long minute = System.currentTimeMillis() / 60_000L;
        if (window.getAndSet(minute) != minute) {
            inWindow.set(0);
        }
        return inWindow.incrementAndGet() <= limit;
    }

    public TelegramWebhookController(TelegramProperties properties, TelegramUpdateProcessor processor, JsonMapper json) {
        this.properties = properties;
        this.processor = processor;
        this.json = json;
    }

    @PostMapping(TelegramSecurityCustomizer.WEBHOOK_PATH)
    ResponseEntity<Void> receive(@RequestHeader(value = "X-Telegram-Bot-Api-Secret-Token", required = false) String secret,
                                 @RequestBody(required = false) byte[] body) {
        if (!properties.webhookEnabled()) {
            throw new BusinessRuleViolation(HttpStatus.NOT_FOUND, "NOT_FOUND", "The requested resource was not found.");
        }
        if (!withinRate()) {
            // Telegram retries later; nothing is processed now.
            throw new BusinessRuleViolation(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED", "Too many requests.");
        }
        if (secret == null || !Digests.equal(secret.getBytes(StandardCharsets.UTF_8),
                properties.webhookSecret().getBytes(StandardCharsets.UTF_8))) {
            throw new BusinessRuleViolation(HttpStatus.UNAUTHORIZED, "AUTHENTICATION_REQUIRED", "Webhook authentication failed.");
        }
        if (body == null || body.length == 0 || body.length > MAX_BYTES) {
            throw new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "VALIDATION_FAILED", "Invalid update.");
        }
        JsonNode update;
        try {
            update = json.readTree(body);
        } catch (RuntimeException e) {
            throw new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "VALIDATION_FAILED", "Invalid update.");
        }
        if (!update.path("update_id").isIntegralNumber()) {
            throw new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "VALIDATION_FAILED", "Invalid update.");
        }
        TelegramUpdateProcessor.Outcome outcome = processor.process(update);
        log.debug("Telegram update {} {}", update.path("update_id").asLong(), outcome);
        return ResponseEntity.noContent().build();
    }
}
