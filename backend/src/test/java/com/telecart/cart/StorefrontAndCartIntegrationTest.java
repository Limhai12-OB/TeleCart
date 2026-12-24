package com.telecart.cart;

import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im3TestSupport;
import com.telecart.support.TelegramTestSigner;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * PROMPT-015: the public storefront catalog and the persistent customer cart against real PostgreSQL.
 * Published stores are an operator fixture (owner SQL, as in the IM3 tests): publication itself stays
 * gated by the legal gate and the checklist, which these tests do not touch. Synthetic data only.
 */
class StorefrontAndCartIntegrationTest extends Im3TestSupport {

    @Autowired
    CartHousekeeping housekeeping;

    private record Live(Shop shop, String slug) {
        String pub() {
            return "/api/v1/public/stores/" + slug;
        }

        String cart() {
            return "/api/v1/customer/stores/" + slug + "/cart";
        }
    }

    private Live live(String currency) {
        Shop shop = shop(currency);
        String slug = shop.seller().client().get(shop.base()).body().get("slug").asString();
        return new Live(shop, slug);
    }

    private static void publish(Live live) {
        ownerExecute("UPDATE store SET status = 'PUBLISHED', published_at = now() WHERE id = '" + live.shop().storeId() + "'");
    }

    private static void setStatus(Live live, String status) {
        ownerExecute("UPDATE store SET status = '" + status + "', closed_at = " + ("CLOSED".equals(status) ? "now()" : "NULL")
                + " WHERE id = '" + live.shop().storeId() + "'");
    }

    /** An active simple product with stock; returns {productId, skuId}. */
    private String[] activeProduct(Live live, String name, String price, int stock) {
        Response p = createProduct(live.shop(), name, price, priceCurrency(price));
        String id = p.body().get("productId").asString();
        String sku = firstSku(p);
        if (stock > 0) {
            assertThat(adjust(live.shop(), sku, "RESTOCK", Integer.toString(stock), "Synthetic stock").status()).isEqualTo(201);
        }
        assertThat(transition(live.shop(), id, "ACTIVATE").status()).isEqualTo(200);
        return new String[] {id, sku};
    }

    private String currencyOf(Live live) {
        return live.shop().seller().client().get(live.shop().base()).body().get("primaryCurrency").asString();
    }

    private String priceCurrency(String price) {
        return price.contains(".") ? "USD" : "KHR";
    }

    private static HttpClientSession anonymous(org.springframework.test.web.servlet.MockMvc mvc) {
        return new HttpClientSession(mvc, null);
    }

    /** Signs in a customer with signed Telegram launch data (validated by the server). */
    private HttpClientSession customer(long telegramUserId) {
        String initData = TelegramTestSigner.sign(TEST_BOT_TOKEN, telegramUserId, "Synthetic buyer", "en", clock.instant(), null);
        Response created = new HttpClientSession(mvc, CUSTOMER_ORIGIN).post("/api/v1/customer/auth/telegram-sessions", Map.of("initData", initData));
        assertThat(created.status()).isEqualTo(201);
        return new HttpClientSession(mvc, CUSTOMER_ORIGIN).bearer(created.body().get("accessToken").asString());
    }

    private static Response put(HttpClientSession c, Live live, String sku, int quantity) {
        return c.put(live.cart() + "/items/" + sku, Map.of("quantity", quantity));
    }

    private int reserved(Live live, String sku) {
        return inStore(live.shop(), () -> jdbc.sql("SELECT reserved FROM inventory_balance WHERE store_id = :s AND variant_id = :v")
                .param("s", live.shop().storeId()).param("v", UUID.fromString(sku)).query(Integer.class).single());
    }

    // ---------------------------------------------------------------- storefront catalog

