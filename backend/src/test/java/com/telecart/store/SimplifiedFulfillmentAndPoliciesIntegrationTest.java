package com.telecart.store;

import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im3TestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * PROMPT-014B.1: three fulfillment methods (RD-O02), return preferences (RD-O07, RD-O08), platform-managed
 * policies with per-store acknowledgment (RD-O01) and the revised publication checklist.
 */
class SimplifiedFulfillmentAndPoliciesIntegrationTest extends Im3TestSupport {

    private static Response putFulfillment(HttpClientSession c, String base, long version, Map<String, Object> body) {
        return c.send(HttpMethod.PUT, base + "/fulfillment-settings", body, ifMatch(version));
    }

    private static Map<String, Object> methods(boolean pickup, boolean byApp, boolean byStore, String location) {
        Map<String, Object> body = new HashMap<>(Map.of("pickupEnabled", pickup, "deliveryByAppEnabled", byApp, "deliveryByStoreEnabled", byStore));
        if (location != null) {
            body.put("pickup", Map.of("enabled", pickup, "location", location));
        }
        return body;
    }

    private static String checklist(HttpClientSession c, String base) {
        return c.get(base + "/publication-checklist").body().get("items").toString();
    }

    @Test
    void eachFulfillmentMethodCanBeChosenAloneOrTogetherAndPersists() {
        Shop shop = shop("USD");
        HttpClientSession c = shop.seller().client();
        String base = shop.base();
        assertThat(checklist(c, base)).contains("\"code\":\"FULFILLMENT\",\"satisfied\":false}");

        Response app = putFulfillment(c, base, 0, methods(false, true, false, null));
        assertThat(app.status()).as(app.body().toString()).isEqualTo(200);
        assertThat(app.body().get("deliveryByAppEnabled").asBoolean()).isTrue();
        assertThat(app.body().get("deliveryByStoreEnabled").asBoolean()).isFalse();
        // Derived for older readers; no delivery zone or fee is needed any more (RD-O04).
        assertThat(app.body().get("deliveryEnabled").asBoolean()).isTrue();
        assertThat(checklist(c, base)).contains("\"code\":\"FULFILLMENT\",\"satisfied\":true}");

        Response store = putFulfillment(c, base, 1, methods(false, false, true, null));
        assertThat(store.body().get("deliveryByAppEnabled").asBoolean()).isFalse();
        assertThat(store.body().get("deliveryByStoreEnabled").asBoolean()).isTrue();

        // Pickup needs its location; with it, all three methods can be on together.
        Response noLocation = putFulfillment(c, base, 2, methods(true, true, true, null));
        assertThat(noLocation.status()).isEqualTo(422);
        assertThat(noLocation.body().toString()).contains("pickup.location");
        Response all = putFulfillment(c, base, 2, methods(true, true, true, "Synthetic market stall 7"));
        assertThat(all.status()).as(all.body().toString()).isEqualTo(200);

        // Reload: the settings are read back from the database.
        Response reloaded = c.get(base + "/fulfillment-settings");
        assertThat(reloaded.body().get("pickupEnabled").asBoolean()).isTrue();
        assertThat(reloaded.body().get("deliveryByAppEnabled").asBoolean()).isTrue();
        assertThat(reloaded.body().get("deliveryByStoreEnabled").asBoolean()).isTrue();
        assertThat(reloaded.body().get("pickup").get("location").asString()).isEqualTo("Synthetic market stall 7");
        assertThat(reloaded.raw().getHeader("ETag")).isEqualTo("\"3\"");

        // A draft store may switch every method off; publication then lists fulfillment as missing.
        Response none = putFulfillment(c, base, 3, methods(false, false, false, null));
        assertThat(none.status()).isEqualTo(200);
        assertThat(checklist(c, base)).contains("\"code\":\"FULFILLMENT\",\"satisfied\":false}");
        assertThat(c.get(base + "/publication-checklist").body().get("ready").asBoolean()).isFalse();
        assertThat(jdbc.sql("SELECT count(*) FROM audit_event WHERE action = 'store.fulfillment_updated' AND store_id = :s")
                .param("s", shop.storeId()).query(Integer.class).single()).isEqualTo(4);
    }

