package com.telecart.identity.telegram;

import com.telecart.identity.config.IdentityProperties;
import com.telecart.platform.crypto.Digests;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Map;
import java.util.TreeMap;

/**
 * Server-side validation of Telegram Mini App {@code initData} (decision I4, TD-020 §2), following
 * https://core.telegram.org/bots/webapps "Validating data received via the Mini App":
 * data-check-string = all received fields except {@code hash}, sorted by key, {@code key=value}
 * joined by LF; secret = HMAC-SHA256(key "WebAppData", bot token); expected hash =
 * hex(HMAC-SHA256(secret, data-check-string)), compared in constant time. Then freshness of
 * {@code auth_date}. Only the raw string is accepted; {@code initDataUnsafe} is never used.
 */
@Component
public class TelegramInitDataValidator {

    public record ValidatedInitData(long telegramUserId, String firstName, String lastName, String languageCode,
                                    Instant authDate, String startParam, byte[] replayKey, boolean allowsWriteToPm) {
    }

    public static class InvalidInitData extends RuntimeException {
        private final String code;

        InvalidInitData(String code) {
            super(code);
            this.code = code;
        }

        public String code() {
            return code;
        }
    }

    private final IdentityProperties.Telegram config;
    private final JsonMapper json;
    private final Clock clock;
    private final byte[] secretKey;

    public TelegramInitDataValidator(IdentityProperties properties, JsonMapper json, Clock clock) {
        this.config = properties.telegram();
        this.json = json;
        this.clock = clock;
        this.secretKey = config.configured()
                ? Digests.hmacSha256("WebAppData".getBytes(StandardCharsets.UTF_8), config.botToken().getBytes(StandardCharsets.UTF_8))
                : null;
    }

    public boolean configured() {
        return secretKey != null;
    }

    public ValidatedInitData validate(String initData) {
        if (secretKey == null || initData == null || initData.isEmpty()
                || initData.getBytes(StandardCharsets.UTF_8).length > config.maxInitDataBytes()) {
            throw new InvalidInitData("TELEGRAM_INIT_DATA_INVALID");
        }
        Map<String, String> fields = new TreeMap<>();
        for (String pair : initData.split("&", -1)) {
            int eq = pair.indexOf('=');
            if (eq <= 0) {
                throw new InvalidInitData("TELEGRAM_INIT_DATA_INVALID");
            }
            String key;
            String value;
            try {
                key = URLDecoder.decode(pair.substring(0, eq), StandardCharsets.UTF_8);
                value = URLDecoder.decode(pair.substring(eq + 1), StandardCharsets.UTF_8);
            } catch (IllegalArgumentException e) {
                throw new InvalidInitData("TELEGRAM_INIT_DATA_INVALID");
            }
            if (fields.put(key, value) != null) {
                throw new InvalidInitData("TELEGRAM_INIT_DATA_INVALID"); // duplicate field
            }
        }
        String hash = fields.remove("hash");
        if (hash == null || !hash.matches("^[0-9a-f]{64}$") || !fields.containsKey("auth_date") || !fields.containsKey("user")) {
            throw new InvalidInitData("TELEGRAM_INIT_DATA_INVALID");
        }
        StringBuilder dataCheck = new StringBuilder();
        fields.forEach((k, v) -> {
            if (!dataCheck.isEmpty()) {
                dataCheck.append('\n');
            }
            dataCheck.append(k).append('=').append(v);
        });
        String dataCheckString = dataCheck.toString();
        byte[] expected = Digests.hmacSha256(secretKey, dataCheckString.getBytes(StandardCharsets.UTF_8));
        if (!Digests.equal(expected, HexFormat.of().parseHex(hash))) {
            throw new InvalidInitData("TELEGRAM_INIT_DATA_INVALID");
        }
        Instant authDate;
        try {
            authDate = Instant.ofEpochSecond(Long.parseLong(fields.get("auth_date")));
        } catch (NumberFormatException e) {
            throw new InvalidInitData("TELEGRAM_INIT_DATA_INVALID");
        }
        Instant now = clock.instant();
        if (authDate.isAfter(now.plus(config.allowedFutureSkew()))) {
            throw new InvalidInitData("TELEGRAM_INIT_DATA_INVALID");
        }
        if (authDate.isBefore(now.minus(config.maxInitDataAge()))) {
            throw new InvalidInitData("TELEGRAM_INIT_DATA_EXPIRED");
        }
        JsonNode user;
        try {
            user = json.readTree(fields.get("user"));
        } catch (RuntimeException e) {
            throw new InvalidInitData("TELEGRAM_INIT_DATA_INVALID");
        }
        JsonNode id = user.get("id");
        if (id == null || !id.isIntegralNumber() || id.asLong() <= 0 || id.asLong() > (1L << 53)) {
            throw new InvalidInitData("TELEGRAM_INIT_DATA_INVALID");
        }
        String startParam = fields.get("start_param");
        if (startParam != null && !startParam.matches("^[A-Za-z0-9_-]{1,64}$")) {
            startParam = null;
        }
        return new ValidatedInitData(id.asLong(), text(user, "first_name"), text(user, "last_name"),
                text(user, "language_code"), authDate, startParam,
                Digests.sha256(dataCheckString + "\n" + hash), user.path("allows_write_to_pm").isBoolean() && user.path("allows_write_to_pm").booleanValue());
    }

    private static String text(JsonNode node, String field) {
        JsonNode value = node.get(field);
        return value == null || !value.isString() ? null : value.asString();
    }
}