    @Test
    void onlyReadableStoresAndVisibleProductsArePublicAndNoSellerDataLeaks() {
        Live live = live("USD");
        HttpClientSession c = live.shop().seller().client();
        String[] shirt = activeProduct(live, "Synthetic shirt", "10.00", 5);
        Response withCost = c.send(HttpMethod.PATCH, live.shop().base() + "/products/" + shirt[0], Map.of("costPrice", money("4.00", "USD")),
                ifMatch(c.get(live.shop().base() + "/products/" + shirt[0]).body().get("version").asLong()));
        assertThat(withCost.status()).isEqualTo(200);
        String draft = createProduct(live.shop(), "Synthetic draft", "3.00", "USD").body().get("productId").asString();
        String[] hidden = activeProduct(live, "Synthetic hidden", "6.00", 2);
        transition(live.shop(), hidden[0], "HIDE");
        String[] archived = activeProduct(live, "Synthetic archived", "7.00", 2);
        transition(live.shop(), archived[0], "HIDE");
        transition(live.shop(), archived[0], "ARCHIVE");

        // A draft store's catalog does not exist for customers.
        HttpClientSession guest = anonymous(mvc);
        assertThat(guest.get(live.pub() + "/products").status()).isEqualTo(404);
        assertThat(guest.get(live.pub() + "/categories").status()).isEqualTo(404);
        assertThat(guest.get(live.pub() + "/products/" + shirt[0]).status()).isEqualTo(404);

        publish(live);
        Response list = guest.get(live.pub() + "/products");
        assertThat(list.status()).isEqualTo(200);
        assertThat(list.raw().getHeader("Cache-Control")).contains("no-cache");
        assertThat(list.body().get("items").size()).isEqualTo(1);
        assertThat(list.body().get("items").get(0).get("productId").asString()).isEqualTo(shirt[0]);
        assertThat(list.body().get("items").get(0).get("price").get("amount").asString()).isEqualTo("10.00");
        // Exact numbers are not shown while the store shows only a state (default).
        assertThat(list.body().get("items").get(0).has("availableQuantity")).isFalse();
        assertThat(list.body().get("items").get(0).get("available").asBoolean()).isTrue();
        String body = list.body().toString() + guest.get(live.pub() + "/products/" + shirt[0]).body();
        assertThat(body).doesNotContain("costPrice").doesNotContain("4.00").doesNotContain("skuCode").doesNotContain("onHand")
                .doesNotContain("reserved").doesNotContain("status");
        for (String id : List.of(draft, hidden[0], archived[0])) {
            assertThat(guest.get(live.pub() + "/products/" + id).status()).isEqualTo(404);
        }

        // A paused store stays readable (FR-SHOP-013); suspended, closing and closed stores disappear.
        setStatus(live, "PAUSED");
        assertThat(guest.get(live.pub() + "/products").status()).isEqualTo(200);
        for (String status : List.of("SUSPENDED", "CLOSING", "CLOSED")) {
            setStatus(live, status);
            assertThat(guest.get(live.pub() + "/products").status()).isEqualTo(404);
            assertThat(guest.get(live.pub() + "/products/" + shirt[0]).status()).isEqualTo(404);
        }
        assertThat(guest.get("/api/v1/public/stores/no-such-store/products").status()).isEqualTo(404);
    }

