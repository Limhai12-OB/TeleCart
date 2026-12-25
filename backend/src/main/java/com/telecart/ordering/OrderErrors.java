package com.telecart.ordering;

import com.telecart.platform.web.BusinessRuleViolation;
import org.springframework.http.HttpStatus;

/** Stable refusals of the ordering module (TD-007 §5). */
final class OrderErrors {

    private OrderErrors() {
    }

    /** Also used for another customer's or another store's order: existence is never disclosed (BR-D018). */
    static BusinessRuleViolation notFound() {
        return new BusinessRuleViolation(HttpStatus.NOT_FOUND, "NOT_FOUND", "The requested resource was not found.");
    }

    static BusinessRuleViolation invalidTransition(String current) {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION",
                "This order can no longer be changed this way.", java.util.Map.of("currentStatus", current));
    }

    /** The caller acted on a stale view (expectedVersion differs). */
    static BusinessRuleViolation orderChanged(long current) {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "ORDER_CHANGED", "This order changed. Refresh it and try again.",
                java.util.Map.of("currentVersion", current));
    }

    static BusinessRuleViolation confirmationDeadlinePassed() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "CONFIRMATION_DEADLINE_PASSED",
                "The time to answer this request has passed.");
    }

    static BusinessRuleViolation quoteExpired() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "QUOTE_EXPIRED", "This delivery quote has expired.");
    }

    static BusinessRuleViolation quoteSuperseded() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "QUOTE_SUPERSEDED",
                "The seller changed the delivery quote. Review the latest one.");
    }

    static BusinessRuleViolation quoteRevisionLimit() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "QUOTE_REVISION_LIMIT",
                "The delivery quote can be revised at most twice.");
    }

    static BusinessRuleViolation quoteRequired() {
        return new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "QUOTE_REQUIRED",
                "Delivery orders are confirmed by sending the delivery fee quote.");
    }

    static BusinessRuleViolation quoteNotApplicable() {
        return new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "QUOTE_NOT_APPLICABLE",
                "Pickup orders have no delivery fee to quote.");
    }

    static BusinessRuleViolation sellerRestricted() {
        return new BusinessRuleViolation(HttpStatus.FORBIDDEN, "SELLER_RESTRICTED",
                "Your account is restricted, so you cannot confirm or quote orders. You can still reject them. Contact TeleCart support.");
    }

    static BusinessRuleViolation storeSuspended() {
        return new BusinessRuleViolation(HttpStatus.FORBIDDEN, "STORE_SUSPENDED",
                "This store is suspended, so orders cannot be confirmed or quoted. Contact TeleCart support.");
    }

    static BusinessRuleViolation accountLockedDown() {
        return new BusinessRuleViolation(HttpStatus.FORBIDDEN, "ACCOUNT_LOCKED_DOWN",
                "This account is locked for security review. Contact TeleCart support.");
    }

    // ---------------------------------------------------------------- PROMPT-016C

    static BusinessRuleViolation paymentMethodUnavailable() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "PAYMENT_METHOD_UNAVAILABLE",
                "The payment method of this order is not available now. Check the store's payment settings.");
    }

    static BusinessRuleViolation paymentAmountMismatch() {
        return new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "PAYMENT_AMOUNT_MISMATCH",
                "The amount received is not the amount due. Record a payment mismatch instead.");
    }

    static BusinessRuleViolation paymentAmountMatches() {
        return new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "PAYMENT_AMOUNT_MATCHES",
                "The amount received equals the amount due. Verify the payment instead.");
    }

    static BusinessRuleViolation paymentMismatchUnresolved() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "PAYMENT_MISMATCH_UNRESOLVED",
                "A currency mismatch cannot be settled by a balance payment. Cancel the order and refund the amount received.");
    }

    static BusinessRuleViolation duplicatePaymentReference(java.util.List<String> references) {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "DUPLICATE_PAYMENT_REFERENCE",
                "This transaction reference was already used for another verified payment in this store. Check it and confirm to continue.",
                java.util.Map.of("orders", references));
    }

    static BusinessRuleViolation paymentNotVerified() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "PAYMENT_NOT_VERIFIED",
                "The payment of this order is not verified yet.");
    }

    static BusinessRuleViolation pickupCodeInvalid(int attemptsLeft) {
        return new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "PICKUP_CODE_INVALID",
                "This pickup code is not correct.", java.util.Map.of("attemptsLeft", attemptsLeft));
    }

    static BusinessRuleViolation pickupCodeLocked(java.time.Instant until) {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "PICKUP_CODE_LOCKED",
                "Too many wrong pickup codes. Try again later or record the collection with a reason.",
                java.util.Map.of("lockedUntil", until.toString()));
    }

    static BusinessRuleViolation collectionDeadlineNotReached() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "COLLECTION_DEADLINE_NOT_REACHED",
                "The collection deadline of this order has not passed yet.");
    }

    static BusinessRuleViolation cashAlreadyRecorded() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "CASH_ALREADY_RECORDED", "Cash for this order was already recorded.");
    }

    // ---------------------------------------------------------------- PROMPT-017

    /** RD-U05: strict lockdown (Security lockdown or deactivated): every seller mutation is refused. */
    static BusinessRuleViolation sellerLockedDown() {
        return new BusinessRuleViolation(HttpStatus.FORBIDDEN, "SELLER_LOCKED_DOWN",
                "This account is locked for security review, so orders cannot be changed. Contact TeleCart support.");
    }

    static BusinessRuleViolation cancellationNotAllowedAfterHandover() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "CANCELLATION_NOT_ALLOWED_AFTER_HANDOVER",
                "This order was already handed over. Request a return after you receive it instead.");
    }

    static BusinessRuleViolation cancellationRequestExists() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "CANCELLATION_REQUEST_EXISTS", "A cancellation request for this order is already open.");
    }

    /** Dispatch and collection wait while the customer's cancellation request is open (SM-08). */
    static BusinessRuleViolation cancellationRequestPending() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "CANCELLATION_REQUEST_PENDING",
                "The customer asked to cancel this order. Approve or decline the request first.");
    }

    static BusinessRuleViolation paymentDecisionRequired() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "PAYMENT_DECISION_REQUIRED",
                "Decide the customer's payment first (verify it, reject it or record a mismatch).");
    }

    static BusinessRuleViolation returnNotEligible(HttpStatus status, String reason) {
        return new BusinessRuleViolation(status, "RETURN_NOT_ELIGIBLE", "This order cannot be returned this way.",
                java.util.Map.of("reason", reason));
    }

    static BusinessRuleViolation returnQuantityExceeded(java.util.UUID lineId, int returnable) {
        return new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "RETURN_QUANTITY_EXCEEDED",
                "You asked to return more units than can still be returned.", java.util.Map.of("lineId", lineId.toString(), "returnable", returnable));
    }

    static BusinessRuleViolation returnRequestExists() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "RETURN_REQUEST_EXISTS", "A return request for this order is already open.");
    }

    // ---------------------------------------------------------------- PROMPT-017.1

    /** An OPEN or ACCEPTED exchange proposal exists for the request (EXCHANGE_SETTLEMENT_PENDING is retired). */
    static BusinessRuleViolation exchangeInProgress() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "EXCHANGE_IN_PROGRESS",
                "An exchange proposal for this request is open or accepted. Wait for it to end first.");
    }

    static BusinessRuleViolation currencyMismatch() {
        return new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "CURRENCY_MISMATCH",
                "Replacement items must be priced in the order currency.");
    }

    static BusinessRuleViolation replacementUnavailable(java.util.List<String> skuIds) {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "REPLACEMENT_UNAVAILABLE",
                "Some replacement items are not available in that quantity now.", java.util.Map.of("skuIds", skuIds));
    }

    static BusinessRuleViolation exchangeQuantityExceeded(int received) {
        return new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "EXCHANGE_QUANTITY_EXCEEDED",
                "A replacement can have at most as many units as were received back.", java.util.Map.of("receivedUnits", received));
    }

    static BusinessRuleViolation proposalNotOpen() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "PROPOSAL_NOT_OPEN", "This exchange proposal is no longer open.");
    }

    static BusinessRuleViolation proposalExpired() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "PROPOSAL_EXPIRED", "This exchange proposal has expired.");
    }

    static BusinessRuleViolation correctionPending() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "CORRECTION_PENDING",
                "A financial correction for this order is waiting for an administrator. Try again after it is decided.");
    }

    static BusinessRuleViolation correctionStale() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "CORRECTION_STALE",
                "The order changed after this correction was proposed, so it can no longer be applied.");
    }

    static BusinessRuleViolation holidayExists() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "HOLIDAY_EXISTS", "A public holiday on this date already exists.");
    }

    static BusinessRuleViolation missingQuantityExceeded(java.util.UUID lineId, int quantity) {
        return new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "MISSING_QUANTITY_EXCEEDED",
                "The missing quantity is more than the order line.", java.util.Map.of("lineId", lineId.toString(), "quantity", quantity));
    }

    static BusinessRuleViolation refundExceedsRefundable() {
        return new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "REFUND_EXCEEDS_REFUNDABLE",
                "This is more than the customer is owed.");
    }

    static BusinessRuleViolation refundAmountMismatch() {
        return new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "REFUND_AMOUNT_MISMATCH",
                "Record the full amount owed. A partial refund leaves the customer short.");
    }

    static BusinessRuleViolation noCashDifference() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "NO_CASH_DIFFERENCE", "The cash recorded already equals the order total.");
    }

    static BusinessRuleViolation escalationChanged(long current) {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "ESCALATION_CHANGED", "This case changed. Refresh it and try again.",
                java.util.Map.of("currentVersion", current));
    }

    static BusinessRuleViolation escalationNotResolvable() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "ESCALATION_NOT_RESOLVABLE",
                "The underlying problem is not resolved yet, so this case cannot be closed.");
    }

    /** OI-097: the stock hold ended; a payment established now is recorded as a late payment and refunded. */
    static BusinessRuleViolation stockReleased() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "STOCK_RELEASED",
                "The items were released because the payment was not confirmed within the maximum hold time. Record a late payment instead.");
    }
}
