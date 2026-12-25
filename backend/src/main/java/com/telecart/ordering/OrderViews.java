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
                                Instant endedAt, List<OrderQuote> quotes, Instant quoteExpiresAt, Instant confirmedAt,
                                String rejectionReason, boolean cancellable, List<StatusEvent> history, OrderPayment payment,
                                FulfillmentProgress fulfillmentProgress, Boolean mayReportPayment, String pickupCode, Instant completedAt,
                                Instant returnWindowEndsAt, AftersalesViews.CancellationRequestView cancellationRequest,
                                Boolean mayRequestCancellation, AftersalesViews.ReturnEligibilityView returnEligibility,
                                List<AftersalesViews.ReturnRequestView> returnRequests, List<AftersalesViews.RefundView> refunds,
                                Instant stockReleasedAt, String orderKind, String originOrderReference, UUID originOrderId, StoreViews.Money exchangeCredit,
                                List<AftersalesViews.ReplacementOrderSummary> replacementOrders) {
    }

    /**
     * One immutable delivery quote version (PROMPT-016B; FR-ORDER-020, FR-ORDER-023, RD-P02, RD-Q01). The total is computed
     * by the server: merchandise total − discounts + delivery fee.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record OrderQuote(int version, String status, StoreViews.Money merchandiseTotal, StoreViews.Money deliveryFee,
                             StoreViews.Money total, String estimate, Instant issuedAt, Instant expiresAt) {
    }

    /** acceptOrder body. */
    public record OrderActionRequest(Long expectedVersion) {
    }

    /** rejectOrder body: FR-ORDER-006 reason; OTHER needs a note. */
    public record OrderRejectionRequest(Long expectedVersion, String reason, String note) {
    }

    /** createOrderQuote body: the delivery fee as a decimal string in the order currency; the server computes the total. */
    public record OrderQuoteRequest(Long expectedVersion, String deliveryFee, String estimate) {
    }

    /** acceptOrderQuote and declineOrderQuote body. */
    public record QuoteDecisionRequest(Integer quoteVersion) {
    }

    /** One row of the customer's order list in a store (listCustomerOrders). */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record CustomerOrderSummary(String reference, String status, String endReason, StoreViews.Money merchandiseTotal, String deliveryFeeStatus,
                                       StoreViews.Money total, String fulfillmentMethod, int itemCount, Instant createdAt,
                                       Instant quoteExpiresAt, Instant confirmationDeadline, String paymentStatus, String fulfillmentStatus,
                                       String orderKind, String originOrderReference) {
    }

    public record CustomerOrderPage(List<CustomerOrderSummary> items, String nextCursor) {
    }

    /**
     * Seller view of an order request (getOrder and the PROMPT-016B actions; contract schema SellerOrderRequest).
     * {@code allowedActions} lists what the server allows now; every action is checked again. {@code version} is sent
     * back as {@code expectedVersion}.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record SellerOrder(UUID orderId, String reference, String status, String endReason, List<OrderLine> lines,
                              StoreViews.Money merchandiseTotal, String deliveryFeeStatus, StoreViews.Money deliveryFee, StoreViews.Money total,
                              Fulfillment fulfillment, String paymentMethod, String contactName, String contactPhone, String note,
                              Instant confirmationDeadline, Instant createdAt, Instant endedAt, List<OrderQuote> quotes,
                              Instant quoteExpiresAt, Instant confirmedAt, String rejectionReason, String rejectionNote,
                              List<String> allowedActions, long version, List<StatusEvent> history, OrderPayment payment,
                              FulfillmentProgress fulfillmentProgress, Instant completedAt, List<String> duplicateReferenceOrders,
                              AftersalesViews.CancellationRequestView cancellationRequest, List<AftersalesViews.ReturnRequestView> returnRequests,
                              List<AftersalesViews.RefundView> refunds, boolean escalated, Instant stockHoldDeadline, Instant stockReleasedAt,
                              Boolean inspectionPending, List<AftersalesViews.InspectionItem> undeliveredInspection, String orderKind,
                              String originOrderReference, UUID originOrderId, StoreViews.Money exchangeCredit,
                              List<AftersalesViews.ReplacementOrderSummary> replacementOrders, AftersalesViews.CorrectionSummary pendingCorrection,
                              List<AftersalesViews.MissingStockCorrectionResult> missingStockCorrections) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record SellerOrderSummary(UUID orderId, String reference, String status, String endReason, StoreViews.Money merchandiseTotal,
                                     String fulfillmentMethod,
                                     int itemCount, String contactName, Instant createdAt, Instant quoteExpiresAt,
                                     Instant confirmationDeadline, String paymentStatus, String fulfillmentStatus, String orderKind,
                                     String originOrderReference) {
    }

    public record SellerOrderPage(List<SellerOrderSummary> items, String nextCursor, int pendingCount) {
    }

    // ---------------------------------------------------------------- PROMPT-016C: payment and fulfillment

    /** Payment part of an order (SM-05; contract OrderPayment). Amounts are in the order currency unless stated. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record OrderPayment(String status, String method, StoreViews.Money amountDue, Instant deadline, Instant reconciliationDeadline,
                               Instant reportedAt, String reportedReference, Instant verifiedAt, String verifiedReference,
                               String rejectionReason, PaymentMismatchView mismatch, StoreViews.Money cashReceived,
                               StoreViews.Money cashDifference, RefundObligationView refundObligation, StoreViews.Money cashOutstanding,
                               StoreViews.Money cashExcess, StoreViews.Money cashExcessOwed) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record PaymentMismatchView(String kind, StoreViews.Money amountReceived, Instant recordedAt) {
    }

    /** The most recent refund obligation (the full list is in {@code refunds}). TeleCart holds no funds. */
    public record RefundObligationView(StoreViews.Money amount, String reason, Instant createdAt) {
    }

    /** Fulfillment part of an order (SM-06; contract OrderFulfillmentProgress). */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record FulfillmentProgress(String status, Instant preparingAt, Instant readyAt, Instant collectionDeadline, Instant dispatchedAt,
                                      Instant outForDeliveryAt, Instant deliveredAt, Instant collectedAt, Boolean collectedWithOverride,
                                      String deliveryFailure, Integer deliveryAttempts, Instant returnedAt, Instant pickupCodeLockedUntil) {
    }

    /**
     * getPaymentInstructions: the immutable snapshot (FR-PAY-029). {@code accountNumber} (bank transfer) is the full number,
     * given only to the order's customer while payment is due; otherwise only the masked form.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record PaymentInstructions(String method, String accountName, String bankName, String accountNumberMasked, String accountNumber,
                                      Boolean khqrImageAvailable, StoreViews.Money amount, String reference, Instant deadline,
                                      UUID snapshotId) {
        @Override
        public String toString() {
            return "PaymentInstructions[" + method + ", " + snapshotId + ", <redacted>]";
        }
    }

    /** submitPaymentEvidence body (RD-T02): the customer's report; never proof of payment. */
    public record PaymentReport(String transactionReference) {
    }

    public record PaymentChecklist(Boolean fundsInOwnAccount, Boolean amountMatches, Boolean currencyMatches, Boolean recipientMatches) {
    }

    public record PaymentVerificationRequest(Long expectedVersion, String amountReceived, PaymentChecklist checklist, String transactionReference,
                                             Boolean acknowledgeDuplicateReference, String note) {
    }

    public record PaymentEvidenceRejectionRequest(Long expectedVersion, String reasonCode, String note) {
    }

    public record PaymentMismatchRequest(Long expectedVersion, String kind, String amountReceived, String currencyReceived, String note) {
    }

    public record OrderNoteRequest(Long expectedVersion, String note) {
    }

    public record LatePaymentRequest(Long expectedVersion, String amountReceived, String currencyReceived, String transactionReference,
                                     String note) {
    }

    public record CashCollectionRequest(Long expectedVersion, String amountReceived, String note) {
    }

    public record DeliveryFailureRequest(Long expectedVersion, String reasonCode, String note) {
    }

    public record RedeliveryAttemptRequest(Long expectedVersion, String customerAgreementNote) {
    }

    /** recordCollection body (RD-T03): the pickup code or an override reason; cash for cash on pickup. */
    public record CollectionRequest(Long expectedVersion, String pickupCode, String overrideReason, String cashAmountReceived) {
        @Override
        public String toString() {
            return "CollectionRequest[" + expectedVersion + ", <redacted>]";
        }
    }
}