    @Test
    void searchCategoriesStockFiltersAndPagingFollowTheStoreSettings() {
        Live live = live("USD");
        HttpClientSession c = live.shop().seller().client();
        String top = c.post(live.shop().base() + "/categories", Map.of("name", Map.of("en", "Clothing", "km", "សម្លៀកបំពាក់")))
                .body().get("categoryId").asString();
        String sub = c.post(live.shop().base() + "/categories", Map.of("name", text("Shirts"), "parentId", top)).body().get("categoryId").asString();
        c.post(live.shop().base() + "/categories", Map.of("name", text("Empty")));
        String[] shirt = activeProduct(live, "Blue shirt", "12.00", 3);
        String[] mug = activeProduct(live, "Coffee mug", "5.00", 0);
        String[] cap = activeProduct(live, "Red cap", "8.00", 1);
        Response p = c.get(live.shop().base() + "/products/" + shirt[0]);
        c.send(HttpMethod.PATCH, live.shop().base() + "/products/" + shirt[0], Map.of("categoryId", sub), ifMatch(p.body().get("version").asLong()));
        publish(live);
        HttpClientSession guest = anonymous(mvc);

        // Empty categories are hidden; a parent counts its subcategories' products.
        Response cats = guest.get(live.pub() + "/categories");
        assertThat(cats.body().get("items").size()).isEqualTo(2);
        assertThat(cats.body().get("items").get(0).get("productCount").asInt()).isEqualTo(1);
        assertThat(cats.body().toString()).doesNotContain("Empty").doesNotContain("version");

        // The parent category includes the subcategory's products.
        assertThat(guest.get(live.pub() + "/products?categoryId=" + top).body().get("items").size()).isEqualTo(1);
        assertThat(guest.get(live.pub() + "/products?categoryId=" + sub).body().get("items").size()).isEqualTo(1);
        // Search by name in either language; no match is an empty list.
        assertThat(guest.get(live.pub() + "/products?q=MUG").body().get("items").get(0).get("productId").asString()).isEqualTo(mug[0]);
        assertThat(guest.get(live.pub() + "/products?q=nothing-like-this").body().get("items").size()).isZero();
        assertThat(guest.get(live.pub() + "/products?q=" + "x".repeat(101)).status()).isEqualTo(422);
        // Sold out products stay visible by default and are filtered on request.
        assertThat(guest.get(live.pub() + "/products").body().get("items").size()).isEqualTo(3);
        Response inStock = guest.get(live.pub() + "/products?inStock=true");
        assertThat(inStock.body().get("items").size()).isEqualTo(2);
        assertThat(inStock.body().toString()).doesNotContain(mug[0]);
        // Price filters are P1 and refused rather than ignored.
        assertThat(guest.get(live.pub() + "/products?minPrice=1").status()).isEqualTo(422);
        // Paging: two pages of 2 and 1, newest first.
        Response first = guest.get(live.pub() + "/products?limit=2");
        assertThat(first.body().get("items").size()).isEqualTo(2);
        assertThat(first.body().get("items").get(0).get("productId").asString()).isEqualTo(cap[0]);
        Response second = guest.get(live.pub() + "/products?limit=2&cursor=" + first.body().get("nextCursor").asString());
        assertThat(second.body().get("items").size()).isEqualTo(1);
        assertThat(second.body().get("nextCursor").isNull() || !second.body().has("nextCursor")).isTrue();
        assertThat(guest.get(live.pub() + "/products?limit=51").status()).isEqualTo(422);
        // Lowest price first.
        assertThat(guest.get(live.pub() + "/products?sort=PRICE_ASC").body().get("items").get(0).get("productId").asString()).isEqualTo(mug[0]);

        // The seller chooses exact numbers and hides sold-out products.
        Response settings = c.get(live.shop().base() + "/inventory/low-stock-settings");
        Map<String, Object> exact = new LinkedHashMap<>();
        exact.put("defaultThreshold", 5);
        exact.put("quantityDisplay", "EXACT");
        exact.put("soldOutDisplay", "HIDE");
        assertThat(c.send(HttpMethod.PUT, live.shop().base() + "/inventory/low-stock-settings", exact,
                ifMatch(settings.body().get("version").asLong())).status()).isEqualTo(200);
        Response shown = guest.get(live.pub() + "/products");
        assertThat(shown.body().get("items").size()).isEqualTo(2);
        assertThat(shown.body().toString()).doesNotContain(mug[0]);
        assertThat(guest.get(live.pub() + "/products/" + shirt[0]).body().get("variants").get(0).get("availableQuantity").asInt()).isEqualTo(3);
    }

    @Test
    void aVariableProductShowsItsOptionsPricesAndOnlyActiveCombinations() {
        Live live = live("USD");
        HttpClientSession c = live.shop().seller().client();
        Map<String, List<String>> attrs = new LinkedHashMap<>();
        attrs.put("Size", List.of("S", "M"));
        attrs.put("Color", List.of("Black", "White"));
        String id = createVariable(live.shop(), "Classic Cotton T-Shirt", "10.00", "USD", attrs).body().get("productId").asString();
        Response small = addVariant(live.shop(), id, null, "S", "Black");
        Response medium = addVariant(live.shop(), id, null, "M", "Black");
        Response white = addVariant(live.shop(), id, null, "M", "White");
        String mediumId = medium.body().get("variantId").asString();
        c.send(HttpMethod.PATCH, live.shop().base() + "/products/" + id + "/variants/" + mediumId, Map.of("price", money("12.50", "USD")),
                ifMatch(medium.body().get("version").asLong()));
        c.send(HttpMethod.PATCH, live.shop().base() + "/products/" + id + "/variants/" + white.body().get("variantId").asString(),
                Map.of("active", false), ifMatch(white.body().get("version").asLong()));
        adjust(live.shop(), small.body().get("variantId").asString(), "RESTOCK", "4", "Synthetic stock");
        assertThat(transition(live.shop(), id, "ACTIVATE").status()).isEqualTo(200);
        publish(live);
        HttpClientSession guest = anonymous(mvc);

        Response detail = guest.get(live.pub() + "/products/" + id);
        assertThat(detail.status()).isEqualTo(200);
        assertThat(detail.body().get("attributes").size()).isEqualTo(2);
        assertThat(detail.body().get("variants").size()).isEqualTo(2); // the inactive combination is not offered
        var variants = detail.body().get("variants");
        assertThat(variants.get(0).get("label").get("en").asString()).isEqualTo("S / Black");
        assertThat(variants.get(0).get("attributeValues").get(1).get("en").asString()).isEqualTo("Black");
        assertThat(variants.get(0).get("available").asBoolean()).isTrue();
        assertThat(variants.get(1).get("price").get("amount").asString()).isEqualTo("12.50");
        assertThat(variants.get(1).get("available").asBoolean()).isFalse();
        Response summary = guest.get(live.pub() + "/products");
        assertThat(summary.body().get("items").get(0).get("price").get("amount").asString()).isEqualTo("10.00");
        assertThat(summary.body().get("items").get(0).get("maxPrice").get("amount").asString()).isEqualTo("12.50");
    }

