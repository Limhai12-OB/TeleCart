package com.telecart.catalog;

import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im3TestSupport;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.http.HttpMethod;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * IM3 performance probe (opt-in: -Dtelecart.perf=true). One synthetic store at the default product
 * limit: 500 products (300 simple, 200 with 5 variants = 1,300 SKUs, all stocked), measured through
 * the full HTTP stack (MockMvc, security, tenant context, RLS) on a Testcontainers PostgreSQL on the
 * developer machine. Reports median and p95; these are local indications, not production figures.
 */
@EnabledIfSystemProperty(named = "telecart.perf", matches = "true")
class CatalogPerformanceProbe extends Im3TestSupport {

    private static final int RUNS = 100;

    private static long[] measure(Supplier<Response> call) {
        for (int i = 0; i < 20; i++) {
            assertThat(call.get().status()).isLessThan(300);
        }
        long[] times = new long[RUNS];
        for (int i = 0; i < RUNS; i++) {
            long start = System.nanoTime();
            Response r = call.get();
            times[i] = System.nanoTime() - start;
            assertThat(r.status()).isLessThan(300);
        }
        java.util.Arrays.sort(times);
        return times;
    }

    private static String ms(long nanos) {
        return String.format(java.util.Locale.ROOT, "%.1f", nanos / 1_000_000.0);
    }

    @Test
    void catalogAndInventoryQueriesOnAFullStore() {
        Admin admin = enrolledAdmin();
        Shop shop = shop("USD");
        HttpClientSession c = shop.seller().client();
        long seedStart = System.nanoTime();
        List<String> skus = new ArrayList<>();
        for (int i = 0; i < 300; i++) {
            Response p = createProduct(shop, "Synthetic item " + i + (i % 7 == 0 ? " tea" : ""), (1 + i % 50) + ".50", "USD");
            skus.add(firstSku(p));
        }
        Map<String, List<String>> sizes = Map.of("Size", List.of("XS", "S", "M", "L", "XL"));
        for (int i = 0; i < 200; i++) {
            String id = createVariable(shop, "Synthetic shirt " + i, "12", "USD", sizes).body().get("productId").asString();
            for (String s : sizes.get("Size")) {
                skus.add(addVariant(shop, id, null, s).body().get("skuId").asString());
            }
        }
        for (int i = 0; i < skus.size(); i++) {
            adjust(shop, skus.get(i), "INITIAL_STOCK", String.valueOf(i % 20), null);
        }
        long seedMillis = (System.nanoTime() - seedStart) / 1_000_000;
        assertThat(admin).isNotNull();

        Map<String, long[]> results = new LinkedHashMap<>();
        results.put("listProducts (first page, 20)", measure(() -> c.get(shop.base() + "/products?limit=20")));
        results.put("listProducts search q=tea", measure(() -> c.get(shop.base() + "/products?q=tea&limit=20")));
        results.put("listProducts availability=LOW_STOCK", measure(() -> c.get(shop.base() + "/products?availability=LOW_STOCK&limit=20")));
        results.put("listProducts sort=PRICE_DESC", measure(() -> c.get(shop.base() + "/products?sort=PRICE_DESC&limit=20")));
        String productId = c.get(shop.base() + "/products?q=shirt&limit=1").body().get("items").get(0).get("productId").asString();
        results.put("getProduct (5 variants)", measure(() -> c.get(shop.base() + "/products/" + productId)));
        results.put("listInventory (first page, 25)", measure(() -> c.get(shop.base() + "/inventory?limit=25")));
        results.put("listInventory availability=OUT_OF_STOCK", measure(() -> c.get(shop.base() + "/inventory?availability=OUT_OF_STOCK")));
        results.put("createStockAdjustment (RESTOCK 1)", measure(() -> adjust(shop, skus.get(1), "RESTOCK", "1", "Probe")));
        results.put("listInventoryMovements (25)", measure(() -> c.get(shop.base() + "/inventory/movements?limit=25")));
        results.put("publication checklist", measure(() -> c.get(shop.base() + "/publication-checklist")));

        StringBuilder report = new StringBuilder("\nIM3 performance probe: 500 products, ")
                .append(skus.size()).append(" SKUs, seeded in ").append(seedMillis).append(" ms; ").append(RUNS)
                .append(" measured runs each\n| Operation | Median (ms) | p95 (ms) | Max (ms) |\n|---|---|---|---|\n");
        results.forEach((name, t) -> report.append("| ").append(name).append(" | ").append(ms(t[t.length / 2])).append(" | ")
                .append(ms(t[(int) Math.ceil(t.length * 0.95) - 1])).append(" | ").append(ms(t[t.length - 1])).append(" |\n"));
        System.out.println(report);
        // Query-plan review under the application role with the tenant context set (RLS applies).
        try (java.sql.Connection conn = appConnection(); java.sql.Statement st = conn.createStatement()) {
            st.execute("SET search_path = telecart");
            conn.setAutoCommit(false);
            st.execute("SELECT set_config('app.store_id', '" + shop.storeId() + "', true)");
            for (String sql : List.of(
                    "SELECT p.id FROM product p WHERE p.store_id = '" + shop.storeId() + "' AND p.status <> 'ARCHIVED' AND p.search_text LIKE '%tea%'",
                    "SELECT v.id FROM product_variant v JOIN product p ON p.store_id = v.store_id AND p.id = v.product_id "
                            + "JOIN inventory_balance b ON b.store_id = v.store_id AND b.variant_id = v.id WHERE v.store_id = '" + shop.storeId()
                            + "' AND p.status <> 'ARCHIVED' ORDER BY p.search_text, v.position, v.sku_code, v.id LIMIT 26",
                    "SELECT variant_id, on_hand FROM inventory_balance WHERE store_id = '" + shop.storeId() + "' AND variant_id = '" + skus.get(1)
                            + "' FOR UPDATE")) {
                StringBuilder plan = new StringBuilder("\nEXPLAIN ").append(sql.length() > 90 ? sql.substring(0, 90) + "…" : sql).append('\n');
                try (java.sql.ResultSet rs = st.executeQuery("EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) " + sql)) {
                    while (rs.next()) {
                        plan.append("  ").append(rs.getString(1)).append('\n');
                    }
                }
                System.out.println(plan);
            }
            conn.rollback();
        } catch (java.sql.SQLException e) {
            throw new IllegalStateException(e);
        }
        assertThat(c.send(HttpMethod.POST, shop.base() + "/products", Map.of("name", text("Over"), "basePrice", money("1", "USD")), idem()).code())
                .isEqualTo("QUOTA_EXCEEDED");
    }
}
