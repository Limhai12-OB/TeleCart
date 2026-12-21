package com.telecart.catalog;

import com.telecart.platform.storage.BucketClass;
import com.telecart.platform.storage.StoredObjects;
import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im3TestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import tools.jackson.databind.JsonNode;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** PDV2-021 D-14 (quick product), D-15 (options in one step), D-17 (names in history), D-18 (photos in stock lists). */
class CatalogCompositesIntegrationTest extends Im3TestSupport {

    @Autowired
    StoredObjects storedObjects;

    private static Map<String, Object> setup(String sku, String value, String price, Integer stock) {
        Map<String, Object> v = new java.util.HashMap<>(Map.of("attributeValues", List.of(text(value)), "price", money(price, "USD")));
        if (sku != null) {
            v.put("skuCode", sku);
        }
        if (stock != null) {
            v.put("initialStock", stock);
        }
        return v;
    }

    private Response configure(Shop shop, String productId, long version, String key, List<Map<String, Object>> variants) {
        Map<String, Object> body = Map.of("attributes", List.of(Map.of("name", text("Size"), "values", List.of(text("S"), text("M"), text("L")))),
                "variants", variants);
        return shop.seller().client().send(HttpMethod.POST, shop.base() + "/products/" + productId + "/variant-configuration", body,
                Map.of("Idempotency-Key", key, "If-Match", "\"" + version + "\""));
    }

    private int count(Shop shop, String sql, String productId) {
        return inStore(shop, () -> jdbc.sql(sql).param("p", UUID.fromString(productId)).query(Integer.class).single());
    }

    private static final String VARIANTS = "SELECT count(*) FROM product_variant WHERE product_id = :p";
    private static final String MOVEMENTS = "SELECT count(*) FROM inventory_movement m JOIN product_variant v ON v.id = m.variant_id "
            + "WHERE v.product_id = :p";

    @Test
    void optionsPricesAndFirstStockAreSavedAllOrNothing() {
        Shop shop = shop("USD");
        Response product = createVariable(shop, "Shirt", "10", "USD", Map.of());
        String id = product.body().get("productId").asString();
        long version = product.body().get("version").asLong();

        // The second option repeats the first SKU code: nothing at all is saved.
        Response failed = configure(shop, id, version, UUID.randomUUID().toString(),
                List.of(setup("SHIRT-S", "S", "10", 5), setup("shirt-s", "M", "11", 3)));
        assertThat(failed.code()).isEqualTo("SKU_DUPLICATE");
        assertThat(count(shop, VARIANTS, id)).isZero();
        assertThat(count(shop, MOVEMENTS, id)).isZero();
        Response unchanged = shop.seller().client().get(shop.base() + "/products/" + id);
        assertThat(unchanged.body().get("version").asLong()).isEqualTo(version);
        assertThat(unchanged.body().get("attributes").size()).isZero();

        // Stock outside the allowed range is refused before anything is written.
        assertThat(configure(shop, id, version, UUID.randomUUID().toString(), List.of(setup(null, "S", "10", -1))).code()).isEqualTo("VALIDATION_FAILED");

        String key = UUID.randomUUID().toString();
        List<Map<String, Object>> good = List.of(setup("SHIRT-S", "S", "10", 5), setup(null, "M", "11.50", null));
        Response saved = configure(shop, id, version, key, good);
        assertThat(saved.status()).as(saved.body().toString()).isEqualTo(200);
        assertThat(saved.body().get("variants").size()).isEqualTo(2);
        assertThat(saved.body().get("attributes").get(0).get("values").size()).isEqualTo(3);
        assertThat(count(shop, MOVEMENTS, id)).isEqualTo(1); // only the option with stock moved, through the ledger
        Response replay = configure(shop, id, version, key, good);
        assertThat(replay.raw().getHeader("Idempotency-Replayed")).isEqualTo("true");
        assertThat(count(shop, VARIANTS, id)).isEqualTo(2);
        // The old version is stale now.
        assertThat(configure(shop, id, version, UUID.randomUUID().toString(), List.of(setup(null, "L", "10", 1))).code())
                .isEqualTo("VERSION_CONFLICT");

        // Another seller cannot configure this product.
        Shop other = shop("USD");
        Response foreign = other.seller().client().send(HttpMethod.POST, shop.base() + "/products/" + id + "/variant-configuration",
                Map.of("variants", List.of(setup(null, "L", "10", 1))), Map.of("Idempotency-Key", UUID.randomUUID().toString(), "If-Match", "\"1\""));
        assertThat(foreign.status()).isEqualTo(404);
    }

