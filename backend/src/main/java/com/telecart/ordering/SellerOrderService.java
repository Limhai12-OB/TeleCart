package com.telecart.ordering;

import com.telecart.platform.web.FieldValidationException;
import com.telecart.seller.SellerStanding;
import com.telecart.store.StoreCheckoutTerms;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Seller order actions (PROMPT-016B; FR-ORDER-005, FR-ORDER-006, FR-ORDER-020 to FR-ORDER-023, RD-G06, RD-O04 to RD-O06,
 * RD-P02, RD-Q01, RD-R01). Every method runs in the owned store's tenant transaction (StoreAccess) and locks the order row
 * before checking anything that depends on its state, so a concurrent customer cancellation, quote decision or expiry
 * serializes with the action and exactly one outcome wins.
 *
 * <p>Check order: the order exists in this store (else 404); the seller's standing; the state; the caller's
 * {@code expectedVersion} (stale views are refused with ORDER_CHANGED); then the action's own rules.
 */
@Service
class SellerOrderService {

    static final Set<String> REJECTION_REASONS = Set.of("OUT_OF_STOCK", "CANNOT_DELIVER_TO_AREA", "OTHER");
    static final int MAX_NOTE = 500;

    private final OrderRecords records;
    private final OrderTransitions transitions;
    private final StoreCheckoutTerms terms;
    private final SellerStanding standing;

    SellerOrderService(OrderRecords records, OrderTransitions transitions, StoreCheckoutTerms terms, SellerStanding standing) {
        this.records = records;
        this.transitions = transitions;
        this.terms = terms;
        this.standing = standing;
    }

    /** getOrder. */
    OrderViews.SellerOrder view(UUID sellerId, UUID storeId, UUID orderId) {
        OrderRecords.Row row = records.byId(storeId, orderId, false).orElseThrow(OrderErrors::notFound);
        return records.sellerView(row, mayConfirmOrQuote(sellerId, storeId), mayReject(sellerId));
    }

    /** acceptOrder: a pending pickup request becomes Confirmed (delivery requests need a quote). */
    OrderViews.SellerOrder confirm(UUID sellerId, UUID storeId, UUID orderId, OrderViews.OrderActionRequest body) {
        long expected = expectedVersion(body == null ? null : body.expectedVersion());
        OrderRecords.Row order = records.byId(storeId, orderId, true).orElseThrow(OrderErrors::notFound);
        requireConfirmOrQuoteStanding(sellerId, storeId);
        requireState(order, OrderTransitions.PENDING);
        requireVersion(order, expected);
        if (!order.pickup()) {
            throw OrderErrors.quoteRequired();
        }
        requireBeforeConfirmationDeadline(order);
        transitions.confirm(order, sellerId);
        return reread(sellerId, storeId, orderId);
    }

    /**
     * rejectOrder: a pending request, or an awaiting-acceptance order whose quote the seller withdraws, becomes Rejected.
     * Allowed for Restricted sellers (RD-G06); refused under security lockdown.
     */
    OrderViews.SellerOrder reject(UUID sellerId, UUID storeId, UUID orderId, OrderViews.OrderRejectionRequest body) {
        long expected = expectedVersion(body == null ? null : body.expectedVersion());
        String reason = body.reason();
        if (reason == null || !REJECTION_REASONS.contains(reason)) {
            throw new FieldValidationException("reason", "VALIDATION_FAILED", "Choose a reason from the list.");
        }
        String note = body.note() == null || body.note().isBlank() ? null : body.note().strip();
        if (note != null && (note.length() > MAX_NOTE || note.chars().anyMatch(c -> Character.isISOControl(c) && c != '\n'))) {
            throw new FieldValidationException("note", "VALIDATION_FAILED", "Use at most " + MAX_NOTE + " characters.");
        }
        if ("OTHER".equals(reason) && note == null) {
            throw new FieldValidationException("note", "VALIDATION_FAILED", "Add a short note for your records.");
        }
        OrderRecords.Row order = records.byId(storeId, orderId, true).orElseThrow(OrderErrors::notFound);
        if (!mayReject(sellerId)) {
            throw OrderErrors.accountLockedDown();
        }
        if (!OrderTransitions.PENDING.equals(order.status()) && !OrderTransitions.AWAITING.equals(order.status())) {
            throw OrderErrors.invalidTransition(order.status());
        }
        requireVersion(order, expected);
        // A passed deadline ends the order by expiry, not by rejection (review finding 5): the end reason stays
        // CONFIRMATION_DEADLINE_PASSED or QUOTE_EXPIRED when the expiry job has not run yet.
        if (OrderTransitions.PENDING.equals(order.status())) {
            requireBeforeConfirmationDeadline(order);
        } else {
            Instant now = transitions.now();
            boolean live = records.quotes(storeId, orderId).stream()
                    .anyMatch(q -> q.open() && now.isBefore(q.expiresAt()));
            if (!live) {
                throw OrderErrors.quoteExpired();
            }
        }
        transitions.reject(order, sellerId, reason, note);
        return reread(sellerId, storeId, orderId);
    }

