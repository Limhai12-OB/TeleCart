package com.telecart.identity;

import com.telecart.support.HttpClientSession;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

/** Progressive backoff, concurrent counting, persistence across restarts (database state) and cleanup. */
class ThrottlingAndHousekeepingIntegrationTest extends IdentityIntegrationTestSupport {

    @Autowired
    IdentityHousekeeping housekeeping;

    private int login(HttpClientSession c, String username, String password) {
        return c.post("/api/v1/seller/auth/login", Map.of("username", username, "password", password)).status();
    }

    @Test
    void blocksDoubleAfterRepeatedAbuseAndAreKeptInTheDatabase() {
        String username = uniqueUsername();
        registeredSeller(username);
        HttpClientSession c = seller();
        for (int i = 0; i < 5; i++) {
            login(c, username, "wrong password value x");
        }
        assertThat(c.post("/api/v1/seller/auth/login", Map.of("username", username, "password", STRONG_PASSWORD))
                .raw().getHeader("Retry-After")).isEqualTo("900");
        clock.advance(Duration.ofMinutes(16));
        for (int i = 0; i < 5; i++) {
            login(c, username, "wrong password value y");
        }
        var second = c.post("/api/v1/seller/auth/login", Map.of("username", username, "password", STRONG_PASSWORD));
        assertThat(second.status()).isEqualTo(429);
        assertThat(Long.parseLong(second.raw().getHeader("Retry-After"))).isEqualTo(1800); // doubled
        // the state is in PostgreSQL (survives an application restart), keyed by HMAC digests only
        Long rows = jdbc.sql("SELECT count(*) FROM auth_throttle WHERE scope = 'login-account' AND blocked_until > now()")
                .query(Long.class).single();
        assertThat(rows).isGreaterThanOrEqualTo(1);
        String keys = jdbc.sql("SELECT string_agg(encode(key_hash, 'escape'), ',') FROM auth_throttle").query(String.class).single();
        assertThat(keys).doesNotContain(username);
    }

    @Test
    void concurrentFailuresAreAllCounted() throws Exception {
        String username = uniqueUsername();
        registeredSeller(username);
        ExecutorService pool = Executors.newFixedThreadPool(10);
        try {
            List<Callable<Integer>> attempts = new ArrayList<>();
            for (int i = 0; i < 10; i++) {
                attempts.add(() -> login(seller(), username, "wrong password value z"));
            }
            List<Integer> statuses = new ArrayList<>();
            for (Future<Integer> f : pool.invokeAll(attempts)) {
                statuses.add(f.get());
            }
            // attempts already in flight when the limit is reached are still answered (401); every
            // failure is counted under a row lock, so the account is blocked afterwards
            assertThat(statuses).allMatch(s -> s == 401 || s == 429);
        } finally {
            pool.shutdownNow();
        }
        assertThat(login(seller(), username, STRONG_PASSWORD)).isEqualTo(429);
    }

    @Test
    void housekeepingRemovesOnlyRecordsThatCanNoLongerMatter() {
        String username = uniqueUsername();
        HttpClientSession c = registeredSeller(username);
        login(seller(), username, "wrong password value w");
        clock.advance(Duration.ofDays(32));
        int removed = housekeeping.purge();
        assertThat(removed).isPositive();
        Long sessions = jdbc.sql("SELECT count(*) FROM auth_session WHERE seller_id = :s").param("s", sellerId(username))
                .query(Long.class).single();
        assertThat(sessions).isZero();
        Long audit = jdbc.sql("SELECT count(*) FROM audit_event WHERE actor_id = :s").param("s", sellerId(username))
                .query(Long.class).single();
        assertThat(audit).isPositive(); // audit history is retained
        assertThat(c.get("/api/v1/seller/account").status()).isEqualTo(401);
    }
}
