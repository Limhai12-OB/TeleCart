package com.telecart.ordering;


import com.telecart.platform.crypto.SecretBox;
import com.telecart.platform.storage.StoredObjects;
import com.telecart.store.PublicStoreService;
import com.telecart.store.StoreCheckoutTerms;
import com.telecart.store.StoreViews;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import java.util.Optional;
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
    private final OrderSettlement settlement;
    private final SecretBox secrets;
    private final StoredObjects objects;

    public CustomerOrderService(JdbcClient jdbc, OrderRecords records, OrderTransitions transitions, StoreCheckoutTerms terms,
                                OrderSettlement settlement, SecretBox secrets, StoredObjects objects) {
        this.jdbc = jdbc;
        this.records = records;
        this.transitions = transitions;
        this.terms = terms;
        this.settlement = settlement;
        this.secrets = secrets;
        this.objects = objects;
    }

    // ---------------------------------------------------------------- PROMPT-016C: payment

    /**
     * getPaymentInstructions (FR-PAY-006, FR-PAY-029): the immutable snapshot of an online-payment order, to its own customer
     * only. The full bank account number is given only while the payment is due (before the payment deadline); afterwards
     * only the masked form. Cash orders and orders not yet payable have no instructions (404).
     */
    public OrderViews.PaymentInstructions paymentInstructions(UUID customerId, PublicStoreService.Shop shop, String reference) {
        OrderRecords.Row row = records.byReference(shop.storeId(), customerId, reference, false).orElseThrow(OrderErrors::notFound);
        if (!row.online() || row.s().payableAt() == null) {
            throw OrderErrors.notFound();
        }
        OrderRecords.Instruction i = records.instruction(row.storeId(), row.id()).orElseThrow(OrderErrors::notFound);
        boolean due = OrderGuards.paymentDue(row, transitions.now());
        String full = due && i.accountNumberCiphertext() != null
                ? new String(secrets.open(i.accountNumberCiphertext(), OrderPaymentStart.INSTRUCTIONS_AAD + i.id()), StandardCharsets.UTF_8) : null;
        return new OrderViews.PaymentInstructions(i.method(), i.accountName(), i.bankName(), i.last4() == null ? null : "•••• " + i.last4(), full,
                i.khqrObjectId() != null, StoreViews.Money.of(i.amount(), i.currency()), i.reference(), row.s().paymentDeadline(), i.id());
    }

    /** The KHQR image bytes of the snapshot (getPaymentKhqrImage): to its own customer while the payment is due; else empty. */
    public Optional<KhqrImage> khqrImage(UUID customerId, PublicStoreService.Shop shop, String reference) {
        return records.byReference(shop.storeId(), customerId, reference, false)
                .filter(row -> OrderGuards.paymentDue(row, transitions.now()))
                .flatMap(row -> records.instruction(row.storeId(), row.id()))
                .filter(i -> i.khqrObjectId() != null)
                .flatMap(i -> objects.find(i.khqrObjectId()))
                .filter(o -> shop.storeId().equals(o.storeId()))
                .map(o -> new KhqrImage(o.contentType(), objects.read(o)));
    }

    public record KhqrImage(String contentType, byte[] bytes) {
    }

    /** submitPaymentEvidence (RD-T02): "I have paid" with an optional reference; recorded in the request's transaction. */
    public OrderViews.CustomerOrder reportPayment(UUID customerId, PublicStoreService.Shop shop, String reference, OrderViews.PaymentReport body,
                                                  com.telecart.platform.idempotency.IdempotentCommands.Completion completion) {
        String transactionReference = OrderSettlement.reference(body == null ? null : body.transactionReference(), "transactionReference");
        OrderRecords.Row row = records.byReference(shop.storeId(), customerId, reference, true).orElseThrow(OrderErrors::notFound);
        settlement.report(row, transactionReference);
        OrderViews.CustomerOrder view = view(records.byId(shop.storeId(), row.id(), false).orElseThrow(), shop);
        completion.complete(201, view, row.id());
        return view;
    }

    public OrderViews.CustomerOrderPage list(UUID customerId, PublicStoreService.Shop shop, String cursor) {
        int offset = OrderCursor.decode(cursor);
        List<OrderRecords.Row> rows = jdbc.sql("SELECT " + OrderRecords.COLUMNS + """
                 FROM customer_order WHERE store_id = :s AND customer_id = :c ORDER BY created_at DESC, id DESC LIMIT :lim OFFSET :off
                """).param("s", shop.storeId()).param("c", customerId).param("lim", PAGE + 1).param("off", offset).query(OrderRecords::row).list();
        List<OrderViews.CustomerOrderSummary> items = rows.stream().limit(PAGE).map(r -> new OrderViews.CustomerOrderSummary(r.reference(),
                r.status(), r.endReason(), StoreViews.Money.of(r.merchandiseTotal(), r.currency()), r.deliveryFeeStatus(),
                r.orderTotal() == null ? null : StoreViews.Money.of(r.orderTotal(), r.currency()), r.fulfillmentMethod(),
                records.itemCount(r.storeId(), r.id()), r.createdAt(), r.quoteExpiresAt(), r.confirmationDeadline(), r.paymentStatus(),
                r.fulfillmentStatus())).toList();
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

    /**
     * acceptOrderQuote (FR-ORDER-021, RD-O05): the customer accepts the latest open quote before it expires. Repeating a
     * successful acceptance of the same version returns the confirmed order (state-conditional idempotency).
     */
    public OrderViews.CustomerOrder acceptQuote(UUID customerId, PublicStoreService.Shop shop, String reference, Integer quoteVersion) {
        int version = quoteVersion(quoteVersion);
        OrderRecords.Row row = records.byReference(shop.storeId(), customerId, reference, true).orElseThrow(OrderErrors::notFound);
        if ("CONFIRMED".equals(row.status()) && decided(row, "ACCEPTED", version)) {
            return view(row, shop);
        }
        OrderRecords.QuoteRow open = decidable(row, version);
        transitions.acceptQuote(row, open);
        return view(records.byId(shop.storeId(), row.id(), false).orElseThrow(), shop);
    }

    /**
     * declineOrderQuote: the customer declines the latest open quote; the order is cancelled and its reservations released.
     * Repeating a successful decline of the same version returns the cancelled order.
     */
    public OrderViews.CustomerOrder declineQuote(UUID customerId, PublicStoreService.Shop shop, String reference, Integer quoteVersion) {
        int version = quoteVersion(quoteVersion);
        OrderRecords.Row row = records.byReference(shop.storeId(), customerId, reference, true).orElseThrow(OrderErrors::notFound);
        if ("CANCELLED".equals(row.status()) && "QUOTE_DECLINED".equals(row.endReason()) && decided(row, "DECLINED", version)) {
            return view(row, shop);
        }
        OrderRecords.QuoteRow open = decidable(row, version);
        transitions.declineQuote(row, open);
        return view(records.byId(shop.storeId(), row.id(), false).orElseThrow(), shop);
    }

    private boolean decided(OrderRecords.Row row, String quoteStatus, int version) {
        return records.quotes(row.storeId(), row.id()).stream().anyMatch(q -> q.version() == version && quoteStatus.equals(q.status()));
    }

    /** The open quote the customer may decide on now, under the order row lock. */
    private OrderRecords.QuoteRow decidable(OrderRecords.Row row, int version) {
        if ("EXPIRED".equals(row.status()) && "QUOTE_EXPIRED".equals(row.endReason())) {
            throw OrderErrors.quoteExpired();
        }
        if (!OrderTransitions.AWAITING.equals(row.status())) {
            throw OrderErrors.invalidTransition(row.status());
        }
        OrderRecords.QuoteRow open = records.openQuote(row.storeId(), row.id()).orElseThrow(() -> OrderErrors.invalidTransition(row.status()));
        if (open.version() != version) {
            throw OrderErrors.quoteSuperseded();
        }
        if (!transitions.now().isBefore(open.expiresAt())) {
            throw OrderErrors.quoteExpired();
        }
        return open;
    }

    private static int quoteVersion(Integer value) {
        if (value == null || value < 1 || value > OrderQuotes.MAX_VERSION) {
            throw new com.telecart.platform.web.FieldValidationException("quoteVersion", "VALIDATION_FAILED", "Refresh the order and try again.");
        }
        return value;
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
