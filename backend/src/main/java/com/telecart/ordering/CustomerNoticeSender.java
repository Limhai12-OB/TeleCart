package com.telecart.ordering;

import java.time.Instant;
import java.util.UUID;

/**
 * Delivery port for customer-facing order notices (RD-T01, FR-NOTIF-015, FR-NOTIF-021; PROMPT-016C). Defined here so
 * {@code ordering} decides which notices exist without depending on the {@code telegram} module, which implements it
 * (dependency inversion along TD-006). Called inside the transaction that completes the notice's outbox event, so a queued
 * message and the completed event commit together; the implementation only queues (sending happens later, outside any
 * business transaction). Without an implementation every notice is refused as NO_CUSTOMER_DESTINATION.
 */
public interface CustomerNoticeSender {

    /**
     * Minimal facts for one notice: no bank details, payment evidence, addresses or pickup codes. The destination is resolved
     * by the implementation from {@code customerId} (the order's customer identity), never from a request.
     */
    record CustomerNotice(UUID storeId, UUID orderId, UUID customerId, String storeName, String storeSlug, String reference, String kind,
                          Instant expiresAt, Instant deadline) {
    }

    /** {@code refusal} is null when a message was queued. */
    record Result(boolean queued, String refusal) {
        public static Result queuedResult() {
            return new Result(true, null);
        }

        public static Result refused(String reason) {
            return new Result(false, reason);
        }
    }

    Result send(CustomerNotice notice);
}
