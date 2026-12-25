package com.telecart.payment;

import com.telecart.ordering.PaymentDeadlines;
import com.telecart.platform.crypto.SecretBox;
import com.telecart.store.PaymentSettingsService;
import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im3TestSupport;
import com.telecart.support.TelegramTestSigner;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import tools.jackson.databind.JsonNode;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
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
 * PROMPT-016C: payments (SM-05), fulfillment (SM-06), inventory settlement (SM-07) and automatic completion (SM-04) against
 * real PostgreSQL (row-level security, constraints, row locks). Synthetic data only: synthetic stores, products, customers
 * and a synthetic bank account ("Synthetic Holder", number 000-synthetic).
 *
 * <p>Deadlines are moved in the database (the seller session cannot live through a 30-minute or 24-hour clock jump) and
 * the deadline job is run explicitly; the scheduled job also runs in the background with the same clock, so assertions
 * are about the resulting state (exactly one transition, one release), not about which caller performed it.
 */
class PaymentFulfillmentIntegrationTest extends Im3TestSupport {

    private static final String ACCOUNT = "000111222333";

    @Autowired
    PaymentDeadlines deadlines;

    @Autowired
    SecretBox secrets;

    @Autowired
    PaymentSettingsService paymentSettings;

    @Autowired
    tools.jackson.databind.json.JsonMapper json;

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

    record Placed(String orderId, String reference, HttpClientSession customer) {
        UUID id() {
            return UUID.fromString(orderId);
        }
    }

    // ================================================================ fixtures

    private Live orderableStore() {
        Shop shop = shop("USD");
        makeOrderable(shop);
        String slug = shop.seller().client().get(shop.base()).body().get("slug").asString();
        ownerExecute("UPDATE store SET status = 'PUBLISHED', published_at = COALESCE(published_at, now()) WHERE id = '" + shop.storeId() + "'");
        return new Live(shop, slug);
    }

    /**
     * An online method that passed the ownership review (RD-J08): ACTIVE with a verified history row. Written directly
     * (the review flow has its own tests); values sealed exactly as PaymentSettingsService seals them.
     */
    private void onlineMethod(Live live, String method, String accountName, String accountNumber, boolean khqr) {
        UUID storeId = live.shop().storeId();
        UUID seller = live.shop().seller().id();
        inStore(live.shop(), () -> {
            UUID khqrId = khqr ? paymentSettings.uploadKhqr(seller, storeId, png(64, 64)).id() : null;
            UUID configId = jdbc.sql("SELECT id FROM payment_method_config WHERE store_id = :s AND method = :m").param("s", storeId)
                    .param("m", method).query(UUID.class).optional().orElseGet(() -> {
                        UUID id = UUID.randomUUID();
                        jdbc.sql("INSERT INTO payment_method_config (id, store_id, method, enabled, status) VALUES (:id, :s, :m, false, 'DISABLED')")
                                .param("id", id).param("s", storeId).param("m", method).update();
                        return id;
                    });
            UUID historyId = UUID.randomUUID();
            // Exactly what PaymentSettingsService.Details#asMap records: the destination is built from these values (H1).
            Map<String, Object> verified = new java.util.LinkedHashMap<>();
            verified.put("accountName", accountName);
            verified.put("bankName", "KHQR".equals(method) ? null : "Synthetic Bank");
            verified.put("accountNumber", "KHQR".equals(method) ? null : accountNumber);
            verified.put("khqrObjectId", khqrId == null ? null : khqrId.toString());
            String values = json.writeValueAsString(verified);
            jdbc.sql("""
                    INSERT INTO payment_method_config_history (id, store_id, config_id, change_type, values_ciphertext, changed_by,
                        reauthenticated_at, flagged, occurred_at) VALUES (:id, :s, :c, 'DETAILS', :v, :a, now(), false, now())
                    """).param("id", historyId).param("s", storeId).param("c", configId)
                    .param("v", secrets.seal(values.getBytes(StandardCharsets.UTF_8), "payment_method_config_history")).param("a", seller).update();
            jdbc.sql("""
                    UPDATE payment_method_config SET enabled = true, status = 'ACTIVE', account_name = :an, bank_name = :bn,
                           account_number_ciphertext = :ac, account_number_last4 = :l4, khqr_object_id = :k, verified_history_id = :h,
                           version = version + 1
                     WHERE id = :id
                    """).param("an", accountName).param("bn", "KHQR".equals(method) ? null : "Synthetic Bank")
                    .param("ac", "KHQR".equals(method) ? null : secrets.seal(accountNumber.getBytes(StandardCharsets.UTF_8), "payment_method_config"))
                    .param("l4", "KHQR".equals(method) ? null : accountNumber.substring(accountNumber.length() - 4)).param("k", khqrId).param("h", historyId)
                    .param("id", configId).update();
            return null;
        });
    }

    private Product product(Live live, String name, String price, int stock) {
        Response p = createProduct(live.shop(), name, price, "USD");
        String id = p.body().get("productId").asString();
        String sku = firstSku(p);
        assertThat(adjust(live.shop(), sku, "RESTOCK", Integer.toString(stock), "Synthetic stock").status()).isEqualTo(201);
        assertThat(transition(live.shop(), id, "ACTIVATE").status()).isEqualTo(200);
        return new Product(id, sku);
    }

    private HttpClientSession customer() {
        String initData = TelegramTestSigner.sign(TEST_BOT_TOKEN, newTelegramUser(), "Dara Synthetic", "en", clock.instant(), null);
        Response created = new HttpClientSession(mvc, CUSTOMER_ORIGIN).post("/api/v1/customer/auth/telegram-sessions", Map.of("initData", initData));
        assertThat(created.status()).isEqualTo(201);
        return new HttpClientSession(mvc, CUSTOMER_ORIGIN).bearer(created.body().get("accessToken").asString());
    }

