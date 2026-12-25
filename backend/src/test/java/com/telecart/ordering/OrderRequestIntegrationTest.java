package com.telecart.ordering;

import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im3TestSupport;
import com.telecart.support.TelegramTestSigner;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * PROMPT-016A: checkout, atomic order requests with stock reservation, idempotency, expiry, customer cancellation,
 * isolation and the read-only seller view, against real PostgreSQL (row-level security, constraints and row locks are
 * the real ones). Published stores are an operator fixture, as in the PROMPT-015 tests: publication itself stays gated.
 * Synthetic data only.
 */
class OrderRequestIntegrationTest extends Im3TestSupport {

    @Autowired
    OrderExpiry expiry;

    @Autowired
    com.telecart.platform.web.RequestRateLimits rateLimits;

    record Live(Shop shop, String slug) {
        String store() {
            return "/api/v1/customer/stores/" + slug;
        }
    }

    record Product(String productId, String sku) {
    }

    // ---------------------------------------------------------------- fixtures

    /** A published store with pickup, delivery by app and delivery by store, both cash methods and a return preference. */
    private Live orderableStore(String currency) {
        Shop shop = shop(currency);
        makeOrderable(shop);
        HttpClientSession c = shop.seller().client();
        String base = shop.base();
        String slug = c.get(base).body().get("slug").asString();
        Live live = new Live(shop, slug);
        setStatus(live, "PUBLISHED");
        return live;
    }

    private static void setStatus(Live live, String status) {
        ownerExecute("UPDATE store SET status = '" + status + "', published_at = COALESCE(published_at, now()) WHERE id = '"
                + live.shop().storeId() + "'");
    }

    private Product product(Live live, String name, String price, int stock) {
        Response p = createProduct(live.shop(), name, price, price.contains(".") ? "USD" : "KHR");
        String id = p.body().get("productId").asString();
        String sku = firstSku(p);
        if (stock > 0) {
            assertThat(adjust(live.shop(), sku, "RESTOCK", Integer.toString(stock), "Synthetic stock").status()).isEqualTo(201);
        }
        assertThat(transition(live.shop(), id, "ACTIVATE").status()).isEqualTo(200);
        return new Product(id, sku);
    }

    private HttpClientSession customer(long telegramUserId) {
        String initData = TelegramTestSigner.sign(TEST_BOT_TOKEN, telegramUserId, "Sokha Synthetic", "en", clock.instant(), null);
        Response created = new HttpClientSession(mvc, CUSTOMER_ORIGIN).post("/api/v1/customer/auth/telegram-sessions", Map.of("initData", initData));
        assertThat(created.status()).isEqualTo(201);
        return new HttpClientSession(mvc, CUSTOMER_ORIGIN).bearer(created.body().get("accessToken").asString());
    }

    private static void addToCart(HttpClientSession c, Live live, Product p, int quantity) {
        Response r = c.put(live.store() + "/cart/items/" + p.sku(), Map.of("quantity", quantity));
        assertThat(r.status()).as(r.body().toString()).isEqualTo(200);
    }

    private static JsonNode quote(HttpClientSession c, Live live) {
        Response q = c.post(live.store() + "/checkout/quotes", Map.of());
        assertThat(q.status()).as(String.valueOf(q.body())).isEqualTo(200);
        return q.body();
    }

    /** The submission a customer sends after reviewing the quote. */
    private static Map<String, Object> request(JsonNode quote, String method, String payment) {
        List<Map<String, Object>> items = new ArrayList<>();
        for (JsonNode line : quote.get("items")) {
            items.add(Map.of("skuId", line.get("skuId").asString(), "quantity", line.get("quantity").asInt(), "unitPrice",
                    Map.of("amount", line.get("unitPrice").get("amount").asString(), "currency", line.get("unitPrice").get("currency").asString())));
        }
        Map<String, Object> body = new HashMap<>();
        body.put("fulfillmentMethod", method);
        body.put("paymentMethod", payment);
        body.put("contactName", "Sokha Synthetic");
        body.put("contactPhone", "012 345 678");
        if (!"PICKUP".equals(method)) {
            body.put("deliveryAddress", "Street 2004, Synthetic Village, Phnom Penh");
        }
        body.put("reviewedItems", items);
        body.put("reviewedSubtotal", Map.of("amount", quote.get("merchandiseTotal").get("amount").asString(), "currency",
                quote.get("merchandiseTotal").get("currency").asString()));
        body.put("acceptedPolicyVersionId", quote.get("policyVersionId").asString());
        return body;
    }

    private static Response submit(HttpClientSession c, Live live, Map<String, Object> body, String key) {
        return c.send(HttpMethod.POST, live.store() + "/orders", body, Map.of("Idempotency-Key", key));
    }

    private int[] balance(Live live, Product p) {
        return inStore(live.shop(), () -> jdbc.sql("SELECT on_hand, reserved FROM inventory_balance WHERE store_id = :s AND variant_id = :v")
                .param("s", live.shop().storeId()).param("v", UUID.fromString(p.sku()))
                .query((rs, n) -> new int[] {rs.getInt(1), rs.getInt(2)}).single());
    }