    // ---------------------------------------------------------------- cart

    @Test
    void aCustomerKeepsOnePersistentCartPerStoreWithAbsoluteQuantities() {
        Live live = live("USD");
        String[] shirt = activeProduct(live, "Synthetic shirt", "10.10", 5);
        String[] cap = activeProduct(live, "Synthetic cap", "2.00", 3);
        publish(live);
        long user = newTelegramUser();
        HttpClientSession buyer = customer(user);

        // Guests browse but cannot hold a cart; seller sessions are not customers.
        assertThat(anonymous(mvc).get(live.cart()).status()).isEqualTo(401);
        assertThat(live.shop().seller().client().get(live.cart()).status()).isIn(401, 403);

        Response empty = buyer.get(live.cart());
        assertThat(empty.status()).isEqualTo(200);
        assertThat(empty.raw().getHeader("Cache-Control")).contains("no-store");
        assertThat(empty.body().get("items").size()).isZero();
        assertThat(empty.body().get("subtotal").get("amount").asString()).isEqualTo("0.00");
        assertThat(empty.body().has("cartId")).isFalse();

        assertThat(put(buyer, live, shirt[1], 2).body().get("items").get(0).get("quantity").asInt()).isEqualTo(2);
        // The same request again changes nothing (absolute quantity).
        Response again = put(buyer, live, shirt[1], 2);
        assertThat(again.body().get("items").size()).isEqualTo(1);
        assertThat(again.body().get("items").get(0).get("quantity").asInt()).isEqualTo(2);
        Response both = put(buyer, live, cap[1], 3);
        // Exact decimal arithmetic: 2 × 10.10 + 3 × 2.00 = 26.20.
        assertThat(both.body().get("subtotal").get("amount").asString()).isEqualTo("26.20");
        assertThat(both.body().get("itemCount").asInt()).isEqualTo(5);
        assertThat(both.body().get("items").get(0).get("lineTotal").get("amount").asString()).isEqualTo("20.20");
        assertThat(both.body().toString()).doesNotContain("skuCode").doesNotContain("costPrice");
        // Adding to a cart reserves nothing (FR-CART-006).
        assertThat(reserved(live, shirt[1])).isZero();

        // Validation leaves the cart unchanged.
        assertThat(put(buyer, live, shirt[1], 100).status()).isEqualTo(422);
        assertThat(put(buyer, live, shirt[1], -1).status()).isEqualTo(422);
        Response tooMany = put(buyer, live, cap[1], 4);
        assertThat(tooMany.status()).isEqualTo(409);
        assertThat(tooMany.code()).isEqualTo("INSUFFICIENT_STOCK");
        assertThat(tooMany.body().toString()).doesNotContain("Only 3"); // numbers stay hidden in state-only stores
        assertThat(buyer.put(live.cart() + "/items/" + UUID.randomUUID(), Map.of("quantity", 1)).status()).isEqualTo(404);
        assertThat(buyer.put(live.cart() + "/items/" + shirt[1], Map.of()).status()).isEqualTo(422);

        // The cart survives a new session of the same Telegram user (another device).
        HttpClientSession sameUser = customer(user);
        assertThat(sameUser.get(live.cart()).body().get("itemCount").asInt()).isEqualTo(5);

        // Quantity 0 removes; delete is idempotent; clear empties only this cart.
        assertThat(put(sameUser, live, cap[1], 0).body().get("items").size()).isEqualTo(1);
        assertThat(buyer.delete(live.cart() + "/items/" + cap[1]).body().get("items").size()).isEqualTo(1);
        put(buyer, live, cap[1], 1);
        Response cleared = buyer.delete(live.cart());
        assertThat(cleared.status()).isEqualTo(200);
        assertThat(cleared.body().get("items").size()).isZero();
        assertThat(cleared.body().get("cartId").asString()).isNotBlank();
    }

