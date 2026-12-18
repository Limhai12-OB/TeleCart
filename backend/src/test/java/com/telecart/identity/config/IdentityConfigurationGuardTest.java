package com.telecart.identity.config;

import com.telecart.identity.IdentityTestProperties;
import com.telecart.platform.config.TeleCartProperties;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Local development exceptions (plain cookies, http URLs, e2e profile) never apply outside local/test/ci. */
class IdentityConfigurationGuardTest {

    private static TeleCartProperties platform(String environment) {
        return new TeleCartProperties(environment, new TeleCartProperties.Cors(List.of("https://seller.telecart.example")));
    }

    private static IdentityProperties production(String botToken) {
        IdentityProperties d = IdentityTestProperties.defaults();
        return new IdentityProperties(d.password(), d.seller(), d.admin(), d.recentAuthentication(), d.passwordResetToken(),
                d.emailVerificationToken(), d.totp(), d.recoveryCodes(),
                new IdentityProperties.Telegram(botToken, d.telegram().maxInitDataAge(), d.telegram().allowedFutureSkew(),
                        d.telegram().customerSession(), 4096),
                new IdentityProperties.Cookies(true, "__Host-tc_sid", "/", "__Host-tc_asid", "/", "__Host-tc_rd", "/", "__Host-tc_csrf"),
                new IdentityProperties.Urls("https://seller.telecart.example", "https://admin.telecart.example"),
                d.throttle(), d.currentTermsVersion());
    }

    @Test
    void localDefaultsAreAcceptedOnlyInLocalEnvironments() {
        assertThatCode(() -> new IdentityConfigurationGuard(IdentityTestProperties.defaults(), platform("local"), new MockEnvironment()))
                .doesNotThrowAnyException();
        assertThatThrownBy(() -> new IdentityConfigurationGuard(IdentityTestProperties.defaults(), platform("production"), new MockEnvironment()))
                .hasMessageContaining("__Host-");
    }

    @Test
    void productionRequiresSecureCookiesHttpsAndABotToken() {
        assertThatCode(() -> new IdentityConfigurationGuard(production(IdentityTestProperties.BOT_TOKEN), platform("production"),
                new MockEnvironment())).doesNotThrowAnyException();
        assertThatThrownBy(() -> new IdentityConfigurationGuard(production(""), platform("staging"), new MockEnvironment()))
                .hasMessageContaining("TELECART_TELEGRAM_BOT_TOKEN");
    }

    @Test
    void theE2eProfileIsRefusedOutsideLocalEnvironments() {
        MockEnvironment e2e = new MockEnvironment();
        e2e.setActiveProfiles("e2e");
        assertThatThrownBy(() -> new IdentityConfigurationGuard(production(IdentityTestProperties.BOT_TOKEN), platform("production"), e2e))
                .hasMessageContaining("e2e profile");
        assertThatCode(() -> new IdentityConfigurationGuard(IdentityTestProperties.defaults(), platform("ci"), e2e)).doesNotThrowAnyException();
    }
}
