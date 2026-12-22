package com.telecart.store;

import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im2TestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.Statement;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

/** FR-STORE-001 to FR-STORE-009, FR-STORE-020, SM-02, KPI-010 (IM2 stores and tenant isolation). */
class StoreManagementIntegrationTest extends Im2TestSupport {

    private static int count(Statement s, String sql) throws java.sql.SQLException {
        try (ResultSet rs = s.executeQuery(sql)) {
            rs.next();
            return rs.getInt(1);
        }
    }

    private UUID storeId(Response created) {
        return UUID.fromString(created.body().get("storeId").asString());
    }

    @Test
    void unverifiedSellersCreateDraftStoresWithIdempotencyAndSlugRules() {
        Seller seller = sellerWithTelegram();
        String slug = uniqueSlug();
        String key = UUID.randomUUID().toString();
        Map<String, String> body = Map.of("name", "Sok's Shop", "slug", slug, "primaryCurrency", "KHR");
        Response created = seller.client().send(HttpMethod.POST, "/api/v1/seller/stores", body, Map.of("Idempotency-Key", key));
        assertThat(created.status()).isEqualTo(201);
        assertThat(created.body().get("status").asString()).isEqualTo("DRAFT");
        assertThat(created.body().get("telegramLink").asString()).isEqualTo("https://t.me/telecart_test_bot?startapp=" + slug);
        Response replay = seller.client().send(HttpMethod.POST, "/api/v1/seller/stores", body, Map.of("Idempotency-Key", key));
        assertThat(replay.body().get("storeId").asString()).isEqualTo(created.body().get("storeId").asString());
        assertThat(jdbc.sql("SELECT count(*) FROM audit_event WHERE action = 'store.created' AND actor_id = :s").param("s", seller.id())
                .query(Integer.class).single()).isEqualTo(1);

        assertThat(createStore(seller.client(), "Other", slug, "USD").code()).isEqualTo("SLUG_UNAVAILABLE");
        assertThat(createStore(seller.client(), "Other", "admin", "USD").status()).isEqualTo(422);
        assertThat(createStore(seller.client(), "Other", "Bad Slug!", "USD").status()).isEqualTo(422);
        assertThat(createStore(seller.client(), "Other", uniqueSlug(), "EUR").status()).isEqualTo(422);
        assertThat(seller.client().post("/api/v1/seller/stores", body).code()).isEqualTo("IDEMPOTENCY_KEY_REQUIRED");
    }

    @Test
    void theStoreQuotaHoldsUnderConcurrencyAndOverridesAreAuditedButClosedStoresDoNotCount() throws Exception {
        Seller seller = sellerWithTelegram();
        ExecutorService pool = Executors.newFixedThreadPool(6);
        List<Callable<Integer>> attempts = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            attempts.add(() -> createStore(seller.client(), "Store", uniqueSlug(), "USD").status());
        }
        List<Integer> statuses = new ArrayList<>();
        for (Future<Integer> f : pool.invokeAll(attempts)) {
            statuses.add(f.get());
        }
        pool.shutdown();
        assertThat(statuses.stream().filter(s -> s == 201).count()).isEqualTo(3);
        assertThat(statuses.stream().filter(s -> s == 409).count()).isEqualTo(3);
        Response quota = seller.client().get("/api/v1/seller/quotas");
        assertThat(quota.body().get("stores").get("counted").asInt()).isEqualTo(3);
        assertThat(quota.body().get("stores").get("limit").asInt()).isEqualTo(3);

