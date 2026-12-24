package com.telecart.cart;

import com.telecart.identity.ActorType;
import com.telecart.identity.RecentAuthentication;
import com.telecart.identity.TeleCartPrincipal;
import com.telecart.platform.tenant.TenantTransactions;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.RequestRateLimits;
import com.telecart.store.PublicStoreService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;
import java.util.function.Supplier;

/**
 * getCart, putCartItem, deleteCartItem and clearCart (PROMPT-015). Customer bearer realm only
 * (ROLE_CUSTOMER, IdentitySecurityCustomizer). The customer is always the authenticated principal,
 * never a value from the request; the store comes from the slug and must be readable.
 */
@RestController
@RequestMapping("/api/v1/customer/stores/{storeSlug}/cart")
public class CustomerCartController {

    public record CartItemUpdate(@NotNull Integer quantity) {
    }

    private final CartService carts;
    private final PublicStoreService stores;
    private final TenantTransactions tenants;
    private final RecentAuthentication principals;
    private final RequestRateLimits limits;

    public CustomerCartController(CartService carts, PublicStoreService stores, TenantTransactions tenants, RecentAuthentication principals,
                                  RequestRateLimits limits) {
        this.carts = carts;
        this.stores = stores;
        this.tenants = tenants;
        this.principals = principals;
        this.limits = limits;
    }

    @GetMapping
    ResponseEntity<CartService.Cart> get(@PathVariable String storeSlug) {
        return run(storeSlug, (customer, shop) -> () -> carts.get(customer, shop));
    }

    @PutMapping("/items/{skuId}")
    ResponseEntity<CartService.Cart> put(@PathVariable String storeSlug, @PathVariable UUID skuId, @Valid @RequestBody CartItemUpdate body) {
        return run(storeSlug, (customer, shop) -> () -> carts.setQuantity(customer, shop, skuId, body.quantity()));
    }

    @DeleteMapping("/items/{skuId}")
    ResponseEntity<CartService.Cart> delete(@PathVariable String storeSlug, @PathVariable UUID skuId) {
        return run(storeSlug, (customer, shop) -> () -> carts.remove(customer, shop, skuId));
    }

    @DeleteMapping
    ResponseEntity<CartService.Cart> clear(@PathVariable String storeSlug) {
        return run(storeSlug, (customer, shop) -> () -> carts.clear(customer, shop));
    }

    private interface Work {
        Supplier<CartService.Cart> with(UUID customerId, PublicStoreService.Shop shop);
    }

    private ResponseEntity<CartService.Cart> run(String slug, Work work) {
        TeleCartPrincipal principal = principals.current();
        if (principal.actorType() != ActorType.CUSTOMER) {
            throw new BusinessRuleViolation(HttpStatus.FORBIDDEN, "FORBIDDEN", "This action is not available for this account.");
        }
        limits.check(RequestRateLimits.Category.AUTHENTICATED, principal.accountId().toString());
        PublicStoreService.Shop shop = stores.shop(slug).orElseThrow(CartService::notFound);
        CartService.Cart cart = tenants.inTenant(shop.storeId(), work.with(principal.accountId(), shop));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(cart);
    }
}
