/**
 * Inventory module (TD-006). Implemented in IM3: per-SKU balances (on-hand, reserved, available),
 * the append-only movement ledger, seller adjustments with concurrency control, low-stock
 * thresholds and storefront visibility settings. Reservations, dispatch and returns arrive with
 * orders (IM4 and later); the ledger already accepts their movement types.
 *
 * <p>Allowed dependencies are the modules below it in the dependency order of TD-006 §1.
 */
@ApplicationModule(displayName = "Inventory",
        allowedDependencies = {"audit", "catalog", "identity", "identity :: *", "platform :: *", "store"})
package com.telecart.inventory;

import org.springframework.modulith.ApplicationModule;