    @Test
    void olderClientsNeverTurnOnDeliveryByAppAndStoredZonesAreKept() {
        Shop shop = shop("USD");
        HttpClientSession c = shop.seller().client();
        String base = shop.base();
        Map<String, Object> zone = Map.of("zoneId", UUID.randomUUID().toString(), "name", Map.of("en", "Legacy zone"),
                "fee", Map.of("amount", "1.50", "currency", "USD"), "active", true);
        // deliveryEnabled alone means seller-managed delivery: delivery by store.
        Response legacy = putFulfillment(c, base, 0, Map.of("deliveryEnabled", true, "pickupEnabled", false, "zones", List.of(zone)));
        assertThat(legacy.status()).as(legacy.body().toString()).isEqualTo(200);
        assertThat(legacy.body().get("deliveryByStoreEnabled").asBoolean()).isTrue();
        assertThat(legacy.body().get("deliveryByAppEnabled").asBoolean()).isFalse();

        // The simplified screen leaves zones out: they stay stored, untouched.
        Response simplified = putFulfillment(c, base, 1, methods(false, true, false, null));
        assertThat(simplified.body().get("zones").size()).isEqualTo(1);
        assertThat(simplified.body().get("zones").get(0).get("fee").get("amount").asString()).isEqualTo("1.50");
        // An older client switching delivery on again keeps the seller's chosen method.
        Response again = putFulfillment(c, base, 2, Map.of("deliveryEnabled", true, "pickupEnabled", false));
        assertThat(again.body().get("deliveryByAppEnabled").asBoolean()).isTrue();
        assertThat(again.body().get("deliveryByStoreEnabled").asBoolean()).isFalse();
        Response off = putFulfillment(c, base, 3, Map.of("deliveryEnabled", false, "pickupEnabled", false));
        assertThat(off.body().get("deliveryByAppEnabled").asBoolean()).isFalse();
        assertThat(off.body().get("deliveryByStoreEnabled").asBoolean()).isFalse();
        assertThat(off.body().get("zones").size()).isEqualTo(1);
    }

    @Test
    void settingsAreIsolatedPerStoreAndAnotherSellerIsRefused() {
        Shop first = shop("USD");
        HttpClientSession c = first.seller().client();
        Response second = createStore(c, "Second Shop", uniqueSlug(), "USD");
        String secondBase = "/api/v1/seller/stores/" + second.body().get("storeId").asString();
        putFulfillment(c, first.base(), 0, methods(false, true, false, null));
        Response other = c.get(secondBase + "/fulfillment-settings");
        assertThat(other.body().get("deliveryByAppEnabled").asBoolean()).isFalse();
        assertThat(other.body().get("pickupEnabled").asBoolean()).isFalse();

        HttpClientSession stranger = sellerWithTelegram().client();
        assertThat(stranger.get(first.base() + "/fulfillment-settings").status()).isEqualTo(404);
        assertThat(putFulfillment(stranger, first.base(), 1, methods(false, false, true, null)).status()).isEqualTo(404);
        assertThat(stranger.get(first.base() + "/platform-policies").status()).isEqualTo(404);
        assertThat(stranger.post(first.base() + "/platform-policies/acknowledgment", Map.of("policyVersionIds",
                List.of(UUID.randomUUID().toString()))).status()).isEqualTo(404);
        assertThat(c.get(first.base() + "/fulfillment-settings").body().get("deliveryByAppEnabled").asBoolean()).isTrue();
    }

    @Test
    void cashOnDeliveryCountsForEitherDeliveryMethodAndCashOnPickupOnlyForPickup() {
        Shop shop = shop("USD");
        HttpClientSession c = shop.seller().client();
        String base = shop.base();
        long codVersion = 0;
        for (var m : c.get(base + "/payment-settings").body().get("methods")) {
            if ("CASH_ON_DELIVERY".equals(m.get("method").asString())) {
                codVersion = m.get("version").asLong();
            }
        }
        assertThat(c.send(HttpMethod.PUT, base + "/payment-settings/methods/CASH_ON_DELIVERY", Map.of("enabled", true), ifMatch(codVersion))
                .status()).isEqualTo(200);
        putFulfillment(c, base, 0, methods(true, false, false, "Synthetic stall"));
        assertThat(checklist(c, base)).contains("\"code\":\"PAYMENT_METHOD\",\"satisfied\":false}");
        putFulfillment(c, base, 1, methods(false, true, false, null));
        assertThat(checklist(c, base)).contains("\"code\":\"PAYMENT_METHOD\",\"satisfied\":true}");
        putFulfillment(c, base, 2, methods(false, false, true, null));
        assertThat(checklist(c, base)).contains("\"code\":\"PAYMENT_METHOD\",\"satisfied\":true}");
    }

