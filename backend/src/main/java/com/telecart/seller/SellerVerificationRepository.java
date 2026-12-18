package com.telecart.seller;

import com.telecart.platform.id.IdGenerator;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** seller_verification and verification_decision persistence (GLOBAL tables, seller-owned rows). */
@Component
public class SellerVerificationRepository {

    static final String COLUMNS = "id, seller_id, status, telegram_user_id, telegram_verified_at, phone_e164, phone_verified_at, "
            + "phone_method, submitted_at, decided_at, decided_by, rejection_reason, version";

    private final JdbcClient jdbc;
    private final IdGenerator ids;

    public SellerVerificationRepository(JdbcClient jdbc, IdGenerator ids) {
        this.jdbc = jdbc;
        this.ids = ids;
    }

    /** Returns the seller's record, creating the NOT_SUBMITTED row on first use. */
    public SellerVerificationRecord getOrCreate(UUID sellerId) {
        jdbc.sql("INSERT INTO seller_verification (id, seller_id) VALUES (:id, :s) ON CONFLICT (seller_id) DO NOTHING")
                .param("id", ids.newId()).param("s", sellerId).update();
        return find(sellerId).orElseThrow();
    }

    public Optional<SellerVerificationRecord> find(UUID sellerId) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM seller_verification WHERE seller_id = :s").param("s", sellerId)
                .query(SellerVerificationRepository::map).optional();
    }

    public Optional<SellerVerificationRecord> findById(UUID id) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM seller_verification WHERE id = :id").param("id", id)
                .query(SellerVerificationRepository::map).optional();
    }

    public SellerVerificationRecord lock(UUID sellerId) {
        getOrCreate(sellerId);
        return jdbc.sql("SELECT " + COLUMNS + " FROM seller_verification WHERE seller_id = :s FOR UPDATE").param("s", sellerId)
                .query(SellerVerificationRepository::map).single();
    }

    public List<SellerVerificationRecord> queue(String status, Instant afterSubmitted, UUID afterId, int limit) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM seller_verification WHERE status = :st AND submitted_at IS NOT NULL "
                        + "AND (CAST(:after AS timestamptz) IS NULL OR (submitted_at, id) > (CAST(:after AS timestamptz), CAST(:aid AS uuid))) "
                        + "ORDER BY submitted_at, id LIMIT :limit")
                .param("st", status).param("after", afterSubmitted == null ? null : Timestamp.from(afterSubmitted))
                .param("aid", afterId).param("limit", limit).query(SellerVerificationRepository::map).list();
    }

    public void recordDecision(UUID sellerId, String event, String reason, UUID administratorId, Instant at) {
        jdbc.sql("INSERT INTO verification_decision (id, seller_id, event, reason, administrator_id, occurred_at) "
                        + "VALUES (:id, :s, :e, :r, :a, :at)")
                .param("id", ids.newId()).param("s", sellerId).param("e", event).param("r", reason).param("a", administratorId)
                .param("at", Timestamp.from(at)).update();
    }

    public List<Decision> history(UUID sellerId) {
        return jdbc.sql("SELECT event, reason, administrator_id, occurred_at FROM verification_decision WHERE seller_id = :s "
                        + "ORDER BY occurred_at DESC, id DESC LIMIT 50")
                .param("s", sellerId).query((rs, n) -> new Decision(rs.getString(1), rs.getString(2), rs.getObject(3, UUID.class),
                        rs.getObject(4, OffsetDateTime.class).toInstant())).list();
    }

    public record Decision(String event, String reason, UUID administratorId, Instant occurredAt) {
    }

    JdbcClient jdbc() {
        return jdbc;
    }

    static Instant instant(ResultSet rs, String column) throws SQLException {
        OffsetDateTime value = rs.getObject(column, OffsetDateTime.class);
        return value == null ? null : value.toInstant();
    }

    static SellerVerificationRecord map(ResultSet rs, int n) throws SQLException {
        long tg = rs.getLong("telegram_user_id");
        Long telegram = rs.wasNull() ? null : tg;
        return new SellerVerificationRecord(rs.getObject("id", UUID.class), rs.getObject("seller_id", UUID.class),
                rs.getString("status"), telegram, instant(rs, "telegram_verified_at"), rs.getString("phone_e164"),
                instant(rs, "phone_verified_at"), rs.getString("phone_method"), instant(rs, "submitted_at"),
                instant(rs, "decided_at"), rs.getObject("decided_by", UUID.class), rs.getString("rejection_reason"),
                rs.getLong("version"));
    }
}