        // Closing a draft frees a slot (closed stores do not count).
        Response stores = seller.client().get("/api/v1/seller/stores");
        String first = stores.body().get("items").get(0).get("storeId").asString();
        String firstSlug = stores.body().get("items").get(0).get("slug").asString();
        seller.client().post("/api/v1/seller/auth/reauthentication", Map.of("password", STRONG_PASSWORD));
        Response closed = seller.client().send(HttpMethod.POST, "/api/v1/seller/stores/" + first + "/closure",
                Map.of("confirmStoreSlug", firstSlug, "acknowledged", true), Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(closed.status()).isEqualTo(200);
        assertThat(closed.body().get("status").asString()).isEqualTo("CLOSED");
        // The closed store's slug is never reused.
        assertThat(createStore(seller.client(), "Reuse", firstSlug, "USD").code()).isEqualTo("SLUG_UNAVAILABLE");
        assertThat(createStore(seller.client(), "Fourth", uniqueSlug(), "USD").status()).isEqualTo(201);
        assertThat(createStore(seller.client(), "Fifth", uniqueSlug(), "USD").code()).isEqualTo("QUOTA_EXCEEDED");

        Admin admin = enrolledAdmin();
        Response granted = admin.client().send(HttpMethod.POST, "/api/v1/admin/sellers/" + seller.id() + "/limit-overrides",
                Map.of("limit", "STORES_PER_SELLER", "value", 4, "reason", "Pilot seller with four brands"),
                Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(granted.status()).isEqualTo(200);
        assertThat(seller.client().get("/api/v1/seller/quotas").body().get("stores").get("overrideApplied").asBoolean()).isTrue();
        assertThat(createStore(seller.client(), "Fifth", uniqueSlug(), "USD").status()).isEqualTo(201);
        assertThat(jdbc.sql("SELECT count(*) FROM audit_event WHERE action = 'admin.limit_override_granted' AND target_id = :t")
                .param("t", seller.id().toString()).query(Integer.class).single()).isEqualTo(1);
    }

    @Test
    void anotherSellersStoreIsIndistinguishableFromAMissingOne() {
        Seller owner = sellerWithTelegram();
        Seller intruder = sellerWithTelegram();
        Response created = createStore(owner.client(), "Owner Store", uniqueSlug(), "USD");
        UUID store = storeId(created);
        String base = "/api/v1/seller/stores/" + store;
        Response missing = intruder.client().get("/api/v1/seller/stores/" + UUID.randomUUID());
        for (Response r : List.of(intruder.client().get(base), intruder.client().get(base + "/payment-settings"),
                intruder.client().get(base + "/fulfillment-settings"), intruder.client().get(base + "/policies"),
                intruder.client().get(base + "/publication-checklist"),
                intruder.client().send(HttpMethod.PATCH, base, Map.of("name", "Hijacked"), Map.of("If-Match", "\"0\"")),
                intruder.client().put(base + "/slug", Map.of("slug", uniqueSlug())),
                intruder.client().post(base + "/pause", Map.of("reasonCode", "X")))) {
            assertThat(r.status()).isEqualTo(404);
            assertThat(r.body().get("detail").asString()).isEqualTo(missing.body().get("detail").asString());
        }
        assertThat(intruder.client().get("/api/v1/seller/stores").body().get("items").toString()).doesNotContain(store.toString());
        assertThat(owner.client().get(base).body().get("name").asString()).isEqualTo("Owner Store");
    }

    @Test
    void rowLevelSecurityHidesOtherTenantsFromTheApplicationRole() throws Exception {
        Seller a = sellerWithTelegram();
        Seller b = sellerWithTelegram();
        UUID storeA = storeId(createStore(a.client(), "A", uniqueSlug(), "USD"));
        UUID storeB = storeId(createStore(b.client(), "B", uniqueSlug(), "USD"));
        try (Connection c = appConnection(); Statement s = c.createStatement()) {
            s.execute("SET search_path = telecart");
            c.setAutoCommit(false);
            // No context: nothing is visible.
            assertThat(count(s, "SELECT count(*) FROM store WHERE id IN ('" + storeA + "','" + storeB + "')")).isZero();
            // Tenant A sees only A.
            s.execute("SELECT set_config('app.store_id', '" + storeA + "', true)");
            assertThat(count(s, "SELECT count(*) FROM store WHERE id IN ('" + storeA + "','" + storeB + "')")).isEqualTo(1);
            assertThat(count(s, "SELECT count(*) FROM store_slug_history WHERE store_id = '" + storeB + "'")).isZero();
            // Writing into another tenant is refused by WITH CHECK.
            boolean refused = false;
            try {
                s.execute("INSERT INTO delivery_zone (id, store_id, name, fee_amount, currency) VALUES (gen_random_uuid(), '"
                        + storeB + "', '{\"en\":\"x\"}', 1, 'USD')");
            } catch (java.sql.SQLException e) {
                refused = e.getMessage().contains("row-level security");
            }
            assertThat(refused).isTrue();
            c.rollback();
            // Seller scope sees only the seller's own stores.
            s.execute("SELECT set_config('app.seller_id', '" + b.id() + "', true)");
            assertThat(count(s, "SELECT count(*) FROM store WHERE id IN ('" + storeA + "','" + storeB + "')")).isEqualTo(1);
            c.rollback();
        }
        // Pooled connections reused by many requests carry no tenant context afterwards (transaction-local settings).
        for (int i = 0; i < 25; i++) {
            assertThat(jdbc.sql("SELECT count(*) FROM store").query(Integer.class).single()).isZero();
            assertThat(jdbc.sql("SELECT coalesce(current_setting('app.store_id', true), '')").query(String.class).single()).isEmpty();
        }
    }

    @Test
    void slugChangesRedirectForNinetyDaysAndPublicReadsNeedAPublishedStore() {
        Seller seller = sellerWithTelegram();
        String oldSlug = uniqueSlug();
        UUID store = storeId(createStore(seller.client(), "Moon Shop", oldSlug, "USD"));
        assertThat(new HttpClientSession(mvc, null).get("/api/v1/public/stores/" + oldSlug).status()).isEqualTo(404);

        String newSlug = uniqueSlug();
        Response changed = seller.client().put("/api/v1/seller/stores/" + store + "/slug", Map.of("slug", newSlug));
        assertThat(changed.body().get("slug").asString()).isEqualTo(newSlug);
        // Fixture: publication is blocked until IM3 (active product), so the state is set directly.
        ownerExecute("UPDATE store SET status = 'PUBLISHED', published_at = now() WHERE id = '" + store + "'");

        HttpClientSession anonymous = new HttpClientSession(mvc, null);
        Response current = anonymous.get("/api/v1/public/stores/" + newSlug);
        assertThat(current.status()).isEqualTo(200);
        assertThat(current.body().get("acceptingOrders").asBoolean()).isFalse();
        assertThat(current.body().get("attribution").asString()).isEqualTo("Powered by TeleCart");
        Response redirect = anonymous.get("/api/v1/public/stores/" + oldSlug);
        assertThat(redirect.status()).isEqualTo(308);
        assertThat(redirect.raw().getHeader("Location")).endsWith("/" + newSlug);
        // After 90 days the old slug no longer redirects, and it is never reusable.
        ownerExecute("UPDATE store_slug_history SET redirect_until = now() - interval '1 second' WHERE slug = '" + oldSlug + "'");
        assertThat(anonymous.get("/api/v1/public/stores/" + oldSlug).status()).isEqualTo(404);
        assertThat(createStore(sellerWithTelegram().client(), "Copy", oldSlug, "USD").code()).isEqualTo("SLUG_UNAVAILABLE");
        // Malformed or unknown links reveal nothing (C7).
        for (String bad : new String[] {"UPPER", "ab", "no-such-store-123", "x".repeat(40), "shop%2F..", "shop..x"}) {
            assertThat(anonymous.get("/api/v1/public/stores/" + bad).status()).as(bad).isIn(400, 404);
        }
        // Suspended stores are not public.
        ownerExecute("UPDATE store SET status = 'SUSPENDED' WHERE id = '" + store + "'");
        assertThat(anonymous.get("/api/v1/public/stores/" + newSlug).status()).isEqualTo(404);
    }

    @Test
    void brandingUploadsAreCheckedByContentAndPrivateMediaIsNeverPublic() {
        Seller seller = sellerWithTelegram();
        UUID store = storeId(createStore(seller.client(), "Logo Shop", uniqueSlug(), "USD"));
        String path = "/api/v1/seller/stores/" + store + "/branding-images";
        Response fake = seller.client().multipart(path, Map.of("kind", "LOGO"), "logo.png", "image/png",
                "<svg onload=alert(1)>".getBytes());
        assertThat(fake.status()).isEqualTo(415);
        Response ok = seller.client().multipart(path, Map.of("kind", "LOGO"), "logo.bin", "application/octet-stream", png(64, 64));
        assertThat(ok.status()).isEqualTo(201);
        String mediaId = ok.body().get("mediaId").asString();
        Response media = seller.client().get("/api/v1/seller/stores/" + store + "/media/" + mediaId);
        assertThat(media.status()).isEqualTo(200);
        assertThat(media.raw().getHeader("X-Content-Type-Options")).isEqualTo("nosniff");
        assertThat(media.raw().getContentType()).isEqualTo("image/png");
        // A draft store's logo is not public; another seller cannot read it either.
        assertThat(new HttpClientSession(mvc, null).get("/api/v1/public/media/" + mediaId).status()).isEqualTo(404);
        assertThat(sellerWithTelegram().client().get("/api/v1/seller/stores/" + store + "/media/" + mediaId).status()).isEqualTo(404);
        String key = platform(() -> jdbc.sql("SELECT object_key FROM stored_object WHERE id = :id").param("id", UUID.fromString(mediaId))
                .query(String.class).single());
        assertThat(key).matches("^public_media/[0-9a-f]{2}/[0-9a-f]{64}$");
        assertThat(java.nio.file.Files.exists(java.nio.file.Path.of(TEST_STORAGE_ROOT, key))).isTrue();
    }

    @Test
    void publicationIsBlockedWithoutAnActiveProductAndClosureNeedsConfirmationAndReauthentication() {
        Admin admin = enrolledAdmin();
        Seller seller = approvedSeller(admin);
        String slug = uniqueSlug();
        UUID store = storeId(createStore(seller.client(), "Ready Shop", slug, "USD"));
        String base = "/api/v1/seller/stores/" + store;
        Response checklist = seller.client().get(base + "/publication-checklist");
        assertThat(checklist.body().get("ready").asBoolean()).isFalse();
        assertThat(checklist.body().get("items").toString()).contains("\"code\":\"ACTIVE_PRODUCT\",\"satisfied\":false}");
        assertThat(checklist.body().get("items").toString()).contains("\"code\":\"LEGAL_APPROVAL\",\"satisfied\":false,\"blockedBy\":\"OI-019\"");
        assertThat(checklist.body().get("items").toString()).contains("\"code\":\"SELLER_VERIFIED\",\"satisfied\":true");
        Response publish = seller.client().post(base + "/publication", null);
        assertThat(publish.code()).isEqualTo("PUBLICATION_REQUIREMENTS_UNMET");
        assertThat(seller.client().get(base).body().get("status").asString()).isEqualTo("DRAFT");

        clock.advance(Duration.ofMinutes(11));
        Response stale = seller.client().send(HttpMethod.POST, base + "/closure", Map.of("confirmStoreSlug", slug, "acknowledged", true),
                Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(stale.code()).isEqualTo("REAUTHENTICATION_REQUIRED");
        seller.client().post("/api/v1/seller/auth/reauthentication", Map.of("password", STRONG_PASSWORD));
        Response wrongSlug = seller.client().send(HttpMethod.POST, base + "/closure", Map.of("confirmStoreSlug", "other", "acknowledged", true),
                Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(wrongSlug.code()).isEqualTo("CONFIRMATION_REQUIRED");
        Response closed = seller.client().send(HttpMethod.POST, base + "/closure", Map.of("confirmStoreSlug", slug, "acknowledged", true),
                Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(closed.body().get("status").asString()).isEqualTo("CLOSED");
        assertThat(platform(() -> jdbc.sql("SELECT count(*) FROM store_lifecycle_event e WHERE store_id = :s AND to_status IN ('CLOSING','CLOSED') "
                + "AND reauthenticated_at IS NOT NULL AND confirmation_captured").param("s", store).query(Integer.class).single())).isEqualTo(2);
        // A closed store is read-only.
        assertThat(seller.client().put(base + "/slug", Map.of("slug", uniqueSlug())).code()).isEqualTo("INVALID_STATE_TRANSITION");
    }

    @Test
    void fulfillmentAndPoliciesValidateMoneyVersionsAndKeepHistory() {
        Seller seller = sellerWithTelegram();
        UUID store = storeId(createStore(seller.client(), "Riel Shop", uniqueSlug(), "KHR"));
        String base = "/api/v1/seller/stores/" + store;
        Map<String, Object> zone = Map.of("zoneId", UUID.randomUUID().toString(), "name", Map.of("km", "ភ្នំពេញ", "en", "Phnom Penh"),
                "fee", Map.of("amount", "4000.50", "currency", "KHR"), "active", true);
        Map<String, Object> settings = Map.of("deliveryEnabled", true, "pickupEnabled", false, "zones", List.of(zone));
        assertThat(seller.client().put(base + "/fulfillment-settings", settings).code()).isEqualTo("PRECONDITION_REQUIRED");
        Response decimals = seller.client().send(HttpMethod.PUT, base + "/fulfillment-settings", settings, Map.of("If-Match", "\"0\""));
        assertThat(decimals.status()).isEqualTo(422);
        Map<String, Object> wholeZone = Map.of("zoneId", UUID.randomUUID().toString(), "name", Map.of("en", "Phnom Penh"),
                "fee", Map.of("amount", "4000", "currency", "KHR"), "active", true);
        Response saved = seller.client().send(HttpMethod.PUT, base + "/fulfillment-settings",
                Map.of("deliveryEnabled", true, "pickupEnabled", false, "zones", List.of(wholeZone)), Map.of("If-Match", "\"0\""));
        assertThat(saved.status()).isEqualTo(200);
        assertThat(saved.body().get("zones").get(0).get("fee").get("amount").asString()).isEqualTo("4000");
        Response conflict = seller.client().send(HttpMethod.PUT, base + "/fulfillment-settings",
                Map.of("deliveryEnabled", false, "pickupEnabled", false), Map.of("If-Match", "\"0\""));
        assertThat(conflict.code()).isEqualTo("VERSION_CONFLICT");
        // Pickup needs a location (FR-FUL-003); delivery and pickup can be offered together.
        Response noLocation = seller.client().send(HttpMethod.PUT, base + "/fulfillment-settings",
                Map.of("deliveryEnabled", true, "pickupEnabled", true, "zones", List.of(wholeZone)), Map.of("If-Match", "\"1\""));
        assertThat(noLocation.status()).isEqualTo(422);
        Response both = seller.client().send(HttpMethod.PUT, base + "/fulfillment-settings",
                Map.of("deliveryEnabled", true, "pickupEnabled", true, "zones", List.of(wholeZone),
                        "pickup", Map.of("enabled", true, "location", "Synthetic market stall 12", "collectionPeriodHours", 48)),
                Map.of("If-Match", "\"1\""));
        assertThat(both.status()).isEqualTo(200);
        assertThat(both.body().get("pickup").get("location").asString()).isEqualTo("Synthetic market stall 12");

        // RD-O07: a version carries a return preference only; seller-written windows and wording are refused.
        Response written = seller.client().send(HttpMethod.POST, base + "/policies", Map.of("returnWindowDays", 7,
                "returnConditions", Map.of("en", "Unused items in original packaging"), "deliveryFeeRefundTreatment",
                Map.of("en", "Delivery fee is not refunded"), "deliveryFeeRefundable", "NO"), Map.of("Idempotency-Key", UUID.randomUUID().toString()));
        assertThat(written.status()).isEqualTo(422);
        Map<String, Object> policy = Map.of("returnPreference", "EXCHANGES_7_DAYS");
        for (int i = 0; i < 2; i++) {
            Response p = seller.client().send(HttpMethod.POST, base + "/policies", policy, Map.of("Idempotency-Key", UUID.randomUUID().toString()));
            assertThat(p.body().get("versionNumber").asInt()).isEqualTo(i + 1);
        }
        assertThat(seller.client().get(base + "/policies").body().get("items").size()).isEqualTo(2);
        // PROMPT-014A B8: a repeated or concurrent save with one key publishes one version.
        String key = UUID.randomUUID().toString();
        Response first = seller.client().send(HttpMethod.POST, base + "/policies", policy, Map.of("Idempotency-Key", key));
        Response again = seller.client().send(HttpMethod.POST, base + "/policies", policy, Map.of("Idempotency-Key", key));
        assertThat(again.body().get("versionNumber").asInt()).isEqualTo(first.body().get("versionNumber").asInt()).isEqualTo(3);
        assertThat(again.raw().getHeader("Idempotency-Replayed")).isEqualTo("true");
        String concurrentKey = UUID.randomUUID().toString();
        java.util.concurrent.ExecutorService pool = java.util.concurrent.Executors.newFixedThreadPool(4);
        try {
            List<java.util.concurrent.Future<Integer>> results = new java.util.ArrayList<>();
            for (int i = 0; i < 4; i++) {
                results.add(pool.submit(() -> seller.client().send(HttpMethod.POST, base + "/policies", policy,
                        Map.of("Idempotency-Key", concurrentKey)).status()));
            }
            for (java.util.concurrent.Future<Integer> r : results) {
                assertThat(r.get()).isIn(200, 409);
            }
        } catch (Exception e) {
            throw new IllegalStateException(e);
        } finally {
            pool.shutdown();
        }
        assertThat(seller.client().get(base + "/policies").body().get("items").size()).isEqualTo(4);
        assertThat(jdbc.sql("SELECT has_table_privilege('telecart_app', 'telecart.store_policy_version', 'UPDATE')").query(Boolean.class)
                .single()).isFalse();
    }
}
