package com.telecart.catalog;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.storage.BucketClass;
import com.telecart.platform.storage.ImageProcessor;
import com.telecart.platform.storage.StoredObjects;
import com.telecart.platform.storage.UploadPolicy;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.FieldValidationException;
import com.telecart.store.StoreService;
import com.telecart.store.StoreViews;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Product images (FR-CAT-010 to FR-CAT-012). The sanitized original is private; the display
 * (≤ 1600 px) and thumbnail renditions are public media that the public gateway serves only while
 * the store is published and the product is Active and not moderation-hidden. Position 0 is the
 * primary image. Processing is synchronous in IM3, so stored images are READY or absent.
 */
@Service
public class ProductMediaService {

    static final String OWNER = "PRODUCT_IMAGE";

    record MediaRow(UUID id, UUID productId, UUID original, UUID display, UUID thumbnail, Integer width, Integer height, int position,
                    String altJson) {
    }

    private final JdbcClient jdbc;
    private final StoredObjects objects;
    private final CatalogRules rules;
    private final AuditRecorder audit;
    private final IdGenerator ids;
    private final JsonMapper json;

    public ProductMediaService(JdbcClient jdbc, StoredObjects objects, CatalogRules rules, AuditRecorder audit, IdGenerator ids,
                               JsonMapper json) {
        this.jdbc = jdbc;
        this.objects = objects;
        this.rules = rules;
        this.audit = audit;
        this.ids = ids;
        this.json = json;
    }

