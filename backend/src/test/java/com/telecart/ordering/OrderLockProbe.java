package com.telecart.ordering;

import org.springframework.context.ApplicationContext;

import java.util.UUID;

/**
 * Test-only access to the package-private order row lock (PROMPT-017.1 review finding 3): locks an order row the way every
 * transition does ({@link OrderRecords#byId} with {@code lock}) inside the caller's tenant transaction.
 */
public final class OrderLockProbe {

    private OrderLockProbe() {
    }

    public static void lock(ApplicationContext context, UUID storeId, UUID orderId) {
        context.getBean(OrderRecords.class).byId(storeId, orderId, true).orElseThrow();
    }
}
