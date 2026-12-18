package com.telecart.catalog;

import com.telecart.identity.RecentAuthentication;
import com.telecart.identity.TeleCartPrincipal;
import com.telecart.platform.idempotency.IdempotencyScope;
import com.telecart.platform.idempotency.IdempotentCommands;
import com.telecart.platform.tenant.TenantTransactions;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/** moderateProduct (FR-CAT-017, FR-ADMIN-006): administrator hide/unhide with reason; recent MFA required. */
@RestController
public class AdminCatalogController {

    private final RecentAuthentication principals;
    private final IdempotentCommands idempotent;
    private final TenantTransactions tenants;
    private final ProductService products;

    public AdminCatalogController(RecentAuthentication principals, IdempotentCommands idempotent, TenantTransactions tenants,
                                  ProductService products) {
        this.principals = principals;
        this.idempotent = idempotent;
        this.tenants = tenants;
        this.products = products;
    }

    @PostMapping("/api/v1/admin/stores/{storeId}/products/{productId}/moderation")
    ResponseEntity<CatalogViews.SellerProduct> moderate(@PathVariable UUID storeId, @PathVariable UUID productId,
                                                        @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                        @RequestBody CatalogViews.ModerationAction body) {
        TeleCartPrincipal admin = principals.require();
        return idempotent.execute(IdempotencyScope.ADMIN, admin.accountId(), key, "moderateProduct:" + productId, body,
                CatalogViews.SellerProduct.class, () -> ResponseEntity.ok(tenants.inPlatformScope(
                        () -> products.moderate(admin.accountId(), storeId, productId, body.action(), body.reason()))));
    }
}
