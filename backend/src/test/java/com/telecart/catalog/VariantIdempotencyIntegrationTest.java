package com.telecart.catalog;

import com.telecart.support.HttpClientSession.Response;
import com.telecart.support.Im3TestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

/** D-16 (BD Q6): creating an option requires an Idempotency-Key, so a retry after a lost answer never duplicates or fails. */
class VariantIdempotencyIntegrationTest extends Im3TestSupport {

    private Response add(Shop shop, String productId, String key, String value) {
        Map<String, Object> body = Map.of("attributeValues", List.of(text(value)));
        Map<String, String> headers = key == null ? Map.of() : Map.of("Idempotency-Key", key);
        return shop.seller().client().send(HttpMethod.POST, shop.base() + "/products/" + productId + "/variants", body, headers);
    }

    private int variants(Shop shop, String productId) {
        return inStore(shop, () -> jdbc.sql("SELECT count(*) FROM product_variant WHERE product_id = :p")
                .param("p", UUID.fromString(productId)).query(Integer.class).single());
    }

    @Test
    void theKeyIsRequiredAndALostAnswerIsReplayedInsteadOfRefused() {
        Shop shop = shop("USD");
        String id = createVariable(shop, "Cup", "4", "USD", Map.of("Size", List.of("S", "M"))).body().get("productId").asString();

        assertThat(add(shop, id, null, "S").code()).isEqualTo("IDEMPOTENCY_KEY_REQUIRED");
        assertThat(add(shop, id, "not-a-uuid", "S").code()).isEqualTo("IDEMPOTENCY_KEY_INVALID");
        assertThat(variants(shop, id)).isZero();

        String key = UUID.randomUUID().toString();
        Response first = add(shop, id, key, "S");
        assertThat(first.status()).isEqualTo(201);
        // The answer was lost; the client sends the same request with the same key.
        Response retry = add(shop, id, key, "S");
        assertThat(retry.status()).isEqualTo(201);
        assertThat(retry.raw().getHeader("Idempotency-Replayed")).isEqualTo("true");
        assertThat(retry.body().get("variantId").asString()).isEqualTo(first.body().get("variantId").asString());
        assertThat(variants(shop, id)).isEqualTo(1);

        // The same key for other content is refused and changes nothing.
        assertThat(add(shop, id, key, "M").code()).isEqualTo("IDEMPOTENCY_KEY_REUSED");
        assertThat(variants(shop, id)).isEqualTo(1);
        // A new key for the same combination is a new request: the duplicate combination is refused as before.
        assertThat(add(shop, id, UUID.randomUUID().toString(), "S").status()).isEqualTo(422);
    }

    @Test
    void concurrentRequestsWithOneKeyCreateOneOption() throws Exception {
        Shop shop = shop("USD");
        String id = createVariable(shop, "Bowl", "4", "USD", Map.of("Size", List.of("S"))).body().get("productId").asString();
        String key = UUID.randomUUID().toString();
        ExecutorService pool = Executors.newFixedThreadPool(6);
        List<Callable<Response>> attempts = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            attempts.add(() -> add(shop, id, key, "S"));
        }
        List<Response> answers = new ArrayList<>();
        for (Future<Response> f : pool.invokeAll(attempts)) {
            answers.add(f.get());
        }
        pool.shutdown();
        assertThat(variants(shop, id)).isEqualTo(1);
        for (Response r : answers) {
            // Either the stored answer of the one creation, or "still being processed" while it runs.
            assertThat(r.status() == 201 || "IDEMPOTENCY_KEY_IN_USE".equals(r.code())).as(r.status() + " " + r.body()).isTrue();
        }
        assertThat(answers.stream().filter(r -> r.status() == 201).map(r -> r.body().get("variantId").asString()).distinct().count())
                .isEqualTo(1);
    }
}
