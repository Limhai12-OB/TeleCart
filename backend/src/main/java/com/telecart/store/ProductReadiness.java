package com.telecart.store;

import java.util.UUID;

/**
 * Publication requirement ACTIVE_PRODUCT (FR-STORE-009), implemented by the catalog module. Without
 * an implementation the requirement is never met (fail closed).
 */
public interface ProductReadiness {

    /** At least one Active, not moderation-hidden product with an active SKU and a valid price. */
    boolean hasEligibleActiveProduct(UUID storeId);
}
