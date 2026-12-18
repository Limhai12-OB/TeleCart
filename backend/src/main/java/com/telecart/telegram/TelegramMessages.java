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
        LINK_INVALID, PRIVATE_CHAT_ONLY, HELP
    }

    private final OutboxWriter outbox;
    private final JsonMapper json;

    public TelegramMessages(OutboxWriter outbox, JsonMapper json) {
        this.outbox = outbox;
        this.json = json;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void queue(long chatId, Key key, String language, UUID aggregateId) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("chatId", chatId);
        payload.put("key", key.name());
        payload.put("language", "km".equals(language) ? "km" : "en");
        outbox.append(new OutboxEventDraft(EVENT_TYPE, 1, "telegram_chat", aggregateId, null, null,
                json.writeValueAsString(payload), null));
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
            case HELP -> km ? "សូមប្រើតំណពីផ្ទាំងគ្រប់គ្រង TeleCart ដើម្បីផ្ទៀងផ្ទាត់ ឬភ្ជាប់ការជូនដំណឹង។"
                    : "Use a link from your TeleCart dashboard to verify your account or link notifications.";
        };
    }
}
