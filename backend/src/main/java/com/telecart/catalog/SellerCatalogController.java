package com.telecart.catalog;

import com.telecart.identity.authorization.StoreAccess;
import com.telecart.platform.idempotency.IdempotencyScope;
import com.telecart.platform.idempotency.IdempotentCommands;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.Versions;
import com.telecart.store.StoreService;
import com.telecart.store.StoreViews;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Seller catalog operations (TD-019 IM3). Every store-scoped call runs as the owner in the store's tenant context. */
@RestController
@RequestMapping("/api/v1/seller")
public class SellerCatalogController {

    private final StoreAccess access;
    private final StoreService stores;
    private final CategoryService categories;
    private final ProductService products;
    private final ProductMediaService media;
    private final IdempotentCommands idempotent;
    private final CatalogComposites composites;
    private final JdbcClient jdbc;
    private final JsonMapper json;

    public SellerCatalogController(StoreAccess access, StoreService stores, CategoryService categories, ProductService products,
                                   ProductMediaService media, IdempotentCommands idempotent, CatalogComposites composites, JdbcClient jdbc,
                                   JsonMapper json) {
        this.composites = composites;
        this.access = access;
        this.stores = stores;
        this.categories = categories;
        this.products = products;
        this.media = media;
        this.idempotent = idempotent;
        this.jdbc = jdbc;
        this.json = json;
    }

    /** Top-level fields sent as JSON null (PATCH: clear the value). */
    private java.util.Set<String> nulls(tools.jackson.databind.JsonNode body, String... allowed) {
        java.util.Set<String> out = new java.util.HashSet<>();
        for (String f : allowed) {
            if (body != null && body.has(f) && body.get(f).isNull()) {
                out.add(f);
            }
        }
        return out;
    }

    private <T> T read(tools.jackson.databind.JsonNode body, Class<T> type) {
        try {
            return json.treeToValue(body, type);
        } catch (RuntimeException e) {
            throw new BusinessRuleViolation(HttpStatus.BAD_REQUEST, "MALFORMED_REQUEST", "The request body is not valid.");
        }
    }

    @GetMapping("/attribute-templates")
    CatalogViews.AttributeTemplateList templates() {
        access.currentSeller();
        return new CatalogViews.AttributeTemplateList(jdbc.sql("SELECT id, code, CAST(name AS text), CAST(\"values\" AS text) FROM attribute_template ORDER BY position, code")
                .query((rs, n) -> new CatalogViews.AttributeTemplate(rs.getObject(1, UUID.class), rs.getString(2),
                        json.readValue(rs.getString(3), StoreViews.LocalizedText.class), json.readValue(rs.getString(4), ProductService.VALUES)))
                .list());
    }

    // ---------------------------------------------------------------- categories

    @GetMapping("/stores/{storeId}/categories")
    CatalogViews.CategoryList listCategories(@PathVariable UUID storeId) {
        return access.inOwnedStore(storeId, () -> categories.list(storeId));
    }

    @PostMapping("/stores/{storeId}/categories")
    ResponseEntity<CatalogViews.Category> createCategory(@PathVariable UUID storeId, @RequestBody CatalogViews.CategoryWrite body) {
        UUID seller = access.currentSeller();
        CatalogViews.Category c = access.inOwnedStore(storeId, () -> {
            stores.requireMutable(storeId);
            return categories.create(seller, storeId, body);
        });
        return ResponseEntity.status(HttpStatus.CREATED).eTag(Versions.etag(c.version())).body(c);
    }

    @PatchMapping("/stores/{storeId}/categories/{categoryId}")
    ResponseEntity<CatalogViews.Category> updateCategory(@PathVariable UUID storeId, @PathVariable UUID categoryId,
                                                         @RequestHeader(value = "If-Match", required = false) String ifMatch,
                                                         @RequestBody tools.jackson.databind.JsonNode raw) {
        long version = Versions.ifMatch(ifMatch, true);
        UUID seller = access.currentSeller();
        CatalogViews.CategoryWrite body = read(raw, CatalogViews.CategoryWrite.class);
        java.util.Set<String> cleared = nulls(raw, "parentId");
        CatalogViews.Category c = access.inOwnedStore(storeId, () -> {
            stores.requireMutable(storeId);
            return categories.update(seller, storeId, categoryId, version, body, cleared);
        });
        return ResponseEntity.ok().eTag(Versions.etag(c.version())).body(c);
    }

