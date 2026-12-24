package com.telecart.catalog;

import com.telecart.platform.tenant.TenantTransactions;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.FieldValidationException;
import com.telecart.store.PublicStoreService;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * listStoreCategories, listStoreProducts and getStoreProduct (PROMPT-015). Anonymous reads of a
 * readable store only (Published or Paused, FR-SHOP-013, FR-SHOP-017): a draft, suspended, closing,
 * closed or unknown store is not found, exactly like getPublicStore. Responses carry both languages;
 * clients pick one with the documented fallback (FR-SHOP-012). Responses are revalidated on every use
 * (no-cache): a product the seller hides must disappear at once.
 */
@RestController
public class PublicCatalogController {

    private final PublicStoreService stores;
    private final TenantTransactions tenants;
    private final StorefrontCatalog catalog;

    public PublicCatalogController(PublicStoreService stores, TenantTransactions tenants, StorefrontCatalog catalog) {
        this.stores = stores;
        this.tenants = tenants;
        this.catalog = catalog;
    }

    @GetMapping("/api/v1/public/stores/{storeSlug}/categories")
    ResponseEntity<StorefrontCatalog.PublicCategoryList> categories(@PathVariable String storeSlug) {
        UUID storeId = storeId(storeSlug);
        return fresh(tenants.inTenant(storeId, () -> catalog.categories(storeId)));
    }

    @GetMapping("/api/v1/public/stores/{storeSlug}/products")
    ResponseEntity<StorefrontCatalog.ProductSummaryPage> products(@PathVariable String storeSlug,
                                                                  @RequestParam(required = false) String q,
                                                                  @RequestParam(required = false) UUID categoryId,
                                                                  @RequestParam(required = false) Boolean inStock,
                                                                  @RequestParam(required = false) String sort,
                                                                  @RequestParam(required = false) String cursor,
                                                                  @RequestParam(required = false) Integer limit,
                                                                  @RequestParam(required = false) String minPrice,
                                                                  @RequestParam(required = false) String maxPrice) {
        // Price-range filters are P1 (FR-SHOP-018): refused rather than silently ignored.
        if (minPrice != null || maxPrice != null) {
            throw new FieldValidationException(minPrice != null ? "minPrice" : "maxPrice", "VALIDATION_FAILED",
                    "Price filters are not available yet.");
        }
        UUID storeId = storeId(storeSlug);
        StorefrontCatalog.Query query = new StorefrontCatalog.Query(q, categoryId, inStock, sort, cursor, limit);
        return fresh(tenants.inTenant(storeId, () -> catalog.products(storeId, query)));
    }

    @GetMapping("/api/v1/public/stores/{storeSlug}/products/{productId}")
    ResponseEntity<StorefrontCatalog.ProductDetail> product(@PathVariable String storeSlug, @PathVariable UUID productId) {
        UUID storeId = storeId(storeSlug);
        return fresh(tenants.inTenant(storeId, () -> catalog.product(storeId, productId)).orElseThrow(PublicCatalogController::notFound));
    }

    private UUID storeId(String slug) {
        return stores.shop(slug).map(PublicStoreService.Shop::storeId).orElseThrow(PublicCatalogController::notFound);
    }

    private static <T> ResponseEntity<T> fresh(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noCache()).body(body);
    }

    private static BusinessRuleViolation notFound() {
        return new BusinessRuleViolation(HttpStatus.NOT_FOUND, "NOT_FOUND", "The requested resource was not found.");
    }
}