    @Test
    void cartsAreIsolatedBetweenCustomersAndBetweenStores() {
        Live a = live("USD");
        Live b = live("USD");
        String[] aItem = activeProduct(a, "Store A item", "3.00", 5);
        String[] bItem = activeProduct(b, "Store B item", "4.00", 5);
        publish(a);
        publish(b);
        HttpClientSession first = customer(newTelegramUser());
        HttpClientSession second = customer(newTelegramUser());

        put(first, a, aItem[1], 2);
        put(first, b, bItem[1], 1);
        // Separate carts per store (FR-CART-001, -011).
        assertThat(first.get(a.cart()).body().get("items").size()).isEqualTo(1);
        assertThat(first.get(b.cart()).body().get("items").get(0).get("skuId").asString()).isEqualTo(bItem[1]);
        // A SKU of store B cannot enter store A's cart.
        assertThat(put(first, a, bItem[1], 1).status()).isEqualTo(404);
        // Another customer sees only their own (empty) cart, and their changes never touch the first cart.
        assertThat(second.get(a.cart()).body().get("items").size()).isZero();
        second.delete(a.cart() + "/items/" + aItem[1]);
        second.delete(a.cart());
        assertThat(first.get(a.cart()).body().get("items").get(0).get("quantity").asInt()).isEqualTo(2);
        // A draft store has no cart endpoint for customers.
        Live draft = live("USD");
        assertThat(first.get(draft.cart()).status()).isEqualTo(404);
        long carts = platform(() -> jdbc.sql("SELECT count(*) FROM cart WHERE store_id IN (:s)")
                .param("s", List.of(a.shop().storeId(), b.shop().storeId())).query(Long.class).single());
        assertThat(carts).isEqualTo(2);
    }

    @Test
    void theCartRevalidatesPricesStockVisibilityAndTheStoreState() {
        Live live = live("USD");
        HttpClientSession c = live.shop().seller().client();
        String[] shirt = activeProduct(live, "Synthetic shirt", "10.00", 5);
        String[] cap = activeProduct(live, "Synthetic cap", "2.00", 4);
        // PROMPT-016A: the cart reports the same "taking orders" rule as checkout, so this store needs a way to receive orders.
        makeOrderable(live.shop());
        publish(live);
        HttpClientSession buyer = customer(newTelegramUser());
        put(buyer, live, shirt[1], 2);
        put(buyer, live, cap[1], 3);

        // Price change: the new price applies, the old one is shown once as a reference.
        Response p = c.get(live.shop().base() + "/products/" + shirt[0]);
        c.send(HttpMethod.PATCH, live.shop().base() + "/products/" + shirt[0], Map.of("basePrice", money("11.00", "USD")),
                ifMatch(p.body().get("version").asLong()));
        Response repriced = buyer.get(live.cart());
        assertThat(codes(repriced)).containsExactly("PRICE_CHANGED");
        assertThat(repriced.body().get("items").get(0).get("unitPrice").get("amount").asString()).isEqualTo("11.00");
        assertThat(repriced.body().get("items").get(0).get("previousUnitPrice").get("amount").asString()).isEqualTo("10.00");
        assertThat(repriced.body().get("subtotal").get("amount").asString()).isEqualTo("28.00");
        // Setting the quantity again acknowledges the new price.
        assertThat(codes(put(buyer, live, shirt[1], 2))).isEmpty();

        // Stock falls below the cart quantity.
        adjust(live.shop(), cap[1], "EXTERNAL_SALE", "2", "Synthetic sale");
        assertThat(codes(buyer.get(live.cart()))).containsExactly("INSUFFICIENT_STOCK");
        assertThat(put(buyer, live, cap[1], 2).status()).isEqualTo(200);

        // A hidden product stays in the cart, explained, but is not counted and cannot be increased.
        transition(live.shop(), cap[0], "HIDE");
        Response hidden = buyer.get(live.cart());
        assertThat(codes(hidden)).containsExactly("NOT_PURCHASABLE");
        assertThat(hidden.body().get("items").get(1).get("purchasable").asBoolean()).isFalse();
        assertThat(hidden.body().get("subtotal").get("amount").asString()).isEqualTo("22.00");
        assertThat(put(buyer, live, cap[1], 1).code()).isEqualTo("PRODUCT_NOT_PURCHASABLE");
        assertThat(buyer.delete(live.cart() + "/items/" + cap[1]).body().get("items").size()).isEqualTo(1);

        // A paused store keeps the cart readable but takes no new items.
        setStatus(live, "PAUSED");
        Response paused = buyer.get(live.cart());
        assertThat(paused.status()).isEqualTo(200);
        assertThat(paused.body().get("acceptingOrders").asBoolean()).isFalse();
        assertThat(codes(paused)).contains("STORE_NOT_ACCEPTING_ORDERS");
        assertThat(put(buyer, live, shirt[1], 3).code()).isEqualTo("STORE_NOT_ACCEPTING_ORDERS");
        // A suspended store is not found, its cart included.
        setStatus(live, "SUSPENDED");
        assertThat(buyer.get(live.cart()).status()).isEqualTo(404);
        assertThat(reserved(live, shirt[1])).isZero();
    }

