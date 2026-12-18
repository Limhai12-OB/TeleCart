package com.telecart.catalog;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;

/**
 * Inventory operations the catalog needs for its SKUs, implemented by the inventory module (which
 * depends on the catalog). Runs inside the caller's tenant transaction.
 */
public interface SkuInventory {

    record Stock(int onHand, int reserved, int available, boolean lowStock) {
    }

    /** Creates the zero balance of a new SKU (no movement: nothing has changed). */
    void initialize(UUID storeId, UUID variantId);

    Map<UUID, Stock> stock(UUID storeId, Collection<UUID> variantIds);

    /** Whether any movement exists for these SKUs (history that must be preserved). */
    boolean hasMovements(UUID storeId, Collection<UUID> variantIds);

    /** Removes zero balances of SKUs that never moved (deletion of an unused draft only). */
    void removeUnused(UUID storeId, Collection<UUID> variantIds);
}
