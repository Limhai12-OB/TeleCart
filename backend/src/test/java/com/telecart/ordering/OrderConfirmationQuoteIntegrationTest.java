package com.telecart.ordering;

import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im3TestSupport;
import com.telecart.support.TelegramTestSigner;
import org.assertj.core.groups.Tuple;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.time.Instant;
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
 * PROMPT-016B: seller confirmation and rejection, delivery quotes and revisions (RD-Q01 expiry cap, RD-R01 reminders),
 * the customer's quote decision, quote expiry, concurrency and the per-customer pending request limit (OI-093), against
 * real PostgreSQL (row-level security, constraints and row locks are the real ones). Synthetic data only.
 *
 * <p>The scheduled expiry job and outbox consumers also run in the background with the same movable clock, so assertions
 * are about the resulting state (exactly one transition, one release, one event), not about which caller performed it.
 * The seller session has a 30-minute idle timeout, so the clock is moved in steps with a seller request in between.
 */
class OrderConfirmationQuoteIntegrationTest extends Im3TestSupport {

    @Autowired
    OrderExpiry expiry;

    @Autowired
    CustomerOrderNotices notices;

    @Autowired
    com.telecart.telegram.OrderNoticeRelay relay;

    record Live(Shop shop, String slug) {
        String store() {
            return "/api/v1/customer/stores/" + slug;
        }

        String orders() {
            return shop.base() + "/orders";
        }
    }

    record Product(String productId, String sku) {
    }

    record Placed(String orderId, String reference) {
    }

    // ---------------------------------------------------------------- fixtures

    private Live orderableStore(String currency) {
        Shop shop = shop(currency);
        makeOrderable(shop);
        String slug = shop.seller().client().get(shop.base()).body().get("slug").asString();
        ownerExecute("UPDATE store SET status = 'PUBLISHED', published_at = COALESCE(published_at, now()) WHERE id = '" + shop.storeId() + "'");
        return new Live(shop, slug);
    }

    private Product product(Live live, String name, String price, int stock) {
        Response p = createProduct(live.shop(), name, price, price.contains(".") ? "USD" : "KHR");
        String id = p.body().get("productId").asString();
        String sku = firstSku(p);
        assertThat(adjust(live.shop(), sku, "RESTOCK", Integer.toString(stock), "Synthetic stock").status()).isEqualTo(201);
        assertThat(transition(live.shop(), id, "ACTIVATE").status()).isEqualTo(200);
        return new Product(id, sku);
    }

    private HttpClientSession customer(long telegramUserId) {
        String initData = TelegramTestSigner.sign(TEST_BOT_TOKEN, telegramUserId, "Dara Synthetic", "en", clock.instant(), null);
        Response created = new HttpClientSession(mvc, CUSTOMER_ORIGIN).post("/api/v1/customer/auth/telegram-sessions", Map.of("initData", initData));
        assertThat(created.status()).isEqualTo(201);
        return new HttpClientSession(mvc, CUSTOMER_ORIGIN).bearer(created.body().get("accessToken").asString());
    }