    private int count(Live live, String sql) {
        return platform(() -> jdbc.sql(sql).param("s", live.shop().storeId()).query(Integer.class).single());
    }

    // ---------------------------------------------------------------- checkout and submission

    @Test
    void pickupRequestReservesStockSnapshotsLinesEmptiesTheCartAndWaitsForTheSeller() {
        Live live = orderableStore("USD");
        Product shirt = product(live, "Synthetic shirt", "12.50", 5);
        Product cap = product(live, "Synthetic cap", "4.00", 3);
        HttpClientSession c = customer(newTelegramUser());
        addToCart(c, live, shirt, 2);
        addToCart(c, live, cap, 1);

        JsonNode q = quote(c, live);
        assertThat(q.get("blockers").size()).isZero();
        assertThat(q.get("merchandiseTotal").get("amount").asString()).isEqualTo("29.00");
        assertThat(q.get("confirmationHours").asInt()).isEqualTo(24);
        assertThat(q.get("pickup").get("location").asString()).isEqualTo("Synthetic stall 12, Phnom Penh");
        Map<String, List<String>> options = new HashMap<>();
        for (JsonNode o : q.get("fulfillmentOptions")) {
            List<String> pays = new ArrayList<>();
            o.get("paymentMethods").forEach(p -> pays.add(p.asString()));
            options.put(o.get("method").asString(), pays);
        }
        assertThat(options.get("PICKUP")).containsExactly("CASH_ON_PICKUP");
        assertThat(options.get("DELIVERY_BY_APP")).containsExactly("CASH_ON_DELIVERY");
        assertThat(options.get("DELIVERY_BY_STORE")).containsExactly("CASH_ON_DELIVERY");
        // No order exists before submission, and a review reserves nothing.
        assertThat(balance(live, shirt)).containsExactly(5, 0);

        Response order = submit(c, live, request(q, "PICKUP", "CASH_ON_PICKUP"), UUID.randomUUID().toString());
        assertThat(order.status()).as(order.body().toString()).isEqualTo(201);
        JsonNode o = order.body();
        assertThat(o.get("reference").asString()).matches("^TC-[0-9A-Z]{8}$");
        assertThat(o.get("status").asString()).isEqualTo("PENDING_CONFIRMATION");
        assertThat(o.get("deliveryFeeStatus").asString()).isEqualTo("NOT_APPLICABLE");
        assertThat(o.get("total").get("amount").asString()).isEqualTo("29.00");
        assertThat(o.get("fulfillment").get("pickup").get("location").asString()).isEqualTo("Synthetic stall 12, Phnom Penh");
        assertThat(o.get("fulfillment").has("deliveryAddress")).isFalse();
        assertThat(o.get("contactPhone").asString()).isEqualTo("+85512345678");
        assertThat(o.get("cancellable").asBoolean()).isTrue();
        assertThat(o.get("lines").size()).isEqualTo(2);
        assertThat(o.toString()).doesNotContain("skuCode").doesNotContain("unitCost");
        java.time.Instant created = java.time.Instant.parse(o.get("createdAt").asString());
        assertThat(java.time.Instant.parse(o.get("confirmationDeadline").asString())).isEqualTo(created.plus(Duration.ofHours(24)));

        // Reserved, not deducted: available = on hand − reserved.
        assertThat(balance(live, shirt)).containsExactly(5, 2);
        assertThat(balance(live, cap)).containsExactly(3, 1);
        assertThat(count(live, "SELECT count(*) FROM inventory_reservation WHERE store_id = :s AND status = 'ACTIVE'")).isEqualTo(2);
        assertThat(count(live, "SELECT count(*) FROM inventory_movement WHERE store_id = :s AND type = 'ORDER_RESERVATION' AND on_hand_delta = 0"))
                .isEqualTo(2);
        // One seller notice event, one audit event, history from the start.
        assertThat(count(live, "SELECT count(*) FROM outbox_event WHERE store_id = :s AND event_type = 'ordering.order.requested'")).isEqualTo(1);
        assertThat(count(live, "SELECT count(*) FROM audit_event WHERE store_id = :s AND action = 'order.submitted'")).isEqualTo(1);
        assertThat(o.get("history").get(0).get("to").asString()).isEqualTo("PENDING_CONFIRMATION");
        // The submitted lines left the cart.
        assertThat(c.get(live.store() + "/cart").body().get("items").size()).isZero();

        // Later catalog changes never alter the snapshot (FR-PRICE-010).
        HttpClientSession seller = live.shop().seller().client();
        String path = live.shop().base() + "/products/" + shirt.productId();
        Response renamed = seller.send(HttpMethod.PATCH, path, Map.of("name", text("Renamed shirt"), "basePrice", money("99.00", "USD")),
                ifMatch(seller.get(path).body().get("version").asLong()));
        assertThat(renamed.status()).isEqualTo(200);
        JsonNode again = c.get(live.store() + "/orders/" + o.get("reference").asString()).body();
        assertThat(again.get("lines").get(0).get("productName").get("en").asString()).isEqualTo("Synthetic shirt");
        assertThat(again.get("lines").get(0).get("unitPrice").get("amount").asString()).isEqualTo("12.50");
        assertThat(again.get("merchandiseTotal").get("amount").asString()).isEqualTo("29.00");
    }

