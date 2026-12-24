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
}
