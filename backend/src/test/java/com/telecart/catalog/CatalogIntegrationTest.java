package com.telecart.catalog;

import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im3TestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

/** FR-CAT-001 to FR-CAT-019, FR-PRICE-001 to FR-PRICE-009, SM-03, KPI-010 (IM3 catalog). */
class CatalogIntegrationTest extends Im3TestSupport {

    @Test
    void categoriesAreStoreScopedWithOneSubcategoryLevelAndCannotBeDeletedWhileUsed() {
        Shop shop = shop("USD");
        HttpClientSession c = shop.seller().client();
        Response top = c.post(shop.base() + "/categories", Map.of("name", text("Clothes")));
        assertThat(top.status()).isEqualTo(201);
        String topId = top.body().get("categoryId").asString();
        Response sub = c.post(shop.base() + "/categories", Map.of("name", text("Shirts"), "parentId", topId));
        assertThat(sub.status()).isEqualTo(201);
        String subId = sub.body().get("categoryId").asString();
        // No third level and no duplicate sibling names (case-insensitive).
        assertThat(c.post(shop.base() + "/categories", Map.of("name", text("Polo"), "parentId", subId)).status()).isEqualTo(422);
        assertThat(c.post(shop.base() + "/categories", Map.of("name", text("clothes"))).status()).isEqualTo(422);
        // Optimistic locking on update.
        Response renamed = c.send(HttpMethod.PATCH, shop.base() + "/categories/" + subId, Map.of("name", text("T-shirts"), "parentId", topId),
                ifMatch(sub.body().get("version").asLong()));
        assertThat(renamed.status()).isEqualTo(200);
        assertThat(c.send(HttpMethod.PATCH, shop.base() + "/categories/" + subId, Map.of("name", text("Stale")), ifMatch(0)).code())
                .isEqualTo("VERSION_CONFLICT");

        Response product = c.send(HttpMethod.POST, shop.base() + "/products",
                Map.of("name", text("Linen shirt"), "basePrice", money("12.50", "USD"), "categoryId", subId), idem());
        assertThat(product.status()).isEqualTo(201);
        assertThat(c.delete(shop.base() + "/categories/" + subId).code()).isEqualTo("CATEGORY_NOT_EMPTY");
        assertThat(c.delete(shop.base() + "/categories/" + topId).code()).isEqualTo("CATEGORY_NOT_EMPTY");

        // Another store's category cannot be used, read or deleted.
        Shop other = shop("USD");
        assertThat(other.seller().client().send(HttpMethod.POST, other.base() + "/products",
                Map.of("name", text("X"), "basePrice", money("1", "USD"), "categoryId", subId), idem()).status()).isEqualTo(422);
        assertThat(other.seller().client().get(shop.base() + "/categories").status()).isEqualTo(404);
        assertThat(other.seller().client().delete(shop.base() + "/categories/" + subId).status()).isEqualTo(404);
        assertThat(c.get(shop.base() + "/categories").body().get("items").size()).isEqualTo(2);
    }

    @Test
    void pricesAreExactInTheStoreCurrencyAndNeverRounded() {
        Shop usd = shop("USD");
        assertThat(createProduct(usd, "Tea", "1.234", "USD").status()).isEqualTo(422);
        assertThat(createProduct(usd, "Tea", "-1", "USD").status()).isEqualTo(422);
        assertThat(createProduct(usd, "Tea", "2.5", "KHR").status()).isEqualTo(422);
        Response tea = createProduct(usd, "Tea", "2.5", "USD");
        assertThat(tea.status()).isEqualTo(201);
        assertThat(tea.body().get("basePrice").get("amount").asString()).isEqualTo("2.50");
        assertThat(tea.body().get("basePrice").get("currency").asString()).isEqualTo("USD");

        Shop khr = shop("KHR");
        Response bad = createProduct(khr, "Rice", "4000.50", "KHR");
        assertThat(bad.status()).isEqualTo(422);
        assertThat(bad.body().toString()).contains("whole riel");
        Response rice = createProduct(khr, "Rice", "4000", "KHR");
        assertThat(rice.body().get("basePrice").get("amount").asString()).isEqualTo("4000");
        // Cost price is private seller data and also exact.
        String id = rice.body().get("productId").asString();
        Response cost = khr.seller().client().send(HttpMethod.PATCH, khr.base() + "/products/" + id,
                Map.of("costPrice", money("3000.1", "KHR")), ifMatch(rice.body().get("version").asLong()));
        assertThat(cost.status()).isEqualTo(422);
    }

