package com.telecart.ordering;

import com.telecart.identity.authorization.StoreAccess;
import com.telecart.platform.idempotency.IdempotencyScope;
import com.telecart.platform.idempotency.IdempotentCommands;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

/**
 * Seller order requests: listOrders and getOrder (PROMPT-016A), and the PROMPT-016B actions acceptOrder, rejectOrder and
 * createOrderQuote. It is the authenticated destination of the seller's "View order" notice (RD-P03) and the fallback when
 * a bot message cannot be delivered (FR-NOTIF-020). Seller session realm; the store must be owned by the signed-in seller
 * (StoreAccess, RLS); another seller's store or order is a 404. Actions need an Idempotency-Key (a repeat returns the stored
 * response) and the order version the seller saw ({@code expectedVersion}).
 */
@RestController
@RequestMapping("/api/v1/seller/stores/{storeId}/orders")
public class SellerOrderController {

    static final int PAGE = 20;
    /** The listSellerOrders status filter as the contract defines it (COMPLETED is not a filter value there; see report). */
    static final List<String> STATUSES = List.of("PENDING_CONFIRMATION", "AWAITING_ACCEPTANCE", "CONFIRMED", "COMPLETED", "REJECTED", "EXPIRED", "CANCELLED");

    private final StoreAccess access;
    private final JdbcClient jdbc;
    private final OrderRecords records;
    private final SellerOrderService orders;
    private final IdempotentCommands idempotent;

    public SellerOrderController(StoreAccess access, JdbcClient jdbc, OrderRecords records, SellerOrderService orders,
                                 IdempotentCommands idempotent) {
        this.access = access;
        this.jdbc = jdbc;
        this.records = records;
        this.orders = orders;
        this.idempotent = idempotent;
    }

    @GetMapping
    ResponseEntity<OrderViews.SellerOrderPage> list(@PathVariable UUID storeId, @RequestParam(required = false) String status,
                                                    @RequestParam(required = false) String cursor) {
        if (status != null && !STATUSES.contains(status)) {
            throw new com.telecart.platform.web.FieldValidationException("status", "VALIDATION_FAILED", "Unknown status.");
        }
        int offset = CustomerOrderService.OrderCursor.decode(cursor);
        OrderViews.SellerOrderPage page = access.inOwnedStore(storeId, () -> {
            List<OrderRecords.Row> rows = jdbc.sql("SELECT " + OrderRecords.COLUMNS + """
                     FROM customer_order WHERE store_id = :s AND (CAST(:st AS varchar) IS NULL OR status = :st)
                     ORDER BY created_at DESC, id DESC LIMIT :lim OFFSET :off
                    """).param("s", storeId).param("st", status).param("lim", PAGE + 1).param("off", offset).query(OrderRecords::row).list();
            int pending = jdbc.sql("SELECT count(*) FROM customer_order WHERE store_id = :s AND status = 'PENDING_CONFIRMATION'")
                    .param("s", storeId).query(Integer.class).single();
            List<OrderViews.SellerOrderSummary> items = rows.stream().limit(PAGE).map(r -> new OrderViews.SellerOrderSummary(r.id(),
                    r.reference(), r.status(), r.endReason(), com.telecart.store.StoreViews.Money.of(r.merchandiseTotal(), r.currency()), r.fulfillmentMethod(),
                    records.itemCount(storeId, r.id()), r.contactName(), r.createdAt(), r.quoteExpiresAt(), r.confirmationDeadline(),
                    r.paymentStatus(), r.fulfillmentStatus(), r.orderKind(), r.originReference())).toList();
            return new OrderViews.SellerOrderPage(items, rows.size() > PAGE ? CustomerOrderService.OrderCursor.encode(offset + PAGE) : null,
                    pending);
        });
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(page);
    }

    @GetMapping("/{orderId}")
    ResponseEntity<OrderViews.SellerOrder> get(@PathVariable UUID storeId, @PathVariable UUID orderId) {
        UUID seller = access.currentSeller();
        OrderViews.SellerOrder order = access.inOwnedStore(storeId, () -> orders.view(seller, storeId, orderId));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(order);
    }

