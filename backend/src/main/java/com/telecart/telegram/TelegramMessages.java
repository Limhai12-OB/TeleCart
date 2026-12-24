package com.telecart.telegram;

import com.telecart.platform.outbox.OutboxEventDraft;
import com.telecart.platform.outbox.OutboxWriter;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Queues bot replies through the outbox (TD-022): the message is sent after the business change
 * commits. Payloads carry a chat id and a fixed message key only, never tokens.
 */
@Component
public class TelegramMessages {

    public static final String EVENT_TYPE = "telegram.message.requested";

    public enum Key {
        VERIFICATION_DONE, VERIFICATION_IN_USE, VERIFICATION_LOCKED, LINK_DONE, LINK_IDENTITY_MISMATCH, LINK_CHAT_IN_USE,
        LINK_INVALID, PRIVATE_CHAT_ONLY, HELP,
        PHONE_SHARE_PROMPT, PHONE_VERIFIED, PHONE_NOT_OWN, PHONE_FORWARDED, PHONE_MISMATCH, PHONE_NO_CHALLENGE, PHONE_LOCKED,
        SECURITY_PASSWORD_CHANGED, SECURITY_RECOVERY_EMAIL_CHANGED, SECURITY_PAYMENT_SETTINGS_CHANGED, SECURITY_PASSWORD_SET,
        SECURITY_TELEGRAM_SIGN_IN_LINKED, SECURITY_TELEGRAM_SIGN_IN_UNLINKED
    }

    /** Reply keyboard attached to a message. */
    public enum Keyboard { NONE, REQUEST_CONTACT, REMOVE }

    private final OutboxWriter outbox;
    private final JsonMapper json;
    private final java.time.Clock clock;