    private static Map<String, Object> request(HttpClientSession c, Live live, String method) {
        Response q = c.post(live.store() + "/checkout/quotes", Map.of());
        assertThat(q.status()).as(String.valueOf(q.body())).isEqualTo(200);
        JsonNode quote = q.body();
        List<Map<String, Object>> items = new ArrayList<>();
        for (JsonNode line : quote.get("items")) {
            items.add(Map.of("skuId", line.get("skuId").asString(), "quantity", line.get("quantity").asInt(), "unitPrice",
                    Map.of("amount", line.get("unitPrice").get("amount").asString(), "currency", line.get("unitPrice").get("currency").asString())));
        }
        Map<String, Object> body = new HashMap<>();
        body.put("fulfillmentMethod", method);
        body.put("paymentMethod", "PICKUP".equals(method) ? "CASH_ON_PICKUP" : "CASH_ON_DELIVERY");
        body.put("contactName", "Dara Synthetic");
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

    private void fillCart(HttpClientSession c, Live live, Product p, int quantity) {
        rateLimits.reset();
        assertThat(c.put(live.store() + "/cart/items/" + p.sku(), Map.of("quantity", quantity)).status()).isEqualTo(200);
    }

    private Placed place(HttpClientSession c, Live live, Product p, int quantity, String method) {
        fillCart(c, live, p, quantity);
        Response r = submit(c, live, request(c, live, method), UUID.randomUUID().toString());
        assertThat(r.status()).as(String.valueOf(r.body())).isEqualTo(201);
        return new Placed(r.body().get("orderId").asString(), r.body().get("reference").asString());
    }

    private static JsonNode detail(Live live, Placed o) {
        Response r = live.shop().seller().client().get(live.orders() + "/" + o.orderId());
        assertThat(r.status()).as(String.valueOf(r.body())).isEqualTo(200);
        return r.body();
    }

    private static Response act(Live live, Placed o, String action, Map<String, Object> body) {
        return live.shop().seller().client().send(HttpMethod.POST, live.orders() + "/" + o.orderId() + "/" + action, body, idem());
    }

    private static Response confirm(Live live, Placed o) {
        return act(live, o, "acceptance", Map.of("expectedVersion", detail(live, o).get("version").asLong()));
    }

    private static Response reject(Live live, Placed o, String reason, String note) {
        Map<String, Object> body = new HashMap<>(Map.of("expectedVersion", detail(live, o).get("version").asLong(), "reason", reason));
        if (note != null) {
            body.put("note", note);
        }
        return act(live, o, "rejection", body);
    }

    private static Response quote(Live live, Placed o, String fee) {
        return act(live, o, "quotes", Map.of("expectedVersion", detail(live, o).get("version").asLong(), "deliveryFee", fee));
    }

    private static JsonNode quoted(Live live, Placed o, String fee) {
        Response r = quote(live, o, fee);
        assertThat(r.status()).as(String.valueOf(r.body())).isEqualTo(200);
        return r.body();
    }

    private static Response decide(HttpClientSession c, Live live, Placed o, String decision, int version) {
        return c.post(live.store() + "/orders/" + o.reference() + "/" + decision, Map.of("quoteVersion", version));
    }

    /**
     * Runs both order event consumers a few times. Outbox events are delivered in order per order (aggregate), so the
     * customer-facing consumer's events wait for the seller relay's earlier ones and vice versa.
     */
    private void drain() {
        for (int i = 0; i < 20; i++) { // 20 events per run; earlier tests' events may still be queued
            relay.relay();
            notices.process();
        }
    }

    /** Moves the clock forward in steps shorter than the seller idle timeout, touching the seller session in between. */
    private void advance(Live live, Duration total) {
        Duration left = total;
        Duration step = Duration.ofMinutes(20);
        while (!left.isZero()) {
            Duration d = left.compareTo(step) > 0 ? step : left;
            clock.advance(d);
            left = left.minus(d);
            assertThat(live.shop().seller().client().get(live.orders()).status()).isEqualTo(200);
        }
    }

    private int[] balance(Live live, Product p) {
        return inStore(live.shop(), () -> jdbc.sql("SELECT on_hand, reserved FROM inventory_balance WHERE store_id = :s AND variant_id = :v")
                .param("s", live.shop().storeId()).param("v", UUID.fromString(p.sku()))
                .query((rs, n) -> new int[] {rs.getInt(1), rs.getInt(2)}).single());
    }

    /** {@code :o} is the order id (uuid); audit rows compare it as text. */
    private int count(Placed o, String sql) {
        return platform(() -> jdbc.sql(sql).param("o", UUID.fromString(o.orderId())).query(Integer.class).single());
    }

    private int events(Placed o, String type) {
        return platform(() -> jdbc.sql("SELECT count(*) FROM outbox_event WHERE aggregate_id = :o AND event_type = :t")
                .param("o", UUID.fromString(o.orderId())).param("t", type).query(Integer.class).single());
    }

    private String outbox(Placed o) {
        return platform(() -> jdbc.sql("""
                SELECT string_agg(event_type || ' ' || status || ' ' || attempts || ' ' || coalesce(last_error, '-') || ' ' || occurred_at || ' '
                       || next_attempt_at || ' now=' || now(), ' | ' ORDER BY occurred_at, id) FROM outbox_event WHERE aggregate_id = :o
                """).param("o", UUID.fromString(o.orderId())).query(String.class).single());
    }

    private int releases(Placed o) {
        return count(o, "SELECT count(*) FROM inventory_movement WHERE order_id = :o AND type = 'RESERVATION_RELEASE'");
    }

    private int activeReservations(Placed o) {
        return count(o, "SELECT count(*) FROM inventory_reservation WHERE order_id = :o AND status = 'ACTIVE'");
    }

    private int openOf(Placed o) {
        return count(o, """
                SELECT count(*) FROM customer_order x, customer_order f WHERE f.id = :o AND x.store_id = f.store_id
                   AND x.customer_id = f.customer_id AND x.status IN ('PENDING_CONFIRMATION', 'AWAITING_ACCEPTANCE')
                """);
    }

    private record Reminder(int version, String status, String lastError, Instant due) {
    }

    private List<Reminder> reminders(Placed o) {
        return platform(() -> jdbc.sql("""
                SELECT CAST(payload ->> 'version' AS integer), status, last_error, next_attempt_at FROM outbox_event
                 WHERE aggregate_id = :o AND event_type = 'ordering.quote.reminder_due' ORDER BY next_attempt_at
                """).param("o", UUID.fromString(o.orderId())).query((rs, n) -> new Reminder(rs.getInt(1), rs.getString(2), rs.getString(3),
                rs.getObject(4, java.time.OffsetDateTime.class).toInstant())).list());
    }

    private int audits(Placed o, String action) {
        return platform(() -> jdbc.sql("SELECT count(*) FROM audit_event WHERE action = :a AND target_id = :o")
                .param("a", action).param("o", o.orderId()).query(Integer.class).single());
    }

    private static Instant at(JsonNode node, String field) {
        return Instant.parse(node.get(field).asString());
    }

    private static List<String> actions(JsonNode order) {
        List<String> list = new ArrayList<>();
        order.get("allowedActions").forEach(a -> list.add(a.asString()));
        return list;
    }

    // ---------------------------------------------------------------- (1) confirmation

    @Test
    void sellerConfirmsAnEligiblePickupOrderOnceAndOnlyWithACurrentView() {
        Live live = orderableStore("USD");
        Product p = product(live, "Synthetic lamp", "12.50", 5);
        HttpClientSession c = customer(newTelegramUser());
        Placed o = place(c, live, p, 2, "PICKUP");

        JsonNode before = detail(live, o);
        assertThat(actions(before)).containsExactly("CONFIRM", "REJECT");
        long version = before.get("version").asLong();
        Response stale = act(live, o, "acceptance", Map.of("expectedVersion", version + 1));
        assertThat(stale.status()).isEqualTo(409);
        assertThat(stale.code()).isEqualTo("ORDER_CHANGED");
        assertThat(live.shop().seller().client().send(HttpMethod.POST, live.orders() + "/" + o.orderId() + "/acceptance",
                Map.of("expectedVersion", version), Map.of()).code()).isEqualTo("IDEMPOTENCY_KEY_REQUIRED");

        Map<String, String> key = idem();
        Response confirmed = live.shop().seller().client().send(HttpMethod.POST, live.orders() + "/" + o.orderId() + "/acceptance",
                Map.of("expectedVersion", version), key);
        assertThat(confirmed.status()).as(String.valueOf(confirmed.body())).isEqualTo(200);
        JsonNode body = confirmed.body();
        assertThat(body.get("status").asString()).isEqualTo("CONFIRMED");
        assertThat(body.has("confirmedAt")).isTrue();
        assertThat(body.get("total").get("amount").asString()).isEqualTo("25.00");
        // PROMPT-016C: a confirmed cash-on-pickup order is payable (cash due) and its fulfillment can start.
        assertThat(actions(body)).containsExactly("START_PREPARING", "MARK_READY_FOR_PICKUP", "CANCEL_FOR_MISSING_STOCK"); // PROMPT-017
        assertThat(body.get("version").asLong()).isEqualTo(version + 1);
        assertThat(balance(live, p)).containsExactly(5, 2);
        assertThat(activeReservations(o)).isEqualTo(1);
        Response replay = live.shop().seller().client().send(HttpMethod.POST, live.orders() + "/" + o.orderId() + "/acceptance",
                Map.of("expectedVersion", version), key);
        assertThat(replay.status()).isEqualTo(200);
        assertThat(replay.raw().getHeader("Idempotency-Replayed")).isEqualTo("true");
        assertThat(events(o, "ordering.order.confirmed")).isEqualTo(1);
        assertThat(audits(o, "order.confirmed")).isEqualTo(1);
        assertThat(confirm(live, o).code()).isEqualTo("INVALID_STATE_TRANSITION");

        JsonNode mine = c.get(live.store() + "/orders/" + o.reference()).body();
        assertThat(mine.get("status").asString()).isEqualTo("CONFIRMED");
        assertThat(mine.get("cancellable").asBoolean()).isFalse();
        assertThat(mine.has("confirmedAt")).isTrue();
        assertThat(c.post(live.store() + "/orders/" + o.reference() + "/cancellation", Map.of()).code()).isEqualTo("INVALID_STATE_TRANSITION");
        // Customer-facing event: completed and refused (audited), the customer has not allowed bot messages (RD-T01).
        drain();
        assertThat(count(o, "SELECT count(*) FROM outbox_event WHERE aggregate_id = :o AND event_type = 'ordering.order.confirmed' AND status = 'DONE'"))
                .as(outbox(o)).isEqualTo(1);
        assertThat(platform(() -> jdbc.sql("""
                SELECT count(*) FROM audit_event WHERE action = 'order.customer_notice' AND target_id = :o AND outcome = 'REFUSED'
                   AND details ->> 'notice' = 'CONFIRMED'
                """).param("o", o.orderId()).query(Integer.class).single())).isEqualTo(1);

        Placed delivery = place(c, live, p, 1, "DELIVERY_BY_STORE");
        assertThat(actions(detail(live, delivery))).containsExactly("QUOTE", "REJECT");
        Response needsQuote = confirm(live, delivery);
        assertThat(needsQuote.status()).isEqualTo(422);
        assertThat(needsQuote.code()).isEqualTo("QUOTE_REQUIRED");
        Placed pickup = place(c, live, p, 1, "PICKUP");
        Response notApplicable = quote(live, pickup, "1.00");
        assertThat(notApplicable.status()).isEqualTo(422);
        assertThat(notApplicable.code()).isEqualTo("QUOTE_NOT_APPLICABLE");
        // RD-G06: a restricted seller may reject but not confirm or quote.
        ownerExecute("UPDATE seller_account SET restriction_status = 'RESTRICTED' WHERE id = '" + live.shop().seller().id() + "'");
        assertThat(actions(detail(live, pickup))).containsExactly("REJECT");
        Response restricted = confirm(live, pickup);
        assertThat(restricted.status()).isEqualTo(403);
        assertThat(restricted.code()).isEqualTo("SELLER_RESTRICTED");
        assertThat(quote(live, delivery, "1.00").code()).isEqualTo("SELLER_RESTRICTED");
        assertThat(reject(live, pickup, "OUT_OF_STOCK", null).status()).isEqualTo(200);
    }

    // ---------------------------------------------------------------- (2) rejection

    @Test
    void sellerRejectionReleasesReservationsExactlyOnceAndKeepsTheNoteForTheSeller() {
        Live live = orderableStore("USD");
        Product p = product(live, "Synthetic kettle", "20.00", 4);
        HttpClientSession c = customer(newTelegramUser());
        Placed o = place(c, live, p, 3, "PICKUP");
        assertThat(balance(live, p)).containsExactly(4, 3);

        Response noNote = reject(live, o, "OTHER", "  ");
        assertThat(noNote.status()).isEqualTo(422);
        assertThat(noNote.body().toString()).contains("note");
        assertThat(reject(live, o, "BECAUSE", null).status()).isEqualTo(422);
        assertThat(reject(live, o, "OTHER", "x".repeat(501)).status()).isEqualTo(422);

        Map<String, String> key = idem();
        Map<String, Object> body = Map.of("expectedVersion", detail(live, o).get("version").asLong(), "reason", "OTHER", "note",
                "Synthetic: the stall is closed this week");
        Response rejected = live.shop().seller().client().send(HttpMethod.POST, live.orders() + "/" + o.orderId() + "/rejection", body, key);
        assertThat(rejected.status()).as(String.valueOf(rejected.body())).isEqualTo(200);
        assertThat(rejected.body().get("status").asString()).isEqualTo("REJECTED");
        assertThat(rejected.body().get("endReason").asString()).isEqualTo("SELLER_REJECTED");
        assertThat(rejected.body().get("rejectionReason").asString()).isEqualTo("OTHER");
        assertThat(rejected.body().get("rejectionNote").asString()).isEqualTo("Synthetic: the stall is closed this week");
        assertThat(balance(live, p)).containsExactly(4, 0);
        assertThat(releases(o)).isEqualTo(1);
        Response replay = live.shop().seller().client().send(HttpMethod.POST, live.orders() + "/" + o.orderId() + "/rejection", body, key);
        assertThat(replay.status()).isEqualTo(200);
        assertThat(replay.raw().getHeader("Idempotency-Replayed")).isEqualTo("true");
        assertThat(reject(live, o, "OUT_OF_STOCK", null).code()).isEqualTo("INVALID_STATE_TRANSITION");
        assertThat(balance(live, p)).containsExactly(4, 0);
        assertThat(releases(o)).isEqualTo(1);
        assertThat(events(o, "ordering.order.rejected")).isEqualTo(1);
        JsonNode mine = c.get(live.store() + "/orders/" + o.reference()).body();
        assertThat(mine.get("status").asString()).isEqualTo("REJECTED");
        assertThat(mine.get("rejectionReason").asString()).isEqualTo("OTHER");
        assertThat(mine.toString()).doesNotContain("stall is closed");
        // Summaries carry the end reason of terminal orders.
        assertThat(c.get(live.store() + "/orders").body().get("items").get(0).get("endReason").asString()).isEqualTo("SELLER_REJECTED");
        assertThat(live.shop().seller().client().get(live.orders()).body().get("items").get(0).get("endReason").asString())
                .isEqualTo("SELLER_REJECTED");
    }

    // ---------------------------------------------------------------- (3) (4) quote and acceptance

    @Test
    void customerAcceptsTheLatestValidQuoteAndTheFeeAndTotalAreFixed() {
        Live live = orderableStore("USD");
        Product p = product(live, "Synthetic shirt", "12.50", 5);
        HttpClientSession c = customer(newTelegramUser());
        Placed o = place(c, live, p, 2, "DELIVERY_BY_STORE");
        assertThat(detail(live, o).get("deliveryFeeStatus").asString()).isEqualTo("PENDING");

        Response r = act(live, o, "quotes", Map.of("expectedVersion", detail(live, o).get("version").asLong(), "deliveryFee", "1.50",
                "estimate", "Today before 18:00"));
        assertThat(r.status()).as(String.valueOf(r.body())).isEqualTo(200);
        JsonNode q = r.body();
        assertThat(q.get("status").asString()).isEqualTo("AWAITING_ACCEPTANCE");
        assertThat(q.get("deliveryFeeStatus").asString()).isEqualTo("QUOTED");
        assertThat(actions(q)).containsExactly("REVISE_QUOTE", "REJECT");
        JsonNode v1 = q.get("quotes").get(0);
        assertThat(v1.get("version").asInt()).isEqualTo(1);
        assertThat(v1.get("status").asString()).isEqualTo("OPEN");
        assertThat(v1.get("deliveryFee").get("amount").asString()).isEqualTo("1.50");
        assertThat(v1.get("total").get("amount").asString()).isEqualTo("26.50");
        assertThat(v1.get("estimate").asString()).isEqualTo("Today before 18:00");
        Instant issued = at(v1, "issuedAt");
        assertThat(at(v1, "expiresAt")).isEqualTo(issued.plus(Duration.ofHours(2)));
        assertThat(at(q, "quoteExpiresAt")).isEqualTo(at(v1, "expiresAt"));
        assertThat(reminders(o)).extracting(Reminder::due).containsExactly(issued.plus(Duration.ofMinutes(90)));
        JsonNode issuedPayload = json.readTree(platform(() -> jdbc.sql(
                "SELECT CAST(payload AS text) FROM outbox_event WHERE aggregate_id = :o AND event_type = 'ordering.quote.issued'")
                .param("o", UUID.fromString(o.orderId())).query(String.class).single()));
        assertThat(issuedPayload.get("version").asInt()).isEqualTo(1);
        assertThat(issuedPayload.get("revision").asBoolean()).isFalse();
        assertThat(issuedPayload.get("reminderScheduled").asBoolean()).isTrue();
        assertThat(Instant.parse(issuedPayload.get("expiresAt").asString())).isEqualTo(at(v1, "expiresAt"));

        JsonNode mine = c.get(live.store() + "/orders/" + o.reference()).body();
        assertThat(mine.get("status").asString()).isEqualTo("AWAITING_ACCEPTANCE");
        assertThat(mine.get("total").get("amount").asString()).isEqualTo("26.50");
        assertThat(mine.get("quotes").size()).isEqualTo(1);
        assertThat(at(mine, "quoteExpiresAt")).isEqualTo(at(v1, "expiresAt"));
        JsonNode summary = c.get(live.store() + "/orders").body().get("items").get(0);
        assertThat(summary.has("quoteExpiresAt")).isTrue();
        assertThat(summary.has("endReason")).isFalse();
        assertThat(c.post(live.store() + "/orders/" + o.reference() + "/cancellation", Map.of()).code()).isEqualTo("INVALID_STATE_TRANSITION");

        Response accepted = decide(c, live, o, "quote-acceptance", 1);
        assertThat(accepted.status()).as(String.valueOf(accepted.body())).isEqualTo(200);
        assertThat(accepted.body().get("status").asString()).isEqualTo("CONFIRMED");
        assertThat(accepted.body().get("deliveryFee").get("amount").asString()).isEqualTo("1.50");
        assertThat(accepted.body().get("total").get("amount").asString()).isEqualTo("26.50");
        assertThat(accepted.body().get("quotes").get(0).get("status").asString()).isEqualTo("ACCEPTED");
        assertThat(accepted.body().has("quoteExpiresAt")).isFalse();
        assertThat(balance(live, p)).containsExactly(5, 2);
        assertThat(activeReservations(o)).isEqualTo(1);
        String stored = platform(() -> jdbc.sql(
                "SELECT delivery_fee || '/' || order_total || '/' || (quote_expires_at IS NULL) FROM customer_order WHERE id = :o")
                .param("o", UUID.fromString(o.orderId())).query(String.class).single());
        assertThat(stored).isEqualTo("1.50/26.50/true");
        assertThat(reminders(o)).extracting(Reminder::status, Reminder::lastError).containsExactly(Tuple.tuple("DONE", "CANCELLED_OBSOLETE"));
        assertThat(decide(c, live, o, "quote-acceptance", 1).status()).isEqualTo(200);
        assertThat(events(o, "ordering.quote.accepted")).isEqualTo(1);
        assertThat(decide(c, live, o, "quote-decline", 1).code()).isEqualTo("INVALID_STATE_TRANSITION");
        // PROMPT-016C: cash on delivery is due at the door, so the order can be prepared or dispatched now.
        assertThat(actions(detail(live, o))).containsExactly("START_PREPARING", "DISPATCH", "CANCEL_FOR_MISSING_STOCK"); // PROMPT-017
        // The seller is told (no bot link here: recorded as no destination, never as delivered).
        drain();
        assertThat(count(o, "SELECT count(*) FROM outbox_event WHERE aggregate_id = :o AND event_type = 'ordering.quote.accepted' AND status = 'DONE'"))
                .isEqualTo(1);
        assertThat(audits(o, "telegram.order_notice")).isEqualTo(2); // the request and the acceptance
    }

    @Test
    void quoteAmountsAreValidatedExactlyAndTheServerComputesTheTotal() {
        Live live = orderableStore("KHR");
        Product rice = product(live, "Synthetic rice", "25000", 10);
        HttpClientSession c = customer(newTelegramUser());
        Placed o = place(c, live, rice, 2, "DELIVERY_BY_APP");
        for (String bad : List.of("1000.50", "1000.00", "-1", "abc", "1e3", "12345678901", "")) {
            Response r = quote(live, o, bad);
            assertThat(r.status()).as(bad).isEqualTo(422);
            assertThat(r.code()).as(bad).isEqualTo("VALIDATION_FAILED");
        }
        Response tooLong = act(live, o, "quotes", Map.of("expectedVersion", 0, "deliveryFee", "4000", "estimate", "x".repeat(121)));
        assertThat(tooLong.status()).isEqualTo(422);
        assertThat(count(o, "SELECT count(*) FROM order_quote WHERE order_id = :o")).isZero();
        JsonNode q = quoted(live, o, "4000");
        assertThat(q.get("quotes").get(0).get("total").get("amount").asString()).isEqualTo("54000");
        assertThat(q.get("quotes").get(0).get("deliveryFee").get("currency").asString()).isEqualTo("KHR");
        Placed free = place(c, live, rice, 1, "DELIVERY_BY_STORE");
        assertThat(quoted(live, free, "0").get("quotes").get(0).get("total").get("amount").asString()).isEqualTo("25000");
    }

    // ---------------------------------------------------------------- (5) (6) revisions

    @Test
    void replacedQuotesCannotBeAcceptedAndOnlyTwoRevisionsAreAllowed() {
        Live live = orderableStore("USD");
        Product p = product(live, "Synthetic mug", "3.00", 5);
        HttpClientSession c = customer(newTelegramUser());
        Placed o = place(c, live, p, 1, "DELIVERY_BY_STORE");
        quoted(live, o, "1.00");
        clock.advance(Duration.ofMinutes(5));
        JsonNode v2 = quoted(live, o, "1.25");
        assertThat(v2.get("quotes").get(0).get("status").asString()).isEqualTo("SUPERSEDED");
        assertThat(v2.get("quotes").get(1).get("status").asString()).isEqualTo("OPEN");
        assertThat(v2.get("quotes").get(1).get("total").get("amount").asString()).isEqualTo("4.25");

        Response old = decide(c, live, o, "quote-acceptance", 1);
        assertThat(old.status()).isEqualTo(409);
        assertThat(old.code()).isEqualTo("QUOTE_SUPERSEDED");
        assertThat(decide(c, live, o, "quote-decline", 1).code()).isEqualTo("QUOTE_SUPERSEDED");
        assertThat(decide(c, live, o, "quote-acceptance", 0).status()).isEqualTo(422);

        clock.advance(Duration.ofMinutes(5));
        JsonNode v3 = quoted(live, o, "1.10");
        assertThat(v3.get("quotes").size()).isEqualTo(3);
        assertThat(actions(v3)).containsExactly("REJECT");
        Response fourth = quote(live, o, "1.00");
        assertThat(fourth.status()).isEqualTo(409);
        assertThat(fourth.code()).isEqualTo("QUOTE_REVISION_LIMIT");
        assertThat(count(o, "SELECT count(*) FROM order_quote WHERE order_id = :o")).isEqualTo(3);
        assertThat(count(o, "SELECT count(*) FROM order_quote WHERE order_id = :o AND status = 'OPEN'")).isEqualTo(1);
        assertThat(v3.get("merchandiseTotal").get("amount").asString()).isEqualTo("3.00");
        assertThat(decide(c, live, o, "quote-acceptance", 3).body().get("total").get("amount").asString()).isEqualTo("4.10");
    }

    // ---------------------------------------------------------------- (7) (8) expiry cap and short revision

    @Test
    void revisionExpiryRespectsTheFourHourCapAndAShortRevisionWritesNoReminder() {
        Live live = orderableStore("USD");
        Product p = product(live, "Synthetic cap", "4.00", 5);
        HttpClientSession c = customer(newTelegramUser());
        Placed o = place(c, live, p, 1, "DELIVERY_BY_APP");
        Instant first = at(quoted(live, o, "1.00").get("quotes").get(0), "issuedAt");

        advance(live, Duration.ofMinutes(110));
        JsonNode v2 = quoted(live, o, "1.20").get("quotes").get(1);
        assertThat(at(v2, "expiresAt")).isEqualTo(at(v2, "issuedAt").plus(Duration.ofHours(2)));
        assertThat(at(v2, "expiresAt")).isEqualTo(first.plus(Duration.ofMinutes(230)));

        advance(live, Duration.ofMinutes(110));
        JsonNode result = quoted(live, o, "1.30");
        JsonNode v3 = result.get("quotes").get(2);
        // min(issuedAt + 2 h, version 1 + 4 h): the absolute cap wins, 20 minutes after issue.
        assertThat(at(v3, "expiresAt")).isEqualTo(first.plus(Duration.ofHours(4)));
        assertThat(at(result, "quoteExpiresAt")).isEqualTo(first.plus(Duration.ofHours(4)));
        assertThat(reminders(o)).extracting(Reminder::version).doesNotContain(3);
        assertThat(count(o, "SELECT count(*) FROM order_quote WHERE order_id = :o AND version = 3 AND remind_at IS NULL")).isEqualTo(1);
        assertThat(count(o, """
                SELECT count(*) FROM outbox_event WHERE aggregate_id = :o AND event_type = 'ordering.quote.issued'
                   AND payload ->> 'version' = '3' AND payload ->> 'reminderScheduled' = 'false' AND payload ->> 'revision' = 'true'
                """)).isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM outbox_event WHERE aggregate_id = :o AND event_type = 'ordering.quote.reminder_due' AND status = 'PENDING'"))
                .isZero();
    }

    // ---------------------------------------------------------------- (9) exactly 30 vs 31 minutes (RD-T04)

    @Test
    void exactlyThirtyMinutesLeftWritesAReminderDueAtOnceAndThirtyOneWritesOneDueAtExpiryMinusThirty() {
        Live live = orderableStore("USD");
        Product p = product(live, "Synthetic tea", "2.00", 10);
        HttpClientSession c = customer(newTelegramUser());
        Placed exact = place(c, live, p, 1, "DELIVERY_BY_STORE");
        Placed longer = place(c, live, p, 1, "DELIVERY_BY_STORE");
        Instant first = at(quoted(live, exact, "1.00").get("quotes").get(0), "issuedAt");
        assertThat(at(quoted(live, longer, "1.00").get("quotes").get(0), "issuedAt")).isEqualTo(first);
        advance(live, Duration.ofMinutes(110));
        quoted(live, exact, "1.10");
        quoted(live, longer, "1.10");

        advance(live, Duration.ofMinutes(99)); // version 1 + 3 h 29 min: 31 minutes before the 4-hour cap
        JsonNode v3Longer = quoted(live, longer, "1.20").get("quotes").get(2);
        assertThat(at(v3Longer, "expiresAt")).isEqualTo(first.plus(Duration.ofHours(4)));
        assertThat(reminders(longer)).filteredOn(r -> r.version() == 3).extracting(Reminder::due)
                .containsExactly(first.plus(Duration.ofHours(4)).minus(Duration.ofMinutes(30)));
        assertThat(count(longer, "SELECT count(*) FROM order_quote WHERE order_id = :o AND version = 3 AND remind_at IS NOT NULL")).isEqualTo(1);

        advance(live, Duration.ofMinutes(1)); // exactly 30 minutes before the cap
        JsonNode v3Exact = quoted(live, exact, "1.20").get("quotes").get(2);
        assertThat(at(v3Exact, "expiresAt")).isEqualTo(at(v3Exact, "issuedAt").plus(Duration.ofMinutes(30)));
        // RD-T04 (corrects RD-R01): exactly 30 minutes left still gets the reminder, due at once (expiry − 30 min = issue time).
        assertThat(reminders(exact)).filteredOn(r -> r.version() == 3).extracting(Reminder::due)
                .containsExactly(at(v3Exact, "issuedAt"));
        assertThat(count(exact, "SELECT count(*) FROM order_quote WHERE order_id = :o AND version = 3 AND remind_at = issued_at")).isEqualTo(1);
        // The due reminder takes effect once (recorded; refused for delivery because this customer did not allow messages).
        drain();
        assertThat(audits(exact, "order.quote_reminder_due")).isEqualTo(1);
    }

    // ---------------------------------------------------------------- (10) obsolete reminders

    @Test
    void obsoleteRemindersAreCancelledAndADueObsoleteReminderHasNoEffect() {
        Live live = orderableStore("USD");
        Product p = product(live, "Synthetic scarf", "7.00", 10);
        HttpClientSession c = customer(newTelegramUser());
        Placed replaced = place(c, live, p, 1, "DELIVERY_BY_STORE");
        Placed declined = place(c, live, p, 2, "DELIVERY_BY_STORE");
        Placed withdrawn = place(c, live, p, 1, "DELIVERY_BY_APP");
        Instant t0 = at(quoted(live, replaced, "1.00").get("quotes").get(0), "issuedAt");
        quoted(live, declined, "1.00");
        quoted(live, withdrawn, "1.00");

        // Decline: cancelled, reservations released once, reminder cancelled; repeating returns the same order.
        Response d = decide(c, live, declined, "quote-decline", 1);
        assertThat(d.status()).as(String.valueOf(d.body())).isEqualTo(200);
        assertThat(d.body().get("status").asString()).isEqualTo("CANCELLED");
        assertThat(d.body().get("endReason").asString()).isEqualTo("QUOTE_DECLINED");
        assertThat(d.body().get("quotes").get(0).get("status").asString()).isEqualTo("DECLINED");
        assertThat(decide(c, live, declined, "quote-decline", 1).status()).isEqualTo(200);
        assertThat(decide(c, live, declined, "quote-acceptance", 1).code()).isEqualTo("INVALID_STATE_TRANSITION");
        assertThat(releases(declined)).isEqualTo(1);
        assertThat(reminders(declined)).extracting(Reminder::lastError).containsExactly("CANCELLED_OBSOLETE");
        assertThat(events(declined, "ordering.quote.declined")).isEqualTo(1);

        // Withdraw: the seller rejects an unaccepted quote.
        Response w = reject(live, withdrawn, "CANNOT_DELIVER_TO_AREA", null);
        assertThat(w.status()).as(String.valueOf(w.body())).isEqualTo(200);
        assertThat(w.body().get("status").asString()).isEqualTo("REJECTED");
        assertThat(w.body().get("quotes").get(0).get("status").asString()).isEqualTo("WITHDRAWN");
        assertThat(w.body().has("quoteExpiresAt")).isFalse();
        assertThat(releases(withdrawn)).isEqualTo(1);
        assertThat(reminders(withdrawn)).extracting(Reminder::lastError).containsExactly("CANCELLED_OBSOLETE");
        assertThat(decide(c, live, withdrawn, "quote-acceptance", 1).code()).isEqualTo("INVALID_STATE_TRANSITION");
        assertThat(balance(live, p)).containsExactly(10, 1);

        // Replace: version 1's reminder is cancelled and version 2 gets its own.
        advance(live, Duration.ofMinutes(60));
        quoted(live, replaced, "1.50");
        List<Reminder> rs = reminders(replaced);
        assertThat(rs).extracting(Reminder::version, Reminder::status, Reminder::lastError).containsExactly(
                Tuple.tuple(1, "DONE", "CANCELLED_OBSOLETE"), Tuple.tuple(2, "PENDING", null));
        assertThat(rs.get(1).due()).isEqualTo(t0.plus(Duration.ofMinutes(60 + 90)));

        // Simulate a lost cancellation: version 1's reminder is pending again and becomes due. It has no effect.
        ownerExecute("UPDATE outbox_event SET status = 'PENDING', processed_at = NULL, last_error = NULL WHERE aggregate_id = '"
                + replaced.orderId() + "' AND event_type = 'ordering.quote.reminder_due' AND payload ->> 'version' = '1'");
        advance(live, Duration.ofMinutes(40)); // t0 + 1 h 40: version 1's reminder is due, version 2's is not
        drain();
        assertThat(reminders(replaced)).extracting(Reminder::version, Reminder::status).containsExactly(
                Tuple.tuple(1, "DONE"), Tuple.tuple(2, "PENDING"));
        assertThat(audits(replaced, "order.quote_reminder_due")).isZero();

        // Version 2's reminder becomes due: recorded once (customer delivery suppressed, no destination); never twice.
        advance(live, Duration.ofMinutes(50)); // t0 + 2 h 30
        drain();
        assertThat(reminders(replaced)).extracting(Reminder::status).containsOnly("DONE");
        assertThat(audits(replaced, "order.quote_reminder_due")).isEqualTo(1);
        assertThat(platform(() -> jdbc.sql("SELECT details ->> 'version' FROM audit_event WHERE action = 'order.quote_reminder_due' AND target_id = :o")
                .param("o", replaced.orderId()).query(String.class).single())).isEqualTo("2");
    }

    @Test
    void aReminderIsNeverRecordedAfterTheQuoteExpired() {
        Live live = orderableStore("USD");
        Product p = product(live, "Synthetic bowl", "5.00", 3);
        HttpClientSession c = customer(newTelegramUser());
        Placed o = place(c, live, p, 1, "DELIVERY_BY_STORE");
        quoted(live, o, "1.00");
        // One jump past the expiry: the reminder became due 30 minutes earlier but was not processed in time.
        clock.advance(Duration.ofHours(2).plusMinutes(1));
        drain();
        expiry.expireDue();
        drain();
        assertThat(audits(o, "order.quote_reminder_due")).isZero();
        assertThat(reminders(o)).extracting(Reminder::status).containsOnly("DONE");
        assertThat(c.get(live.store() + "/orders/" + o.reference()).body().get("status").asString()).isEqualTo("EXPIRED");
    }

    // ---------------------------------------------------------------- (11) quote expiry

    @Test
    void quoteExpiryReleasesReservationsOnce() throws Exception {
        Live live = orderableStore("USD");
        Product p = product(live, "Synthetic pot", "9.00", 5);
        HttpClientSession c = customer(newTelegramUser());
        Placed o = place(c, live, p, 2, "DELIVERY_BY_STORE");
        quoted(live, o, "2.00");
        assertThat(expiry.expireOne(live.shop().storeId(), UUID.fromString(o.orderId()))).isFalse();
        assertThat(balance(live, p)).containsExactly(5, 2);

        clock.advance(Duration.ofHours(2));
        ExecutorService pool = Executors.newFixedThreadPool(3);
        List<Callable<Boolean>> workers = new ArrayList<>();
        for (int i = 0; i < 3; i++) {
            workers.add(() -> expiry.expireOne(live.shop().storeId(), UUID.fromString(o.orderId())));
        }
        int won = 0;
        for (Future<Boolean> f : pool.invokeAll(workers)) {
            won += f.get() ? 1 : 0;
        }
        pool.shutdown();
        expiry.expireDue();
        // The scheduled job may have expired it first; either way exactly one transition happened.
        assertThat(won).isLessThanOrEqualTo(1);
        JsonNode mine = c.get(live.store() + "/orders/" + o.reference()).body();
        assertThat(mine.get("status").asString()).isEqualTo("EXPIRED");
        assertThat(mine.get("endReason").asString()).isEqualTo("QUOTE_EXPIRED");
        assertThat(mine.get("quotes").get(0).get("status").asString()).isEqualTo("EXPIRED");
        assertThat(balance(live, p)).containsExactly(5, 0);
        assertThat(releases(o)).isEqualTo(1);
        assertThat(events(o, "ordering.quote.expired")).isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM order_status_history WHERE order_id = :o AND to_state = 'EXPIRED'")).isEqualTo(1);
        assertThat(reminders(o)).extracting(Reminder::status).containsOnly("DONE");
        Response late = decide(c, live, o, "quote-acceptance", 1);
        assertThat(late.status()).isEqualTo(409);
        assertThat(late.code()).isEqualTo("QUOTE_EXPIRED");
    }

    /** Review finding 5: a passed deadline ends the order by expiry, never as a seller rejection. */
    @Test
    void rejectionAfterADeadlineIsRefusedAndTheExpiryKeepsItsEndReason() {
        Live live = orderableStore("USD");
        Product p = product(live, "Synthetic ladle", "4.00", 6);
        HttpClientSession c = customer(newTelegramUser());
        Placed quotedOrder = place(c, live, p, 1, "DELIVERY_BY_STORE");
        quoted(live, quotedOrder, "1.00");
        Placed pending = place(c, live, p, 1, "PICKUP");

        advance(live, Duration.ofHours(2));
        assertThat(actions(detail(live, quotedOrder))).doesNotContain("REJECT", "REVISE_QUOTE");
        Response lateQuote = reject(live, quotedOrder, "OUT_OF_STOCK", null);
        assertThat(lateQuote.status()).isEqualTo(409);
        assertThat(lateQuote.code()).isIn("QUOTE_EXPIRED", "INVALID_STATE_TRANSITION");

        // The seller session cannot live 22 more hours, so the pickup request's deadline is moved into the past instead
        // (throwaway test database).
        platform(() -> jdbc.sql("UPDATE customer_order SET confirmation_deadline = :d WHERE id = :o")
                .param("d", java.sql.Timestamp.from(clock.instant().minusSeconds(60))).param("o", UUID.fromString(pending.orderId()))
                .update());
        assertThat(actions(detail(live, pending))).isEmpty();
        Response latePending = reject(live, pending, "OUT_OF_STOCK", null);
        assertThat(latePending.status()).isEqualTo(409);
        assertThat(latePending.code()).isIn("CONFIRMATION_DEADLINE_PASSED", "INVALID_STATE_TRANSITION");

        expiry.expireDue();
        assertThat(detail(live, quotedOrder).get("endReason").asString()).isEqualTo("QUOTE_EXPIRED");
        assertThat(detail(live, pending).get("endReason").asString()).isEqualTo("CONFIRMATION_DEADLINE_PASSED");
        assertThat(releases(quotedOrder)).isEqualTo(1);
        assertThat(releases(pending)).isEqualTo(1);
        assertThat(balance(live, p)).containsExactly(6, 0);
    }

    // ---------------------------------------------------------------- (12) (13) concurrency

    @Test
    void concurrentAcceptanceAndExpiryHaveExactlyOneOutcome() throws Exception {
        Live live = orderableStore("USD");
        Product p = product(live, "Synthetic jar", "6.00", 20);
        HttpClientSession c = customer(newTelegramUser());
        List<Placed> orders = new ArrayList<>();
        List<Instant> expiries = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            Placed o = place(c, live, p, 1, "DELIVERY_BY_STORE");
            orders.add(o);
            expiries.add(at(quoted(live, o, "1.00").get("quotes").get(0), "expiresAt"));
            advance(live, Duration.ofMinutes(10));
        }
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            for (int i = 0; i < orders.size(); i++) {
                Placed o = orders.get(i);
                Instant deadline = expiries.get(i);
                clock.set(deadline.minusMillis(1));
                CountDownLatch start = new CountDownLatch(1);
                Future<Response> accept = pool.submit(() -> {
                    start.await();
                    return decide(c, live, o, "quote-acceptance", 1);
                });
                Future<Boolean> expire = pool.submit(() -> {
                    start.await();
                    clock.set(deadline);
                    return expiry.expireOne(live.shop().storeId(), UUID.fromString(o.orderId()));
                });
                start.countDown();
                Response a = accept.get();
                expire.get();
                expiry.expireDue();
                String status = platform(() -> jdbc.sql("SELECT status FROM customer_order WHERE id = :o").param("o", UUID.fromString(o.orderId()))
                        .query(String.class).single());
                if (a.status() == 200) {
                    assertThat(status).isEqualTo("CONFIRMED");
                    assertThat(activeReservations(o)).isEqualTo(1);
                    assertThat(releases(o)).isZero();
                    assertThat(events(o, "ordering.quote.accepted")).isEqualTo(1);
                    assertThat(events(o, "ordering.quote.expired")).isZero();
                    assertThat(count(o, "SELECT count(*) FROM order_quote WHERE order_id = :o AND status = 'ACCEPTED'")).isEqualTo(1);
                } else {
                    assertThat(a.status()).as(String.valueOf(a.body())).isEqualTo(409);
                    assertThat(a.code()).isEqualTo("QUOTE_EXPIRED");
                    assertThat(status).isEqualTo("EXPIRED");
                    assertThat(activeReservations(o)).isZero();
                    assertThat(releases(o)).isEqualTo(1);
                    assertThat(events(o, "ordering.quote.expired")).isEqualTo(1);
                    assertThat(events(o, "ordering.quote.accepted")).isZero();
                    assertThat(count(o, "SELECT count(*) FROM order_quote WHERE order_id = :o AND status = 'EXPIRED'")).isEqualTo(1);
                }
            }
        } finally {
            pool.shutdown();
        }
        assertThat(balance(live, p)[0]).isEqualTo(20);
    }

    @Test
    void concurrentSellerConfirmationAndCustomerCancellationHaveOneConsistentOutcome() throws Exception {
        Live live = orderableStore("USD");
        Product p = product(live, "Synthetic spoon", "1.00", 20);
        HttpClientSession c = customer(newTelegramUser());
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            for (int i = 0; i < 4; i++) {
                Placed o = place(c, live, p, 2, "PICKUP");
                long version = detail(live, o).get("version").asLong();
                CountDownLatch start = new CountDownLatch(1);
                Future<Response> seller = pool.submit(() -> {
                    start.await();
                    return act(live, o, "acceptance", Map.of("expectedVersion", version));
                });
                Future<Response> customerCancel = pool.submit(() -> {
                    start.await();
                    return c.post(live.store() + "/orders/" + o.reference() + "/cancellation", Map.of());
                });
                start.countDown();
                Response s = seller.get();
                Response x = customerCancel.get();
                assertThat(List.of(s.status(), x.status())).as(s.body() + " / " + x.body()).containsExactlyInAnyOrder(200, 409);
                String status = detail(live, o).get("status").asString();
                if (s.status() == 200) {
                    assertThat(status).isEqualTo("CONFIRMED");
                    assertThat(x.code()).isEqualTo("INVALID_STATE_TRANSITION");
                    assertThat(activeReservations(o)).isEqualTo(1);
                    assertThat(releases(o)).isZero();
                } else {
                    assertThat(status).isEqualTo("CANCELLED");
                    assertThat(s.code()).isIn("INVALID_STATE_TRANSITION", "ORDER_CHANGED");
                    assertThat(activeReservations(o)).isZero();
                    assertThat(releases(o)).isEqualTo(1);
                }
                assertThat(count(o, """
                        SELECT count(*) FROM order_status_history WHERE order_id = :o AND dimension = 'ORDER' AND from_state = 'PENDING_CONFIRMATION'
                        """)).isEqualTo(1);
            }
        } finally {
            pool.shutdown();
        }
        assertThat(balance(live, p)[0]).isEqualTo(20);
    }

    // ---------------------------------------------------------------- (14) (17) (18) pending limit (OI-093)

    @Test
    void fivePendingRequestsAreAllowedTheSixthIsRefusedAndTerminalOrdersFreeCapacity() {
        Live live = orderableStore("USD");
        Live other = orderableStore("USD");
        Product p = product(live, "Synthetic soap", "2.00", 50);
        Product q = product(other, "Synthetic towel", "3.00", 50);
        HttpClientSession c = customer(newTelegramUser());
        List<Placed> open = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            open.add(place(c, live, p, 1, "PICKUP"));
        }
        // An order awaiting the customer's quote acceptance is still open.
        Placed awaiting = place(c, live, p, 1, "DELIVERY_BY_STORE");
        quoted(live, awaiting, "1.00");

        fillCart(c, live, p, 1);
        Response sixth = submit(c, live, request(c, live, "PICKUP"), UUID.randomUUID().toString());
        assertThat(sixth.status()).isEqualTo(409);
        assertThat(sixth.code()).isEqualTo("PENDING_ORDER_LIMIT");
        assertThat(sixth.body().get("limit").asInt()).isEqualTo(5);
        assertThat(c.get(live.store() + "/cart").body().get("items").size()).isEqualTo(1);
        assertThat(openOf(awaiting)).isEqualTo(5);

        // (18) Independent per customer and per store.
        HttpClientSession someoneElse = customer(newTelegramUser());
        place(someoneElse, live, p, 1, "PICKUP");
        place(c, other, q, 1, "PICKUP");
        assertThat(openOf(awaiting)).isEqualTo(5);

        // A lowered limit keeps existing requests and refuses new ones until the count is below it.
        ownerExecute("UPDATE platform_setting SET value = '{\"value\": 2}' WHERE key = 'orders.max_pending_per_customer'");
        try {
            rateLimits.reset();
            Response lowered = submit(c, live, request(c, live, "PICKUP"), UUID.randomUUID().toString());
            assertThat(lowered.code()).isEqualTo("PENDING_ORDER_LIMIT");
            assertThat(lowered.body().get("limit").asInt()).isEqualTo(2);
            assertThat(openOf(awaiting)).isEqualTo(5);
        } finally {
            ownerExecute("UPDATE platform_setting SET value = '{\"value\": 5}' WHERE key = 'orders.max_pending_per_customer'");
        }

        // (17) A cancelled request frees a slot; confirmed, declined and rejected ones too.
        assertThat(c.post(live.store() + "/orders/" + open.get(1).reference() + "/cancellation", Map.of()).status()).isEqualTo(200);
        rateLimits.reset();
        Response afterCancel = submit(c, live, request(c, live, "PICKUP"), UUID.randomUUID().toString());
        assertThat(afterCancel.status()).as(String.valueOf(afterCancel.body())).isEqualTo(201);
        Placed newest = new Placed(afterCancel.body().get("orderId").asString(), afterCancel.body().get("reference").asString());
        fillCart(c, live, p, 1);
        assertThat(submit(c, live, request(c, live, "PICKUP"), UUID.randomUUID().toString()).code()).isEqualTo("PENDING_ORDER_LIMIT");
        assertThat(confirm(live, open.get(2)).status()).isEqualTo(200);
        assertThat(decide(c, live, awaiting, "quote-decline", 1).status()).isEqualTo(200);
        assertThat(reject(live, newest, "OUT_OF_STOCK", null).status()).isEqualTo(200);
        assertThat(openOf(awaiting)).isEqualTo(2);
        for (int i = 0; i < 3; i++) {
            if (i > 0) {
                fillCart(c, live, p, 1);
            }
            rateLimits.reset();
            Response r = submit(c, live, request(c, live, "PICKUP"), UUID.randomUUID().toString());
            assertThat(r.status()).as(String.valueOf(r.body())).isEqualTo(201);
        }
        assertThat(openOf(awaiting)).isEqualTo(5);
        fillCart(c, live, p, 1);
        assertThat(submit(c, live, request(c, live, "PICKUP"), UUID.randomUUID().toString()).code()).isEqualTo("PENDING_ORDER_LIMIT");
    }

    // ---------------------------------------------------------------- (16) idempotent retry at the limit

    @Test
    void anIdempotentRetryOfACreatedOrderSucceedsAtTheLimitWithoutUsingASlot() {
        Live live = orderableStore("USD");
        Product p = product(live, "Synthetic brush", "2.00", 50);
        HttpClientSession c = customer(newTelegramUser());
        for (int i = 0; i < 4; i++) {
            place(c, live, p, 1, "PICKUP");
        }
        fillCart(c, live, p, 1);
        Map<String, Object> body = request(c, live, "PICKUP");
        String key = UUID.randomUUID().toString();
        Response fifth = submit(c, live, body, key);
        assertThat(fifth.status()).isEqualTo(201);
        Placed f = new Placed(fifth.body().get("orderId").asString(), fifth.body().get("reference").asString());
        // At the limit now; the response was lost and the client retries with the same key and body.
        rateLimits.reset();
        Response retry = submit(c, live, body, key);
        assertThat(retry.status()).isEqualTo(201);
        assertThat(retry.raw().getHeader("Idempotency-Replayed")).isEqualTo("true");
        assertThat(retry.body().get("reference").asString()).isEqualTo(f.reference());
        // Even after the idempotency record is gone, the submission key maps back to the order before the limit check.
        platform(() -> jdbc.sql("DELETE FROM idempotency_record WHERE idempotency_key = CAST(:k AS uuid)").param("k", key).update());
        rateLimits.reset();
        Response late = submit(c, live, body, key);
        assertThat(late.status()).as(String.valueOf(late.body())).isEqualTo(201);
        assertThat(late.body().get("reference").asString()).isEqualTo(f.reference());
        assertThat(openOf(f)).isEqualTo(5);
        assertThat(count(f, "SELECT count(*) FROM customer_order x, customer_order y WHERE y.id = :o AND x.store_id = y.store_id AND x.customer_id = y.customer_id"))
                .isEqualTo(5);
    }

    // ---------------------------------------------------------------- (15) concurrent submissions

    @Test
    void concurrentSubmissionsCannotExceedTheLimit() throws Exception {
        Live live = orderableStore("USD");
        Product p = product(live, "Synthetic comb", "1.50", 50);
        HttpClientSession c = customer(newTelegramUser());
        Placed first = null;
        for (int i = 0; i < 4; i++) {
            Placed o = place(c, live, p, 1, "PICKUP");
            first = first == null ? o : first;
        }
        fillCart(c, live, p, 1);
        Map<String, Object> body = request(c, live, "PICKUP");
        ExecutorService pool = Executors.newFixedThreadPool(4);
        List<Callable<Response>> attempts = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            attempts.add(() -> submit(c, live, body, UUID.randomUUID().toString()));
        }
        List<Response> results = new ArrayList<>();
        for (Future<Response> f : pool.invokeAll(attempts)) {
            results.add(f.get());
        }
        pool.shutdown();
        assertThat(results.stream().filter(r -> r.status() == 201)).hasSize(1);
        assertThat(results.stream().filter(r -> r.status() != 201).map(Response::code))
                .allMatch(code -> List.of("PENDING_ORDER_LIMIT", "CART_EMPTY").contains(code));
        assertThat(openOf(first)).isEqualTo(5);
        // With the cart refilled, the limit (not the cart) refuses.
        fillCart(c, live, p, 1);
        assertThat(submit(c, live, request(c, live, "PICKUP"), UUID.randomUUID().toString()).code()).isEqualTo("PENDING_ORDER_LIMIT");
        assertThat(openOf(first)).isEqualTo(5);
    }

    // ---------------------------------------------------------------- (19) isolation

    @Test
    void customersAndSellersCannotActOnOthersOrders() {
        Live live = orderableStore("USD");
        Live otherStore = orderableStore("USD");
        Product p = product(live, "Synthetic plate", "4.00", 10);
        HttpClientSession owner = customer(newTelegramUser());
        HttpClientSession stranger = customer(newTelegramUser());
        Placed delivery = place(owner, live, p, 1, "DELIVERY_BY_STORE");
        Placed pickup = place(owner, live, p, 1, "PICKUP");
        quoted(live, delivery, "1.00");

        assertThat(decide(stranger, live, delivery, "quote-acceptance", 1).status()).isEqualTo(404);
        assertThat(decide(stranger, live, delivery, "quote-decline", 1).status()).isEqualTo(404);
        assertThat(owner.post(otherStore.store() + "/orders/" + delivery.reference() + "/quote-acceptance", Map.of("quoteVersion", 1)).status())
                .isEqualTo(404);
        assertThat(live.shop().seller().client().post(live.store() + "/orders/" + delivery.reference() + "/quote-acceptance",
                Map.of("quoteVersion", 1)).status()).isIn(401, 403);

        HttpClientSession otherSeller = otherStore.shop().seller().client();
        for (String base : List.of(live.orders(), otherStore.orders())) {
            assertThat(otherSeller.send(HttpMethod.POST, base + "/" + pickup.orderId() + "/acceptance", Map.of("expectedVersion", 0), idem()).status())
                    .isEqualTo(404);
            assertThat(otherSeller.send(HttpMethod.POST, base + "/" + pickup.orderId() + "/rejection",
                    Map.of("expectedVersion", 0, "reason", "OUT_OF_STOCK"), idem()).status()).isEqualTo(404);
            assertThat(otherSeller.send(HttpMethod.POST, base + "/" + delivery.orderId() + "/quotes",
                    Map.of("expectedVersion", 1, "deliveryFee", "0"), idem()).status()).isEqualTo(404);
            assertThat(otherSeller.get(base + "/" + delivery.orderId()).status()).isEqualTo(404);
        }
        assertThat(detail(live, pickup).get("status").asString()).isEqualTo("PENDING_CONFIRMATION");
        assertThat(detail(live, delivery).get("status").asString()).isEqualTo("AWAITING_ACCEPTANCE");
        assertThat(detail(live, delivery).get("quotes").size()).isEqualTo(1);
        // The list filter accepts every SM-04 state; the pending count stays the pending-confirmation count.
        HttpClientSession seller = live.shop().seller().client();
        JsonNode awaiting = seller.get(live.orders() + "?status=AWAITING_ACCEPTANCE").body();
        assertThat(awaiting.get("items").size()).isEqualTo(1);
        assertThat(awaiting.get("items").get(0).has("quoteExpiresAt")).isTrue();
        assertThat(awaiting.get("pendingCount").asInt()).isEqualTo(1);
        for (String s : List.of("CONFIRMED", "COMPLETED", "REJECTED", "EXPIRED", "CANCELLED", "PENDING_CONFIRMATION")) {
            assertThat(seller.get(live.orders() + "?status=" + s).status()).isEqualTo(200);
        }
        assertThat(seller.get(live.orders() + "?status=SHIPPED").status()).isEqualTo(422);
    }
}