    @Test
    void deliveryRequestsKeepTheFeeUnknownAndValidateAddressMethodAndPayment() {
        Live live = orderableStore("KHR");
        Product rice = product(live, "Synthetic rice", "25000", 10);
        HttpClientSession c = customer(newTelegramUser());
        addToCart(c, live, rice, 2);
        JsonNode q = quote(c, live);

        Map<String, Object> noAddress = request(q, "DELIVERY_BY_STORE", "CASH_ON_DELIVERY");
        noAddress.remove("deliveryAddress");
        Response refused = submit(c, live, noAddress, UUID.randomUUID().toString());
        assertThat(refused.status()).isEqualTo(422);
        assertThat(refused.body().toString()).contains("deliveryAddress");
        Map<String, Object> badPhone = request(q, "DELIVERY_BY_STORE", "CASH_ON_DELIVERY");
        badPhone.put("contactPhone", "12");
        assertThat(submit(c, live, badPhone, UUID.randomUUID().toString()).body().toString()).contains("contactPhone");
        // Cash at pickup is not a payment method for delivery (FR-CHK-007).
        Response wrongPay = submit(c, live, request(q, "DELIVERY_BY_APP", "CASH_ON_PICKUP"), UUID.randomUUID().toString());
        assertThat(wrongPay.status()).isEqualTo(409);
        assertThat(wrongPay.code()).isEqualTo("PAYMENT_METHOD_UNAVAILABLE");
        assertThat(count(live, "SELECT count(*) FROM customer_order WHERE store_id = :s")).isZero();

        Map<String, Object> byApp = request(q, "DELIVERY_BY_APP", "CASH_ON_DELIVERY");
        byApp.put("preferredDeliveryService", "Synthetic Ride");
        byApp.put("deliveryInstructions", "Gate is blue");
        Response order = submit(c, live, byApp, UUID.randomUUID().toString());
        assertThat(order.status()).as(order.body().toString()).isEqualTo(201);
        JsonNode o = order.body();
        assertThat(o.get("deliveryFeeStatus").asString()).isEqualTo("PENDING");
        // An unknown delivery fee is never a zero and the subtotal is not a payable total (FR-CHK-021).
        assertThat(o.has("deliveryFee")).isFalse();
        assertThat(o.has("total")).isFalse();
        assertThat(o.get("merchandiseTotal").get("amount").asString()).isEqualTo("50000");
        assertThat(o.get("fulfillment").get("preferredDeliveryService").asString()).isEqualTo("Synthetic Ride");
        String fee = platform(() -> jdbc.sql("SELECT coalesce(delivery_fee::text, 'NULL') FROM customer_order WHERE store_id = :s")
                .param("s", live.shop().storeId()).query(String.class).single());
        assertThat(fee).isEqualTo("NULL");

        // A method the seller turned off is refused at submission, not silently swapped.
        HttpClientSession seller = live.shop().seller().client();
        long version = seller.get(live.shop().base() + "/fulfillment-settings").body().get("version").asLong();
        Map<String, Object> pickupOnly = new HashMap<>(Map.of("pickupEnabled", true, "deliveryByAppEnabled", false, "deliveryByStoreEnabled", false));
        pickupOnly.put("pickup", Map.of("enabled", true, "location", "Synthetic stall 12, Phnom Penh"));
        assertThat(seller.send(HttpMethod.PUT, live.shop().base() + "/fulfillment-settings", pickupOnly, ifMatch(version)).status()).isEqualTo(200);
        addToCart(c, live, rice, 1);
        JsonNode q2 = quote(c, live);
        Response off = submit(c, live, request(q2, "DELIVERY_BY_STORE", "CASH_ON_DELIVERY"), UUID.randomUUID().toString());
        assertThat(off.status()).isEqualTo(409);
        assertThat(off.code()).isEqualTo("FULFILLMENT_METHOD_UNAVAILABLE");
    }

