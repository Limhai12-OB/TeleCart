/**
 * Administration and support module (TD-006). Boundary only. No business logic before its implementation milestone (IMP-001).
 *
 * <p>Allowed dependencies are the modules below it in the dependency order of TD-006 §1.
 */
@ApplicationModule(displayName = "Administration and support", allowedDependencies = {"aftersales :: *", "audit :: *", "cart :: *", "catalog :: *", "fulfillment :: *", "identity :: *", "inventory :: *", "notification :: *", "ordering :: *", "payment :: *", "platform :: *", "seller :: *", "store :: *"})
package com.telecart.administration;

import org.springframework.modulith.ApplicationModule;
