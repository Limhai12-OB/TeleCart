package com.telecart.identity;

import java.time.Instant;
import java.util.UUID;

/**
 * Server-resolved identity of the current request. Built only from server-side session records,
 * never from client-supplied role or actor fields.
 */
public record TeleCartPrincipal(
        ActorType actorType,
        UUID accountId,
        UUID sessionId,
        String username,
        Instant recentAuthenticationAt,
        Instant mfaVerifiedAt) {
}
