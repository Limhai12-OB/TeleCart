package com.telecart.identity;

import com.telecart.identity.config.IdentityProperties;

import java.time.Duration;
import java.util.HashMap;
import java.util.Map;

/** The approved IM1 parameter baseline (application.yml defaults) for unit tests. */
public final class IdentityTestProperties {

    public static final String BOT_TOKEN = "123456789:SYNTHETIC-test-token-not-a-real-bot";

    private IdentityTestProperties() {
    }

    public static IdentityProperties defaults() {
        return withTotp(new IdentityProperties.Totp(6, Duration.ofSeconds(30), 1));
    }

    public static IdentityProperties withTotp(IdentityProperties.Totp totp) {
        Map<String, IdentityProperties.ThrottlePolicy> throttle = new HashMap<>();
        for (String name : new String[] {"login-account", "login-ip", "registration-ip", "password-reset-identifier",
                "password-reset-ip", "verification-resend", "mfa-account", "telegram-ip", "token-ip"}) {
            throttle.put(name, new IdentityProperties.ThrottlePolicy(5, Duration.ofMinutes(15), Duration.ofMinutes(15), Duration.ofHours(4)));
        }
        return new IdentityProperties(
                new IdentityProperties.Password(15, 128, 19456, 2, 1),
                new IdentityProperties.Seller(Duration.ofMinutes(30), Duration.ofHours(24), Duration.ofDays(30)),
                new IdentityProperties.Admin(Duration.ofMinutes(15), Duration.ofHours(8), Duration.ofMinutes(5),
                        Duration.ofMinutes(10), Duration.ofMinutes(5), 5),
                Duration.ofMinutes(10), Duration.ofMinutes(15), Duration.ofHours(24), totp, 10,
                new IdentityProperties.Telegram(BOT_TOKEN, Duration.ofMinutes(5), Duration.ofSeconds(30), Duration.ofHours(24), 4096),
                new IdentityProperties.Cookies(false, "tc_sid", "/api/v1/seller", "tc_asid", "/api/v1/admin", "tc_rd",
                        "/api/v1/seller/auth", "tc_csrf"),
                new IdentityProperties.Urls("http://localhost:3001", "http://localhost:3002"),
                throttle, "provisional-2026-12");
    }
}
