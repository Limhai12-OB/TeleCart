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
    public static final String SEALED_FIELD = "sealed";
    public static final String AAD = "identity-mail";

    public enum Template {
        EMAIL_VERIFICATION, PASSWORD_RESET, PASSWORD_CHANGED, RECOVERY_EMAIL_CHANGED, PAYMENT_SETTINGS_CHANGED,
        EMAIL_CODE, PASSWORD_SET, TELEGRAM_SIGN_IN_LINKED, TELEGRAM_SIGN_IN_UNLINKED
    }

    private final OutboxWriter outbox;
    private final SecretBox secrets;
    private final JsonMapper json;

    public IdentityMail(OutboxWriter outbox, SecretBox secrets, JsonMapper json) {
        this.outbox = outbox;
        this.secrets = secrets;
        this.json = json;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void enqueue(Template template, UUID accountId, String recipient, String username, String link) {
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
}
