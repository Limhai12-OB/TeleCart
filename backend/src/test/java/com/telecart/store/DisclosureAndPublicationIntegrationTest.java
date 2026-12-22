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

/** RD-K03, RD-K04, FR-STORE-009 (business profile, disclosures, ACTIVE_PRODUCT and the legal gate). */
class DisclosureAndPublicationIntegrationTest extends Im3TestSupport {

    private static Map<String, Object> profile(String type, String legalName, String registration) {
        Map<String, Object> body = new HashMap<>(Map.of("sellerType", type, "legalName", legalName));
        if (registration != null) {
            body.put("registrationNumber", registration);
        }
        return body;
    }

    @Test
    void theBusinessProfileIsPrivateVersionedAndAuditedWithoutItsValues() {
        Seller seller = sellerWithTelegram();
        HttpClientSession c = seller.client();
        Response empty = c.get("/api/v1/seller/business-profile");
        assertThat(empty.status()).isEqualTo(200);
        assertThat(empty.body().get("complete").asBoolean()).isFalse();
        assertThat(empty.body().get("telegramVerified").asBoolean()).isTrue();
        assertThat(empty.body().get("registrationRequired").asBoolean()).isFalse();
        assertThat(c.send(HttpMethod.PUT, "/api/v1/seller/business-profile", profile("COMPANY", "Synthetic Co", null), ifMatch(0)).status())
                .isEqualTo(422);
        assertThat(c.put("/api/v1/seller/business-profile", profile("INDIVIDUAL", "Test Person", null)).code()).isEqualTo("PRECONDITION_REQUIRED");
        Response saved = c.send(HttpMethod.PUT, "/api/v1/seller/business-profile", profile("INDIVIDUAL", "Test Person", null), ifMatch(0));
        assertThat(saved.status()).isEqualTo(200);
        assertThat(saved.body().get("complete").asBoolean()).isTrue();
        Response business = c.send(HttpMethod.PUT, "/api/v1/seller/business-profile", profile("BUSINESS", "Synthetic Trading", "REG-0001"),
                ifMatch(1));
        assertThat(business.body().get("version").asLong()).isEqualTo(2);
        assertThat(c.send(HttpMethod.PUT, "/api/v1/seller/business-profile", profile("BUSINESS", "Stale", null), ifMatch(1)).code())
                .isEqualTo("VERSION_CONFLICT");
        assertThat(platform(() -> jdbc.sql("SELECT count(*) FROM seller_business_profile_history WHERE seller_id = :s").param("s", seller.id())
                .query(Integer.class).single())).isEqualTo(2);
        String details = jdbc.sql("SELECT string_agg(CAST(details AS text), ' ') FROM audit_event WHERE action = 'seller.business_profile_saved' "
                + "AND actor_id = :s").param("s", seller.id()).query(String.class).single();
        assertThat(details).doesNotContain("Synthetic Trading").doesNotContain("REG-0001").contains("registrationNumber");
        // Another seller never sees this profile.
        assertThat(sellerWithTelegram().client().get("/api/v1/seller/business-profile").body().toString()).doesNotContain("Synthetic Trading");
    }

    @Test
    void conditionalRegistrationIsEnforcedOnlyWhenThePolicyGateIsOn() {
        Seller seller = sellerWithTelegram();
        HttpClientSession c = seller.client();
        try {
            ownerExecute("UPDATE platform_setting SET value = '{\"value\": true}' WHERE key = 'business.registration_required'");
            Response missing = c.send(HttpMethod.PUT, "/api/v1/seller/business-profile", profile("BUSINESS", "Synthetic Trading", null), ifMatch(0));
            assertThat(missing.status()).isEqualTo(422);
            assertThat(missing.body().toString()).contains("registrationNumber");
            // Individuals are never asked for a company registration.
            assertThat(c.send(HttpMethod.PUT, "/api/v1/seller/business-profile", profile("INDIVIDUAL", "Test Person", null), ifMatch(0)).status())
                    .isEqualTo(200);
        } finally {
            ownerExecute("UPDATE platform_setting SET value = '{\"value\": false}' WHERE key = 'business.registration_required'");
        }
    }

