package com.telecart.ordering;

import com.telecart.identity.ActorType;
import com.telecart.identity.RecentAuthentication;
import com.telecart.identity.TeleCartPrincipal;
import com.telecart.platform.idempotency.IdempotencyScope;
import com.telecart.platform.idempotency.IdempotentCommands;
import com.telecart.platform.tenant.TenantTransactions;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.ClientAddressResolver;
import com.telecart.platform.web.RequestRateLimits;
import com.telecart.store.PublicStoreService;
import jakarta.servlet.http.HttpServletRequest;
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

import java.util.UUID;

/**
 * quoteCheckout, submitCheckout, listCustomerOrders, getCustomerOrder and cancelPendingOrder (PROMPT-016A); acceptOrderQuote and
 * declineOrderQuote (PROMPT-016B). Customer bearer
 * realm only (ROLE_CUSTOMER). The customer is always the authenticated principal, never a request value; the store
 * comes from the slug (Published or Paused stores are readable; only Published stores accept new requests).
 */
@RestController
@RequestMapping("/api/v1/customer/stores/{storeSlug}")
public class CustomerOrderController {

    /** cancelPendingOrder body; both fields optional (FR-RET-001 needs no reason). */
    public record CancelRequest(String reasonCode, String note) {
    }

    private final CheckoutService checkout;
    private final CustomerOrderService orders;
    private final PublicStoreService stores;
    private final TenantTransactions tenants;
    private final RecentAuthentication principals;
    private final IdempotentCommands idempotent;
    private final RequestRateLimits limits;
    private final ClientAddressResolver addresses;

    public CustomerOrderController(CheckoutService checkout, CustomerOrderService orders, PublicStoreService stores, TenantTransactions tenants,
                                   RecentAuthentication principals, IdempotentCommands idempotent, RequestRateLimits limits,
                                   ClientAddressResolver addresses) {
        this.checkout = checkout;
        this.orders = orders;
        this.stores = stores;
        this.tenants = tenants;
        this.principals = principals;
        this.idempotent = idempotent;
        this.limits = limits;
        this.addresses = addresses;
    }

    @PostMapping("/checkout/quotes")
    ResponseEntity<OrderViews.CheckoutQuote> quote(@PathVariable String storeSlug) {
        UUID customer = customer();
        limits.check(RequestRateLimits.Category.AUTHENTICATED, customer.toString());
        PublicStoreService.Shop shop = shop(storeSlug);
        return noStore(HttpStatus.OK, tenants.inTenant(shop.storeId(), () -> checkout.quote(customer, shop)));
    }

    @PostMapping("/orders")
    ResponseEntity<OrderViews.CustomerOrder> submit(@PathVariable String storeSlug, @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                    @RequestBody(required = false) OrderViews.CheckoutSubmission body, HttpServletRequest request) {
        UUID customer = customer();
        // Every attempt counts against the general per-customer limit, malformed ones included.
        limits.check(RequestRateLimits.Category.AUTHENTICATED, customer.toString());
        PublicStoreService.Shop shop = shop(storeSlug);
        CheckoutService.Validated valid = CheckoutService.validate(body);
        String network = ClientAddressResolver.networkPrefix(addresses.clientAddress(request));
        return idempotent.executeAtomically(IdempotencyScope.CUSTOMER, customer, key, "submitCheckout:" + shop.storeId(), body,
                OrderViews.CustomerOrder.class, () -> {
                    // Counted only for a submission that will run: a replay of an earlier result is not a new request.
                    limits.check(RequestRateLimits.Category.CHECKOUT, customer.toString());
                    limits.check(RequestRateLimits.Category.CHECKOUT_NETWORK, network);
                }, completion -> noStore(HttpStatus.CREATED, tenants.inTenant(shop.storeId(),
                        () -> checkout.submit(customer, shop, UUID.fromString(key.trim()), valid, completion))));
    }

    @GetMapping("/orders")
    ResponseEntity<OrderViews.CustomerOrderPage> list(@PathVariable String storeSlug, @RequestParam(required = false) String cursor) {
        UUID customer = customer();
        limits.check(RequestRateLimits.Category.AUTHENTICATED, customer.toString());
        PublicStoreService.Shop shop = shop(storeSlug);
        return noStore(HttpStatus.OK, tenants.inTenant(shop.storeId(), () -> orders.list(customer, shop, cursor)));
    }