    public TelegramMessages(OutboxWriter outbox, JsonMapper json, java.time.Clock clock) {
        this.outbox = outbox;
        this.json = json;
        this.clock = clock;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void queue(long chatId, Key key, String language, UUID aggregateId) {
        queue(chatId, key, language, aggregateId, Keyboard.NONE);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void queue(long chatId, Key key, String language, UUID aggregateId, Keyboard keyboard) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("keyboard", keyboard.name());
        payload.put("chatId", chatId);
        payload.put("key", key.name());
        payload.put("language", "km".equals(language) ? "km" : "en");
        outbox.append(new OutboxEventDraft(EVENT_TYPE, 1, "telegram_chat", aggregateId, null, null,
                json.writeValueAsString(payload), null));
    }

    /**
     * Queues a message whose text was rendered by the caller (order notices, PROMPT-016A), with at most one Mini App
     * button. The text is sent without a parse mode, so names from the catalog cannot inject formatting or links. The
     * button URL is the configured Seller Mini App address only (never a value from the order).
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public void queueText(long chatId, String text, String language, UUID aggregateId, String buttonLabel, String webAppUrl) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("keyboard", Keyboard.NONE.name());
        payload.put("chatId", chatId);
        payload.put("text", text.length() > 4000 ? text.substring(0, 3999) + "…" : text);
        payload.put("language", language);
        if (buttonLabel != null && webAppUrl != null) {
            payload.put("buttonLabel", buttonLabel);
            payload.put("webAppUrl", webAppUrl);
        }
        outbox.append(new OutboxEventDraft(EVENT_TYPE, 1, "telegram_chat", aggregateId, null, null, json.writeValueAsString(payload), null));
    }

    /**
     * Queues a customer order notice (PROMPT-016C, RD-T01). Like {@link #queueText}, plus the customer id, so a 403 from
     * Telegram (bot blocked) marks that customer's messaging permission Blocked. The chat id is always the customer's own
     * validated Telegram user id, resolved by the caller from the customer identity.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public void queueCustomerText(long chatId, UUID customerId, String text, String language, UUID aggregateId, String buttonLabel,
                                  String webAppUrl) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("keyboard", Keyboard.NONE.name());
        payload.put("chatId", chatId);
        payload.put("customerId", customerId.toString());
        // The dispatcher re-checks the permission at send time and drops notices older than six hours (M2).
        payload.put("queuedAt", clock.instant().toString());
        payload.put("text", text.length() > 4000 ? text.substring(0, 3999) + "…" : text);
        payload.put("language", language);
        if (buttonLabel != null && webAppUrl != null) {
            payload.put("buttonLabel", buttonLabel);
            payload.put("webAppUrl", webAppUrl);
        }
        outbox.append(new OutboxEventDraft(EVENT_TYPE, 1, "telegram_chat", aggregateId, null, null, json.writeValueAsString(payload), null));
    }

    static String text(Key key, String language) {
        boolean km = "km".equals(language);
        return switch (key) {
            case VERIFICATION_DONE -> km ? "បានផ្ទៀងផ្ទាត់គណនី Telegram របស់អ្នកសម្រាប់ TeleCart ហើយ។ សូមត្រឡប់ទៅផ្ទាំងគ្រប់គ្រងវិញ។"
                    : "Your Telegram account is now verified for TeleCart. Return to your dashboard to continue.";
            case VERIFICATION_IN_USE -> km ? "គណនី Telegram នេះត្រូវបានប្រើដោយគណនីអ្នកលក់ TeleCart ផ្សេងរួចហើយ។"
                    : "This Telegram account is already used by another TeleCart seller account.";
            case VERIFICATION_LOCKED -> km ? "ការផ្ទៀងផ្ទាត់របស់អ្នកកំពុងពិនិត្យ ឬបានអនុម័តរួច។ មិនអាចប្ដូរគណនី Telegram បានទេ។"
                    : "Your verification is under review or approved, so the Telegram account cannot be changed now.";
            case LINK_DONE -> km ? "បានភ្ជាប់ការជូនដំណឹង TeleCart ទៅ chat នេះហើយ។"
                    : "TeleCart notifications are now linked to this chat.";
            case LINK_IDENTITY_MISMATCH -> km ? "សូមភ្ជាប់ដោយប្រើគណនី Telegram ដែលអ្នកបានផ្ទៀងផ្ទាត់ក្នុង TeleCart។"
                    : "Link notifications from the Telegram account you verified in TeleCart.";
            case LINK_CHAT_IN_USE -> km ? "Chat នេះបានភ្ជាប់ជាមួយគណនីអ្នកលក់ផ្សេងរួចហើយ។"
                    : "This chat is already linked to another seller account.";
            case LINK_INVALID -> km ? "តំណនេះផុតកំណត់ ឬបានប្រើរួចហើយ។ សូមបង្កើតតំណថ្មីពីផ្ទាំងគ្រប់គ្រង TeleCart។"
                    : "This link has expired or was already used. Create a new one from your TeleCart dashboard.";
            case PRIVATE_CHAT_ONLY -> km ? "សូមបើកតំណនេះក្នុង chat ផ្ទាល់ខ្លួនជាមួយ bot។"
                    : "Open this link in a private chat with the bot.";
            case PHONE_SHARE_PROMPT -> km ? "ចុចប៊ូតុងខាងក្រោម ដើម្បីចែករំលែកលេខទូរស័ព្ទរបស់អ្នកជាមួយ TeleCart។"
                    : "Tap the button below to share your phone number with TeleCart.";
            case PHONE_VERIFIED -> km ? "លេខទូរស័ព្ទរបស់អ្នកត្រូវបានផ្ទៀងផ្ទាត់។ សូមត្រឡប់ទៅផ្ទាំងគ្រប់គ្រងវិញ។"
                    : "Your phone number is verified. Return to your dashboard to continue.";
            case PHONE_NOT_OWN -> km ? "សូមចែករំលែកលេខទូរស័ព្ទរបស់អ្នកផ្ទាល់ ដោយប្រើប៊ូតុងខាងក្រោម។"
                    : "Share your own number with the button below, not another contact.";
            case PHONE_FORWARDED -> km ? "មិនទទួលយកទំនាក់ទំនងដែលបានបញ្ជូនបន្តទេ។ សូមប្រើប៊ូតុងខាងក្រោម។"
                    : "Forwarded contacts are not accepted. Use the button below.";
            case PHONE_MISMATCH -> km ? "លេខនេះមិនត្រូវនឹងលេខដែលអ្នកបានបញ្ចូលក្នុងផ្ទាំងគ្រប់គ្រងទេ។"
                    : "This number does not match the number you entered in your dashboard.";
            case PHONE_NO_CHALLENGE -> km ? "មិនមានការផ្ទៀងផ្ទាត់លេខទូរស័ព្ទកំពុងរង់ចាំទេ។ សូមចាប់ផ្តើមពីផ្ទាំងគ្រប់គ្រង TeleCart។"
                    : "No phone verification is waiting. Start it again from your TeleCart dashboard.";
            case PHONE_LOCKED -> km ? "ការផ្ទៀងផ្ទាត់របស់អ្នកកំពុងពិនិត្យ ឬបានអនុម័តរួច។ មិនអាចប្តូរលេខទូរស័ព្ទបានទេ។"
                    : "Your verification is under review or approved, so the phone number cannot be changed now.";
            case HELP -> km ? "សូមប្រើតំណពីផ្ទាំងគ្រប់គ្រង TeleCart ដើម្បីផ្ទៀងផ្ទាត់ ឬភ្ជាប់ការជូនដំណឹង។"
                    : "Use a link from your TeleCart dashboard to verify your account or link notifications.";
            // Security notices (RD-N06). Khmer is provisional until the native review (OI-055).
            case SECURITY_PASSWORD_CHANGED -> notice(km, "ពាក្យសម្ងាត់អ្នកលក់របស់អ្នកត្រូវបានប្តូរ។", "Your seller password was changed.");
            case SECURITY_RECOVERY_EMAIL_CHANGED -> notice(km, "អ៊ីមែលសង្គ្រោះរបស់អ្នកត្រូវបានប្តូរ។", "Your recovery email was changed.");
            case SECURITY_PAYMENT_SETTINGS_CHANGED -> notice(km, "ព័ត៌មានទូទាត់ប្រាក់នៃហាងមួយរបស់អ្នកត្រូវបានប្តូរ។",
                    "Payment details of one of your stores were changed.");
            case SECURITY_PASSWORD_SET -> notice(km, "ពាក្យសម្ងាត់ត្រូវបានកំណត់សម្រាប់គណនីអ្នកលក់របស់អ្នក។",
                    "A password was set for your seller account.");
            case SECURITY_TELEGRAM_SIGN_IN_LINKED -> notice(km, "ការចូលតាម Telegram ត្រូវបានបើកសម្រាប់គណនីអ្នកលក់របស់អ្នក។",
                    "Telegram sign-in was turned on for your seller account.");
            case SECURITY_TELEGRAM_SIGN_IN_UNLINKED -> notice(km, "ការចូលតាម Telegram ត្រូវបានបិទសម្រាប់គណនីអ្នកលក់របស់អ្នក។",
                    "Telegram sign-in was turned off for your seller account.");
        };
    }

    private static String notice(boolean km, String khmer, String english) {
        return km ? "សេចក្តីជូនដំណឹងសុវត្ថិភាព TeleCart៖ " + khmer + " ប្រសិនបើមិនមែនជាអ្នកទេ សូមទាក់ទងផ្នែកជំនួយ TeleCart។"
                : "TeleCart security notice: " + english + " If this was not you, contact TeleCart support.";
    }
}
