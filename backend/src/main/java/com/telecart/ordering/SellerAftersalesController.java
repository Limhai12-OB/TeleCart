package com.telecart.ordering;

import com.telecart.identity.authorization.StoreAccess;
import com.telecart.platform.idempotency.IdempotencyScope;
import com.telecart.platform.idempotency.IdempotentCommands;
import com.telecart.platform.web.FieldValidationException;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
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
 * Seller after-sales routes addressed by their own record (PROMPT-017): cancellation requests (SM-08), return requests (SM-09)
 * and refunds (SM-10), and their store-wide lists. Seller session realm; the store must be owned by the signed-in seller
 * (StoreAccess, RLS); a record of another store is a 404. Actions need an Idempotency-Key and the ORDER version the seller saw
 * ({@code expectedVersion}); each returns the order (SellerOrderRequest). The stored response commits with the change.
 */
@RestController
@RequestMapping("/api/v1/seller/stores/{storeId}")
public class SellerAftersalesController {

    static final List<String> CANCELLATION_STATUSES = List.of("OPEN", "SUBMITTED", "DECLINED", "EXECUTED", "WITHDRAWN_BY_SYSTEM");
    static final List<String> RETURN_STATUSES = List.of("OPEN", "REQUESTED", "APPROVED", "DECLINED", "GOODS_RECEIVED", "INSPECTED", "RESOLVED");
    static final List<String> REFUND_STATUSES = List.of("OPEN", "REQUIRED", "ACKNOWLEDGED", "INITIATED", "COMPLETED", "FAILED", "DISPUTED",
            "ESCALATED", "CLOSED");

    private final StoreAccess access;
    private final SellerOrderService orders;
    private final IdempotentCommands idempotent;

    public SellerAftersalesController(StoreAccess access, SellerOrderService orders, IdempotentCommands idempotent) {
        this.access = access;
        this.orders = orders;
        this.idempotent = idempotent;
    }

    // ---------------------------------------------------------------- lists

    @GetMapping("/cancellation-requests")
    ResponseEntity<AftersalesViews.CancellationRequestPage> cancellations(@PathVariable UUID storeId,
                                                                          @RequestParam(required = false) String status,
                                                                          @RequestParam(required = false) String cursor,
                                                                          @RequestParam(required = false) Integer limit) {
        filter(status, CANCELLATION_STATUSES);
        int lim = limit(limit);
        int offset = CustomerOrderService.OrderCursor.decode(cursor);
        return ok(access.inOwnedStore(storeId, () -> orders.cancellationPage(storeId, status, lim, offset)));
    }

    @GetMapping("/return-requests")
    ResponseEntity<AftersalesViews.ReturnRequestPage> returns(@PathVariable UUID storeId, @RequestParam(required = false) String status,
                                                              @RequestParam(required = false) String cursor,
                                                              @RequestParam(required = false) Integer limit) {
        filter(status, RETURN_STATUSES);
        int lim = limit(limit);
        int offset = CustomerOrderService.OrderCursor.decode(cursor);
        return ok(access.inOwnedStore(storeId, () -> orders.returnPage(storeId, status, lim, offset)));
    }

    @GetMapping("/refunds")
    ResponseEntity<AftersalesViews.RefundPage> refunds(@PathVariable UUID storeId, @RequestParam(required = false) String status,
                                                       @RequestParam(required = false) String cursor,
                                                       @RequestParam(required = false) Integer limit) {
        filter(status, REFUND_STATUSES);
        int lim = limit(limit);
        int offset = CustomerOrderService.OrderCursor.decode(cursor);
        return ok(access.inOwnedStore(storeId, () -> orders.refundPage(storeId, status, lim, offset)));
    }

    // ---------------------------------------------------------------- cancellation requests

