package com.telecart.inventory;

import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im3TestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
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
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** FR-INV-001, -002, -009 to -019, INV-001 to INV-004 (IM3 inventory; reservations are synthetic fixtures). */
class InventoryIntegrationTest extends Im3TestSupport {

    private record Sku(Shop shop, String productId, String skuId) {
    }

    private Sku sku(String currency) {
        Shop shop = shop(currency);
        Response product = createProduct(shop, "Soap", "KHR".equals(currency) ? "4000" : "2", currency);
        return new Sku(shop, product.body().get("productId").asString(), firstSku(product));
    }

    private int movements(Sku sku) {
        return inStore(sku.shop(), () -> jdbc.sql("SELECT count(*) FROM inventory_movement WHERE store_id = :s AND variant_id = :v")
                .param("s", sku.shop().storeId()).param("v", UUID.fromString(sku.skuId())).query(Integer.class).single());
    }

    @Test
    void adjustmentsWriteTheLedgerAndNeverClampOrGoBelowZero() {
        Sku sku = sku("USD");
        Response initial = adjust(sku.shop(), sku.skuId(), "INITIAL_STOCK", "20", null);
        assertThat(initial.status()).isEqualTo(201);
        assertThat(initial.body().get("onHand").asInt()).isEqualTo(20);
        assertThat(initial.body().get("available").asInt()).isEqualTo(20);
        // Initial stock is recorded once; reasons are required for write-offs and corrections.
        assertThat(adjust(sku.shop(), sku.skuId(), "INITIAL_STOCK", "5", null).status()).isEqualTo(422);
        assertThat(adjust(sku.shop(), sku.skuId(), "RESTOCK", "5", null).status()).isEqualTo(422);
        assertThat(adjust(sku.shop(), sku.skuId(), "RESTOCK", "-5", "Supplier").status()).isEqualTo(422);
        assertThat(adjust(sku.shop(), sku.skuId(), "RESTOCK", "0", "Supplier").status()).isEqualTo(422);
        assertThat(adjust(sku.shop(), sku.skuId(), "RESTOCK", "1.5", "Supplier").status()).isEqualTo(422);
        assertThat(adjust(sku.shop(), sku.skuId(), "RESTOCK", "5", "Supplier delivery").body().get("onHand").asInt()).isEqualTo(25);
        assertThat(adjust(sku.shop(), sku.skuId(), "EXTERNAL_SALE", "2", null).body().get("onHand").asInt()).isEqualTo(23);
        assertThat(adjust(sku.shop(), sku.skuId(), "DAMAGED", "-3", "Water damage").body().get("onHand").asInt()).isEqualTo(20);
        assertThat(adjust(sku.shop(), sku.skuId(), "MANUAL_CORRECTION", "-1", "Count").body().get("onHand").asInt()).isEqualTo(19);
        // Removing more than exists is refused, not clamped.
        Response tooMuch = adjust(sku.shop(), sku.skuId(), "LOST", "20", "Missing");
        assertThat(tooMuch.code()).isEqualTo("ADJUSTMENT_BELOW_RESERVED");
        assertThat(sku.shop().seller().client().get(sku.shop().base() + "/inventory").body().get("items").get(0).get("onHand").asInt())
                .isEqualTo(19);
        assertThat(movements(sku)).isEqualTo(5);

        Response history = sku.shop().seller().client().get(sku.shop().base() + "/inventory/movements?skuId=" + sku.skuId());
        List<String> types = new ArrayList<>();
        history.body().get("items").forEach(m -> types.add(m.get("type").asString()));
        assertThat(types).containsExactly("MANUAL_CORRECTION", "DAMAGED", "EXTERNAL_SALE", "RESTOCK", "INITIAL_STOCK");
        assertThat(history.body().get("items").get(0).get("onHandAfter").asInt()).isEqualTo(19);
        assertThat(jdbc.sql("SELECT count(*) FROM audit_event WHERE action = 'inventory.stock_adjusted' AND store_id = :s")
                .param("s", sku.shop().storeId()).query(Integer.class).single()).isEqualTo(5);
    }

