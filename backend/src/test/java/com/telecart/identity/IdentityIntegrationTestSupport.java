package com.telecart.identity;

import com.telecart.identity.mail.IdentityMail;
import com.telecart.platform.crypto.SecretBox;
import com.telecart.support.HttpClientSession;
import com.telecart.support.MutableClock;
import com.telecart.support.PostgresTestSupport;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;

/** Shared context for identity integration tests: real PostgreSQL, real security chain, movable clock. */
@SpringBootTest(properties = "telecart.environment=test")
@AutoConfigureMockMvc
@Import(IdentityIntegrationTestSupport.ClockConfiguration.class)
public abstract class IdentityIntegrationTestSupport extends PostgresTestSupport {

    public static final String SELLER_ORIGIN = "http://localhost:3001";
    public static final String ADMIN_ORIGIN = "http://localhost:3002";
    public static final String CUSTOMER_ORIGIN = "http://localhost:3000";
    public static final String STRONG_PASSWORD = "lantern orbit cashew 2026";

    @TestConfiguration(proxyBeanMethods = false)
    static class ClockConfiguration {
        @Bean
        @Primary
        MutableClock testClock() {
            return new MutableClock();
        }
    }

    @Autowired
    protected MockMvc mvc;
    @Autowired
    protected MutableClock clock;
    @Autowired
    protected JdbcClient jdbc;
    @Autowired
    protected SecretBox secrets;
    @Autowired
    protected com.telecart.platform.web.RequestRateLimits rateLimits;

    protected final JsonMapper json = JsonMapper.builder().build();

    @BeforeEach
    void resetIdentityState() {
        clock.reset();
        jdbc.sql("DELETE FROM auth_throttle").update();
        rateLimits.reset();
    }

    protected HttpClientSession seller() {
        HttpClientSession client = new HttpClientSession(mvc, SELLER_ORIGIN);
        client.primeCsrf("/api/v1/seller/auth/session");
        return client;
    }

    protected HttpClientSession admin() {
        HttpClientSession client = new HttpClientSession(mvc, ADMIN_ORIGIN);
        client.primeCsrf("/api/v1/admin/auth/session");
        return client;
    }

    protected static String uniqueUsername() {
        return "s" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    }

    /** Registers a seller through the API; returns the registered client (signed in). */
    protected HttpClientSession registeredSeller(String username) {
        HttpClientSession client = seller();
        HttpClientSession.Response r = client.post("/api/v1/seller/registrations", Map.of("username", username,
                "password", STRONG_PASSWORD, "recoveryEmail", username + "@example.test", "acceptedTermsVersion", "provisional-2026-12"));
        if (r.status() != 201) {
            throw new IllegalStateException("registration failed: " + r.status() + " " + r.body());
        }
        client.csrf(r.body().get("csrfToken").asString());
        return client;
    }

    protected UUID sellerId(String username) {
        return jdbc.sql("SELECT id FROM seller_account WHERE username_normalized = :u").param("u", username.toLowerCase())
                .query(UUID.class).single();
    }

    /** Opens the most recent sealed identity email of an account (as the dispatcher would). */
    protected JsonNode latestMail(UUID accountId, String template) {
        String payload = jdbc.sql("""
                SELECT CAST(payload AS text) FROM outbox_event WHERE aggregate_id = :a AND event_type = :t
                   AND payload ->> 'template' = :tpl ORDER BY id DESC LIMIT 1
                """).param("a", accountId).param("t", IdentityMail.EVENT_TYPE).param("tpl", template).query(String.class).single();
        JsonNode node = json.readTree(payload);
        byte[] opened = secrets.open(Base64.getDecoder().decode(node.get(IdentityMail.SEALED_FIELD).asString()), IdentityMail.AAD);
        return json.readTree(new String(opened, StandardCharsets.UTF_8));
    }

    protected String tokenFromLatestMail(UUID accountId, String template) {
        String link = latestMail(accountId, template).get("link").asString();
        return link.substring(link.indexOf("#token=") + 7);
    }

    protected void verifyRecoveryEmail(HttpClientSession client, UUID sellerId) {
        String token = tokenFromLatestMail(sellerId, "EMAIL_VERIFICATION");
        HttpClientSession.Response r = client.post("/api/v1/seller/account/recovery-email/confirmations", Map.of("token", token));
        if (r.status() != 200) {
            throw new IllegalStateException("verification failed: " + r.status() + " " + r.body());
        }
    }
}
