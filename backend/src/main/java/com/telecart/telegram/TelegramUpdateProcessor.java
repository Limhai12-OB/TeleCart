package com.telecart.telegram;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.identity.token.OneTimeTokens;
import com.telecart.seller.SellerVerificationService;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

import java.time.Clock;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Processes one verified webhook update (TD-020 §3–§4). Each update id is processed once
 * (telegram_update_receipt). Only {@code /start <payload>} in private chats and
 * {@code my_chat_member} changes are acted on in IM2; everything else is acknowledged and ignored.
 */
@Service
public class TelegramUpdateProcessor {

    public enum Outcome { PROCESSED, DUPLICATE, IGNORED }

    private final JdbcClient jdbc;
    private final OneTimeTokens tokens;
    private final SellerVerificationService verification;
    private final BotLinks links;
    private final TelegramMessages messages;
    private final AuditRecorder audit;
    private final Clock clock;

    public TelegramUpdateProcessor(JdbcClient jdbc, OneTimeTokens tokens, SellerVerificationService verification, BotLinks links,
                                   TelegramMessages messages, AuditRecorder audit, Clock clock) {
        this.jdbc = jdbc;
        this.tokens = tokens;
        this.verification = verification;
        this.links = links;
        this.messages = messages;
        this.audit = audit;
        this.clock = clock;
    }

    @Transactional
    public Outcome process(JsonNode update) {
        long updateId = update.path("update_id").asLong(-1);
        String type = update.has("message") ? "message" : update.has("my_chat_member") ? "my_chat_member"
                : update.has("callback_query") ? "callback_query" : "other";
        int inserted = jdbc.sql("INSERT INTO telegram_update_receipt (update_id, update_type) VALUES (:id, :t) ON CONFLICT DO NOTHING")
                .param("id", updateId).param("t", type).update();
        if (inserted == 0) {
            return Outcome.DUPLICATE;
        }
        Outcome outcome = switch (type) {
            case "message" -> message(update.path("message"));
            case "my_chat_member" -> chatMember(update.path("my_chat_member"));
            default -> Outcome.IGNORED;
        };
        jdbc.sql("UPDATE telegram_update_receipt SET outcome = :o WHERE update_id = :id").param("o", outcome.name())
                .param("id", updateId).update();
        return outcome;
    }

    private Outcome message(JsonNode message) {
        JsonNode from = message.path("from");
        JsonNode chat = message.path("chat");
        String text = message.path("text").asString("");
        long userId = from.path("id").asLong(0);
        long chatId = chat.path("id").asLong(0);
        if (userId <= 0 || chatId == 0 || from.path("is_bot").asBoolean(false) || !text.startsWith("/start")) {
            return Outcome.IGNORED;
        }
        String language = from.path("language_code").asString("en").startsWith("km") ? "km" : "en";
        String[] parts = text.trim().split("\\s+", 2);
        if (parts.length < 2 || !parts[0].equals("/start") && !parts[0].startsWith("/start@")) {
            messages.queue(chatId, TelegramMessages.Key.HELP, language, uuidOf(chatId));
            return Outcome.PROCESSED;
        }
        String payload = parts[1].trim();
        if (!"private".equals(chat.path("type").asString("")) || chatId != userId) {
            messages.queue(chatId, TelegramMessages.Key.PRIVATE_CHAT_ONLY, language, uuidOf(chatId));
            return Outcome.PROCESSED;
        }
        if (payload.startsWith(TelegramLinkService.VERIFY_PREFIX)) {
            return verify(payload.substring(2), userId, chatId, language);
        }
        if (payload.startsWith(TelegramLinkService.BOT_LINK_PREFIX)) {
            return link(payload.substring(2), userId, chatId, language);
        }
        messages.queue(chatId, TelegramMessages.Key.LINK_INVALID, language, uuidOf(chatId));
        return Outcome.PROCESSED;
    }

    private Outcome verify(String token, long userId, long chatId, String language) {
        Optional<OneTimeTokens.Consumed> consumed = tokens.consume(OneTimeTokens.Purpose.TELEGRAM_VERIFICATION, token);
        if (consumed.isEmpty()) {
            messages.queue(chatId, TelegramMessages.Key.LINK_INVALID, language, uuidOf(chatId));
            return Outcome.PROCESSED;
        }
        UUID sellerId = consumed.get().subjectId();
        TelegramMessages.Key reply = switch (verification.recordTelegramIdentity(sellerId, userId)) {
            case VERIFIED, ALREADY_VERIFIED -> TelegramMessages.Key.VERIFICATION_DONE;
            case IDENTITY_IN_USE -> TelegramMessages.Key.VERIFICATION_IN_USE;
            case CHANGE_NOT_ALLOWED -> TelegramMessages.Key.VERIFICATION_LOCKED;
        };
        messages.queue(chatId, reply, language, sellerId);
        return Outcome.PROCESSED;
    }

    private Outcome link(String token, long userId, long chatId, String language) {
        Optional<OneTimeTokens.Consumed> consumed = tokens.consume(OneTimeTokens.Purpose.BOT_LINK, token);
        if (consumed.isEmpty()) {
            messages.queue(chatId, TelegramMessages.Key.LINK_INVALID, language, uuidOf(chatId));
            return Outcome.PROCESSED;
        }
        UUID sellerId = consumed.get().subjectId();
        Optional<Long> verified = verification.verifiedTelegramUser(sellerId);
        if (verified.isEmpty() || verified.get() != userId) {
            auditLink(sellerId, AuditEntry.Outcome.REFUSED, "TELEGRAM_IDENTITY_MISMATCH");
            messages.queue(chatId, TelegramMessages.Key.LINK_IDENTITY_MISMATCH, language, sellerId);
            return Outcome.PROCESSED;
        }
        Optional<UUID> holder = links.activeSellerForChat(chatId);
        if (holder.isPresent() && !holder.get().equals(sellerId)) {
            auditLink(sellerId, AuditEntry.Outcome.REFUSED, "CHAT_LINKED_TO_ANOTHER_SELLER");
            messages.queue(chatId, TelegramMessages.Key.LINK_CHAT_IN_USE, language, sellerId);
            return Outcome.PROCESSED;
        }
        try {
            links.link(sellerId, userId, chatId, clock.instant());
        } catch (DuplicateKeyException e) {
            messages.queue(chatId, TelegramMessages.Key.LINK_CHAT_IN_USE, language, sellerId);
            return Outcome.PROCESSED;
        }
        auditLink(sellerId, AuditEntry.Outcome.SUCCESS, null);
        messages.queue(chatId, TelegramMessages.Key.LINK_DONE, language, sellerId);
        return Outcome.PROCESSED;
    }

    private Outcome chatMember(JsonNode change) {
        long chatId = change.path("chat").path("id").asLong(0);
        String status = change.path("new_chat_member").path("status").asString("");
        if (chatId != 0 && ("kicked".equals(status) || "left".equals(status))) {
            Instant now = clock.instant();
            if (links.blockChat(chatId, now) > 0) {
                return Outcome.PROCESSED;
            }
        }
        return Outcome.IGNORED;
    }

    private void auditLink(UUID sellerId, AuditEntry.Outcome outcome, String reason) {
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, null, "telegram.bot_linked", "seller_account",
                sellerId.toString(), outcome, reason, Map.of()));
    }

    private static UUID uuidOf(long chatId) {
        return new UUID(0L, chatId);
    }
}