    @PostMapping("/cancellation-requests/{requestId}/approval")
    ResponseEntity<OrderViews.SellerOrder> approve(@PathVariable UUID storeId, @PathVariable UUID requestId,
                                                   @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                   @RequestBody(required = false) OrderViews.OrderActionRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "approveCancellationRequest:" + requestId, body,
                c -> access.inOwnedStore(storeId, () -> stored(c, requestId, orders.approveCancellation(seller, storeId, requestId, body))));
    }

    @PostMapping("/cancellation-requests/{requestId}/decline")
    ResponseEntity<OrderViews.SellerOrder> decline(@PathVariable UUID storeId, @PathVariable UUID requestId,
                                                   @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                   @RequestBody(required = false) OrderViews.OrderNoteRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "declineCancellationRequest:" + requestId, body,
                c -> access.inOwnedStore(storeId, () -> stored(c, requestId, orders.declineCancellation(seller, storeId, requestId, body))));
    }

    // ---------------------------------------------------------------- returns

    @PostMapping("/return-requests/{returnId}/decision")
    ResponseEntity<OrderViews.SellerOrder> decide(@PathVariable UUID storeId, @PathVariable UUID returnId,
                                                  @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                  @RequestBody(required = false) AftersalesViews.ReturnDecisionRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "decideReturnRequest:" + returnId, body,
                c -> access.inOwnedStore(storeId, () -> stored(c, returnId, orders.decideReturn(seller, storeId, returnId, body))));
    }

    @PostMapping("/return-requests/{returnId}/receipt")
    ResponseEntity<OrderViews.SellerOrder> receipt(@PathVariable UUID storeId, @PathVariable UUID returnId,
                                                   @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                   @RequestBody(required = false) AftersalesViews.ReturnReceiptRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "recordReturnReceipt:" + returnId, body,
                c -> access.inOwnedStore(storeId, () -> stored(c, returnId, orders.returnReceipt(seller, storeId, returnId, body))));
    }

    @PostMapping("/return-requests/{returnId}/inspection")
    ResponseEntity<OrderViews.SellerOrder> inspection(@PathVariable UUID storeId, @PathVariable UUID returnId,
                                                      @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                      @RequestBody(required = false) AftersalesViews.ReturnInspection body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "recordReturnInspection:" + returnId, body,
                c -> access.inOwnedStore(storeId, () -> stored(c, returnId, orders.returnInspection(seller, storeId, returnId, body))));
    }

    @PostMapping("/return-requests/{returnId}/resolution")
    ResponseEntity<OrderViews.SellerOrder> resolve(@PathVariable UUID storeId, @PathVariable UUID returnId,
                                                   @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                   @RequestBody(required = false) AftersalesViews.ReturnResolution body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "resolveReturnRequest:" + returnId, body,
                c -> access.inOwnedStore(storeId, () -> stored(c, returnId, orders.resolveReturn(seller, storeId, returnId, body))));
    }

    // ---------------------------------------------------------------- refunds

    @PostMapping("/refunds/{refundId}/progress")
    ResponseEntity<OrderViews.SellerOrder> progress(@PathVariable UUID storeId, @PathVariable UUID refundId,
                                                    @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                    @RequestBody(required = false) AftersalesViews.RefundProgress body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "advanceRefund:" + refundId, body,
                c -> access.inOwnedStore(storeId, () -> stored(c, refundId, orders.refundProgress(seller, storeId, refundId, body))));
    }

    @PostMapping("/refunds/{refundId}/completion")
    ResponseEntity<OrderViews.SellerOrder> completion(@PathVariable UUID storeId, @PathVariable UUID refundId,
                                                      @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                      @RequestBody(required = false) AftersalesViews.RefundCompletion body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "recordRefundCompletion:" + refundId, body,
                c -> access.inOwnedStore(storeId, () -> stored(c, refundId, orders.refundCompletion(seller, storeId, refundId, body))));
    }

    // ---------------------------------------------------------------- PROMPT-017.1

    @PostMapping("/return-requests/{returnId}/proposals")
    ResponseEntity<OrderViews.SellerOrder> proposeExchange(@PathVariable UUID storeId, @PathVariable UUID returnId,
                                                           @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                           @RequestBody(required = false) AftersalesViews.ExchangeProposalCreate body) {
        UUID seller = access.currentSeller();
        return created(seller, key, "proposeExchange:" + returnId, body,
                c -> access.inOwnedStore(storeId, () -> stored(c, 201, returnId, orders.proposeExchange(seller, storeId, returnId, body))));
    }

    @PostMapping("/refunds/{refundId}/corrections")
    ResponseEntity<OrderViews.SellerOrder> proposeRefundCorrection(@PathVariable UUID storeId, @PathVariable UUID refundId,
                                                                   @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                                   @RequestBody(required = false) AftersalesViews.RefundCorrectionCreate body) {
        UUID seller = access.currentSeller();
        return created(seller, key, "proposeRefundCorrection:" + refundId, body,
                c -> access.inOwnedStore(storeId, () -> stored(c, 201, refundId,
                        orders.proposeRefundCorrection(seller, storeId, refundId, body))));
    }

    @PostMapping("/refunds/{refundId}/dispute-resolution")
    ResponseEntity<OrderViews.SellerOrder> disputeResolution(@PathVariable UUID storeId, @PathVariable UUID refundId,
                                                             @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                             @RequestBody(required = false) OrderViews.OrderNoteRequest body) {
        UUID seller = access.currentSeller();
        return action(seller, key, "resolveRefundDispute:" + refundId, body,
                c -> access.inOwnedStore(storeId, () -> stored(c, refundId, orders.refundDisputeResolution(seller, storeId, refundId, body))));
    }

    // ---------------------------------------------------------------- helpers

    static void filter(String status, List<String> allowed) {
        if (status != null && !allowed.contains(status)) {
            throw new FieldValidationException("status", "VALIDATION_FAILED", "Unknown status.");
        }
    }

    static int limit(Integer limit) {
        if (limit == null) {
            return 25;
        }
        if (limit < 1 || limit > 100) {
            throw new FieldValidationException("limit", "VALIDATION_FAILED", "Use a limit from 1 to 100.");
        }
        return limit;
    }

    private static <T> ResponseEntity<T> ok(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);
    }

    private ResponseEntity<OrderViews.SellerOrder> action(UUID seller, String key, String operation, Object body,
                                                          java.util.function.Function<IdempotentCommands.Completion, OrderViews.SellerOrder> work) {
        return idempotent.executeAtomically(IdempotencyScope.SELLER, seller, key, operation, body, OrderViews.SellerOrder.class,
                () -> { },
                completion -> ResponseEntity.status(HttpStatus.OK).cacheControl(CacheControl.noStore()).body(work.apply(completion)));
    }

    private static OrderViews.SellerOrder stored(IdempotentCommands.Completion completion, UUID resourceId, OrderViews.SellerOrder view) {
        return stored(completion, 200, resourceId, view);
    }

    private static OrderViews.SellerOrder stored(IdempotentCommands.Completion completion, int status, UUID resourceId,
                                                 OrderViews.SellerOrder view) {
        completion.complete(status, view, resourceId);
        return view;
    }

    private ResponseEntity<OrderViews.SellerOrder> created(UUID seller, String key, String operation, Object body,
                                                           java.util.function.Function<IdempotentCommands.Completion, OrderViews.SellerOrder> work) {
        return idempotent.executeAtomically(IdempotencyScope.SELLER, seller, key, operation, body == null ? java.util.Map.of() : body,
                OrderViews.SellerOrder.class, () -> { },
                completion -> ResponseEntity.status(HttpStatus.CREATED).cacheControl(CacheControl.noStore()).body(work.apply(completion)));
    }
}
