package com.telecart.catalog;

import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im3TestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * IM3 acceptance additions (PROMPT-009.1 Batch D/F): PATCH semantics (QA-D02 to QA-D04), category
 * rules, attribute limits, variant activation, image upload safety, request validation, CSRF and
 * sensitive-data exposure. Synthetic data only.
 */
class CatalogAcceptanceIntegrationTest extends Im3TestSupport {

    private static List<Map<String, Object>> values(String... v) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (String s : v) {
            out.add(text(s));
        }
        return out;
    }

    @Test
    void aVariantPriceOverrideCanBeRemovedAndTheSkuThenInheritsTheProductPrice() {
        Shop shop = shop("USD");
        HttpClientSession c = shop.seller().client();
        Map<String, List<String>> attrs = new LinkedHashMap<>();
        attrs.put("Size", List.of("S", "M"));
        attrs.put("Color", List.of("Black", "White"));
        String id = createVariable(shop, "Synthetic T-shirt", "10.00", "USD", attrs).body().get("productId").asString();
        Response v = addVariant(shop, id, "TEE-M-BLACK", "M", "Black");
        String vid = v.body().get("variantId").asString();
        Response priced = c.send(HttpMethod.PATCH, shop.base() + "/products/" + id + "/variants/" + vid, Map.of("price", money("12.00", "USD")),
                ifMatch(v.body().get("version").asLong()));
        assertThat(priced.body().get("price").get("amount").asString()).isEqualTo("12.00");
        // Absent price keeps the override (PATCH).
        Response kept = c.send(HttpMethod.PATCH, shop.base() + "/products/" + id + "/variants/" + vid, Map.of("active", true),
                ifMatch(priced.body().get("version").asLong()));
        assertThat(kept.body().get("price").get("amount").asString()).isEqualTo("12.00");
        // QA-D02: an explicit null removes the override.
        Map<String, Object> clear = new LinkedHashMap<>();
        clear.put("price", null);
        Response cleared = c.send(HttpMethod.PATCH, shop.base() + "/products/" + id + "/variants/" + vid, clear,
                ifMatch(kept.body().get("version").asLong()));
        assertThat(cleared.status()).isEqualTo(200);
        assertThat(cleared.body().has("price")).isFalse();
        // Deactivation and reactivation of a SKU.
        Response off = c.send(HttpMethod.PATCH, shop.base() + "/products/" + id + "/variants/" + vid, Map.of("active", false),
                ifMatch(cleared.body().get("version").asLong()));
        assertThat(off.body().get("active").asBoolean()).isFalse();
        // A product whose only SKU is inactive cannot be activated.
        assertThat(transition(shop, id, "ACTIVATE").status()).isEqualTo(422);
        Response on = c.send(HttpMethod.PATCH, shop.base() + "/products/" + id + "/variants/" + vid, Map.of("active", true),
                ifMatch(off.body().get("version").asLong()));
        assertThat(on.body().get("active").asBoolean()).isTrue();
        assertThat(transition(shop, id, "ACTIVATE").body().get("status").asString()).isEqualTo("ACTIVE");
    }

    @Test
    void theCategoryAndCostPriceOfAProductCanBeClearedAndCostPriceStaysPrivate() {
        Shop shop = shop("KHR");
        HttpClientSession c = shop.seller().client();
        String cat = c.post(shop.base() + "/categories", Map.of("name", text("Snacks"))).body().get("categoryId").asString();
        Response p = c.send(HttpMethod.POST, shop.base() + "/products", Map.of("name", text("Dried mango"), "basePrice", money("6000", "KHR"),
                "costPrice", money("3500", "KHR"), "categoryId", cat), idem());
        String id = p.body().get("productId").asString();
        assertThat(p.body().get("costPrice").get("amount").asString()).isEqualTo("3500");
        // QA-D03: explicit nulls clear the category and the cost price; absent fields are kept.
        Map<String, Object> clear = new LinkedHashMap<>();
        clear.put("categoryId", null);
        clear.put("costPrice", null);
        Response cleared = c.send(HttpMethod.PATCH, shop.base() + "/products/" + id, clear, ifMatch(p.body().get("version").asLong()));
        assertThat(cleared.status()).isEqualTo(200);
        assertThat(cleared.body().has("categoryId")).isFalse();
        assertThat(cleared.body().has("costPrice")).isFalse();
        assertThat(cleared.body().get("basePrice").get("amount").asString()).isEqualTo("6000");
        // The public store view never contains seller cost data (products are not public before IM4).
        Response withCost = c.send(HttpMethod.PATCH, shop.base() + "/products/" + id, Map.of("costPrice", money("3500", "KHR")),
                ifMatch(cleared.body().get("version").asLong()));
        transition(shop, id, "ACTIVATE");
        String slug = c.get(shop.base()).body().get("slug").asString();
        ownerExecute("UPDATE store SET status = 'PUBLISHED', published_at = now() WHERE id = '" + shop.storeId() + "'");
        Response publicStore = new HttpClientSession(mvc, null).get("/api/v1/public/stores/" + slug);
        assertThat(publicStore.status()).isEqualTo(200);
        assertThat(publicStore.body().toString()).doesNotContain("costPrice").doesNotContain("3500");
        assertThat(withCost.body().get("costPrice").get("amount").asString()).isEqualTo("3500");
    }

    @Test
    void categoryParentsAreValidatedAndRenamingKeepsTheParent() {
        Shop shop = shop("USD");
        Shop other = shop("USD");
        HttpClientSession c = shop.seller().client();
        Response top = c.post(shop.base() + "/categories", Map.of("name", Map.of("en", "Clothing", "km", "សម្លៀកបំពាក់")));
        String topId = top.body().get("categoryId").asString();
        assertThat(top.body().get("name").get("km").asString()).isEqualTo("សម្លៀកបំពាក់");
        Response sub = c.post(shop.base() + "/categories", Map.of("name", text("Shirts"), "parentId", topId));
        String subId = sub.body().get("categoryId").asString();
        String foreign = other.seller().client().post(other.base() + "/categories", Map.of("name", text("Foreign")))
                .body().get("categoryId").asString();
        assertThat(c.post(shop.base() + "/categories", Map.of("name", text("X"), "parentId", foreign)).status()).isEqualTo(422);
        assertThat(c.post(shop.base() + "/categories", Map.of("name", text("X"), "parentId", UUID.randomUUID().toString())).status())
                .isEqualTo(422);
        assertThat(c.post(shop.base() + "/categories", Map.of("name", Map.of())).status()).isEqualTo(422);
        assertThat(c.post(shop.base() + "/categories", Map.of("name", text("x".repeat(81)))).status()).isEqualTo(422);
        // Self-parent and a category with children becoming a subcategory are refused.
        assertThat(c.send(HttpMethod.PATCH, shop.base() + "/categories/" + subId, Map.of("parentId", subId),
                ifMatch(sub.body().get("version").asLong())).status()).isEqualTo(422);
        String top2 = c.post(shop.base() + "/categories", Map.of("name", text("Food"))).body().get("categoryId").asString();
        assertThat(c.send(HttpMethod.PATCH, shop.base() + "/categories/" + topId, Map.of("parentId", top2),
                ifMatch(top.body().get("version").asLong())).status()).isEqualTo(422);
        // QA-D04: renaming without parentId keeps the subcategory under its parent.
        Response renamed = c.send(HttpMethod.PATCH, shop.base() + "/categories/" + subId, Map.of("name", text("T-shirts")),
                ifMatch(sub.body().get("version").asLong()));
        assertThat(renamed.body().get("parentId").asString()).isEqualTo(topId);
        Map<String, Object> toTop = new LinkedHashMap<>();
        toTop.put("parentId", null);
        Response moved = c.send(HttpMethod.PATCH, shop.base() + "/categories/" + subId, toTop, ifMatch(renamed.body().get("version").asLong()));
        assertThat(moved.body().has("parentId")).isFalse();
        assertThat(moved.body().get("name").get("en").asString()).isEqualTo("T-shirts");
        // Product counts exclude archived products, but archived products still block deletion.
        String a = c.send(HttpMethod.POST, shop.base() + "/products", Map.of("name", text("A"), "basePrice", money("1", "USD"), "categoryId", top2),
                idem()).body().get("productId").asString();
        c.send(HttpMethod.POST, shop.base() + "/products", Map.of("name", text("B"), "basePrice", money("1", "USD"), "categoryId", top2), idem());
        transition(shop, a, "ARCHIVE");
        Response list = c.get(shop.base() + "/categories");
        for (var cat : list.body().get("items")) {
            if (cat.get("categoryId").asString().equals(top2)) {
                assertThat(cat.get("productCount").asInt()).isEqualTo(1);
            }
        }
        assertThat(c.delete(shop.base() + "/categories/" + top2).code()).isEqualTo("CATEGORY_NOT_EMPTY");
        String empty = c.post(shop.base() + "/categories", Map.of("name", text("Empty"))).body().get("categoryId").asString();
        assertThat(c.delete(shop.base() + "/categories/" + empty).status()).isEqualTo(204);
    }

    @Test
    void attributeAndValueLimitsAreEnforced() {
        Shop shop = shop("USD");
        HttpClientSession c = shop.seller().client();
        List<Map<String, Object>> six = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            six.add(Map.of("name", text("A" + i), "values", values("x")));
        }
        assertThat(c.send(HttpMethod.POST, shop.base() + "/products", Map.of("type", "VARIABLE", "name", text("P"), "basePrice", money("1", "USD"),
                "attributes", six), idem()).status()).isEqualTo(422);
        String[] many = new String[51];
        for (int i = 0; i < 51; i++) {
            many[i] = "v" + i;
        }
        assertThat(c.send(HttpMethod.POST, shop.base() + "/products", Map.of("type", "VARIABLE", "name", text("P"), "basePrice", money("1", "USD"),
                "attributes", List.of(Map.of("name", text("Size"), "values", values(many)))), idem()).status()).isEqualTo(422);
        assertThat(c.send(HttpMethod.POST, shop.base() + "/products", Map.of("type", "VARIABLE", "name", text("P"), "basePrice", money("1", "USD"),
                "attributes", List.of(Map.of("name", text("Size"), "values", values("S", "s")))), idem()).status()).isEqualTo(422);
        assertThat(c.send(HttpMethod.POST, shop.base() + "/products", Map.of("type", "SIMPLE", "name", text("P"), "basePrice", money("1", "USD"),
                "attributes", List.of(Map.of("name", text("Size"), "values", values("S")))), idem()).status()).isEqualTo(422);
        assertThat(c.send(HttpMethod.POST, shop.base() + "/products", Map.of("type", "BUNDLE", "name", text("P"), "basePrice", money("1", "USD")),
                idem()).status()).isEqualTo(422);
        // The type cannot change after creation.
        Response p = createProduct(shop, "Fixed", "1", "USD");
        assertThat(c.send(HttpMethod.PATCH, shop.base() + "/products/" + p.body().get("productId").asString(), Map.of("type", "VARIABLE"),
                ifMatch(p.body().get("version").asLong())).status()).isEqualTo(422);
    }

    @Test
    void uploadsAreValidatedAndStoredUnderRandomKeysNeverTheClientFileName() {
        Shop shop = shop("USD");
        HttpClientSession c = shop.seller().client();
        String id = createProduct(shop, "Vase", "9", "USD").body().get("productId").asString();
        String images = shop.base() + "/products/" + id + "/images";
        Response safe = c.multipart(images, Map.of(), "../../etc/passwd.png", "image/png", png(20, 20));
        assertThat(safe.status()).isEqualTo(201);
        assertThat(safe.body().toString()).doesNotContain("passwd").doesNotContain("..");
        List<String> keys = platform(() -> jdbc.sql("SELECT object_key FROM stored_object WHERE owner_id = :p").param("p", UUID.fromString(id))
                .query(String.class).list());
        assertThat(keys).hasSize(3).allMatch(k -> k.matches("^(public_media|private_media)/[0-9a-f]{2}/[0-9a-f]{64}$"));
        // Wrong content behind an image name and type, truncated images, oversized files.
        byte[] random = new byte[2048];
        new java.util.Random(7).nextBytes(random);
        assertThat(c.multipart(images, Map.of(), "photo.png", "image/png", random).code()).isEqualTo("UNSUPPORTED_MEDIA_TYPE");
        byte[] png = png(40, 40);
        assertThat(c.multipart(images, Map.of(), "cut.png", "image/png", java.util.Arrays.copyOf(png, 60)).status()).isEqualTo(422);
        byte[] big = java.util.Arrays.copyOf(png, 10 * 1024 * 1024 + 1);
        assertThat(c.multipart(images, Map.of(), "big.png", "image/png", big).code()).isEqualTo("PAYLOAD_TOO_LARGE");
        assertThat(c.multipart(images, Map.of(), "vector.svg", "image/svg+xml",
                "<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>".getBytes(java.nio.charset.StandardCharsets.UTF_8)).code())
                .isEqualTo("UNSUPPORTED_MEDIA_TYPE");
        // Only the one valid upload was stored.
        assertThat(c.get(shop.base() + "/products/" + id).body().get("images").size()).isEqualTo(1);
    }

    @Test
    void malformedIdentifiersAndBodiesAreClientErrorsAndWritesNeedTheCsrfToken() {
        Shop shop = shop("USD");
        HttpClientSession c = shop.seller().client();
        assertThat(c.get(shop.base() + "/products/not-a-uuid").status()).isEqualTo(400);
        assertThat(c.get("/api/v1/seller/stores/not-a-uuid/products").status()).isEqualTo(400);
        assertThat(c.get(shop.base() + "/products/" + UUID.randomUUID()).status()).isEqualTo(404);
        assertThat(c.get(shop.base() + "/products?limit=-5").status()).isEqualTo(200);
        assertThat(c.send(HttpMethod.POST, shop.base() + "/products", Map.of("name", "not localized", "basePrice", money("1", "USD")), idem())
                .status()).isIn(400, 422);
        assertThat(c.send(HttpMethod.POST, shop.base() + "/inventory/adjustments", Map.of("skuId", "x", "type", "RESTOCK", "quantityDelta", "1"),
                idem()).status()).isIn(400, 422);
        String token = c.csrf();
        try {
            c.csrf("wrong-token");
            Response refused = c.send(HttpMethod.POST, shop.base() + "/categories", Map.of("name", text("No CSRF")), Map.of());
            assertThat(refused.status()).isEqualTo(403);
        } finally {
            c.csrf(token);
        }
        assertThat(c.get(shop.base() + "/categories").body().get("items").toString()).doesNotContain("No CSRF");
        // No API exists to change or delete ledger entries.
        assertThat(c.send(HttpMethod.DELETE, shop.base() + "/inventory/movements/" + UUID.randomUUID(), null).status()).isIn(404, 405);
        assertThat(c.send(HttpMethod.PUT, shop.base() + "/inventory/movements/" + UUID.randomUUID(), Map.of("onHandDelta", "+9")).status())
                .isIn(404, 405);
        // Anonymous callers cannot reach the catalog.
        assertThat(new HttpClientSession(mvc, null).get(shop.base() + "/products").status()).isIn(401, 403);
    }
}
