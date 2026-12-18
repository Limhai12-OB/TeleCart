package com.telecart.identity.authorization;

import com.telecart.identity.ActorType;
import com.telecart.identity.RecentAuthentication;
import com.telecart.identity.TeleCartPrincipal;
import com.telecart.platform.tenant.TenantTransactions;
import com.telecart.platform.web.BusinessRuleViolation;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.util.UUID;
import java.util.function.Supplier;

/**
 * {@code requireOwnedStore} (TD-017 §3): the authenticated seller must own the store, decided
 * from server-side data only; the work then runs in that store's tenant transaction (RLS context).
 * Fails closed: without a {@link StoreOwnership} implementation every request is refused.
 * Refusals use the same 404 as a missing store so other stores' ids cannot be confirmed.
 */
@Component
public class StoreAccess {

    private final RecentAuthentication principals;
    private final ObjectProvider<StoreOwnership> ownership;
    private final TenantTransactions tenants;

    public StoreAccess(RecentAuthentication principals, ObjectProvider<StoreOwnership> ownership, TenantTransactions tenants) {
        this.principals = principals;
        this.ownership = ownership;
        this.tenants = tenants;
    }

    public <T> T inOwnedStore(UUID storeId, Supplier<T> work) {
        TeleCartPrincipal principal = principals.current();
        StoreOwnership source = ownership.getIfAvailable();
        if (principal.actorType() != ActorType.SELLER || storeId == null || source == null
                || !source.isOwner(principal.accountId(), storeId)) {
            throw new BusinessRuleViolation(HttpStatus.NOT_FOUND, "NOT_FOUND", "The requested resource was not found.");
        }
        return tenants.inStore(principal.accountId(), storeId, work);
    }

    /** The authenticated seller (for seller-scoped operations such as listing and creating stores). */
    public UUID currentSeller() {
        TeleCartPrincipal principal = principals.current();
        if (principal.actorType() != ActorType.SELLER) {
            throw new BusinessRuleViolation(HttpStatus.FORBIDDEN, "FORBIDDEN", "This action is for store owners.");
        }
        return principal.accountId();
    }
}
