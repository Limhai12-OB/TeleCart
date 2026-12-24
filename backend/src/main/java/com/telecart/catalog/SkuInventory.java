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

    /** How the storefront shows stock (FR-SHOP-009, FR-INV-016/017): exact numbers or only a state; sold-out products shown or hidden. */
    record Display(boolean exactQuantity, boolean hideSoldOut) {
    }

    /** The store's customer-facing stock display settings (defaults: state only, sold-out shown). */
    Display display(UUID storeId);

    /** Creates the zero balance of a new SKU (no movement: nothing has changed). */
    void initialize(UUID storeId, UUID variantId);

    Map<UUID, Stock> stock(UUID storeId, Collection<UUID> variantIds);

    /** Whether any movement exists for these SKUs (history that must be preserved). */
    boolean hasMovements(UUID storeId, Collection<UUID> variantIds);

    /** Removes zero balances of SKUs that never moved (deletion of an unused draft only). */
    void removeUnused(UUID storeId, Collection<UUID> variantIds);

    /**
     * Records the first stock of new SKUs as INITIAL_STOCK movements through the normal locked, insert-only ledger
     * (D-14, D-15). Quantities must be 1 to 1,000,000; SKUs that already moved are refused.
     */
    void recordInitialStock(UUID sellerId, UUID storeId, Map<UUID, Integer> quantities);
}
