package com.telecart.audit;

import java.util.Map;
import java.util.Objects;
import java.util.UUID;

/**
 * One audit fact (FR-GOV-001). {@code details} must be small, non-sensitive metadata; values of
 * keys that look sensitive are redacted by {@link AuditRecorder}.
 */
public record AuditEntry(
        ActorType actorType,
        UUID actorId,
        UUID storeId,
        String action,
        String targetType,
        String targetId,
        Outcome outcome,
        String reason,
        Map<String, Object> details) {

    public enum ActorType { SELLER, CUSTOMER, ADMIN, SYSTEM, BOT }

    public enum Outcome { SUCCESS, REFUSED, FAILED }

    public AuditEntry {
        Objects.requireNonNull(actorType, "actorType");
        Objects.requireNonNull(action, "action");
        Objects.requireNonNull(targetType, "targetType");
        Objects.requireNonNull(outcome, "outcome");
        details = details == null ? Map.of() : Map.copyOf(details);
    }
}
