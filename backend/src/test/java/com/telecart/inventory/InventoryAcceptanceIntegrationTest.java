package com.telecart.inventory;

import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im3TestSupport;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * IM3 inventory acceptance additions (PROMPT-009.1 Batch D): the owner's T-shirt scenario with a
 * threshold of 5 (including M / Black at 3 = low stock), boundaries 0, 1, 5 and 6, ledger details
 * (types, deltas, balances, reasons, actor, time, order), failed adjustments without ledger rows
 * and inventory search.
 */
class InventoryAcceptanceIntegrationTest extends Im3TestSupport {

    private record Tee(Shop shop, String productId, Map<String, String> skus) {
    }

    private Tee tee() {
        Shop shop = shop("USD");
        Map<String, List<String>> attrs = new LinkedHashMap<>();
        attrs.put("Size", List.of("XS", "S", "M"));
        attrs.put("Color", List.of("Black", "White"));
        String id = createVariable(shop, "Synthetic cotton T-shirt", "12.50", "USD", attrs).body().get("productId").asString();
        Map<String, String> skus = new LinkedHashMap<>();
        for (String[] combo : new String[][]{{"XS", "Black"}, {"S", "Black"}, {"S", "White"}, {"M", "Black"}}) {
            String code = "TEE-" + combo[0] + "-" + combo[1].toUpperCase();
            skus.put(combo[0] + " / " + combo[1], addVariant(shop, id, code, combo[0], combo[1]).body().get("skuId").asString());
        }
        return new Tee(shop, id, skus);
    }

    private Map<String, String> states(Shop shop) {
        Map<String, String> out = new HashMap<>();
        shop.seller().client().get(shop.base() + "/inventory?limit=100").body().get("items")
                .forEach(i -> out.put(i.get("skuId").asString(), i.get("availability").asString() + ":" + i.get("available").asInt()));
        return out;
    }

    @Test
    void theOwnersTshirtScenarioWithThresholdFive() {
        Tee tee = tee();
        Map<String, Integer> stock = Map.of("XS / Black", 0, "S / Black", 15, "S / White", 8, "M / Black", 3);
        stock.forEach((name, qty) -> {
            if (qty > 0) {
                assertThat(adjust(tee.shop(), tee.skus().get(name), "INITIAL_STOCK", String.valueOf(qty), null).status()).isEqualTo(201);
            }
        });
        Map<String, String> states = states(tee.shop());
        assertThat(states.get(tee.skus().get("XS / Black"))).isEqualTo("OUT_OF_STOCK:0");
        assertThat(states.get(tee.skus().get("S / Black"))).isEqualTo("IN_STOCK:15");
        assertThat(states.get(tee.skus().get("S / White"))).isEqualTo("IN_STOCK:8");
        assertThat(states.get(tee.skus().get("M / Black"))).isEqualTo("LOW_STOCK:3");
        // Each SKU keeps its own stock: changing one leaves the others untouched.
        adjust(tee.shop(), tee.skus().get("S / Black"), "EXTERNAL_SALE", "2", null);
        Map<String, String> after = states(tee.shop());
        assertThat(after.get(tee.skus().get("S / Black"))).isEqualTo("IN_STOCK:13");
        assertThat(after.get(tee.skus().get("S / White"))).isEqualTo("IN_STOCK:8");
        // The product reports the sum of active SKUs and the low-stock state.
        Response product = tee.shop().seller().client().get(tee.shop().base() + "/products/" + tee.productId());
        assertThat(product.body().get("availableQuantity").asInt()).isEqualTo(24);
        assertThat(product.body().get("availability").asString()).isEqualTo("LOW_STOCK");
    }

    @Test
    void thresholdBoundariesZeroOneFiveAndSix() {
        Shop shop = shop("USD");
        Map<Integer, String> expected = Map.of(0, "OUT_OF_STOCK", 1, "LOW_STOCK", 5, "LOW_STOCK", 6, "IN_STOCK");
        Map<Integer, String> skus = new HashMap<>();
        for (int qty : List.of(0, 1, 5, 6)) {
            String sku = firstSku(createProduct(shop, "Boundary " + qty, "1", "USD"));
            if (qty > 0) {
                adjust(shop, sku, "INITIAL_STOCK", String.valueOf(qty), null);
            }
            skus.put(qty, sku);
        }
        Map<String, String> states = states(shop);
        expected.forEach((qty, state) -> assertThat(states.get(skus.get(qty))).as("available " + qty).isEqualTo(state + ":" + qty));
        HttpClientSession c = shop.seller().client();
        assertThat(c.get(shop.base() + "/inventory?availability=LOW_STOCK").body().get("items").size()).isEqualTo(2);
        assertThat(c.get(shop.base() + "/inventory?availability=OUT_OF_STOCK").body().get("items").size()).isEqualTo(1);
        assertThat(c.get(shop.base() + "/inventory?availability=IN_STOCK").body().get("items").size()).isEqualTo(1);
    }

