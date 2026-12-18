package com.telecart.identity.admin;

import com.telecart.identity.IdentityTestProperties;
import com.telecart.identity.config.IdentityProperties;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;

/** RFC 6238 behaviour: Appendix B test vectors, window of current and one previous step, replay refusal. */
class TotpTest {

    private static final byte[] RFC_SECRET = "12345678901234567890".getBytes(StandardCharsets.US_ASCII);

    private static Totp totp(int digits, Instant now) {
        IdentityProperties props = IdentityTestProperties.withTotp(new IdentityProperties.Totp(digits, Duration.ofSeconds(30), 1));
        return new Totp(props, Clock.fixed(now, ZoneOffset.UTC));
    }

    @Test
    void matchesRfc6238Sha1TestVectors() {
        Totp t = totp(8, Instant.EPOCH);
        assertThat(t.codeAt(RFC_SECRET, Instant.ofEpochSecond(59))).isEqualTo("94287082");
        assertThat(t.codeAt(RFC_SECRET, Instant.ofEpochSecond(1111111109))).isEqualTo("07081804");
        assertThat(t.codeAt(RFC_SECRET, Instant.ofEpochSecond(1234567890))).isEqualTo("89005924");
        assertThat(t.codeAt(RFC_SECRET, Instant.ofEpochSecond(20000000000L))).isEqualTo("65353130");
    }

    @Test
    void acceptsCurrentAndOnePreviousStepOnly() {
        Instant now = Instant.ofEpochSecond(1_797_552_015L);
        Totp t = totp(6, now);
        long step = now.getEpochSecond() / 30;
        assertThat(t.verify(RFC_SECRET, t.codeAt(RFC_SECRET, now), null)).hasValue(step);
        assertThat(t.verify(RFC_SECRET, t.codeAt(RFC_SECRET, now.minusSeconds(30)), null)).hasValue(step - 1);
        assertThat(t.verify(RFC_SECRET, t.codeAt(RFC_SECRET, now.minusSeconds(60)), null)).isEmpty();
        assertThat(t.verify(RFC_SECRET, t.codeAt(RFC_SECRET, now.plusSeconds(30)), null)).isEmpty();
        assertThat(t.verify(RFC_SECRET, "12345", null)).isEmpty();
        assertThat(t.verify(RFC_SECRET, "abcdef", null)).isEmpty();
    }

    @Test
    void refusesACodeWhoseStepWasAlreadyUsed() {
        Instant now = Instant.ofEpochSecond(1_797_552_015L);
        Totp t = totp(6, now);
        long step = now.getEpochSecond() / 30;
        String code = t.codeAt(RFC_SECRET, now);
        assertThat(t.verify(RFC_SECRET, code, step)).isEmpty();
        assertThat(t.verify(RFC_SECRET, t.codeAt(RFC_SECRET, now.minusSeconds(30)), step - 1)).isEmpty();
    }

    @Test
    void buildsAnOtpauthUriForAuthenticatorApps() {
        Totp t = totp(6, Instant.EPOCH);
        assertThat(t.otpauthUri("TeleCart", "ops.admin", RFC_SECRET)).isEqualTo(
                "otpauth://totp/TeleCart%3Aops.admin?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=TeleCart&algorithm=SHA1&digits=6&period=30");
    }
}
