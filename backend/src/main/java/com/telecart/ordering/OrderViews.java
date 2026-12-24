package com.telecart.ordering;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.telecart.cart.CartService;
import com.telecart.store.StoreCheckoutTerms;
import com.telecart.store.StoreViews;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** API views of the ordering module (contract schemas revised in PROMPT-016A; IMP-025). */
public final class OrderViews {

    private OrderViews() {
    }

    /** One fulfillment method the customer may choose, with the payment methods they may prefer for it (FR-CHK-003, -007). */
    public record FulfillmentOption(String method, List<String> paymentMethods) {
    }

    /** Contact details reused from the customer's previous order in this store (FR-CHK-002, store-isolated). */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record SavedContact(String name, String phone) {
    }

    /**
     * quoteCheckout: the authoritative review before submission. {@code items} and {@code merchandiseTotal} are recalculated
     * now; there is no delivery fee until the seller quotes it (FR-CHK-021), so no payable total is returned for delivery.
     * {@code blockers} lists why the request cannot be submitted now (empty when it can).
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record CheckoutQuote(String storeName, String currency, List<CartService.CartLine> items, StoreViews.Money merchandiseTotal,
                                int itemCount, List<FulfillmentOption> fulfillmentOptions, StoreCheckoutTerms.Pickup pickup,
                                UUID policyVersionId, SavedContact savedContact, int confirmationHours, List<String> blockers,
                                List<CartService.CartWarning> warnings) {
    }

    /** A line the customer reviewed; compared with the server's recalculation at submission (FR-CHK-009). */
    public record ReviewedLine(UUID skuId, Integer quantity, StoreViews.Money unitPrice) {
    }

    /** submitCheckout request body (revised: FR-CHK-020 fields; no zone, no quote id). */
    public record CheckoutSubmission(String fulfillmentMethod, String paymentMethod, String contactName, String contactPhone,
                                     String deliveryAddress, String deliveryInstructions, String preferredDeliveryService, String note,
                                     List<ReviewedLine> reviewedItems, StoreViews.Money reviewedSubtotal, UUID acceptedPolicyVersionId) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record OrderLine(UUID lineId, UUID skuId, UUID productId, StoreViews.LocalizedText productName,
                            StoreViews.LocalizedText variantLabel, int quantity, StoreViews.Money unitPrice, StoreViews.Money lineTotal) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record StatusEvent(String dimension, String from, String to, Instant at, String actor, String reasonCode) {
    }

    /** Fulfillment details as submitted. The pickup location is the one shown when the request was made. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Fulfillment(String method, String deliveryAddress, String deliveryInstructions, String preferredDeliveryService,
                              StoreCheckoutTerms.Pickup pickup) {
    }

    /**
     * The customer's own order request (getCustomerOrder, submitCheckout, cancelPendingOrder). {@code deliveryFee} and
     * {@code total} are absent while the seller has not quoted the delivery fee; {@code deliveryFeeStatus} says why.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record CustomerOrder(UUID orderId, String reference, String storeName, String storeSlug, String status, String endReason,
                                List<OrderLine> lines, StoreViews.Money merchandiseTotal, String deliveryFeeStatus,
                                StoreViews.Money deliveryFee, StoreViews.Money total, Fulfillment fulfillment, String paymentMethod,
                                String contactName, String contactPhone, String note, Instant confirmationDeadline, Instant createdAt,
                                Instant endedAt, boolean cancellable, List<StatusEvent> history) {
    }

    /** One row of the customer's order list in a store (listCustomerOrders). */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record CustomerOrderSummary(String reference, String status, StoreViews.Money merchandiseTotal, String deliveryFeeStatus,
                                       StoreViews.Money total, String fulfillmentMethod, int itemCount, Instant createdAt,
                                       Instant confirmationDeadline) {
    }

    public record CustomerOrderPage(List<CustomerOrderSummary> items, String nextCursor) {
    }

    /** Read-only seller view of an order request (getOrder subset, PROMPT-016A; actions come with PROMPT-016B). */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record SellerOrder(UUID orderId, String reference, String status, String endReason, List<OrderLine> lines,
                              StoreViews.Money merchandiseTotal, String deliveryFeeStatus, StoreViews.Money deliveryFee, StoreViews.Money total,
                              Fulfillment fulfillment, String paymentMethod, String contactName, String contactPhone, String note,
                              Instant confirmationDeadline, Instant createdAt, Instant endedAt, List<StatusEvent> history) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record SellerOrderSummary(UUID orderId, String reference, String status, StoreViews.Money merchandiseTotal, String fulfillmentMethod,
                                     int itemCount, String contactName, Instant createdAt, Instant confirmationDeadline) {
    }

    public record SellerOrderPage(List<SellerOrderSummary> items, String nextCursor, int pendingCount) {
    }
}