    @GetMapping("/orders/{orderRef}")
    ResponseEntity<OrderViews.CustomerOrder> get(@PathVariable String storeSlug, @PathVariable String orderRef) {
        UUID customer = customer();
        limits.check(RequestRateLimits.Category.AUTHENTICATED, customer.toString());
        PublicStoreService.Shop shop = shop(storeSlug);
        String reference = reference(orderRef);
        return noStore(HttpStatus.OK, tenants.inTenant(shop.storeId(), () -> orders.get(customer, shop, reference)));
    }

    @PostMapping("/orders/{orderRef}/cancellation")
    ResponseEntity<OrderViews.CustomerOrder> cancel(@PathVariable String storeSlug, @PathVariable String orderRef,
                                                    @RequestBody(required = false) CancelRequest body) {
        UUID customer = customer();
        limits.check(RequestRateLimits.Category.AUTHENTICATED, customer.toString());
        PublicStoreService.Shop shop = shop(storeSlug);
        String reference = reference(orderRef);
        String reason = body == null ? null : body.reasonCode();
        return noStore(HttpStatus.OK, tenants.inTenant(shop.storeId(), () -> orders.cancel(customer, shop, reference, reason)));
    }

    @PostMapping("/orders/{orderRef}/quote-acceptance")
    ResponseEntity<OrderViews.CustomerOrder> acceptQuote(@PathVariable String storeSlug, @PathVariable String orderRef,
                                                         @RequestBody(required = false) OrderViews.QuoteDecisionRequest body) {
        UUID customer = customer();
        limits.check(RequestRateLimits.Category.AUTHENTICATED, customer.toString());
        PublicStoreService.Shop shop = shop(storeSlug);
        String reference = reference(orderRef);
        Integer version = body == null ? null : body.quoteVersion();
        return noStore(HttpStatus.OK, tenants.inTenant(shop.storeId(), () -> orders.acceptQuote(customer, shop, reference, version)));
    }

    @PostMapping("/orders/{orderRef}/quote-decline")
    ResponseEntity<OrderViews.CustomerOrder> declineQuote(@PathVariable String storeSlug, @PathVariable String orderRef,
                                                          @RequestBody(required = false) OrderViews.QuoteDecisionRequest body) {
        UUID customer = customer();
        limits.check(RequestRateLimits.Category.AUTHENTICATED, customer.toString());
        PublicStoreService.Shop shop = shop(storeSlug);
        String reference = reference(orderRef);
        Integer version = body == null ? null : body.quoteVersion();
        return noStore(HttpStatus.OK, tenants.inTenant(shop.storeId(), () -> orders.declineQuote(customer, shop, reference, version)));
    }

    // ---------------------------------------------------------------- PROMPT-016C: payment

    @GetMapping("/orders/{orderRef}/payment-instructions")
    ResponseEntity<OrderViews.PaymentInstructions> paymentInstructions(@PathVariable String storeSlug, @PathVariable String orderRef) {
        UUID customer = customer();
        limits.check(RequestRateLimits.Category.AUTHENTICATED, customer.toString());
        PublicStoreService.Shop shop = shop(storeSlug);
        String reference = reference(orderRef);
        return noStore(HttpStatus.OK, tenants.inTenant(shop.storeId(), () -> orders.paymentInstructions(customer, shop, reference)));
    }

    /** The snapshot's KHQR image, to the order's customer while payment is due; private and never cached. */
    @GetMapping("/orders/{orderRef}/payment-instructions/khqr-image")
    ResponseEntity<byte[]> khqrImage(@PathVariable String storeSlug, @PathVariable String orderRef) {
        UUID customer = customer();
        limits.check(RequestRateLimits.Category.AUTHENTICATED, customer.toString());
        PublicStoreService.Shop shop = shop(storeSlug);
        String reference = reference(orderRef);
        CustomerOrderService.KhqrImage image = tenants.inTenant(shop.storeId(), () -> orders.khqrImage(customer, shop, reference))
                .orElseThrow(OrderErrors::notFound);
        return ResponseEntity.ok().contentType(org.springframework.http.MediaType.parseMediaType(image.contentType()))
                .cacheControl(CacheControl.noStore().cachePrivate()).header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", "default-src 'none'; sandbox").body(image.bytes());
    }

