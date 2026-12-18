package com.telecart.catalog;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.FieldValidationException;
import com.telecart.platform.web.Versions;
import com.telecart.store.StoreViews;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Store categories (FR-CAT-001): categories and one level of subcategories, localized names,
 * order by position, names unique among siblings, deletion only when empty. Runs in the store's
 * tenant transaction; foreign keys keep every reference inside the store.
 */
@Service
public class CategoryService {

    static final int NAME_MAX = 80;

    record Row(UUID id, UUID parentId, String nameJson, int position, long version) {
    }

    private final JdbcClient jdbc;
    private final AuditRecorder audit;
    private final IdGenerator ids;
    private final JsonMapper json;

    public CategoryService(JdbcClient jdbc, AuditRecorder audit, IdGenerator ids, JsonMapper json) {
        this.jdbc = jdbc;
        this.audit = audit;
        this.ids = ids;
        this.json = json;
    }

    public CatalogViews.CategoryList list(UUID storeId) {
        return new CatalogViews.CategoryList(jdbc.sql("""
                SELECT c.id, c.parent_id, CAST(c.name AS text), c.position, c.version,
                       (SELECT count(*) FROM product p WHERE p.store_id = c.store_id AND p.category_id = c.id AND p.status <> 'ARCHIVED')
                  FROM category c WHERE c.store_id = :s ORDER BY c.parent_id NULLS FIRST, c.position, c.id
                """).param("s", storeId).query((rs, n) -> new CatalogViews.Category(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class),
                json.readValue(rs.getString(3), StoreViews.LocalizedText.class), rs.getInt(4), rs.getInt(6), rs.getLong(5))).list());
    }

    Optional<Row> find(UUID storeId, UUID id) {
        return jdbc.sql("SELECT id, parent_id, CAST(name AS text), position, version FROM category WHERE store_id = :s AND id = :id")
                .param("s", storeId).param("id", id)
                .query((rs, n) -> new Row(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), rs.getInt(4), rs.getLong(5)))
                .optional();
    }

    public CatalogViews.Category create(UUID sellerId, UUID storeId, CatalogViews.CategoryWrite w) {
        StoreViews.LocalizedText name = CatalogRules.text(w.name(), NAME_MAX, "name", true);
        UUID parent = validParent(storeId, w.parentId(), null);
        uniqueAmongSiblings(storeId, parent, name, null);
        int position = w.position() != null ? Math.max(0, w.position())
                : jdbc.sql("SELECT coalesce(max(position) + 1, 0) FROM category WHERE store_id = :s AND parent_id IS NOT DISTINCT FROM :p")
                .param("s", storeId).param("p", parent).query(Integer.class).single();
        UUID id = ids.newId();
        jdbc.sql("INSERT INTO category (id, store_id, parent_id, name, position) VALUES (:id, :s, :p, CAST(:n AS jsonb), :pos)")
                .param("id", id).param("s", storeId).param("p", parent).param("n", json.writeValueAsString(name)).param("pos", position).update();
        audit(sellerId, storeId, "catalog.category_created", id);
        return view(storeId, id);
    }

    public CatalogViews.Category update(UUID sellerId, UUID storeId, UUID id, long expectedVersion, CatalogViews.CategoryWrite w) {
        return update(sellerId, storeId, id, expectedVersion, w, java.util.Set.of());
    }

    /** PATCH: an absent parentId keeps the parent; an explicit null makes the category top-level. */
    public CatalogViews.Category update(UUID sellerId, UUID storeId, UUID id, long expectedVersion, CatalogViews.CategoryWrite w,
                                        java.util.Set<String> cleared) {
        Row row = jdbc.sql("SELECT id, parent_id, CAST(name AS text), position, version FROM category WHERE store_id = :s AND id = :id FOR UPDATE")
                .param("s", storeId).param("id", id)
                .query((rs, n) -> new Row(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), rs.getInt(4), rs.getLong(5)))
                .optional().orElseThrow(CategoryService::notFound);
        if (row.version() != expectedVersion) {
            throw Versions.conflict();
        }
        StoreViews.LocalizedText name = w.name() == null ? json.readValue(row.nameJson(), StoreViews.LocalizedText.class)
                : CatalogRules.text(w.name(), NAME_MAX, "name", true);
        UUID parent = cleared.contains("parentId") ? null : validParent(storeId, w.parentId() == null ? row.parentId() : w.parentId(), id);
        if (parent != null) {
            int children = jdbc.sql("SELECT count(*) FROM category WHERE store_id = :s AND parent_id = :id").param("s", storeId).param("id", id)
                    .query(Integer.class).single();
            if (children > 0) {
                throw new FieldValidationException("parentId", "VALIDATION_FAILED", "A category with subcategories cannot become a subcategory.");
            }
        }
        uniqueAmongSiblings(storeId, parent, name, id);
        int position = w.position() != null ? Math.max(0, w.position()) : row.position();
        jdbc.sql("UPDATE category SET name = CAST(:n AS jsonb), parent_id = :p, position = :pos, version = version + 1 WHERE store_id = :s AND id = :id")
                .param("n", json.writeValueAsString(name)).param("p", parent).param("pos", position).param("s", storeId).param("id", id).update();
        audit(sellerId, storeId, "catalog.category_updated", id);
        return view(storeId, id);
    }

    public void delete(UUID sellerId, UUID storeId, UUID id) {
        find(storeId, id).orElseThrow(CategoryService::notFound);
        int used = jdbc.sql("""
                SELECT (SELECT count(*) FROM product WHERE store_id = :s AND category_id = :id)
                     + (SELECT count(*) FROM category WHERE store_id = :s AND parent_id = :id)
                """).param("s", storeId).param("id", id).query(Integer.class).single();
        if (used > 0) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "CATEGORY_NOT_EMPTY",
                    "Move its products and subcategories first, including archived products.");
        }
        jdbc.sql("DELETE FROM category WHERE store_id = :s AND id = :id").param("s", storeId).param("id", id).update();
        audit(sellerId, storeId, "catalog.category_deleted", id);
    }

    private CatalogViews.Category view(UUID storeId, UUID id) {
        return list(storeId).items().stream().filter(c -> c.categoryId().equals(id)).findFirst().orElseThrow(CategoryService::notFound);
    }

    /** Parent must be a top-level category of the same store (one subcategory level). */
    private UUID validParent(UUID storeId, UUID parentId, UUID self) {
        if (parentId == null) {
            return null;
        }
        if (parentId.equals(self)) {
            throw new FieldValidationException("parentId", "VALIDATION_FAILED", "A category cannot be its own parent.");
        }
        Row parent = find(storeId, parentId).orElseThrow(() -> new FieldValidationException("parentId", "VALIDATION_FAILED",
                "Choose a category of this store."));
        if (parent.parentId() != null) {
            throw new FieldValidationException("parentId", "VALIDATION_FAILED", "Subcategories cannot contain subcategories.");
        }
        return parentId;
    }

    private void uniqueAmongSiblings(UUID storeId, UUID parent, StoreViews.LocalizedText name, UUID self) {
        List<String> names = jdbc.sql("""
                SELECT lower(coalesce(name ->> 'en', '')) || '|' || lower(coalesce(name ->> 'km', ''))
                  FROM category WHERE store_id = :s AND parent_id IS NOT DISTINCT FROM :p AND id IS DISTINCT FROM :self
                """).param("s", storeId).param("p", parent).param("self", self).query(String.class).list();
        String en = name.en() == null ? null : name.en().toLowerCase(java.util.Locale.ROOT);
        String km = name.km() == null ? null : name.km().toLowerCase(java.util.Locale.ROOT);
        for (String n : names) {
            String[] parts = n.split("\\|", -1);
            if ((en != null && en.equals(parts[0])) || (km != null && km.equals(parts[1]))) {
                throw new FieldValidationException("name", "VALIDATION_FAILED", "A category with this name already exists here.");
            }
        }
    }

    private void audit(UUID sellerId, UUID storeId, String action, UUID id) {
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, storeId, action, "category", id.toString(),
                AuditEntry.Outcome.SUCCESS, null, Map.of()));
    }

    static BusinessRuleViolation notFound() {
        return new BusinessRuleViolation(HttpStatus.NOT_FOUND, "NOT_FOUND", "The requested resource was not found.");
    }
}