    @Test
    void theVariantQuotaAppliesToTheWholeChange() {
        Admin admin = enrolledAdmin();
        Shop shop = shop("USD");
        limitOverride(shop, "VARIANTS_PER_PRODUCT", 1, admin.id());
        Response product = createVariable(shop, "Hat", "10", "USD", Map.of());
        String id = product.body().get("productId").asString();
        Response over = configure(shop, id, product.body().get("version").asLong(), UUID.randomUUID().toString(),
                List.of(setup(null, "S", "10", 2), setup(null, "M", "10", 2)));
        assertThat(over.code()).isEqualTo("QUOTA_EXCEEDED");
        assertThat(count(shop, VARIANTS, id)).isZero();
        assertThat(count(shop, MOVEMENTS, id)).isZero();
    }

    @Test
    void twoChangesFromTheSameVersionCannotBothApply() throws Exception {
        Shop shop = shop("USD");
        Response product = createVariable(shop, "Cap", "10", "USD", Map.of());
        String id = product.body().get("productId").asString();
        long version = product.body().get("version").asLong();
        ExecutorService pool = Executors.newFixedThreadPool(2);
        List<Callable<Response>> both = List.of(
                () -> configure(shop, id, version, UUID.randomUUID().toString(), List.of(setup(null, "S", "10", 1))),
                () -> configure(shop, id, version, UUID.randomUUID().toString(), List.of(setup(null, "M", "10", 1))));
        List<Response> answers = new ArrayList<>();
        for (Future<Response> f : pool.invokeAll(both)) {
            answers.add(f.get());
        }
        pool.shutdown();
        assertThat(answers.stream().filter(r -> r.status() == 200).count()).isEqualTo(1);
        assertThat(count(shop, VARIANTS, id)).isEqualTo(1);
        assertThat(count(shop, MOVEMENTS, id)).isEqualTo(1);
    }

    private Response quick(Shop shop, String key, Map<String, Object> product, byte[] photo) {
        return shop.seller().client().multipart(shop.base() + "/quick-products", "photo", Map.of("product", json.writeValueAsString(product)),
                photo, Map.of("Idempotency-Key", key));
    }

    @Test
    void quickProductIsAddedToTheStoreOnlyWhenSellableAndOtherwiseKeptAsADraft() {
        Shop shop = shop("USD");
        String key = UUID.randomUUID().toString();
        Map<String, Object> full = Map.of("name", text("Basket"), "price", money("6", "USD"), "initialStock", 4, "intent", "ADD_TO_STORE");
        Response added = quick(shop, key, full, png(40, 40));
        assertThat(added.status()).as(added.body().toString()).isEqualTo(201);
        assertThat(added.body().get("outcome").asString()).isEqualTo("ADDED_TO_STORE");
        JsonNode p = added.body().get("product");
        assertThat(p.get("status").asString()).isEqualTo("ACTIVE");
        assertThat(p.get("availableQuantity").asInt()).isEqualTo(4);
        assertThat(p.get("images").size()).isEqualTo(1);
        String productId = p.get("productId").asString();
        assertThat(count(shop, MOVEMENTS, productId)).isEqualTo(1);
        // A lost answer: the same request with the same key returns the same product, nothing new is made.
        Response replay = quick(shop, key, full, png(40, 40));
        assertThat(replay.body().get("product").get("productId").asString()).isEqualTo(productId);
        assertThat(inStore(shop, () -> jdbc.sql("SELECT count(*) FROM product WHERE store_id = :s").param("s", shop.storeId())
                .query(Integer.class).single())).isEqualTo(1);
        // The same key with another photo is another request.
        assertThat(quick(shop, key, full, png(41, 41)).code()).isEqualTo("IDEMPOTENCY_KEY_REUSED");

        // A price of zero is accepted for a draft but is not sellable (FR-CAT-009): the product stays a draft and says why.
        Response noPrice = quick(shop, UUID.randomUUID().toString(),
                Map.of("name", text("Tray"), "price", money("0", "USD"), "intent", "ADD_TO_STORE"), null);
        assertThat(noPrice.body().get("outcome").asString()).isEqualTo("SAVED_AS_DRAFT");
        assertThat(noPrice.body().get("missing").toString()).contains("PRICE");
        assertThat(noPrice.body().get("product").get("status").asString()).isEqualTo("DRAFT");

        Response draft = quick(shop, UUID.randomUUID().toString(), Map.of("name", text("Bowl"), "price", money("3", "USD"), "intent", "DRAFT"),
                null);
        assertThat(draft.body().get("product").get("status").asString()).isEqualTo("DRAFT");
        assertThat(quick(shop, UUID.randomUUID().toString(), Map.of("name", text("Mug"), "price", money("1", "USD"), "intent", "PUBLISH"), null).code())
                .isEqualTo("VALIDATION_FAILED");
        assertThat(quick(shop, UUID.randomUUID().toString(), Map.of("name", text("Mug"), "intent", "DRAFT"), null).code()).isEqualTo("VALIDATION_FAILED");
        assertThat(shop.seller().client().multipart(shop.base() + "/quick-products", "photo", Map.of("product", "{}"), null, Map.of()).code())
                .isEqualTo("IDEMPOTENCY_KEY_REQUIRED");

        // Another seller's store looks missing.
        Shop other = shop("USD");
        assertThat(other.seller().client().multipart(shop.base() + "/quick-products", "photo",
                Map.of("product", json.writeValueAsString(full)), null, Map.of("Idempotency-Key", UUID.randomUUID().toString())).status())
                .isEqualTo(404);
    }

