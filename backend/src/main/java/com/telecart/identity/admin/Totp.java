package com.telecart.identity.admin;

import com.eatthepath.otp.TimeBasedOneTimePasswordGenerator;
import com.telecart.identity.config.IdentityProperties;
import com.telecart.platform.crypto.Digests;
import com.telecart.platform.crypto.SecureTokens;
import org.apache.commons.codec.binary.Base32;
import org.springframework.stereotype.Component;

import javax.crypto.spec.SecretKeySpec;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.time.Clock;
import java.time.Instant;
import java.util.Locale;
import java.util.OptionalLong;

/**
 * RFC 6238 TOTP (HMAC-SHA-1, 6 digits, 30-second step: the parameters authenticator apps support
 * universally). Accepts the current step and at most one previous step (OWASP MFA cheat sheet);
 * returns the matched step so the caller can refuse reuse (RFC 6238 §5.2).
 */
@Component
public class Totp {

    private static final int SECRET_BYTES = 20;

    private final TimeBasedOneTimePasswordGenerator generator;
    private final IdentityProperties.Totp config;
    private final Clock clock;

    public Totp(IdentityProperties properties, Clock clock) {
        this.config = properties.totp();
        this.generator = new TimeBasedOneTimePasswordGenerator(config.period(), config.digits());
        this.clock = clock;
    }

    public byte[] newSecret() {
        return SecureTokens.randomBytes(SECRET_BYTES);
    }

    public String otpauthUri(String issuer, String account, byte[] secret) {
        String label = URLEncoder.encode(issuer + ":" + account, StandardCharsets.UTF_8).replace("+", "%20");
        return "otpauth://totp/" + label + "?secret=" + base32(secret) + "&issuer="
                + URLEncoder.encode(issuer, StandardCharsets.UTF_8) + "&algorithm=SHA1&digits=" + config.digits()
                + "&period=" + config.period().toSeconds();
    }

    /** The step of a matching code that is newer than {@code lastUsedStep}, if any. */
    public OptionalLong verify(byte[] secret, String code, Long lastUsedStep) {
        if (code == null || !code.matches("^[0-9]{" + config.digits() + "}$")) {
            return OptionalLong.empty();
        }
        long now = clock.instant().getEpochSecond() / config.period().toSeconds();
        SecretKeySpec key = new SecretKeySpec(secret, "HmacSHA1");
        for (long step = now; step >= now - config.allowedPastSteps(); step--) {
            String expected = generate(key, step);
            if (Digests.equal(expected.getBytes(StandardCharsets.US_ASCII), code.getBytes(StandardCharsets.US_ASCII))
                    && (lastUsedStep == null || step > lastUsedStep)) {
                return OptionalLong.of(step);
            }
        }
        return OptionalLong.empty();
    }

    /** For tests and the signed-fixture tooling only: the code for a given instant. */
    public String codeAt(byte[] secret, Instant instant) {
        return generate(new SecretKeySpec(secret, "HmacSHA1"), instant.getEpochSecond() / config.period().toSeconds());
    }

    private String generate(SecretKeySpec key, long step) {
        try {
            int value = generator.generateOneTimePassword(key, Instant.ofEpochSecond(step * config.period().toSeconds()));
            return String.format(Locale.ROOT, "%0" + config.digits() + "d", value);
        } catch (InvalidKeyException e) {
            throw new IllegalStateException(e);
        }
    }

    static String base32(byte[] secret) {
        return new Base32().encodeToString(secret).replace("=", "");
    }
}