    @Test
    void simpleProductsHaveOneSkuAndFollowTheProductLifecycleWithArchiveTerminal() {
        Shop shop = shop("USD");
        HttpClientSession c = shop.seller().client();
        String key = UUID.randomUUID().toString();
        Map<String, Object> body = Map.of("name", text("Mug"), "basePrice", money("0", "USD"));
        Response created = c.send(HttpMethod.POST, shop.base() + "/products", body, Map.of("Idempotency-Key", key));
        assertThat(created.status()).isEqualTo(201);
        Response replay = c.send(HttpMethod.POST, shop.base() + "/products", body, Map.of("Idempotency-Key", key));
        assertThat(replay.body().get("productId").asString()).isEqualTo(created.body().get("productId").asString());
        assertThat(created.body().get("status").asString()).isEqualTo("DRAFT");
        assertThat(created.body().get("variants").size()).isEqualTo(1);
        assertThat(created.body().get("variants").get(0).get("skuCode").asString()).matches("^SKU-[A-Z2-9]{8}$");
        String id = created.body().get("productId").asString();
        // A product without a positive price cannot be activated.
        assertThat(transition(shop, id, "ACTIVATE").status()).isEqualTo(422);
        Response priced = c.send(HttpMethod.PATCH, shop.base() + "/products/" + id, Map.of("basePrice", money("3.00", "USD")),
                ifMatch(created.body().get("version").asLong()));
        assertThat(priced.status()).isEqualTo(200);
        Response active = transition(shop, id, "ACTIVATE");
        assertThat(active.body().get("status").asString()).isEqualTo("ACTIVE");
        assertThat(transition(shop, id, "ACTIVATE").body().get("status").asString()).isEqualTo("ACTIVE");
        assertThat(transition(shop, id, "HIDE").body().get("status").asString()).isEqualTo("HIDDEN");
        assertThat(transition(shop, id, "UNHIDE").body().get("status").asString()).isEqualTo("ACTIVE");
        // Active products cannot be deleted; archive keeps history and is terminal (SM-03).
        assertThat(c.delete(shop.base() + "/products/" + id).code()).isEqualTo("PRODUCT_HAS_HISTORY");
        assertThat(transition(shop, id, "ARCHIVE").body().get("status").asString()).isEqualTo("ARCHIVED");
        assertThat(transition(shop, id, "UNHIDE").code()).isEqualTo("INVALID_STATE_TRANSITION");
        assertThat(transition(shop, id, "ACTIVATE").code()).isEqualTo("INVALID_STATE_TRANSITION");
        assertThat(transition(shop, id, "RESTORE").status()).isEqualTo(422);
        assertThat(jdbc.sql("SELECT count(*) FROM audit_event WHERE action = 'catalog.product_status_changed' AND target_id = :t")
                .param("t", id).query(Integer.class).single()).isEqualTo(4);

        // An unused draft can be deleted; once its SKU has stock history it cannot.
        Response draft = createProduct(shop, "Plate", "4", "USD");
        String draftId = draft.body().get("productId").asString();
        assertThat(c.delete(shop.base() + "/products/" + draftId).status()).isEqualTo(204);
        assertThat(c.get(shop.base() + "/products/" + draftId).status()).isEqualTo(404);
        Response bowl = createProduct(shop, "Bowl", "4", "USD");
        assertThat(adjust(shop, firstSku(bowl), "INITIAL_STOCK", "5", null).status()).isEqualTo(201);
        assertThat(c.delete(shop.base() + "/products/" + bowl.body().get("productId").asString()).code()).isEqualTo("PRODUCT_HAS_HISTORY");
    }

