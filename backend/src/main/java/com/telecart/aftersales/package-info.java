/**
 * Aftersales (cancellation, returns, refunds) module (TD-006). Boundary only. No business logic before its implementation milestone (IMP-001).
 *
 * <p>Allowed dependencies are the modules below it in the dependency order of TD-006 §1.
 */
@ApplicationModule(displayName = "Aftersales (cancellation, returns, refunds)", allowedDependencies = {"audit :: *", "cart :: *", "catalog :: *", "fulfillment :: *", "identity :: *", "inventory :: *", "ordering :: *", "payment :: *", "platform :: *", "seller :: *", "store :: *"})
package com.telecart.aftersales;

import org.springframework.modulith.ApplicationModule;
