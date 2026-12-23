package com.telecart.catalog;

import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im3TestSupport;
import com.telecart.support.TelegramTestSigner;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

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
 * PROMPT-014C: catalog and stock from Seller Mini App sessions (bearer credential, no cookies). The one-step product creation as JSON
 * (never a photo), option saving, stock changes with retries and concurrency, and isolation between two Telegram-first sellers.
 * All data synthetic.
 */
class SellerAppCatalogIntegrationTest extends Im3TestSupport {

    private record AppShop(HttpClientSession c, UUID storeId, String base) {
    }

    private HttpClientSession app() {
        return new HttpClientSession(mvc, SELLER_ORIGIN);
    }

    private HttpClientSession telegramSeller() {
        long tg = newTelegramUser();
        String ticket = app().post("/api/v1/seller/telegram-auth/sessions",
                        Map.of("initData", TelegramTestSigner.sign(TEST_BOT_TOKEN, tg, "Sokha", "en", clock.instant(), null)))
                .body().get("enrolmentTicket").asString();
        Response r = app().post("/api/v1/seller/telegram-auth/registrations",
                Map.of("enrolmentTicket", ticket, "acceptedTermsVersion", "provisional-2026-12"));
        assertThat(r.status()).as(r.body().toString()).isEqualTo(201);
        return app().bearer(r.body().get("accessToken").asString());
    }

    private AppShop appShop() {
        HttpClientSession c = telegramSeller();
        Response created = createStore(c, "Mini Shop", uniqueSlug(), "USD");
        assertThat(created.status()).as(created.body().toString()).isEqualTo(201);
        UUID id = UUID.fromString(created.body().get("storeId").asString());
        return new AppShop(c, id, "/api/v1/seller/stores/" + id);
    }

    private static Map<String, Object> quick(String name, String price, Integer stock, String intent) {
        Map<String, Object> body = new HashMap<>();
        body.put("name", text(name));
        if (price != null) {
            body.put("price", money(price, "USD"));
        }
        if (stock != null) {
            body.put("initialStock", stock);
        }
        body.put("intent", intent);
        return body;
    }

    private static Response quickJson(AppShop s, Map<String, Object> body, String key) {
        return s.c().send(HttpMethod.POST, s.base() + "/quick-products", body, Map.of("Idempotency-Key", key));
    }

    private static Response adjust(AppShop s, String sku, String type, String delta, String reason, String key) {
        Map<String, Object> body = new HashMap<>(Map.of("skuId", sku, "type", type, "quantityDelta", delta));
        if (reason != null) {
            body.put("reasonNote", reason);
        }
        return s.c().send(HttpMethod.POST, s.base() + "/inventory/adjustments", body, Map.of("Idempotency-Key", key));
    }

    private static int onHand(AppShop s, String productId) {
        return s.c().get(s.base() + "/inventory?productId=" + productId).body().get("items").get(0).get("onHand").asInt();
    }