    @Test
    void variableProductsGetOneSkuPerCombinationWithStoreUniqueNormalizedCodes() {
        Shop shop = shop("USD");
        HttpClientSession c = shop.seller().client();
        Response shirt = createVariable(shop, "Shirt", "10", "USD", java.util.LinkedHashMap.newLinkedHashMap(2));
        assertThat(shirt.status()).isEqualTo(201);
        String bare = shirt.body().get("productId").asString();
        assertThat(shirt.body().get("variants").size()).isZero();
        assertThat(addVariant(shop, bare, null, "M").status()).isEqualTo(422);

        Map<String, List<String>> attributes = new java.util.LinkedHashMap<>();
        attributes.put("Size", List.of("S", "M"));
        attributes.put("Color", List.of("Black", "White"));
        Response product = createVariable(shop, "Tee", "10", "USD", attributes);
        String id = product.body().get("productId").asString();
        Response first = addVariant(shop, id, " tee-s-black ", "S", "Black");
        assertThat(first.status()).isEqualTo(201);
        assertThat(first.body().get("skuCode").asString()).isEqualTo("TEE-S-BLACK");
        // Same combination twice, unknown values and a duplicate SKU code (normalized) are refused.
        assertThat(addVariant(shop, id, "OTHER", "s", "black").status()).isEqualTo(422);
        assertThat(addVariant(shop, id, "X1", "XL", "Black").status()).isEqualTo(422);
        assertThat(addVariant(shop, id, "Tee-S-Black", "M", "Black").code()).isEqualTo("SKU_DUPLICATE");
        assertThat(addVariant(shop, id, "bad code!", "M", "Black").status()).isEqualTo(422);
        Response second = addVariant(shop, id, null, "M", "White");
        assertThat(second.status()).isEqualTo(201);
        // The same SKU code is allowed in another store.
        Shop other = shop("USD");
        Map<String, List<String>> size = Map.of("Size", List.of("S"));
        String otherId = createVariable(other, "Tee", "10", "USD", size).body().get("productId").asString();
        assertThat(addVariant(other, otherId, "TEE-S-BLACK", "S").status()).isEqualTo(201);

        // Variant price overrides the base price; a value in use cannot be removed from the attribute.
        String variantId = second.body().get("variantId").asString();
        Response priced = c.send(HttpMethod.PATCH, shop.base() + "/products/" + id + "/variants/" + variantId,
                Map.of("price", money("12.00", "USD")), ifMatch(second.body().get("version").asLong()));
        assertThat(priced.body().get("price").get("amount").asString()).isEqualTo("12.00");
        Response current = c.get(shop.base() + "/products/" + id);
        Response shrink = c.send(HttpMethod.PATCH, shop.base() + "/products/" + id, Map.of("attributes", List.of(
                Map.of("name", text("Size"), "values", List.of(text("S"))), Map.of("name", text("Color"), "values", List.of(text("Black"), text("White"))))),
                ifMatch(current.body().get("version").asLong()));
        assertThat(shrink.status()).isEqualTo(422);
        // Activation needs an active SKU with a price; deactivating every SKU of an active product is refused.
        assertThat(transition(shop, id, "ACTIVATE").body().get("status").asString()).isEqualTo("ACTIVE");
        Response firstNow = c.get(shop.base() + "/products/" + id);
        for (var v : firstNow.body().get("variants")) {
            c.send(HttpMethod.PATCH, shop.base() + "/products/" + id + "/variants/" + v.get("variantId").asString(), Map.of("active", false),
                    ifMatch(v.get("version").asLong()));
        }
        long activeCount = 0;
        for (var v : c.get(shop.base() + "/products/" + id).body().get("variants")) {
            activeCount += v.get("active").asBoolean() ? 1 : 0;
        }
        assertThat(activeCount).isEqualTo(1);
    }

