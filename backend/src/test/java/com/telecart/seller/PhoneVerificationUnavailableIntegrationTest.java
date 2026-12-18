package com.telecart.seller;

import com.telecart.identity.IdentityIntegrationTestSupport;
import com.telecart.support.HttpClientSession;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** No SMS provider exists at runtime (OI-004): requesting SMS is refused and nothing is simulated. Telegram contact (RD-K01) needs Telegram first. */
class PhoneVerificationUnavailableIntegrationTest extends IdentityIntegrationTestSupport {

    @Test
    void phoneVerificationIsUnavailableAndNothingIsMarkedVerified() {
        String username = uniqueUsername();
        HttpClientSession client = registeredSeller(username);
        HttpClientSession.Response r = client.post("/api/v1/seller/verification/phone-challenges",
                Map.of("phoneE164", "012 345 678", "method", "SMS"));
        assertThat(r.status()).isEqualTo(503);
        assertThat(r.code()).isEqualTo("PROVIDER_UNAVAILABLE");
        HttpClientSession.Response telegram = client.post("/api/v1/seller/verification/phone-challenges", Map.of("phoneE164", "012 345 678"));
        assertThat(telegram.code()).isEqualTo("VERIFICATION_INCOMPLETE");
        assertThat(client.get("/api/v1/seller/account").body().get("phoneVerified").asBoolean()).isFalse();
        assertThat(jdbc.sql("SELECT count(*) FROM phone_verification_challenge WHERE seller_id = :s").param("s", sellerId(username))
                .query(Integer.class).single()).isZero();
    }
}