    @Test
    void adjustmentsCannotReduceOnHandBelowReservedQuantity() {
        Sku sku = sku("USD");
        adjust(sku.shop(), sku.skuId(), "INITIAL_STOCK", "3", null);
        // Synthetic reservation fixture (orders arrive in IM4): reserved 3 of on-hand 3.
        ownerExecute("UPDATE inventory_balance SET reserved = 3 WHERE variant_id = '" + sku.skuId() + "'");
        Response refused = adjust(sku.shop(), sku.skuId(), "MANUAL_CORRECTION", "-1", "Count");
        assertThat(refused.code()).isEqualTo("ADJUSTMENT_BELOW_RESERVED");
        assertThat(refused.body().get("detail").asString()).contains("reserved (3)");
        Response view = sku.shop().seller().client().get(sku.shop().base() + "/inventory");
        assertThat(view.body().get("items").get(0).get("available").asInt()).isZero();
        assertThat(view.body().get("items").get(0).get("availability").asString()).isEqualTo("OUT_OF_STOCK");
        assertThat(adjust(sku.shop(), sku.skuId(), "RESTOCK", "2", "Delivery").body().get("available").asInt()).isEqualTo(2);
    }

    @Test
    void theDatabaseRefusesNegativeStockAndLedgerChangesEvenForTheApplicationRole() throws Exception {
        Sku sku = sku("USD");
        adjust(sku.shop(), sku.skuId(), "INITIAL_STOCK", "2", null);
        try (Connection c = appConnection(); Statement s = c.createStatement()) {
            s.execute("SET search_path = telecart");
            c.setAutoCommit(false);
            s.execute("SELECT set_config('app.store_id', '" + sku.shop().storeId() + "', true)");
            assertThatThrownBy(() -> s.executeUpdate("UPDATE inventory_movement SET on_hand_delta = 100 WHERE variant_id = '" + sku.skuId() + "'"))
                    .isInstanceOf(SQLException.class).hasMessageContaining("permission denied");
            c.rollback();
            s.execute("SELECT set_config('app.store_id', '" + sku.shop().storeId() + "', true)");
            assertThatThrownBy(() -> s.executeUpdate("DELETE FROM inventory_movement WHERE variant_id = '" + sku.skuId() + "'"))
                    .isInstanceOf(SQLException.class).hasMessageContaining("permission denied");
            c.rollback();
            s.execute("SELECT set_config('app.store_id', '" + sku.shop().storeId() + "', true)");
            assertThatThrownBy(() -> s.executeUpdate("UPDATE inventory_balance SET on_hand = -1 WHERE variant_id = '" + sku.skuId() + "'"))
                    .isInstanceOf(SQLException.class).hasMessageContaining("ck_inventory_balance__on_hand");
            c.rollback();
            s.execute("SELECT set_config('app.store_id', '" + sku.shop().storeId() + "', true)");
            assertThatThrownBy(() -> s.executeUpdate("UPDATE inventory_balance SET reserved = 3 WHERE variant_id = '" + sku.skuId() + "'"))
                    .isInstanceOf(SQLException.class).hasMessageContaining("ck_inventory_balance__reserved");
            c.rollback();
        }
    }

    @Test
    void concurrentRemovalsNeverOversellAndEveryAcceptedChangeIsInTheLedger() throws Exception {
        Sku sku = sku("USD");
        adjust(sku.shop(), sku.skuId(), "INITIAL_STOCK", "10", null);
        ExecutorService pool = Executors.newFixedThreadPool(12);
        List<Callable<Integer>> attempts = new ArrayList<>();
        for (int i = 0; i < 24; i++) {
            attempts.add(() -> adjust(sku.shop(), sku.skuId(), "EXTERNAL_SALE", "1", null).status());
        }
        List<Integer> statuses = new ArrayList<>();
        for (Future<Integer> f : pool.invokeAll(attempts)) {
            statuses.add(f.get());
        }
        pool.shutdown();
        assertThat(statuses.stream().filter(s -> s == 201).count()).isEqualTo(10);
        assertThat(statuses.stream().filter(s -> s == 409).count()).isEqualTo(14);
        Map<String, Object> totals = inStore(sku.shop(), () -> jdbc.sql("""
                SELECT b.on_hand, (SELECT coalesce(sum(on_hand_delta), 0) FROM inventory_movement m WHERE m.store_id = b.store_id
                        AND m.variant_id = b.variant_id) AS ledger
                  FROM inventory_balance b WHERE b.store_id = :s AND b.variant_id = :v
                """).param("s", sku.shop().storeId()).param("v", UUID.fromString(sku.skuId())).query().singleRow());
        assertThat(((Number) totals.get("on_hand")).intValue()).isZero();
        assertThat(((Number) totals.get("ledger")).intValue()).isZero();
        assertThat(movements(sku)).isEqualTo(11);
    }