    @Test
    void returnPreferencesAreVersionedAndLegacyVersionsStayReadable() {
        Shop shop = shop("USD");
        HttpClientSession c = shop.seller().client();
        String base = shop.base();
        // A version written before PROMPT-014B.1 (operator fixture through the migration owner).
        ownerExecute("INSERT INTO store_policy_version (id, store_id, version_number, return_window_days, return_conditions, "
                + "delivery_fee_refundable, delivery_fee_refund_treatment, effective_from, created_by) VALUES ('" + UUID.randomUUID() + "', '"
                + shop.storeId() + "', 1, 14, '{\"en\": \"Unused items\"}', 'NO', '{\"en\": \"Not refunded\"}', now(), '"
                + shop.seller().id() + "')");
        Response unknown = c.send(HttpMethod.POST, base + "/policies", Map.of("returnPreference", "NO_RETURNS"), idem());
        assertThat(unknown.status()).isEqualTo(422);
        assertThat(c.send(HttpMethod.POST, base + "/policies", Map.of("returnPreference", "RETURNS_7_DAYS", "returnWindowDays", 30), idem())
                .status()).isEqualTo(422);

        Response returns = c.send(HttpMethod.POST, base + "/policies", Map.of("returnPreference", "RETURNS_7_DAYS"), idem());
        assertThat(returns.status()).as(returns.body().toString()).isEqualTo(200);
        assertThat(returns.body().get("versionNumber").asInt()).isEqualTo(2);
        assertThat(returns.body().get("returnWindowDays").asInt()).isEqualTo(7);
        assertThat(returns.body().get("policyModel").asString()).isEqualTo("STANDARD");
        Response standard = c.send(HttpMethod.POST, base + "/policies", Map.of("returnPreference", "STANDARD_ONLY"), idem());
        assertThat(standard.body().get("returnWindowDays").asInt()).isZero();
        assertThat(standard.body().get("deliveryFeeRefundable").asString()).isEqualTo("CONDITIONAL");

        Response list = c.get(base + "/policies");
        assertThat(list.body().get("items").size()).isEqualTo(3);
        assertThat(list.body().get("items").get(0).get("returnPreference").asString()).isEqualTo("STANDARD_ONLY");
        assertThat(list.body().get("items").get(2).get("policyModel").asString()).isEqualTo("CUSTOM");
        assertThat(list.body().get("items").get(2).get("returnConditions").get("en").asString()).isEqualTo("Unused items");
        String audit = jdbc.sql("SELECT string_agg(CAST(details AS text), ' ') FROM audit_event WHERE action = 'store.policy_published' "
                + "AND store_id = :s").param("s", shop.storeId()).query(String.class).single();
        assertThat(audit).contains("RETURNS_7_DAYS").contains("STANDARD_ONLY");
    }

