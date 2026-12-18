/**
 * Store management module (TD-006). Implemented in IM2: stores, quota, slugs, branding, payment
 * settings with ownership review, fulfillment, policies, publication checklist, lifecycle (SM-02)
 * and public store resolution. All store-scoped access runs in a tenant transaction (RLS).
 *
 * <p>Allowed dependencies are the modules below it in the dependency order of TD-006 §1.
 */
@ApplicationModule(displayName = "Store management",
        allowedDependencies = {"audit", "identity", "identity :: *", "platform :: *", "seller"})
package com.telecart.store;

import org.springframework.modulith.ApplicationModule;
