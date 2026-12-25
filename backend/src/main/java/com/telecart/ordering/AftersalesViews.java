package com.telecart.ordering;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.telecart.store.StoreViews;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * API views and request bodies of the after-sales exceptions (PROMPT-017; contract schemas CancellationRequest, ReturnRequest,
 * ReturnEligibility, Refund, OrderEscalation and their request bodies). Amounts are always in the order currency unless the
 * refund records another currency (a mismatch or late payment received in another currency).
 */
public final class AftersalesViews {

    private AftersalesViews() {
    }

    // ---------------------------------------------------------------- cancellation requests (SM-08)

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record CancellationRequestView(UUID requestId, UUID orderId, String orderReference, String status, String reasonCode, String note,
                                          String decisionNote, Instant createdAt, Instant decidedAt) {
    }

    public record CancellationRequestCreate(String reasonCode, String note) {
    }

    public record CancellationRequestPage(List<CancellationRequestView> items, String nextCursor) {
    }

    // ---------------------------------------------------------------- returns (SM-09)

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ReturnItemView(UUID lineId, StoreViews.LocalizedText productName, StoreViews.LocalizedText variantLabel, int quantity,
                                 Integer receivedQuantity, Integer sellableQuantity, Integer notSellableQuantity) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ReturnRequestView(UUID returnId, UUID orderId, String orderReference, String kind, String status, String reasonCode, String basis,
                                    String note, Instant eligibleUntil, String decisionNote, List<ReturnItemView> items, Instant createdAt,
                                    Instant decidedAt, Instant receivedAt, Instant inspectedAt, Instant resolvedAt, String resolution, UUID refundId,
                                    List<String> allowedActions, List<ExchangeProposalView> proposals, ReplacementOrderSummary replacementOrder) {
    }

    // ---------------------------------------------------------------- exchanges (PROMPT-017.1, RD-V02)

    /** {@code available}: seller views of OPEN proposals only (shown, never reserved). */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ExchangeProposalItemView(UUID skuId, StoreViews.LocalizedText productName, StoreViews.LocalizedText variantLabel, int quantity,
                                           StoreViews.Money unitPrice, StoreViews.Money lineTotal, Integer available) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ExchangeProposalView(UUID proposalId, int number, String status, List<ExchangeProposalItemView> items,
                                       StoreViews.Money creditValue, StoreViews.Money replacementValue, StoreViews.Money deliveryFee,
                                       StoreViews.Money additionalPayment, StoreViews.Money refundDifference, String fulfillmentMethod,
                                       List<String> paymentMethods, String note, Instant issuedAt, Instant expiresAt, Instant decidedAt,
                                       String replacementOrderReference, List<String> allowedActions) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ReplacementOrderSummary(UUID orderId, String orderReference, String status, String paymentStatus, String fulfillmentStatus,
                                          StoreViews.Money orderTotal, UUID returnId) {
    }

    public record ExchangeItemInput(UUID skuId, Integer quantity) {
    }

    public record ExchangeProposalCreate(Long expectedVersion, List<ExchangeItemInput> items, String fulfillmentMethod, String deliveryFee,
                                         String note) {
    }

    public record ExchangeAcceptance(String paymentMethod) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record FaultClaimEligibility(boolean available, List<String> reasonCodes) {
    }

    public record ReturnableLine(UUID lineId, int returnableQuantity) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ReturnEligibilityView(boolean eligible, Instant eligibleUntil, List<String> kinds, List<String> reasonCodes,
                                        List<ReturnableLine> lines, String notEligibleReason, FaultClaimEligibility faultClaim) {
    }

    public record ReturnItemInput(UUID lineId, Integer quantity) {
    }

    public record ReturnRequestCreate(String kind, String reasonCode, String note, List<ReturnItemInput> items) {
    }

    public record ReturnDecisionRequest(Long expectedVersion, String decision, String note) {
    }

    public record ReceivedItem(UUID lineId, Integer receivedQuantity) {
    }

    public record ReturnReceiptRequest(Long expectedVersion, List<ReceivedItem> items) {
    }

    /** One inspected line: sellable units restock once, not sellable units are kept as a record (FR-INV-021, FR-INV-024). */
    public record InspectionItem(UUID lineId, Integer sellableQuantity, Integer notSellableQuantity) {
    }

    public record ReturnInspection(Long expectedVersion, List<InspectionItem> items) {
    }

    public record ReturnResolution(Long expectedVersion, String note) {
    }

