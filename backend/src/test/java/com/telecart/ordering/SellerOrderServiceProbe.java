package com.telecart.ordering;

import org.springframework.context.ApplicationContext;

import java.util.UUID;

/**
 * Test-only access to the package-private seller order service, to prove the RD-U05 service-level lockdown check (defense in
 * depth) independently of the session filter, which already ends a locked-down seller's session.
 */
public final class SellerOrderServiceProbe {

    private SellerOrderServiceProbe() {
    }

    /** Calls approveCancellationRequest directly (the caller provides the store's tenant transaction). */
    public static void approveCancellation(ApplicationContext context, UUID sellerId, UUID storeId, UUID requestId, long expectedVersion) {
        context.getBean(SellerOrderService.class).approveCancellation(sellerId, storeId, requestId, new OrderViews.OrderActionRequest(expectedVersion));
    }

    /** Calls startPreparing directly. */
    public static void startPreparing(ApplicationContext context, UUID sellerId, UUID storeId, UUID orderId, long expectedVersion) {
        context.getBean(SellerOrderService.class).startPreparing(sellerId, storeId, orderId, new OrderViews.OrderActionRequest(expectedVersion));
    }
}
