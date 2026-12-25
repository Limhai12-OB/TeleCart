package com.telecart.aftersales;

import com.telecart.platform.crypto.SecretBox;
import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im3TestSupport;
import com.telecart.support.TelegramTestSigner;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import tools.jackson.databind.JsonNode;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * PROMPT-017 fixtures (cancellation, returns, refunds, cash differences, escalation) against real PostgreSQL. Synthetic data
 * only: synthetic stores, products, customers and a synthetic bank account. Mirrors the PROMPT-016C payment fixtures.
 */
abstract class AftersalesTestSupport extends Im3TestSupport {

    static final String ACCOUNT = "000111222333";

    @Autowired
    SecretBox sealer;

    @Autowired
    tools.jackson.databind.json.JsonMapper mapper;

    record Live(Shop shop, String slug) {
        String store() {
            return "/api/v1/customer/stores/" + slug;
        }

        String orders() {
            return shop.base() + "/orders";
        }
    }

    record Product(String productId, String sku) {
        UUID variant() {
            return UUID.fromString(sku);
        }
    }

    record Placed(String orderId, String reference, HttpClientSession customer) {
        UUID id() {
            return UUID.fromString(orderId);
        }
    }

    // ================================================================ store, products, customers

    Live orderableStore() {
        Shop shop = shop("USD");
        makeOrderable(shop);
        String slug = shop.seller().client().get(shop.base()).body().get("slug").asString();
        ownerExecute("UPDATE store SET status = 'PUBLISHED', published_at = COALESCE(published_at, now()) WHERE id = '" + shop.storeId() + "'");
        return new Live(shop, slug);
    }

    void onlineMethod(Live live) {
        UUID storeId = live.shop().storeId();
        UUID seller = live.shop().seller().id();
        inStore(live.shop(), () -> {
            UUID configId = jdbc.sql("SELECT id FROM payment_method_config WHERE store_id = :s AND method = 'BANK_TRANSFER'").param("s", storeId)
                    .query(UUID.class).optional().orElseGet(() -> {
                        UUID id = UUID.randomUUID();
                        jdbc.sql("INSERT INTO payment_method_config (id, store_id, method, enabled, status) VALUES (:id, :s, 'BANK_TRANSFER', false, 'DISABLED')")
                                .param("id", id).param("s", storeId).update();
                        return id;
                    });
            UUID historyId = UUID.randomUUID();
            Map<String, Object> verified = new java.util.LinkedHashMap<>();
            verified.put("accountName", "Synthetic Holder");
            verified.put("bankName", "Synthetic Bank");
            verified.put("accountNumber", ACCOUNT);
            verified.put("khqrObjectId", null);
            jdbc.sql("""
                    INSERT INTO payment_method_config_history (id, store_id, config_id, change_type, values_ciphertext, changed_by,
                        reauthenticated_at, flagged, occurred_at) VALUES (:id, :s, :c, 'DETAILS', :v, :a, now(), false, now())
                    """).param("id", historyId).param("s", storeId).param("c", configId)
                    .param("v", sealer.seal(mapper.writeValueAsString(verified).getBytes(StandardCharsets.UTF_8), "payment_method_config_history"))
                    .param("a", seller).update();
            jdbc.sql("""
                    UPDATE payment_method_config SET enabled = true, status = 'ACTIVE', account_name = 'Synthetic Holder', bank_name = 'Synthetic Bank',
                           account_number_ciphertext = :ac, account_number_last4 = :l4, verified_history_id = :h, version = version + 1
                     WHERE id = :id
                    """).param("ac", sealer.seal(ACCOUNT.getBytes(StandardCharsets.UTF_8), "payment_method_config"))
                    .param("l4", ACCOUNT.substring(ACCOUNT.length() - 4)).param("h", historyId).param("id", configId).update();
            return null;
        });
    }

    Product product(Live live, String name, String price, int stock) {
        Response p = createProduct(live.shop(), name, price, "USD");
        String id = p.body().get("productId").asString();
        String sku = firstSku(p);
        assertThat(adjust(live.shop(), sku, "RESTOCK", Integer.toString(stock), "Synthetic stock").status()).isEqualTo(201);
        assertThat(transition(live.shop(), id, "ACTIVATE").status()).isEqualTo(200);
        return new Product(id, sku);
    }

