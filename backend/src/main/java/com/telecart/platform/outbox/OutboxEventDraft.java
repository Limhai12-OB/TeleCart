package com.telecart.platform.outbox;

import java.util.Objects;
import java.util.UUID;

/**
 * Event to append to the outbox (TD-022 §1). The payload must carry identifiers and minimal
 * facts only: no secrets and no unnecessary personal data.
 */
public record OutboxEventDraft(
        String eventType,
        int eventVersion,
        String aggregateType,
        UUID aggregateId,
        UUID storeId,
        String orderMode,
        String payloadJson,
        UUID causationId) {

    public OutboxEventDraft {
        Objects.requireNonNull(eventType, "eventType");
        Objects.requireNonNull(aggregateType, "aggregateType");
        Objects.requireNonNull(aggregateId, "aggregateId");
        Objects.requireNonNull(payloadJson, "payloadJson");
        if (eventVersion < 1) {
            throw new IllegalArgumentException("eventVersion must be >= 1");
        }
    }
}