    @Test
    void aRefusedPhotoLeavesNoProductStockOrFile() throws Exception {
        Shop shop = shop("USD");
        long filesBefore = files();
        Response refused = quick(shop, UUID.randomUUID().toString(),
                Map.of("name", text("Lamp"), "price", money("6", "USD"), "initialStock", 2, "intent", "ADD_TO_STORE"), pdf());
        assertThat(refused.code()).isEqualTo("UNSUPPORTED_MEDIA_TYPE");
        assertThat(inStore(shop, () -> jdbc.sql("SELECT count(*) FROM product WHERE store_id = :s").param("s", shop.storeId())
                .query(Integer.class).single())).isZero();
        assertThat(inStore(shop, () -> jdbc.sql("SELECT count(*) FROM inventory_movement WHERE store_id = :s").param("s", shop.storeId())
                .query(Integer.class).single())).isZero();
        assertThat(files()).isEqualTo(filesBefore);
    }

    @Test
    void filesWrittenInATransactionThatRollsBackAreRemoved() throws Exception {
        Shop shop = shop("USD");
        long before = files();
        assertThatThrownBy(() -> inStore(shop, () -> {
            storedObjects.storeSanitized(shop.storeId(), BucketClass.PRIVATE_MEDIA, png(8, 8), "image/png", 8, 8, "PRODUCT_IMAGE", UUID.randomUUID());
            assertThat(uncheckedFiles()).isEqualTo(before + 1);
            throw new IllegalStateException("simulated failure after the file was written");
        })).isInstanceOf(IllegalStateException.class);
        assertThat(files()).isEqualTo(before);
    }

    private long uncheckedFiles() {
        try {
            return files();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private static long files() throws java.io.IOException {
        try (var walk = Files.walk(Path.of(TEST_STORAGE_ROOT))) {
            return walk.filter(Files::isRegularFile).count();
        }
    }

    @Test
    void stockListsShowAnOwnPhotoAndHistoryShowsCurrentNames() {
        Shop shop = shop("USD");
        HttpClientSession c = shop.seller().client();
        Response withPhoto = quick(shop, UUID.randomUUID().toString(),
                Map.of("name", text("Vase"), "price", money("9", "USD"), "initialStock", 2, "intent", "DRAFT"), png(30, 30));
        String productId = withPhoto.body().get("product").get("productId").asString();
        quick(shop, UUID.randomUUID().toString(), Map.of("name", text("Plate"), "price", money("2", "USD"), "initialStock", 1, "intent", "DRAFT"), null);

        Response list = c.get(shop.base() + "/inventory");
        JsonNode vase = null;
        JsonNode plate = null;
        for (JsonNode row : list.body().get("items")) {
            if (row.get("productName").get("en").asString().equals("Vase")) {
                vase = row;
            } else {
                plate = row;
            }
        }
        assertThat(vase).isNotNull();
        assertThat(plate).isNotNull();
        String thumb = vase.get("thumbnailUrl").asString();
        assertThat(thumb).startsWith("/api/v1/seller/stores/" + shop.storeId() + "/media/");
        assertThat(plate.has("thumbnailUrl")).isFalse();
        assertThat(c.get(thumb).status()).isEqualTo(200);
        // The address works only for the owner; a draft photo is never public.
        assertThat(shop("USD").seller().client().get(thumb).status()).isEqualTo(404);
        assertThat(new HttpClientSession(mvc, null).get(thumb).status()).isIn(401, 403);

        // History: the movement row is unchanged; names come from the product as it is now.
        long version = c.get(shop.base() + "/products/" + productId).body().get("version").asLong();
        c.send(HttpMethod.PATCH, shop.base() + "/products/" + productId, Map.of("name", text("Tall vase")), ifMatch(version));
        transition(shop, productId, "ARCHIVE");
        JsonNode movement = null;
        for (JsonNode m : c.get(shop.base() + "/inventory/movements").body().get("items")) {
            if (m.get("productId").asString().equals(productId)) {
                movement = m;
            }
        }
        assertThat(movement).isNotNull();
        assertThat(movement.get("productName").get("en").asString()).isEqualTo("Tall vase");
        assertThat(movement.get("productStatus").asString()).isEqualTo("ARCHIVED");
        assertThat(movement.get("type").asString()).isEqualTo("INITIAL_STOCK");
        assertThat(movement.get("onHandDelta").asString()).isEqualTo("+2");
    }
}
