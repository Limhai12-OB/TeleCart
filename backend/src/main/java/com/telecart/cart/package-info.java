/**
 * Cart module (TD-006). Implemented in PROMPT-015: one persistent cart per customer per store, revalidated
 * against the catalog on every read, never reserving stock (FR-CART-001 to FR-CART-011).
 *
 * <p>Allowed dependencies are the modules below it in the dependency order of TD-006 §1.
 */
@ApplicationModule(displayName = "Cart", allowedDependencies = {"audit", "catalog", "identity", "identity :: *", "inventory", "platform :: *", "seller", "store"})
package com.telecart.cart;

import org.springframework.modulith.ApplicationModule;