    @PostMapping("/{orderId}/acceptance")
    ResponseEntity<OrderViews.SellerOrder> accept(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                  @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                  @RequestBody(required = false) OrderViews.OrderActionRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "acceptOrder:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId,
                        orders.confirm(seller, storeId, orderId, body))));
    }

    @PostMapping("/{orderId}/rejection")
    ResponseEntity<OrderViews.SellerOrder> reject(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                  @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                  @RequestBody(required = false) OrderViews.OrderRejectionRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "rejectOrder:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId,
                        orders.reject(seller, storeId, orderId, body))));
    }

    @PostMapping("/{orderId}/quotes")
    ResponseEntity<OrderViews.SellerOrder> quote(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                 @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                 @RequestBody(required = false) OrderViews.OrderQuoteRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "createOrderQuote:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId,
                        orders.quote(seller, storeId, orderId, body))));
    }

    // ---------------------------------------------------------------- PROMPT-016C: payment

    @PostMapping("/{orderId}/payment/verification")
    ResponseEntity<OrderViews.SellerOrder> verifyPayment(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                         @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                         @RequestBody(required = false) OrderViews.PaymentVerificationRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "verifyPayment:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId, orders.verifyPayment(seller, storeId, orderId, body))));
    }

    @PostMapping("/{orderId}/payment/evidence-rejection")
    ResponseEntity<OrderViews.SellerOrder> rejectPayment(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                         @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                         @RequestBody(required = false) OrderViews.PaymentEvidenceRejectionRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "rejectPaymentEvidence:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId, orders.rejectPayment(seller, storeId, orderId, body))));
    }

    @PostMapping("/{orderId}/payment/mismatch")
    ResponseEntity<OrderViews.SellerOrder> recordMismatch(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                          @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                          @RequestBody(required = false) OrderViews.PaymentMismatchRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "recordPaymentMismatch:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId, orders.recordMismatch(seller, storeId, orderId, body))));
    }

    @PostMapping("/{orderId}/payment/mismatch-cancellation")
    ResponseEntity<OrderViews.SellerOrder> cancelForMismatch(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                             @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                             @RequestBody(required = false) OrderViews.OrderNoteRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "mismatchCancellation:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId, orders.cancelForMismatch(seller, storeId, orderId, body))));
    }

    @PostMapping("/{orderId}/payment/late-payment")
    ResponseEntity<OrderViews.SellerOrder> latePayment(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                       @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                       @RequestBody(required = false) OrderViews.LatePaymentRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "recordLatePayment:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId, orders.latePayment(seller, storeId, orderId, body))));
    }

    @PostMapping("/{orderId}/payment/cash-collection")
    ResponseEntity<OrderViews.SellerOrder> cashCollection(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                          @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                          @RequestBody(required = false) OrderViews.CashCollectionRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "recordCashCollection:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId, orders.cashCollection(seller, storeId, orderId, body))));
    }

    // ---------------------------------------------------------------- PROMPT-016C: fulfillment

    @PostMapping("/{orderId}/fulfillment/preparation")
    ResponseEntity<OrderViews.SellerOrder> startPreparing(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                          @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                          @RequestBody(required = false) OrderViews.OrderActionRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "startPreparing:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId, orders.startPreparing(seller, storeId, orderId, body))));
    }

    @PostMapping("/{orderId}/fulfillment/ready-for-pickup")
    ResponseEntity<OrderViews.SellerOrder> markReady(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                     @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                     @RequestBody(required = false) OrderViews.OrderActionRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "markReadyForPickup:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId, orders.markReady(seller, storeId, orderId, body))));
    }

    /**
     * recordCollection (RD-T03). A wrong pickup code is counted in the action's transaction, which commits; the refusal is
     * raised afterwards, so the Idempotency-Key is released and the seller can retry with the right code.
     */
    @PostMapping("/{orderId}/fulfillment/collection")
    ResponseEntity<OrderViews.SellerOrder> recordCollection(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                            @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                            @RequestBody(required = false) OrderViews.CollectionRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "recordCollection:" + orderId, body, completion -> {
            SellerOrderService.CollectionResult result = access.inOwnedStore(storeId, () -> {
                SellerOrderService.CollectionResult r = orders.recordCollection(seller, storeId, orderId, body);
                if (r.view() != null) {
                    completion.complete(200, r.view(), orderId);
                }
                return r;
            });
            if (result.refusal() != null) {
                throw result.refusal();
            }
            return result.view();
        });
    }

    @PostMapping("/{orderId}/fulfillment/uncollected-cancellation")
    ResponseEntity<OrderViews.SellerOrder> cancelUncollected(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                             @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                             @RequestBody(required = false) OrderViews.OrderNoteRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "cancelUncollectedPickup:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId, orders.cancelUncollected(seller, storeId, orderId, body))));
    }

    @PostMapping("/{orderId}/fulfillment/dispatch")
    ResponseEntity<OrderViews.SellerOrder> dispatch(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                    @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                    @RequestBody(required = false) OrderViews.OrderActionRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "dispatchOrder:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId, orders.dispatch(seller, storeId, orderId, body))));
    }

    @PostMapping("/{orderId}/fulfillment/out-for-delivery")
    ResponseEntity<OrderViews.SellerOrder> outForDelivery(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                          @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                          @RequestBody(required = false) OrderViews.OrderActionRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "markOutForDelivery:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId, orders.outForDelivery(seller, storeId, orderId, body))));
    }

    @PostMapping("/{orderId}/fulfillment/delivery")
    ResponseEntity<OrderViews.SellerOrder> delivered(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                     @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                     @RequestBody(required = false) OrderViews.OrderActionRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "markDelivered:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId, orders.delivered(seller, storeId, orderId, body))));
    }

    @PostMapping("/{orderId}/fulfillment/delivery-failure")
    ResponseEntity<OrderViews.SellerOrder> deliveryFailure(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                           @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                           @RequestBody(required = false) OrderViews.DeliveryFailureRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "recordDeliveryFailure:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId, orders.deliveryFailure(seller, storeId, orderId, body))));
    }

    @PostMapping("/{orderId}/fulfillment/redelivery-attempts")
    ResponseEntity<OrderViews.SellerOrder> redelivery(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                      @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                      @RequestBody(required = false) OrderViews.RedeliveryAttemptRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "recordRedeliveryAttempt:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId, orders.redelivery(seller, storeId, orderId, body))));
    }

    @PostMapping("/{orderId}/fulfillment/return-to-seller")
    ResponseEntity<OrderViews.SellerOrder> returnToSeller(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                          @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                          @RequestBody(required = false) OrderViews.OrderNoteRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "recordReturnToSeller:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId, orders.returnToSeller(seller, storeId, orderId, body))));
    }

    // ---------------------------------------------------------------- PROMPT-017: order-level exceptions

    @PostMapping("/{orderId}/missing-stock-cancellation")
    ResponseEntity<OrderViews.SellerOrder> missingStock(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                        @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                        @RequestBody(required = false) AftersalesViews.MissingStockCancellation body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "cancelForMissingStock:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId, orders.missingStock(seller, storeId, orderId, body))));
    }

    @PostMapping("/{orderId}/undelivered-goods-inspection")
    ResponseEntity<OrderViews.SellerOrder> undeliveredInspection(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                                 @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                                 @RequestBody(required = false) AftersalesViews.ReturnInspection body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "recordUndeliveredInspection:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId,
                        orders.undeliveredInspection(seller, storeId, orderId, body))));
    }

    @PostMapping("/{orderId}/payment/cash-adjustments")
    ResponseEntity<OrderViews.SellerOrder> cashAdjustment(@PathVariable UUID storeId, @PathVariable UUID orderId,
                                                          @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                          @RequestBody(required = false) AftersalesViews.CashAdjustmentRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "recordCashAdjustment:" + orderId, body,
                completion -> access.inOwnedStore(storeId, () -> stored(completion, orderId, orders.cashAdjustment(seller, storeId, orderId, body))));
    }

    private ResponseEntity<OrderViews.SellerOrder> action(UUID seller, String key, String operation, Object body,
                                                          java.util.function.Function<IdempotentCommands.Completion, OrderViews.SellerOrder> work) {
        // The stored response commits in the same transaction as the order change (review finding 2): a retry after a
        // lost response gets the original answer, never IDEMPOTENCY_KEY_IN_USE or ORDER_CHANGED.
        return idempotent.executeAtomically(IdempotencyScope.SELLER, seller, key, operation, body, OrderViews.SellerOrder.class,
                () -> { },
                completion -> ResponseEntity.status(HttpStatus.OK).cacheControl(CacheControl.noStore()).body(work.apply(completion)));
    }

    /** Stores the response inside the action's transaction (called within {@code inOwnedStore}). */
    private static OrderViews.SellerOrder stored(IdempotentCommands.Completion completion, UUID orderId,
                                                 OrderViews.SellerOrder view) {
        completion.complete(200, view, orderId);
        return view;
    }
}