    @DeleteMapping("/stores/{storeId}/categories/{categoryId}")
    ResponseEntity<Void> deleteCategory(@PathVariable UUID storeId, @PathVariable UUID categoryId) {
        UUID seller = access.currentSeller();
        access.inOwnedStore(storeId, () -> {
            stores.requireMutable(storeId);
            categories.delete(seller, storeId, categoryId);
            return null;
        });
        return ResponseEntity.noContent().build();
    }

    // ---------------------------------------------------------------- products

    @GetMapping("/stores/{storeId}/products")
    CatalogViews.SellerProductPage listProducts(@PathVariable UUID storeId, @RequestParam(required = false) String q,
                                                @RequestParam(required = false) UUID categoryId, @RequestParam(required = false) String status,
                                                @RequestParam(required = false) String availability,
                                                @RequestParam(required = false) String sort, @RequestParam(required = false) String cursor,
                                                @RequestParam(defaultValue = "25") int limit) {
        return access.inOwnedStore(storeId, () -> products.list(storeId,
                new ProductService.ListQuery(q, categoryId, status, availability, sort, cursor, limit)));
    }

    @PostMapping("/stores/{storeId}/products")
    ResponseEntity<CatalogViews.SellerProduct> createProduct(@PathVariable UUID storeId,
                                                             @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                             @RequestBody CatalogViews.ProductWrite body) {
        UUID seller = access.currentSeller();
        return idempotent.execute(IdempotencyScope.SELLER, seller, key, "createProduct:" + storeId, body, CatalogViews.SellerProduct.class,
                () -> {
                    CatalogViews.SellerProduct p = access.inOwnedStore(storeId, () -> {
                        stores.requireMutable(storeId);
                        return products.create(seller, storeId, body);
                    });
                    return ResponseEntity.status(HttpStatus.CREATED).eTag(Versions.etag(p.version())).body(p);
                });
    }

    @GetMapping("/stores/{storeId}/products/{productId}")
    ResponseEntity<CatalogViews.SellerProduct> getProduct(@PathVariable UUID storeId, @PathVariable UUID productId) {
        CatalogViews.SellerProduct p = access.inOwnedStore(storeId, () -> products.get(storeId, productId));
        return ResponseEntity.ok().eTag(Versions.etag(p.version())).body(p);
    }

    @PatchMapping("/stores/{storeId}/products/{productId}")
    ResponseEntity<CatalogViews.SellerProduct> updateProduct(@PathVariable UUID storeId, @PathVariable UUID productId,
                                                             @RequestHeader(value = "If-Match", required = false) String ifMatch,
                                                             @RequestBody tools.jackson.databind.JsonNode raw) {
        long version = Versions.ifMatch(ifMatch, true);
        UUID seller = access.currentSeller();
        CatalogViews.ProductWrite body = read(raw, CatalogViews.ProductWrite.class);
        java.util.Set<String> cleared = nulls(raw, "categoryId", "costPrice");
        CatalogViews.SellerProduct p = access.inOwnedStore(storeId, () -> {
            stores.requireMutable(storeId);
            return products.update(seller, storeId, productId, version, body, cleared);
        });
        return ResponseEntity.ok().eTag(Versions.etag(p.version())).body(p);
    }

