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
}
