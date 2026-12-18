package com.telecart.identity.telegram;

import com.telecart.identity.IdentityTestProperties;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Validator against a static fixture signed by an independent implementation (Python standard
 * library hmac/hashlib, following core.telegram.org/bots/webapps) with the synthetic test bot
 * token. Nothing here bypasses the production validation path.
 */
class TelegramInitDataValidatorTest {

    static final String FIXTURE = "auth_date=1797552000&query_id=AAHtest-query&user=%7B%22id%22%3A987654321%2C%22first_name%22"
            + "%3A%22Synthetic%22%2C%22last_name%22%3A%22Customer%22%2C%22language_code%22%3A%22en%22%2C%22allows_write_to_pm"
            + "%22%3Atrue%7D&signature=c3ludGhldGljLXNpZ25hdHVyZQ&start_param=demo-store"
            + "&hash=568f3abe45ea327754861aa0404363d02ffd1e8a497aae905991864d33cc78d5";
    static final Instant AUTH_DATE = Instant.ofEpochSecond(1797552000L);

    private static TelegramInitDataValidator validatorAt(Instant now) {
        return new TelegramInitDataValidator(IdentityTestProperties.defaults(), JsonMapper.builder().build(),
                Clock.fixed(now, ZoneOffset.UTC));
    }

    private static String code(Runnable r) {
        try {
            r.run();
            return "ACCEPTED";
        } catch (TelegramInitDataValidator.InvalidInitData e) {
            return e.code();
        }
    }

    @Test
    void acceptsAFreshCorrectlySignedPayload() {
        var data = validatorAt(AUTH_DATE.plusSeconds(60)).validate(FIXTURE);
        assertThat(data.telegramUserId()).isEqualTo(987654321L);
        assertThat(data.firstName()).isEqualTo("Synthetic");
        assertThat(data.languageCode()).isEqualTo("en");
        assertThat(data.startParam()).isEqualTo("demo-store");
        assertThat(data.authDate()).isEqualTo(AUTH_DATE);
        assertThat(data.replayKey()).hasSize(32);
    }

    @Test
    void rejectsTamperingWithAnyField() {
        var v = validatorAt(AUTH_DATE.plusSeconds(60));
        assertThat(code(() -> v.validate(FIXTURE.replace("987654321", "987654322")))).isEqualTo("TELEGRAM_INIT_DATA_INVALID");
        assertThat(code(() -> v.validate(FIXTURE.replace("demo-store", "other-store")))).isEqualTo("TELEGRAM_INIT_DATA_INVALID");
        assertThat(code(() -> v.validate(FIXTURE.replace("signature=c3ludGhldGljLXNpZ25hdHVyZQ&", "")))).isEqualTo("TELEGRAM_INIT_DATA_INVALID");
        assertThat(code(() -> v.validate(FIXTURE.replace("hash=568f", "hash=468f")))).isEqualTo("TELEGRAM_INIT_DATA_INVALID");
        assertThat(code(() -> v.validate(FIXTURE.substring(0, FIXTURE.indexOf("&hash="))))).isEqualTo("TELEGRAM_INIT_DATA_INVALID");
        assertThat(code(() -> v.validate(FIXTURE + "&auth_date=1797552000"))).isEqualTo("TELEGRAM_INIT_DATA_INVALID");
        assertThat(code(() -> v.validate(""))).isEqualTo("TELEGRAM_INIT_DATA_INVALID");
        assertThat(code(() -> v.validate("x".repeat(5000)))).isEqualTo("TELEGRAM_INIT_DATA_INVALID");
    }

    @Test
    void enforcesFreshnessOfFiveMinutesAndLimitedFutureSkew() {
        assertThat(code(() -> validatorAt(AUTH_DATE.plusSeconds(300)).validate(FIXTURE))).isEqualTo("ACCEPTED");
        assertThat(code(() -> validatorAt(AUTH_DATE.plusSeconds(301)).validate(FIXTURE))).isEqualTo("TELEGRAM_INIT_DATA_EXPIRED");
        assertThat(code(() -> validatorAt(AUTH_DATE.minusSeconds(30)).validate(FIXTURE))).isEqualTo("ACCEPTED");
        assertThat(code(() -> validatorAt(AUTH_DATE.minusSeconds(31)).validate(FIXTURE))).isEqualTo("TELEGRAM_INIT_DATA_INVALID");
    }

    @Test
    void refusesEverythingWithoutAConfiguredBotToken() {
        var props = IdentityTestProperties.defaults();
        var unconfigured = new com.telecart.identity.config.IdentityProperties(props.password(), props.seller(), props.admin(),
                props.recentAuthentication(), props.passwordResetToken(), props.emailVerificationToken(), props.totp(),
                props.recoveryCodes(), new com.telecart.identity.config.IdentityProperties.Telegram("", props.telegram().maxInitDataAge(),
                props.telegram().allowedFutureSkew(), props.telegram().customerSession(), 4096), props.cookies(), props.urls(),
                props.throttle(), props.currentTermsVersion());
        var v = new TelegramInitDataValidator(unconfigured, JsonMapper.builder().build(), Clock.fixed(AUTH_DATE, ZoneOffset.UTC));
        assertThat(v.configured()).isFalse();
        assertThatThrownBy(() -> v.validate(FIXTURE)).isInstanceOf(TelegramInitDataValidator.InvalidInitData.class);
    }
}