    @Test
    void staleReviewsUnavailableStoresAndProductsAreRefusedWithNothingCommitted() {
        Live live = orderableStore("USD");
        Product shirt = product(live, "Synthetic shirt", "10.00", 5);
        HttpClientSession c = customer(newTelegramUser());
        // Empty cart.
        JsonNode empty = quote(c, live);
        assertThat(empty.get("blockers").toString()).contains("CART_EMPTY");

        addToCart(c, live, shirt, 1);
        JsonNode q = quote(c, live);
        // The price changes after the review: the order is not created and the customer must review again (FR-CHK-009).
        HttpClientSession seller = live.shop().seller().client();
        String path = live.shop().base() + "/products/" + shirt.productId();
        seller.send(HttpMethod.PATCH, path, Map.of("basePrice", money("11.00", "USD")), ifMatch(seller.get(path).body().get("version").asLong()));
        Response stale = submit(c, live, request(q, "PICKUP", "CASH_ON_PICKUP"), UUID.randomUUID().toString());
        assertThat(stale.status()).isEqualTo(409);
        assertThat(stale.code()).isEqualTo("PRICE_CHANGED");
        // A cart changed in another tab is refused too.
        JsonNode q2 = quote(c, live);
        addToCart(c, live, shirt, 2);
        assertThat(submit(c, live, request(q2, "PICKUP", "CASH_ON_PICKUP"), UUID.randomUUID().toString()).code()).isEqualTo("CART_CHANGED");
        // Policy changed after the review.
        JsonNode q3 = quote(c, live);
        assertThat(seller.send(HttpMethod.POST, live.shop().base() + "/policies", Map.of("returnPreference", "STANDARD_ONLY"), idem()).status())
                .isEqualTo(200);
        assertThat(submit(c, live, request(q3, "PICKUP", "CASH_ON_PICKUP"), UUID.randomUUID().toString()).code()).isEqualTo("POLICY_VERSION_CHANGED");
        // A hidden product cannot be ordered.
        JsonNode q4 = quote(c, live);
        transition(live.shop(), shirt.productId(), "HIDE");
        Response hidden = submit(c, live, request(q4, "PICKUP", "CASH_ON_PICKUP"), UUID.randomUUID().toString());
        assertThat(hidden.code()).isEqualTo("PRODUCT_NOT_PURCHASABLE");
        transition(live.shop(), shirt.productId(), "SHOW");
        // Paused, suspended and draft stores take no new orders (FR-CHK-013).
        JsonNode q5 = quote(c, live);
        setStatus(live, "PAUSED");
        assertThat(quote(c, live).get("blockers").toString()).contains("STORE_PAUSED");
        assertThat(submit(c, live, request(q5, "PICKUP", "CASH_ON_PICKUP"), UUID.randomUUID().toString()).code()).isEqualTo("STORE_PAUSED");
        setStatus(live, "SUSPENDED");
        assertThat(submit(c, live, request(q5, "PICKUP", "CASH_ON_PICKUP"), UUID.randomUUID().toString()).status()).isEqualTo(404);
        setStatus(live, "DRAFT");
        assertThat(submit(c, live, request(q5, "PICKUP", "CASH_ON_PICKUP"), UUID.randomUUID().toString()).status()).isEqualTo(404);

        assertThat(count(live, "SELECT count(*) FROM customer_order WHERE store_id = :s")).isZero();
        assertThat(count(live, "SELECT count(*) FROM inventory_reservation WHERE store_id = :s")).isZero();
        assertThat(count(live, "SELECT count(*) FROM outbox_event WHERE store_id = :s AND event_type LIKE 'ordering.%'")).isZero();
        assertThat(balance(live, shirt)).containsExactly(5, 0);
        // The cart survives every refusal for correction.
        setStatus(live, "PUBLISHED");
        assertThat(c.get(live.store() + "/cart").body().get("items").size()).isEqualTo(1);
    }

    /** Scenario C: one of three products is short, so nothing is committed at all. */
    @Test
    void scenarioC_multiItemShortageCommitsNothing() {
        Live live = orderableStore("USD");
        Product a = product(live, "Synthetic A", "1.00", 5);
        Product b = product(live, "Synthetic B", "2.00", 5);
        Product s = product(live, "Synthetic short", "3.00", 2);
        HttpClientSession c = customer(newTelegramUser());
        addToCart(c, live, a, 1);
        addToCart(c, live, b, 1);
        addToCart(c, live, s, 2);
        JsonNode q = quote(c, live);
        // The seller sells one elsewhere after the review.
        assertThat(adjust(live.shop(), s.sku(), "EXTERNAL_SALE", "1", null).status()).isEqualTo(201);

        Response r = submit(c, live, request(q, "PICKUP", "CASH_ON_PICKUP"), UUID.randomUUID().toString());
        assertThat(r.status()).isEqualTo(409);
        assertThat(r.code()).isEqualTo("INSUFFICIENT_STOCK");
        assertThat(r.body().get("items").toString()).contains(s.sku()).doesNotContain(a.sku());
        // The store shows only a stock state, so no number is disclosed.
        assertThat(r.body().get("items").get(0).has("available")).isFalse();
        assertThat(count(live, "SELECT count(*) FROM customer_order WHERE store_id = :s")).isZero();
        assertThat(count(live, "SELECT count(*) FROM order_line WHERE store_id = :s")).isZero();
        assertThat(count(live, "SELECT count(*) FROM inventory_reservation WHERE store_id = :s")).isZero();
        assertThat(count(live, "SELECT count(*) FROM outbox_event WHERE store_id = :s AND event_type LIKE 'ordering.%'")).isZero();
        assertThat(balance(live, a)).containsExactly(5, 0);
        assertThat(balance(live, b)).containsExactly(5, 0);
        assertThat(balance(live, s)).containsExactly(1, 0);
        assertThat(c.get(live.store() + "/cart").body().get("items").size()).isEqualTo(3);
    }

    // ---------------------------------------------------------------- idempotency and concurrency