    /** submitPaymentEvidence (RD-T02): the report and its stored response commit together (Idempotency-Key required). */
    @PostMapping("/orders/{orderRef}/payment-submissions")
    ResponseEntity<OrderViews.CustomerOrder> reportPayment(@PathVariable String storeSlug, @PathVariable String orderRef,
                                                           @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                           @RequestBody(required = false) OrderViews.PaymentReport body) {
        UUID customer = customer();
        limits.check(RequestRateLimits.Category.AUTHENTICATED, customer.toString());
        PublicStoreService.Shop shop = shop(storeSlug);
        String reference = reference(orderRef);
        return idempotent.executeAtomically(IdempotencyScope.CUSTOMER, customer, key, "paymentReport:" + shop.storeId() + ":" + reference,
                body == null ? new OrderViews.PaymentReport(null) : body, OrderViews.CustomerOrder.class, () -> { },
                completion -> noStore(HttpStatus.CREATED, tenants.inTenant(shop.storeId(),
                        () -> orders.reportPayment(customer, shop, reference, body, completion))));
    }

    // ---------------------------------------------------------------- PROMPT-017: after-sales

    @PostMapping("/orders/{orderRef}/cancellation-requests")
    ResponseEntity<OrderViews.CustomerOrder> requestCancellation(@PathVariable String storeSlug, @PathVariable String orderRef,
                                                                 @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                                 @RequestBody(required = false) AftersalesViews.CancellationRequestCreate body) {
        UUID customer = customer();
        limits.check(RequestRateLimits.Category.AUTHENTICATED, customer.toString());
        PublicStoreService.Shop shop = shop(storeSlug);
        String reference = reference(orderRef);
        AftersalesViews.CancellationRequestCreate b = body == null ? new AftersalesViews.CancellationRequestCreate(null, null) : body;
        return idempotent.executeAtomically(IdempotencyScope.CUSTOMER, customer, key, "cancelRequest:" + shop.storeId() + ":" + reference,
                b, OrderViews.CustomerOrder.class, () -> { },
                completion -> noStore(HttpStatus.CREATED, tenants.inTenant(shop.storeId(),
                        () -> orders.requestCancellation(customer, shop, reference, b, completion))));
    }

    @PostMapping("/orders/{orderRef}/return-requests")
    ResponseEntity<OrderViews.CustomerOrder> requestReturn(@PathVariable String storeSlug, @PathVariable String orderRef,
                                                           @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                           @RequestBody(required = false) AftersalesViews.ReturnRequestCreate body) {
        UUID customer = customer();
        limits.check(RequestRateLimits.Category.AUTHENTICATED, customer.toString());
        PublicStoreService.Shop shop = shop(storeSlug);
        String reference = reference(orderRef);
        AftersalesViews.ReturnRequestCreate b = body == null ? new AftersalesViews.ReturnRequestCreate(null, null, null, null) : body;
        return idempotent.executeAtomically(IdempotencyScope.CUSTOMER, customer, key, "returnRequest:" + shop.storeId() + ":" + reference,
                b, OrderViews.CustomerOrder.class, () -> { },
                completion -> noStore(HttpStatus.CREATED, tenants.inTenant(shop.storeId(),
                        () -> orders.requestReturn(customer, shop, reference, b, completion))));
    }

    @GetMapping("/orders/{orderRef}/refunds")
    ResponseEntity<AftersalesViews.RefundList> refunds(@PathVariable String storeSlug, @PathVariable String orderRef) {
        UUID customer = customer();
        limits.check(RequestRateLimits.Category.AUTHENTICATED, customer.toString());
        PublicStoreService.Shop shop = shop(storeSlug);
        String reference = reference(orderRef);
        return noStore(HttpStatus.OK, tenants.inTenant(shop.storeId(), () -> orders.refunds(customer, shop, reference)));
    }

    @PostMapping("/orders/{orderRef}/refunds/{refundId}/acknowledgement")
    ResponseEntity<OrderViews.CustomerOrder> acknowledgeRefund(@PathVariable String storeSlug, @PathVariable String orderRef,
                                                               @PathVariable UUID refundId,
                                                               @RequestHeader(value = "Idempotency-Key", required = false) String key) {
        UUID customer = customer();
        limits.check(RequestRateLimits.Category.AUTHENTICATED, customer.toString());
        PublicStoreService.Shop shop = shop(storeSlug);
        String reference = reference(orderRef);
        return idempotent.executeAtomically(IdempotencyScope.CUSTOMER, customer, key, "acknowledgeRefund:" + refundId,
                java.util.Map.of(), OrderViews.CustomerOrder.class, () -> { },
                completion -> noStore(HttpStatus.OK, tenants.inTenant(shop.storeId(),
                        () -> orders.acknowledgeRefund(customer, shop, reference, refundId, completion))));
    }