    @Test
    void publicationNeedsAnEligibleActiveProductCompleteDisclosuresAndTheSeparateLegalApproval() {
        Admin admin = enrolledAdmin();
        Seller seller = approvedSeller(admin);
        HttpClientSession c = seller.client();
        String slug = uniqueSlug();
        Response created = createStore(c, "Ready Shop", slug, "USD");
        UUID storeId = UUID.fromString(created.body().get("storeId").asString());
        Shop shop = new Shop(seller, storeId, "/api/v1/seller/stores/" + storeId);
        String base = shop.base();

        // Everything except catalog, disclosures and legal approval.
        Response store = c.get(base);
        c.send(HttpMethod.PATCH, base, Map.of("contact", Map.of("telegramUsername", "synthetic_shop_support")),
                ifMatch(store.body().get("version").asLong()));
        Response fulfillment = c.send(HttpMethod.PUT, base + "/fulfillment-settings", Map.of("deliveryEnabled", false, "pickupEnabled", true,
                "pickup", Map.of("enabled", true, "location", "Synthetic pickup point")), ifMatch(0));
        assertThat(fulfillment.status()).as(fulfillment.body().toString()).isEqualTo(200);
        long cashVersion = 0;
        for (var m : c.get(base + "/payment-settings").body().get("methods")) {
            if ("CASH_ON_PICKUP".equals(m.get("method").asString())) {
                cashVersion = m.get("version").asLong();
            }
        }
        Response cash = c.send(HttpMethod.PUT, base + "/payment-settings/methods/CASH_ON_PICKUP", Map.of("enabled", true), ifMatch(cashVersion));
        assertThat(cash.status()).as(cash.body().toString()).isEqualTo(200);
        Response policy = c.send(HttpMethod.POST, base + "/policies", Map.of("returnPreference", "RETURNS_7_DAYS"), idem());
        assertThat(policy.status()).as(policy.body().toString()).isEqualTo(200);

        String items = c.get(base + "/publication-checklist").body().get("items").toString();
        assertThat(items).contains("\"code\":\"ACTIVE_PRODUCT\",\"satisfied\":false}").contains("\"code\":\"DISCLOSURES\",\"satisfied\":false}");

        // A draft or zero-priced product does not count; an active priced one does (no stock requirement).
        Response product = createProduct(shop, "Basket", "6", "USD");
        String productId = product.body().get("productId").asString();
        assertThat(c.get(base + "/publication-checklist").body().get("items").toString()).contains("\"code\":\"ACTIVE_PRODUCT\",\"satisfied\":false}");
        transition(shop, productId, "ACTIVATE");
        assertThat(c.get(base + "/publication-checklist").body().get("items").toString()).contains("\"code\":\"ACTIVE_PRODUCT\",\"satisfied\":true}");
        // Another store's active product never satisfies this store.
        Shop other = shop("USD");
        String otherProduct = createProduct(other, "Elsewhere", "3", "USD").body().get("productId").asString();
        transition(other, otherProduct, "ACTIVATE");

        Response disclosures = c.get(base + "/disclosures");
        assertThat(disclosures.body().get("legalStatus").asString()).isEqualTo("INCOMPLETE");
        assertThat(disclosures.body().get("sections").toString()).contains("\"code\":\"BUSINESS_REGISTRATION\",\"state\":\"NOT_APPLICABLE\"");
        c.send(HttpMethod.PUT, "/api/v1/seller/business-profile", profile("INDIVIDUAL", "Test Person", null), ifMatch(0));
        // RD-O01: the seller no longer writes a privacy notice or terms; only seller-specific information is saved.
        Map<String, Object> body = new HashMap<>(Map.of("publicSellerName", "Ready Shop"));
        body.put("legalApproved", true);
        Response saved = c.send(HttpMethod.PUT, base + "/disclosures", body, ifMatch(0));
        assertThat(saved.status()).isIn(200, 400);
        if (saved.status() == 400) {
            // Unknown properties are refused outright: no seller-side legal approval toggle exists.
            body.remove("legalApproved");
            saved = c.send(HttpMethod.PUT, base + "/disclosures", body, ifMatch(0));
        }
        // Without TeleCart's policies the disclosures stay incomplete and the checklist names the open issue.
        assertThat(saved.body().get("complete").asBoolean()).isFalse();
        assertThat(saved.body().get("sections").toString()).contains("\"code\":\"PLATFORM_POLICIES\",\"state\":\"INCOMPLETE\"");
        assertThat(c.get(base + "/publication-checklist").body().get("items").toString())
                .contains("\"code\":\"PLATFORM_POLICIES\",\"satisfied\":false,\"blockedBy\":\"OI-019\"");
        assertThat(saved.body().toString()).doesNotContain("Test Person");

        try {
            publishPlatformPolicies(1, false);
            Response acknowledged = acknowledgePlatformPolicies(c, base);
            assertThat(acknowledged.status()).as(acknowledged.body().toString()).isEqualTo(200);
            Response complete = c.get(base + "/disclosures");
            assertThat(complete.body().get("complete").asBoolean()).as(complete.body().toString()).isTrue();
            assertThat(complete.body().get("legalStatus").asString()).isEqualTo("PENDING_LEGAL_APPROVAL");

            Response checklist = c.get(base + "/publication-checklist");
            assertThat(checklist.body().get("items").toString()).contains("\"code\":\"DISCLOSURES\",\"satisfied\":true}")
                    .contains("\"code\":\"PLATFORM_POLICIES\",\"satisfied\":true}")
                    .contains("\"code\":\"LEGAL_APPROVAL\",\"satisfied\":false,\"blockedBy\":\"OI-019\"");
            assertThat(checklist.body().get("ready").asBoolean()).isFalse();
            assertThat(c.post(base + "/publication", null).code()).isEqualTo("PUBLICATION_REQUIREMENTS_UNMET");

            // Operator mechanism only (migration owner), standing in for a recorded legal decision.
            ownerExecute("UPDATE platform_setting SET value = '{\"value\": true}' WHERE key = 'legal.disclosures_approved'");
            // FR-AUTH-023 (BD Q5): an unconfirmed recovery email still blocks publication, also through a direct API call.
            Response noEmail = c.get(base + "/publication-checklist");
            assertThat(noEmail.body().get("items").toString()).contains("\"code\":\"RECOVERY_EMAIL\",\"satisfied\":false}");
            assertThat(noEmail.body().get("ready").asBoolean()).isFalse();
            Response refused = c.post(base + "/publication", null);
            assertThat(refused.code()).isEqualTo("PUBLICATION_REQUIREMENTS_UNMET");
            assertThat(refused.body().toString()).contains("RECOVERY_EMAIL");
            assertThat(c.get(base).body().get("status").asString()).isEqualTo("DRAFT");
            verifyRecoveryEmail(c, shop.seller().id());
            Response ready = c.get(base + "/publication-checklist");
            assertThat(ready.body().get("ready").asBoolean()).as(ready.body().toString()).isTrue();
            // Archiving the only product removes eligibility again.
            transition(shop, productId, "ARCHIVE");
            assertThat(c.post(base + "/publication", null).code()).isEqualTo("PUBLICATION_REQUIREMENTS_UNMET");
            String second = createProduct(shop, "Tray", "7", "USD").body().get("productId").asString();
            transition(shop, second, "ACTIVATE");
            Response published = c.post(base + "/publication", null);
            assertThat(published.status()).as(published.body().toString()).isEqualTo(200);
            assertThat(published.body().get("status").asString()).isEqualTo("PUBLISHED");
            // Resuming and reinstating need the confirmed recovery email too (BD Q5). Fixture: the confirmation is withdrawn.
            ownerExecute("UPDATE seller_account SET recovery_email_verified_at = NULL WHERE id = '" + shop.seller().id() + "'");
            assertThat(c.send(HttpMethod.POST, base + "/pause", Map.of("reasonCode", "HOLIDAY"), Map.of()).status()).isEqualTo(200);
            Response resume = c.post(base + "/resumption", null);
            assertThat(resume.code()).isEqualTo("PUBLICATION_REQUIREMENTS_UNMET");
            assertThat(resume.body().toString()).contains("RECOVERY_EMAIL");
            ownerExecute("UPDATE store SET status = 'SUSPENDED' WHERE id = '" + shop.storeId() + "'");
            Response reinstate = admin.client().send(HttpMethod.POST, "/api/v1/admin/stores/" + shop.storeId() + "/lifecycle-transitions",
                    Map.of("action", "REINSTATE", "reason", "Cleared"), Map.of("Idempotency-Key", UUID.randomUUID().toString()));
            assertThat(reinstate.code()).isEqualTo("PUBLICATION_REQUIREMENTS_UNMET");
            assertThat(reinstate.body().toString()).contains("RECOVERY_EMAIL");
        } finally {
            ownerExecute("UPDATE platform_setting SET value = '{\"value\": false}' WHERE key = 'legal.disclosures_approved'");
            clearPlatformPolicies();
        }
        assertThat(List.of(c.get(base + "/disclosures").status())).containsExactly(200);
        assertThat(other.seller().client().get(base + "/disclosures").status()).isEqualTo(404);
    }
}
