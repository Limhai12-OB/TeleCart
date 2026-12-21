package com.telecart.catalog;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.platform.crypto.SecureTokens;
import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.FieldValidationException;
import com.telecart.platform.web.Versions;
import com.telecart.store.StoreViews;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Clock;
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
 * Products and variants (FR-CAT-002 to FR-CAT-019, FR-PRICE-001 to FR-PRICE-009, SM-03). A simple
 * product has exactly one default SKU; a variable product has one SKU per attribute-value
 * combination. Every SKU gets an inventory balance through {@link SkuInventory}. Runs inside the
 * store's tenant transaction (seller) or platform scope (administrator moderation).
 */
@Service
public class ProductService {

    static final int NAME_MAX = 120;
    static final int DESCRIPTION_MAX = 4000;
    static final int ATTRIBUTES_MAX = 5;
    static final int VALUES_MAX = 50;
    static final TypeReference<List<CatalogViews.ProductAttribute>> ATTRIBUTES = new TypeReference<>() {
    };
    static final TypeReference<List<StoreViews.LocalizedText>> VALUES = new TypeReference<>() {
    };

    record ProductRow(UUID id, UUID storeId, UUID categoryId, String type, String status, boolean moderationHidden, String moderationReason,
                      String nameJson, String descriptionJson, String currency, BigDecimal basePrice, BigDecimal costPrice, String discountType,
                      BigDecimal discountValue, boolean discountActive, String attributesJson, boolean everOrdered, Instant createdAt,
                      long version) {
    }

    record VariantRow(UUID id, UUID productId, String skuCode, String valuesJson, BigDecimal price, BigDecimal costPrice, boolean active,
                      int position, long version) {
    }

    static final String PRODUCT_COLUMNS = "id, store_id, category_id, product_type, status, moderation_hidden, moderation_reason, "
            + "CAST(name AS text) AS name, CAST(description AS text) AS description, currency, base_price, cost_price, discount_type, "
            + "discount_value, discount_active, CAST(attributes AS text) AS attributes, ever_ordered, created_at, version";
    static final String VARIANT_COLUMNS = "id, product_id, sku_code, CAST(attribute_values AS text) AS attribute_values, price, cost_price, "
            + "active, position, version";

    private final JdbcClient jdbc;
    private final CatalogRules rules;
    private final ObjectProvider<SkuInventory> inventory;
    private final ProductMediaService media;
    private final AuditRecorder audit;
    private final IdGenerator ids;
    private final Clock clock;
    private final JsonMapper json;

    public ProductService(JdbcClient jdbc, CatalogRules rules, ObjectProvider<SkuInventory> inventory, ProductMediaService media,
                          AuditRecorder audit, IdGenerator ids, Clock clock, JsonMapper json) {
        this.jdbc = jdbc;
        this.rules = rules;
        this.inventory = inventory;
        this.media = media;
        this.audit = audit;
        this.ids = ids;
        this.clock = clock;
        this.json = json;
    }

    SkuInventory inventory() {
        SkuInventory i = inventory.getIfAvailable();
        if (i == null) {
            throw new IllegalStateException("Inventory module not available");
        }
        return i;
    }

    // ---------------------------------------------------------------- products