    public record ReturnRequestPage(List<ReturnRequestView> items, String nextCursor) {
    }

    // ---------------------------------------------------------------- refunds (SM-10)

    /** A refund obligation. TeleCart records what the seller owes and reports; it never moves or holds the money. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record RefundView(UUID refundId, UUID orderId, String orderReference, String reason, String status, StoreViews.Money amount,
                             StoreViews.Money merchandiseAmount, StoreViews.Money deliveryFeeAmount, String fault, UUID returnId,
                             StoreViews.Money refundedAmount, String method, String reference, LocalDate refundedOn, Instant createdAt,
                             Instant acknowledgeDueAt, Instant initiateDueAt, boolean overdue, Instant acknowledgedAt, Instant initiatedAt,
                             Instant completedAt, Instant failedAt, String failureNote, Instant disputedAt, String disputeReason, String disputeNote,
                             Instant closedAt, String closureNote, boolean disputeOpen, Boolean sellerReported, List<String> allowedActions,
                             Long initiateCalendarVersion, Boolean calendarYearConfigured, CorrectionSummary pendingCorrection, UUID proposalId) {
    }

    // ---------------------------------------------------------------- financial corrections (PROMPT-017.1, RD-V07)

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record CorrectionSummary(UUID correctionId, String kind, String status, UUID refundId, StoreViews.Money originalAmount,
                                    StoreViews.Money proposedAmount, String reason, Instant requestedAt, Instant decidedAt, String decisionNote) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record CorrectionDetail(UUID correctionId, String kind, String status, StoreViews.Money originalAmount, StoreViews.Money proposedAmount,
                                   StoreViews.Money differenceBefore, StoreViews.Money differenceAfter, RefundView refund, String reason,
                                   Instant requestedAt, Instant decidedAt, String decisionNote) {
    }

    public record RefundCorrectionCreate(Long expectedVersion, String proposedAmount, String reason) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record MissingStockCorrectionResult(UUID lineId, int requestedQuantity, int appliedQuantity, int unappliedQuantity, String reason) {
    }

    public record RefundList(List<RefundView> items) {
    }

    public record RefundPage(List<RefundView> items, String nextCursor) {
    }

    public record RefundProgress(Long expectedVersion, String action, String note) {
    }

    public record RefundCompletion(Long expectedVersion, String amount, String method, String refundedOn, String reference, String note) {
    }

    public record RefundDisputeRequest(String reasonCode, String note) {
    }

    // ---------------------------------------------------------------- order-level exceptions

    public record CashAdjustmentRequest(Long expectedVersion, String kind, String amount, String note) {
    }

    public record MissingLine(UUID lineId, Integer missingQuantity) {
    }

    public record MissingStockCancellation(Long expectedVersion, List<MissingLine> lines, String note) {
    }

    // ---------------------------------------------------------------- administrator escalation cases

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record OrderEscalationSummary(UUID escalationId, String kind, String status, String reasonCode, UUID storeId, String storeName,
                                         UUID orderId, String orderReference, String orderStatus, String paymentStatus, String sellerRestriction,
                                         Instant openedAt, Instant stockHoldDeadline, Instant stockReleasedAt) {
    }

    public record OrderEscalationPage(List<OrderEscalationSummary> items, String nextCursor) {
    }

    public record EscalationNote(String action, String note, Instant createdAt) {
    }

    /** Case-bound view: no customer contact details, address or payment account numbers. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record OrderEscalationView(UUID escalationId, String kind, String status, String reasonCode, UUID storeId, String storeName, UUID orderId,
                                      String orderReference, String orderStatus, String paymentStatus, String sellerRestriction, Instant openedAt,
                                      Instant stockHoldDeadline, Instant stockReleasedAt, long version, String paymentMethod,
                                      StoreViews.Money orderTotal, Instant payableAt, Instant paymentDeadline, Instant reconciliationDeadline,
                                      String reservationStatus, Integer reservedUnits, String reportedReference, StoreViews.Money verifiedAmount,
                                      StoreViews.Money mismatchAmount, StoreViews.Money cashReceived, StoreViews.Money cashDifference,
                                      List<RefundView> refunds, Integer openObligations, List<OrderViews.StatusEvent> history,
                                      List<EscalationNote> notes, String resolutionCode, String resolutionNote, Instant resolvedAt,
                                      List<String> allowedActions, CorrectionDetail correction, ReturnRequestView returnRequest) {
    }

    public record OrderEscalationAction(Long expectedVersion, String action, String note, String resolutionCode) {
    }
}
