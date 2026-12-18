package com.telecart.catalog;

import com.telecart.platform.config.PlatformSettings;
import com.telecart.platform.web.FieldValidationException;
import com.telecart.store.StoreViews;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.Locale;
import java.util.UUID;

/** Limits (FR-CAT-006, FR-CAT-007, FR-CAT-010), money precision (FR-PRICE-001, -003, -007) and text rules. */
@Component
public class CatalogRules {

    static final String PRODUCTS = "limits.products_per_store";
    static final String VARIANTS = "limits.variants_per_product";
    static final String IMAGES = "limits.images_per_product";

    private final PlatformSettings settings;

    public CatalogRules(PlatformSettings settings) {
        this.settings = settings;
    }

    int productLimit(UUID sellerId, UUID storeId) {
        return settings.override(sellerId, storeId, "PRODUCTS_PER_STORE").orElse(settings.intValue(PRODUCTS, 500));
    }

    int variantLimit(UUID sellerId, UUID storeId) {
        return settings.override(sellerId, storeId, "VARIANTS_PER_PRODUCT").orElse(settings.intValue(VARIANTS, 100));
    }

    int imageLimit(UUID sellerId, UUID storeId) {
        return settings.override(sellerId, storeId, "IMAGES_PER_PRODUCT").orElse(settings.intValue(IMAGES, 10));
    }

    /** Exact decimal in the store currency: USD up to 2 decimals, KHR whole riel; never rounded silently. */
    static BigDecimal money(StoreViews.Money money, String currency, String field, boolean required) {
        if (money == null || money.amount() == null || money.amount().isBlank()) {
            if (required) {
                throw new FieldValidationException(field, "VALIDATION_FAILED", "Enter a price.");
            }
            return null;
        }
        if (money.currency() != null && !currency.equals(money.currency())) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "Prices use the store currency (" + currency + ").");
        }
        String pattern = "KHR".equals(currency) ? "^[0-9]{1,12}$" : "^[0-9]{1,12}(\\.[0-9]{1,2})?$";
        String amount = money.amount().trim();
        if (!amount.matches(pattern)) {
            throw new FieldValidationException(field, "VALIDATION_FAILED",
                    "KHR".equals(currency) ? "Enter whole riel without decimals." : "Enter an amount with at most 2 decimals.");
        }
        BigDecimal value = new BigDecimal(amount);
        if (value.compareTo(new BigDecimal("999999999999.99")) > 0) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "The amount is too large.");
        }
        return value;
    }

    static StoreViews.LocalizedText text(StoreViews.LocalizedText t, int max, String field, boolean required) {
        String km = t == null ? null : clean(t.km());
        String en = t == null ? null : clean(t.en());
        if (km == null && en == null) {
            if (required) {
                throw new FieldValidationException(field, "VALIDATION_FAILED", "Enter this in Khmer or English.");
            }
            return null;
        }
        if ((km != null && km.length() > max) || (en != null && en.length() > max)) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "Use at most " + max + " characters.");
        }
        return new StoreViews.LocalizedText(km, en);
    }

    static String clean(String v) {
        if (v == null) {
            return null;
        }
        String s = v.strip();
        if (s.isEmpty()) {
            return null;
        }
        if (s.chars().anyMatch(c -> Character.isISOControl(c) && c != '\n')) {
            throw new FieldValidationException("text", "VALIDATION_FAILED", "Remove control characters.");
        }
        return s;
    }

    /** Lower-case key of a localized value used to compare names and attribute values. */
    static String key(StoreViews.LocalizedText t) {
        String v = t.en() != null ? t.en() : t.km();
        return v == null ? "" : v.toLowerCase(Locale.ROOT).strip();
    }

    /** SKU codes (FR-CAT-008, FR-CAT-009): upper-case A-Z, 0-9, '.', '_', '-', at most 64, starting with a letter or digit. */
    static String skuCode(String raw) {
        String code = raw == null ? "" : raw.strip().toUpperCase(Locale.ROOT).replaceAll("\\s+", "-");
        if (!code.matches("^[A-Z0-9][A-Z0-9._-]{0,63}$")) {
            throw new FieldValidationException("skuCode", "VALIDATION_FAILED",
                    "Use 1–64 letters, digits, '.', '_' or '-', starting with a letter or digit.");
        }
        return code;
    }
}
