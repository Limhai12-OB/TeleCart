package com.telecart.ordering;

import com.telecart.identity.authorization.StoreAccess;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

/**
 * Read-only seller view of order requests (listOrders and getOrder subsets, PROMPT-016A). It is the authenticated
 * destination of the seller's "View order" notice (RD-P03) and the fallback when a bot message cannot be delivered
 * (FR-NOTIF-020). Seller session realm; the store must be owned by the signed-in seller (StoreAccess, RLS). No order
 * can be changed here: confirmation, rejection and quotes come with PROMPT-016B.
 */
@RestController
@RequestMapping("/api/v1/seller/stores/{storeId}/orders")
public class SellerOrderController {

    static final int PAGE = 20;

    private final StoreAccess access;
    private final JdbcClient jdbc;
    private final OrderRecords records;

    public SellerOrderController(StoreAccess access, JdbcClient jdbc, OrderRecords records) {
        this.access = access;
        this.jdbc = jdbc;
        this.records = records;
    }

    @GetMapping
    ResponseEntity<OrderViews.SellerOrderPage> list(@PathVariable UUID storeId, @RequestParam(required = false) String status,
                                                    @RequestParam(required = false) String cursor) {
        if (status != null && !List.of("PENDING_CONFIRMATION", "EXPIRED", "CANCELLED").contains(status)) {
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
                    r.reference(), r.status(), com.telecart.store.StoreViews.Money.of(r.merchandiseTotal(), r.currency()), r.fulfillmentMethod(),
                    records.itemCount(storeId, r.id()), r.contactName(), r.createdAt(), r.confirmationDeadline())).toList();
            return new OrderViews.SellerOrderPage(items, rows.size() > PAGE ? CustomerOrderService.OrderCursor.encode(offset + PAGE) : null,
                    pending);
        });
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(page);
    }

    @GetMapping("/{orderId}")
    ResponseEntity<OrderViews.SellerOrder> get(@PathVariable UUID storeId, @PathVariable UUID orderId) {
        OrderViews.SellerOrder order = access.inOwnedStore(storeId, () -> records.byId(storeId, orderId, false).map(records::sellerView)
                .orElseThrow(OrderErrors::notFound));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(order);
    }
}