    @DeleteMapping("/stores/{storeId}/products/{productId}")
    ResponseEntity<Void> deleteProduct(@PathVariable UUID storeId, @PathVariable UUID productId) {
        UUID seller = access.currentSeller();
        access.inOwnedStore(storeId, () -> {
            stores.requireMutable(storeId);
            products.deleteDraft(seller, storeId, productId);
            return null;
        });
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/stores/{storeId}/products/{productId}/status-transitions")
    ResponseEntity<CatalogViews.SellerProduct> transition(@PathVariable UUID storeId, @PathVariable UUID productId,
                                                          @RequestBody CatalogViews.ProductStatusTransition body) {
        UUID seller = access.currentSeller();
        CatalogViews.SellerProduct p = access.inOwnedStore(storeId, () -> {
            stores.requireMutable(storeId);
            return products.transition(seller, storeId, productId, body.action());
        });
        return ResponseEntity.ok().eTag(Versions.etag(p.version())).body(p);
    }

    // ---------------------------------------------------------------- variants

    @PostMapping("/stores/{storeId}/products/{productId}/variants")
    ResponseEntity<CatalogViews.Variant> createVariant(@PathVariable UUID storeId, @PathVariable UUID productId,
                                                       @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                       @RequestBody CatalogViews.VariantWrite body) {
        UUID seller = access.currentSeller();
        // D-16 (BD Q6): required key, so a retry after a lost answer returns the first option instead of a duplicate error.
        return idempotent.execute(IdempotencyScope.SELLER, seller, key, "createVariant:" + productId, body,
                CatalogViews.Variant.class, () -> {
                    CatalogViews.Variant v = access.inOwnedStore(storeId, () -> {
                        stores.requireMutable(storeId);
                        return products.createVariant(seller, storeId, productId, body);
                    });
                    return ResponseEntity.status(HttpStatus.CREATED).eTag(Versions.etag(v.version())).body(v);
                });
    }

    @PatchMapping("/stores/{storeId}/products/{productId}/variants/{variantId}")
    ResponseEntity<CatalogViews.Variant> updateVariant(@PathVariable UUID storeId, @PathVariable UUID productId, @PathVariable UUID variantId,
                                                       @RequestHeader(value = "If-Match", required = false) String ifMatch,
                                                       @RequestBody tools.jackson.databind.JsonNode raw) {
        long version = Versions.ifMatch(ifMatch, true);
        UUID seller = access.currentSeller();
        CatalogViews.VariantWrite body = read(raw, CatalogViews.VariantWrite.class);
        java.util.Set<String> cleared = nulls(raw, "price", "costPrice");
        CatalogViews.Variant v = access.inOwnedStore(storeId, () -> {
            stores.requireMutable(storeId);
            return products.updateVariant(seller, storeId, productId, variantId, version, body, cleared);
        });
        return ResponseEntity.ok().eTag(Versions.etag(v.version())).body(v);
    }

    /** D-15: option types, options, prices and first stock in one all-or-nothing change. */
    @PostMapping("/stores/{storeId}/products/{productId}/variant-configuration")
    ResponseEntity<CatalogViews.SellerProduct> configureVariants(@PathVariable UUID storeId, @PathVariable UUID productId,
                                                                 @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                                 @RequestHeader(value = "If-Match", required = false) String ifMatch,
                                                                 @RequestBody CatalogViews.VariantConfiguration body) {
        long version = Versions.ifMatch(ifMatch, true);
        UUID seller = access.currentSeller();
        return idempotent.execute(IdempotencyScope.SELLER, seller, key, "configVariants:" + productId, Map.of("ifMatch", version, "body", body),
                CatalogViews.SellerProduct.class, () -> {
                    CatalogViews.SellerProduct p = access.inOwnedStore(storeId, () -> {
                        stores.requireMutable(storeId);
                        return composites.configureVariants(seller, storeId, productId, version, body);
                    });
                    return ResponseEntity.ok().eTag(Versions.etag(p.version())).body(p);
                });
    }

    /** D-14 (FR-CAT-020): one simple product with price, first stock and optional first photo, as a draft or added to the store. */
    @PostMapping(value = "/stores/{storeId}/quick-products", consumes = org.springframework.http.MediaType.MULTIPART_FORM_DATA_VALUE)
    ResponseEntity<CatalogViews.QuickProductResult> quickProduct(@PathVariable UUID storeId,
                                                                 @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                                 @RequestParam("product") String productJson,
                                                                 @RequestParam(value = "photo", required = false) MultipartFile photo) {
        UUID seller = access.currentSeller();
        CatalogViews.QuickProductWrite body;
        try {
            body = json.readValue(productJson, CatalogViews.QuickProductWrite.class);
        } catch (RuntimeException e) {
            throw new BusinessRuleViolation(HttpStatus.BAD_REQUEST, "MALFORMED_REQUEST", "The product part is not valid JSON.");
        }
        byte[] bytes;
        try {
            bytes = photo == null || photo.isEmpty() ? null : photo.getBytes();
        } catch (IOException e) {
            throw new BusinessRuleViolation(HttpStatus.BAD_REQUEST, "MALFORMED_REQUEST", "The upload could not be read.");
        }
        return quick(storeId, seller, key, body, bytes);
    }

    /**
     * PROMPT-014C: the same operation as JSON, which can never carry a photo. The Seller Mini App uses it: its gateway forwards only
     * JSON to this path, so no upload reaches the backend from Telegram until device testing allows it (OI-076, RD-N01). A JSON
     * request and a multipart request without a photo have the same fingerprint, so one key means one product either way.
     */
    @PostMapping(value = "/stores/{storeId}/quick-products", consumes = org.springframework.http.MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<CatalogViews.QuickProductResult> quickProductJson(@PathVariable UUID storeId,
                                                                     @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                                     @RequestBody CatalogViews.QuickProductWrite body) {
        return quick(storeId, access.currentSeller(), key, body, null);
    }

    private ResponseEntity<CatalogViews.QuickProductResult> quick(UUID storeId, UUID seller, String key, CatalogViews.QuickProductWrite body,
                                                                  byte[] bytes) {
        // The key covers the product fields and the photo content, so a retry with another photo is a different request.
        Map<String, Object> fingerprint = new java.util.LinkedHashMap<>();
        fingerprint.put("product", body);
        fingerprint.put("photoSha256", bytes == null ? null : java.util.HexFormat.of().formatHex(com.telecart.platform.crypto.Digests.sha256(bytes)));
        return idempotent.execute(IdempotencyScope.SELLER, seller, key, "quickProduct:" + storeId, fingerprint,
                CatalogViews.QuickProductResult.class, () -> {
                    CatalogViews.QuickProductResult r = access.inOwnedStore(storeId, () -> {
                        stores.requireMutable(storeId);
                        return composites.quickProduct(seller, storeId, body, bytes);
                    });
                    return ResponseEntity.status(HttpStatus.CREATED).body(r);
                });
    }

    // ---------------------------------------------------------------- images

    @PostMapping("/stores/{storeId}/products/{productId}/images")
    ResponseEntity<CatalogViews.ProductImage> uploadImage(@PathVariable UUID storeId, @PathVariable UUID productId,
                                                          @RequestParam("file") MultipartFile file,
                                                          @RequestParam(value = "variantSkuIds", required = false) List<UUID> variantSkuIds,
                                                          @RequestParam(value = "altTextEn", required = false) String altEn,
                                                          @RequestParam(value = "altTextKm", required = false) String altKm) {
        UUID seller = access.currentSeller();
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new BusinessRuleViolation(HttpStatus.BAD_REQUEST, "MALFORMED_REQUEST", "The upload could not be read.");
        }
        CatalogViews.ProductImage image = access.inOwnedStore(storeId, () -> {
            stores.requireMutable(storeId);
            return media.upload(seller, storeId, productId, bytes, variantSkuIds,
                    altEn == null && altKm == null ? null : new StoreViews.LocalizedText(altKm, altEn));
        });
        return ResponseEntity.status(HttpStatus.CREATED).body(image);
    }

    @PatchMapping("/stores/{storeId}/products/{productId}/images/{mediaId}")
    CatalogViews.ProductImage updateImage(@PathVariable UUID storeId, @PathVariable UUID productId, @PathVariable UUID mediaId,
                                          @RequestBody CatalogViews.ProductImageUpdate body) {
        UUID seller = access.currentSeller();
        return access.inOwnedStore(storeId, () -> {
            stores.requireMutable(storeId);
            return media.update(seller, storeId, productId, mediaId, body);
        });
    }

    @DeleteMapping("/stores/{storeId}/products/{productId}/images/{mediaId}")
    ResponseEntity<Void> deleteImage(@PathVariable UUID storeId, @PathVariable UUID productId, @PathVariable UUID mediaId) {
        UUID seller = access.currentSeller();
        access.inOwnedStore(storeId, () -> {
            stores.requireMutable(storeId);
            media.delete(seller, storeId, productId, mediaId);
            return null;
        });
        return ResponseEntity.noContent().build();
    }
}
