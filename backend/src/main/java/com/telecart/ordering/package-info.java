/**
 * Ordering (checkout, orders, test orders) module (TD-006). Boundary only. No business logic before its implementation milestone (IMP-001).
 *
 * <p>Allowed dependencies are the modules below it in the dependency order of TD-006 §1.
 */
@ApplicationModule(displayName = "Ordering (checkout, orders, test orders)", allowedDependencies = {"audit :: *", "cart :: *", "catalog :: *", "identity :: *", "inventory :: *", "platform :: *", "seller :: *", "store :: *"})
package com.telecart.ordering;

import org.springframework.modulith.ApplicationModule;
