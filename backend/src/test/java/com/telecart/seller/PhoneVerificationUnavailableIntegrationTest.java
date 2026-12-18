package com.telecart.seller;

import com.telecart.identity.IdentityIntegrationTestSupport;
import com.telecart.support.HttpClientSession;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** TOD-09 / OI-004: without an approved provider, phone verification is unavailable, never simulated. */
class PhoneVerificationUnavailableIntegrationTest extends IdentityIntegrationTestSupport {

    @Test
    void phoneVerificationIsUnavailableAndNothingIsMarkedVerified() {
        String username = uniqueUsername();
        HttpClientSession client = registeredSeller(username);
        HttpClientSession.Response r = client.post("/api/v1/seller/verification/phone-challenges", Map.of("phoneE164", "012 345 678"));
        assertThat(r.status()).isEqualTo(503);
        assertThat(r.code()).isEqualTo("PROVIDER_UNAVAILABLE");
        assertThat(client.get("/api/v1/seller/account").body().get("phoneVerified").asBoolean()).isFalse();
        assertThat(jdbc.sql("SELECT count(*) FROM phone_verification_challenge WHERE seller_id = :s").param("s", sellerId(username))
                .query(Integer.class).single()).isZero();
    }
}
