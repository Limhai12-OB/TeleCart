package com.telecart.catalog;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.FieldValidationException;
import com.telecart.store.StoreViews;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Customer-facing catalog of one readable store (PROMPT-015; FR-SHOP-003 to FR-SHOP-011, FR-SHOP-015)
 * and the purchasable-SKU lookup the cart uses (TD-006 {@code CatalogQuery}). Only active products
 * that are not hidden by moderation are visible; only their active SKUs can be chosen. Cost prices,
 * SKU codes, stock ledgers and seller-side states are never returned. Stock is shown according to
 * the store's display settings (exact numbers only when the seller chose them). Discounts are not
 * applied: sale prices are deferred to R1.1 (FR-PRICE-009), so the regular price is the price.
 * Every method runs inside the caller's tenant transaction for {@code storeId}.
 */
@Service
public class StorefrontCatalog {

    public static final int PAGE_DEFAULT = 20;
    public static final int PAGE_MAX = 50;

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record PublicCategory(UUID categoryId, UUID parentId, StoreViews.LocalizedText name, Integer position, Integer productCount) {
    }

    public record PublicCategoryList(List<PublicCategory> items) {
    }

    /** maxPrice (contract addition) is present when the product's options have different prices. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ProductSummary(UUID productId, StoreViews.LocalizedText name, String thumbnailUrl, StoreViews.Money price,
                                 StoreViews.Money maxPrice, boolean available, Integer availableQuantity, UUID categoryId) {
    }

    public record ProductSummaryPage(List<ProductSummary> items, String nextCursor) {
    }

    /** attributeValues (contract addition) follow the order of the product's attributes. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record PublicVariant(UUID skuId, StoreViews.LocalizedText label, List<StoreViews.LocalizedText> attributeValues,
                                StoreViews.Money price, boolean available, Integer availableQuantity, List<UUID> imageIds) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ProductDetail(UUID productId, StoreViews.LocalizedText name, StoreViews.LocalizedText description, UUID categoryId,
                                List<CatalogViews.ProductImage> images, List<CatalogViews.ProductAttribute> attributes,
                                List<PublicVariant> variants) {
    }

    /** A SKU as the cart sees it: current price and whether it can be bought now (FR-CART-007, -008, -010). */
    public record Sku(UUID skuId, UUID productId, StoreViews.LocalizedText productName, StoreViews.LocalizedText variantLabel,
                      BigDecimal unitPrice, String currency, boolean purchasable, int available, String thumbnailUrl) {
    }

    public record Query(String q, UUID categoryId, Boolean inStock, String sort, String cursor, Integer limit) {
    }

    private record Item(UUID id, UUID categoryId, String nameJson, String currency, BigDecimal basePrice, Instant createdAt) {
    }

    private record Option(UUID id, UUID productId, String valuesJson, BigDecimal price, int position) {
    }

    private final JdbcClient jdbc;
    private final ObjectProvider<SkuInventory> inventory;
    private final ProductMediaService media;
    private final JsonMapper json;

    public StorefrontCatalog(JdbcClient jdbc, ObjectProvider<SkuInventory> inventory, ProductMediaService media, JsonMapper json) {
        this.jdbc = jdbc;
        this.inventory = inventory;
        this.media = media;
        this.json = json;
    }

    private SkuInventory inventory() {
        SkuInventory i = inventory.getIfAvailable();
        if (i == null) {
            throw new IllegalStateException("Inventory module not available");
        }
        return i;
    }

    // ---------------------------------------------------------------- categories (FR-SHOP-003)

