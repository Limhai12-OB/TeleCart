package com.telecart.store;

import com.telecart.platform.web.FieldValidationException;

import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/** Storefront slug rules (FR-STORE-004): 3–32 of a-z, 0-9 and inner hyphens; reserved names refused. */
public final class StoreSlugs {

    private static final Pattern SLUG = Pattern.compile("^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$");
    static final Set<String> RESERVED = Set.of("admin", "administrator", "api", "app", "apps", "auth", "billing", "bot", "cart",
            "checkout", "dashboard", "help", "login", "logout", "media", "official", "orders", "pay", "payment", "payments", "public",
            "root", "s", "security", "seller", "sellers", "settings", "shop", "static", "store", "stores", "support", "system",
            "telecart", "telegram", "test", "verify", "www");

    private StoreSlugs() {
    }

    public static String normalize(String raw) {
        String slug = raw == null ? "" : raw.trim().toLowerCase(Locale.ROOT);
        if (!SLUG.matcher(slug).matches() || slug.contains("--")) {
            throw new FieldValidationException("slug", "SLUG_INVALID",
                    "Use 3–32 lowercase letters, digits and single hyphens, starting and ending with a letter or digit.");
        }
        if (RESERVED.contains(slug) || slug.startsWith("telecart") || slug.startsWith("tele-cart")) {
            throw new FieldValidationException("slug", "SLUG_RESERVED", "This link name is reserved. Choose another one.");
        }
        return slug;
    }

    /** Proposed slug from a store name (FR-STORE-001); the seller can change it. */
    public static String propose(String name) {
        String ascii = java.text.Normalizer.normalize(name == null ? "" : name, java.text.Normalizer.Form.NFKD)
                .replaceAll("[^A-Za-z0-9]+", "-").replaceAll("(^-+|-+$)", "").toLowerCase(Locale.ROOT);
        if (ascii.length() > 32) {
            ascii = ascii.substring(0, 32).replaceAll("-+$", "");
        }
        return ascii.length() >= 3 ? ascii : "";
    }
}