    @Test
    void bulkAdjustmentsAreAllOrNothingAndOpposingOrdersDoNotDeadlock() throws Exception {
        Shop shop = shop("USD");
        String a = firstSku(createProduct(shop, "A", "1", "USD"));
        String b = firstSku(createProduct(shop, "B", "1", "USD"));
        adjust(shop, a, "INITIAL_STOCK", "50", null);
        adjust(shop, b, "INITIAL_STOCK", "1", null);
        HttpClientSession c = shop.seller().client();
        Response failed = c.send(HttpMethod.POST, shop.base() + "/inventory/bulk-adjustments", Map.of("adjustments", List.of(
                Map.of("skuId", a, "type", "RESTOCK", "quantityDelta", "5", "reasonNote", "Delivery"),
                Map.of("skuId", b, "type", "LOST", "quantityDelta", "2", "reasonNote", "Lost"))), idem());
        assertThat(failed.code()).isEqualTo("ADJUSTMENT_BELOW_RESERVED");
        assertThat(c.get(shop.base() + "/inventory?q=" + "a").body().toString()).contains("\"onHand\":50");

        ExecutorService pool = Executors.newFixedThreadPool(8);
        List<Callable<Integer>> attempts = new ArrayList<>();
        for (int i = 0; i < 16; i++) {
            boolean forward = i % 2 == 0;
            String first = forward ? a : b;
            String second = forward ? b : a;
            attempts.add(() -> c.send(HttpMethod.POST, shop.base() + "/inventory/bulk-adjustments", Map.of("adjustments", List.of(
                    Map.of("skuId", first, "type", "RESTOCK", "quantityDelta", "1", "reasonNote", "Delivery"),
                    Map.of("skuId", second, "type", "RESTOCK", "quantityDelta", "1", "reasonNote", "Delivery"))), idem()).status());
        }
        List<Integer> statuses = new ArrayList<>();
        for (Future<Integer> f : pool.invokeAll(attempts)) {
            statuses.add(f.get());
        }
        pool.shutdown();
        assertThat(statuses).containsOnly(201);
        Response all = c.get(shop.base() + "/inventory");
        Map<String, Integer> onHand = new HashMap<>();
        all.body().get("items").forEach(i -> onHand.put(i.get("skuId").asString(), i.get("onHand").asInt()));
        assertThat(onHand.get(a)).isEqualTo(66);
        assertThat(onHand.get(b)).isEqualTo(17);
    }

    @Test
    void repeatedRequestsWithOneIdempotencyKeyApplyOnce() {
        Sku sku = sku("USD");
        HttpClientSession c = sku.shop().seller().client();
        Map<String, String> key = idem();
        Map<String, Object> body = Map.of("skuId", sku.skuId(), "type", "INITIAL_STOCK", "quantityDelta", "7");
        Response first = c.send(HttpMethod.POST, sku.shop().base() + "/inventory/adjustments", body, key);
        Response second = c.send(HttpMethod.POST, sku.shop().base() + "/inventory/adjustments", body, key);
        assertThat(first.status()).isEqualTo(201);
        assertThat(second.status()).isEqualTo(201);
        assertThat(second.body().get("onHand").asInt()).isEqualTo(7);
        assertThat(movements(sku)).isEqualTo(1);
        Response reused = c.send(HttpMethod.POST, sku.shop().base() + "/inventory/adjustments",
                Map.of("skuId", sku.skuId(), "type", "RESTOCK", "quantityDelta", "9", "reasonNote", "x"), key);
        assertThat(reused.code()).isEqualTo("IDEMPOTENCY_KEY_REUSED");
        assertThat(c.post(sku.shop().base() + "/inventory/adjustments", body).code()).isEqualTo("IDEMPOTENCY_KEY_REQUIRED");
        // A stale expected version is a conflict, not a silent overwrite.
        Response stale = c.send(HttpMethod.POST, sku.shop().base() + "/inventory/adjustments",
                Map.of("skuId", sku.skuId(), "type", "RESTOCK", "quantityDelta", "1", "reasonNote", "x", "expectedVersion", 0), idem());
        assertThat(stale.code()).isEqualTo("VERSION_CONFLICT");
    }

