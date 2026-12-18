package com.telecart.identity.config;

import com.telecart.platform.config.TeleCartProperties;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.util.Arrays;

import java.util.List;
import java.util.Set;

/**
 * Fail-fast checks that depend on the environment (IMP-004 §4): outside local/test/ci, cookies
 * must be Secure host-only {@code __Host-} cookies, application URLs must use HTTPS and the
 * Telegram bot token must be configured. Local development exceptions never apply there.
 */
@Component
public class IdentityConfigurationGuard {

    static final Set<String> LOCAL_ENVIRONMENTS = Set.of("local", "test", "ci");
    static final List<String> REQUIRED_THROTTLES = List.of("login-account", "login-ip", "registration-ip",
            "password-reset-identifier", "password-reset-ip", "verification-resend", "mfa-account", "telegram-ip",
            "token-ip");

    public IdentityConfigurationGuard(IdentityProperties identity, TeleCartProperties platform, Environment environment) {
        for (String name : REQUIRED_THROTTLES) {
            if (!identity.throttle().containsKey(name)) {
                throw new IllegalStateException("Missing throttle policy telecart.identity.throttle." + name);
            }
        }
        if (LOCAL_ENVIRONMENTS.contains(platform.environment())) {
            return;
        }
        if (Arrays.asList(environment.getActiveProfiles()).contains("e2e")) {
            throw new IllegalStateException("The e2e profile (short idle lock, relaxed limits) is only allowed in local, test and ci");
        }
        IdentityProperties.Cookies c = identity.cookies();
        boolean cookiesSafe = c.secure()
                && c.sellerSessionName().startsWith("__Host-") && "/".equals(c.sellerSessionPath())
                && c.adminSessionName().startsWith("__Host-") && "/".equals(c.adminSessionPath())
                && c.deviceName().startsWith("__Host-") && "/".equals(c.devicePath());
        if (!cookiesSafe) {
            throw new IllegalStateException("Non-local environments require Secure __Host- cookies with Path=/");
        }
        if (!identity.urls().sellerApp().startsWith("https://") || !identity.urls().adminApp().startsWith("https://")) {
            throw new IllegalStateException("Non-local environments require https application URLs");
        }
        if (!identity.telegram().configured()) {
            throw new IllegalStateException("TELECART_TELEGRAM_BOT_TOKEN must be configured outside local environments");
        }
    }
}
