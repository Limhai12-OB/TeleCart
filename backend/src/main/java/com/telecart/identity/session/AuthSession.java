package com.telecart.identity.session;

import com.telecart.identity.ActorType;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/** A seller or administrator session row as resolved from its secret (never contains the secret). */
public record AuthSession(
        UUID id,
        ActorType actorType,
        UUID accountId,
        String username,
        State state,
        Instant createdAt,
        Instant lastActivityAt,
        Duration idleTimeout,
        Instant absoluteExpiresAt,
        Instant challengeExpiresAt,
        Instant recentAuthAt,
        Instant mfaVerifiedAt,
        UUID rememberedDeviceId,
        int failedChallengeAttempts,
        boolean miniApp) {

    public enum State { ACTIVE, LOCKED, MFA_REQUIRED, MFA_ENROLMENT_REQUIRED, REVOKED, EXPIRED }

    public Instant idleExpiresAt() {
        return lastActivityAt.plus(idleTimeout);
    }

    public AuthSession withState(State newState) {
        return new AuthSession(id, actorType, accountId, username, newState, createdAt, lastActivityAt, idleTimeout,
                absoluteExpiresAt, challengeExpiresAt, recentAuthAt, mfaVerifiedAt, rememberedDeviceId, failedChallengeAttempts, miniApp);
    }
}