    @Test
    void lowStockUsesTheStoreDefaultOrTheSkuThresholdAndAlertsOncePerCrossing() {
        Sku sku = sku("USD");
        HttpClientSession c = sku.shop().seller().client();
        Response defaults = c.get(sku.shop().base() + "/inventory/low-stock-settings");
        assertThat(defaults.body().get("defaultThreshold").asInt()).isEqualTo(5);
        assertThat(defaults.body().get("quantityDisplay").asString()).isEqualTo("STATE");
        assertThat(defaults.body().get("soldOutDisplay").asString()).isEqualTo("SHOW");
        adjust(sku.shop(), sku.skuId(), "INITIAL_STOCK", "8", null);
        assertThat(adjust(sku.shop(), sku.skuId(), "EXTERNAL_SALE", "2", null).body().get("availability").asString()).isEqualTo("IN_STOCK");
        assertThat(adjust(sku.shop(), sku.skuId(), "EXTERNAL_SALE", "1", null).body().get("availability").asString()).isEqualTo("LOW_STOCK");
        adjust(sku.shop(), sku.skuId(), "EXTERNAL_SALE", "1", null);
        String count = "SELECT count(*) FROM outbox_event WHERE event_type = 'inventory.low_stock_reached' AND aggregate_id = :v";
        assertThat(platform(() -> jdbc.sql(count).param("v", UUID.fromString(sku.skuId())).query(Integer.class).single())).isEqualTo(1);
        adjust(sku.shop(), sku.skuId(), "RESTOCK", "10", "Delivery");
        adjust(sku.shop(), sku.skuId(), "EXTERNAL_SALE", "10", null);
        assertThat(platform(() -> jdbc.sql(count).param("v", UUID.fromString(sku.skuId())).query(Integer.class).single())).isEqualTo(2);

        Response updated = c.send(HttpMethod.PUT, sku.shop().base() + "/inventory/low-stock-settings", Map.of("defaultThreshold", 1,
                "perSku", List.of(Map.of("skuId", sku.skuId(), "threshold", 2)), "quantityDisplay", "EXACT", "soldOutDisplay", "HIDE"),
                ifMatch(0));
        assertThat(updated.status()).isEqualTo(200);
        assertThat(updated.body().get("perSku").get(0).get("threshold").asInt()).isEqualTo(2);
        Response row = c.get(sku.shop().base() + "/inventory");
        assertThat(row.body().get("items").get(0).get("effectiveThreshold").asInt()).isEqualTo(2);
        assertThat(c.send(HttpMethod.PUT, sku.shop().base() + "/inventory/low-stock-settings", Map.of("defaultThreshold", 3), ifMatch(0)).code())
                .isEqualTo("VERSION_CONFLICT");
        assertThat(c.send(HttpMethod.PUT, sku.shop().base() + "/inventory/low-stock-settings", Map.of("defaultThreshold", -1), ifMatch(1)).status())
                .isEqualTo(422);
        Response foreign = c.send(HttpMethod.PUT, sku.shop().base() + "/inventory/low-stock-settings", Map.of("defaultThreshold", 3,
                "perSku", List.of(Map.of("skuId", sku("USD").skuId(), "threshold", 1))), ifMatch(1));
        assertThat(foreign.status()).isEqualTo(422);
    }

    @Test
    void inventoryListFiltersByAvailability() {
        Shop shop = shop("KHR");
        String a = firstSku(createProduct(shop, "Rice", "4000", "KHR"));
        String b = firstSku(createProduct(shop, "Salt", "1000", "KHR"));
        String d = firstSku(createProduct(shop, "Fish sauce", "5000", "KHR"));
        adjust(shop, a, "INITIAL_STOCK", "100", null);
        adjust(shop, b, "INITIAL_STOCK", "3", null);
        assertThat(d).isNotBlank();
        HttpClientSession c = shop.seller().client();
        assertThat(c.get(shop.base() + "/inventory?availability=IN_STOCK").body().get("items").size()).isEqualTo(1);
        assertThat(c.get(shop.base() + "/inventory?availability=LOW_STOCK").body().get("items").get(0).get("skuId").asString()).isEqualTo(b);
        assertThat(c.get(shop.base() + "/inventory?availability=OUT_OF_STOCK").body().get("items").get(0).get("skuId").asString()).isEqualTo(d);
        assertThat(c.get(shop.base() + "/inventory?q=fish").body().get("items").size()).isEqualTo(1);
        assertThat(c.get(shop.base() + "/inventory?availability=MAYBE").status()).isEqualTo(422);
    }
}