    /** Scenarios B and G: duplicate and retried submissions with one key create one order and one reservation. */
    @Test
    void scenariosB_and_G_oneKeyMeansOneOrderWhateverTheRetries() throws Exception {
        Live live = orderableStore("USD");
        Product shirt = product(live, "Synthetic shirt", "10.00", 10);
        HttpClientSession c = customer(newTelegramUser());
        addToCart(c, live, shirt, 2);
        Map<String, Object> body = request(quote(c, live), "PICKUP", "CASH_ON_PICKUP");
        String key = UUID.randomUUID().toString();

        ExecutorService pool = Executors.newFixedThreadPool(6);
        List<Callable<Response>> same = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            same.add(() -> submit(c, live, body, key));
        }
        List<String> references = new ArrayList<>();
        for (Future<Response> f : pool.invokeAll(same)) {
            Response r = f.get();
            assertThat(r.status()).as(String.valueOf(r.body())).isEqualTo(201);
            references.add(r.body().get("reference").asString());
        }
        pool.shutdown();
        assertThat(references).containsOnly(references.getFirst());
        assertThat(count(live, "SELECT count(*) FROM customer_order WHERE store_id = :s")).isEqualTo(1);
        assertThat(count(live, "SELECT count(*) FROM order_line WHERE store_id = :s")).isEqualTo(1);
        assertThat(count(live, "SELECT count(*) FROM inventory_reservation WHERE store_id = :s")).isEqualTo(1);
        assertThat(count(live, "SELECT count(*) FROM outbox_event WHERE store_id = :s AND event_type = 'ordering.order.requested'")).isEqualTo(1);
        assertThat(balance(live, shirt)).containsExactly(10, 2);

