package com.telecart.identity.mail;

import com.telecart.platform.crypto.SecretBox;
import com.telecart.platform.outbox.OutboxEventDraft;
import com.telecart.platform.outbox.OutboxWriter;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.EnumSet;
import java.util.Set;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Durable email intent via the transactional outbox (RD-D07). Recipient, links and token material
 * are sealed with AES-GCM ({@code sealed}); the dispatcher removes the sealed field after
 * delivery, and the tokens themselves expire within minutes to hours. The plain payload contains
 * only the template name and account reference.
 */
@Component
public class IdentityMail {

    public static final String EVENT_TYPE = "identity.email.requested";
    /**
     * Security notice for the seller's Telegram notification destination (owner decision Q-B6, RD-N06).
     * The payload holds only the template and the language; the telegram module sends it to the
     * seller's active bot notification link, never to a sign-in link that is not that destination.
     */
    public static final String NOTICE_EVENT_TYPE = "identity.security_notice.requested";
    public static final String SEALED_FIELD = "sealed";
    public static final String AAD = "identity-mail";

    public enum Template {
        EMAIL_VERIFICATION, PASSWORD_RESET, PASSWORD_CHANGED, RECOVERY_EMAIL_CHANGED, PAYMENT_SETTINGS_CHANGED,
        EMAIL_CODE, PASSWORD_SET, TELEGRAM_SIGN_IN_LINKED, TELEGRAM_SIGN_IN_UNLINKED
    }

    /** Templates that are security events and are also sent to the bot notification destination. */
    public static final Set<Template> SECURITY_NOTICES = EnumSet.of(Template.PASSWORD_CHANGED, Template.RECOVERY_EMAIL_CHANGED,
            Template.PAYMENT_SETTINGS_CHANGED, Template.PASSWORD_SET, Template.TELEGRAM_SIGN_IN_LINKED,
            Template.TELEGRAM_SIGN_IN_UNLINKED);

    private final OutboxWriter outbox;
    private final SecretBox secrets;
    private final JsonMapper json;
    private final org.springframework.jdbc.core.simple.JdbcClient jdbc;

    public IdentityMail(OutboxWriter outbox, SecretBox secrets, JsonMapper json, org.springframework.jdbc.core.simple.JdbcClient jdbc) {
        this.jdbc = jdbc;
        this.outbox = outbox;
        this.secrets = secrets;
        this.json = json;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void enqueue(Template template, UUID accountId, String recipient, String username, String link) {
        if (SECURITY_NOTICES.contains(template)) {
            notice(template, accountId);
        }
        if (recipient == null) {
            return; // a Telegram-first seller without a recovery email yet (PROMPT-014A D-01)
        }
        Map<String, Object> secret = new LinkedHashMap<>();
        secret.put("to", recipient);
        secret.put("username", username);
        if (link != null) {
            secret.put("link", link);
        }
        byte[] sealed = secrets.seal(json.writeValueAsString(secret).getBytes(StandardCharsets.UTF_8), AAD);
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("template", template.name());
        payload.put(SEALED_FIELD, Base64.getEncoder().encodeToString(sealed));
        outbox.append(new OutboxEventDraft(EVENT_TYPE, 1, "seller_account", accountId, null, null,
                json.writeValueAsString(payload), null));
    }

    /** Queued even without a verified email, so Telegram-first sellers are notified too (OI-081). */
    private void notice(Template template, UUID sellerId) {
        String language = jdbc.sql("SELECT preferred_language FROM seller_account WHERE id = :s").param("s", sellerId)
                .query(String.class).optional().orElse(null);
        if (language == null) {
            return; // not a seller account
        }
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("template", template.name());
        payload.put("language", language);
        payload.put("sellerId", sellerId.toString());
        // Its own aggregate: the outbox delivers events of one aggregate in order, and a notice must
        // neither wait for nor hold up the seller's emails.
        outbox.append(new OutboxEventDraft(NOTICE_EVENT_TYPE, 1, "security_notice", UUID.randomUUID(), null, null,
                json.writeValueAsString(payload), null));
    }
}