    /**
     * createOrderQuote: version 1 from Pending confirmation within the confirmation deadline; versions 2 and 3 from Awaiting
     * acceptance while the current version has not expired. Delivery orders only.
     */
    OrderViews.SellerOrder quote(UUID sellerId, UUID storeId, UUID orderId, OrderViews.OrderQuoteRequest body) {
        long expected = expectedVersion(body == null ? null : body.expectedVersion());
        String estimate = OrderQuotes.estimate(body.estimate());
        OrderRecords.Row order = records.byId(storeId, orderId, true).orElseThrow(OrderErrors::notFound);
        // The currency comes from the order, so the amount is validated once the order is known.
        BigDecimal fee = OrderQuotes.fee(body.deliveryFee(), order.currency());
        requireConfirmOrQuoteStanding(sellerId, storeId);
        if (order.pickup()) {
            throw OrderErrors.quoteNotApplicable();
        }
        Instant now = transitions.now();
        List<OrderRecords.QuoteRow> quotes = records.quotes(storeId, orderId);
        switch (order.status()) {
            case OrderTransitions.PENDING -> {
                requireVersion(order, expected);
                requireBeforeConfirmationDeadline(order);
            }
            case OrderTransitions.AWAITING -> {
                requireVersion(order, expected);
                OrderRecords.QuoteRow open = quotes.stream().filter(OrderRecords.QuoteRow::open).findFirst()
                        .orElseThrow(() -> new IllegalStateException("Awaiting acceptance without an open quote"));
                if (open.version() >= OrderQuotes.MAX_VERSION) {
                    throw OrderErrors.quoteRevisionLimit();
                }
                if (!now.isBefore(open.expiresAt())) {
                    throw OrderErrors.quoteExpired();
                }
            }
            default -> throw OrderErrors.invalidTransition(order.status());
        }
        transitions.issueQuote(order, quotes, sellerId, fee, estimate);
        return reread(sellerId, storeId, orderId);
    }

    // ---------------------------------------------------------------- guards

    /** Rejection is allowed for Restricted sellers (RD-G06) and refused under lockdown or deactivation. */
    private boolean mayReject(UUID sellerId) {
        String restriction = standing.restriction(sellerId);
        return !"SECURITY_LOCKDOWN".equals(restriction) && !"DEACTIVATED".equals(restriction);
    }

    private boolean mayConfirmOrQuote(UUID sellerId, UUID storeId) {
        return "ACTIVE".equals(standing.restriction(sellerId))
                && !terms.terms(storeId).map(t -> "SUSPENDED".equals(t.status())).orElse(true);
    }

    private void requireConfirmOrQuoteStanding(UUID sellerId, UUID storeId) {
        if (terms.terms(storeId).map(t -> "SUSPENDED".equals(t.status())).orElse(true)) {
            throw OrderErrors.storeSuspended();
        }
        // Any standing other than Active (Restricted, and also lockdown, whose sessions are revoked anyway) refuses.
        if (!"ACTIVE".equals(standing.restriction(sellerId))) {
            throw OrderErrors.sellerRestricted();
        }
    }

    private static void requireState(OrderRecords.Row order, String state) {
        if (!state.equals(order.status())) {
            throw OrderErrors.invalidTransition(order.status());
        }
    }

    private static void requireVersion(OrderRecords.Row order, long expected) {
        if (order.version() != expected) {
            throw OrderErrors.orderChanged(order.version());
        }
    }

    private void requireBeforeConfirmationDeadline(OrderRecords.Row order) {
        if (!order.confirmationDeadline().isAfter(transitions.now())) {
            throw OrderErrors.confirmationDeadlinePassed();
        }
    }

    private static long expectedVersion(Long value) {
        if (value == null || value < 0) {
            throw new FieldValidationException("expectedVersion", "VALIDATION_FAILED", "Refresh the order and try again.");
        }
        return value;
    }

    private OrderViews.SellerOrder reread(UUID sellerId, UUID storeId, UUID orderId) {
        return view(sellerId, storeId, orderId);
    }
}
