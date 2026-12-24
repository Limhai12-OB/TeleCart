package com.telecart.platform.web;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Duration;
import java.util.HexFormat;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Application request rate limits per category (NFR-SEC-010, API_DESIGN_STANDARD §10, RD-D08; PROMPT-016A).
 *
 * <p>Fixed one-minute windows counted in memory per backend instance (TECHNOLOGY_STACK: in-process limiter
 * for one instance; a shared store is needed before scaling out, ADR-023). Values are configuration
 * ({@code telecart.rate-limits.*}, NFR-MAINT-005) and provisional until load testing (OI-036). A limit only
 * refuses requests for the rest of the current window: there is no lockout and nothing is persisted.
 *
 * <p>Keys are hashed before they are held, so no customer id or address sits in memory as such. Callers pass
 * an authenticated identity where one exists and the coarse network prefix of the trusted client address
 * otherwise ({@link ClientAddressResolver}), so one carrier-NAT address does not stand for one person.
 * Rate limits complement, never replace, idempotency, authorization and stock locking.
 */
@Component
public class RequestRateLimits {

    public enum Category {
        /** Public store, catalog and product reads, per network prefix. */
        PUBLIC_CATALOG,
        /** Authenticated reads and cart changes, per customer. */
        AUTHENTICATED,
        /** Checkout preview and order submission, per customer. */
        CHECKOUT,
        /** Order request submissions, per network prefix (many customers behind one prefix share it). */
        CHECKOUT_NETWORK
    }

    private static final int MAX_KEYS = 100_000;

    private record Window(long minute, int count) {
    }

    private final Map<Category, Integer> limits;
    private final Clock clock;
    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();

    public RequestRateLimits(@Value("${telecart.rate-limits.public-catalog:120}") int publicCatalog,
                             @Value("${telecart.rate-limits.authenticated:120}") int authenticated,
                             @Value("${telecart.rate-limits.checkout:5}") int checkout,
                             @Value("${telecart.rate-limits.checkout-network:60}") int checkoutNetwork,
                             Clock clock) {
        this.limits = Map.of(Category.PUBLIC_CATALOG, publicCatalog, Category.AUTHENTICATED, authenticated, Category.CHECKOUT, checkout,
                Category.CHECKOUT_NETWORK, checkoutNetwork);
        this.clock = clock;
    }

    /** Counts one request; throws {@link RateLimitedException} once the category limit for this key is used up. 0 disables. */
    public void check(Category category, String key) {
        int limit = limits.get(category);
        if (limit <= 0 || key == null) {
            return;
        }
        long now = clock.millis();
        long minute = now / 60_000;
        if (windows.size() > MAX_KEYS) {
            windows.entrySet().removeIf(e -> e.getValue().minute() < minute);
        }
        Window w = windows.compute(category.name() + ':' + digest(key),
                (k, old) -> old == null || old.minute() != minute ? new Window(minute, 1) : new Window(minute, old.count() + 1));
        if (w.count() > limit) {
            throw new RateLimitedException(Duration.ofMillis((minute + 1) * 60_000 - now));
        }
    }

    /** Test support: forget every window. */
    public void reset() {
        windows.clear();
    }

    private static String digest(String key) {
        try {
            byte[] h = MessageDigest.getInstance("SHA-256").digest(key.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(h, 0, 16);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
