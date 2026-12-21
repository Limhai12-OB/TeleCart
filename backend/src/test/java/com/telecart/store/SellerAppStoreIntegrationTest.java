package com.telecart.store;

import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im2TestSupport;
import com.telecart.support.TelegramTestSigner;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * PROMPT-014B batches C and N: store creation and management from Seller Mini App sessions (bearer,
 * no cookies). Link check, idempotent creation, quota under concurrency, and tenant isolation between
 * two Telegram-first sellers. All data synthetic.
 */
class SellerAppStoreIntegrationTest extends Im2TestSupport {

    private HttpClientSession app() {
        return new HttpClientSession(mvc, SELLER_ORIGIN);
    }

    private HttpClientSession telegramSeller() {
        long tg = newTelegramUser();
        String ticket = app().post("/api/v1/seller/telegram-auth/sessions",
                        Map.of("initData", TelegramTestSigner.sign(TEST_BOT_TOKEN, tg, "Dara", "en", clock.instant(), null)))
                .body().get("enrolmentTicket").asString();
        Response r = app().post("/api/v1/seller/telegram-auth/registrations",
                Map.of("enrolmentTicket", ticket, "acceptedTermsVersion", "provisional-2026-12"));
        assertThat(r.status()).as(r.body().toString()).isEqualTo(201);
        return app().bearer(r.body().get("accessToken").asString());
    }

    @Test
    void theLinkCheckUsesTheCreationRulesAndSeesLinksOfOtherSellers() {
        HttpClientSession a = telegramSeller();
        HttpClientSession b = telegramSeller();
        String slug = uniqueSlug();
        Response free = a.get("/api/v1/seller/store-slug-availability?slug=" + slug.toUpperCase());
        assertThat(free.body().get("available").asBoolean()).isTrue();
        assertThat(free.body().get("slug").asString()).isEqualTo(slug);
        assertThat(createStore(a, "Link Shop", slug, "USD").status()).isEqualTo(201);

        Response taken = b.get("/api/v1/seller/store-slug-availability?slug=" + slug);
        assertThat(taken.body().get("available").asBoolean()).isFalse();
        assertThat(taken.body().get("reason").asString()).isEqualTo("SLUG_UNAVAILABLE");
        assertThat(taken.body().toString()).doesNotContain("storeId").doesNotContain("Link Shop");
        assertThat(b.get("/api/v1/seller/store-slug-availability?slug=admin").body().get("reason").asString()).isEqualTo("SLUG_RESERVED");
        assertThat(b.get("/api/v1/seller/store-slug-availability?slug=A!").body().get("reason").asString()).isEqualTo("SLUG_INVALID");
        assertThat(createStore(b, "Copy", slug, "USD").code()).isEqualTo("SLUG_UNAVAILABLE");
    }

    @Test
    void aRetriedCreationWithTheSameKeyReturnsTheFirstStore() {
        HttpClientSession a = telegramSeller();
        String key = UUID.randomUUID().toString();
        Map<String, Object> body = Map.of("name", "Retry Shop", "slug", uniqueSlug(), "primaryCurrency", "KHR", "defaultLanguage", "km");
        Response first = a.send(HttpMethod.POST, "/api/v1/seller/stores", body, Map.of("Idempotency-Key", key));
        Response again = a.send(HttpMethod.POST, "/api/v1/seller/stores", body, Map.of("Idempotency-Key", key));
        assertThat(first.status()).isEqualTo(201);
        assertThat(again.body().get("storeId").asString()).isEqualTo(first.body().get("storeId").asString());
        assertThat(a.get("/api/v1/seller/stores").body().get("items").size()).isEqualTo(1);
    }

    @Test
    void concurrentCreationsNeverExceedTheStoreQuota() throws Exception {
        HttpClientSession a = telegramSeller();
        int limit = a.get("/api/v1/seller/quotas").body().get("stores").get("limit").asInt();
        int attempts = limit + 3;
        var pool = Executors.newFixedThreadPool(attempts);
        try {
            List<Callable<Integer>> work = new ArrayList<>();
            for (int i = 0; i < attempts; i++) {
                work.add(() -> createStore(a, "Quota Shop", uniqueSlug(), "USD").status());
            }
            List<Integer> statuses = new ArrayList<>();
            for (Future<Integer> f : pool.invokeAll(work)) {
                statuses.add(f.get());
            }
            assertThat(statuses.stream().filter(s -> s == 201).count()).isEqualTo(limit);
            assertThat(statuses).allMatch(s -> s == 201 || s == 409);
        } finally {
            pool.shutdownNow();
        }
        assertThat(a.get("/api/v1/seller/stores").body().get("items").size()).isEqualTo(limit);
    }

    @Test
    void anotherSellersStoreCannotBeReadChangedPublishedOrPausedFromTheSellerApp() {
        HttpClientSession owner = telegramSeller();
        HttpClientSession other = telegramSeller();
        String store = createStore(owner, "Owner Shop", uniqueSlug(), "USD").body().get("storeId").asString();
        String base = "/api/v1/seller/stores/" + store;

        assertThat(other.get("/api/v1/seller/stores").body().get("items").size()).isZero();
        for (String path : List.of(base, base + "/publication-checklist", base + "/payment-settings", base + "/fulfillment-settings",
                base + "/policies", base + "/disclosures")) {
            Response r = other.get(path);
            assertThat(r.status()).as(path).isEqualTo(404);
            assertThat(r.body().toString()).as(path).doesNotContain("Owner Shop");
        }
        assertThat(other.send(HttpMethod.PATCH, base, Map.of("name", "Taken"), Map.of("If-Match", "\"0\"")).status()).isEqualTo(404);
        assertThat(other.send(HttpMethod.PUT, base + "/slug", Map.of("slug", uniqueSlug()), Map.of()).status()).isEqualTo(404);
        assertThat(other.post(base + "/publication", null).status()).isEqualTo(404);
        assertThat(other.post(base + "/pause", Map.of("reasonCode", "OTHER")).status()).isEqualTo(404);
        assertThat(other.send(HttpMethod.PUT, base + "/fulfillment-settings", Map.of("deliveryEnabled", true, "pickupEnabled", false),
                Map.of("If-Match", "\"0\"")).status()).isEqualTo(404);
        assertThat(owner.get(base).body().get("name").asString()).isEqualTo("Owner Shop");
    }

    @Test
    void aDraftStoreFromTheSellerAppCannotBePublishedAndShowsWhy() {
        HttpClientSession a = telegramSeller();
        String store = createStore(a, "Draft Shop", uniqueSlug(), "USD").body().get("storeId").asString();
        Response checklist = a.get("/api/v1/seller/stores/" + store + "/publication-checklist");
        assertThat(checklist.body().get("ready").asBoolean()).isFalse();
        assertThat(checklist.body().toString()).contains("SELLER_VERIFIED").contains("LEGAL_APPROVAL").contains("OI-019");
        Response publish = a.post("/api/v1/seller/stores/" + store + "/publication", null);
        assertThat(publish.status()).isIn(403, 409, 422); // refused: not approved (403) or not ready
        assertThat(a.get("/api/v1/seller/stores/" + store).body().get("status").asString()).isEqualTo("DRAFT");
        assertThat(a.post("/api/v1/seller/stores/" + store + "/pause", Map.of("reasonCode", "OTHER")).status()).isIn(409, 422);
    }
}
