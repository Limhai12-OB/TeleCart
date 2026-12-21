package com.telecart.identity;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/**
 * Whether a Telegram account signs in to a seller account (an active seller app sign-in link). Used
 * by the isolated test bot to answer only enrolled test participants (PROMPT-014B batch L).
 * Answers yes or no only; never which seller.
 */
@Component
public class TelegramSellerSignIns {

    private final JdbcClient jdbc;

    public TelegramSellerSignIns(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public boolean enrolled(long telegramUserId) {
        return jdbc.sql("SELECT EXISTS (SELECT 1 FROM seller_telegram_auth_link WHERE telegram_user_id = :u AND status = 'ACTIVE')")
                .param("u", telegramUserId).query(Boolean.class).single();
    }
}