    @Test
    void wholeRielAmountsStayExact() {
        Live live = live("KHR");
        String[] rice = activeProduct(live, "Synthetic rice", "4500", 9);
        publish(live);
        HttpClientSession buyer = customer(newTelegramUser());
        Response cart = put(buyer, live, rice[1], 3);
        assertThat(cart.body().get("subtotal").get("amount").asString()).isEqualTo("13500");
        assertThat(cart.body().get("subtotal").get("currency").asString()).isEqualTo("KHR");
        assertThat(cart.body().get("items").get(0).get("unitPrice").get("amount").asString()).isEqualTo("4500");
        assertThat(currencyOf(live)).isEqualTo("KHR");
    }

    @Test
    void concurrentChangesKeepOneCartAndOneLinePerSku() throws Exception {
        Live live = live("USD");
        List<String[]> items = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            items.add(activeProduct(live, "Synthetic item " + i, "1.00", 20));
        }
        publish(live);
        HttpClientSession buyer = customer(newTelegramUser());
        ExecutorService pool = Executors.newFixedThreadPool(8);
        try {
            List<Callable<Integer>> work = new ArrayList<>();
            for (int i = 0; i < 8; i++) {
                String sku = items.get(i % 4)[1];
                work.add(() -> put(buyer, live, sku, 2).status());
            }
            for (Future<Integer> f : pool.invokeAll(work)) {
                assertThat(f.get()).isEqualTo(200);
            }
        } finally {
            pool.shutdownNow();
        }
        Response cart = buyer.get(live.cart());
        assertThat(cart.body().get("items").size()).isEqualTo(4);
        assertThat(cart.body().get("itemCount").asInt()).isEqualTo(8);
        long carts = platform(() -> jdbc.sql("SELECT count(*) FROM cart WHERE store_id = :s").param("s", live.shop().storeId())
                .query(Long.class).single());
        assertThat(carts).isEqualTo(1);
    }

    @Test
    void inactiveCartsAreRemovedAfterTheRetentionPeriodOnly() {
        Live live = live("USD");
        String[] item = activeProduct(live, "Synthetic item", "1.00", 5);
        publish(live);
        HttpClientSession old = customer(newTelegramUser());
        HttpClientSession recent = customer(newTelegramUser());
        put(old, live, item[1], 1);
        put(recent, live, item[1], 1);
        String oldCart = old.get(live.cart()).body().get("cartId").asString();
        ownerExecute("UPDATE cart SET expires_at = now() - interval '1 day' WHERE id = '" + oldCart + "'");
        assertThat(housekeeping.purge()).isGreaterThanOrEqualTo(1);
        assertThat(old.get(live.cart()).body().get("items").size()).isZero();
        assertThat(recent.get(live.cart()).body().get("items").size()).isEqualTo(1);
    }

    private static List<String> codes(Response cart) {
        List<String> out = new ArrayList<>();
        cart.body().get("warnings").forEach(w -> out.add(w.get("code").asString()));
        return out;
    }
}