    @Test
    void jsonQuickProductAddsOrKeepsADraftWithoutAPhotoAndAReplayReturnsTheFirstProduct() {
        AppShop s = appShop();
        String key = UUID.randomUUID().toString();
        Map<String, Object> body = quick("Rice 5 kg", "6.50", 5, "ADD_TO_STORE");
        Response added = quickJson(s, body, key);
        assertThat(added.status()).as(added.body().toString()).isEqualTo(201);
        assertThat(added.body().get("outcome").asString()).isEqualTo("ADDED_TO_STORE");
        JsonView product = new JsonView(added.body().get("product"));
        assertThat(product.status()).isEqualTo("ACTIVE");
        assertThat(added.body().get("product").get("images").size()).isZero();
        String productId = product.id();
        assertThat(onHand(s, productId)).isEqualTo(5);

        // The answer was lost: the same request with the same key creates nothing new.
        Response retry = quickJson(s, body, key);
        assertThat(retry.status()).isEqualTo(201);
        assertThat(retry.raw().getHeader("Idempotency-Replayed")).isEqualTo("true");
        assertThat(retry.body().get("product").get("productId").asString()).isEqualTo(productId);
        assertThat(s.c().get(s.base() + "/products").body().get("items").size()).isEqualTo(1);
        assertThat(onHand(s, productId)).isEqualTo(5);
        // The same key for other content is refused.
        assertThat(quickJson(s, quick("Other", "1", null, "DRAFT"), key).code()).isEqualTo("IDEMPOTENCY_KEY_REUSED");

        // "Save draft" never shows the product; "Add to store" with a zero price keeps it a draft and says why (FR-CAT-009).
        Response draft = quickJson(s, quick("Soap", "2", null, "DRAFT"), UUID.randomUUID().toString());
        assertThat(draft.body().get("outcome").asString()).isEqualTo("SAVED_AS_DRAFT");
        assertThat(draft.body().get("product").get("status").asString()).isEqualTo("DRAFT");
        Response unpriced = quickJson(s, quick("Tea", "0", 3, "ADD_TO_STORE"), UUID.randomUUID().toString());
        assertThat(unpriced.body().get("outcome").asString()).isEqualTo("SAVED_AS_DRAFT");
        assertThat(unpriced.body().get("missing").get(0).asString()).isEqualTo("PRICE");
        assertThat(unpriced.body().get("product").get("status").asString()).isEqualTo("DRAFT");
        // A missing price is a field error, and nothing is created.
        assertThat(quickJson(s, quick("Bare", null, null, "DRAFT"), UUID.randomUUID().toString()).code()).isEqualTo("VALIDATION_FAILED");

        // The key is still required, and an unknown intent is refused without creating anything.
        assertThat(s.c().send(HttpMethod.POST, s.base() + "/quick-products", body, Map.of()).code()).isEqualTo("IDEMPOTENCY_KEY_REQUIRED");
        assertThat(quickJson(s, quick("Bad", "1", null, "PUBLISH"), UUID.randomUUID().toString()).status()).isEqualTo(422);
        assertThat(s.c().get(s.base() + "/products").body().get("items").size()).isEqualTo(3);
    }

    @Test
    void optionsAreSavedInOneStepAndStockChangesAreRecordedAndNeverNegative() {
        AppShop s = appShop();
        Response created = s.c().send(HttpMethod.POST, s.base() + "/products",
                Map.of("type", "VARIABLE", "name", text("Shirt"), "basePrice", money("10", "USD")), idem());
        assertThat(created.status()).as(created.body().toString()).isEqualTo(201);
        String productId = created.body().get("productId").asString();
        long version = created.body().get("version").asLong();
        Map<String, Object> config = Map.of(
                "attributes", List.of(Map.of("name", text("Size"), "values", List.of(text("S"), text("M")))),
                "variants", List.of(
                        Map.of("attributeValues", List.of(text("S")), "initialStock", 2),
                        Map.of("attributeValues", List.of(text("M")), "price", money("12", "USD"), "initialStock", 0)));
        Response configured = s.c().send(HttpMethod.POST, s.base() + "/products/" + productId + "/variant-configuration", config,
                Map.of("Idempotency-Key", UUID.randomUUID().toString(), "If-Match", "\"" + version + "\""));
        assertThat(configured.status()).as(configured.body().toString()).isEqualTo(200);
        assertThat(configured.body().get("variants").size()).isEqualTo(2);
        String small = configured.body().get("variants").get(0).get("skuId").asString();

        // Selling elsewhere lowers stock; more than is on hand is refused and changes nothing.
        assertThat(adjust(s, small, "EXTERNAL_SALE", "1", null, UUID.randomUUID().toString()).status()).isEqualTo(201);
        Response tooMany = adjust(s, small, "EXTERNAL_SALE", "5", null, UUID.randomUUID().toString());
        assertThat(tooMany.status()).isIn(409, 422);
        assertThat(onHand(s, productId)).isEqualTo(1);

        // Every change is in the history with the product's current name.
        Response history = s.c().get(s.base() + "/inventory/movements?skuId=" + small);
        assertThat(history.body().get("items").size()).isEqualTo(2);
        assertThat(history.body().get("items").get(0).get("productName").get("en").asString()).isEqualTo("Shirt");
    }

