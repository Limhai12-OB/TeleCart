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
    static final List<String> STATUSES = List.of("PENDING_CONFIRMATION", "AWAITING_ACCEPTANCE", "CONFIRMED", "REJECTED", "EXPIRED", "CANCELLED");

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
                    records.itemCount(storeId, r.id()), r.contactName(), r.createdAt(), r.quoteExpiresAt(), r.confirmationDeadline())).toList();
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
