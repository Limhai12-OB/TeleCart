package com.telecart.store;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.platform.storage.AccessLinks;
import com.telecart.platform.storage.StoredObjects;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.FieldValidationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Administrator review of payment-detail changes (FR-ADMIN-006, TOD-07, RD-J02, RD-J08). Runs in
 * platform scope (caller). Evidence is shown only through five-minute links bound to the viewing
 * administrator; every view, link and decision is audited.
 */
@Service
public class PaymentReviewService {

    record Review(UUID id, UUID storeId, UUID configId, UUID historyId, String method, String status, List<String> reasons,
                  List<UUID> evidence, String decisionReason, Instant decidedAt, Instant createdAt) {
    }

    private static final String SELECT = """
            SELECT r.id, r.store_id, r.config_id, r.history_id, c.method, r.status, r.flag_reasons, r.evidence_object_ids,
                   r.decision_reason, r.decided_at, r.created_at
              FROM payment_config_review r JOIN payment_method_config c ON c.id = r.config_id AND c.store_id = r.store_id
            """;

    private final JdbcClient jdbc;
    private final PaymentSettingsService payments;
    private final StoreRepository stores;
    private final StoredObjects objects;
    private final AccessLinks links;
    private final AuditRecorder audit;
    private final Clock clock;
    private final boolean unscannedEvidenceAllowed;

    public PaymentReviewService(@org.springframework.beans.factory.annotation.Value("${telecart.environment}") String environment,
                                JdbcClient jdbc, PaymentSettingsService payments, StoreRepository stores, StoredObjects objects,
                                AccessLinks links, AuditRecorder audit, Clock clock) {
        // Fail closed (C5): without a malware scanner, unscanned evidence is served only in local, test and CI
        // environments, which hold synthetic data. Real environments need scan_status CLEAN.
        this.unscannedEvidenceAllowed = unscannedEvidenceAllowed(environment);
        this.jdbc = jdbc;
        this.payments = payments;
        this.stores = stores;
        this.objects = objects;
        this.links = links;
        this.audit = audit;
        this.clock = clock;
    }

    public List<StoreViews.PaymentConfigReview> list(String status, Instant after, UUID afterId, int limit) {
        return jdbc.sql(SELECT + " WHERE r.status = :st AND (CAST(:after AS timestamptz) IS NULL OR (r.created_at, r.id) > "
                        + "(CAST(:after AS timestamptz), CAST(:aid AS uuid))) ORDER BY r.created_at, r.id LIMIT :limit")
                .param("st", status).param("after", after == null ? null : Timestamp.from(after)).param("aid", afterId).param("limit", limit)
                .query(PaymentReviewService::map).list().stream().map(r -> summary(r, null)).toList();
    }

    public StoreViews.PaymentConfigReview detail(UUID adminId, UUID reviewId) {
        Review r = find(reviewId);
        StoreRecord store = stores.find(r.storeId()).orElseThrow(StoreService::notFound);
        Map<String, Object> values = payments.historyValues(r.historyId());
        PaymentSettingsService.Config config = payments.all(r.storeId()).stream().filter(c -> c.id().equals(r.configId())).findFirst()
                .orElseThrow();
        String previousName = config.verifiedHistoryId() == null || config.verifiedHistoryId().equals(r.historyId()) ? null
                : (String) payments.historyValues(config.verifiedHistoryId()).get("accountName");
        List<StoreViews.EvidenceFile> evidence = new ArrayList<>();
        for (UUID id : r.evidence()) {
            objects.find(id).ifPresent(o -> {
                String token = links.issue(o.id(), adminId);
                evidence.add(new StoreViews.EvidenceFile(o.id(), o.contentType(), o.bytes(), o.scanStatus(),
                        "/api/v1/admin/evidence-files/" + token, links.expiryOf(token)));
            });
        }
        String number = (String) values.get("accountNumber");
        Object khqr = values.get("khqrObjectId");
        StoreViews.ReviewDetail detail = new StoreViews.ReviewDetail(store.name(), store.slug(), (String) values.get("accountName"),
                (String) values.get("bankName"), number == null ? null : "•••• " + number.substring(number.length() - 4),
                khqr == null ? null : UUID.fromString(khqr.toString()), previousName, r.decisionReason(), r.decidedAt(), evidence);
        audit.record(new AuditEntry(AuditEntry.ActorType.ADMIN, adminId, r.storeId(), "payment.review_viewed", "payment_config_review",
                reviewId.toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("evidenceLinks", evidence.size())));
        return summary(r, detail);
    }