    @Test
    void theLedgerRecordsTypeDeltaBalanceReasonActorAndTimeNewestFirstAndFailuresLeaveNoEntry() {
        Shop shop = shop("USD");
        String sku = firstSku(createProduct(shop, "Ledger tea", "2", "USD"));
        // Linux clocks have nanoseconds; PostgreSQL stores microseconds. Fix such a time on every platform.
        clock.set(clock.instant().truncatedTo(ChronoUnit.MICROS).plusNanos(400));
        Instant before = clock.instant().truncatedTo(ChronoUnit.MICROS);
        adjust(shop, sku, "INITIAL_STOCK", "10", null);
        clock.advance(java.time.Duration.ofSeconds(5));
        adjust(shop, sku, "RESTOCK", "4", "Supplier delivery 18 Dec");
        clock.advance(java.time.Duration.ofSeconds(5));
        adjust(shop, sku, "DAMAGED", "1", "Torn packaging");
        clock.advance(java.time.Duration.ofSeconds(5));
        adjust(shop, sku, "MANUAL_CORRECTION", "-2", "Count");
        // Refused adjustments add nothing to the ledger.
        assertThat(adjust(shop, sku, "LOST", "50", "Missing").code()).isEqualTo("ADJUSTMENT_BELOW_RESERVED");
        assertThat(adjust(shop, sku, "RESTOCK", "3", null).status()).isEqualTo(422);
        assertThat(adjust(shop, sku, "RESTOCK", "abc", "x").status()).isEqualTo(422);

        Response history = shop.seller().client().get(shop.base() + "/inventory/movements?skuId=" + sku);
        var items = history.body().get("items");
        assertThat(items.size()).isEqualTo(4);
        String[][] expected = {
                {"MANUAL_CORRECTION", "-2", "11", "Count"},
                {"DAMAGED", "-1", "13", "Torn packaging"},
                {"RESTOCK", "+4", "14", "Supplier delivery 18 Dec"},
                {"INITIAL_STOCK", "+10", "10", null}};
        Instant previous = Instant.MAX;
        for (int i = 0; i < 4; i++) {
            var m = items.get(i);
            assertThat(m.get("type").asString()).isEqualTo(expected[i][0]);
            assertThat(m.get("onHandDelta").asString()).isEqualTo(expected[i][1]);
            assertThat(m.get("onHandAfter").asInt()).isEqualTo(Integer.parseInt(expected[i][2]));
            if (expected[i][3] == null) {
                assertThat(m.has("reason")).isFalse();
            } else {
                assertThat(m.get("reason").asString()).isEqualTo(expected[i][3]);
            }
            assertThat(m.get("actorType").asString()).isEqualTo("SELLER");
            Instant at = Instant.parse(m.get("occurredAt").asString());
            assertThat(at).isAfterOrEqualTo(before).isBeforeOrEqualTo(previous);
            previous = at;
        }
        List<UUID> actors = platform(() -> jdbc.sql("SELECT DISTINCT actor_id FROM inventory_movement WHERE variant_id = :v")
                .param("v", UUID.fromString(sku)).query(UUID.class).list());
        assertThat(actors).containsExactly(shop.seller().id());
        // Ledger sum equals the balance.
        assertThat(shop.seller().client().get(shop.base() + "/inventory?q=ledger").body().get("items").get(0).get("onHand").asInt())
                .isEqualTo(11);
    }

    @Test
    void inventorySearchesByProductNameAndSkuAndReportsEmptyResults() {
        Tee tee = tee();
        String other = firstSku(createProduct(tee.shop(), "Palm sugar", "3", "USD"));
        HttpClientSession c = tee.shop().seller().client();
        assertThat(c.get(tee.shop().base() + "/inventory?q=cotton").body().get("items").size()).isEqualTo(4);
        var bySku = c.get(tee.shop().base() + "/inventory?q=tee-m-black").body().get("items");
        assertThat(bySku.size()).isEqualTo(1);
        assertThat(bySku.get(0).get("skuId").asString()).isEqualTo(tee.skus().get("M / Black"));
        assertThat(c.get(tee.shop().base() + "/inventory?q=PALM").body().get("items").get(0).get("skuId").asString()).isEqualTo(other);
        assertThat(c.get(tee.shop().base() + "/inventory?q=no-such-thing").body().get("items").size()).isZero();
        assertThat(c.get(tee.shop().base() + "/inventory?q=%25").body().get("items").size()).isZero();
        assertThat(c.get(tee.shop().base() + "/inventory?productId=" + tee.productId()).body().get("items").size()).isEqualTo(4);
        // A search never reaches another store's SKUs.
        Tee foreign = tee();
        assertThat(c.get(tee.shop().base() + "/inventory?q=cotton").body().get("items").toString())
                .doesNotContain(foreign.skus().get("S / Black"));
    }
}
