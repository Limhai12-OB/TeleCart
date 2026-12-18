package com.telecart.identity.authorization;

import java.util.UUID;

/**
 * Source of truth for store ownership, implemented by the store module in IM2
 * ({@code store.owner_seller_id}). Until an implementation exists, store access is denied.
 */
public interface StoreOwnership {

    boolean isOwner(UUID sellerId, UUID storeId);
}