    /** Evidence bytes for a valid link of this administrator; audited. */
    public StoredObjects.StoredObject evidence(UUID adminId, String token) {
        AccessLinks.Grant grant = links.verify(token, adminId).orElseThrow(StoreService::notFound);
        StoredObjects.StoredObject object = objects.find(grant.objectId())
                .filter(o -> o.bucket() == com.telecart.platform.storage.BucketClass.EVIDENCE).orElseThrow(StoreService::notFound);
        if (!"CLEAN".equals(object.scanStatus()) && !unscannedEvidenceAllowed) {
            audit.record(new AuditEntry(AuditEntry.ActorType.ADMIN, adminId, object.storeId(), "payment.evidence_downloaded", "stored_object",
                    object.id().toString(), AuditEntry.Outcome.REFUSED, "EVIDENCE_NOT_SCANNED", Map.of()));
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "EVIDENCE_QUARANTINED",
                    "This file has not been checked for malware and cannot be opened in this environment.");
        }
        audit.record(new AuditEntry(AuditEntry.ActorType.ADMIN, adminId, object.storeId(), "payment.evidence_downloaded", "stored_object",
                object.id().toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("contentType", object.contentType())));
        return object;
    }

    public StoreViews.PaymentConfigReview decide(UUID adminId, UUID reviewId, String decision, String reason) {
        String trimmed = reason == null ? "" : reason.strip();
        if (trimmed.isEmpty() || trimmed.length() > 4000) {
            throw new FieldValidationException("reason", "VALIDATION_FAILED", "Enter a reason for the decision.");
        }
        Review r = jdbc.sql(SELECT + " WHERE r.id = :id FOR UPDATE OF r").param("id", reviewId).query(PaymentReviewService::map).optional()
                .orElseThrow(StoreService::notFound);
        if (!"FLAGGED".equals(r.status())) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION", "This review has already been decided.");
        }
        PaymentSettingsService.Config config = payments.lock(r.storeId(), r.method()).orElseThrow();
        Instant now = clock.instant();
        String status;
        switch (decision) {
            case "VERIFY" -> {
                if (r.evidence().isEmpty()) {
                    throw new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "VALIDATION_FAILED",
                            "Ownership cannot be verified without evidence from the seller.");
                }
                status = "VERIFIED";
                jdbc.sql("UPDATE payment_method_config SET verified_history_id = :h, status = CASE WHEN enabled THEN 'ACTIVE' ELSE 'DISABLED' END, "
                                + "version = version + 1, updated_at = :now WHERE id = :id")
                        .param("h", r.historyId()).param("now", Timestamp.from(now)).param("id", config.id()).update();
            }
            case "KEEP_DISABLED" -> {
                status = "KEPT_DISABLED";
                jdbc.sql("UPDATE payment_method_config SET enabled = false, status = 'TEMPORARILY_DISABLED', version = version + 1, "
                                + "updated_at = :now WHERE id = :id").param("now", Timestamp.from(now)).param("id", config.id()).update();
            }
            case "REVERT" -> {
                status = "REVERTED";
                revert(config, adminId, now);
            }
            default -> throw new FieldValidationException("decision", "VALIDATION_FAILED", "Choose VERIFY, KEEP_DISABLED or REVERT.");
        }
        jdbc.sql("UPDATE payment_config_review SET status = :st, decided_by = :a, decision_reason = :r, decided_at = :now WHERE id = :id")
                .param("st", status).param("a", adminId).param("r", trimmed).param("now", Timestamp.from(now)).param("id", reviewId).update();
        audit.record(new AuditEntry(AuditEntry.ActorType.ADMIN, adminId, r.storeId(), "payment.review_decided", "payment_config_review",
                reviewId.toString(), AuditEntry.Outcome.SUCCESS, trimmed, Map.of("decision", decision, "method", r.method())));
        return summary(find(reviewId), null);
    }

    private void revert(PaymentSettingsService.Config config, UUID adminId, Instant now) {
        if (config.verifiedHistoryId() == null) {
            // Nothing verified to return to: the method is cleared and disabled.
            jdbc.sql("""
                    UPDATE payment_method_config SET enabled = false, status = 'DISABLED', account_name = NULL, bank_name = NULL,
                           account_number_ciphertext = NULL, account_number_last4 = NULL, khqr_object_id = NULL, version = version + 1,
                           updated_at = :now WHERE id = :id
                    """).param("now", Timestamp.from(now)).param("id", config.id()).update();
            return;
        }
        Map<String, Object> v = payments.historyValues(config.verifiedHistoryId());
        String number = (String) v.get("accountNumber");
        Object khqr = v.get("khqrObjectId");
        jdbc.sql("""
                UPDATE payment_method_config SET status = CASE WHEN enabled THEN 'ACTIVE' ELSE 'DISABLED' END, account_name = :an, bank_name = :bn,
                       account_number_ciphertext = :ac, account_number_last4 = :l4, khqr_object_id = :kq, version = version + 1, updated_at = :now
                 WHERE id = :id
                """).param("an", v.get("accountName")).param("bn", v.get("bankName"))
                .param("ac", number == null ? null : payments.sealAccountNumber(number)).param("l4", number == null ? null : number.substring(number.length() - 4))
                .param("kq", khqr == null ? null : UUID.fromString(khqr.toString())).param("now", Timestamp.from(now)).param("id", config.id())
                .update();
        payments.history(storeOf(config), config.id(), "REVERT", v, adminId, now, false);
    }

    private UUID storeOf(PaymentSettingsService.Config config) {
        return jdbc.sql("SELECT store_id FROM payment_method_config WHERE id = :id").param("id", config.id()).query(UUID.class).single();
    }

    private Review find(UUID reviewId) {
        return jdbc.sql(SELECT + " WHERE r.id = :id").param("id", reviewId).query(PaymentReviewService::map).optional()
                .orElseThrow(StoreService::notFound);
    }

    private static StoreViews.PaymentConfigReview summary(Review r, StoreViews.ReviewDetail detail) {
        return new StoreViews.PaymentConfigReview(r.id(), r.storeId(), r.method(), r.status(), r.createdAt(), r.reasons(), detail);
    }

    private static Review map(ResultSet rs, int n) throws SQLException {
        Array reasons = rs.getArray(7);
        Array evidence = rs.getArray(8);
        OffsetDateTime decided = rs.getObject(10, OffsetDateTime.class);
        return new Review(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getObject(3, UUID.class), rs.getObject(4, UUID.class),
                rs.getString(5), rs.getString(6), Arrays.asList((String[]) reasons.getArray()),
                Arrays.asList((UUID[]) evidence.getArray()), rs.getString(9), decided == null ? null : decided.toInstant(),
                rs.getObject(11, OffsetDateTime.class).toInstant());
    }

    /** Only environments that hold synthetic data may serve unscanned evidence. */
    static boolean unscannedEvidenceAllowed(String environment) {
        return java.util.Set.of("local", "test", "ci").contains(environment);
    }
}