    @Test
    void platformPoliciesAreReadOnlyVersionedAndAcknowledgedPerStore() {
        Shop shop = shop("USD");
        HttpClientSession c = shop.seller().client();
        String base = shop.base();
        try {
            Response none = c.get(base + "/platform-policies");
            assertThat(none.body().get("status").asString()).isEqualTo("UNAVAILABLE");
            assertThat(none.body().get("allAcknowledged").asBoolean()).isFalse();
            assertThat(c.post(base + "/platform-policies/acknowledgment", Map.of("policyVersionIds", List.of(UUID.randomUUID().toString())))
                    .code()).isEqualTo("PLATFORM_POLICIES_UNAVAILABLE");

            publishSyntheticPlatformPolicies(1);
            Response v1 = c.get(base + "/platform-policies");
            assertThat(v1.body().get("items").size()).isEqualTo(3);
            // Synthetic text is labelled as test content and never shown as legally approved, even with the gate open.
            assertThat(v1.body().get("status").asString()).isEqualTo("TEST_CONTENT");
            ownerExecute("UPDATE platform_setting SET value = '{\"value\": true}' WHERE key = 'legal.disclosures_approved'");
            assertThat(c.get(base + "/platform-policies").body().get("status").asString()).isEqualTo("TEST_CONTENT");
            assertThat(checklist(c, base)).contains("\"code\":\"LEGAL_APPROVAL\",\"satisfied\":false,\"blockedBy\":\"OI-019\"");
            ownerExecute("UPDATE platform_setting SET value = '{\"value\": false}' WHERE key = 'legal.disclosures_approved'");

            // A partial or stale list is refused; the exact versions in force are accepted once.
            List<String> ids = new java.util.ArrayList<>();
            v1.body().get("items").forEach(i -> ids.add(i.get("policyVersionId").asString()));
            assertThat(c.post(base + "/platform-policies/acknowledgment", Map.of("policyVersionIds", ids.subList(0, 2))).code())
                    .isEqualTo("POLICY_VERSION_CHANGED");
            assertThat(c.post(base + "/platform-policies/acknowledgment", Map.of("policyVersionIds", List.of())).status()).isEqualTo(422);
            Response ack = c.post(base + "/platform-policies/acknowledgment", Map.of("policyVersionIds", ids));
            assertThat(ack.status()).as(ack.body().toString()).isEqualTo(200);
            assertThat(ack.body().get("allAcknowledged").asBoolean()).isTrue();
            assertThat(c.post(base + "/platform-policies/acknowledgment", Map.of("policyVersionIds", ids)).status()).isEqualTo(200);
            assertThat(jdbc.sql("SELECT count(*) FROM audit_event WHERE action = 'store.platform_policies_acknowledged' AND store_id = :s")
                    .param("s", shop.storeId()).query(Integer.class).single()).isEqualTo(1);
            assertThat(checklist(c, base)).contains("\"code\":\"PLATFORM_POLICIES\",\"satisfied\":true}");

            // Another store of the same seller has its own acknowledgment.
            String otherBase = "/api/v1/seller/stores/" + createStore(c, "Other Shop", uniqueSlug(), "USD").body().get("storeId").asString();
            assertThat(c.get(otherBase + "/platform-policies").body().get("allAcknowledged").asBoolean()).isFalse();

            // A new version needs a new acknowledgment; the earlier one stays recorded.
            publishSyntheticPlatformPolicies(2);
            Response v2 = c.get(base + "/platform-policies");
            assertThat(v2.body().get("allAcknowledged").asBoolean()).isFalse();
            assertThat(v2.body().get("items").get(0).get("versionNumber").asInt()).isEqualTo(2);
            assertThat(c.post(base + "/platform-policies/acknowledgment", Map.of("policyVersionIds", ids)).code())
                    .isEqualTo("POLICY_VERSION_CHANGED");
            assertThat(checklist(c, base)).contains("\"code\":\"PLATFORM_POLICIES\",\"satisfied\":false}");
            assertThat(acknowledgePlatformPolicies(c, base).body().get("allAcknowledged").asBoolean()).isTrue();
            assertThat(platform(() -> jdbc.sql("SELECT count(*) FROM store_policy_acknowledgment WHERE store_id = :s")
                    .param("s", shop.storeId()).query(Integer.class).single())).isEqualTo(6);

            // The application role cannot change platform legal content.
            assertThatThrownBy(() -> platform(() -> jdbc.sql("UPDATE platform_policy_version SET body = '{\"en\": \"x\", \"km\": \"x\"}'")
                    .update())).hasStackTraceContaining("permission denied");
            assertThatThrownBy(() -> platform(() -> jdbc.sql("DELETE FROM store_policy_acknowledgment").update()))
                    .hasStackTraceContaining("permission denied");

            // Customers can read the policies in force without signing in.
            Response open = new HttpClientSession(mvc, null).get("/api/v1/public/platform-policies");
            assertThat(open.status()).isEqualTo(200);
            assertThat(open.body().get("items").size()).isEqualTo(3);
            assertThat(open.body().get("items").get(0).has("acknowledged")).isFalse();
        } finally {
            ownerExecute("UPDATE platform_setting SET value = '{\"value\": false}' WHERE key = 'legal.disclosures_approved'");
            clearPlatformPolicies();
        }
    }

    @Test
    void disclosureSavesKeepEarlierSellerWrittenTextsUnlessReplaced() {
        Shop shop = shop("USD");
        HttpClientSession c = shop.seller().client();
        String base = shop.base();
        Response first = c.send(HttpMethod.PUT, base + "/disclosures", Map.of("publicSellerName", "Synthetic Seller", "privacyNotice",
                text("Earlier privacy text"), "terms", text("Earlier terms")), ifMatch(0));
        assertThat(first.status()).as(first.body().toString()).isEqualTo(200);
        Response simplified = c.send(HttpMethod.PUT, base + "/disclosures", Map.of("publicSellerName", "Synthetic Seller Two"), ifMatch(1));
        assertThat(simplified.status()).isEqualTo(200);
        assertThat(simplified.body().get("privacyNotice").get("en").asString()).isEqualTo("Earlier privacy text");
        assertThat(simplified.body().get("terms").get("en").asString()).isEqualTo("Earlier terms");
        assertThat(simplified.body().get("sections").toString()).doesNotContain("PRIVACY_NOTICE").doesNotContain("\"TERMS\"");
        assertThat(platform(() -> jdbc.sql("SELECT count(*) FROM store_disclosure_version WHERE store_id = :s").param("s", shop.storeId())
                .query(Integer.class).single())).isEqualTo(2);
    }
}
