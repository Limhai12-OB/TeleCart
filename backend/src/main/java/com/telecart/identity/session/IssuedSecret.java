package com.telecart.identity.session;

import java.time.Instant;
import java.util.UUID;

/** A newly issued credential: the raw secret goes to the client once; only its digest is stored. */
public record IssuedSecret(UUID id, String secret, Instant expiresAt) {

    @Override
    public String toString() {
        return "IssuedSecret[id=" + id + ", secret=<redacted>, expiresAt=" + expiresAt + "]";
    }
}
