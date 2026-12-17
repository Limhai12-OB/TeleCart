/**
 * Seller onboarding and verification module (TD-006). Boundary only. No business logic before its implementation milestone (IMP-001).
 *
 * <p>Allowed dependencies are the modules below it in the dependency order of TD-006 §1.
 */
@ApplicationModule(displayName = "Seller onboarding and verification", allowedDependencies = {"audit :: *", "identity :: *", "platform :: *"})
package com.telecart.seller;

import org.springframework.modulith.ApplicationModule;
