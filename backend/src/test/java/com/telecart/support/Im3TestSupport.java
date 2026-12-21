package com.telecart.support;

import com.telecart.support.HttpClientSession.Response;
import org.springframework.http.HttpMethod;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** IM3 fixtures: synthetic stores, products, SKUs and stock adjustments made through the API. */
public abstract class Im3TestSupport extends Im2TestSupport {

    public record Shop(Seller seller, UUID storeId, String base) {
    }

    protected Shop shop(String currency) {
        Seller seller = sellerWithTelegram();
        Response created = createStore(seller.client(), "Synthetic Shop", uniqueSlug(), currency);
        if (created.status() != 201) {
            throw new IllegalStateException("store: " + created.status() + " " + created.body());
        }
        UUID store = UUID.fromString(created.body().get("storeId").asString());
        return new Shop(seller, store, "/api/v1/seller/stores/" + store);
    }

    protected static Map<String, String> idem() {
        return Map.of("Idempotency-Key", UUID.randomUUID().toString());
    }

    protected static Map<String, String> ifMatch(long version) {
        return Map.of("If-Match", "\"" + version + "\"");
    }

    protected static Map<String, Object> text(String en) {
        return Map.of("en", en);
    }

    protected static Map<String, Object> money(String amount, String currency) {
        return Map.of("amount", amount, "currency", currency);
    }

    protected Response createProduct(Shop shop, String name, String price, String currency) {
        return shop.seller().client().send(HttpMethod.POST, shop.base() + "/products",
                Map.of("type", "SIMPLE", "name", text(name), "basePrice", money(price, currency)), idem());
    }

    protected Response createVariable(Shop shop, String name, String price, String currency, Map<String, List<String>> attributes) {
        List<Map<String, Object>> attrs = attributes.entrySet().stream().map(e -> {
            Map<String, Object> a = new HashMap<>();
            a.put("name", text(e.getKey()));
            a.put("values", e.getValue().stream().map(Im3TestSupport::text).toList());
            return a;
        }).toList();
        return shop.seller().client().send(HttpMethod.POST, shop.base() + "/products",
                Map.of("type", "VARIABLE", "name", text(name), "basePrice", money(price, currency), "attributes", attrs), idem());
    }

    protected Response addVariant(Shop shop, String productId, String sku, String... values) {
        Map<String, Object> body = new HashMap<>();
        if (sku != null) {
            body.put("skuCode", sku);
        }
        body.put("attributeValues", java.util.Arrays.stream(values).map(Im3TestSupport::text).toList());
        return shop.seller().client().send(HttpMethod.POST, shop.base() + "/products/" + productId + "/variants", body, idem());
    }

    protected Response transition(Shop shop, String productId, String action) {
        return shop.seller().client().post(shop.base() + "/products/" + productId + "/status-transitions", Map.of("action", action));
    }

    protected Response adjust(Shop shop, String skuId, String type, String delta, String reason) {
        Map<String, Object> body = new HashMap<>(Map.of("skuId", skuId, "type", type, "quantityDelta", delta));
        if (reason != null) {
            body.put("reasonNote", reason);
        }
        return shop.seller().client().send(HttpMethod.POST, shop.base() + "/inventory/adjustments", body, idem());
    }

    protected static String firstSku(Response product) {
        return product.body().get("variants").get(0).get("skuId").asString();
    }

    /** Operator fixture: a per-store limit override, as the migration owner (no API grants IM3 limits). */
    protected void limitOverride(Shop shop, String key, int value, UUID adminId) {
        ownerExecute("INSERT INTO limit_override (id, seller_id, store_id, limit_key, value, reason, granted_by) VALUES ('"
                + UUID.randomUUID() + "', '" + shop.seller().id() + "', '" + shop.storeId() + "', '" + key + "', " + value
                + ", 'synthetic test limit', '" + adminId + "')");
    }

    protected <T> T inStore(Shop shop, java.util.function.Supplier<T> work) {
        return tenants.inStore(shop.seller().id(), shop.storeId(), work);
    }
}
