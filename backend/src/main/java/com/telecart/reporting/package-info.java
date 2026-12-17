/**
 * Reporting and exports module (TD-006). Boundary only. No business logic before its implementation milestone (IMP-001).
 *
 * <p>Allowed dependencies are the modules below it in the dependency order of TD-006 §1.
 */
@ApplicationModule(displayName = "Reporting and exports", allowedDependencies = {"aftersales :: *", "audit :: *", "cart :: *", "catalog :: *", "fulfillment :: *", "identity :: *", "inventory :: *", "ordering :: *", "payment :: *", "platform :: *", "seller :: *", "store :: *"})
package com.telecart.reporting;

import org.springframework.modulith.ApplicationModule;
