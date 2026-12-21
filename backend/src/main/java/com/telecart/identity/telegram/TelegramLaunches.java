package com.telecart.identity.telegram;

import com.telecart.identity.config.IdentityProperties;
import com.telecart.platform.web.BusinessRuleViolation;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;

/**
 * Accepts Telegram Mini App launch data once (TD-016 §3, decision I4): server-side signature and
 * age validation, then a replay receipt. Customer and seller sign-in share one receipt table, so
 * launch data accepted by one is refused by the other. The raw launch data is never logged or stored;
 * only its digest is kept until it would have expired anyway.
 */
@Component
public class TelegramLaunches {

    private final TelegramInitDataValidator validator;
    private final JdbcClient jdbc;
    private final IdentityProperties properties;
    private final Clock clock;

    public TelegramLaunches(TelegramInitDataValidator validator, JdbcClient jdbc, IdentityProperties properties, Clock clock) {
        this.validator = validator;
        this.jdbc = jdbc;
        this.properties = properties;
        this.clock = clock;
    }

    /** {@code place} completes the user-facing message, e.g. "the shop" or "the seller app". */
    @Transactional(propagation = Propagation.MANDATORY)
    public TelegramInitDataValidator.ValidatedInitData accept(String initData, String place) {
        TelegramInitDataValidator.ValidatedInitData data;
        try {
            data = validator.validate(initData);
        } catch (TelegramInitDataValidator.InvalidInitData e) {
            throw new BusinessRuleViolation(HttpStatus.UNAUTHORIZED, e.code(), e.code().endsWith("EXPIRED")
                    ? "Telegram sign-in data has expired. Close and reopen " + place + " from Telegram."
                    : "Telegram sign-in data could not be verified. Close and reopen " + place + " from Telegram.");
        }
        Instant now = clock.instant();
        jdbc.sql("DELETE FROM telegram_init_data_receipt WHERE expires_at < :now").param("now", Timestamp.from(now)).update();
        int accepted = jdbc.sql("""
                INSERT INTO telegram_init_data_receipt (init_data_hash, telegram_user_id, auth_date, accepted_at, expires_at)
                VALUES (:h, :u, :a, :now, :exp) ON CONFLICT DO NOTHING
                """).param("h", data.replayKey()).param("u", data.telegramUserId()).param("a", Timestamp.from(data.authDate()))
                .param("now", Timestamp.from(now))
                .param("exp", Timestamp.from(data.authDate().plus(properties.telegram().maxInitDataAge())
                        .plus(properties.telegram().allowedFutureSkew()))).update();
        if (accepted == 0) {
            throw new BusinessRuleViolation(HttpStatus.UNAUTHORIZED, "TELEGRAM_INIT_DATA_REPLAYED",
                    "This sign-in was already used. Close and reopen " + place + " from Telegram.");
        }
        return data;
    }
}
