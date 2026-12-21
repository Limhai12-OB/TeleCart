package com.telecart.telegram;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.identity.mail.IdentityMail;
import com.telecart.platform.outbox.ClaimedOutboxEvent;
import com.telecart.platform.outbox.OutboxStore;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Sends security notices to the seller's Telegram notification destination (owner decision Q-B6,
 * RD-N06; OI-081). The destination is the active bot notification link, which can only be created for
 * the seller's verified Telegram identity (FR-NOTIF-002). A Telegram sign-in link is never used as a
 * destination, so a newly linked sign-in account does not receive notices unless it is also that
 * destination.
 *
 * <p>Each notice event is handled once: queueing the bot message and completing the notice happen in
 * one transaction. The bot message itself goes through the existing durable Telegram queue, whose
 * dispatcher records the delivery outcome; nothing here claims delivery.
 */
@Component
public class SecurityNoticeRelay {

    private static final Logger log = LoggerFactory.getLogger(SecurityNoticeRelay.class);
    private static final int MAX_ATTEMPTS = 6;

    private final OutboxStore outbox;
    private final BotLinks links;
    private final TelegramMessages messages;
    private final AuditRecorder audit;
    private final JsonMapper json;
    private final TransactionTemplate transactions;
    private final String workerId = "security-notice-" + UUID.randomUUID();

    public SecurityNoticeRelay(OutboxStore outbox, BotLinks links, TelegramMessages messages, AuditRecorder audit, JsonMapper json,
                               PlatformTransactionManager tm) {
        this.outbox = outbox;
        this.links = links;
        this.messages = messages;
        this.audit = audit;
        this.json = json;
        this.transactions = new TransactionTemplate(tm);
    }

    @Scheduled(fixedDelayString = "${telecart.telegram.poll-interval:3s}")
    public void relay() {
        List<ClaimedOutboxEvent> events = outbox.claimDue(workerId, 20, Duration.ofMinutes(2), List.of(IdentityMail.NOTICE_EVENT_TYPE));
        for (ClaimedOutboxEvent event : events) {
            try {
                transactions.executeWithoutResult(status -> {
                    handle(event);
                    outbox.markDone(event.id(), workerId);
                });
            } catch (RuntimeException e) {
                log.warn("Security notice relay failed for outbox event {} (attempt {}): {}", event.id(), event.attempts(),
                        e.getClass().getSimpleName());
                outbox.markAttemptFailed(event.id(), workerId, e.getClass().getSimpleName(),
                        Duration.ofSeconds(15L * (1L << Math.min(event.attempts(), 6))), MAX_ATTEMPTS);
            }
        }
    }

    private void handle(ClaimedOutboxEvent event) {
        JsonNode payload = json.readTree(event.payloadJson());
        UUID sellerId = UUID.fromString(payload.get("sellerId").asString());
        TelegramMessages.Key key = TelegramMessages.Key.valueOf("SECURITY_" + payload.get("template").asString());
        var destination = links.active(sellerId);
        if (destination.isEmpty()) {
            audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, null, "telegram.security_notice", "seller_account",
                    sellerId.toString(), AuditEntry.Outcome.REFUSED, "NO_NOTIFICATION_DESTINATION", Map.of("notice", key.name())));
            return;
        }
        long chatId = destination.get().chatId();
        // Chat aggregate (as TelegramUpdateProcessor): independent of the seller's other queued events.
        messages.queue(chatId, key, payload.get("language").asString(), new UUID(0L, chatId));
        audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, null, "telegram.security_notice", "seller_account",
                sellerId.toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("notice", key.name(), "queued", true)));
    }
}
