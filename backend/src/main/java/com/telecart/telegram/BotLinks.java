package com.telecart.telegram;

import com.telecart.platform.id.IdGenerator;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

/** bot_link persistence (FR-NOTIF-002, FR-NOTIF-003). */
@Component
public class BotLinks {

    public record BotLink(UUID id, UUID sellerId, long telegramUserId, long chatId, String status, Instant linkedAt) {
    }

    private final JdbcClient jdbc;
    private final IdGenerator ids;

    public BotLinks(JdbcClient jdbc, IdGenerator ids) {
        this.jdbc = jdbc;
        this.ids = ids;
    }

    public Optional<BotLink> active(UUID sellerId) {
        return jdbc.sql("SELECT id, seller_id, telegram_user_id, telegram_chat_id, status, linked_at FROM bot_link "
                        + "WHERE seller_id = :s AND status = 'ACTIVE'").param("s", sellerId)
                .query((rs, n) -> new BotLink(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getLong(3), rs.getLong(4),
                        rs.getString(5), rs.getObject(6, OffsetDateTime.class).toInstant())).optional();
    }

    /** The seller's chosen interface language, for notices sent to their bot link ("en" when unknown). */
    public String sellerLanguage(UUID sellerId) {
        return jdbc.sql("SELECT preferred_language FROM seller_account WHERE id = :s").param("s", sellerId).query(String.class).optional()
                .filter(l -> "km".equals(l) || "en".equals(l)).orElse("en");
    }

    public Optional<UUID> activeSellerForChat(long chatId) {
        return jdbc.sql("SELECT seller_id FROM bot_link WHERE telegram_chat_id = :c AND status = 'ACTIVE'").param("c", chatId)
                .query(UUID.class).optional();
    }

    /** Replaces the seller's active destination with {@code chatId}. */
    public void link(UUID sellerId, long telegramUserId, long chatId, Instant now) {
        end(sellerId, "UNLINKED", now);
        jdbc.sql("INSERT INTO bot_link (id, seller_id, telegram_user_id, telegram_chat_id, status, linked_at) "
                        + "VALUES (:id, :s, :u, :c, 'ACTIVE', :now)")
                .param("id", ids.newId()).param("s", sellerId).param("u", telegramUserId).param("c", chatId)
                .param("now", Timestamp.from(now)).update();
    }

    public boolean end(UUID sellerId, String status, Instant now) {
        return jdbc.sql("UPDATE bot_link SET status = :st, unlinked_at = :now WHERE seller_id = :s AND status = 'ACTIVE'")
                .param("st", status).param("now", Timestamp.from(now)).param("s", sellerId).update() > 0;
    }

    /** The user blocked the bot or removed the chat (my_chat_member, 403 on send). */
    public int blockChat(long chatId, Instant now) {
        return jdbc.sql("UPDATE bot_link SET status = 'BLOCKED', unlinked_at = :now WHERE telegram_chat_id = :c AND status = 'ACTIVE'")
                .param("now", Timestamp.from(now)).param("c", chatId).update();
    }
}
