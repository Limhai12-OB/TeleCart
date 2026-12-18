/**
 * Catalog module (TD-006). Implemented in IM3: store categories (one subcategory level),
 * attribute templates, products (SM-03) with simple and variable types, variants as sellable
 * SKUs, pricing in the store currency, product images and administrator moderation. Every
 * store-scoped call runs in the store's tenant context (RLS).
 *
 * <p>Allowed dependencies are the modules below it in the dependency order of TD-006 §1.
 */
@ApplicationModule(displayName = "Catalog",
        allowedDependencies = {"audit", "identity", "identity :: *", "platform :: *", "seller", "store"})
package com.telecart.catalog;

import org.springframework.modulith.ApplicationModule;
