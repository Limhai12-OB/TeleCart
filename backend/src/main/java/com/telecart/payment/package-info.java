/**
 * Payments module (TD-006). Boundary only. No business logic before its implementation milestone (IMP-001).
 *
 * <p>Allowed dependencies are the modules below it in the dependency order of TD-006 §1.
 */
@ApplicationModule(displayName = "Payments", allowedDependencies = {"audit :: *", "cart :: *", "catalog :: *", "identity :: *", "inventory :: *", "ordering :: *", "platform :: *", "seller :: *", "store :: *"})
package com.telecart.payment;

import org.springframework.modulith.ApplicationModule;