    private Placed place(HttpClientSession c, Live live, Product p, int quantity, String fulfillment, String payment) {
        rateLimits.reset();
        assertThat(c.put(live.store() + "/cart/items/" + p.sku(), Map.of("quantity", quantity)).status()).isEqualTo(200);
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

    private static JsonNode detail(Live live, Placed o) {
        Response r = live.shop().seller().client().get(live.orders() + "/" + o.orderId());
        assertThat(r.status()).as(String.valueOf(r.body())).isEqualTo(200);
        return r.body();
    }

    private static long version(Live live, Placed o) {
        return detail(live, o).get("version").asLong();
    }

    /** A seller command with the current version (as the Seller Mini App sends it). */
    private static Response cmd(Live live, Placed o, String path, Map<String, Object> extra) {
        Map<String, Object> body = new HashMap<>(extra);
        body.putIfAbsent("expectedVersion", version(live, o));
        return live.shop().seller().client().send(HttpMethod.POST, live.orders() + "/" + o.orderId() + "/" + path, body, idem());
    }

    private static JsonNode ok(Response r) {
        assertThat(r.status()).as(String.valueOf(r.body())).isEqualTo(200);
        return r.body();
    }

    private static Response confirmPickup(Live live, Placed o) {
        return cmd(live, o, "acceptance", Map.of());
    }

    /** Delivery: the seller quotes a fee and the customer accepts version 1. */
    private static Response quoteAndAccept(Live live, Placed o, String fee) {
        ok(cmd(live, o, "quotes", Map.of("deliveryFee", fee)));
        return o.customer().post(live.store() + "/orders/" + o.reference() + "/quote-acceptance", Map.of("quoteVersion", 1));
    }

    private static Map<String, Object> checklist(boolean recipient) {
        return Map.of("fundsInOwnAccount", true, "amountMatches", true, "currencyMatches", true, "recipientMatches", recipient);
    }

    private static Response verify(Live live, Placed o, String amount, String reference) {
        Map<String, Object> body = new HashMap<>(Map.of("amountReceived", amount, "checklist", checklist(true)));
        if (reference != null) {
            body.put("transactionReference", reference);
        }
        return cmd(live, o, "payment/verification", body);
    }

    private static Response report(Placed o, Live live, String reference) {
        Map<String, Object> body = reference == null ? Map.of() : Map.of("transactionReference", reference);
        return o.customer().send(HttpMethod.POST, live.store() + "/orders/" + o.reference() + "/payment-submissions", body, idem());
    }

    private static JsonNode mine(Placed o, Live live) {
        Response r = o.customer().get(live.store() + "/orders/" + o.reference());
        assertThat(r.status()).isEqualTo(200);
        return r.body();
    }

    private String column(Placed o, String expression) {
        return platform(() -> jdbc.sql("SELECT CAST(" + expression + " AS text) FROM customer_order WHERE id = :o").param("o", o.id())
                .query(String.class).optional().orElse(null));
    }

    private int count(Placed o, String sql) {
        return platform(() -> jdbc.sql(sql).param("o", o.id()).query(Integer.class).single());
    }

    private int[] balance(Live live, Product p) {
        return inStore(live.shop(), () -> jdbc.sql("SELECT on_hand, reserved FROM inventory_balance WHERE store_id = :s AND variant_id = :v")
                .param("s", live.shop().storeId()).param("v", UUID.fromString(p.sku()))
                .query((rs, n) -> new int[] {rs.getInt(1), rs.getInt(2)}).single());
    }

    private int movements(Placed o, String type) {
        return count(o, "SELECT count(*) FROM inventory_movement WHERE order_id = :o AND type = '" + type + "'");
    }

    private List<String> reservationStates(Placed o) {
        return platform(() -> jdbc.sql("SELECT status FROM inventory_reservation WHERE order_id = :o ORDER BY id").param("o", o.id())
                .query(String.class).list());
    }

    private int audits(Placed o, String action) {
        return platform(() -> jdbc.sql("SELECT count(*) FROM audit_event WHERE action = :a AND target_id = :o")
                .param("a", action).param("o", o.orderId()).query(Integer.class).single());
    }

    /** Moves the payment deadline into the past (keeping the reconciliation deadline after it). */
    private void paymentDeadlinePassed(Placed o) {
        Instant now = clock.instant();
        platform(() -> jdbc.sql("UPDATE customer_order SET payment_deadline = :p, reconciliation_deadline = :r WHERE id = :o")
                .param("p", Timestamp.from(now.minusSeconds(60))).param("r", Timestamp.from(now.plus(Duration.ofHours(24)))).param("o", o.id())
                .update());
    }

    private void reconciliationDeadlinePassed(Placed o) {
        Instant now = clock.instant();
        platform(() -> jdbc.sql("UPDATE customer_order SET payment_deadline = :p, reconciliation_deadline = :r WHERE id = :o")
                .param("p", Timestamp.from(now.minus(Duration.ofHours(25)))).param("r", Timestamp.from(now.minusSeconds(60))).param("o", o.id())
                .update());
    }

    private Placed confirmedOnline(Live live, Product p, String fulfillment, String method) {
        Placed o = place(customer(), live, p, 2, fulfillment, method);
        if ("PICKUP".equals(fulfillment)) {
            ok(confirmPickup(live, o));
        } else {
            assertThat(quoteAndAccept(live, o, "1.50").status()).isEqualTo(200);
        }
        return o;
    }

    private static List<String> actions(JsonNode order) {
        List<String> list = new ArrayList<>();
        order.get("allowedActions").forEach(a -> list.add(a.asString()));
        return list;
    }

    private static List<Response> concurrently(List<Callable<Response>> calls) throws Exception {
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

    private String pickupCode(Placed o, Live live) {
        JsonNode view = mine(o, live);
        assertThat(view.hasNonNull("pickupCode")).as(String.valueOf(view)).isTrue();
        return view.get("pickupCode").asString();
    }

    private static String wrong(String code) {
        return code.equals("000000") ? "111111" : "000000";
    }

    // ================================================================ (1) pickup confirmation

    @Test
    void pickupConfirmationCreatesPaymentInstructions() {
        Live live = orderableStore();
        onlineMethod(live, "BANK_TRANSFER", "Synthetic Holder", ACCOUNT, false);
        Product p = product(live, "Synthetic lamp", "12.50", 5);
        Placed o = place(customer(), live, p, 2, "PICKUP", "BANK_TRANSFER");
        assertThat(o.customer().get(live.store() + "/orders/" + o.reference() + "/payment-instructions").status()).isEqualTo(404);
        assertThat(column(o, "payment_status")).isEqualTo("UNPAID");

        JsonNode confirmed = ok(confirmPickup(live, o));
        assertThat(confirmed.get("payment").get("status").asString()).isEqualTo("AWAITING_PAYMENT");
        // PROMPT-017: missing-stock cancellation is offered after the settlement actions while the reservations are held.
        assertThat(actions(confirmed)).containsExactly("VERIFY_PAYMENT", "RECORD_MISMATCH", "START_PREPARING", "MARK_READY_FOR_PICKUP",
                "CANCEL_FOR_MISSING_STOCK");
        Response instructions = o.customer().get(live.store() + "/orders/" + o.reference() + "/payment-instructions");
        assertThat(instructions.status()).as(String.valueOf(instructions.body())).isEqualTo(200);
        JsonNode i = instructions.body();
        assertThat(i.get("method").asString()).isEqualTo("BANK_TRANSFER");
        assertThat(i.get("accountName").asString()).isEqualTo("Synthetic Holder");
        assertThat(i.get("accountNumber").asString()).isEqualTo(ACCOUNT);
        assertThat(i.get("accountNumberMasked").asString()).endsWith("2333");
        assertThat(i.get("amount").get("amount").asString()).isEqualTo("25.00");
        assertThat(i.get("reference").asString()).isEqualTo(o.reference());
        assertThat(i.get("khqrImageAvailable").asBoolean()).isFalse();
        assertThat(instructions.raw().getHeader("Cache-Control")).contains("no-store");
        // The snapshot stores the account number only encrypted, under its own associated data.
        byte[] sealed = platform(() -> jdbc.sql("SELECT account_number_ciphertext FROM order_payment_instruction WHERE order_id = :o")
                .param("o", o.id()).query(byte[].class).single());
        assertThat(new String(sealed, StandardCharsets.ISO_8859_1)).doesNotContain(ACCOUNT);
        assertThat(count(o, "SELECT count(*) FROM order_payment_instruction WHERE order_id = :o AND amount = 25.00 AND currency = 'USD'"
                + " AND account_number_last4 = '2333' AND config_history_id IS NOT NULL")).isEqualTo(1);
        assertThat(audits(o, "payment.instructions_created")).isEqualTo(1);
        // The seller view never carries the customer's instructions or the full account number.
        assertThat(detail(live, o).toString()).doesNotContain(ACCOUNT);

        // An online method that is not ACTIVE with verified details refuses the confirmation and changes nothing.
        Placed refused = place(customer(), live, p, 1, "PICKUP", "BANK_TRANSFER");
        ownerExecute("UPDATE payment_method_config SET status = 'TEMPORARILY_DISABLED' WHERE store_id = '" + live.shop().storeId()
                + "' AND method = 'BANK_TRANSFER'");
        long before = version(live, refused);
        Response unavailable = confirmPickup(live, refused);
        assertThat(unavailable.status()).isEqualTo(409);
        assertThat(unavailable.code()).isEqualTo("PAYMENT_METHOD_UNAVAILABLE");
        assertThat(detail(live, refused).get("status").asString()).isEqualTo("PENDING_CONFIRMATION");
        assertThat(version(live, refused)).isEqualTo(before);
        assertThat(count(refused, "SELECT count(*) FROM order_payment_instruction WHERE order_id = :o")).isZero();
    }

    // ================================================================ (2) quote acceptance

    @Test
    void quoteAcceptanceCreatesPaymentInstructions() {
        Live live = orderableStore();
        onlineMethod(live, "KHQR", "Synthetic Holder", ACCOUNT, true);
        Product p = product(live, "Synthetic kettle", "10.00", 5);
        Placed o = place(customer(), live, p, 1, "DELIVERY_BY_STORE", "KHQR");
        Response accepted = quoteAndAccept(live, o, "1.50");
        assertThat(accepted.status()).as(String.valueOf(accepted.body())).isEqualTo(200);
        assertThat(accepted.body().get("payment").get("status").asString()).isEqualTo("AWAITING_PAYMENT");
        assertThat(accepted.body().get("mayReportPayment").asBoolean()).isTrue();
        JsonNode i = o.customer().get(live.store() + "/orders/" + o.reference() + "/payment-instructions").body();
        assertThat(i.get("method").asString()).isEqualTo("KHQR");
        assertThat(i.get("amount").get("amount").asString()).isEqualTo("11.50");
        assertThat(i.get("khqrImageAvailable").asBoolean()).isTrue();

        Response image = o.customer().get(live.store() + "/orders/" + o.reference() + "/payment-instructions/khqr-image");
        assertThat(image.status()).isEqualTo(200);
        assertThat(image.raw().getContentType()).startsWith("image/");
        assertThat(image.raw().getHeader("Cache-Control")).contains("no-store");
        assertThat(image.raw().getContentAsByteArray()).isNotEmpty();
        // Another customer gets nothing.
        assertThat(customer().get(live.store() + "/orders/" + o.reference() + "/payment-instructions/khqr-image").status()).isEqualTo(404);
        // Once the payment is no longer due, the image is gone.
        paymentDeadlinePassed(o);
        assertThat(o.customer().get(live.store() + "/orders/" + o.reference() + "/payment-instructions/khqr-image").status()).isEqualTo(404);
        JsonNode after = o.customer().get(live.store() + "/orders/" + o.reference() + "/payment-instructions").body();
        assertThat(after.hasNonNull("accountNumber")).isFalse();
    }

    // ================================================================ (3) deadline from the payable transition

    @Test
    void paymentDeadlineStartsAtThePayableTransitionNotAtSubmission() {
        Live live = orderableStore();
        onlineMethod(live, "BANK_TRANSFER", "Synthetic Holder", ACCOUNT, false);
        Product p = product(live, "Synthetic tea", "3.00", 5);
        Placed o = place(customer(), live, p, 1, "PICKUP", "BANK_TRANSFER");
        Instant submitted = Instant.parse(detail(live, o).get("createdAt").asString());
        clock.advance(Duration.ofMinutes(20));
        ok(confirmPickup(live, o));
        Instant confirmedAt = clock.instant().truncatedTo(ChronoUnit.MICROS);
        Instant payableAt = Instant.parse(column(o, "to_char(payable_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"')"));
        Instant deadline = Instant.parse(column(o, "to_char(payment_deadline AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"')"));
        Instant reconciliation = Instant.parse(column(o, "to_char(reconciliation_deadline AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"')"));
        assertThat(payableAt).isEqualTo(confirmedAt);
        assertThat(payableAt).isAfterOrEqualTo(submitted.plus(Duration.ofMinutes(20)));
        assertThat(deadline).isEqualTo(payableAt.plus(Duration.ofMinutes(30)));
        assertThat(reconciliation).isEqualTo(deadline.plus(Duration.ofHours(24)));
        assertThat(Instant.parse(mine(o, live).get("payment").get("deadline").asString())).isEqualTo(deadline);
        // Not due yet: the job changes nothing.
        assertThat(deadlines.processOne(live.shop().storeId(), o.id())).isFalse();
        assertThat(column(o, "payment_status")).isEqualTo("AWAITING_PAYMENT");
    }

    // ================================================================ (4) correct verification

    @Test
    void correctVerificationProgressesToVerifiedAndCompletion() {
        Live live = orderableStore();
        onlineMethod(live, "BANK_TRANSFER", "Synthetic Holder", ACCOUNT, false);
        Product p = product(live, "Synthetic bowl", "12.50", 5);
        Placed o = confirmedOnline(live, p, "PICKUP", "BANK_TRANSFER");
        Response reported = report(o, live, "SYN-REF-0001");
        assertThat(reported.status()).as(String.valueOf(reported.body())).isEqualTo(201);
        assertThat(reported.body().get("payment").get("status").asString()).isEqualTo("PENDING_VERIFICATION");
        assertThat(o.customer().send(HttpMethod.POST, live.store() + "/orders/" + o.reference() + "/payment-submissions", Map.of(), Map.of())
                .code()).isEqualTo("IDEMPOTENCY_KEY_REQUIRED");
        assertThat(detail(live, o).get("payment").get("reportedReference").asString()).isEqualTo("SYN-REF-0001");

        JsonNode verified = ok(verify(live, o, "25.00", null));
        assertThat(verified.get("payment").get("status").asString()).isEqualTo("VERIFIED");
        assertThat(verified.get("status").asString()).isEqualTo("CONFIRMED");
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'VERIFIED' AND actor_type = 'SELLER'"
                + " AND transaction_reference = 'SYN-REF-0001' AND amount_received = 25.00")).isEqualTo(1);
        assertThat(balance(live, p)).containsExactly(5, 2);

        ok(cmd(live, o, "fulfillment/ready-for-pickup", Map.of()));
        String code = pickupCode(o, live);
        assertThat(code).matches("^[0-9]{6}$");
        assertThat(detail(live, o).toString()).doesNotContain("\"pickupCode\"");
        JsonNode collected = ok(cmd(live, o, "fulfillment/collection", Map.of("pickupCode", code)));
        assertThat(collected.get("status").asString()).isEqualTo("COMPLETED");
        assertThat(balance(live, p)).containsExactly(3, 0);
        assertThat(movements(o, "CUSTOMER_COLLECTION")).isEqualTo(1);
        assertThat(mine(o, live).hasNonNull("pickupCode")).isFalse();
    }

    // ================================================================ (5) wrong amount, currency, recipient

    @Test
    void wrongAmountCurrencyOrRecipientCannotBeVerified() {
        Live live = orderableStore();
        onlineMethod(live, "BANK_TRANSFER", "Synthetic Holder", ACCOUNT, false);
        Product p = product(live, "Synthetic cup", "12.50", 20);
        Placed o = confirmedOnline(live, p, "PICKUP", "BANK_TRANSFER");
        assertThat(report(o, live, null).status()).isEqualTo(201);

        Response amount = verify(live, o, "24.00", null);
        assertThat(amount.status()).isEqualTo(422);
        assertThat(amount.code()).isEqualTo("PAYMENT_AMOUNT_MISMATCH");
        Response unchecked = cmd(live, o, "payment/verification", Map.of("amountReceived", "25.00", "checklist", checklist(false)));
        assertThat(unchecked.status()).isEqualTo(422);
        assertThat(column(o, "payment_status")).isEqualTo("PENDING_VERIFICATION");

        // Wrong recipient: the evidence is rejected; the customer may still pay correctly before the deadline.
        JsonNode rejected = ok(cmd(live, o, "payment/evidence-rejection", Map.of("reasonCode", "INCORRECT_RECIPIENT")));
        assertThat(rejected.get("payment").get("status").asString()).isEqualTo("VERIFICATION_FAILED");
        assertThat(rejected.get("payment").get("rejectionReason").asString()).isEqualTo("INCORRECT_RECIPIENT");
        assertThat(report(o, live, "SYN-REF-0002").status()).isEqualTo(201);

        // Wrong currency: a mismatch, never a verification.
        JsonNode mismatch = ok(cmd(live, o, "payment/mismatch", Map.of("kind", "CURRENCY", "amountReceived", "100000", "currencyReceived", "KHR",
                "note", "Riel received instead of dollars")));
        assertThat(mismatch.get("payment").get("status").asString()).isEqualTo("MISMATCH_RECONCILIATION");
        assertThat(mismatch.get("payment").get("mismatch").get("kind").asString()).isEqualTo("CURRENCY");
        assertThat(verify(live, o, "25.00", null).code()).isEqualTo("PAYMENT_MISMATCH_UNRESOLVED");
        // SM-05: fulfillment is blocked while the mismatch is unresolved (M1); reservations are on hold (INV-043).
        assertThat(cmd(live, o, "fulfillment/ready-for-pickup", Map.of()).code()).isEqualTo("INVALID_STATE_TRANSITION");
        assertThat(cmd(live, o, "fulfillment/preparation", Map.of()).code()).isEqualTo("INVALID_STATE_TRANSITION");
        assertThat(actions(detail(live, o))).containsExactly("CANCEL_FOR_MISMATCH");
        JsonNode cancelled = ok(cmd(live, o, "payment/mismatch-cancellation", Map.of("note", "Customer asked to cancel")));
        assertThat(cancelled.get("status").asString()).isEqualTo("CANCELLED");
        assertThat(cancelled.get("endReason").asString()).isEqualTo("PAYMENT_MISMATCH_CANCELLED");
        assertThat(cancelled.get("payment").get("status").asString()).isEqualTo("REFUND_PENDING");
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND reason = 'MISMATCH_CANCELLED' AND currency = 'KHR'"
                + " AND amount = 100000")).isEqualTo(1);
        assertThat(movements(o, "RESERVATION_RELEASE")).isEqualTo(1);

        // An AMOUNT mismatch equal to the amount due is not a mismatch.
        Placed equal = confirmedOnline(live, p, "PICKUP", "BANK_TRANSFER");
        Response matches = cmd(live, equal, "payment/mismatch", Map.of("kind", "AMOUNT", "amountReceived", "25.00", "currencyReceived", "USD",
                "note", "Synthetic"));
        assertThat(matches.status()).isEqualTo(422);
        assertThat(matches.code()).isEqualTo("PAYMENT_AMOUNT_MATCHES");

        // A short AMOUNT mismatch is settled by verifying exactly the balance (RD-F01).
        ok(cmd(live, equal, "payment/mismatch", Map.of("kind", "AMOUNT", "amountReceived", "20.00", "currencyReceived", "USD",
                "note", "Paid 20 of 25")));
        assertThat(verify(live, equal, "4.00", null).code()).isEqualTo("PAYMENT_AMOUNT_MISMATCH");
        JsonNode balanced = ok(verify(live, equal, "5.00", null));
        assertThat(balanced.get("payment").get("status").asString()).isEqualTo("VERIFIED");
    }

    // ================================================================ (6) reconciliation and escalation

    @Test
    void unresolvedPaymentMovesToReconciliationAndEscalatesWithAnUndecidedReport() {
        Live live = orderableStore();
        onlineMethod(live, "BANK_TRANSFER", "Synthetic Holder", ACCOUNT, false);
        Product p = product(live, "Synthetic plate", "12.50", 10);
        Placed reported = confirmedOnline(live, p, "PICKUP", "BANK_TRANSFER");
        Placed silent = confirmedOnline(live, p, "PICKUP", "BANK_TRANSFER");
        assertThat(report(reported, live, "SYN-REF-0100").status()).isEqualTo(201);
        assertThat(balance(live, p)).containsExactly(10, 4);

        paymentDeadlinePassed(reported);
        paymentDeadlinePassed(silent);
        deadlines.processOne(live.shop().storeId(), reported.id());
        deadlines.processOne(live.shop().storeId(), silent.id());
        assertThat(column(reported, "payment_status")).isEqualTo("RECONCILIATION_REQUIRED");
        assertThat(column(silent, "payment_status")).isEqualTo("RECONCILIATION_REQUIRED");
        assertThat(reservationStates(reported)).containsOnly("RECONCILIATION_HOLD");
        assertThat(balance(live, p)).containsExactly(10, 4);
        assertThat(count(reported, "SELECT count(*) FROM outbox_event WHERE aggregate_id = :o AND event_type = 'ordering.payment.reconciliation_started'"))
                .isEqualTo(1);
        assertThat(count(reported, "SELECT count(*) FROM outbox_event WHERE aggregate_id = :o AND event_type = 'ordering.customer_notice'"
                + " AND payload ->> 'notice' = 'PAYMENT_RECONCILIATION'")).isEqualTo(1);
        // The report is still undecided: a further report changes nothing (M3).
        assertThat(report(reported, live, "SYN-REF-0101").status()).isEqualTo(201);
        assertThat(column(reported, "payment_status")).isEqualTo("RECONCILIATION_REQUIRED");
        assertThat(count(reported, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'CUSTOMER_REPORT'")).isEqualTo(1);
        // A first report during reconciliation is recorded as evidence without a status change.
        Placed lateReport = confirmedOnline(live, p, "PICKUP", "BANK_TRANSFER");
        paymentDeadlinePassed(lateReport);
        deadlines.processOne(live.shop().storeId(), lateReport.id());
        assertThat(report(lateReport, live, "SYN-REF-0102").status()).isEqualTo(201);
        assertThat(column(lateReport, "payment_status")).isEqualTo("RECONCILIATION_REQUIRED");
        assertThat(count(lateReport, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'CUSTOMER_REPORT'")).isEqualTo(1);

        reconciliationDeadlinePassed(reported);
        reconciliationDeadlinePassed(silent);
        deadlines.processOne(live.shop().storeId(), reported.id());
        deadlines.processOne(live.shop().storeId(), silent.id());
        assertThat(column(reported, "payment_status")).isEqualTo("RECONCILIATION_ESCALATED");
        assertThat(column(reported, "status")).isEqualTo("CONFIRMED");
        assertThat(reservationStates(reported)).containsOnly("RECONCILIATION_HOLD");
        assertThat(count(reported, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'RECONCILIATION_ESCALATED'")).isEqualTo(1);
        assertThat(column(silent, "status")).isEqualTo("EXPIRED");
        assertThat(column(silent, "end_reason")).isEqualTo("PAYMENT_EXPIRED");
        assertThat(column(silent, "payment_status")).isEqualTo("EXPIRED");
        assertThat(movements(silent, "RESERVATION_RELEASE")).isEqualTo(1);
        assertThat(balance(live, p)).containsExactly(10, 4);

        // The seller resolves the escalation by verifying (reservations back to active).
        JsonNode verified = ok(verify(live, reported, "25.00", null));
        assertThat(verified.get("payment").get("status").asString()).isEqualTo("VERIFIED");
        assertThat(reservationStates(reported)).containsOnly("ACTIVE");
    }

    // ================================================================ (7) unpaid expiry releases once

    @Test
    void unpaidExpiryReleasesReservationsExactlyOnce() throws Exception {
        Live live = orderableStore();
        onlineMethod(live, "BANK_TRANSFER", "Synthetic Holder", ACCOUNT, false);
        Product p = product(live, "Synthetic spoon", "12.50", 6);
        Placed o = confirmedOnline(live, p, "PICKUP", "BANK_TRANSFER");
        paymentDeadlinePassed(o);
        deadlines.processOne(live.shop().storeId(), o.id());
        reconciliationDeadlinePassed(o);

        ExecutorService pool = Executors.newFixedThreadPool(4);
        try {
            CountDownLatch start = new CountDownLatch(1);
            List<Future<Boolean>> runs = new ArrayList<>();
            for (int i = 0; i < 4; i++) {
                runs.add(pool.submit(() -> {
                    start.await();
                    return deadlines.processOne(live.shop().storeId(), o.id());
                }));
            }
            start.countDown();
            for (Future<Boolean> run : runs) {
                run.get();
            }
        } finally {
            pool.shutdownNow();
        }
        deadlines.processDue();
        assertThat(deadlines.processOne(live.shop().storeId(), o.id())).isFalse();
        assertThat(column(o, "status")).isEqualTo("EXPIRED");
        assertThat(movements(o, "RESERVATION_RELEASE")).isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'PAYMENT_EXPIRED'")).isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM order_status_history WHERE order_id = :o AND dimension = 'ORDER' AND to_state = 'EXPIRED'"))
                .isEqualTo(1);
        assertThat(balance(live, p)).containsExactly(6, 0);
        assertThat(reservationStates(o)).containsOnly("RELEASED");
        // L6: the reservation history records the held state it was released from.
        assertThat(count(o, "SELECT count(*) FROM order_status_history WHERE order_id = :o AND dimension = 'RESERVATION'"
                + " AND from_state = 'RECONCILIATION_HOLD' AND to_state = 'RELEASED'")).isEqualTo(1);
        // L1: the system job is the actor of a system expiry.
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'PAYMENT_EXPIRED' AND actor_type = 'SYSTEM'"))
                .isEqualTo(1);
    }

    // ================================================================ (8) late payment

    @Test
    void latePaymentCannotCompleteAnExpiredOrder() {
        Live live = orderableStore();
        onlineMethod(live, "BANK_TRANSFER", "Synthetic Holder", ACCOUNT, false);
        Product p = product(live, "Synthetic fork", "12.50", 6);
        Placed o = confirmedOnline(live, p, "PICKUP", "BANK_TRANSFER");
        paymentDeadlinePassed(o);
        deadlines.processOne(live.shop().storeId(), o.id());
        reconciliationDeadlinePassed(o);
        deadlines.processOne(live.shop().storeId(), o.id());
        assertThat(column(o, "status")).isEqualTo("EXPIRED");
        assertThat(actions(detail(live, o))).containsExactly("RECORD_LATE_PAYMENT");
        assertThat(verify(live, o, "25.00", null).code()).isEqualTo("INVALID_STATE_TRANSITION");

        JsonNode late = ok(cmd(live, o, "payment/late-payment", Map.of("amountReceived", "25.00", "currencyReceived", "USD",
                "transactionReference", "SYN-LATE-1", "note", "Arrived after expiry")));
        assertThat(late.get("status").asString()).isEqualTo("EXPIRED");
        assertThat(late.get("payment").get("status").asString()).isEqualTo("REFUND_PENDING");
        assertThat(late.get("payment").get("refundObligation").get("reason").asString()).isEqualTo("LATE_PAYMENT");
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND reason = 'LATE_PAYMENT' AND amount = 25.00")).isEqualTo(1);
        assertThat(cmd(live, o, "payment/late-payment", Map.of("amountReceived", "25.00", "currencyReceived", "USD", "note", "Again"))
                .code()).isEqualTo("INVALID_STATE_TRANSITION");
        assertThat(cmd(live, o, "fulfillment/ready-for-pickup", Map.of()).code()).isEqualTo("INVALID_STATE_TRANSITION");
        assertThat(column(o, "status")).isEqualTo("EXPIRED");
        assertThat(balance(live, p)).containsExactly(6, 0);
    }

    // ================================================================ (9) cash needs no advance payment

    @Test
    void cashOnDeliveryNeedsNoAdvancePayment() {
        Live live = orderableStore();
        Product p = product(live, "Synthetic towel", "8.00", 6);
        Placed o = place(customer(), live, p, 1, "DELIVERY_BY_STORE", "CASH_ON_DELIVERY");
        assertThat(quoteAndAccept(live, o, "1.00").status()).isEqualTo(200);
        assertThat(column(o, "payment_status")).isEqualTo("CASH_DUE");
        assertThat(column(o, "payment_deadline")).isNull();
        assertThat(o.customer().get(live.store() + "/orders/" + o.reference() + "/payment-instructions").status()).isEqualTo(404);
        assertThat(report(o, live, null).code()).isEqualTo("INVALID_STATE_TRANSITION");
        assertThat(count(o, "SELECT count(*) FROM order_payment_instruction WHERE order_id = :o AND method = 'CASH_ON_DELIVERY'"
                + " AND amount = 9.00 AND config_history_id IS NULL")).isEqualTo(1);

        JsonNode dispatched = ok(cmd(live, o, "fulfillment/dispatch", Map.of()));
        assertThat(dispatched.get("fulfillmentProgress").get("status").asString()).isEqualTo("DISPATCHED");
        assertThat(dispatched.get("payment").get("status").asString()).isEqualTo("CASH_DUE");
        assertThat(balance(live, p)).containsExactly(5, 0);
    }

    // ================================================================ (10) cash completion

    @Test
    void cashCompletionNeedsBothCollectionAndFulfillment() {
        Live live = orderableStore();
        Product p = product(live, "Synthetic mat", "8.00", 20);
        Placed o = place(customer(), live, p, 1, "DELIVERY_BY_STORE", "CASH_ON_DELIVERY");
        assertThat(quoteAndAccept(live, o, "1.00").status()).isEqualTo(200);
        ok(cmd(live, o, "fulfillment/dispatch", Map.of()));
        assertThat(cmd(live, o, "payment/cash-collection", Map.of("amountReceived", "9.00")).code()).isEqualTo("INVALID_STATE_TRANSITION");
        JsonNode delivered = ok(cmd(live, o, "fulfillment/delivery", Map.of()));
        assertThat(delivered.get("status").asString()).isEqualTo("CONFIRMED");
        assertThat(actions(delivered)).containsExactly("RECORD_CASH");
        JsonNode completed = ok(cmd(live, o, "payment/cash-collection", Map.of("amountReceived", "9.00")));
        assertThat(completed.get("status").asString()).isEqualTo("COMPLETED");
        assertThat(completed.get("payment").get("status").asString()).isEqualTo("CASH_COLLECTED");

        // A different amount is recorded and blocks completion.
        Placed short_ = place(customer(), live, p, 1, "DELIVERY_BY_STORE", "CASH_ON_DELIVERY");
        assertThat(quoteAndAccept(live, short_, "1.00").status()).isEqualTo(200);
        ok(cmd(live, short_, "fulfillment/dispatch", Map.of()));
        ok(cmd(live, short_, "fulfillment/delivery", Map.of()));
        JsonNode differs = ok(cmd(live, short_, "payment/cash-collection", Map.of("amountReceived", "8.00", "note", "Customer paid 8")));
        assertThat(differs.get("status").asString()).isEqualTo("CONFIRMED");
        assertThat(differs.get("payment").get("status").asString()).isEqualTo("CASH_COLLECTED");
        assertThat(new BigDecimal(differs.get("payment").get("cashDifference").get("amount").asString())).isEqualByComparingTo("-1.00");
        assertThat(cmd(live, short_, "payment/cash-collection", Map.of("amountReceived", "9.00")).code()).isEqualTo("CASH_ALREADY_RECORDED");
        assertThat(column(short_, "completed_at")).isNull();

        // Cash on pickup: cash is recorded with the collection, never at preparation.
        Placed pickup = place(customer(), live, p, 1, "PICKUP", "CASH_ON_PICKUP");
        ok(confirmPickup(live, pickup));
        ok(cmd(live, pickup, "fulfillment/preparation", Map.of()));
        assertThat(column(pickup, "payment_status")).isEqualTo("CASH_DUE");
        ok(cmd(live, pickup, "fulfillment/ready-for-pickup", Map.of()));
        String code = pickupCode(pickup, live);
        assertThat(cmd(live, pickup, "fulfillment/collection", Map.of("pickupCode", code)).status()).isEqualTo(422);
        JsonNode collected = ok(cmd(live, pickup, "fulfillment/collection", Map.of("pickupCode", code, "cashAmountReceived", "8.00")));
        assertThat(collected.get("status").asString()).isEqualTo("COMPLETED");
        assertThat(collected.get("payment").get("status").asString()).isEqualTo("CASH_COLLECTED");
    }

    // ================================================================ (11) dispatch deducts atomically

    @Test
    void dispatchDeductsOnHandAndConsumesReservationAtomically() {
        Live live = orderableStore();
        onlineMethod(live, "BANK_TRANSFER", "Synthetic Holder", ACCOUNT, false);
        Product p = product(live, "Synthetic jar", "12.50", 10);
        Placed o = confirmedOnline(live, p, "DELIVERY_BY_STORE", "BANK_TRANSFER");
        ok(cmd(live, o, "fulfillment/preparation", Map.of()));
        assertThat(balance(live, p)).containsExactly(10, 2);
        Response early = cmd(live, o, "fulfillment/dispatch", Map.of());
        assertThat(early.status()).isEqualTo(409);
        assertThat(early.code()).isEqualTo("PAYMENT_NOT_VERIFIED");
        ok(verify(live, o, "26.50", null));
        assertThat(balance(live, p)).containsExactly(10, 2);

        ok(cmd(live, o, "fulfillment/dispatch", Map.of()));
        assertThat(balance(live, p)).containsExactly(8, 0);
        assertThat(reservationStates(o)).containsOnly("CONSUMED");
        assertThat(count(o, "SELECT count(*) FROM inventory_movement WHERE order_id = :o AND type = 'DISPATCH' AND on_hand_delta = -2"
                + " AND reserved_delta = -2 AND on_hand_after = 8 AND reserved_after = 0 AND actor_type = 'SELLER'")).isEqualTo(1);
        assertThat(movements(o, "RESERVATION_RELEASE")).isZero();
    }

    // ================================================================ (12) pickup code

    @Test
    void pickupRequiresAValidCodeBeforeSettlement() {
        Live live = orderableStore();
        onlineMethod(live, "BANK_TRANSFER", "Synthetic Holder", ACCOUNT, false);
        Product p = product(live, "Synthetic vase", "12.50", 10);
        Placed o = confirmedOnline(live, p, "PICKUP", "BANK_TRANSFER");
        ok(cmd(live, o, "fulfillment/ready-for-pickup", Map.of()));
        assertThat(cmd(live, o, "fulfillment/collection", Map.of("pickupCode", "123456")).code()).isEqualTo("PAYMENT_NOT_VERIFIED");
        ok(verify(live, o, "25.00", null));
        String code = pickupCode(o, live);
        long v = version(live, o);
        for (int attempt = 1; attempt <= 4; attempt++) {
            Response bad = cmd(live, o, "fulfillment/collection", Map.of("expectedVersion", v, "pickupCode", wrong(code)));
            assertThat(bad.status()).isEqualTo(422);
            assertThat(bad.code()).isEqualTo("PICKUP_CODE_INVALID");
            assertThat(column(o, "pickup_code_failures")).isEqualTo(Integer.toString(attempt));
        }
        Response locking = cmd(live, o, "fulfillment/collection", Map.of("expectedVersion", v, "pickupCode", wrong(code)));
        assertThat(locking.status()).isEqualTo(409);
        assertThat(locking.code()).isEqualTo("PICKUP_CODE_LOCKED");
        Response locked = cmd(live, o, "fulfillment/collection", Map.of("expectedVersion", v, "pickupCode", code));
        assertThat(locked.code()).isEqualTo("PICKUP_CODE_LOCKED");
        assertThat(balance(live, p)).containsExactly(10, 2);
        assertThat(column(o, "fulfillment_status")).isEqualTo("READY_FOR_PICKUP");
        assertThat(cmd(live, o, "fulfillment/collection", Map.of("overrideReason", "no")).status()).isEqualTo(422);

        JsonNode overridden = ok(cmd(live, o, "fulfillment/collection", Map.of("overrideReason", "Customer lost phone; ID card checked")));
        assertThat(overridden.get("status").asString()).isEqualTo("COMPLETED");
        assertThat(overridden.get("fulfillmentProgress").get("collectedWithOverride").asBoolean()).isTrue();
        assertThat(audits(o, "order.collected_with_override")).isEqualTo(1);
        assertThat(audits(o, "order.pickup_code_failed")).isEqualTo(5);
        assertThat(movements(o, "CUSTOMER_COLLECTION")).isEqualTo(1);
        assertThat(balance(live, p)).containsExactly(8, 0);
        // The code is stored only encrypted.
        assertThat(new String(platform(() -> jdbc.sql("SELECT pickup_code_ciphertext FROM customer_order WHERE id = :o").param("o", o.id())
                .query(byte[].class).single()), StandardCharsets.ISO_8859_1)).doesNotContain(code);
    }

    // ================================================================ (13) duplicate fulfillment requests

    @Test
    void duplicateFulfillmentRequestsCannotDeductTwice() throws Exception {
        Live live = orderableStore();
        onlineMethod(live, "BANK_TRANSFER", "Synthetic Holder", ACCOUNT, false);
        Product p = product(live, "Synthetic pot", "12.50", 10);
        Placed o = confirmedOnline(live, p, "DELIVERY_BY_STORE", "BANK_TRANSFER");
        ok(verify(live, o, "26.50", null));
        long v = version(live, o);
        Map<String, String> key = idem();
        String path = live.orders() + "/" + o.orderId() + "/fulfillment/dispatch";
        List<Callable<Response>> calls = new ArrayList<>();
        for (int i = 0; i < 5; i++) {
            calls.add(() -> live.shop().seller().client().send(HttpMethod.POST, path, Map.of("expectedVersion", v), key));
        }
        List<Response> results = concurrently(calls);
        // Same key: the first applies; the others replay its stored result or are told the request is in progress.
        assertThat(results).extracting(Response::status).allMatch(status -> status == 200 || status == 409);
        assertThat(results).filteredOn(r -> r.status() == 200).isNotEmpty();
        Response replay = live.shop().seller().client().send(HttpMethod.POST, path, Map.of("expectedVersion", v), key);
        assertThat(replay.status()).isEqualTo(200);
        assertThat(replay.raw().getHeader("Idempotency-Replayed")).isEqualTo("true");
        // A different key after success: refused, nothing deducted again.
        assertThat(live.shop().seller().client().send(HttpMethod.POST, path, Map.of("expectedVersion", v), idem()).code()).isEqualTo("ORDER_CHANGED");
        assertThat(cmd(live, o, "fulfillment/dispatch", Map.of()).code()).isEqualTo("INVALID_STATE_TRANSITION");
        assertThat(movements(o, "DISPATCH")).isEqualTo(1);
        assertThat(balance(live, p)).containsExactly(8, 0);
    }

    // ================================================================ (14) concurrency

    @Test
    void concurrentCollectionAndUncollectedCancellationStayConsistent() throws Exception {
        Live live = orderableStore();
        onlineMethod(live, "BANK_TRANSFER", "Synthetic Holder", ACCOUNT, false);
        Product p = product(live, "Synthetic basket", "12.50", 10);
        Placed o = confirmedOnline(live, p, "PICKUP", "BANK_TRANSFER");
        ok(verify(live, o, "25.00", null));
        ok(cmd(live, o, "fulfillment/ready-for-pickup", Map.of()));
        // No collection period configured: no deadline, so the uncollected cancellation is not available at all.
        assertThat(cmd(live, o, "fulfillment/uncollected-cancellation", Map.of("note", "Not collected")).code()).isEqualTo("INVALID_STATE_TRANSITION");
        platform(() -> jdbc.sql("UPDATE customer_order SET collection_deadline = :d WHERE id = :o")
                .param("d", Timestamp.from(clock.instant().plus(Duration.ofHours(1)))).param("o", o.id()).update());
        assertThat(cmd(live, o, "fulfillment/uncollected-cancellation", Map.of("note", "Not collected")).code())
                .isEqualTo("COLLECTION_DEADLINE_NOT_REACHED");
        platform(() -> jdbc.sql("UPDATE customer_order SET collection_deadline = :d WHERE id = :o")
                .param("d", Timestamp.from(clock.instant().minusSeconds(60))).param("o", o.id()).update());
        String code = pickupCode(o, live);
        long v = version(live, o);
        String base = live.orders() + "/" + o.orderId() + "/fulfillment/";
        List<Response> results = concurrently(List.of(
                () -> live.shop().seller().client().send(HttpMethod.POST, base + "collection", Map.of("expectedVersion", v, "pickupCode", code), idem()),
                () -> live.shop().seller().client().send(HttpMethod.POST, base + "uncollected-cancellation",
                        Map.of("expectedVersion", v, "note", "Not collected in time"), idem())));
        assertThat(results).filteredOn(r -> r.status() == 200).hasSize(1);
        String status = column(o, "status");
        if ("COMPLETED".equals(status)) {
            assertThat(movements(o, "CUSTOMER_COLLECTION")).isEqualTo(1);
            assertThat(movements(o, "RESERVATION_RELEASE")).isZero();
            assertThat(balance(live, p)).containsExactly(8, 0);
        } else {
            assertThat(status).isEqualTo("CANCELLED");
            assertThat(column(o, "end_reason")).isEqualTo("UNCOLLECTED");
            assertThat(movements(o, "CUSTOMER_COLLECTION")).isZero();
            assertThat(movements(o, "RESERVATION_RELEASE")).isEqualTo(1);
            assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND reason = 'UNCOLLECTED'")).isEqualTo(1);
            assertThat(balance(live, p)).containsExactly(10, 0);
        }
    }

    @Test
    void reconciliationExpiryAndSellerVerificationHaveExactlyOneOutcome() throws Exception {
        Live live = orderableStore();
        onlineMethod(live, "BANK_TRANSFER", "Synthetic Holder", ACCOUNT, false);
        Product p = product(live, "Synthetic tray", "12.50", 10);
        Placed o = confirmedOnline(live, p, "PICKUP", "BANK_TRANSFER");
        paymentDeadlinePassed(o);
        deadlines.processOne(live.shop().storeId(), o.id());
        reconciliationDeadlinePassed(o);
        long v = version(live, o);
        String path = live.orders() + "/" + o.orderId() + "/payment/verification";
        List<Response> results = concurrently(List.of(
                () -> live.shop().seller().client().send(HttpMethod.POST, path,
                        Map.of("expectedVersion", v, "amountReceived", "25.00", "checklist", checklist(true)), idem()),
                () -> new Response(deadlines.processOne(live.shop().storeId(), o.id()) ? 299 : 298, null, null)));
        String payment = column(o, "payment_status");
        if ("VERIFIED".equals(payment)) {
            assertThat(results.get(0).status()).isEqualTo(200);
            assertThat(reservationStates(o)).containsOnly("ACTIVE");
            assertThat(movements(o, "RESERVATION_RELEASE")).isZero();
            assertThat(balance(live, p)).containsExactly(10, 2);
        } else {
            assertThat(payment).isEqualTo("EXPIRED");
            assertThat(results.get(0).status()).isEqualTo(409);
            assertThat(column(o, "status")).isEqualTo("EXPIRED");
            assertThat(movements(o, "RESERVATION_RELEASE")).isEqualTo(1);
            assertThat(balance(live, p)).containsExactly(10, 0);
        }
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind IN ('VERIFIED', 'PAYMENT_EXPIRED')")).isEqualTo(1);
    }

    // ================================================================ (15) isolation

    @Test
    void otherStoresSellerAndOtherCustomersCannotReachPaymentsOrFulfillment() {
        Live live = orderableStore();
        onlineMethod(live, "BANK_TRANSFER", "Synthetic Holder", ACCOUNT, false);
        Product p = product(live, "Synthetic bell", "12.50", 10);
        Placed o = confirmedOnline(live, p, "PICKUP", "BANK_TRANSFER");
        long v = version(live, o);
        Live other = orderableStore();
        HttpClientSession intruder = other.shop().seller().client();
        for (String path : List.of("payment/verification", "payment/evidence-rejection", "payment/mismatch", "fulfillment/ready-for-pickup",
                "fulfillment/dispatch", "fulfillment/collection")) {
            Map<String, Object> body = Map.of("expectedVersion", v, "amountReceived", "25.00", "checklist", checklist(true));
            assertThat(intruder.send(HttpMethod.POST, live.orders() + "/" + o.orderId() + "/" + path, body, idem()).status()).as(path).isEqualTo(404);
            // Own store in the path, foreign order id.
            assertThat(intruder.send(HttpMethod.POST, other.orders() + "/" + o.orderId() + "/" + path, body, idem()).status()).as(path).isEqualTo(404);
        }
        HttpClientSession stranger = customer();
        String base = live.store() + "/orders/" + o.reference();
        assertThat(stranger.get(base + "/payment-instructions").status()).isEqualTo(404);
        assertThat(stranger.get(base + "/payment-instructions/khqr-image").status()).isEqualTo(404);
        assertThat(stranger.send(HttpMethod.POST, base + "/payment-submissions", Map.of(), idem()).status()).isEqualTo(404);
        assertThat(o.customer().get(other.store() + "/orders/" + o.reference() + "/payment-instructions").status()).isEqualTo(404);
        assertThat(column(o, "payment_status")).isEqualTo("AWAITING_PAYMENT");
        assertThat(version(live, o)).isEqualTo(v);
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o")).isZero();
    }

    // ================================================================ (16) snapshot immutability

    @Test
    void instructionsAreProtectedFromLaterPaymentSettingChanges() {
        Live live = orderableStore();
        onlineMethod(live, "BANK_TRANSFER", "Synthetic Holder", ACCOUNT, false);
        Product p = product(live, "Synthetic hook", "12.50", 10);
        Placed o = confirmedOnline(live, p, "PICKUP", "BANK_TRANSFER");
        onlineMethod(live, "BANK_TRANSFER", "Synthetic New Holder", "999888777666", false);

        JsonNode kept = o.customer().get(live.store() + "/orders/" + o.reference() + "/payment-instructions").body();
        assertThat(kept.get("accountName").asString()).isEqualTo("Synthetic Holder");
        assertThat(kept.get("accountNumber").asString()).isEqualTo(ACCOUNT);
        Placed later = confirmedOnline(live, p, "PICKUP", "BANK_TRANSFER");
        JsonNode fresh = later.customer().get(live.store() + "/orders/" + later.reference() + "/payment-instructions").body();
        assertThat(fresh.get("accountName").asString()).isEqualTo("Synthetic New Holder");
        assertThat(fresh.get("accountNumber").asString()).isEqualTo("999888777666");
        assertThat(kept.get("snapshotId").asString()).isNotEqualTo(fresh.get("snapshotId").asString());
    }

    // ================================================================ (17) failed delivery and return

    @Test
    void failedDeliveryAndReturnToSellerDoNotRestoreStock() {
        Live live = orderableStore();
        onlineMethod(live, "BANK_TRANSFER", "Synthetic Holder", ACCOUNT, false);
        Product p = product(live, "Synthetic rug", "12.50", 10);
        Placed o = confirmedOnline(live, p, "DELIVERY_BY_STORE", "BANK_TRANSFER");
        ok(verify(live, o, "26.50", null));
        ok(cmd(live, o, "fulfillment/dispatch", Map.of()));
        ok(cmd(live, o, "fulfillment/out-for-delivery", Map.of()));
        ok(cmd(live, o, "fulfillment/delivery-failure", Map.of("reasonCode", "FAILED_DELIVERY")));
        assertThat(cmd(live, o, "fulfillment/redelivery-attempts", Map.of()).status()).isEqualTo(422);
        JsonNode again = ok(cmd(live, o, "fulfillment/redelivery-attempts", Map.of("customerAgreementNote", "Customer agreed by phone")));
        assertThat(again.get("fulfillmentProgress").get("status").asString()).isEqualTo("OUT_FOR_DELIVERY");
        assertThat(again.get("fulfillmentProgress").get("deliveryAttempts").asInt()).isEqualTo(1);
        ok(cmd(live, o, "fulfillment/delivery-failure", Map.of("reasonCode", "CUSTOMER_REFUSED")));
        JsonNode returned = ok(cmd(live, o, "fulfillment/return-to-seller", Map.of("note", "Returned by the rider")));
        assertThat(returned.get("status").asString()).isEqualTo("CANCELLED");
        assertThat(returned.get("endReason").asString()).isEqualTo("RETURNED_UNDELIVERED");
        assertThat(returned.get("payment").get("status").asString()).isEqualTo("REFUND_PENDING");
        assertThat(column(o, "inspection_pending")).isEqualTo("true");
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND reason = 'RETURNED_UNDELIVERED' AND amount = 26.50"))
                .isEqualTo(1);
        assertThat(balance(live, p)).containsExactly(8, 0);
        assertThat(movements(o, "RESERVATION_RELEASE")).isZero();

        // Cash on delivery never collected: the payment becomes void, still no restock.
        Placed cod = place(customer(), live, p, 1, "DELIVERY_BY_STORE", "CASH_ON_DELIVERY");
        assertThat(quoteAndAccept(live, cod, "1.00").status()).isEqualTo(200);
        ok(cmd(live, cod, "fulfillment/dispatch", Map.of()));
        ok(cmd(live, cod, "fulfillment/delivery-failure", Map.of("reasonCode", "FAILED_DELIVERY")));
        JsonNode voided = ok(cmd(live, cod, "fulfillment/return-to-seller", Map.of("note", "Nobody home")));
        assertThat(voided.get("payment").get("status").asString()).isEqualTo("VOID");
        assertThat(count(cod, "SELECT count(*) FROM refund_obligation WHERE order_id = :o")).isZero();
        assertThat(balance(live, p)).containsExactly(7, 0);
    }

    // ================================================================ (18) completion time

    @Test
    void completedAtIsTheServerTime() {
        Live live = orderableStore();
        onlineMethod(live, "BANK_TRANSFER", "Synthetic Holder", ACCOUNT, false);
        Product p = product(live, "Synthetic clock", "12.50", 10);
        Placed o = confirmedOnline(live, p, "DELIVERY_BY_STORE", "BANK_TRANSFER");
        ok(verify(live, o, "26.50", null));
        ok(cmd(live, o, "fulfillment/dispatch", Map.of()));
        clock.advance(Duration.ofMinutes(7));
        JsonNode delivered = ok(cmd(live, o, "fulfillment/delivery", Map.of()));
        Instant server = clock.instant().truncatedTo(ChronoUnit.MICROS);
        assertThat(delivered.get("status").asString()).isEqualTo("COMPLETED");
        assertThat(Instant.parse(delivered.get("completedAt").asString())).isEqualTo(server);
        JsonNode view = mine(o, live);
        assertThat(Instant.parse(view.get("completedAt").asString())).isEqualTo(server);
        ZoneId cambodia = ZoneId.of("Asia/Phnom_Penh");
        Instant windowEnd = server.atZone(cambodia).toLocalDate().plusDays(8).atStartOfDay(cambodia).toInstant().minusSeconds(1);
        assertThat(Instant.parse(view.get("returnWindowEndsAt").asString())).isEqualTo(windowEnd);
        assertThat(count(o, "SELECT count(*) FROM order_status_history WHERE order_id = :o AND dimension = 'ORDER' AND to_state = 'COMPLETED'"))
                .isEqualTo(1);
    }

    // ================================================================ review fixes (M3, H1, L1, L2)

    @Test
    void repeatedOrReconciliationReportsDoNotBumpTheVersionAndAddAtMostOneUndecidedReport() {
        Live live = orderableStore();
        onlineMethod(live, "BANK_TRANSFER", "Synthetic Holder", ACCOUNT, false);
        Product p = product(live, "Synthetic mug", "12.50", 10);
        Placed o = confirmedOnline(live, p, "PICKUP", "BANK_TRANSFER");
        // L2: no rejection before the customer reported.
        assertThat(cmd(live, o, "payment/evidence-rejection", Map.of("reasonCode", "NOT_RECEIVED")).code()).isEqualTo("INVALID_STATE_TRANSITION");
        assertThat(report(o, live, "SYN-REF-0200").status()).isEqualTo(201);
        long v = version(live, o);
        Response again = report(o, live, "SYN-REF-0201");
        assertThat(again.status()).isEqualTo(201);
        assertThat(again.body().get("payment").get("status").asString()).isEqualTo("PENDING_VERIFICATION");
        assertThat(version(live, o)).isEqualTo(v);
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'CUSTOMER_REPORT'")).isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM outbox_event WHERE aggregate_id = :o AND event_type = 'ordering.payment.reported'")).isEqualTo(1);

        // After a rejection a new report is allowed again (one undecided at a time).
        ok(cmd(live, o, "payment/evidence-rejection", Map.of("reasonCode", "NOT_RECEIVED")));
        paymentDeadlinePassed(o);
        deadlines.processOne(live.shop().storeId(), o.id());
        assertThat(column(o, "payment_status")).isEqualTo("RECONCILIATION_REQUIRED");
        long held = version(live, o);
        assertThat(report(o, live, "SYN-REF-0202").status()).isEqualTo(201);
        assertThat(report(o, live, "SYN-REF-0203").status()).isEqualTo(201);
        assertThat(version(live, o)).isEqualTo(held);
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'CUSTOMER_REPORT'")).isEqualTo(2);
        assertThat(count(o, "SELECT count(*) FROM outbox_event WHERE aggregate_id = :o AND event_type = 'ordering.payment.reported'")).isEqualTo(2);
        // The seller verifies with the version they already had.
        Response verified = cmd(live, o, "payment/verification", Map.of("expectedVersion", held, "amountReceived", "25.00",
                "checklist", checklist(true)));
        assertThat(verified.status()).as(String.valueOf(verified.body())).isEqualTo(200);
        assertThat(verified.body().get("payment").get("status").asString()).isEqualTo("VERIFIED");
        // M3 does not apply to a decided report: a report after verification is refused.
        assertThat(report(o, live, null).code()).isEqualTo("INVALID_STATE_TRANSITION");
    }

    @Test
    void sellerNotReceivedExpiryRecordsTheSellerAsActor() {
        Live live = orderableStore();
        onlineMethod(live, "BANK_TRANSFER", "Synthetic Holder", ACCOUNT, false);
        Product p = product(live, "Synthetic saucer", "12.50", 10);
        Placed o = confirmedOnline(live, p, "PICKUP", "BANK_TRANSFER");
        paymentDeadlinePassed(o);
        deadlines.processOne(live.shop().storeId(), o.id());
        JsonNode expired = ok(cmd(live, o, "payment/evidence-rejection", Map.of("reasonCode", "NOT_RECEIVED")));
        assertThat(expired.get("status").asString()).isEqualTo("EXPIRED");
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'PAYMENT_EXPIRED' AND actor_type = 'SELLER'"
                + " AND actor_id = '" + live.shop().seller().id() + "'")).isEqualTo(1);
        assertThat(movements(o, "RESERVATION_RELEASE")).isEqualTo(1);
    }

    private Response putMethod(Live live, Map<String, Object> body) {
        HttpClientSession c = live.shop().seller().client();
        assertThat(c.post("/api/v1/seller/auth/reauthentication", Map.of("password", com.telecart.identity.IdentityIntegrationTestSupport.STRONG_PASSWORD))
                .status()).isBetween(200, 299);
        long v = 0;
        for (JsonNode m : c.get(live.shop().base() + "/payment-settings").body().get("methods")) {
            if ("BANK_TRANSFER".equals(m.get("method").asString())) {
                v = m.get("version").asLong();
            }
        }
        return c.send(HttpMethod.PUT, live.shop().base() + "/payment-settings/methods/BANK_TRANSFER", body, ifMatch(v));
    }

    private String methodStatus(Live live) {
        for (JsonNode m : live.shop().seller().client().get(live.shop().base() + "/payment-settings").body().get("methods")) {
            if ("BANK_TRANSFER".equals(m.get("method").asString())) {
                return m.get("status").asString();
            }
        }
        throw new IllegalStateException();
    }

    private String flaggedReview(Live live) {
        return platform(() -> jdbc.sql("SELECT CAST(id AS text) FROM payment_config_review WHERE store_id = :s AND status = 'FLAGGED'")
                .param("s", live.shop().storeId()).query(String.class).single());
    }

    private Response decide(Admin admin, String reviewId, String decision) {
        admin.client().post("/api/v1/admin/auth/mfa-verification", Map.of("code", totp.codeAt(admin.secret(), clock.instant())));
        return admin.client().send(HttpMethod.POST, "/api/v1/admin/payment-configuration-reviews/" + reviewId + "/decision",
                Map.of("decision", decision, "reason", "Synthetic review decision"), idem());
    }

    /**
     * H1 (a) and (b), through the real seller and administrator flows: details changed after a verification are never
     * copied into a new snapshot, and a method an administrator kept disabled is not made usable by re-enabling it.
     */
    @Test
    void unreviewedOrKeptDisabledPaymentDetailsNeverReachANewSnapshot() {
        Live live = orderableStore();
        Product p = product(live, "Synthetic ladle", "12.50", 10);
        assertThat(putMethod(live, Map.of("enabled", true, "accountName", "SYNTHETIC HOLDER", "bankName", "Synthetic Bank",
                "accountNumber", ACCOUNT)).status()).isEqualTo(200);
        assertThat(live.shop().seller().client().multipart(live.shop().base() + "/payment-settings/methods/BANK_TRANSFER/ownership-evidence",
                Map.of(), "statement.pdf", "application/pdf", pdf()).status()).isEqualTo(201);
        Admin admin = enrolledAdmin();
        assertThat(decide(admin, flaggedReview(live), "VERIFY").status()).isEqualTo(200);
        assertThat(methodStatus(live)).isEqualTo("ACTIVE");
        Placed first = place(customer(), live, p, 1, "PICKUP", "BANK_TRANSFER");
        Placed second = place(customer(), live, p, 1, "PICKUP", "BANK_TRANSFER");
        Placed third = place(customer(), live, p, 1, "PICKUP", "BANK_TRANSFER");
        ok(confirmPickup(live, first));

        // (a) Changed details wait for review: refused, and never in a snapshot.
        assertThat(putMethod(live, Map.of("enabled", true, "accountName", "SOMEONE ELSE", "accountNumber", "999888777666")).status()).isEqualTo(200);
        assertThat(methodStatus(live)).isEqualTo("PENDING_REVIEW");
        assertThat(confirmPickup(live, second).code()).isEqualTo("PAYMENT_METHOD_UNAVAILABLE");
        // Even if the configuration were ACTIVE with unverified details, the destination comes from the verified history only.
        ownerExecute("UPDATE payment_method_config SET status = 'ACTIVE' WHERE store_id = '" + live.shop().storeId() + "' AND method = 'BANK_TRANSFER'");
        assertThat(confirmPickup(live, second).code()).isEqualTo("PAYMENT_METHOD_UNAVAILABLE");
        ownerExecute("UPDATE payment_method_config SET status = 'PENDING_REVIEW' WHERE store_id = '" + live.shop().storeId() + "' AND method = 'BANK_TRANSFER'");
        assertThat(count(second, "SELECT count(*) FROM order_payment_instruction WHERE order_id = :o")).isZero();
        assertThat(platform(() -> jdbc.sql("SELECT count(*) FROM order_payment_instruction WHERE store_id = :s AND account_name = 'SOMEONE ELSE'")
                .param("s", live.shop().storeId()).query(Integer.class).single())).isZero();
        JsonNode firstInstructions = first.customer().get(live.store() + "/orders/" + first.reference() + "/payment-instructions").body();
        assertThat(firstInstructions.get("accountName").asString()).isEqualTo("SYNTHETIC HOLDER");

        // (b) KEEP_DISABLED, then the seller re-enables the unchanged details: still not usable.
        assertThat(decide(admin, flaggedReview(live), "KEEP_DISABLED").status()).isEqualTo(200);
        assertThat(methodStatus(live)).isEqualTo("TEMPORARILY_DISABLED");
        assertThat(putMethod(live, Map.of("enabled", true)).status()).isEqualTo(200);
        assertThat(methodStatus(live)).isEqualTo("TEMPORARILY_DISABLED");
        assertThat(confirmPickup(live, third).code()).isEqualTo("PAYMENT_METHOD_UNAVAILABLE");
        assertThat(inStore(live.shop(), () -> paymentSettings.verifiedDestination(live.shop().storeId(), "BANK_TRANSFER"))).isEmpty();
        assertThat(count(third, "SELECT count(*) FROM order_payment_instruction WHERE order_id = :o")).isZero();
    }
}
