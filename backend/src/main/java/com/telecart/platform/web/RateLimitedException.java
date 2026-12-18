package com.telecart.platform.web;

import java.time.Duration;

/** Request refused by a rate limit; mapped to 429 with Retry-After (TD-014 §10). */
public class RateLimitedException extends RuntimeException {

    private final Duration retryAfter;

    public RateLimitedException(Duration retryAfter) {
        super("Too many requests");
        this.retryAfter = retryAfter;
    }

    public Duration retryAfter() {
        return retryAfter;
    }
}
