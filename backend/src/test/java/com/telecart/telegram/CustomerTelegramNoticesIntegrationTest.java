package com.telecart.telegram;

import com.sun.net.httpserver.HttpServer;
import com.telecart.identity.CustomerMessaging;
import com.telecart.ordering.CustomerNoticeSender;
import com.telecart.ordering.CustomerOrderNotices;
import com.telecart.platform.crypto.SecretBox;
import com.telecart.platform.outbox.ClaimedOutboxEvent;
import com.telecart.platform.outbox.OutboxStore;
import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im3TestSupport;
import com.telecart.support.TelegramTestSigner;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * PROMPT-016C, RD-T01: customer Telegram order notices. The messaging permission, the destination (always the order
 * customer's own validated Telegram user id), minimal content without bank details or pickup codes, one {@code web_app}
 * button, Blocked on a 403 or a bot block, and provider failures that never roll back the order. Real PostgreSQL; the
 * Telegram Bot API is a local stub HTTP server (no real message is ever sent; delivery stays disabled in the application
 * context). Synthetic data only.
 */
class CustomerTelegramNoticesIntegrationTest extends Im3TestSupport {

    private static final String ACCOUNT = "000111222333";
    private static final String CUSTOMER_APP = "https://customer-app.invalid/app";

    @Autowired
    CustomerOrderNotices notices;

    @Autowired
    OrderNoticeRelay relay;

    @Autowired
    CustomerMessaging messaging;

    @Autowired
    TelegramMessages messages;

    @Autowired
    OutboxStore outbox;

    @Autowired
    BotLinks links;

    @Autowired
    JsonMapper json;

    @Autowired
    PlatformTransactionManager tm;

    @Autowired
    SecretBox secrets;

    @Autowired
    com.telecart.audit.AuditRecorder audit;

    private HttpServer stub;
    private final List<String> requests = new CopyOnWriteArrayList<>();
    private final AtomicInteger stubStatus = new AtomicInteger(200);

    record Live(Shop shop, String slug) {
        String store() {
            return "/api/v1/customer/stores/" + slug;
        }

        String orders() {
            return shop.base() + "/orders";
        }
    }

    record Buyer(HttpClientSession client, long telegramUserId, UUID customerId) {
    }

    record Placed(String orderId, String reference) {
    }

    @BeforeEach
    void startStub() throws Exception {
        stub = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        stub.createContext("/", exchange -> {
            requests.add(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            int status = stubStatus.get();
            byte[] answer = (status == 200 ? "{\"ok\":true,\"result\":{}}" : "{\"ok\":false}").getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, answer.length);
            exchange.getResponseBody().write(answer);
            exchange.close();
        });
        stub.start();
    }

    @AfterEach
    void stopStub() {
        stub.stop(0);
    }

    // ================================================================ fixtures

    private TelegramProperties stubProperties(String customerAppUrl) {
        return new TelegramProperties("telecart_test_bot", "test-only-bot-token", null, "http://127.0.0.1:" + stub.getAddress().getPort(),
                true, false, 0, null, customerAppUrl);
    }

    private TelegramMessageDispatcher dispatcher() {
        return new TelegramMessageDispatcher(outbox, stubProperties(null), links, json, tm, clock, messaging, audit);
    }

    private Live orderableStore() {
        Shop shop = shop("USD");
        makeOrderable(shop);
        String slug = shop.seller().client().get(shop.base()).body().get("slug").asString();
        ownerExecute("UPDATE store SET status = 'PUBLISHED', published_at = COALESCE(published_at, now()) WHERE id = '" + shop.storeId() + "'");
        return new Live(shop, slug);
    }

    private void bankTransfer(Live live) {
        UUID storeId = live.shop().storeId();
        UUID seller = live.shop().seller().id();
        inStore(live.shop(), () -> {
            UUID configId = UUID.randomUUID();
            jdbc.sql("INSERT INTO payment_method_config (id, store_id, method, enabled, status) VALUES (:id, :s, 'BANK_TRANSFER', false, 'DISABLED')")
                    .param("id", configId).param("s", storeId).update();
            UUID historyId = UUID.randomUUID();
            jdbc.sql("""
                    INSERT INTO payment_method_config_history (id, store_id, config_id, change_type, values_ciphertext, changed_by,
                        reauthenticated_at, flagged, occurred_at) VALUES (:id, :s, :c, 'DETAILS', :v, :a, now(), false, now())
                    """).param("id", historyId).param("s", storeId).param("c", configId)
                    .param("v", secrets.seal(("{\"accountName\":\"Synthetic Holder\",\"bankName\":\"Synthetic Bank\",\"accountNumber\":\"" + ACCOUNT
                            + "\",\"khqrObjectId\":null}").getBytes(StandardCharsets.UTF_8), "payment_method_config_history")).param("a", seller).update();
            jdbc.sql("""
                    UPDATE payment_method_config SET enabled = true, status = 'ACTIVE', account_name = 'Synthetic Holder', bank_name = 'Synthetic Bank',
                           account_number_ciphertext = :ac, account_number_last4 = '2333', verified_history_id = :h WHERE id = :id
                    """).param("ac", secrets.seal(ACCOUNT.getBytes(StandardCharsets.UTF_8), "payment_method_config")).param("h", historyId)
                    .param("id", configId).update();
            return null;
        });
    }

    private String product(Live live, String name, String price, int stock) {
        Response p = createProduct(live.shop(), name, price, "USD");
        String id = p.body().get("productId").asString();
        String sku = firstSku(p);
        assertThat(adjust(live.shop(), sku, "RESTOCK", Integer.toString(stock), "Synthetic stock").status()).isEqualTo(201);
        assertThat(transition(live.shop(), id, "ACTIVATE").status()).isEqualTo(200);
        return sku;
    }

    private Buyer buyer() {
        long user = newTelegramUser();
        String initData = TelegramTestSigner.sign(TEST_BOT_TOKEN, user, "Dara Synthetic", "en", clock.instant(), null);
        Response created = new HttpClientSession(mvc, CUSTOMER_ORIGIN).post("/api/v1/customer/auth/telegram-sessions", Map.of("initData", initData));
        assertThat(created.status()).isEqualTo(201);
        HttpClientSession client = new HttpClientSession(mvc, CUSTOMER_ORIGIN).bearer(created.body().get("accessToken").asString());
        UUID id = platform(() -> jdbc.sql("SELECT id FROM customer_identity WHERE telegram_user_id = :u").param("u", user).query(UUID.class).single());
        return new Buyer(client, user, id);
    }

    private static Response permission(Buyer b, String decision) {
        return b.client().put("/api/v1/customer/notification-permission", Map.of("decision", decision));
    }

    private Placed place(Buyer b, Live live, String sku, String payment) {
        HttpClientSession c = b.client();
        rateLimits.reset();
        assertThat(c.put(live.store() + "/cart/items/" + sku, Map.of("quantity", 1)).status()).isEqualTo(200);
        JsonNode quote = c.post(live.store() + "/checkout/quotes", Map.of()).body();
        List<Map<String, Object>> items = new ArrayList<>();
        for (JsonNode line : quote.get("items")) {
            items.add(Map.of("skuId", line.get("skuId").asString(), "quantity", line.get("quantity").asInt(), "unitPrice",
                    Map.of("amount", line.get("unitPrice").get("amount").asString(), "currency", line.get("unitPrice").get("currency").asString())));
        }
        Map<String, Object> body = new HashMap<>();
        body.put("fulfillmentMethod", "PICKUP");
        body.put("paymentMethod", payment);
        body.put("contactName", "Dara Synthetic");
        body.put("contactPhone", "012 345 678");
        body.put("reviewedItems", items);
        body.put("reviewedSubtotal", Map.of("amount", quote.get("merchandiseTotal").get("amount").asString(), "currency",
                quote.get("merchandiseTotal").get("currency").asString()));
        body.put("acceptedPolicyVersionId", quote.get("policyVersionId").asString());
        Response r = c.send(HttpMethod.POST, live.store() + "/orders", body, Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(r.status()).as(String.valueOf(r.body())).isEqualTo(201);
        return new Placed(r.body().get("orderId").asString(), r.body().get("reference").asString());
    }

    private static Response sellerCmd(Live live, Placed o, String path, Map<String, Object> extra) {
        long version = live.shop().seller().client().get(live.orders() + "/" + o.orderId()).body().get("version").asLong();
        Map<String, Object> body = new HashMap<>(extra);
        body.put("expectedVersion", version);
        return live.shop().seller().client().send(HttpMethod.POST, live.orders() + "/" + o.orderId() + "/" + path, body, idem());
    }

    /** Outbox events are claimed in order per order (aggregate), one step at a time, so a few rounds are needed. */
    private void drain() {
        for (int i = 0; i < 30; i++) { // 20 events per run; earlier tests' events may still be queued
            relay.relay();
            notices.process();
        }
    }

    /** Queued customer messages (telegram.message.requested) for this customer, oldest first. */
    private List<JsonNode> queued(UUID customerId) {
        return platform(() -> jdbc.sql("""
                SELECT CAST(payload AS text) FROM outbox_event WHERE event_type = 'telegram.message.requested' AND payload ->> 'customerId' = :c
                 ORDER BY occurred_at, id
                """).param("c", customerId.toString()).query(String.class).list()).stream().map(json::readTree).toList();
    }

    private List<UUID> queuedIds(UUID customerId) {
        return platform(() -> jdbc.sql("""
                SELECT id FROM outbox_event WHERE event_type = 'telegram.message.requested' AND payload ->> 'customerId' = :c ORDER BY occurred_at, id
                """).param("c", customerId.toString()).query(UUID.class).list());
    }

    private ClaimedOutboxEvent claimed(UUID eventId) {
        return platform(() -> jdbc.sql("""
                SELECT id, event_type, event_version, aggregate_type, aggregate_id, store_id, CAST(payload AS text), correlation_id, attempts
                  FROM outbox_event WHERE id = :id
                """).param("id", eventId).query((rs, n) -> new ClaimedOutboxEvent(rs.getObject(1, UUID.class), rs.getString(2), rs.getInt(3),
                rs.getString(4), rs.getObject(5, UUID.class), rs.getObject(6, UUID.class), rs.getString(7), rs.getString(8), rs.getInt(9))).single());
    }

    private List<String> noticeOutcomes(Placed o, String notice) {
        return platform(() -> jdbc.sql("""
                SELECT outcome || ':' || coalesce(reason, '-') FROM audit_event WHERE action = 'order.customer_notice' AND target_id = :o
                   AND details ->> 'notice' = :n ORDER BY sequence_no
                """).param("o", o.orderId()).param("n", notice).query(String.class).list());
    }

    private String status(Buyer b) {
        return b.client().get("/api/v1/customer/notification-permission").body().get("status").asString();
    }

    // ================================================================ (19) declined permission

    @Test
    void declinedPermissionDoesNotBlockCheckout() {
        Live live = orderableStore();
        String sku = product(live, "Synthetic lamp", "5.00", 5);
        Buyer b = buyer();
        JsonNode first = b.client().get("/api/v1/customer/notification-permission").body();
        assertThat(first.get("status").asString()).isEqualTo("NOT_ASKED");
        assertThat(first.get("mayPrompt").asBoolean()).isTrue();
        assertThat(permission(b, "MAYBE").status()).isEqualTo(422);
        JsonNode declined = permission(b, "DECLINED").body();
        assertThat(declined.get("status").asString()).isEqualTo("DECLINED");
        assertThat(declined.get("mayPrompt").asBoolean()).isFalse();

        Placed o = place(b, live, sku, "CASH_ON_PICKUP");
        drain();
        assertThat(noticeOutcomes(o, "SUBMITTED")).containsExactly("REFUSED:MESSAGING_NOT_ALLOWED");
        assertThat(queued(b.customerId())).isEmpty();
        // Without a session the permission is not reachable.
        assertThat(new HttpClientSession(mvc, CUSTOMER_ORIGIN).get("/api/v1/customer/notification-permission").status()).isEqualTo(401);
    }

    // ================================================================ (20) allowed customer

    @Test
    void allowedCustomerGetsAMinimalMessageWithOneViewOrderButton() {
        Live live = orderableStore();
        bankTransfer(live);
        String sku = product(live, "Synthetic kettle", "12.50", 5);
        Buyer b = buyer();
        assertThat(permission(b, "ALLOWED").body().get("status").asString()).isEqualTo("ALLOWED");
        Placed o = place(b, live, sku, "BANK_TRANSFER");
        drain();
        assertThat(noticeOutcomes(o, "SUBMITTED")).containsExactly("SUCCESS:-");
        List<JsonNode> sent = queued(b.customerId());
        assertThat(sent).hasSize(1);
        assertThat(sent.get(0).get("chatId").asLong()).isEqualTo(b.telegramUserId());
        assertThat(sent.get(0).get("text").asString()).contains(o.reference());
        // The application context has no Customer Mini App address configured: no button.
        assertThat(sent.get(0).has("webAppUrl")).isFalse();

        assertThat(sellerCmd(live, o, "acceptance", Map.of()).status()).isEqualTo(200);
        // Delivered while the payment is still awaited; a later one would be skipped as stale (L10).
        drain();
        assertThat(sellerCmd(live, o, "payment/verification", Map.of("amountReceived", "12.50", "checklist", Map.of("fundsInOwnAccount", true,
                "amountMatches", true, "currencyMatches", true, "recipientMatches", true))).status()).isEqualTo(200);
        assertThat(sellerCmd(live, o, "fulfillment/ready-for-pickup", Map.of()).status()).isEqualTo(200);
        drain();
        String code = b.client().get(live.store() + "/orders/" + o.reference()).body().get("pickupCode").asString();
        assertThat(noticeOutcomes(o, "PAYMENT_INSTRUCTIONS")).containsExactly("SUCCESS:-");
        assertThat(noticeOutcomes(o, "READY_FOR_PICKUP")).containsExactly("SUCCESS:-");
        List<JsonNode> all = queued(b.customerId());
        assertThat(all).hasSizeGreaterThanOrEqualTo(5);
        for (JsonNode message : all) {
            String text = message.get("text").asString();
            assertThat(text).doesNotContain(ACCOUNT).doesNotContain("2333").doesNotContain(code).doesNotContain("Synthetic Holder")
                    .doesNotContain("Synthetic Bank");
            assertThat(message.get("chatId").asLong()).isEqualTo(b.telegramUserId());
        }

        // With a configured HTTPS address: exactly one web_app button with the store slug and order reference only.
        CustomerTelegramNotices withButton = new CustomerTelegramNotices(messaging, messages, stubProperties(CUSTOMER_APP));
        new TransactionTemplate(tm).executeWithoutResult(s -> assertThat(withButton.send(new CustomerNoticeSender.CustomerNotice(
                live.shop().storeId(), UUID.fromString(o.orderId()), b.customerId(), "Synthetic Store", live.slug(), o.reference(),
                "READY_FOR_PICKUP", null, null)).queued()).isTrue());
        List<UUID> ids = queuedIds(b.customerId());
        ClaimedOutboxEvent last = claimed(ids.get(ids.size() - 1));
        requests.clear();
        dispatcher().send(last);
        assertThat(requests).hasSize(1);
        JsonNode body = json.readTree(requests.get(0));
        assertThat(body.get("chat_id").asLong()).isEqualTo(b.telegramUserId());
        assertThat(body.get("text").asString()).contains(o.reference()).doesNotContain(code).doesNotContain(ACCOUNT);
        JsonNode keyboard = body.get("reply_markup").get("inline_keyboard");
        assertThat(keyboard.size()).isEqualTo(1);
        assertThat(keyboard.get(0).size()).isEqualTo(1);
        assertThat(keyboard.get(0).get(0).get("text").asString()).isEqualTo("View order");
        assertThat(keyboard.get(0).get(0).get("web_app").get("url").asString())
                .isEqualTo(CUSTOMER_APP + "?store=" + live.slug() + "&order=" + o.reference());
        // A non-HTTPS address is never used.
        assertThat(new CustomerTelegramNotices(messaging, messages, stubProperties("http://customer-app.invalid/app")).viewUrl(
                new CustomerNoticeSender.CustomerNotice(live.shop().storeId(), UUID.fromString(o.orderId()), b.customerId(), "S", live.slug(),
                        o.reference(), "DELIVERED", null, null))).isNull();
    }

    // ================================================================ (21) turned off, blocked, 403

    @Test
    void turnedOffOrBlockedStopsDeliveryAndA403MarksBlocked() {
        Live live = orderableStore();
        String sku = product(live, "Synthetic cup", "5.00", 10);
        Buyer off = buyer();
        permission(off, "ALLOWED");
        assertThat(permission(off, "TURNED_OFF").body().get("status").asString()).isEqualTo("TURNED_OFF");
        Placed offOrder = place(off, live, sku, "CASH_ON_PICKUP");
        drain();
        assertThat(noticeOutcomes(offOrder, "SUBMITTED")).containsExactly("REFUSED:MESSAGING_NOT_ALLOWED");

        Buyer refused = buyer();
        permission(refused, "ALLOWED");
        Placed first = place(refused, live, sku, "CASH_ON_PICKUP");
        drain();
        List<UUID> ids = queuedIds(refused.customerId());
        assertThat(ids).hasSize(1);
        stubStatus.set(403);
        dispatcher().send(claimed(ids.get(0)));
        assertThat(status(refused)).isEqualTo("BLOCKED");
        assertThat(platform(() -> jdbc.sql("SELECT blocked_at IS NOT NULL FROM customer_messaging_permission WHERE customer_id = :c")
                .param("c", refused.customerId()).query(Boolean.class).single())).isTrue();
        assertThat(sellerCmd(live, first, "acceptance", Map.of()).status()).isEqualTo(200);
        drain();
        assertThat(noticeOutcomes(first, "CONFIRMED")).containsExactly("REFUSED:MESSAGING_NOT_ALLOWED");
        assertThat(queuedIds(refused.customerId())).hasSize(1);
        // An explicit later opt-in is accepted again.
        assertThat(permission(refused, "ALLOWED").body().get("status").asString()).isEqualTo("ALLOWED");

        // The customer blocks the bot (my_chat_member kicked in the private chat).
        Buyer kicked = buyer();
        permission(kicked, "ALLOWED");
        Map<String, Object> user = Map.of("id", kicked.telegramUserId(), "is_bot", false, "first_name", "Dara");
        Response update = telegramUpdate(Map.of("update_id", nextUpdateId(), "my_chat_member", Map.of(
                "chat", Map.of("id", kicked.telegramUserId(), "type", "private"), "from", user, "date", 1,
                "old_chat_member", Map.of("status", "member", "user", Map.of("id", 1, "is_bot", true, "first_name", "Bot")),
                "new_chat_member", Map.of("status", "kicked", "user", Map.of("id", 1, "is_bot", true, "first_name", "Bot")))), TEST_WEBHOOK_SECRET);
        assertThat(update.status()).isBetween(200, 299);
        assertThat(status(kicked)).isEqualTo("BLOCKED");
        Placed afterKick = place(kicked, live, sku, "CASH_ON_PICKUP");
        drain();
        assertThat(noticeOutcomes(afterKick, "SUBMITTED")).containsExactly("REFUSED:MESSAGING_NOT_ALLOWED");
    }

    // ================================================================ (22) destination cannot be substituted

    @Test
    void anotherCustomersDestinationCannotBeSubstituted() {
        Live live = orderableStore();
        String sku = product(live, "Synthetic plate", "5.00", 10);
        Buyer owner = buyer();
        Buyer other = buyer();
        permission(owner, "ALLOWED");
        permission(other, "ALLOWED");
        // A client-supplied chat id is not part of the permission request and changes nothing.
        Response withChat = owner.client().put("/api/v1/customer/notification-permission",
                Map.of("decision", "ALLOWED", "chatId", other.telegramUserId()));
        assertThat(withChat.status()).isIn(200, 400, 422);
        Placed o = place(owner, live, sku, "CASH_ON_PICKUP");
        drain();
        List<JsonNode> sent = queued(owner.customerId());
        assertThat(sent).hasSize(1);
        assertThat(sent.get(0).get("chatId").asLong()).isEqualTo(owner.telegramUserId());
        assertThat(queued(other.customerId())).isEmpty();
        assertThat(platform(() -> jdbc.sql("""
                SELECT count(*) FROM outbox_event WHERE event_type = 'telegram.message.requested' AND payload ->> 'chatId' = :c
                """).param("c", Long.toString(other.telegramUserId())).query(Integer.class).single())).isZero();
        assertThat(noticeOutcomes(o, "SUBMITTED")).containsExactly("SUCCESS:-");
    }

    // ================================================================ (23) provider failure

    @Test
    void providerFailureDoesNotRollBackTheOrderAndIsRetried() {
        Live live = orderableStore();
        String sku = product(live, "Synthetic bowl", "5.00", 10);
        Buyer b = buyer();
        permission(b, "ALLOWED");
        Placed o = place(b, live, sku, "CASH_ON_PICKUP");
        assertThat(sellerCmd(live, o, "acceptance", Map.of()).status()).isEqualTo(200);
        drain();
        List<UUID> ids = queuedIds(b.customerId());
        assertThat(ids).hasSize(2);
        UUID mine = ids.get(0);
        stubStatus.set(500);
        TelegramMessageDispatcher dispatcher = dispatcher();
        for (int i = 0; i < 50 && attempts(mine) == 0; i++) {
            dispatcher.dispatch();
        }
        assertThat(attempts(mine)).isEqualTo(1);
        assertThat(platform(() -> jdbc.sql("SELECT status || ':' || last_error FROM outbox_event WHERE id = :id").param("id", mine)
                .query(String.class).single())).isEqualTo("PENDING:IllegalStateException");
        // The business change and its customer notice event are committed regardless.
        assertThat(live.shop().seller().client().get(live.orders() + "/" + o.orderId()).body().get("status").asString()).isEqualTo("CONFIRMED");
        assertThat(noticeOutcomes(o, "CONFIRMED")).containsExactly("SUCCESS:-");

        // Retried later with backoff; succeeds once the provider recovers.
        platform(() -> jdbc.sql("UPDATE outbox_event SET next_attempt_at = now() - interval '1 second' WHERE id = :id").param("id", mine).update());
        stubStatus.set(200);
        for (int i = 0; i < 50 && !"DONE".equals(eventStatus(mine)); i++) {
            platform(() -> jdbc.sql("UPDATE outbox_event SET next_attempt_at = now() - interval '1 second' WHERE id = :id AND status = 'PENDING'")
                    .param("id", mine).update());
            dispatcher.dispatch();
        }
        assertThat(eventStatus(mine)).isEqualTo("DONE");
        assertThat(status(b)).isEqualTo("ALLOWED");
    }

    private int attempts(UUID eventId) {
        return platform(() -> jdbc.sql("SELECT attempts FROM outbox_event WHERE id = :id").param("id", eventId).query(Integer.class).single());
    }

    private String eventStatus(UUID eventId) {
        return platform(() -> jdbc.sql("SELECT status FROM outbox_event WHERE id = :id").param("id", eventId).query(String.class).single());
    }

    // ================================================================ (24, 25) quote reminder notices

    /**
     * RD-T04: a reminder takes effect only for the latest open, unexpired quote; it is delivered to an allowed customer as a
     * QUOTE_REMINDER message. An obsolete reminder (the quote was accepted) is cancelled and never delivered. The exact
     * 30-minute boundary itself is covered by OrderQuotesReminderTest and OrderConfirmationQuoteIntegrationTest.
     */
    @Test
    void dueReminderReachesAnAllowedCustomerAndObsoleteRemindersAreSuppressed() {
        Live live = orderableStore();
        Response p = createProduct(live.shop(), "Synthetic scarf", "7.00", "USD");
        String sku = firstSku(p);
        adjust(live.shop(), sku, "RESTOCK", "10", "Synthetic stock");
        transition(live.shop(), p.body().get("productId").asString(), "ACTIVATE");
        Buyer b = buyer();
        permission(b, "ALLOWED");
        Placed due = placeDelivery(b, live, sku);
        Placed obsolete = placeDelivery(b, live, sku);
        assertThat(sellerCmd(live, due, "quotes", Map.of("deliveryFee", "1.00")).status()).isEqualTo(200);
        assertThat(sellerCmd(live, obsolete, "quotes", Map.of("deliveryFee", "1.00")).status()).isEqualTo(200);
        assertThat(b.client().post(live.store() + "/orders/" + obsolete.reference() + "/quote-acceptance", Map.of("quoteVersion", 1)).status())
                .isEqualTo(200);
        // Make the remaining reminder due now (throwaway test database).
        platform(() -> jdbc.sql("""
                UPDATE outbox_event SET next_attempt_at = :now WHERE aggregate_id = :o AND event_type = 'ordering.quote.reminder_due' AND status = 'PENDING'
                """).param("now", Timestamp.from(clock.instant().minusSeconds(1))).param("o", UUID.fromString(due.orderId())).update());
        drain();
        assertThat(platform(() -> jdbc.sql("""
                SELECT outcome FROM audit_event WHERE action = 'order.quote_reminder_due' AND target_id = :o
                """).param("o", due.orderId()).query(String.class).list())).containsExactly("SUCCESS");
        assertThat(queued(b.customerId())).filteredOn(m -> m.get("text").asString().contains(due.reference())
                && m.get("text").asString().contains("waiting for your acceptance")).hasSize(1);
        assertThat(platform(() -> jdbc.sql("""
                SELECT count(*) FROM audit_event WHERE action = 'order.quote_reminder_due' AND target_id = :o
                """).param("o", obsolete.orderId()).query(Integer.class).single())).isZero();
        assertThat(platform(() -> jdbc.sql("""
                SELECT status || ':' || coalesce(last_error, '-') FROM outbox_event WHERE aggregate_id = :o AND event_type = 'ordering.quote.reminder_due'
                """).param("o", UUID.fromString(obsolete.orderId())).query(String.class).list())).containsExactly("DONE:CANCELLED_OBSOLETE");
        assertThat(queued(b.customerId())).filteredOn(m -> m.get("text").asString().contains(obsolete.reference())
                && m.get("text").asString().contains("waiting for your acceptance")).isEmpty();
    }

    // ================================================================ M2, L10: send-time checks

    private String droppedReason(Buyer b) {
        return platform(() -> jdbc.sql("""
                SELECT reason FROM audit_event WHERE action = 'customer.notice_dropped' AND target_id = :c ORDER BY sequence_no DESC LIMIT 1
                """).param("c", b.customerId().toString()).query(String.class).optional().orElse(null));
    }

    @Test
    void permissionTurnedOffAfterQueueingOrAStaleNoticeIsDroppedAtSendTime() {
        Live live = orderableStore();
        String sku = product(live, "Synthetic jug", "5.00", 10);
        Buyer b = buyer();
        permission(b, "ALLOWED");
        place(b, live, sku, "CASH_ON_PICKUP");
        drain();
        List<UUID> ids = queuedIds(b.customerId());
        assertThat(ids).hasSize(1);
        permission(b, "TURNED_OFF");
        requests.clear();
        dispatcher().send(claimed(ids.get(0)));
        assertThat(requests).isEmpty();
        assertThat(droppedReason(b)).isEqualTo("MESSAGING_NOT_ALLOWED");

        // Allowed again, but the queued notice is more than six hours old: dropped, never sent late.
        permission(b, "ALLOWED");
        platform(() -> jdbc.sql("""
                UPDATE outbox_event SET payload = jsonb_set(payload, '{queuedAt}', to_jsonb(CAST(:at AS text))) WHERE id = :id
                """).param("at", clock.instant().minus(java.time.Duration.ofHours(7)).toString()).param("id", ids.get(0)).update());
        dispatcher().send(claimed(ids.get(0)));
        assertThat(requests).isEmpty();
        assertThat(droppedReason(b)).isEqualTo("STALE");
        // A fresh notice for the same allowed customer is sent.
        platform(() -> jdbc.sql("""
                UPDATE outbox_event SET payload = jsonb_set(payload, '{queuedAt}', to_jsonb(CAST(:at AS text))) WHERE id = :id
                """).param("at", clock.instant().toString()).param("id", ids.get(0)).update());
        dispatcher().send(claimed(ids.get(0)));
        assertThat(requests).hasSize(1);
    }

    @Test
    void aNoticeWhoseStateIsOverIsSkippedAsStale() {
        Live live = orderableStore();
        bankTransfer(live);
        String sku = product(live, "Synthetic tin", "12.50", 5);
        Buyer b = buyer();
        permission(b, "ALLOWED");
        Placed o = place(b, live, sku, "BANK_TRANSFER");
        drain();
        assertThat(sellerCmd(live, o, "acceptance", Map.of()).status()).isEqualTo(200);
        // Verified before the payment-instructions notice is processed: that notice is no longer true.
        assertThat(sellerCmd(live, o, "payment/verification", Map.of("amountReceived", "12.50", "checklist", Map.of("fundsInOwnAccount", true,
                "amountMatches", true, "currencyMatches", true, "recipientMatches", true))).status()).isEqualTo(200);
        // Deterministic regardless of the background notice job: whatever happened to the instructions notice so far,
        // put it back in the queue, as a late retry would. Processed after verification, it is skipped as stale.
        platform(() -> jdbc.sql("""
                UPDATE outbox_event SET status = 'PENDING', claimed_by = NULL, claimed_until = NULL, next_attempt_at = now()
                 WHERE event_type = 'ordering.customer_notice' AND aggregate_id = :o AND payload ->> 'notice' = 'PAYMENT_INSTRUCTIONS'
                """).param("o", UUID.fromString(o.orderId())).update());
        drain();
        List<String> instructions = noticeOutcomes(o, "PAYMENT_INSTRUCTIONS");
        assertThat(instructions).isNotEmpty();
        assertThat(instructions.get(instructions.size() - 1)).isEqualTo("REFUSED:SKIPPED_STALE");
        assertThat(noticeOutcomes(o, "PAYMENT_VERIFIED")).containsExactly("SUCCESS:-");
    }

    private Placed placeDelivery(Buyer b, Live live, String sku) {
        HttpClientSession c = b.client();
        rateLimits.reset();
        assertThat(c.put(live.store() + "/cart/items/" + sku, Map.of("quantity", 1)).status()).isEqualTo(200);
        JsonNode quote = c.post(live.store() + "/checkout/quotes", Map.of()).body();
        List<Map<String, Object>> items = new ArrayList<>();
        for (JsonNode line : quote.get("items")) {
            items.add(Map.of("skuId", line.get("skuId").asString(), "quantity", line.get("quantity").asInt(), "unitPrice",
                    Map.of("amount", line.get("unitPrice").get("amount").asString(), "currency", line.get("unitPrice").get("currency").asString())));
        }
        Map<String, Object> body = new HashMap<>();
        body.put("fulfillmentMethod", "DELIVERY_BY_STORE");
        body.put("paymentMethod", "CASH_ON_DELIVERY");
        body.put("contactName", "Dara Synthetic");
        body.put("contactPhone", "012 345 678");
        body.put("deliveryAddress", "Street 2004, Synthetic Village, Phnom Penh");
        body.put("reviewedItems", items);
        body.put("reviewedSubtotal", Map.of("amount", quote.get("merchandiseTotal").get("amount").asString(), "currency",
                quote.get("merchandiseTotal").get("currency").asString()));
        body.put("acceptedPolicyVersionId", quote.get("policyVersionId").asString());
        Response r = c.send(HttpMethod.POST, live.store() + "/orders", body, Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(r.status()).as(String.valueOf(r.body())).isEqualTo(201);
        return new Placed(r.body().get("orderId").asString(), r.body().get("reference").asString());
    }
}