        // Scenario G: the response was lost after the commit; the retry returns the stored order.
        Response retry = submit(c, live, body, key);
        assertThat(retry.status()).isEqualTo(201);
        assertThat(retry.raw().getHeader("Idempotency-Replayed")).isEqualTo("true");
        assertThat(retry.body().get("reference").asString()).isEqualTo(references.getFirst());
        assertThat(balance(live, shirt)).containsExactly(10, 2);
        // Even after the idempotency record is gone, the submission key on the order maps back to it.
        platform(() -> jdbc.sql("DELETE FROM idempotency_record WHERE idempotency_key = CAST(:k AS uuid)").param("k", key).update());
        Response late = submit(c, live, body, key);
        assertThat(late.status()).isEqualTo(201);
        assertThat(late.body().get("reference").asString()).isEqualTo(references.getFirst());
        assertThat(count(live, "SELECT count(*) FROM customer_order WHERE store_id = :s")).isEqualTo(1);
        // The same key with a different request is refused.
        Map<String, Object> other = new HashMap<>(body);
        other.put("contactName", "Someone Else");
        assertThat(submit(c, live, other, key).code()).isEqualTo("IDEMPOTENCY_KEY_REUSED");
        // No key, no order.
        assertThat(c.send(HttpMethod.POST, live.store() + "/orders", body, Map.of()).code()).isEqualTo("IDEMPOTENCY_KEY_REQUIRED");
    }

    /** Scenario A: two customers race for the last unit; exactly one wins. */
    @Test
    void scenarioA_lastAvailableItemGoesToExactlyOneCustomer() throws Exception {
        Live live = orderableStore("USD");
        Product last = product(live, "Synthetic last one", "9.00", 1);
        HttpClientSession first = customer(newTelegramUser());
        HttpClientSession second = customer(newTelegramUser());
        addToCart(first, live, last, 1);
        addToCart(second, live, last, 1);
        Map<String, Object> a = request(quote(first, live), "PICKUP", "CASH_ON_PICKUP");
        Map<String, Object> b = request(quote(second, live), "PICKUP", "CASH_ON_PICKUP");

        ExecutorService pool = Executors.newFixedThreadPool(2);
        List<Response> results = new ArrayList<>();
        for (Future<Response> f : pool.invokeAll(List.<Callable<Response>>of(() -> submit(first, live, a, UUID.randomUUID().toString()),
                () -> submit(second, live, b, UUID.randomUUID().toString())))) {
            results.add(f.get());
        }
        pool.shutdown();
        assertThat(results.stream().filter(r -> r.status() == 201)).hasSize(1);
        assertThat(results.stream().filter(r -> "INSUFFICIENT_STOCK".equals(r.code()))).hasSize(1);
        assertThat(balance(live, last)).containsExactly(1, 1);
        assertThat(count(live, "SELECT count(*) FROM inventory_reservation WHERE store_id = :s")).isEqualTo(1);
    }

    /** Scenario F: a seller adjustment and a submission interleave; the outcome is always a valid serialized state. */
    @Test
    void scenarioF_sellerAdjustmentDuringSubmissionNeverOversells() throws Exception {
        Live live = orderableStore("USD");
        Product p = product(live, "Synthetic contested", "5.00", 3);
        HttpClientSession c = customer(newTelegramUser());
        addToCart(c, live, p, 3);
        Map<String, Object> body = request(quote(c, live), "PICKUP", "CASH_ON_PICKUP");

        ExecutorService pool = Executors.newFixedThreadPool(2);
        List<Future<Response>> f = pool.invokeAll(List.<Callable<Response>>of(() -> submit(c, live, body, UUID.randomUUID().toString()),
                () -> adjust(live.shop(), p.sku(), "EXTERNAL_SALE", "2", null)));
        Response order = f.get(0).get();
        Response sale = f.get(1).get();
        pool.shutdown();
        int[] b = balance(live, p);
        assertThat(b[1]).isLessThanOrEqualTo(b[0]);
        if (order.status() == 201) {
            // The order reserved all three first; the sale could not take reserved stock.
            assertThat(sale.code()).isEqualTo("ADJUSTMENT_BELOW_RESERVED");
            assertThat(b).containsExactly(3, 3);
        } else {
            assertThat(sale.status()).isEqualTo(201);
            assertThat(order.code()).isEqualTo("INSUFFICIENT_STOCK");
            assertThat(b).containsExactly(1, 0);
        }
        // Afterwards the seller still cannot reduce stock below what is reserved.
        if (order.status() == 201) {
            assertThat(adjust(live.shop(), p.sku(), "EXTERNAL_SALE", "1", null).code()).isEqualTo("ADJUSTMENT_BELOW_RESERVED");
        }
    }

    // ---------------------------------------------------------------- cancellation and expiry

    /** Scenario D (cancellation): released once, on hand unchanged, history kept; repeats change nothing. */
    @Test
    void scenarioD_customerCancellationReleasesTheReservationExactlyOnce() {
        Live live = orderableStore("USD");
        Product p = product(live, "Synthetic lamp", "15.00", 4);
        HttpClientSession c = customer(newTelegramUser());
        addToCart(c, live, p, 3);
        String ref = submit(c, live, request(quote(c, live), "PICKUP", "CASH_ON_PICKUP"), UUID.randomUUID().toString()).body()
                .get("reference").asString();
        assertThat(balance(live, p)).containsExactly(4, 3);

        Response cancelled = c.post(live.store() + "/orders/" + ref + "/cancellation", Map.of("reasonCode", "CHANGED_MIND"));
        assertThat(cancelled.status()).as(cancelled.body().toString()).isEqualTo(200);
        assertThat(cancelled.body().get("status").asString()).isEqualTo("CANCELLED");
        assertThat(cancelled.body().get("cancellable").asBoolean()).isFalse();
        assertThat(balance(live, p)).containsExactly(4, 0);
        Response again = c.post(live.store() + "/orders/" + ref + "/cancellation", Map.of());
        assertThat(again.status()).isEqualTo(200);
        assertThat(balance(live, p)).containsExactly(4, 0);
        assertThat(count(live, "SELECT count(*) FROM inventory_movement WHERE store_id = :s AND type = 'RESERVATION_RELEASE'")).isEqualTo(1);
        assertThat(count(live, "SELECT count(*) FROM outbox_event WHERE store_id = :s AND event_type = 'ordering.order.cancelled'")).isEqualTo(1);
        assertThat(count(live, "SELECT count(*) FROM order_line WHERE store_id = :s")).isEqualTo(1);
        assertThat(c.post(live.store() + "/orders/" + ref + "/cancellation", Map.of("reasonCode", "BECAUSE")).status()).isEqualTo(422);
    }

    /** Scenarios D (expiry) and E: the deadline passes; competing workers expire the order once. */
    @Test
    void scenarioE_competingExpiryWorkersEndTheOrderOnceAndCancellationIsThenRefused() throws Exception {
        Live live = orderableStore("USD");
        Product p = product(live, "Synthetic kettle", "20.00", 2);
        long buyer = newTelegramUser();
        HttpClientSession first = customer(buyer);
        addToCart(first, live, p, 2);
        JsonNode order = submit(first, live, request(quote(first, live), "PICKUP", "CASH_ON_PICKUP"), UUID.randomUUID().toString()).body();
        UUID orderId = UUID.fromString(order.get("orderId").asString());
        // Not yet due: nothing happens.
        assertThat(expiry.expireOne(live.shop().storeId(), orderId)).isFalse();

        clock.advance(Duration.ofHours(24).plusSeconds(1));
        ExecutorService pool = Executors.newFixedThreadPool(4);
        List<Callable<Boolean>> workers = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            workers.add(() -> expiry.expireOne(live.shop().storeId(), orderId));
        }
        int transitions = 0;
        for (Future<Boolean> f : pool.invokeAll(workers)) {
            transitions += f.get() ? 1 : 0;
        }
        pool.shutdown();
        assertThat(transitions).isEqualTo(1);
        // A later scheduled run finds nothing more to do for this order.
        expiry.expireDue();
        // A day later the old access token has expired; the customer opens the Mini App again.
        HttpClientSession c = customer(buyer);
        JsonNode expired = c.get(live.store() + "/orders/" + order.get("reference").asString()).body();
        assertThat(expired.get("status").asString()).isEqualTo("EXPIRED");
        assertThat(expired.get("endReason").asString()).isEqualTo("CONFIRMATION_DEADLINE_PASSED");
        assertThat(balance(live, p)).containsExactly(2, 0);
        assertThat(count(live, "SELECT count(*) FROM inventory_movement WHERE store_id = :s AND type = 'RESERVATION_RELEASE'")).isEqualTo(1);
        assertThat(count(live, "SELECT count(*) FROM outbox_event WHERE store_id = :s AND event_type = 'ordering.order.expired'")).isEqualTo(1);
        assertThat(count(live, "SELECT count(*) FROM order_status_history WHERE store_id = :s AND to_state = 'EXPIRED'")).isEqualTo(1);
        Response late = c.post(live.store() + "/orders/" + order.get("reference").asString() + "/cancellation", Map.of());
        assertThat(late.status()).isEqualTo(409);
        assertThat(late.code()).isEqualTo("INVALID_STATE_TRANSITION");
    }

    // ---------------------------------------------------------------- isolation and the seller view

    @Test
    void customersAndSellersOnlyReachTheirOwnOrdersAndTheSellerViewIsReadOnly() {
        Live live = orderableStore("USD");
        Live otherStore = orderableStore("USD");
        Product p = product(live, "Synthetic mug", "3.00", 5);
        HttpClientSession owner = customer(newTelegramUser());
        HttpClientSession stranger = customer(newTelegramUser());
        addToCart(owner, live, p, 1);
        JsonNode order = submit(owner, live, request(quote(owner, live), "DELIVERY_BY_STORE", "CASH_ON_DELIVERY"), UUID.randomUUID().toString())
                .body();
        String ref = order.get("reference").asString();
        String orderId = order.get("orderId").asString();

        assertThat(stranger.get(live.store() + "/orders/" + ref).status()).isEqualTo(404);
        assertThat(stranger.post(live.store() + "/orders/" + ref + "/cancellation", Map.of()).status()).isEqualTo(404);
        assertThat(stranger.get(live.store() + "/orders").body().get("items").size()).isZero();
        assertThat(owner.get(otherStore.store() + "/orders/" + ref).status()).isEqualTo(404);
        assertThat(owner.get(live.store() + "/orders").body().get("items").size()).isEqualTo(1);
        assertThat(owner.get(live.store() + "/orders/not-a-ref").status()).isEqualTo(404);
        // Seller and anonymous callers are outside the customer realm.
        assertThat(live.shop().seller().client().get(live.store() + "/orders/" + ref).status()).isIn(401, 403);
        assertThat(new HttpClientSession(mvc, CUSTOMER_ORIGIN).get(live.store() + "/orders").status()).isEqualTo(401);

        // The owning seller reads the order with contact details; another seller cannot.
        HttpClientSession seller = live.shop().seller().client();
        Response list = seller.get(live.shop().base() + "/orders");
        assertThat(list.status()).isEqualTo(200);
        assertThat(list.body().get("pendingCount").asInt()).isEqualTo(1);
        Response detail = seller.get(live.shop().base() + "/orders/" + orderId);
        assertThat(detail.status()).isEqualTo(200);
        assertThat(detail.body().get("contactPhone").asString()).isEqualTo("+85512345678");
        assertThat(detail.body().get("fulfillment").get("deliveryAddress").asString()).contains("Synthetic Village");
        HttpClientSession otherSeller = otherStore.shop().seller().client();
        assertThat(otherSeller.get(live.shop().base() + "/orders/" + orderId).status()).isEqualTo(404);
        assertThat(otherSeller.get(otherStore.shop().base() + "/orders/" + orderId).status()).isEqualTo(404);
        // Another seller cannot act on the order either (PROMPT-016B actions): not found, nothing changes.
        assertThat(otherSeller.send(HttpMethod.POST, live.shop().base() + "/orders/" + orderId + "/rejection",
                Map.of("expectedVersion", 0, "reason", "OUT_OF_STOCK"), idem()).status()).isEqualTo(404);
        assertThat(seller.get(live.shop().base() + "/orders/" + orderId).body().get("status").asString()).isEqualTo("PENDING_CONFIRMATION");
    }

    @Test
    void sellerNoticeIsQueuedAfterCommitWithMinimalCustomerData() {
        Live live = orderableStore("USD");
        // The seller turned on bot notices for their verified Telegram account (FR-NOTIF-002).
        String url = live.shop().seller().client().post("/api/v1/seller/telegram-link/tokens", null).body().get("url").asString();
        completeDeepLink(url, live.shop().seller().telegramUserId());
        Product p = product(live, "Synthetic scarf", "7.00", 5);
        HttpClientSession c = customer(newTelegramUser());
        addToCart(c, live, p, 1);
        Map<String, Object> body = request(quote(c, live), "DELIVERY_BY_APP", "CASH_ON_DELIVERY");
        body.put("note", "Synthetic private note");
        Response order = submit(c, live, body, UUID.randomUUID().toString());
        assertThat(order.status()).isEqualTo(201);

        // The relay claims 20 events per run; events queued by earlier tests in the same database come first, so run it
        // (bounded) until this order's notice has been handled.
        java.util.function.Supplier<List<String>> queued = () -> platform(() -> jdbc.sql("""
                SELECT CAST(payload AS text) FROM outbox_event WHERE event_type = 'telegram.message.requested'
                   AND payload->>'text' LIKE :ref
                """).param("ref", "%" + order.body().get("reference").asString() + "%").query(String.class).list());
        List<String> payloads = queued.get();
        for (int i = 0; i < 100 && payloads.isEmpty(); i++) {
            relay.relay();
            payloads = queued.get();
        }
        assertThat(payloads).hasSize(1);
        String text = payloads.getFirst();
        // In the seller's own language (Khmer by default).
        assertThat(text).contains("Synthetic scarf").contains("$7.00").contains("ដឹកតាមកម្មវិធី").contains("Sokha").contains("\"language\": \"km\"")
                .doesNotContain("Synthetic private note").doesNotContain("345678").doesNotContain("Synthetic Village").doesNotContain("Synthetic\\u00a0");
        // No order-changing button exists; without a configured Seller Mini App address there is no button at all.
        assertThat(text).doesNotContain("Accept").doesNotContain("Decline").doesNotContain("callback_data").doesNotContain("webAppUrl");
        // Handled once: a second run queues nothing more.
        relay.relay();
        assertThat(platform(() -> jdbc.sql("SELECT count(*) FROM outbox_event WHERE event_type = 'telegram.message.requested' AND payload->>'text' LIKE :ref")
                .param("ref", "%" + order.body().get("reference").asString() + "%").query(Integer.class).single())).isEqualTo(1);
    }

    @Autowired
    com.telecart.telegram.OrderNoticeRelay relay;

    @Test
    void rateLimitsAnswer429WithRetryAfterPerCustomerWithoutLockingAnyoneOut() {
        Live live = orderableStore("USD");
        HttpClientSession first = customer(newTelegramUser());
        HttpClientSession second = customer(newTelegramUser());
        try {
            // Authenticated cart reads: 120 a minute per customer (provisional, OI-036).
            for (int i = 0; i < 120; i++) {
                assertThat(first.get(live.store() + "/cart").status()).isEqualTo(200);
            }
            Response limited = first.get(live.store() + "/cart");
            assertThat(limited.status()).isEqualTo(429);
            assertThat(limited.code()).isEqualTo("RATE_LIMITED");
            assertThat(Integer.parseInt(limited.raw().getHeader("Retry-After"))).isBetween(1, 60);
            // Another customer, possibly behind the same carrier address, is not affected.
            assertThat(second.get(live.store() + "/cart").status()).isEqualTo(200);

            // A malformed body is refused by validation (422, never 500), before any submission work.
            assertThat(second.send(HttpMethod.POST, live.store() + "/orders", Map.of(), idem()).status()).isEqualTo(422);
            // Order submissions: 5 new requests a minute per customer; the sixth new key is refused before any work.
            Product tea = product(live, "Rate Tea", "2.00", 1);
            addToCart(second, live, tea, 1);
            Map<String, Object> body = request(quote(second, live), "PICKUP", "CASH_ON_PICKUP");
            // The seller sells the last unit elsewhere: each request now runs and is refused (409), creating nothing.
            assertThat(adjust(live.shop(), tea.sku(), "EXTERNAL_SALE", "1", null).status()).isEqualTo(201);
            for (int i = 0; i < 5; i++) {
                Response refused = second.send(HttpMethod.POST, live.store() + "/orders", body, idem());
                assertThat(refused.status()).as(String.valueOf(refused.body())).isIn(409, 422);
            }
            Response sixth = second.send(HttpMethod.POST, live.store() + "/orders", body, idem());
            assertThat(sixth.status()).isEqualTo(429);
            assertThat(sixth.raw().getHeader("Retry-After")).isNotBlank();
            assertThat(count(live, "SELECT count(*) FROM customer_order WHERE store_id = :s")).isZero();
        } finally {
            rateLimits.reset();
        }
        // Only the current window refuses: nothing is persisted, so the customer is not locked out.
        assertThat(first.get(live.store() + "/cart").status()).isEqualTo(200);
    }

    @Test
    void aStoreWithoutAPaymentMethodForAnyWayToReceiveTakesNoOrders() {
        Live live = orderableStore("USD");
        Product tea = product(live, "Lonely Tea", "2.00", 3);
        HttpClientSession c = customer(newTelegramUser());
        addToCart(c, live, tea, 1);
        assertThat(c.get(live.store() + "/cart").body().get("acceptingOrders").asBoolean()).isTrue();
        // The seller turns off both cash methods: delivery and pickup remain enabled, but no payment fits either.
        HttpClientSession seller = live.shop().seller().client();
        for (String method : List.of("CASH_ON_DELIVERY", "CASH_ON_PICKUP")) {
            long v = 0;
            for (JsonNode m : seller.get(live.shop().base() + "/payment-settings").body().get("methods")) {
                if (method.equals(m.get("method").asString())) {
                    v = m.get("version").asLong();
                }
            }
            assertThat(seller.send(HttpMethod.PUT, live.shop().base() + "/payment-settings/methods/" + method, Map.of("enabled", false),
                    ifMatch(v)).status()).isEqualTo(200);
        }
        // Cart, storefront and review agree that the store is not taking orders, so the customer is not sent to a dead end.
        assertThat(c.get(live.store() + "/cart").body().get("acceptingOrders").asBoolean()).isFalse();
        assertThat(quote(c, live).get("blockers").toString()).contains("STORE_NOT_ACCEPTING_ORDERS");
    }
}
