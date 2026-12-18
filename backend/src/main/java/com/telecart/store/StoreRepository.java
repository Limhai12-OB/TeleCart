package com.telecart.store;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** store table access. Callers set the tenant context; RLS filters every query. */
@Component
public class StoreRepository {

    static final String COLUMNS = "id, owner_seller_id, name, slug, status, primary_currency, default_language, "
            + "CAST(description AS text) AS description, CAST(contact AS text) AS contact, theme_color, logo_object_id, banner_object_id, "
            + "published_at, closing_started_at, closed_at, counts_toward_quota, created_at, version";

    private final JdbcClient jdbc;

    public StoreRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<StoreRecord> find(UUID storeId) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM store WHERE id = :id").param("id", storeId).query(StoreRepository::map).optional();
    }

    public Optional<StoreRecord> lock(UUID storeId) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM store WHERE id = :id FOR UPDATE").param("id", storeId)
                .query(StoreRepository::map).optional();
    }

    public List<StoreRecord> byOwner(UUID sellerId) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM store WHERE owner_seller_id = :s ORDER BY created_at, id").param("s", sellerId)
                .query(StoreRepository::map).list();
    }

    public List<StoreRecord> search(String query, String status, Instant before, int limit) {
        String like = query == null || query.isBlank() ? null : "%" + query.trim().toLowerCase(java.util.Locale.ROOT) + "%";
        return jdbc.sql("SELECT " + COLUMNS + " FROM store WHERE (CAST(:like AS text) IS NULL OR lower(name) LIKE :like OR slug LIKE :like) "
                        + "AND (CAST(:status AS text) IS NULL OR status = :status) "
                        + "AND (CAST(:before AS timestamptz) IS NULL OR created_at < :before) ORDER BY created_at DESC LIMIT :limit")
                .param("like", like).param("status", status).param("before", before == null ? null : java.sql.Timestamp.from(before))
                .param("limit", limit).query(StoreRepository::map).list();
    }

    JdbcClient jdbc() {
        return jdbc;
    }

    static Instant instant(ResultSet rs, String c) throws SQLException {
        OffsetDateTime v = rs.getObject(c, OffsetDateTime.class);
        return v == null ? null : v.toInstant();
    }

    static StoreRecord map(ResultSet rs, int n) throws SQLException {
        return new StoreRecord(rs.getObject("id", UUID.class), rs.getObject("owner_seller_id", UUID.class), rs.getString("name"),
                rs.getString("slug"), rs.getString("status"), rs.getString("primary_currency"), rs.getString("default_language"),
                rs.getString("description"), rs.getString("contact"), rs.getString("theme_color"), rs.getObject("logo_object_id", UUID.class),
                rs.getObject("banner_object_id", UUID.class), instant(rs, "published_at"), instant(rs, "closing_started_at"),
                instant(rs, "closed_at"), rs.getBoolean("counts_toward_quota"), instant(rs, "created_at"), rs.getLong("version"));
    }
}
