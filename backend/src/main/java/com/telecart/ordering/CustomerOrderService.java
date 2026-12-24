package com.telecart.ordering;

import com.telecart.store.PublicStoreService;
import com.telecart.store.StoreCheckoutTerms;
import com.telecart.store.StoreViews;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * The customer's own order requests in one store (PROMPT-016A; FR-ORDER-013, FR-RET-001, BR-D018). Every query filters by
 * the authenticated customer and the store; another customer's or store's order is simply not found.
 */
@Service
public class CustomerOrderService {

    static final int PAGE = 20;
    /** FR-RET-001 reason codes (optional). */
    static final Set<String> CANCEL_REASONS = Set.of("CHANGED_MIND", "ORDERED_BY_MISTAKE", "FOUND_ELSEWHERE", "OTHER");

    private final JdbcClient jdbc;
    private final OrderRecords records;
    private final OrderTransitions transitions;
    private final StoreCheckoutTerms terms;

    public CustomerOrderService(JdbcClient jdbc, OrderRecords records, OrderTransitions transitions, StoreCheckoutTerms terms) {
        this.jdbc = jdbc;
        this.records = records;
        this.transitions = transitions;
        this.terms = terms;
    }

    public OrderViews.CustomerOrderPage list(UUID customerId, PublicStoreService.Shop shop, String cursor) {
        int offset = OrderCursor.decode(cursor);
        List<OrderRecords.Row> rows = jdbc.sql("SELECT " + OrderRecords.COLUMNS + """
                 FROM customer_order WHERE store_id = :s AND customer_id = :c ORDER BY created_at DESC, id DESC LIMIT :lim OFFSET :off
                """).param("s", shop.storeId()).param("c", customerId).param("lim", PAGE + 1).param("off", offset).query(OrderRecords::row).list();
        List<OrderViews.CustomerOrderSummary> items = rows.stream().limit(PAGE).map(r -> new OrderViews.CustomerOrderSummary(r.reference(),
                r.status(), StoreViews.Money.of(r.merchandiseTotal(), r.currency()), r.deliveryFeeStatus(),
                r.orderTotal() == null ? null : StoreViews.Money.of(r.orderTotal(), r.currency()), r.fulfillmentMethod(),
                records.itemCount(r.storeId(), r.id()), r.createdAt(), r.confirmationDeadline())).toList();
        return new OrderViews.CustomerOrderPage(items, rows.size() > PAGE ? OrderCursor.encode(offset + PAGE) : null);
    }

    public OrderViews.CustomerOrder get(UUID customerId, PublicStoreService.Shop shop, String reference) {
        OrderRecords.Row row = records.byReference(shop.storeId(), customerId, reference, false).orElseThrow(OrderErrors::notFound);
        return view(row, shop);
    }

    /**
     * cancelPendingOrder (FR-RET-001): allowed only while the request waits for the seller. Repeating it after it succeeded
     * returns the cancelled order unchanged (state-conditional idempotency); any other state is refused.
     */
    public OrderViews.CustomerOrder cancel(UUID customerId, PublicStoreService.Shop shop, String reference, String reasonCode) {
        if (reasonCode != null && !CANCEL_REASONS.contains(reasonCode)) {
            throw new com.telecart.platform.web.FieldValidationException("reasonCode", "VALIDATION_FAILED", "Choose a reason from the list.");
        }
        OrderRecords.Row row = records.byReference(shop.storeId(), customerId, reference, true).orElseThrow(OrderErrors::notFound);
        if ("CANCELLED".equals(row.status()) && "CUSTOMER_CANCELLED".equals(row.endReason())) {
            return view(row, shop);
        }
        if (!"PENDING_CONFIRMATION".equals(row.status())) {
            throw OrderErrors.invalidTransition(row.status());
        }
        transitions.cancelByCustomer(row, reasonCode);
        return view(records.byId(shop.storeId(), row.id(), false).orElseThrow(), shop);
    }

    private OrderViews.CustomerOrder view(OrderRecords.Row row, PublicStoreService.Shop shop) {
        String name = terms.terms(shop.storeId()).map(StoreCheckoutTerms.Terms::name).orElse(null);
        return records.customerView(row, name, shop.slug());
    }

    /** Opaque offset cursor, as the other list endpoints use. */
    static final class OrderCursor {
        private OrderCursor() {
        }

        static String encode(int offset) {
            return Base64.getUrlEncoder().withoutPadding().encodeToString(String.valueOf(offset).getBytes(StandardCharsets.US_ASCII));
        }

        static int decode(String cursor) {
            if (cursor == null || cursor.isBlank()) {
                return 0;
            }
            try {
                int value = Integer.parseInt(new String(Base64.getUrlDecoder().decode(cursor), StandardCharsets.US_ASCII));
                if (value < 0 || value > 100_000) {
                    throw new IllegalArgumentException();
                }
                return value;
            } catch (IllegalArgumentException e) {
                throw new com.telecart.platform.web.FieldValidationException("cursor", "VALIDATION_FAILED", "Invalid cursor.");
            }
        }
    }
}
