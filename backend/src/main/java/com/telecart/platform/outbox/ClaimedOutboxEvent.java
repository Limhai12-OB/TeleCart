package com.telecart.platform.outbox;

import java.util.UUID;

/** An event claimed by a worker for processing. */
public record ClaimedOutboxEvent(UUID id, String eventType, int eventVersion, String aggregateType,
                                 UUID aggregateId, UUID storeId, String payloadJson, String correlationId,
                                 int attempts) {
}
