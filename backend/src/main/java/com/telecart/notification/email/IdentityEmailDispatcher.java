package com.telecart.notification.email;

import com.telecart.identity.mail.IdentityMail;
import com.telecart.platform.crypto.SecretBox;
import com.telecart.platform.outbox.ClaimedOutboxEvent;
import com.telecart.platform.outbox.OutboxStore;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.UUID;

/**
 * Delivers identity emails from the outbox (RD-D07) through SMTP (Mailpit locally; the production
 * provider is chosen at deployment, OI-016). After delivery the sealed recipient/link field is
 * removed from the stored event. Logs never contain recipients, links or tokens.
 */
@Component
@ConditionalOnProperty(prefix = "telecart.mail", name = "enabled", havingValue = "true")
public class IdentityEmailDispatcher {

    private static final Logger log = LoggerFactory.getLogger(IdentityEmailDispatcher.class);
    private static final int MAX_ATTEMPTS = 8;

    private final OutboxStore outbox;
    private final SecretBox secrets;
    private final JsonMapper json;
    private final JavaMailSender sender;
    private final String from;
    private final String workerId = "mail-" + UUID.randomUUID();

    public IdentityEmailDispatcher(OutboxStore outbox, SecretBox secrets, JsonMapper json, JavaMailSender sender,
                                   @Value("${telecart.mail.from}") String from) {
        this.outbox = outbox;
        this.secrets = secrets;
        this.json = json;
        this.sender = sender;
        this.from = from;
    }

    @Scheduled(fixedDelayString = "${telecart.mail.poll-interval:5s}")
    public void dispatch() {
        List<ClaimedOutboxEvent> events = outbox.claimDue(workerId, 20, Duration.ofMinutes(2), List.of(IdentityMail.EVENT_TYPE));
        for (ClaimedOutboxEvent event : events) {
            try {
                deliver(event);
                outbox.markDoneAndScrub(event.id(), workerId, IdentityMail.SEALED_FIELD);
            } catch (RuntimeException e) {
                log.warn("Email delivery failed for outbox event {} (attempt {}): {}", event.id(), event.attempts(),
                        e.getClass().getSimpleName());
                outbox.markAttemptFailed(event.id(), workerId, e.getClass().getSimpleName(),
                        Duration.ofSeconds(30L * (1L << Math.min(event.attempts(), 6))), MAX_ATTEMPTS);
            }
        }
    }

    void deliver(ClaimedOutboxEvent event) {
        JsonNode payload = json.readTree(event.payloadJson());
        IdentityMail.Template template = IdentityMail.Template.valueOf(payload.get("template").asString());
        byte[] opened = secrets.open(Base64.getDecoder().decode(payload.get(IdentityMail.SEALED_FIELD).asString()), IdentityMail.AAD);
        JsonNode secret = json.readTree(new String(opened, StandardCharsets.UTF_8));
        String username = secret.get("username").asString();
        String link = secret.has("link") ? secret.get("link").asString() : null;
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(secret.get("to").asString());
        message.setSubject(EmailTemplates.subject(template));
        message.setText(EmailTemplates.body(template, username, link));
        sender.send(message);
        log.info("Delivered {} email for outbox event {}", template, event.id());
    }
}