    @PostMapping("/orders/{orderRef}/refunds/{refundId}/disputes")
    ResponseEntity<OrderViews.CustomerOrder> disputeRefund(@PathVariable String storeSlug, @PathVariable String orderRef,
                                                           @PathVariable UUID refundId,
                                                           @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                           @RequestBody(required = false) AftersalesViews.RefundDisputeRequest body) {
        UUID customer = customer();
        limits.check(RequestRateLimits.Category.AUTHENTICATED, customer.toString());
        PublicStoreService.Shop shop = shop(storeSlug);
        String reference = reference(orderRef);
        AftersalesViews.RefundDisputeRequest b = body == null ? new AftersalesViews.RefundDisputeRequest(null, null) : body;
        return idempotent.executeAtomically(IdempotencyScope.CUSTOMER, customer, key, "disputeRefund:" + refundId,
                b, OrderViews.CustomerOrder.class, () -> { },
                completion -> noStore(HttpStatus.OK, tenants.inTenant(shop.storeId(),
                        () -> orders.disputeRefund(customer, shop, reference, refundId, b, completion))));
    }

    // ---------------------------------------------------------------- PROMPT-017.1: exchanges

    @PostMapping("/orders/{orderRef}/return-requests/{returnId}/proposals/{proposalId}/acceptance")
    ResponseEntity<OrderViews.CustomerOrder> acceptExchange(@PathVariable String storeSlug, @PathVariable String orderRef,
                                                            @PathVariable UUID returnId, @PathVariable UUID proposalId,
                                                            @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                            @RequestBody(required = false) AftersalesViews.ExchangeAcceptance body) {
        UUID customer = customer();
        limits.check(RequestRateLimits.Category.AUTHENTICATED, customer.toString());
        PublicStoreService.Shop shop = shop(storeSlug);
        String reference = reference(orderRef);
        AftersalesViews.ExchangeAcceptance b = body == null ? new AftersalesViews.ExchangeAcceptance(null) : body;
        // Atomic: the replacement order, its reservation and the stored answer commit together; a replay returns that answer.
        return idempotent.executeAtomically(IdempotencyScope.CUSTOMER, customer, key, "acceptExchangeProposal:" + proposalId,
                b, OrderViews.CustomerOrder.class, () -> { },
                completion -> noStore(HttpStatus.OK, tenants.inTenant(shop.storeId(),
                        () -> orders.acceptExchange(customer, shop, reference, returnId, proposalId, b, completion))));
    }

    @PostMapping("/orders/{orderRef}/return-requests/{returnId}/proposals/{proposalId}/decline")
    ResponseEntity<OrderViews.CustomerOrder> declineExchange(@PathVariable String storeSlug, @PathVariable String orderRef,
                                                             @PathVariable UUID returnId, @PathVariable UUID proposalId,
                                                             @RequestHeader(value = "Idempotency-Key", required = false) String key) {
        UUID customer = customer();
        limits.check(RequestRateLimits.Category.AUTHENTICATED, customer.toString());
        PublicStoreService.Shop shop = shop(storeSlug);
        String reference = reference(orderRef);
        return idempotent.executeAtomically(IdempotencyScope.CUSTOMER, customer, key, "declineExchangeProposal:" + proposalId,
                java.util.Map.of(), OrderViews.CustomerOrder.class, () -> { },
                completion -> noStore(HttpStatus.OK, tenants.inTenant(shop.storeId(),
                        () -> orders.declineExchange(customer, shop, reference, returnId, proposalId, completion))));
    }

    private UUID customer() {
        TeleCartPrincipal principal = principals.current();
        if (principal.actorType() != ActorType.CUSTOMER) {
            throw new BusinessRuleViolation(HttpStatus.FORBIDDEN, "FORBIDDEN", "This action is not available for this account.");
        }
        return principal.accountId();
    }

    private PublicStoreService.Shop shop(String slug) {
        return stores.shop(slug).orElseThrow(OrderErrors::notFound);
    }

    private static String reference(String raw) {
        if (raw == null || !raw.matches("^TC-[0-9A-Z]{8}$")) {
            throw OrderErrors.notFound();
        }
        return raw;
    }

    private static <T> ResponseEntity<T> noStore(HttpStatus status, T body) {
        return ResponseEntity.status(status).cacheControl(CacheControl.noStore()).body(body);
    }
}
