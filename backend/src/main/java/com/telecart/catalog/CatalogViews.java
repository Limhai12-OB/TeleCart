package com.telecart.catalog;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.telecart.store.StoreViews;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** API bodies of the catalog operations (TD-019; IM3 optional additions are reported in IMP-009). */
public final class CatalogViews {

    private CatalogViews() {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Category(UUID categoryId, UUID parentId, StoreViews.LocalizedText name, Integer position, Integer productCount,
                           long version) {
    }

    public record CategoryList(List<Category> items) {
    }

    public record CategoryWrite(UUID parentId, StoreViews.LocalizedText name, Integer position) {
    }

    public record AttributeTemplate(UUID templateId, String code, StoreViews.LocalizedText name, List<StoreViews.LocalizedText> values) {
    }

    public record AttributeTemplateList(List<AttributeTemplate> items) {
    }

    public record ProductAttribute(StoreViews.LocalizedText name, List<StoreViews.LocalizedText> values) {
    }

    public record Discount(String type, String value, Boolean active) {
    }

    /** type (SIMPLE or VARIABLE) is an IM3 addition; it is fixed when the product is created. */
    public record ProductWrite(String type, StoreViews.LocalizedText name, StoreViews.LocalizedText description, UUID categoryId,
                               StoreViews.Money basePrice, StoreViews.Money costPrice, Discount discount,
                               List<ProductAttribute> attributes) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Variant(UUID variantId, UUID skuId, String skuCode, List<StoreViews.LocalizedText> attributeValues,
                          StoreViews.Money price, StoreViews.Money costPrice, boolean active, Integer onHand, Integer reserved,
                          Integer available, long version) {
    }

    public record VariantWrite(String skuCode, List<StoreViews.LocalizedText> attributeValues, StoreViews.Money price,
                               StoreViews.Money costPrice, Boolean active) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ProductImage(UUID mediaId, String url, String thumbnailUrl, Integer width, Integer height, Integer position,
                               List<UUID> variantSkuIds, StoreViews.LocalizedText altText) {
    }

    public record ProductImageUpdate(Integer position, List<UUID> variantSkuIds, StoreViews.LocalizedText altText) {
    }

    /** type, availableQuantity and availability are IM3 additions (product list and status screens). */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record SellerProduct(UUID productId, String type, String status, boolean moderationHidden, String moderationReason,
                                StoreViews.LocalizedText name, StoreViews.LocalizedText description, UUID categoryId,
                                StoreViews.Money basePrice, StoreViews.Money costPrice, Discount discount, List<ProductAttribute> attributes,
                                List<Variant> variants, List<ProductImage> images, Integer availableQuantity, String availability,
                                Instant createdAt, long version) {
    }

    public record SellerProductPage(List<SellerProduct> items, String nextCursor, Integer total) {
    }

    public record ProductStatusTransition(String action) {
    }

    public record ModerationAction(String action, String reason) {
    }

    /** D-15: option types, new options, their prices and first stock, saved all or nothing. */
    public record VariantConfiguration(List<ProductAttribute> attributes, List<VariantSetup> variants) {
    }

    public record VariantSetup(String skuCode, List<StoreViews.LocalizedText> attributeValues, StoreViews.Money price,
                               StoreViews.Money costPrice, Integer initialStock) {
    }

    /** D-14 (FR-CAT-020): one simple product with price, first stock and optional first photo. intent: ADD_TO_STORE or DRAFT. */
    public record QuickProductWrite(StoreViews.LocalizedText name, StoreViews.LocalizedText description, UUID categoryId,
                                    StoreViews.Money price, Integer initialStock, String intent) {
    }

    /** outcome: ADDED_TO_STORE or SAVED_AS_DRAFT; missing lists why a product asked to be added stayed a draft. */
    public record QuickProductResult(SellerProduct product, String outcome, List<String> missing) {
    }
}