    HttpClientSession customer() {
        String initData = TelegramTestSigner.sign(TEST_BOT_TOKEN, newTelegramUser(), "Dara Synthetic", "en", clock.instant(), null);
        Response created = new HttpClientSession(mvc, CUSTOMER_ORIGIN).post("/api/v1/customer/auth/telegram-sessions", Map.of("initData", initData));
        assertThat(created.status()).isEqualTo(201);
        return new HttpClientSession(mvc, CUSTOMER_ORIGIN).bearer(created.body().get("accessToken").asString());
    }

    /** Places one order; {@code lines} maps each product to its quantity. */
    Placed place(HttpClientSession c, Live live, Map<Product, Integer> lines, String fulfillment, String payment) {
        rateLimits.reset();
        lines.forEach((p, q) -> assertThat(c.put(live.store() + "/cart/items/" + p.sku(), Map.of("quantity", q)).status()).isEqualTo(200));
        JsonNode quote = c.post(live.store() + "/checkout/quotes", Map.of()).body();
        List<Map<String, Object>> items = new ArrayList<>();
        for (JsonNode line : quote.get("items")) {
            items.add(Map.of("skuId", line.get("skuId").asString(), "quantity", line.get("quantity").asInt(), "unitPrice",
                    Map.of("amount", line.get("unitPrice").get("amount").asString(), "currency", line.get("unitPrice").get("currency").asString())));
        }
        Map<String, Object> body = new HashMap<>();
        body.put("fulfillmentMethod", fulfillment);
        body.put("paymentMethod", payment);
        body.put("contactName", "Dara Synthetic");
        body.put("contactPhone", "012 345 678");
        if (!"PICKUP".equals(fulfillment)) {
            body.put("deliveryAddress", "Street 2004, Synthetic Village, Phnom Penh");
        }
        body.put("reviewedItems", items);
        body.put("reviewedSubtotal", Map.of("amount", quote.get("merchandiseTotal").get("amount").asString(), "currency",
                quote.get("merchandiseTotal").get("currency").asString()));
        body.put("acceptedPolicyVersionId", quote.get("policyVersionId").asString());
        Response r = c.send(HttpMethod.POST, live.store() + "/orders", body, Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(r.status()).as(String.valueOf(r.body())).isEqualTo(201);
        return new Placed(r.body().get("orderId").asString(), r.body().get("reference").asString(), c);
    }

    Placed place(HttpClientSession c, Live live, Product p, int quantity, String fulfillment, String payment) {
        return place(c, live, Map.of(p, quantity), fulfillment, payment);
    }

    // ================================================================ seller and customer calls

    static JsonNode detail(Live live, Placed o) {
        Response r = live.shop().seller().client().get(live.orders() + "/" + o.orderId());
        assertThat(r.status()).as(String.valueOf(r.body())).isEqualTo(200);
        return r.body();
    }

    static long version(Live live, Placed o) {
        return detail(live, o).get("version").asLong();
    }

    /** An order-scoped seller command with the current order version. */
    static Response cmd(Live live, Placed o, String path, Map<String, Object> extra) {
        Map<String, Object> body = new HashMap<>(extra);
        body.putIfAbsent("expectedVersion", version(live, o));
        return live.shop().seller().client().send(HttpMethod.POST, live.orders() + "/" + o.orderId() + "/" + path, body, idem());
    }

    /** A store-scoped seller command (cancellation request, return, refund) with the order's current version. */
    static Response storeCmd(Live live, Placed o, String path, Map<String, Object> extra) {
        Map<String, Object> body = new HashMap<>(extra);
        body.putIfAbsent("expectedVersion", version(live, o));
        return live.shop().seller().client().send(HttpMethod.POST, live.shop().base() + "/" + path, body, idem());
    }

    static Response customerPost(Live live, Placed o, String path, Map<String, Object> body) {
        return o.customer().send(HttpMethod.POST, live.store() + "/orders/" + o.reference() + "/" + path, body, idem());
    }

    static JsonNode mine(Live live, Placed o) {
        Response r = o.customer().get(live.store() + "/orders/" + o.reference());
        assertThat(r.status()).isEqualTo(200);
        return r.body();
    }

    static JsonNode ok(Response r) {
        assertThat(r.status()).as(String.valueOf(r.body())).isEqualTo(200);
        return r.body();
    }

    static List<String> actions(JsonNode node) {
        List<String> list = new ArrayList<>();
        if (node.hasNonNull("allowedActions")) {
            node.get("allowedActions").forEach(a -> list.add(a.asString()));
        }
        return list;
    }

    static Map<String, Object> checklist() {
        return Map.of("fundsInOwnAccount", true, "amountMatches", true, "currencyMatches", true, "recipientMatches", true);
    }

    static Response verify(Live live, Placed o, String amount) {
        return cmd(live, o, "payment/verification", Map.of("amountReceived", amount, "checklist", checklist()));
    }

    // ================================================================ order shapes

    /** Online bank-transfer pickup order, confirmed (payment Awaiting payment). */
    Placed confirmedOnlinePickup(Live live, Map<Product, Integer> lines) {
        Placed o = place(customer(), live, lines, "PICKUP", "BANK_TRANSFER");
        ok(cmd(live, o, "acceptance", Map.of()));
        return o;
    }

    /** Online pickup order, verified, collected and therefore Completed. */
    Placed completedOnline(Live live, Map<Product, Integer> lines, String total) {
        Placed o = confirmedOnlinePickup(live, lines);
        ok(verify(live, o, total));
        ok(cmd(live, o, "fulfillment/ready-for-pickup", Map.of()));
        JsonNode done = ok(cmd(live, o, "fulfillment/collection", Map.of("pickupCode", pickupCode(live, o))));
        assertThat(done.get("status").asString()).isEqualTo("COMPLETED");
        return o;
    }

    String pickupCode(Live live, Placed o) {
        JsonNode view = mine(live, o);
        assertThat(view.hasNonNull("pickupCode")).as(String.valueOf(view)).isTrue();
        return view.get("pickupCode").asString();
    }

    // ================================================================ database reads

    String column(Placed o, String expression) {
        return platform(() -> jdbc.sql("SELECT CAST(" + expression + " AS text) FROM customer_order WHERE id = :o").param("o", o.id())
                .query(String.class).optional().orElse(null));
    }

    int count(Placed o, String sql) {
        return platform(() -> jdbc.sql(sql).param("o", o.id()).query(Integer.class).single());
    }

    String text(Placed o, String sql) {
        return platform(() -> jdbc.sql(sql).param("o", o.id()).query(String.class).optional().orElse(null));
    }

    int[] balance(Live live, Product p) {
        return inStore(live.shop(), () -> jdbc.sql("SELECT on_hand, reserved FROM inventory_balance WHERE store_id = :s AND variant_id = :v")
                .param("s", live.shop().storeId()).param("v", p.variant()).query((rs, n) -> new int[] {rs.getInt(1), rs.getInt(2)}).single());
    }

    int movements(Placed o, String type) {
        return count(o, "SELECT count(*) FROM inventory_movement WHERE order_id = :o AND type = '" + type + "'");
    }

    List<String> lineIds(Placed o) {
        return platform(() -> jdbc.sql("SELECT CAST(id AS text) FROM order_line WHERE order_id = :o ORDER BY position").param("o", o.id())
                .query(String.class).list());
    }

    String refundId(Placed o, String reason) {
        return text(o, "SELECT CAST(id AS text) FROM refund_obligation WHERE order_id = :o AND reason = '" + reason + "' ORDER BY created_at LIMIT 1");
    }

    // ================================================================ PROMPT-017.1 fixtures

    Live orderableStore(String currency) {
        Shop shop = shop(currency);
        makeOrderable(shop);
        String slug = shop.seller().client().get(shop.base()).body().get("slug").asString();
        ownerExecute("UPDATE store SET status = 'PUBLISHED', published_at = COALESCE(published_at, now()) WHERE id = '" + shop.storeId() + "'");
        return new Live(shop, slug);
    }

    Product product(Live live, String name, String price, int stock, String currency) {
        Response p = createProduct(live.shop(), name, price, currency);
        assertThat(p.status()).as(String.valueOf(p.body())).isEqualTo(201);
        String id = p.body().get("productId").asString();
        String sku = firstSku(p);
        assertThat(adjust(live.shop(), sku, "RESTOCK", Integer.toString(stock), "Synthetic stock").status()).isEqualTo(201);
        assertThat(transition(live.shop(), id, "ACTIVATE").status()).isEqualTo(200);
        return new Product(id, sku);
    }

    static void policy(Live live, String preference) {
        assertThat(live.shop().seller().client().send(HttpMethod.POST, live.shop().base() + "/policies",
                Map.of("returnPreference", preference), idem()).status()).isEqualTo(200);
    }

    /** Online delivery order with the given fee, verified, dispatched and delivered: Completed. */
    Placed completedDelivery(Live live, Map<Product, Integer> lines, String fee, String total) {
        Placed o = place(customer(), live, lines, "DELIVERY_BY_STORE", "BANK_TRANSFER");
        ok(cmd(live, o, "quotes", Map.of("deliveryFee", fee)));
        assertThat(o.customer().post(live.store() + "/orders/" + o.reference() + "/quote-acceptance", Map.of("quoteVersion", 1)).status())
                .isEqualTo(200);
        ok(verify(live, o, total));
        ok(cmd(live, o, "fulfillment/dispatch", Map.of()));
        JsonNode done = ok(cmd(live, o, "fulfillment/delivery", Map.of()));
        assertThat(done.get("status").asString()).isEqualTo("COMPLETED");
        return o;
    }

    /** Submits a request of {@code kind} for {@code qty} units of the first line; approves, receives and inspects (sellable). */
    String inspected(Live live, Placed o, String kind, String reason, int qty) {
        String line = lineIds(o).getFirst();
        Map<String, Object> body = new HashMap<>(Map.of("kind", kind, "reasonCode", reason, "items", List.of(Map.of("lineId", line, "quantity", qty))));
        if ("FAULT_CLAIM".equals(kind)) {
            body.put("note", "Stopped working after two weeks");
        }
        Response r = customerPost(live, o, "return-requests", body);
        assertThat(r.status()).as(String.valueOf(r.body())).isEqualTo(201);
        String id = openReturn(o);
        ok(storeCmd(live, o, "return-requests/" + id + "/decision", Map.of("decision", "APPROVE")));
        ok(storeCmd(live, o, "return-requests/" + id + "/receipt", Map.of("items", List.of(Map.of("lineId", line, "receivedQuantity", qty)))));
        ok(storeCmd(live, o, "return-requests/" + id + "/inspection", Map.of("items", List.of(Map.of("lineId", line, "sellableQuantity", qty,
                "notSellableQuantity", 0)))));
        return id;
    }

    String openReturn(Placed o) {
        return text(o, "SELECT CAST(id AS text) FROM return_request WHERE order_id = :o ORDER BY (status = 'REQUESTED') DESC,"
                + " (status <> 'RESOLVED' AND status <> 'DECLINED') DESC, created_at DESC, id DESC LIMIT 1");
    }

    static Response propose(Live live, Placed o, String returnId, Map<Product, Integer> items, String method, String fee) {
        List<Map<String, Object>> list = new ArrayList<>();
        items.forEach((p, q) -> list.add(Map.of("skuId", p.sku(), "quantity", q)));
        Map<String, Object> body = new HashMap<>(Map.of("items", list, "fulfillmentMethod", method));
        if (fee != null) {
            body.put("deliveryFee", fee);
        }
        return storeCmd(live, o, "return-requests/" + returnId + "/proposals", body);
    }

    String latestProposal(Placed o) {
        return text(o, "SELECT CAST(id AS text) FROM exchange_proposal WHERE order_id = :o ORDER BY number DESC LIMIT 1");
    }

    static String acceptance(Live live, Placed o, String returnId, String proposalId) {
        return live.store() + "/orders/" + o.reference() + "/return-requests/" + returnId + "/proposals/" + proposalId + "/acceptance";
    }

    static Response accept(Live live, Placed o, String returnId, String proposalId, String paymentMethod) {
        return o.customer().send(HttpMethod.POST, acceptance(live, o, returnId, proposalId),
                paymentMethod == null ? Map.of() : Map.of("paymentMethod", paymentMethod), idem());
    }

    /** The replacement order created for the origin order's latest accepted proposal. */
    Placed replacement(Placed origin) {
        String row = text(origin, "SELECT CAST(id AS text) || '|' || reference FROM customer_order WHERE origin_order_id = :o ORDER BY created_at DESC LIMIT 1");
        assertThat(row).isNotNull();
        String[] parts = row.split("\\|");
        return new Placed(parts[0], parts[1], origin.customer());
    }

    /** Moves the order's completion back by {@code days} (outside the 7-day return period). */
    void completedDaysAgo(Placed o, int days) {
        platform(() -> jdbc.sql("UPDATE customer_order SET completed_at = :c WHERE id = :o")
                .param("c", java.sql.Timestamp.from(clock.instant().minus(java.time.Duration.ofDays(days)))).param("o", o.id()).update());
    }

    static List<Response> concurrently(List<Callable<Response>> calls) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(calls.size());
        try {
            CountDownLatch start = new CountDownLatch(1);
            List<Future<Response>> futures = new ArrayList<>();
            for (Callable<Response> call : calls) {
                futures.add(pool.submit(() -> {
                    start.await();
                    return call.call();
                }));
            }
            start.countDown();
            List<Response> out = new ArrayList<>();
            for (Future<Response> f : futures) {
                out.add(f.get());
            }
            return out;
        } finally {
            pool.shutdownNow();
        }
    }
}