    public CatalogViews.ProductImage upload(UUID sellerId, UUID storeId, UUID productId, byte[] data, List<UUID> variantIds,
                                            StoreViews.LocalizedText altText) {
        String status = jdbc.sql("SELECT status FROM product WHERE store_id = :s AND id = :p FOR UPDATE").param("s", storeId)
                .param("p", productId).query(String.class).optional().orElseThrow(CategoryService::notFound);
        if ("ARCHIVED".equals(status)) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION", "Archived products cannot be changed.");
        }
        int count = jdbc.sql("SELECT count(*) FROM product_media WHERE store_id = :s AND product_id = :p").param("s", storeId)
                .param("p", productId).query(Integer.class).single();
        int limit = rules.imageLimit(ownerOf(storeId), storeId);
        if (count >= limit) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "QUOTA_EXCEEDED", "A product can have at most " + limit + " images.");
        }
        StoreViews.LocalizedText alt = CatalogRules.text(altText, 160, "altText", false);
        List<UUID> variants = validVariants(storeId, productId, variantIds);
        ImageProcessor.Renditions r = ImageProcessor.process(data, UploadPolicy.PRODUCT_IMAGE, "file");
        var original = objects.storeSanitized(storeId, BucketClass.PRIVATE_MEDIA, r.original().bytes(), r.original().contentType(),
                r.original().width(), r.original().height(), OWNER, productId);
        var display = objects.storeSanitized(storeId, BucketClass.PUBLIC_MEDIA, r.display().bytes(), r.display().contentType(),
                r.display().width(), r.display().height(), OWNER, productId);
        var thumbnail = objects.storeSanitized(storeId, BucketClass.PUBLIC_MEDIA, r.thumbnail().bytes(), r.thumbnail().contentType(),
                r.thumbnail().width(), r.thumbnail().height(), OWNER, productId);
        objects.attach(original.id());
        objects.attach(display.id());
        objects.attach(thumbnail.id());
        UUID id = ids.newId();
        jdbc.sql("""
                INSERT INTO product_media (id, store_id, product_id, original_object_id, display_object_id, thumbnail_object_id, width, height,
                    alt_text, position, status) VALUES (:id, :s, :p, :o, :d, :t, :w, :h, CAST(:alt AS jsonb), :pos, 'READY')
                """).param("id", id).param("s", storeId).param("p", productId).param("o", original.id()).param("d", display.id())
                .param("t", thumbnail.id()).param("w", r.display().width()).param("h", r.display().height())
                .param("alt", alt == null ? null : json.writeValueAsString(alt)).param("pos", count).update();
        linkVariants(storeId, id, variants);
        bump(storeId, productId);
        audit(sellerId, storeId, "catalog.image_added", productId);
        return images(storeId, List.of(productId)).getOrDefault(productId, List.of()).stream().filter(i -> i.mediaId().equals(id))
                .findFirst().orElseThrow();
    }

    /** Moves an image to a new position (0 = primary), relinks variants and updates the alt text. */
    public CatalogViews.ProductImage update(UUID sellerId, UUID storeId, UUID productId, UUID mediaId, CatalogViews.ProductImageUpdate u) {
        jdbc.sql("SELECT id FROM product WHERE store_id = :s AND id = :p FOR UPDATE").param("s", storeId).param("p", productId)
                .query(UUID.class).optional().orElseThrow(CategoryService::notFound);
        List<UUID> order = new ArrayList<>(jdbc.sql("SELECT id FROM product_media WHERE store_id = :s AND product_id = :p ORDER BY position, id")
                .param("s", storeId).param("p", productId).query(UUID.class).list());
        if (!order.contains(mediaId)) {
            throw CategoryService.notFound();
        }
        if (u.position() != null) {
            order.remove(mediaId);
            order.add(Math.max(0, Math.min(u.position(), order.size())), mediaId);
            for (int i = 0; i < order.size(); i++) {
                jdbc.sql("UPDATE product_media SET position = :pos WHERE store_id = :s AND id = :id").param("pos", i).param("s", storeId)
                        .param("id", order.get(i)).update();
            }
        }
        if (u.variantSkuIds() != null) {
            List<UUID> variants = validVariants(storeId, productId, u.variantSkuIds());
            jdbc.sql("DELETE FROM product_media_variant WHERE store_id = :s AND media_id = :m").param("s", storeId).param("m", mediaId).update();
            linkVariants(storeId, mediaId, variants);
        }
        if (u.altText() != null) {
            StoreViews.LocalizedText alt = CatalogRules.text(u.altText(), 160, "altText", false);
            jdbc.sql("UPDATE product_media SET alt_text = CAST(:alt AS jsonb) WHERE store_id = :s AND id = :id")
                    .param("alt", alt == null ? null : json.writeValueAsString(alt)).param("s", storeId).param("id", mediaId).update();
        }
        bump(storeId, productId);
        audit(sellerId, storeId, "catalog.image_updated", productId);
        return images(storeId, List.of(productId)).get(productId).stream().filter(i -> i.mediaId().equals(mediaId)).findFirst().orElseThrow();
    }

    public void delete(UUID sellerId, UUID storeId, UUID productId, UUID mediaId) {
        jdbc.sql("SELECT id FROM product WHERE store_id = :s AND id = :p FOR UPDATE").param("s", storeId).param("p", productId)
                .query(UUID.class).optional().orElseThrow(CategoryService::notFound);
        MediaRow row = rows(storeId, List.of(productId)).stream().filter(m -> m.id().equals(mediaId)).findFirst()
                .orElseThrow(CategoryService::notFound);
        remove(storeId, row);
        List<UUID> rest = jdbc.sql("SELECT id FROM product_media WHERE store_id = :s AND product_id = :p ORDER BY position, id")
                .param("s", storeId).param("p", productId).query(UUID.class).list();
        for (int i = 0; i < rest.size(); i++) {
            jdbc.sql("UPDATE product_media SET position = :pos WHERE store_id = :s AND id = :id").param("pos", i).param("s", storeId)
                    .param("id", rest.get(i)).update();
        }
        bump(storeId, productId);
        audit(sellerId, storeId, "catalog.image_deleted", productId);
    }

    void deleteAll(UUID storeId, UUID productId) {
        rows(storeId, List.of(productId)).forEach(r -> remove(storeId, r));
    }

    Map<UUID, List<CatalogViews.ProductImage>> images(UUID storeId, Collection<UUID> productIds) {
        List<MediaRow> rows = rows(storeId, productIds);
        Map<UUID, List<UUID>> links = new HashMap<>();
        if (!rows.isEmpty()) {
            jdbc.sql("SELECT media_id, variant_id FROM product_media_variant WHERE store_id = :s AND media_id IN (:m)").param("s", storeId)
                    .param("m", rows.stream().map(MediaRow::id).toList())
                    .query((rs, n) -> Map.entry(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class))).list()
                    .forEach(e -> links.computeIfAbsent(e.getKey(), k -> new ArrayList<>()).add(e.getValue()));
        }
        Map<UUID, List<CatalogViews.ProductImage>> out = new HashMap<>();
        for (MediaRow r : rows) {
            out.computeIfAbsent(r.productId(), k -> new ArrayList<>()).add(new CatalogViews.ProductImage(r.id(),
                    StoreService.sellerMediaUrl(storeId, r.display()), StoreService.sellerMediaUrl(storeId, r.thumbnail()), r.width(),
                    r.height(), r.position(), links.getOrDefault(r.id(), List.of()),
                    r.altJson() == null ? null : json.readValue(r.altJson(), StoreViews.LocalizedText.class)));
        }
        return out;
    }

    /**
     * Customer-facing images (FR-SHOP-011): only processed images, through the public media route,
     * which itself serves them only while the product is active and its store readable. The private
     * original is never exposed.
     */
    Map<UUID, List<CatalogViews.ProductImage>> publicImages(UUID storeId, Collection<UUID> productIds) {
        List<MediaRow> rows = rows(storeId, productIds).stream().filter(r -> r.display() != null).toList();
        Map<UUID, List<UUID>> links = new HashMap<>();
        if (!rows.isEmpty()) {
            jdbc.sql("SELECT media_id, variant_id FROM product_media_variant WHERE store_id = :s AND media_id IN (:m)").param("s", storeId)
                    .param("m", rows.stream().map(MediaRow::id).toList())
                    .query((rs, n) -> Map.entry(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class))).list()
                    .forEach(e -> links.computeIfAbsent(e.getKey(), k -> new ArrayList<>()).add(e.getValue()));
        }
        Map<UUID, List<CatalogViews.ProductImage>> out = new HashMap<>();
        for (MediaRow r : rows) {
            out.computeIfAbsent(r.productId(), k -> new ArrayList<>()).add(new CatalogViews.ProductImage(r.id(),
                    StoreService.publicMediaUrl(r.display()), StoreService.publicMediaUrl(r.thumbnail() == null ? r.display() : r.thumbnail()),
                    r.width(), r.height(), r.position(), links.getOrDefault(r.id(), List.of()),
                    r.altJson() == null ? null : json.readValue(r.altJson(), StoreViews.LocalizedText.class)));
        }
        return out;
    }

    private List<MediaRow> rows(UUID storeId, Collection<UUID> productIds) {
        if (productIds.isEmpty()) {
            return List.of();
        }
        return jdbc.sql("""
                SELECT id, product_id, original_object_id, display_object_id, thumbnail_object_id, width, height, position, CAST(alt_text AS text)
                  FROM product_media WHERE store_id = :s AND product_id IN (:p) ORDER BY position, id
                """).param("s", storeId).param("p", productIds).query((rs, n) -> new MediaRow(rs.getObject(1, UUID.class),
                rs.getObject(2, UUID.class), rs.getObject(3, UUID.class), rs.getObject(4, UUID.class), rs.getObject(5, UUID.class),
                (Integer) rs.getObject(6), (Integer) rs.getObject(7), rs.getInt(8), rs.getString(9))).list();
    }

    private void remove(UUID storeId, MediaRow row) {
        jdbc.sql("DELETE FROM product_media WHERE store_id = :s AND id = :id").param("s", storeId).param("id", row.id()).update();
        objects.delete(row.original());
        if (row.display() != null) {
            objects.delete(row.display());
        }
        if (row.thumbnail() != null) {
            objects.delete(row.thumbnail());
        }
    }

    private List<UUID> validVariants(UUID storeId, UUID productId, List<UUID> variantIds) {
        if (variantIds == null || variantIds.isEmpty()) {
            return List.of();
        }
        List<UUID> unique = List.copyOf(new LinkedHashSet<>(variantIds));
        int found = jdbc.sql("SELECT count(*) FROM product_variant WHERE store_id = :s AND product_id = :p AND id IN (:ids)")
                .param("s", storeId).param("p", productId).param("ids", unique).query(Integer.class).single();
        if (found != unique.size()) {
            throw new FieldValidationException("variantSkuIds", "VALIDATION_FAILED", "Choose variants of this product.");
        }
        return unique;
    }

    private void linkVariants(UUID storeId, UUID mediaId, List<UUID> variants) {
        for (UUID v : variants) {
            jdbc.sql("INSERT INTO product_media_variant (store_id, media_id, variant_id) VALUES (:s, :m, :v)").param("s", storeId)
                    .param("m", mediaId).param("v", v).update();
        }
    }

    private void bump(UUID storeId, UUID productId) {
        jdbc.sql("UPDATE product SET version = version + 1 WHERE store_id = :s AND id = :p").param("s", storeId).param("p", productId).update();
    }

    private UUID ownerOf(UUID storeId) {
        return jdbc.sql("SELECT owner_seller_id FROM store WHERE id = :s").param("s", storeId).query(UUID.class).single();
    }

    private void audit(UUID sellerId, UUID storeId, String action, UUID productId) {
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, storeId, action, "product", productId.toString(),
                AuditEntry.Outcome.SUCCESS, null, Map.of()));
    }
}
