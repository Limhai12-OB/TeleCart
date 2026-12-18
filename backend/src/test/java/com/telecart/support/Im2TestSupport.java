package com.telecart.support;

import com.telecart.identity.IdentityIntegrationTestSupport;
import com.telecart.identity.admin.AdministratorProvisioning;
import com.telecart.identity.admin.Totp;
import com.telecart.seller.PhoneVerificationProvider;
import org.apache.commons.codec.binary.Base32;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicLong;

/**
 * IM2 test fixtures. The phone provider below exists only in tests: it records the code it would
 * deliver so a test can play the seller who received it. No such bean exists at runtime (TOD-09).
 */
@Import(Im2TestSupport.TestPhoneProviderConfiguration.class)
public abstract class Im2TestSupport extends IdentityIntegrationTestSupport {

    protected static final String ADMIN_PASSWORD = "granite meadow signal 4040";
    private static final AtomicLong UPDATE_IDS = new AtomicLong(ThreadLocalRandom.current().nextLong(1_000_000L, 1_000_000_000L));
    private static final AtomicLong TELEGRAM_USERS = new AtomicLong(ThreadLocalRandom.current().nextLong(10_000_000L, 900_000_000L));

    public static final class TestPhoneProvider implements PhoneVerificationProvider {
        public final Map<String, String> lastCode = new ConcurrentHashMap<>();

        @Override
        public String method() {
            return "SMS";
        }

        @Override
        public void deliver(String phoneE164, String code) {
            lastCode.put(phoneE164, code);
        }
    }

    @TestConfiguration
    public static class TestPhoneProviderConfiguration {
        @Bean
        TestPhoneProvider testPhoneProvider() {
            return new TestPhoneProvider();
        }
    }

    public record Admin(UUID id, byte[] secret, HttpClientSession client) {
    }

    public record Seller(String username, UUID id, HttpClientSession client, long telegramUserId) {
    }

    @Autowired
    protected TestPhoneProvider phones;

    @Autowired
    protected AdministratorProvisioning provisioning;

    @Autowired
    protected Totp totp;

    @Autowired
    protected com.telecart.platform.tenant.TenantTransactions tenants;

    /** Reads tenant tables with explicit platform scope (RLS otherwise hides them from the test's app connection). */
    protected <T> T platform(java.util.function.Supplier<T> work) {
        return tenants.inPlatformScope(work);
    }

    @BeforeEach
    void clearIm2Throttles() {
        jdbc.sql("DELETE FROM auth_throttle").update();
    }

    protected static long newTelegramUser() {
        return TELEGRAM_USERS.incrementAndGet();
    }

    protected HttpClientSession webhookClient() {
        return new HttpClientSession(mvc, null);
    }

    protected HttpClientSession.Response telegramUpdate(Map<String, Object> update, String secret) {
        return webhookClient().send(HttpMethod.POST, "/api/v1/integrations/telegram/webhook", update,
                secret == null ? Map.of() : Map.of("X-Telegram-Bot-Api-Secret-Token", secret));
    }

    protected Map<String, Object> startMessage(long updateId, long userId, long chatId, String chatType, String text) {
        return Map.of("update_id", updateId, "message", Map.of("message_id", 1, "date", 1,
                "from", Map.of("id", userId, "is_bot", false, "first_name", "Test", "language_code", "en"),
                "chat", Map.of("id", chatId, "type", chatType), "text", text));
    }

    protected long nextUpdateId() {
        return UPDATE_IDS.incrementAndGet();
    }

    /** Completes the bot deep link of {@code url} from Telegram user {@code userId} (private chat). */
    protected HttpClientSession.Response completeDeepLink(String url, long userId) {
        String payload = url.substring(url.indexOf("?start=") + 7);
        return telegramUpdate(startMessage(nextUpdateId(), userId, userId, "private", "/start " + payload), TEST_WEBHOOK_SECRET);
    }

    protected Seller sellerWithTelegram() {
        String username = uniqueUsername();
        HttpClientSession client = registeredSeller(username);
        UUID id = sellerId(username);
        long tg = newTelegramUser();
        HttpClientSession.Response link = client.post("/api/v1/seller/verification/telegram-links", null);
        if (link.status() != 201) {
            throw new IllegalStateException("telegram link: " + link.status() + " " + link.body());
        }
        HttpClientSession.Response done = completeDeepLink(link.body().get("url").asString(), tg);
        if (done.status() != 204) {
            throw new IllegalStateException("webhook: " + done.status());
        }
        return new Seller(username, id, client, tg);
    }

    /** Phone verification through the approved Telegram contact flow (RD-K01), as a real seller would do it. */
    protected void verifyPhone(Seller seller, String phone) {
        HttpClientSession.Response started = seller.client().post("/api/v1/seller/verification/phone-challenges", Map.of("phoneE164", phone));
        if (started.status() != 200) {
            throw new IllegalStateException("phone start: " + started.status() + " " + started.body());
        }
        String link = started.body().get("telegramLink").asString();
        telegramUpdate(startMessage(nextUpdateId(), seller.telegramUserId(), seller.telegramUserId(), "private",
                "/start " + link.substring(link.indexOf("start=") + 6)), TEST_WEBHOOK_SECRET);
        HttpClientSession.Response shared = shareContact(seller.telegramUserId(), seller.telegramUserId(), phone.replace("+", ""), false);
        if (shared.status() != 204) {
            throw new IllegalStateException("contact: " + shared.status());
        }
    }