    @Test
    void oneKeyAppliesAStockChangeOnceAndConcurrentRemovalsNeverGoBelowZero() throws Exception {
        AppShop s = appShop();
        Response added = quickJson(s, quick("Cups", "3", 4, "ADD_TO_STORE"), UUID.randomUUID().toString());
        String productId = added.body().get("product").get("productId").asString();
        String sku = added.body().get("product").get("variants").get(0).get("skuId").asString();
        ExecutorService pool = Executors.newFixedThreadPool(6);
        try {
            String key = UUID.randomUUID().toString();
            List<Callable<Integer>> same = new ArrayList<>();
            for (int i = 0; i < 6; i++) {
                same.add(() -> adjust(s, sku, "RESTOCK", "10", "New stock arrived", key).status());
            }
            for (Future<Integer> f : pool.invokeAll(same)) {
                assertThat(f.get()).isIn(201, 409); // 409: the first request with this key is still running
            }
            assertThat(onHand(s, productId)).isEqualTo(14);

            List<Callable<Integer>> removals = new ArrayList<>();
            for (int i = 0; i < 6; i++) {
                removals.add(() -> adjust(s, sku, "EXTERNAL_SALE", "3", null, UUID.randomUUID().toString()).status());
            }
            int applied = 0;
            for (Future<Integer> f : pool.invokeAll(removals)) {
                if (f.get() == 201) {
                    applied++;
                }
            }
            assertThat(applied).isEqualTo(4);
            assertThat(onHand(s, productId)).isEqualTo(2);
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void anotherSellersStoreProductsCategoriesAndStockAreUnreachable() {
        AppShop a = appShop();
        AppShop b = appShop();
        Response added = quickJson(a, quick("Private item", "4", 2, "ADD_TO_STORE"), UUID.randomUUID().toString());
        String productId = added.body().get("product").get("productId").asString();
        String sku = added.body().get("product").get("variants").get(0).get("skuId").asString();
        String category = a.c().post(a.base() + "/categories", Map.of("name", text("Private"))).body().get("categoryId").asString();

        // B uses A's store id: every catalog and stock route is refused and nothing of A is shown.
        List<Response> refused = List.of(
                b.c().get(a.base() + "/products"),
                b.c().get(a.base() + "/products/" + productId),
                b.c().get(a.base() + "/categories"),
                b.c().get(a.base() + "/inventory"),
                b.c().get(a.base() + "/inventory/movements"),
                quickJson(new AppShop(b.c(), a.storeId(), a.base()), quick("Intruder", "1", null, "DRAFT"), UUID.randomUUID().toString()),
                b.c().post(a.base() + "/products/" + productId + "/status-transitions", Map.of("action", "HIDE")),
                adjust(new AppShop(b.c(), a.storeId(), a.base()), sku, "RESTOCK", "5", "x", UUID.randomUUID().toString()));
        for (Response r : refused) {
            assertThat(r.status()).as(r.body().toString()).isIn(403, 404);
            assertThat(r.body().toString()).doesNotContain("Private item").doesNotContain(productId);
        }
        // B uses its own store with A's ids: not found.
        assertThat(b.c().get(b.base() + "/products/" + productId).status()).isEqualTo(404);
        assertThat(b.c().send(HttpMethod.PATCH, b.base() + "/categories/" + category, Map.of("name", text("Mine")), ifMatch(0)).status())
                .isEqualTo(404);
        assertThat(adjust(b, sku, "RESTOCK", "5", "x", UUID.randomUUID().toString()).status()).isEqualTo(404);
        assertThat(onHand(a, productId)).isEqualTo(2);
        assertThat(a.c().get(a.base() + "/products/" + productId).body().get("status").asString()).isEqualTo("ACTIVE");
    }

    /** Small reader for a product body. */
    private record JsonView(tools.jackson.databind.JsonNode n) {
        String id() {
            return n.get("productId").asString();
        }

        String status() {
            return n.get("status").asString();
        }
    }
}