    /** Categories with at least one visible product (empty categories are hidden); a parent counts its subcategories. */
    public PublicCategoryList categories(UUID storeId) {
        record Row(UUID id, UUID parentId, String nameJson, int position, int own) {
        }
        boolean hideSoldOut = inventory().display(storeId).hideSoldOut();
        Set<UUID> listed = hideSoldOut ? Set.copyOf(visibleIds(storeId, true)) : null;
        Map<UUID, Integer> counts = new HashMap<>();
        jdbc.sql("SELECT id, category_id FROM product WHERE store_id = :s AND status = 'ACTIVE' AND NOT moderation_hidden AND category_id IS NOT NULL")
                .param("s", storeId).query((rs, n) -> Map.entry(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class))).list()
                .stream().filter(e -> listed == null || listed.contains(e.getKey()))
                .forEach(e -> counts.merge(e.getValue(), 1, Integer::sum));
        List<Row> rows = jdbc.sql("SELECT id, parent_id, CAST(name AS text), position FROM category WHERE store_id = :s ORDER BY position, id")
                .param("s", storeId).query((rs, n) -> new Row(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3),
                        rs.getInt(4), 0)).list();
        Map<UUID, Integer> totals = new HashMap<>();
        for (Row r : rows) {
            int own = counts.getOrDefault(r.id(), 0);
            totals.merge(r.id(), own, Integer::sum);
            if (r.parentId() != null) {
                totals.merge(r.parentId(), own, Integer::sum);
            }
        }
        List<PublicCategory> items = rows.stream().filter(r -> totals.getOrDefault(r.id(), 0) > 0)
                .map(r -> new PublicCategory(r.id(), r.parentId(), json.readValue(r.nameJson(), StoreViews.LocalizedText.class), r.position(),
                        totals.get(r.id())))
                .toList();
        return new PublicCategoryList(items);
    }

    // ---------------------------------------------------------------- products (FR-SHOP-004 to FR-SHOP-006, FR-SHOP-009)

    public ProductSummaryPage products(UUID storeId, Query query) {
        int size = query.limit() == null ? PAGE_DEFAULT : query.limit();
        if (size < 1 || size > PAGE_MAX) {
            throw new FieldValidationException("limit", "VALIDATION_FAILED", "Choose a page size from 1 to " + PAGE_MAX + ".");
        }
        String raw = query.q() == null ? null : query.q().strip();
        if (raw != null && raw.length() > 100) {
            throw new FieldValidationException("q", "VALIDATION_FAILED", "Search for at most 100 characters.");
        }
        // Customers search product names only, in both languages (never SKU codes or descriptions).
        String q = raw == null || raw.isEmpty() ? null : "%" + raw.toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
        int offset = decodeCursor(query.cursor());
        List<Item> items = jdbc.sql("""
                SELECT p.id, p.category_id, CAST(p.name AS text), p.currency, p.base_price, p.created_at FROM product p
                 WHERE p.store_id = :s AND p.status = 'ACTIVE' AND NOT p.moderation_hidden
                   AND (CAST(:cat AS uuid) IS NULL OR p.category_id = CAST(:cat AS uuid)
                        OR p.category_id IN (SELECT c.id FROM category c WHERE c.store_id = p.store_id AND c.parent_id = CAST(:cat AS uuid)))
                   AND (CAST(:q AS text) IS NULL OR p.search_text LIKE CAST(:q AS text))
                """).param("s", storeId).param("cat", query.categoryId()).param("q", q)
                .query((rs, n) -> new Item(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), rs.getString(4),
                        rs.getBigDecimal(5), rs.getObject(6, OffsetDateTime.class).toInstant())).list();
        Map<UUID, List<Option>> options = options(storeId, items.stream().map(Item::id).toList());
        Map<UUID, SkuInventory.Stock> stock = stock(storeId, options);
        SkuInventory.Display display = inventory().display(storeId);
        boolean onlyInStock = Boolean.TRUE.equals(query.inStock()) || display.hideSoldOut();
        Comparator<ProductSummary> order = switch (query.sort() == null ? "NEWEST" : query.sort()) {
            // No relevance ranking exists yet: RELEVANCE keeps the newest-first order.
            case "NEWEST", "RELEVANCE" -> null;
            case "PRICE_ASC" -> Comparator.comparing((ProductSummary p) -> new BigDecimal(p.price().amount())).thenComparing(ProductSummary::productId);
            case "PRICE_DESC" -> Comparator.comparing((ProductSummary p) -> new BigDecimal(p.price().amount())).reversed()
                    .thenComparing(ProductSummary::productId);
            default -> throw new FieldValidationException("sort", "VALIDATION_FAILED", "Unknown sort order.");
        };
        // Newest first; ids are time-ordered (UUIDv7), so they break ties between products created at the same instant.
        List<Item> newest = items.stream().sorted(Comparator.comparing(Item::createdAt).thenComparing(Item::id).reversed()).toList();
        List<UUID> ids = newest.stream().map(Item::id).toList();
        Map<UUID, String> thumbnails = thumbnails(storeId, ids);
        List<ProductSummary> all = new ArrayList<>();
        for (Item i : newest) {
            List<Option> os = options.getOrDefault(i.id(), List.of());
            int available = os.stream().mapToInt(o -> available(stock, o.id())).sum();
            if (onlyInStock && available == 0) {
                continue;
            }
            BigDecimal min = os.stream().map(o -> price(o, i.basePrice())).min(Comparator.naturalOrder()).orElse(i.basePrice());
            BigDecimal max = os.stream().map(o -> price(o, i.basePrice())).max(Comparator.naturalOrder()).orElse(i.basePrice());
            all.add(new ProductSummary(i.id(), json.readValue(i.nameJson(), StoreViews.LocalizedText.class), thumbnails.get(i.id()),
                    StoreViews.Money.of(min, i.currency()), max.compareTo(min) == 0 ? null : StoreViews.Money.of(max, i.currency()),
                    available > 0, display.exactQuantity() ? available : null, i.categoryId()));
        }
        if (order != null) {
            all.sort(order);
        }
        List<ProductSummary> page = all.stream().skip(offset).limit(size).toList();
        String next = offset + size < all.size() ? encodeCursor(offset + size) : null;
        return new ProductSummaryPage(page, next);
    }

    // ---------------------------------------------------------------- product details (FR-SHOP-007, -008, -010, -011)

    public Optional<ProductDetail> product(UUID storeId, UUID productId) {
        record Head(String nameJson, String descriptionJson, UUID categoryId, String currency, BigDecimal basePrice, String attributesJson) {
        }
        Optional<Head> head = jdbc.sql("""
                SELECT CAST(name AS text), CAST(description AS text), category_id, currency, base_price, CAST(attributes AS text) FROM product
                 WHERE store_id = :s AND id = :p AND status = 'ACTIVE' AND NOT moderation_hidden
                """).param("s", storeId).param("p", productId)
                .query((rs, n) -> new Head(rs.getString(1), rs.getString(2), rs.getObject(3, UUID.class), rs.getString(4), rs.getBigDecimal(5),
                        rs.getString(6))).optional();
        if (head.isEmpty()) {
            return Optional.empty();
        }
        Head h = head.get();
        Map<UUID, List<Option>> options = options(storeId, List.of(productId));
        Map<UUID, SkuInventory.Stock> stock = stock(storeId, options);
        SkuInventory.Display display = inventory().display(storeId);
        List<CatalogViews.ProductImage> images = media.publicImages(storeId, List.of(productId)).getOrDefault(productId, List.of());
        Map<UUID, List<UUID>> imagesBySku = new HashMap<>();
        images.forEach(img -> img.variantSkuIds().forEach(sku -> imagesBySku.computeIfAbsent(sku, k -> new ArrayList<>()).add(img.mediaId())));
        List<PublicVariant> variants = options.getOrDefault(productId, List.of()).stream().map(o -> {
            List<StoreViews.LocalizedText> values = values(o.valuesJson());
            int available = available(stock, o.id());
            return new PublicVariant(o.id(), label(values), values.isEmpty() ? null : values, StoreViews.Money.of(price(o, h.basePrice()), h.currency()),
                    available > 0, display.exactQuantity() ? available : null, imagesBySku.get(o.id()));
        }).toList();
        List<CatalogViews.ProductAttribute> attributes = h.attributesJson() == null ? List.of()
                : json.readValue(h.attributesJson(), ProductService.ATTRIBUTES);
        return Optional.of(new ProductDetail(productId, json.readValue(h.nameJson(), StoreViews.LocalizedText.class),
                h.descriptionJson() == null ? null : json.readValue(h.descriptionJson(), StoreViews.LocalizedText.class), h.categoryId(),
                images, attributes.isEmpty() ? null : attributes, variants));
    }

    // ---------------------------------------------------------------- cart lookup (TD-006 CatalogQuery)

    /**
     * The SKUs asked for, as they are now. A SKU of another store, or one that no longer exists, is
     * absent from the result. Purchasable means: product active, not hidden by moderation, SKU active.
     */
    public Map<UUID, Sku> skus(UUID storeId, Collection<UUID> skuIds) {
        if (skuIds.isEmpty()) {
            return Map.of();
        }
        record Row(UUID sku, UUID product, String nameJson, String valuesJson, BigDecimal price, String currency, boolean purchasable) {
        }
        List<Row> rows = jdbc.sql("""
                SELECT v.id, p.id, CAST(p.name AS text), CAST(v.attribute_values AS text), COALESCE(v.price, p.base_price), p.currency,
                       (p.status = 'ACTIVE' AND NOT p.moderation_hidden AND v.active)
                  FROM product_variant v JOIN product p ON p.store_id = v.store_id AND p.id = v.product_id
                 WHERE v.store_id = :s AND v.id IN (:v)
                """).param("s", storeId).param("v", skuIds).query((rs, n) -> new Row(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class),
                rs.getString(3), rs.getString(4), rs.getBigDecimal(5), rs.getString(6), rs.getBoolean(7))).list();
        Map<UUID, SkuInventory.Stock> stock = inventory().stock(storeId, rows.stream().map(Row::sku).toList());
        Map<UUID, String> thumbnails = thumbnails(storeId, rows.stream().map(Row::product).distinct().toList());
        Map<UUID, Sku> out = new LinkedHashMap<>();
        for (Row r : rows) {
            List<StoreViews.LocalizedText> values = values(r.valuesJson());
            out.put(r.sku(), new Sku(r.sku(), r.product(), json.readValue(r.nameJson(), StoreViews.LocalizedText.class), label(values), r.price(),
                    r.currency(), r.purchasable(), available(stock, r.sku()), thumbnails.get(r.product())));
        }
        return out;
    }

    /** Internal snapshot fields of SKUs for order lines (FR-PRICE-010, DR-017); never shown to customers. */
    public record SkuSnapshot(UUID skuId, String skuCode, BigDecimal unitCost) {
    }

    public Map<UUID, SkuSnapshot> snapshots(UUID storeId, Collection<UUID> skuIds) {
        if (skuIds.isEmpty()) {
            return Map.of();
        }
        Map<UUID, SkuSnapshot> out = new LinkedHashMap<>();
        jdbc.sql("""
                SELECT v.id, v.sku_code, COALESCE(v.cost_price, p.cost_price)
                  FROM product_variant v JOIN product p ON p.store_id = v.store_id AND p.id = v.product_id
                 WHERE v.store_id = :s AND v.id IN (:v)
                """).param("s", storeId).param("v", skuIds)
                .query((rs, n) -> new SkuSnapshot(rs.getObject(1, UUID.class), rs.getString(2), rs.getBigDecimal(3))).list()
                .forEach(x -> out.put(x.skuId(), x));
        return out;
    }

    /** Whether the store shows exact stock numbers to customers (FR-SHOP-009). */
    public boolean showsExactQuantity(UUID storeId) {
        return inventory().display(storeId).exactQuantity();
    }

    // ---------------------------------------------------------------- helpers

    private List<UUID> visibleIds(UUID storeId, boolean inStockOnly) {
        List<UUID> ids = jdbc.sql("SELECT id FROM product WHERE store_id = :s AND status = 'ACTIVE' AND NOT moderation_hidden")
                .param("s", storeId).query(UUID.class).list();
        if (!inStockOnly) {
            return ids;
        }
        Map<UUID, List<Option>> options = options(storeId, ids);
        Map<UUID, SkuInventory.Stock> stock = stock(storeId, options);
        return ids.stream().filter(id -> options.getOrDefault(id, List.of()).stream().anyMatch(o -> available(stock, o.id()) > 0)).toList();
    }

    /** Active SKUs of the products, in the seller's order. */
    private Map<UUID, List<Option>> options(UUID storeId, Collection<UUID> productIds) {
        if (productIds.isEmpty()) {
            return Map.of();
        }
        return jdbc.sql("""
                SELECT id, product_id, CAST(attribute_values AS text), price, position FROM product_variant
                 WHERE store_id = :s AND product_id IN (:p) AND active ORDER BY position, created_at, id
                """).param("s", storeId).param("p", productIds)
                .query((rs, n) -> new Option(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), rs.getBigDecimal(4),
                        rs.getInt(5))).list()
                .stream().collect(Collectors.groupingBy(Option::productId, LinkedHashMap::new, Collectors.toList()));
    }

    private Map<UUID, SkuInventory.Stock> stock(UUID storeId, Map<UUID, List<Option>> options) {
        return inventory().stock(storeId, options.values().stream().flatMap(List::stream).map(Option::id).toList());
    }

    private Map<UUID, String> thumbnails(UUID storeId, List<UUID> productIds) {
        Map<UUID, String> out = new HashMap<>();
        Set<UUID> seen = new HashSet<>();
        media.publicImages(storeId, productIds).forEach((product, images) -> images.stream().findFirst().ifPresent(img -> {
            if (seen.add(product)) {
                out.put(product, img.thumbnailUrl());
            }
        }));
        return out;
    }

    private static int available(Map<UUID, SkuInventory.Stock> stock, UUID sku) {
        SkuInventory.Stock s = stock.get(sku);
        return s == null ? 0 : Math.max(0, s.available());
    }

    private static BigDecimal price(Option o, BigDecimal base) {
        return o.price() == null ? base : o.price();
    }

    private List<StoreViews.LocalizedText> values(String valuesJson) {
        return valuesJson == null ? List.of() : json.readValue(valuesJson, ProductService.VALUES);
    }

    /** "Black / M" in each language (a language without its own value falls back to the other one). */
    static StoreViews.LocalizedText label(List<StoreViews.LocalizedText> values) {
        if (values.isEmpty()) {
            return null;
        }
        String km = values.stream().map(v -> v.km() != null && !v.km().isBlank() ? v.km() : v.en()).collect(Collectors.joining(" / "));
        String en = values.stream().map(v -> v.en() != null && !v.en().isBlank() ? v.en() : v.km()).collect(Collectors.joining(" / "));
        return new StoreViews.LocalizedText(km, en);
    }

    private static String encodeCursor(int offset) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(String.valueOf(offset).getBytes(StandardCharsets.US_ASCII));
    }

    private static int decodeCursor(String cursor) {
        if (cursor == null || cursor.isBlank()) {
            return 0;
        }
        try {
            return Math.max(0, Integer.parseInt(new String(Base64.getUrlDecoder().decode(cursor), StandardCharsets.US_ASCII)));
        } catch (RuntimeException e) {
            throw new BusinessRuleViolation(HttpStatus.BAD_REQUEST, "MALFORMED_REQUEST", "Invalid cursor.");
        }
    }
}