    /** A contact message sent to the bot by {@code fromUser}. */
    protected HttpClientSession.Response shareContact(long fromUser, Long contactUser, String phone, boolean forwarded) {
        java.util.Map<String, Object> contact = new java.util.HashMap<>(Map.of("phone_number", phone, "first_name", "Test"));
        if (contactUser != null) {
            contact.put("user_id", contactUser);
        }
        java.util.Map<String, Object> message = new java.util.HashMap<>(Map.of("message_id", 2, "date", 1,
                "from", Map.of("id", fromUser, "is_bot", false, "first_name", "Test", "language_code", "en"),
                "chat", Map.of("id", fromUser, "type", "private"), "contact", contact));
        if (forwarded) {
            message.put("forward_origin", Map.of("type", "hidden_user", "date", 1, "sender_user_name", "Someone"));
        }
        return telegramUpdate(Map.of("update_id", nextUpdateId(), "message", message), TEST_WEBHOOK_SECRET);
    }

    protected static String uniquePhone() {
        return "+8551" + ThreadLocalRandom.current().nextInt(1_000_000, 9_999_999);
    }

    protected HttpClientSession.Response submit(Seller seller) {
        return seller.client().send(HttpMethod.POST, "/api/v1/seller/verification/submissions", Map.of(),
                Map.of("Idempotency-Key", UUID.randomUUID().toString()));
    }

    /** A seller approved through the real flow: Telegram, phone, submission and an administrator decision. */
    protected Seller approvedSeller(Admin admin) {
        Seller seller = sellerWithTelegram();
        verifyPhone(seller, uniquePhone());
        HttpClientSession.Response submitted = submit(seller);
        if (submitted.status() != 201) {
            throw new IllegalStateException("submit: " + submitted.status() + " " + submitted.body());
        }
        UUID submission = jdbc.sql("SELECT id FROM seller_verification WHERE seller_id = :s").param("s", seller.id()).query(UUID.class).single();
        HttpClientSession.Response decided = admin.client().send(HttpMethod.POST, "/api/v1/admin/verification-submissions/" + submission
                + "/decision", Map.of("decision", "APPROVE"), Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        if (decided.status() != 200) {
            throw new IllegalStateException("approve: " + decided.status() + " " + decided.body());
        }
        return seller;
    }

    protected Admin enrolledAdmin() {
        String username = "ops." + UUID.randomUUID().toString().substring(0, 8);
        provisioning.provision(username, "Ops Admin", ADMIN_PASSWORD.toCharArray());
        HttpClientSession client = admin();
        client.post("/api/v1/admin/auth/login", Map.of("username", username, "password", ADMIN_PASSWORD));
        String uri = client.post("/api/v1/admin/auth/mfa-enrolment", null).body().get("otpauthUri").asString();
        String encoded = uri.substring(uri.indexOf("secret=") + 7, uri.indexOf('&', uri.indexOf("secret=")));
        byte[] secret = new Base32().decode(encoded);
        HttpClientSession.Response confirmed = client.post("/api/v1/admin/auth/mfa-enrolment/confirmation",
                Map.of("code", totp.codeAt(secret, clock.instant())));
        if (confirmed.status() != 200) {
            throw new IllegalStateException("enrol: " + confirmed.status() + " " + confirmed.body());
        }
        UUID id = jdbc.sql("SELECT id FROM administrator WHERE username = :u").param("u", username).query(UUID.class).single();
        return new Admin(id, secret, client);
    }

    protected HttpClientSession.Response createStore(HttpClientSession client, String name, String slug, String currency) {
        return client.send(HttpMethod.POST, "/api/v1/seller/stores", Map.of("name", name, "slug", slug, "primaryCurrency", currency),
                Map.of("Idempotency-Key", UUID.randomUUID().toString()));
    }

    protected static String uniqueSlug() {
        return "shop-" + UUID.randomUUID().toString().substring(0, 8);
    }

    /** Test fixture through the migration owner, used only where the product cannot reach a state in IM2. */
    protected static void ownerExecute(String sql) {
        try (Connection c = ownerConnection(); Statement s = c.createStatement()) {
            s.execute("SET search_path = telecart");
            s.execute("SELECT set_config('app.scope', 'platform', false)");
            s.execute(sql);
        } catch (SQLException e) {
            throw new IllegalStateException(e);
        }
    }

    protected static byte[] png(int width, int height) {
        BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        image.setRGB(0, 0, 0x336699);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try {
            javax.imageio.ImageIO.write(image, "png", out);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        return out.toByteArray();
    }

    protected static byte[] pdf() {
        return "%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n"
                .getBytes(java.nio.charset.StandardCharsets.US_ASCII);
    }
}
