package com.telecart.inventory;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.telecart.store.StoreViews;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** API bodies of the inventory operations (TD-019; IM3 optional additions reported in IMP-009). */
public final class InventoryViews {

    private InventoryViews() {
    }

    /**
     * productId, productName, attributeValues, effectiveThreshold and availability are IM3 additions. thumbnailUrl (D-18) is the
     * seller-only, store-scoped media path of the product's first ready photo, never a public address; absent without a photo.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record InventoryBalance(UUID skuId, String skuCode, UUID productId, StoreViews.LocalizedText productName,
                                   List<StoreViews.LocalizedText> attributeValues, String productStatus, int onHand, int reserved,
                                   int available, Integer lowStockThreshold, int effectiveThreshold, String availability, long version,
                                   String thumbnailUrl) {
    }

    public record InventoryPage(List<InventoryBalance> items, String nextCursor) {
    }

    public record StockAdjustment(UUID skuId, String type, String quantityDelta, String reasonNote, Long expectedVersion) {
    }

    public record BulkStockAdjustment(List<StockAdjustment> adjustments) {
    }

    public record BulkResult(int applied, List<InventoryBalance> balances) {
    }

    /**
     * productId, productName, attributeValues and productStatus (D-17) are read from the product as it is now: the ledger row itself
     * is never changed, so a renamed product shows its current name and an archived one keeps its name with status ARCHIVED.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record InventoryMovement(UUID movementId, UUID skuId, String skuCode, String type, String onHandDelta, String reservedDelta,
                                    int onHandAfter, int reservedAfter, UUID orderId, String actorType, String reason, Instant occurredAt,
                                    UUID productId, StoreViews.LocalizedText productName, List<StoreViews.LocalizedText> attributeValues,
                                    String productStatus) {
    }

    public record MovementPage(List<InventoryMovement> items, String nextCursor) {
    }

    public record SkuThreshold(UUID skuId, Integer threshold) {
    }

    /** quantityDisplay (FR-INV-017) and soldOutDisplay (FR-INV-016) are IM3 additions. */
    public record LowStockSettings(Integer defaultThreshold, List<SkuThreshold> perSku, String quantityDisplay, String soldOutDisplay,
                                   Long version) {
    }
}