    @Test
    void skuCodesStayUniqueUnderConcurrentCreation() throws Exception {
        Shop shop = shop("USD");
        Map<String, List<String>> attributes = Map.of("Size", List.of("A", "B", "C", "D", "E", "F", "G", "H"));
        String id = createVariable(shop, "Race", "5", "USD", attributes).body().get("productId").asString();
        ExecutorService pool = Executors.newFixedThreadPool(8);
        List<Callable<Integer>> attempts = new ArrayList<>();
        for (String v : attributes.get("Size")) {
            attempts.add(() -> addVariant(shop, id, "RACE-1", v).status());
        }
        List<Integer> statuses = new ArrayList<>();
        for (Future<Integer> f : pool.invokeAll(attempts)) {
            statuses.add(f.get());
        }
        pool.shutdown();
        assertThat(statuses.stream().filter(s -> s == 201).count()).isEqualTo(1);
        assertThat(statuses.stream().filter(s -> s == 409).count()).isEqualTo(7);
        assertThat(inStore(shop, () -> jdbc.sql("SELECT count(*) FROM product_variant WHERE store_id = :s AND sku_code = 'RACE-1'")
                .param("s", shop.storeId()).query(Integer.class).single())).isEqualTo(1);
    }

    @Test
    void productAndVariantQuotasHoldUnderConcurrencyAndArchivedProductsDoNotCount() throws Exception {
        Admin admin = enrolledAdmin();
        Shop shop = shop("USD");
        limitOverride(shop, "PRODUCTS_PER_STORE", 3, admin.id());
        ExecutorService pool = Executors.newFixedThreadPool(6);
        List<Callable<Integer>> attempts = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            int n = i;
            attempts.add(() -> createProduct(shop, "P" + n, "1", "USD").status());
        }
        List<Integer> statuses = new ArrayList<>();
        for (Future<Integer> f : pool.invokeAll(attempts)) {
            statuses.add(f.get());
        }
        pool.shutdown();
        assertThat(statuses.stream().filter(s -> s == 201).count()).isEqualTo(3);
        assertThat(statuses.stream().filter(s -> s == 409).count()).isEqualTo(3);
        Response blocked = createProduct(shop, "P7", "1", "USD");
        assertThat(blocked.code()).isEqualTo("QUOTA_EXCEEDED");
        String first = shop.seller().client().get(shop.base() + "/products").body().get("items").get(0).get("productId").asString();
        transition(shop, first, "ARCHIVE");
        assertThat(createProduct(shop, "P8", "1", "USD").status()).isEqualTo(201);

