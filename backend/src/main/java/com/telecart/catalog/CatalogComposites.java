package com.telecart.catalog;

import com.telecart.platform.web.FieldValidationException;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Operations that combine several catalog steps into one all-or-nothing change (PDV2-021 D-14, D-15). They must run inside the
 * caller's tenant transaction (one store, one seller): any failure rolls back every row, and every quota, SKU, price and stock
 * rule is the one of the single-step operations, because those operations are called here. Stock only moves through the
 * inventory ledger. Photo files written before a failure are removed by the storage rollback hook (best effort, see
 * StoredObjects).
 */
@Service
public class CatalogComposites {

    static final int MAX_QUANTITY = 1_000_000;

    private final ProductService products;
    private final ProductMediaService media;
    private final ObjectProvider<SkuInventory> inventory;

    public CatalogComposites(ProductService products, ProductMediaService media, ObjectProvider<SkuInventory> inventory) {
        this.products = products;
        this.media = media;
        this.inventory = inventory;
    }

    /** D-15: replaces the option types (used values stay protected), adds the listed options with prices and first stock. */
    public CatalogViews.SellerProduct configureVariants(UUID sellerId, UUID storeId, UUID productId, long expectedVersion,
                                                        CatalogViews.VariantConfiguration c) {
        if (c == null || c.variants() == null || c.variants().isEmpty()) {
            throw new FieldValidationException("variants", "VALIDATION_FAILED", "Add at least one option.");
        }
        CatalogViews.SellerProduct current = products.get(storeId, productId);
        if (current.version() != expectedVersion) {
            throw com.telecart.platform.web.Versions.conflict();
        }
        if (c.attributes() != null) {
            products.update(sellerId, storeId, productId, expectedVersion,
                    new CatalogViews.ProductWrite(null, null, null, null, null, null, null, c.attributes()));
        }
        Map<UUID, Integer> stock = new LinkedHashMap<>();
        for (int i = 0; i < c.variants().size(); i++) {
            CatalogViews.VariantSetup v = c.variants().get(i);
            Integer quantity = quantity(v.initialStock(), "variants[" + i + "].initialStock");
            CatalogViews.Variant created = products.createVariant(sellerId, storeId, productId,
                    new CatalogViews.VariantWrite(v.skuCode(), v.attributeValues(), v.price(), v.costPrice(), true));
            if (quantity != null && quantity > 0) {
                stock.put(created.variantId(), quantity);
            }
        }
        ledger().recordInitialStock(sellerId, storeId, stock);
        return products.get(storeId, productId);
    }

    /** D-14: a simple product with its price, first stock and optional first photo; "add to store" only when it is sellable. */
    public CatalogViews.QuickProductResult quickProduct(UUID sellerId, UUID storeId, CatalogViews.QuickProductWrite w, byte[] photo) {
        if (w == null) {
            throw new FieldValidationException("product", "VALIDATION_FAILED", "Describe the product.");
        }
        String intent = w.intent() == null ? "" : w.intent();
        if (!"ADD_TO_STORE".equals(intent) && !"DRAFT".equals(intent)) {
            throw new FieldValidationException("intent", "VALIDATION_FAILED", "Choose ADD_TO_STORE or DRAFT.");
        }
        Integer quantity = quantity(w.initialStock(), "initialStock");
        CatalogViews.SellerProduct created = products.create(sellerId, storeId,
                new CatalogViews.ProductWrite("SIMPLE", w.name(), w.description(), w.categoryId(), w.price(), null, null, null));
        UUID productId = created.productId();
        if (quantity != null && quantity > 0) {
            ledger().recordInitialStock(sellerId, storeId, Map.of(created.variants().getFirst().variantId(), quantity));
        }
        if (photo != null && photo.length > 0) {
            media.upload(sellerId, storeId, productId, photo, null, null);
        }
        List<String> missing = new ArrayList<>();
        String outcome = "SAVED_AS_DRAFT";
        if ("ADD_TO_STORE".equals(intent)) {
            if (products.sellable(storeId, productId)) {
                products.transition(sellerId, storeId, productId, "ACTIVATE");
                outcome = "ADDED_TO_STORE";
            } else {
                missing.add("PRICE");
            }
        }
        return new CatalogViews.QuickProductResult(products.get(storeId, productId), outcome, missing);
    }

    private static Integer quantity(Integer value, String field) {
        if (value != null && (value < 0 || value > MAX_QUANTITY)) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "Enter a whole number from 0 to 1,000,000.");
        }
        return value;
    }

    private SkuInventory ledger() {
        SkuInventory i = inventory.getIfAvailable();
        if (i == null) {
            throw new IllegalStateException("Inventory module not available");
        }
        return i;
    }
}