    public CatalogViews.SellerProduct create(UUID sellerId, UUID storeId, CatalogViews.ProductWrite w) {
        String currency = jdbc.sql("SELECT primary_currency FROM store WHERE id = :s FOR UPDATE").param("s", storeId).query(String.class)
                .optional().orElseThrow(CategoryService::notFound);
        String type = w.type() == null ? "SIMPLE" : w.type();
        if (!"SIMPLE".equals(type) && !"VARIABLE".equals(type)) {
            throw new FieldValidationException("type", "VALIDATION_FAILED", "Choose a simple or a variable product.");
        }
        // Quota under the store row lock (FR-CAT-007, RD-G07): archived products do not count.
        int counted = jdbc.sql("SELECT count(*) FROM product WHERE store_id = :s AND counts_toward_quota").param("s", storeId)
                .query(Integer.class).single();
        int limit = rules.productLimit(sellerId, storeId);
        if (counted >= limit) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "QUOTA_EXCEEDED",
                    "This store has reached its limit of " + limit + " products. Archive products or contact TeleCart support.");
        }
        Fields f = fields(storeId, currency, type, w, null, Set.of());
        UUID id = ids.newId();
        Instant now = clock.instant();
        jdbc.sql("""
                INSERT INTO product (id, store_id, category_id, product_type, status, name, description, search_text, currency, base_price,
                    cost_price, discount_type, discount_value, discount_active, attributes, created_at)
                VALUES (:id, :s, :c, :t, 'DRAFT', CAST(:n AS jsonb), CAST(:d AS jsonb), :st, :cur, :bp, :cp, :dt, :dv, :da,
                    CAST(:a AS jsonb), :now)
                """).param("id", id).param("s", storeId).param("c", f.categoryId).param("t", type).param("n", json.writeValueAsString(f.name))
                .param("d", f.description == null ? null : json.writeValueAsString(f.description)).param("st", searchText(f.name))
                .param("cur", currency).param("bp", f.basePrice).param("cp", f.costPrice).param("dt", f.discountType).param("dv", f.discountValue)
                .param("da", f.discountActive).param("a", f.attributes.isEmpty() ? null : json.writeValueAsString(f.attributes))
                .param("now", Timestamp.from(now)).update();
        if ("SIMPLE".equals(type)) {
            // FR-CAT-002: a simple product is backed by exactly one default sellable SKU.
            insertVariant(storeId, id, autoSku(storeId), List.of(), "", null, null, true, 0);
        }
        audit(sellerId, storeId, "catalog.product_created", id, Map.of("type", type));
        return get(storeId, id);
    }

    public CatalogViews.SellerProduct get(UUID storeId, UUID productId) {
        ProductRow p = find(storeId, productId).orElseThrow(CategoryService::notFound);
        return views(storeId, List.of(p)).getFirst();
    }

    Optional<ProductRow> find(UUID storeId, UUID productId) {
        return jdbc.sql("SELECT " + PRODUCT_COLUMNS + " FROM product WHERE store_id = :s AND id = :id").param("s", storeId).param("id", productId)
                .query(ProductService::product).optional();
    }

    ProductRow lock(UUID storeId, UUID productId) {
        return jdbc.sql("SELECT " + PRODUCT_COLUMNS + " FROM product WHERE store_id = :s AND id = :id FOR UPDATE").param("s", storeId)
                .param("id", productId).query(ProductService::product).optional().orElseThrow(CategoryService::notFound);
    }

    public record ListQuery(String q, UUID categoryId, String status, String availability, String sort, String cursor, int limit) {
    }

    /**
     * Seller product list (FR-CAT-014, FR-CAT-007): filters run in SQL except availability, which is
     * computed from inventory for the (at most a few hundred) matching products of the store.
     */
    public CatalogViews.SellerProductPage list(UUID storeId, ListQuery query) {
        int size = Math.max(1, Math.min(query.limit(), 100));
        int offset = decodeCursor(query.cursor());
        String q = query.q() == null || query.q().isBlank() ? null : "%" + query.q().strip().toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
        String status = query.status() == null || query.status().isBlank() ? null : query.status();
        if (status != null && !Set.of("DRAFT", "ACTIVE", "HIDDEN", "ARCHIVED").contains(status)) {
            throw new FieldValidationException("status", "VALIDATION_FAILED", "Unknown status.");
        }
        record Key(UUID id, Instant created, BigDecimal price, String name) {
        }
        List<Key> keys = jdbc.sql("""
                SELECT p.id, p.created_at, p.base_price, p.search_text FROM product p
                 WHERE p.store_id = :s
                   AND (CAST(:status AS text) IS NULL AND p.status <> 'ARCHIVED' OR p.status = CAST(:status AS text))
                   AND (CAST(:cat AS uuid) IS NULL OR p.category_id = CAST(:cat AS uuid)
                        OR p.category_id IN (SELECT c.id FROM category c WHERE c.store_id = p.store_id AND c.parent_id = CAST(:cat AS uuid)))
                   AND (CAST(:q AS text) IS NULL OR p.search_text LIKE CAST(:q AS text)
                        OR EXISTS (SELECT 1 FROM product_variant v WHERE v.store_id = p.store_id AND v.product_id = p.id
                                   AND lower(v.sku_code) LIKE CAST(:q AS text)))
                """).param("s", storeId).param("status", status).param("cat", query.categoryId()).param("q", q)
                .query((rs, n) -> new Key(rs.getObject(1, UUID.class), rs.getObject(2, OffsetDateTime.class).toInstant(),
                        rs.getBigDecimal(3), rs.getString(4))).list();
        Map<UUID, String> availability = new HashMap<>();
        if (query.availability() != null && !query.availability().isBlank()) {
            if (!Set.of("IN_STOCK", "LOW_STOCK", "OUT_OF_STOCK").contains(query.availability())) {
                throw new FieldValidationException("availability", "VALIDATION_FAILED", "Unknown availability.");
            }
            availability = availabilityOf(storeId, keys.stream().map(Key::id).toList());
        }
        Map<UUID, String> avail = availability;
        Comparator<Key> order = switch (query.sort() == null ? "NEWEST" : query.sort()) {
            case "NAME" -> Comparator.comparing(Key::name).thenComparing(Key::id);
            case "PRICE_ASC" -> Comparator.comparing(Key::price).thenComparing(Key::id);
            case "PRICE_DESC" -> Comparator.comparing(Key::price).reversed().thenComparing(Key::id);
            case "OLDEST" -> Comparator.comparing(Key::created).thenComparing(Key::id);
            case "NEWEST" -> Comparator.comparing(Key::created).reversed().thenComparing(Key::id);
            default -> throw new FieldValidationException("sort", "VALIDATION_FAILED", "Unknown sort order.");
        };
        List<UUID> matching = keys.stream().filter(k -> avail.isEmpty() || query.availability().equals(avail.get(k.id())))
                .sorted(order).map(Key::id).toList();
        List<UUID> page = matching.stream().skip(offset).limit(size).toList();
        List<ProductRow> rows = page.isEmpty() ? List.of() : jdbc.sql("SELECT " + PRODUCT_COLUMNS + " FROM product WHERE store_id = :s AND id IN (:ids)")
                .param("s", storeId).param("ids", page).query(ProductService::product).list();
        Map<UUID, ProductRow> byId = rows.stream().collect(Collectors.toMap(ProductRow::id, r -> r));
        List<CatalogViews.SellerProduct> items = views(storeId, page.stream().map(byId::get).toList());
        String next = offset + size < matching.size() ? Base64.getUrlEncoder().withoutPadding()
                .encodeToString(String.valueOf(offset + size).getBytes(StandardCharsets.US_ASCII)) : null;
        return new CatalogViews.SellerProductPage(items, next, matching.size());
    }

    public CatalogViews.SellerProduct update(UUID sellerId, UUID storeId, UUID productId, long expectedVersion, CatalogViews.ProductWrite w) {
        return update(sellerId, storeId, productId, expectedVersion, w, Set.of());
    }

    /** PATCH: absent fields keep their value; fields in {@code cleared} were sent as explicit null and are removed. */
    public CatalogViews.SellerProduct update(UUID sellerId, UUID storeId, UUID productId, long expectedVersion, CatalogViews.ProductWrite w,
                                             Set<String> cleared) {
        ProductRow p = lock(storeId, productId);
        if (p.version() != expectedVersion) {
            throw Versions.conflict();
        }
        if ("ARCHIVED".equals(p.status())) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION", "Archived products cannot be changed.");
        }
        if (w.type() != null && !w.type().equals(p.type())) {
            throw new FieldValidationException("type", "VALIDATION_FAILED", "The product type cannot be changed after creation.");
        }
        Fields f = fields(storeId, p.currency(), p.type(), w, p, cleared);
        if ("VARIABLE".equals(p.type())) {
            protectUsedAttributeValues(storeId, p, f.attributes);
        }
        jdbc.sql("""
                UPDATE product SET category_id = :c, name = CAST(:n AS jsonb), description = CAST(:d AS jsonb), search_text = :st, base_price = :bp,
                       cost_price = :cp, discount_type = :dt, discount_value = :dv, discount_active = :da, attributes = CAST(:a AS jsonb),
                       version = version + 1 WHERE store_id = :s AND id = :id
                """).param("c", f.categoryId).param("n", json.writeValueAsString(f.name))
                .param("d", f.description == null ? null : json.writeValueAsString(f.description)).param("st", searchText(f.name))
                .param("bp", f.basePrice).param("cp", f.costPrice).param("dt", f.discountType).param("dv", f.discountValue)
                .param("da", f.discountActive).param("a", f.attributes.isEmpty() ? null : json.writeValueAsString(f.attributes))
                .param("s", storeId).param("id", productId).update();
        if ("ACTIVE".equals(p.status())) {
            requireSellable(storeId, lock(storeId, productId));
        }
        audit(sellerId, storeId, "catalog.product_updated", productId, Map.of());
        return get(storeId, productId);
    }

    /** FR-CAT-016: only a draft that was never ordered and whose SKUs never moved stock can be deleted. */
    public void deleteDraft(UUID sellerId, UUID storeId, UUID productId) {
        ProductRow p = lock(storeId, productId);
        List<UUID> variants = jdbc.sql("SELECT id FROM product_variant WHERE store_id = :s AND product_id = :p").param("s", storeId)
                .param("p", productId).query(UUID.class).list();
        if (!"DRAFT".equals(p.status()) || p.everOrdered() || inventory().hasMovements(storeId, variants)) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "PRODUCT_HAS_HISTORY",
                    "Only an unused draft can be deleted. Archive this product instead; its history is kept.");
        }
        media.deleteAll(storeId, productId);
        inventory().removeUnused(storeId, variants);
        jdbc.sql("DELETE FROM product_variant WHERE store_id = :s AND product_id = :p").param("s", storeId).param("p", productId).update();
        jdbc.sql("DELETE FROM product WHERE store_id = :s AND id = :p").param("s", storeId).param("p", productId).update();
        audit(sellerId, storeId, "catalog.product_deleted", productId, Map.of());
    }

    /** SM-03 seller transitions: ACTIVATE (Draft→Active), HIDE (Active→Hidden), UNHIDE (Hidden→Active), ARCHIVE (any→Archived). */
    public CatalogViews.SellerProduct transition(UUID sellerId, UUID storeId, UUID productId, String action) {
        ProductRow p = lock(storeId, productId);
        String to;
        switch (action == null ? "" : action) {
            case "ACTIVATE" -> {
                if ("ACTIVE".equals(p.status())) {
                    return get(storeId, productId);
                }
                if (!"DRAFT".equals(p.status())) {
                    throw invalid("Only a draft can be activated; use UNHIDE for a hidden product.");
                }
                requireSellable(storeId, p);
                to = "ACTIVE";
            }
            case "HIDE" -> {
                if ("HIDDEN".equals(p.status())) {
                    return get(storeId, productId);
                }
                if (!"ACTIVE".equals(p.status())) {
                    throw invalid("Only an active product can be hidden.");
                }
                to = "HIDDEN";
            }
            case "UNHIDE" -> {
                if ("ACTIVE".equals(p.status())) {
                    return get(storeId, productId);
                }
                if (!"HIDDEN".equals(p.status())) {
                    throw invalid("Only a hidden product can be shown again.");
                }
                if (p.moderationHidden()) {
                    throw new BusinessRuleViolation(HttpStatus.CONFLICT, "MODERATION_HOLD",
                            "TeleCart has hidden this product. Contact TeleCart support.");
                }
                requireSellable(storeId, p);
                to = "ACTIVE";
            }
            case "ARCHIVE" -> {
                if ("ARCHIVED".equals(p.status())) {
                    return get(storeId, productId);
                }
                to = "ARCHIVED";
            }
            default -> throw new FieldValidationException("action", "VALIDATION_FAILED", "Choose ACTIVATE, HIDE, UNHIDE or ARCHIVE.");
        }
        jdbc.sql("UPDATE product SET status = :to, archived_at = :at, version = version + 1 WHERE store_id = :s AND id = :id")
                .param("to", to).param("at", "ARCHIVED".equals(to) ? Timestamp.from(clock.instant()) : null).param("s", storeId)
                .param("id", productId).update();
        audit(sellerId, storeId, "catalog.product_status_changed", productId, Map.of("from", p.status(), "to", to));
        return get(storeId, productId);
    }

    /** FR-CAT-017, FR-CAT-019: administrator hide/unhide with a recorded reason (platform scope). */
    public CatalogViews.SellerProduct moderate(UUID adminId, UUID storeId, UUID productId, String action, String reason) {
        String why = reason == null ? "" : reason.strip();
        if (why.isEmpty() || why.length() > 4000) {
            throw new FieldValidationException("reason", "VALIDATION_FAILED", "Enter a moderation reason.");
        }
        ProductRow p = lock(storeId, productId);
        switch (action == null ? "" : action) {
            case "HIDE" -> {
                if (!Set.of("ACTIVE", "HIDDEN").contains(p.status())) {
                    throw invalid("Only an active or hidden product can be moderated.");
                }
                jdbc.sql("UPDATE product SET status = 'HIDDEN', moderation_hidden = true, moderation_reason = :r, version = version + 1 "
                        + "WHERE store_id = :s AND id = :id").param("r", why).param("s", storeId).param("id", productId).update();
            }
            case "UNHIDE" -> {
                if (!p.moderationHidden()) {
                    throw invalid("This product is not hidden by moderation.");
                }
                jdbc.sql("UPDATE product SET status = 'ACTIVE', moderation_hidden = false, moderation_reason = NULL, version = version + 1 "
                        + "WHERE store_id = :s AND id = :id").param("s", storeId).param("id", productId).update();
            }
            default -> throw new FieldValidationException("action", "VALIDATION_FAILED", "Choose HIDE or UNHIDE.");
        }
        audit.record(new AuditEntry(AuditEntry.ActorType.ADMIN, adminId, storeId, "catalog.product_moderated", "product", productId.toString(),
                AuditEntry.Outcome.SUCCESS, why, Map.of("action", action)));
        return get(storeId, productId);
    }

    // ---------------------------------------------------------------- variants

    public CatalogViews.Variant createVariant(UUID sellerId, UUID storeId, UUID productId, CatalogViews.VariantWrite w) {
        ProductRow p = lock(storeId, productId);
        if (!"VARIABLE".equals(p.type())) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION",
                    "A simple product has exactly one SKU. Create a variable product to sell variants.");
        }
        if ("ARCHIVED".equals(p.status())) {
            throw invalid("Archived products cannot get new variants.");
        }
        int count = jdbc.sql("SELECT count(*) FROM product_variant WHERE store_id = :s AND product_id = :p").param("s", storeId)
                .param("p", productId).query(Integer.class).single();
        int limit = rules.variantLimit(ownerOf(storeId), storeId);
        if (count >= limit) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "QUOTA_EXCEEDED", "A product can have at most " + limit + " variants.");
        }
        List<CatalogViews.ProductAttribute> attributes = attributes(p.attributesJson());
        List<StoreViews.LocalizedText> values = combination(attributes, w.attributeValues());
        String key = values.stream().map(CatalogRules::key).collect(Collectors.joining("|"));
        boolean exists = jdbc.sql("SELECT EXISTS (SELECT 1 FROM product_variant WHERE store_id = :s AND product_id = :p AND combination_key = :k)")
                .param("s", storeId).param("p", productId).param("k", key).query(Boolean.class).single();
        if (exists) {
            throw new FieldValidationException("attributeValues", "VALIDATION_FAILED", "This combination already exists.");
        }
        String sku = w.skuCode() == null || w.skuCode().isBlank() ? autoSku(storeId) : CatalogRules.skuCode(w.skuCode());
        requireFreeSku(storeId, sku, null);
        BigDecimal price = CatalogRules.money(w.price(), p.currency(), "price", false);
        BigDecimal cost = CatalogRules.money(w.costPrice(), p.currency(), "costPrice", false);
        UUID id = insertVariant(storeId, productId, sku, values, key, price, cost, w.active() == null || w.active(), count);
        audit(sellerId, storeId, "catalog.variant_created", productId, Map.of("skuCode", sku));
        return get(storeId, productId).variants().stream().filter(v -> v.variantId().equals(id)).findFirst().orElseThrow();
    }

    public CatalogViews.Variant updateVariant(UUID sellerId, UUID storeId, UUID productId, UUID variantId, long expectedVersion,
                                              CatalogViews.VariantWrite w) {
        return updateVariant(sellerId, storeId, productId, variantId, expectedVersion, w, Set.of());
    }

    /** PATCH: an explicit null price removes the override (the SKU inherits the product price, FR-PRICE-002). */
    public CatalogViews.Variant updateVariant(UUID sellerId, UUID storeId, UUID productId, UUID variantId, long expectedVersion,
                                              CatalogViews.VariantWrite w, Set<String> cleared) {
        ProductRow p = lock(storeId, productId);
        VariantRow v = jdbc.sql("SELECT " + VARIANT_COLUMNS + " FROM product_variant WHERE store_id = :s AND product_id = :p AND id = :id FOR UPDATE")
                .param("s", storeId).param("p", productId).param("id", variantId).query(ProductService::variant).optional()
                .orElseThrow(CategoryService::notFound);
        if (v.version() != expectedVersion) {
            throw Versions.conflict();
        }
        if ("ARCHIVED".equals(p.status())) {
            throw invalid("Archived products cannot be changed.");
        }
        String sku = w.skuCode() == null || w.skuCode().isBlank() ? v.skuCode() : CatalogRules.skuCode(w.skuCode());
        if (!sku.equals(v.skuCode())) {
            requireFreeSku(storeId, sku, variantId);
        }
        String valuesJson = v.valuesJson();
        String key = null;
        if (w.attributeValues() != null && "VARIABLE".equals(p.type())) {
            List<StoreViews.LocalizedText> values = combination(attributes(p.attributesJson()), w.attributeValues());
            String newKey = values.stream().map(CatalogRules::key).collect(Collectors.joining("|"));
            String oldValues = v.valuesJson() == null ? "[]" : v.valuesJson();
            if (!json.writeValueAsString(values).equals(json.writeValueAsString(json.readValue(oldValues, VALUES)))) {
                if (inventory().hasMovements(storeId, List.of(variantId)) || p.everOrdered()) {
                    throw new FieldValidationException("attributeValues", "VALIDATION_FAILED",
                            "This SKU already has stock history; create a new variant instead of changing its combination.");
                }
                valuesJson = json.writeValueAsString(values);
                key = newKey;
            }
        }
        BigDecimal price = cleared.contains("price") ? null
                : w.price() == null ? v.price() : CatalogRules.money(w.price(), p.currency(), "price", false);
        BigDecimal cost = cleared.contains("costPrice") ? null
                : w.costPrice() == null ? v.costPrice() : CatalogRules.money(w.costPrice(), p.currency(), "costPrice", false);
        boolean active = w.active() == null ? v.active() : w.active();
        try {
            jdbc.sql("""
                    UPDATE product_variant SET sku_code = :sku, attribute_values = CAST(:vals AS jsonb),
                           combination_key = coalesce(CAST(:key AS varchar), combination_key), price = :price, cost_price = :cost, active = :active,
                           version = version + 1 WHERE store_id = :s AND id = :id
                    """).param("sku", sku).param("vals", valuesJson).param("key", key).param("price", price).param("cost", cost)
                    .param("active", active).param("s", storeId).param("id", variantId).update();
        } catch (DataIntegrityViolationException e) {
            throw duplicate(e);
        }
        if ("ACTIVE".equals(p.status())) {
            requireSellable(storeId, p);
        }
        audit(sellerId, storeId, "catalog.variant_updated", productId, Map.of("skuCode", sku));
        return get(storeId, productId).variants().stream().filter(x -> x.variantId().equals(variantId)).findFirst().orElseThrow();
    }

    // ---------------------------------------------------------------- views and helpers

    List<CatalogViews.SellerProduct> views(UUID storeId, List<ProductRow> products) {
        if (products.isEmpty()) {
            return List.of();
        }
        List<UUID> productIds = products.stream().map(ProductRow::id).toList();
        Map<UUID, List<VariantRow>> variants = jdbc.sql("SELECT " + VARIANT_COLUMNS + " FROM product_variant WHERE store_id = :s AND product_id IN (:p) "
                        + "ORDER BY position, created_at, id").param("s", storeId).param("p", productIds).query(ProductService::variant).list()
                .stream().collect(Collectors.groupingBy(VariantRow::productId, LinkedHashMap::new, Collectors.toList()));
        Map<UUID, SkuInventory.Stock> stock = inventory().stock(storeId,
                variants.values().stream().flatMap(List::stream).map(VariantRow::id).toList());
        Map<UUID, List<CatalogViews.ProductImage>> images = media.images(storeId, productIds);
        List<CatalogViews.SellerProduct> out = new ArrayList<>();
        for (ProductRow p : products) {
            List<CatalogViews.Variant> vs = variants.getOrDefault(p.id(), List.of()).stream().map(v -> {
                SkuInventory.Stock s = stock.get(v.id());
                return new CatalogViews.Variant(v.id(), v.id(), v.skuCode(), v.valuesJson() == null ? List.of() : json.readValue(v.valuesJson(), VALUES),
                        v.price() == null ? null : StoreViews.Money.of(v.price(), p.currency()),
                        v.costPrice() == null ? null : StoreViews.Money.of(v.costPrice(), p.currency()), v.active(),
                        s == null ? 0 : s.onHand(), s == null ? 0 : s.reserved(), s == null ? 0 : s.available(), v.version());
            }).toList();
            int available = variants.getOrDefault(p.id(), List.of()).stream().filter(VariantRow::active)
                    .mapToInt(v -> stock.containsKey(v.id()) ? stock.get(v.id()).available() : 0).sum();
            boolean low = variants.getOrDefault(p.id(), List.of()).stream().filter(VariantRow::active)
                    .anyMatch(v -> stock.containsKey(v.id()) && stock.get(v.id()).lowStock());
            out.add(new CatalogViews.SellerProduct(p.id(), p.type(), p.status(), p.moderationHidden(), p.moderationReason(),
                    json.readValue(p.nameJson(), StoreViews.LocalizedText.class),
                    p.descriptionJson() == null ? null : json.readValue(p.descriptionJson(), StoreViews.LocalizedText.class), p.categoryId(),
                    StoreViews.Money.of(p.basePrice(), p.currency()), p.costPrice() == null ? null : StoreViews.Money.of(p.costPrice(), p.currency()),
                    p.discountType() == null ? null : new CatalogViews.Discount(p.discountType(), p.discountValue().stripTrailingZeros().toPlainString(),
                            p.discountActive()),
                    attributes(p.attributesJson()), vs, images.getOrDefault(p.id(), List.of()), available,
                    available == 0 ? "OUT_OF_STOCK" : low ? "LOW_STOCK" : "IN_STOCK", p.createdAt(), p.version()));
        }
        return out;
    }

    Map<UUID, String> availabilityOf(UUID storeId, Collection<UUID> productIds) {
        if (productIds.isEmpty()) {
            return Map.of();
        }
        Map<UUID, List<UUID>> variants = new HashMap<>();
        jdbc.sql("SELECT product_id, id FROM product_variant WHERE store_id = :s AND product_id IN (:p) AND active").param("s", storeId)
                .param("p", productIds).query((rs, n) -> Map.entry(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class))).list()
                .forEach(e -> variants.computeIfAbsent(e.getKey(), k -> new ArrayList<>()).add(e.getValue()));
        Map<UUID, SkuInventory.Stock> stock = inventory().stock(storeId, variants.values().stream().flatMap(List::stream).toList());
        Map<UUID, String> out = new HashMap<>();
        for (UUID id : productIds) {
            List<UUID> vs = variants.getOrDefault(id, List.of());
            int available = vs.stream().mapToInt(v -> stock.containsKey(v) ? stock.get(v).available() : 0).sum();
            boolean low = vs.stream().anyMatch(v -> stock.containsKey(v) && stock.get(v).lowStock());
            out.put(id, available == 0 ? "OUT_OF_STOCK" : low ? "LOW_STOCK" : "IN_STOCK");
        }
        return out;
    }

    record Fields(UUID categoryId, StoreViews.LocalizedText name, StoreViews.LocalizedText description, BigDecimal basePrice, BigDecimal costPrice,
                  String discountType, BigDecimal discountValue, boolean discountActive, List<CatalogViews.ProductAttribute> attributes) {
    }

    private Fields fields(UUID storeId, String currency, String type, CatalogViews.ProductWrite w, ProductRow current, Set<String> cleared) {
        StoreViews.LocalizedText name = w.name() == null && current != null ? json.readValue(current.nameJson(), StoreViews.LocalizedText.class)
                : CatalogRules.text(w.name(), NAME_MAX, "name", true);
        StoreViews.LocalizedText description = w.description() == null && current != null
                ? (current.descriptionJson() == null ? null : json.readValue(current.descriptionJson(), StoreViews.LocalizedText.class))
                : CatalogRules.text(w.description(), DESCRIPTION_MAX, "description", false);
        UUID category = cleared.contains("categoryId") ? null
                : w.categoryId() == null ? (current == null ? null : current.categoryId()) : w.categoryId();
        if (category != null) {
            boolean ok = jdbc.sql("SELECT EXISTS (SELECT 1 FROM category WHERE store_id = :s AND id = :c)").param("s", storeId).param("c", category)
                    .query(Boolean.class).single();
            if (!ok) {
                throw new FieldValidationException("categoryId", "VALIDATION_FAILED", "Choose a category of this store.");
            }
        }
        BigDecimal base = w.basePrice() == null && current != null ? current.basePrice() : CatalogRules.money(w.basePrice(), currency, "basePrice", true);
        BigDecimal cost = cleared.contains("costPrice") ? null
                : w.costPrice() == null ? (current == null ? null : current.costPrice()) : CatalogRules.money(w.costPrice(), currency, "costPrice", false);
        String dType = current == null ? null : current.discountType();
        BigDecimal dValue = current == null ? null : current.discountValue();
        boolean dActive = current != null && current.discountActive();
        if (w.discount() != null) {
            CatalogViews.Discount d = w.discount();
            if (d.type() == null) {
                dType = null;
                dValue = null;
                dActive = false;
            } else {
                if (!Set.of("PERCENTAGE", "FIXED_AMOUNT").contains(d.type())) {
                    throw new FieldValidationException("discount.type", "VALIDATION_FAILED", "Choose a percentage or a fixed amount.");
                }
                if ("PERCENTAGE".equals(d.type())) {
                    if (d.value() == null || !d.value().matches("^[0-9]{1,3}(\\.[0-9]{1,2})?$") || new BigDecimal(d.value()).compareTo(BigDecimal.valueOf(100)) > 0) {
                        throw new FieldValidationException("discount.value", "VALIDATION_FAILED", "Enter a percentage from 0 to 100.");
                    }
                    dValue = new BigDecimal(d.value());
                } else {
                    dValue = CatalogRules.money(new StoreViews.Money(d.value(), currency), currency, "discount.value", true);
                    if (dValue.compareTo(base) > 0) {
                        throw new FieldValidationException("discount.value", "VALIDATION_FAILED", "The discount cannot exceed the price.");
                    }
                }
                dType = d.type();
                dActive = Boolean.TRUE.equals(d.active());
            }
        }
        List<CatalogViews.ProductAttribute> attributes = w.attributes() == null ? (current == null ? List.of() : attributes(current.attributesJson()))
                : validAttributes(w.attributes());
        if ("SIMPLE".equals(type) && !attributes.isEmpty()) {
            throw new FieldValidationException("attributes", "VALIDATION_FAILED", "Simple products have no variant attributes.");
        }
        return new Fields(category, name, description, base, cost, dType, dValue, dActive, attributes);
    }

    private List<CatalogViews.ProductAttribute> validAttributes(List<CatalogViews.ProductAttribute> raw) {
        if (raw.size() > ATTRIBUTES_MAX) {
            throw new FieldValidationException("attributes", "VALIDATION_FAILED", "Use at most " + ATTRIBUTES_MAX + " attributes.");
        }
        List<CatalogViews.ProductAttribute> out = new ArrayList<>();
        Set<String> names = new HashSet<>();
        for (int i = 0; i < raw.size(); i++) {
            CatalogViews.ProductAttribute a = raw.get(i);
            StoreViews.LocalizedText name = CatalogRules.text(a.name(), 60, "attributes[" + i + "].name", true);
            if (!names.add(CatalogRules.key(name))) {
                throw new FieldValidationException("attributes[" + i + "].name", "VALIDATION_FAILED", "Attribute names must be different.");
            }
            List<StoreViews.LocalizedText> values = a.values() == null ? List.of() : a.values();
            if (values.isEmpty() || values.size() > VALUES_MAX) {
                throw new FieldValidationException("attributes[" + i + "].values", "VALIDATION_FAILED",
                        "Give each attribute 1 to " + VALUES_MAX + " values.");
            }
            Set<String> seen = new HashSet<>();
            List<StoreViews.LocalizedText> clean = new ArrayList<>();
            for (StoreViews.LocalizedText v : values) {
                StoreViews.LocalizedText value = CatalogRules.text(v, 60, "attributes[" + i + "].values", true);
                if (!seen.add(CatalogRules.key(value))) {
                    throw new FieldValidationException("attributes[" + i + "].values", "VALIDATION_FAILED", "Values must be different.");
                }
                clean.add(value);
            }
            out.add(new CatalogViews.ProductAttribute(name, clean));
        }
        return out;
    }

    /** Values used by existing variants cannot be removed and attribute names cannot change once variants exist. */
    private void protectUsedAttributeValues(UUID storeId, ProductRow p, List<CatalogViews.ProductAttribute> next) {
        List<String> used = jdbc.sql("SELECT combination_key FROM product_variant WHERE store_id = :s AND product_id = :p").param("s", storeId)
                .param("p", p.id()).query(String.class).list();
        if (used.isEmpty()) {
            return;
        }
        List<CatalogViews.ProductAttribute> current = attributes(p.attributesJson());
        if (current.size() != next.size()) {
            throw new FieldValidationException("attributes", "VALIDATION_FAILED", "Attributes cannot be added or removed while variants exist.");
        }
        for (int i = 0; i < current.size(); i++) {
            if (!CatalogRules.key(current.get(i).name()).equals(CatalogRules.key(next.get(i).name()))) {
                throw new FieldValidationException("attributes[" + i + "].name", "VALIDATION_FAILED", "Attribute names cannot change while variants exist.");
            }
            Set<String> nextValues = next.get(i).values().stream().map(CatalogRules::key).collect(Collectors.toSet());
            for (String key : used) {
                String[] parts = key.split("\\|", -1);
                if (parts.length > i && !nextValues.contains(parts[i])) {
                    throw new FieldValidationException("attributes[" + i + "].values", "VALIDATION_FAILED",
                            "A value used by a variant cannot be removed. Deactivate that variant instead.");
                }
            }
        }
    }

    /** One value per attribute, in attribute order, each one of the attribute's defined values. */
    private List<StoreViews.LocalizedText> combination(List<CatalogViews.ProductAttribute> attributes, List<StoreViews.LocalizedText> values) {
        if (attributes.isEmpty()) {
            throw new FieldValidationException("attributes", "VALIDATION_FAILED", "Define the product's attributes first.");
        }
        if (values == null || values.size() != attributes.size()) {
            throw new FieldValidationException("attributeValues", "VALIDATION_FAILED", "Choose one value for each attribute.");
        }
        List<StoreViews.LocalizedText> out = new ArrayList<>();
        for (int i = 0; i < attributes.size(); i++) {
            StoreViews.LocalizedText given = values.get(i);
            String key = given == null ? "" : CatalogRules.key(given);
            String km = given == null || given.km() == null ? null : given.km().strip();
            StoreViews.LocalizedText match = attributes.get(i).values().stream().filter(v -> CatalogRules.key(v).equals(key)
                            || (km != null && km.equals(v.km())))
                    .findFirst().orElseThrow(() -> new FieldValidationException("attributeValues", "VALIDATION_FAILED",
                            "Choose one of the defined values for each attribute."));
            out.add(match);
        }
        return out;
    }

    /** Draft activation and active edits (SM-03): an active SKU with a price above zero and the required content. */
    /** Whether the product has an active SKU with a price above zero (the activation rule of FR-CAT-009). */
    boolean sellable(UUID storeId, UUID productId) {
        return jdbc.sql("""
                SELECT EXISTS (SELECT 1 FROM product_variant v JOIN product p ON p.store_id = v.store_id AND p.id = v.product_id
                                WHERE v.store_id = :s AND v.product_id = :p AND v.active AND coalesce(v.price, p.base_price) > 0
                                  AND (p.product_type = 'SIMPLE' OR v.combination_key <> ''))
                """).param("s", storeId).param("p", productId).query(Boolean.class).single();
    }

    private void requireSellable(UUID storeId, ProductRow p) {
        boolean ok = sellable(storeId, p.id());
        if (!ok) {
            throw new FieldValidationException("variants", "VALIDATION_FAILED",
                    "VARIABLE".equals(p.type()) ? "Add at least one active variant with a price above zero."
                            : "Set a price above zero and keep the SKU active.");
        }
    }

    private UUID insertVariant(UUID storeId, UUID productId, String sku, List<StoreViews.LocalizedText> values, String key, BigDecimal price,
                               BigDecimal cost, boolean active, int position) {
        UUID id = ids.newId();
        try {
            jdbc.sql("""
                    INSERT INTO product_variant (id, store_id, product_id, sku_code, attribute_values, combination_key, price, cost_price, active,
                        position) VALUES (:id, :s, :p, :sku, CAST(:vals AS jsonb), :key, :price, :cost, :active, :pos)
                    """).param("id", id).param("s", storeId).param("p", productId).param("sku", sku)
                    .param("vals", values.isEmpty() ? null : json.writeValueAsString(values)).param("key", key).param("price", price)
                    .param("cost", cost).param("active", active).param("pos", position).update();
        } catch (DataIntegrityViolationException e) {
            throw duplicate(e);
        }
        inventory().initialize(storeId, id);
        return id;
    }

    private void requireFreeSku(UUID storeId, String sku, UUID self) {
        boolean taken = jdbc.sql("SELECT EXISTS (SELECT 1 FROM product_variant WHERE store_id = :s AND sku_code = :sku AND id IS DISTINCT FROM :self)")
                .param("s", storeId).param("sku", sku).param("self", self).query(Boolean.class).single();
        if (taken) {
            throw skuDuplicate();
        }
    }

    /** FR-CAT-008: generated codes are random (not guessable sequences) and checked for uniqueness. */
    private String autoSku(UUID storeId) {
        String alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        byte[] random = SecureTokens.randomBytes(40);
        for (int attempt = 0; attempt < 5; attempt++) {
            StringBuilder code = new StringBuilder("SKU-");
            for (int i = 0; i < 8; i++) {
                code.append(alphabet.charAt((random[attempt * 8 + i] & 0xff) % alphabet.length()));
            }
            boolean taken = jdbc.sql("SELECT EXISTS (SELECT 1 FROM product_variant WHERE store_id = :s AND sku_code = :c)")
                    .param("s", storeId).param("c", code.toString()).query(Boolean.class).single();
            if (!taken) {
                return code.toString();
            }
        }
        throw new BusinessRuleViolation(HttpStatus.CONFLICT, "SKU_DUPLICATE", "Could not generate a unique SKU code. Try again.");
    }

    private static BusinessRuleViolation duplicate(DataIntegrityViolationException e) {
        String m = e.getMostSpecificCause().getMessage();
        if (m != null && m.contains("uq_product_variant__combination")) {
            return new BusinessRuleViolation(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION", "This combination already exists.");
        }
        return skuDuplicate();
    }

    private static BusinessRuleViolation skuDuplicate() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "SKU_DUPLICATE", "This SKU code is already used in this store.");
    }

    private UUID ownerOf(UUID storeId) {
        return jdbc.sql("SELECT owner_seller_id FROM store WHERE id = :s").param("s", storeId).query(UUID.class).single();
    }

    List<CatalogViews.ProductAttribute> attributes(String value) {
        return value == null ? List.of() : json.readValue(value, ATTRIBUTES);
    }

    private static String searchText(StoreViews.LocalizedText name) {
        return ((name.en() == null ? "" : name.en()) + " " + (name.km() == null ? "" : name.km())).toLowerCase(Locale.ROOT).strip();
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

    private static BusinessRuleViolation invalid(String message) {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION", message);
    }

    private void audit(UUID sellerId, UUID storeId, String action, UUID productId, Map<String, Object> details) {
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, storeId, action, "product", productId.toString(),
                AuditEntry.Outcome.SUCCESS, null, details));
    }

    static ProductRow product(ResultSet rs, int n) throws SQLException {
        return new ProductRow(rs.getObject("id", UUID.class), rs.getObject("store_id", UUID.class), rs.getObject("category_id", UUID.class),
                rs.getString("product_type"), rs.getString("status"), rs.getBoolean("moderation_hidden"), rs.getString("moderation_reason"),
                rs.getString("name"), rs.getString("description"), rs.getString("currency"), rs.getBigDecimal("base_price"),
                rs.getBigDecimal("cost_price"), rs.getString("discount_type"), rs.getBigDecimal("discount_value"), rs.getBoolean("discount_active"),
                rs.getString("attributes"), rs.getBoolean("ever_ordered"), rs.getObject("created_at", OffsetDateTime.class).toInstant(),
                rs.getLong("version"));
    }

    static VariantRow variant(ResultSet rs, int n) throws SQLException {
        return new VariantRow(rs.getObject("id", UUID.class), rs.getObject("product_id", UUID.class), rs.getString("sku_code"),
                rs.getString("attribute_values"), rs.getBigDecimal("price"), rs.getBigDecimal("cost_price"), rs.getBoolean("active"),
                rs.getInt("position"), rs.getLong("version"));
    }
}