        limitOverride(shop, "VARIANTS_PER_PRODUCT", 2, admin.id());
        Map<String, List<String>> size = Map.of("Size", List.of("S", "M", "L"));
        ownerExecute("UPDATE limit_override SET value = 10 WHERE seller_id = '" + shop.seller().id() + "' AND limit_key = 'PRODUCTS_PER_STORE'");
        String pid = createVariable(shop, "Sizes", "2", "USD", size).body().get("productId").asString();
        assertThat(addVariant(shop, pid, null, "S").status()).isEqualTo(201);
        assertThat(addVariant(shop, pid, null, "M").status()).isEqualTo(201);
        assertThat(addVariant(shop, pid, null, "L").code()).isEqualTo("QUOTA_EXCEEDED");
    }

    @Test
    void listingSearchesFiltersAndPagesStablyOnTheServer() {
        Shop shop = shop("USD");
        HttpClientSession c = shop.seller().client();
        for (int i = 0; i < 7; i++) {
            createProduct(shop, "Green tea " + i, String.valueOf(i + 1), "USD");
        }
        Response coffee = createProduct(shop, "Coffee beans", "9", "USD");
        transition(shop, coffee.body().get("productId").asString(), "ACTIVATE");

        Response search = c.get(shop.base() + "/products?q=TEA&limit=50");
        assertThat(search.body().get("items").size()).isEqualTo(7);
        Response sku = c.get(shop.base() + "/products?q=" + coffee.body().get("variants").get(0).get("skuCode").asString().toLowerCase());
        assertThat(sku.body().get("items").size()).isEqualTo(1);
        assertThat(c.get(shop.base() + "/products?status=ACTIVE").body().get("items").size()).isEqualTo(1);
        assertThat(c.get(shop.base() + "/products?availability=OUT_OF_STOCK&limit=100").body().get("items").size()).isEqualTo(8);
        assertThat(c.get(shop.base() + "/products?sort=SIDEWAYS").status()).isEqualTo(422);
        assertThat(c.get(shop.base() + "/products?q=%25").body().get("items").size()).isZero();

        Set<String> seen = new HashSet<>();
        String cursor = null;
        int pages = 0;
        do {
            Response page = c.get(shop.base() + "/products?sort=PRICE_ASC&limit=3" + (cursor == null ? "" : "&cursor=" + cursor));
            for (var item : page.body().get("items")) {
                assertThat(seen.add(item.get("productId").asString())).isTrue();
            }
            cursor = page.body().get("nextCursor") == null || page.body().get("nextCursor").isNull() ? null : page.body().get("nextCursor").asString();
            pages++;
        } while (cursor != null);
        assertThat(seen).hasSize(8);
        assertThat(pages).isEqualTo(3);
        assertThat(c.get(shop.base() + "/products?cursor=!!").status()).isEqualTo(400);
    }

    @Test
    void imagesAreReencodedResizedLimitedAndOnlyPublicWhileTheProductIsVisible() throws Exception {
        Admin admin = enrolledAdmin();
        Shop shop = shop("USD");
        HttpClientSession c = shop.seller().client();
        Response product = createProduct(shop, "Lamp", "20", "USD");
        String id = product.body().get("productId").asString();
        String images = shop.base() + "/products/" + id + "/images";
        Response big = c.multipart(images, Map.of("altTextEn", "A desk lamp"), "lamp.png", "image/png", png(2400, 1200));
        assertThat(big.status()).isEqualTo(201);
        assertThat(big.body().get("width").asInt()).isEqualTo(1600);
        assertThat(big.body().get("height").asInt()).isEqualTo(800);
        assertThat(big.body().get("position").asInt()).isZero();
        assertThat(c.multipart(images, Map.of(), "doc.png", "image/png", pdf()).code()).isEqualTo("UNSUPPORTED_MEDIA_TYPE");
        Response second = c.multipart(images, Map.of(), "b.png", "image/png", png(10, 10));
        assertThat(second.body().get("position").asInt()).isEqualTo(1);
        // Make the second image primary.
        String secondId = second.body().get("mediaId").asString();
        Response moved = c.patch(images + "/" + secondId, Map.of("position", 0));
        assertThat(moved.body().get("position").asInt()).isZero();

        limitOverride(shop, "IMAGES_PER_PRODUCT", 2, admin.id());
        assertThat(c.multipart(images, Map.of(), "c.png", "image/png", png(10, 10)).code()).isEqualTo("QUOTA_EXCEEDED");

        UUID display = platform(() -> jdbc.sql("SELECT display_object_id FROM product_media WHERE id = :m")
                .param("m", UUID.fromString(big.body().get("mediaId").asString())).query(UUID.class).single());
        UUID original = platform(() -> jdbc.sql("SELECT original_object_id FROM product_media WHERE id = :m")
                .param("m", UUID.fromString(big.body().get("mediaId").asString())).query(UUID.class).single());
        HttpClientSession anonymous = new HttpClientSession(mvc, null);
        // Draft store, draft product: nothing is public.
        assertThat(anonymous.get("/api/v1/public/media/" + display).status()).isEqualTo(404);
        ownerExecute("UPDATE store SET status = 'PUBLISHED', published_at = now() WHERE id = '" + shop.storeId() + "'");
        assertThat(anonymous.get("/api/v1/public/media/" + display).status()).isEqualTo(404);
        transition(shop, id, "ACTIVATE");
        assertThat(anonymous.get("/api/v1/public/media/" + display).status()).isEqualTo(200);
        // The private original is never public; hiding the product hides its images.
        assertThat(anonymous.get("/api/v1/public/media/" + original).status()).isEqualTo(404);
        transition(shop, id, "HIDE");
        assertThat(anonymous.get("/api/v1/public/media/" + display).status()).isEqualTo(404);
        // Another seller cannot touch the images.
        assertThat(shop("USD").seller().client().delete(images + "/" + secondId).status()).isEqualTo(404);
        assertThat(c.delete(images + "/" + secondId).status()).isEqualTo(204);
        assertThat(c.get(shop.base() + "/products/" + id).body().get("images").get(0).get("position").asInt()).isZero();
    }

    @Test
    void administratorsModerateWithAReasonAndSellersCannotLiftTheHold() {
        Admin admin = enrolledAdmin();
        Shop shop = shop("USD");
        String id = createProduct(shop, "Knife", "8", "USD").body().get("productId").asString();
        transition(shop, id, "ACTIVATE");
        String path = "/api/v1/admin/stores/" + shop.storeId() + "/products/" + id + "/moderation";
        assertThat(admin.client().send(HttpMethod.POST, path, Map.of("action", "HIDE", "reason", " "), idem()).status()).isEqualTo(422);
        Response hidden = admin.client().send(HttpMethod.POST, path, Map.of("action", "HIDE", "reason", "Prohibited item report"), idem());
        assertThat(hidden.status()).isEqualTo(200);
        assertThat(hidden.body().get("moderationHidden").asBoolean()).isTrue();
        assertThat(transition(shop, id, "UNHIDE").code()).isEqualTo("MODERATION_HOLD");
        assertThat(shop.seller().client().post(path, Map.of("action", "UNHIDE", "reason", "x")).status()).isIn(401, 403, 404);
        Response restored = admin.client().send(HttpMethod.POST, path, Map.of("action", "UNHIDE", "reason", "Reviewed"), idem());
        assertThat(restored.body().get("status").asString()).isEqualTo("ACTIVE");
        assertThat(jdbc.sql("SELECT count(*) FROM audit_event WHERE action = 'catalog.product_moderated' AND target_id = :t")
                .param("t", id).query(Integer.class).single()).isEqualTo(2);
    }

    @Test
    void anotherSellersCatalogIsIndistinguishableFromAMissingOneAndRlsHidesIt() throws Exception {
        Shop owner = shop("USD");
        Shop intruder = shop("USD");
        Response product = createProduct(owner, "Secret", "5", "USD");
        String id = product.body().get("productId").asString();
        String variant = firstSku(product);
        String base = owner.base();
        HttpClientSession c = intruder.seller().client();
        Response missing = c.get(intruder.base() + "/products/" + UUID.randomUUID());
        for (Response r : List.of(c.get(base + "/products"), c.get(base + "/products/" + id), c.get(base + "/inventory"),
                c.get(base + "/inventory/movements"), c.send(HttpMethod.PATCH, base + "/products/" + id, Map.of("name", text("x")), ifMatch(0)),
                c.post(base + "/products/" + id + "/status-transitions", Map.of("action", "ARCHIVE")), c.delete(base + "/products/" + id),
                c.send(HttpMethod.POST, base + "/inventory/adjustments", Map.of("skuId", variant, "type", "RESTOCK", "quantityDelta", "1",
                        "reasonNote", "x"), idem()))) {
            assertThat(r.status()).isEqualTo(404);
            assertThat(r.body().get("detail").asString()).isEqualTo(missing.body().get("detail").asString());
        }
        // Using another store's SKU id inside one's own store is also a miss.
        assertThat(adjust(intruder, variant, "RESTOCK", "1", "x").status()).isEqualTo(404);
        try (Connection conn = appConnection(); Statement s = conn.createStatement()) {
            s.execute("SET search_path = telecart");
            conn.setAutoCommit(false);
            for (String table : List.of("product", "product_variant", "inventory_balance", "category", "product_media")) {
                try (ResultSet rs = s.executeQuery("SELECT count(*) FROM " + table + " WHERE store_id = '" + owner.storeId() + "'")) {
                    rs.next();
                    assertThat(rs.getInt(1)).as(table).isZero();
                }
            }
            s.execute("SELECT set_config('app.store_id', '" + intruder.storeId() + "', true)");
            try (ResultSet rs = s.executeQuery("SELECT count(*) FROM product WHERE id = '" + id + "'")) {
                rs.next();
                assertThat(rs.getInt(1)).isZero();
            }
            conn.rollback();
        }
    }
}
