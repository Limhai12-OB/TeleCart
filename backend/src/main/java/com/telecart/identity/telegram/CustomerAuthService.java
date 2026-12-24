package com.telecart.identity.telegram;

import com.telecart.identity.CustomerMessaging;
import com.telecart.identity.config.IdentityProperties;
import com.telecart.identity.session.CustomerSessionStore;
import com.telecart.identity.session.IssuedSecret;
import com.telecart.identity.throttle.ThrottleService;
import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.ClientAddressResolver;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;

/**
 * Customer sessions from validated Telegram identity (RD-B02, RD-B11). Each accepted init-data
 * payload is recorded; presenting it again is refused as a replay (TD-016 §3).
 */
@Service
public class CustomerAuthService {

    public record CustomerProfile(UUID customerId, String displayName, String language) {
    }

    public record CustomerSessionGrant(IssuedSecret session, CustomerProfile profile) {
    }

    private final TelegramLaunches launches;
    private final CustomerSessionStore sessions;
    private final ThrottleService throttle;
    private final JdbcClient jdbc;
    private final IdGenerator ids;
    private final IdentityProperties properties;
    private final Clock clock;
    private final CustomerMessaging messaging;

    public CustomerAuthService(TelegramLaunches launches, CustomerSessionStore sessions, ThrottleService throttle,
                               JdbcClient jdbc, IdGenerator ids, IdentityProperties properties, Clock clock, CustomerMessaging messaging) {
        this.messaging = messaging;
        this.launches = launches;
        this.sessions = sessions;
        this.throttle = throttle;
        this.jdbc = jdbc;
        this.ids = ids;
        this.properties = properties;
        this.clock = clock;
    }

    @Transactional
    public CustomerSessionGrant createSession(String initData, String clientAddress) {
        throttle.consume("telegram-ip", ClientAddressResolver.networkPrefix(clientAddress));
        TelegramInitDataValidator.ValidatedInitData data = launches.accept(initData, "the shop");
        Instant now = clock.instant();
        String display = displayName(data.firstName(), data.lastName());
        String language = "en".equals(data.languageCode()) ? "en" : "km";
        CustomerProfile profile = jdbc.sql("""
                INSERT INTO customer_identity (id, kind, telegram_user_id, display_name, language, last_seen_at, created_at)
                VALUES (:id, 'REAL', :u, :d, :l, :now, :now)
                ON CONFLICT (telegram_user_id) DO UPDATE SET display_name = EXCLUDED.display_name, last_seen_at = EXCLUDED.last_seen_at
                RETURNING id, display_name, language
                """).param("id", ids.newId()).param("u", data.telegramUserId()).param("d", display).param("l", language)
                .param("now", Timestamp.from(now))
                .query((rs, n) -> new CustomerProfile(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3))).single();
        if (data.allowsWriteToPm()) {
            // RD-T01: corroborating evidence from validated launch data only; it never turns messages on by itself.
            messaging.writeAccessSeen(profile.customerId());
        }
        IssuedSecret session = sessions.create(profile.customerId(), data.authDate(), properties.telegram().customerSession());
        return new CustomerSessionGrant(session, profile);
    }

    public CustomerProfile profile(UUID customerId) {
        return jdbc.sql("SELECT id, display_name, language FROM customer_identity WHERE id = :id AND anonymized_at IS NULL")
                .param("id", customerId)
                .query((rs, n) -> new CustomerProfile(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3))).single();
    }

    @Transactional
    public CustomerProfile updateLanguage(UUID customerId, String language) {
        jdbc.sql("UPDATE customer_identity SET language = :l WHERE id = :id").param("l", language).param("id", customerId).update();
        return profile(customerId);
    }

    static String displayName(String first, String last) {
        String name = ((first == null ? "" : first) + (last == null || last.isBlank() ? "" : " " + last)).strip();
        if (name.isEmpty()) {
            return null;
        }
        return name.codePointCount(0, name.length()) <= 128 ? name : name.substring(0, name.offsetByCodePoints(0, 128));
    }
}
