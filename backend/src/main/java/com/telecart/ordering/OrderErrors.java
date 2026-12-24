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
}
