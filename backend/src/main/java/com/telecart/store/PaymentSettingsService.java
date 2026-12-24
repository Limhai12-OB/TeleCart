package com.telecart.store;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.identity.SellerAccountOperations;
import com.telecart.identity.mail.IdentityMail;
import com.telecart.platform.crypto.SecretBox;
import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.storage.BucketClass;
import com.telecart.platform.storage.StoredObjects;
import com.telecart.platform.storage.UploadPolicy;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.FieldValidationException;
import com.telecart.platform.web.Versions;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

/**
 * Store payment settings (FR-PAY-001 to FR-PAY-005, RD-J01, RD-J08, TOD-07). Online methods
 * (KHQR, bank transfer) become usable only after an administrator verifies ownership evidence;
 * every detail change returns them to review. No payment is processed in IM2.
 *
 * <p>Suspicious-change triggers evaluated (TD-018 §3.1, RD-J01): RECENT_PASSWORD_CHANGE (within
 * 24 hours), ACCOUNT_HOLDER_CHANGED and FREQUENT_CHANGES (more than 2 detail changes in 7 days).
 * New-device login and open unverified orders are not evaluated in IM2 (no data source yet).
 */
@Service
public class PaymentSettingsService {

    static final List<String> METHODS = List.of("KHQR", "BANK_TRANSFER", "CASH_ON_DELIVERY", "CASH_ON_PICKUP");
    static final String AAD = "payment_method_config";
    static final int MAX_EVIDENCE = 5;

    public record Config(UUID id, String method, boolean enabled, String status, String accountName, String bankName,
                         byte[] accountNumberCiphertext, String last4, UUID khqrObjectId, UUID verifiedHistoryId, long version) {
    }

    private final JdbcClient jdbc;
    private final SecretBox secrets;
    private final StoredObjects objects;
    private final SellerAccountOperations accounts;
    private final AuditRecorder audit;
    private final IdGenerator ids;
    private final Clock clock;
    private final JsonMapper json;

    public PaymentSettingsService(JdbcClient jdbc, SecretBox secrets, StoredObjects objects, SellerAccountOperations accounts,
                                  AuditRecorder audit, IdGenerator ids, Clock clock, JsonMapper json) {
        this.jdbc = jdbc;
        this.secrets = secrets;
        this.objects = objects;
        this.accounts = accounts;
        this.audit = audit;
        this.ids = ids;
        this.clock = clock;
        this.json = json;
    }

    /** All four methods; unconfigured ones are reported DISABLED with version 0. */
    public StoreViews.PaymentSettings settings(UUID storeId) {
        Map<String, Config> configured = new LinkedHashMap<>();
        all(storeId).forEach(c -> configured.put(c.method(), c));
        List<StoreViews.PaymentMethodSetting> methods = new ArrayList<>();
        for (String method : METHODS) {
            Config c = configured.get(method);
            methods.add(c == null ? new StoreViews.PaymentMethodSetting(method, false, "DISABLED", null, null, null, null, 0)
                    : new StoreViews.PaymentMethodSetting(method, c.enabled(), c.status(), c.accountName(), c.bankName(),
                    c.last4() == null ? null : "•••• " + c.last4(), c.khqrObjectId(), c.version()));
        }
        return new StoreViews.PaymentSettings(methods);
    }

    List<Config> all(UUID storeId) {
        return jdbc.sql("""
                SELECT id, method, enabled, status, account_name, bank_name, account_number_ciphertext, account_number_last4,
                       khqr_object_id, verified_history_id, version FROM payment_method_config WHERE store_id = :s
                """).param("s", storeId).query((rs, n) -> new Config(rs.getObject(1, UUID.class), rs.getString(2), rs.getBoolean(3),
                rs.getString(4), rs.getString(5), rs.getString(6), rs.getBytes(7), rs.getString(8), rs.getObject(9, UUID.class),
                rs.getObject(10, UUID.class), rs.getLong(11))).list();
    }

    Optional<Config> lock(UUID storeId, String method) {
        return jdbc.sql("""
                SELECT id, method, enabled, status, account_name, bank_name, account_number_ciphertext, account_number_last4,
                       khqr_object_id, verified_history_id, version FROM payment_method_config WHERE store_id = :s AND method = :m FOR UPDATE
                """).param("s", storeId).param("m", method).query((rs, n) -> new Config(rs.getObject(1, UUID.class), rs.getString(2),
                rs.getBoolean(3), rs.getString(4), rs.getString(5), rs.getString(6), rs.getBytes(7), rs.getString(8),
                rs.getObject(9, UUID.class), rs.getObject(10, UUID.class), rs.getLong(11))).optional();
    }

    /** updatePaymentMethod: caller has verified ownership, recent re-authentication and the seller standing. */
    public StoreViews.PaymentSettings update(UUID sellerId, UUID sessionId, UUID storeId, String method, long expectedVersion,
                                             StoreViews.PaymentMethodUpdate request) {
        if (!METHODS.contains(method)) {
            throw new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "VALIDATION_FAILED",
                    "This payment method is not available.");
        }
        if (request.enabled() == null) {
            throw new FieldValidationException("enabled", "VALIDATION_FAILED", "Choose whether the method is enabled.");
        }
        boolean online = "KHQR".equals(method) || "BANK_TRANSFER".equals(method);
        Config current = lock(storeId, method).orElse(null);
        long version = current == null ? 0 : current.version();
        if (version != expectedVersion) {
            throw Versions.conflict();
        }
        Instant now = clock.instant();
        UUID configId = current == null ? ids.newId() : current.id();
        if (current == null) {
            jdbc.sql("INSERT INTO payment_method_config (id, store_id, method, enabled, status) VALUES (:id, :s, :m, false, 'DISABLED')")
                    .param("id", configId).param("s", storeId).param("m", method).update();
            current = lock(storeId, method).orElseThrow();
        }
        if (!online) {
            boolean enabled = request.enabled();
            if (request.accountName() != null || request.accountNumber() != null || request.bankName() != null || request.khqrImageId() != null) {
                throw new FieldValidationException("accountName", "VALIDATION_FAILED", "Cash methods have no account details.");
            }
            jdbc.sql("UPDATE payment_method_config SET enabled = :e, status = :st, version = version + 1, updated_at = :now WHERE id = :id")
                    .param("e", enabled).param("st", enabled ? "ACTIVE" : "DISABLED").param("now", Timestamp.from(now)).param("id", configId)
                    .update();
            history(storeId, configId, enabled ? "ENABLE" : "DISABLE", Map.of("enabled", enabled), sellerId, now, false);
            auditChange(sellerId, storeId, method, enabled ? "ENABLE" : "DISABLE", List.of());
            return settings(storeId);
        }
        Details details = details(storeId, method, request, current);
        boolean changed = !details.equals(Details.of(current, this));
        if (!request.enabled() && !changed) {
            jdbc.sql("UPDATE payment_method_config SET enabled = false, status = 'DISABLED', version = version + 1, updated_at = :now WHERE id = :id")
                    .param("now", Timestamp.from(now)).param("id", configId).update();
            history(storeId, configId, "DISABLE", Map.of("enabled", false), sellerId, now, false);
            auditChange(sellerId, storeId, method, "DISABLE", List.of());
            return settings(storeId);
        }
        if (!details.complete(method)) {
            throw new FieldValidationException("BANK_TRANSFER".equals(method) ? "accountNumber" : "khqrImageId", "VALIDATION_FAILED",
                    "BANK_TRANSFER".equals(method) ? "Enter the account name, bank and account number."
                            : "Enter the account name and upload the KHQR image.");
        }
        if (!changed) {
            // Re-enabling unchanged details: active only if exactly these details were verified, no review is open, the
            // latest decided review (if any) was a verification, and an administrator did not keep the method disabled.
            // A method kept disabled stays TEMPORARILY_DISABLED until its details are changed (which starts a new review).
            boolean keptDisabled = "TEMPORARILY_DISABLED".equals(current.status());
            boolean verified = !keptDisabled && current.verifiedHistoryId() != null && openReview(storeId, configId).isEmpty()
                    && latestDecisionVerified(storeId, configId) && matchesVerified(current);
            String status = request.enabled() ? (keptDisabled ? "TEMPORARILY_DISABLED" : verified ? "ACTIVE" : "PENDING_REVIEW") : "DISABLED";
            jdbc.sql("UPDATE payment_method_config SET enabled = :e, status = :st, version = version + 1, updated_at = :now WHERE id = :id")
                    .param("e", request.enabled()).param("st", status).param("now", Timestamp.from(now)).param("id", configId).update();
            history(storeId, configId, request.enabled() ? "ENABLE" : "DISABLE", Map.of("enabled", request.enabled()), sellerId, now, false);
            auditChange(sellerId, storeId, method, request.enabled() ? "ENABLE" : "DISABLE", List.of());
            return settings(storeId);
        }
        // Details changed: record, flag for ownership review, keep unavailable to customers.
        List<String> reasons = triggers(sellerId, storeId, configId, current, details, now);
        UUID historyId = history(storeId, configId, "DETAILS", details.asMap(), sellerId, now, true);
        jdbc.sql("""
                UPDATE payment_method_config SET enabled = :e, status = 'PENDING_REVIEW', account_name = :an, bank_name = :bn,
                       account_number_ciphertext = :ac, account_number_last4 = :l4, khqr_object_id = :kq, version = version + 1, updated_at = :now
                 WHERE id = :id
                """).param("e", request.enabled()).param("an", details.accountName()).param("bn", details.bankName())
                .param("ac", details.accountNumber() == null ? null : sealAccountNumber(details.accountNumber()))
                .param("l4", details.accountNumber() == null ? null : details.accountNumber().substring(details.accountNumber().length() - 4))
                .param("kq", details.khqrObjectId()).param("now", Timestamp.from(now)).param("id", configId).update();
        if (details.khqrObjectId() != null) {
            objects.attach(details.khqrObjectId());
        }
        Optional<UUID> open = openReview(storeId, configId);
        String[] reasonArray = reasons.toArray(String[]::new);
        if (open.isPresent()) {
            // A new ID for the new details: a decision about the details an administrator saw before this change finds no review.
            UUID restarted = ids.newId();
            jdbc.sql("UPDATE payment_config_review SET id = :new, history_id = :h, flag_reasons = :r, created_at = :now WHERE id = :id")
                    .param("new", restarted).param("h", historyId).param("r", reasonArray).param("now", Timestamp.from(now))
                    .param("id", open.get()).update();
            audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, storeId, "payment.review_restarted", "payment_config_review",
                    restarted.toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("method", method, "previousReviewId", open.get().toString())));
        } else {
            jdbc.sql("""
                    INSERT INTO payment_config_review (id, store_id, config_id, history_id, status, flag_reasons, created_at)
                    VALUES (:id, :s, :c, :h, 'FLAGGED', :r, :now)
                    """).param("id", ids.newId()).param("s", storeId).param("c", configId).param("h", historyId).param("r", reasonArray)
                    .param("now", Timestamp.from(now)).update();
        }
        // FR-PAY-005: other sessions end and the seller is told by email.
        accounts.revokeOtherSessions(sellerId, sessionId, "payment-settings-changed");
        accounts.notifySeller(sellerId, IdentityMail.Template.PAYMENT_SETTINGS_CHANGED);
        auditChange(sellerId, storeId, method, "DETAILS", reasons);
        return settings(storeId);
    }

    byte[] sealAccountNumber(String number) {
        return secrets.seal(number.getBytes(StandardCharsets.UTF_8), AAD);
    }

    public StoredObjects.StoredObject uploadKhqr(UUID sellerId, UUID storeId, byte[] data) {
        StoredObjects.StoredObject object = objects.store(storeId, BucketClass.PRIVATE_MEDIA, data, UploadPolicy.KHQR, "file",
                "PAYMENT_KHQR", storeId);
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, storeId, "payment.khqr_image_uploaded", "store",
                storeId.toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("bytes", object.bytes())));
        return object;
    }

    /** Ownership evidence for the open review of {@code method} (TOD-07, RD-J03: 10 MB, JPEG/PNG/PDF). */
    public StoredObjects.StoredObject uploadEvidence(UUID sellerId, UUID storeId, String method, byte[] data) {
        Config config = lock(storeId, method).orElseThrow(() -> new BusinessRuleViolation(HttpStatus.CONFLICT,
                "INVALID_STATE_TRANSITION", "Save the payment details before uploading ownership evidence."));
        UUID reviewId = openReview(storeId, config.id()).orElseThrow(() -> new BusinessRuleViolation(HttpStatus.CONFLICT,
                "INVALID_STATE_TRANSITION", "These payment details are not waiting for review."));
        int count = jdbc.sql("SELECT cardinality(evidence_object_ids) FROM payment_config_review WHERE id = :id").param("id", reviewId)
                .query(Integer.class).single();
        if (count >= MAX_EVIDENCE) {
            throw new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "VALIDATION_FAILED",
                    "You can upload up to " + MAX_EVIDENCE + " files for one review.");
        }
        StoredObjects.StoredObject object = objects.store(storeId, BucketClass.EVIDENCE, data, UploadPolicy.EVIDENCE, "file",
                "PAYMENT_CONFIG_REVIEW", reviewId);
        objects.attach(object.id());
        jdbc.sql("UPDATE payment_config_review SET evidence_object_ids = array_append(evidence_object_ids, :o) WHERE id = :id")
                .param("o", object.id()).param("id", reviewId).update();
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, storeId, "payment.ownership_evidence_uploaded",
                "payment_config_review", reviewId.toString(), AuditEntry.Outcome.SUCCESS, null,
                Map.of("method", method, "contentType", object.contentType(), "bytes", object.bytes(), "scanStatus", object.scanStatus())));
        return object;
    }

    Optional<UUID> openReview(UUID storeId, UUID configId) {
        return jdbc.sql("SELECT id FROM payment_config_review WHERE store_id = :s AND config_id = :c AND status = 'FLAGGED'")
                .param("s", storeId).param("c", configId).query(UUID.class).optional();
    }

    /**
     * The verified destination of an online method that customers may use now (PROMPT-016C, FR-PAY-029): enabled, ACTIVE and
     * with verified details (RD-J08). Read under the config row lock in the caller's tenant transaction, so the order's
     * instruction snapshot copies exactly the details that were active when the order became payable. The account number
     * is returned in plain text only so the caller can re-seal it under the snapshot's own associated data.
     */
    public Optional<PaymentDestination> verifiedDestination(UUID storeId, String method) {
        if (!"KHQR".equals(method) && !"BANK_TRANSFER".equals(method)) {
            return Optional.empty();
        }
        // H1: the destination is built from the verified history values, never from the current (possibly changed and not yet
        // reviewed) details; if the current details differ from what was verified, the method is not usable for new orders.
        return lock(storeId, method).filter(c -> c.enabled() && "ACTIVE".equals(c.status()) && c.verifiedHistoryId() != null)
                .filter(c -> openReview(storeId, c.id()).isEmpty())
                .flatMap(c -> {
                    Details verified = verifiedDetails(c.verifiedHistoryId());
                    if (!verified.equals(Details.of(c, this)) || !verified.complete(method)) {
                        return Optional.empty();
                    }
                    String number = verified.accountNumber();
                    return Optional.of(new PaymentDestination(c.method(), c.verifiedHistoryId(), verified.accountName(), verified.bankName(),
                            number, number == null ? null : number.substring(number.length() - 4), verified.khqrObjectId()));
                });
    }

    /** The details recorded in a verified history row (written by {@link Details#asMap()}). */
    Details verifiedDetails(UUID historyId) {
        Map<String, Object> v = historyValues(historyId);
        Object khqr = v.get("khqrObjectId");
        return new Details((String) v.get("accountName"), (String) v.get("bankName"), (String) v.get("accountNumber"),
                khqr == null ? null : UUID.fromString(khqr.toString()));
    }

    /** Whether the config's current details are exactly its verified details. */
    boolean matchesVerified(Config c) {
        return c.verifiedHistoryId() != null && verifiedDetails(c.verifiedHistoryId()).equals(Details.of(c, this));
    }

    /**
     * True when the config has no decided review, or its most recent decided review verified ownership or reverted to the
     * verified details. KEPT_DISABLED blocks re-enabling.
     */
    private boolean latestDecisionVerified(UUID storeId, UUID configId) {
        return jdbc.sql("""
                SELECT status FROM payment_config_review WHERE store_id = :s AND config_id = :c AND status <> 'FLAGGED'
                 ORDER BY decided_at DESC LIMIT 1
                """).param("s", storeId).param("c", configId).query(String.class).optional().map(st -> "VERIFIED".equals(st) || "REVERTED".equals(st)).orElse(true);
    }

    /** An online method's verified details (see {@link #verifiedDestination}); never logged. */
    public record PaymentDestination(String method, UUID verifiedHistoryId, String accountName, String bankName, String accountNumber,
                                     String last4, UUID khqrObjectId) {
        @Override
        public String toString() {
            return "PaymentDestination[" + method + ", <redacted>]";
        }
    }

    /** Whether at least one method customers could use exists (checklist PAYMENT_METHOD). */
    boolean hasUsableMethod(UUID storeId, boolean delivery, boolean pickup) {
        return all(storeId).stream().filter(c -> c.enabled() && "ACTIVE".equals(c.status())).anyMatch(c -> switch (c.method()) {
            case "CASH_ON_DELIVERY" -> delivery;
            case "CASH_ON_PICKUP" -> pickup;
            default -> true;
        });
    }

    // ---------------------------------------------------------------- details and triggers

    record Details(String accountName, String bankName, String accountNumber, UUID khqrObjectId) {
        static Details of(Config c, PaymentSettingsService s) {
            String number = c.accountNumberCiphertext() == null ? null
                    : new String(s.secrets.open(c.accountNumberCiphertext(), AAD), StandardCharsets.UTF_8);
            return new Details(c.accountName(), c.bankName(), number, c.khqrObjectId());
        }

        boolean complete(String method) {
            return accountName != null && ("KHQR".equals(method) ? khqrObjectId != null : bankName != null && accountNumber != null);
        }

        Map<String, Object> asMap() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("accountName", accountName);
            m.put("bankName", bankName);
            m.put("accountNumber", accountNumber);
            m.put("khqrObjectId", khqrObjectId == null ? null : khqrObjectId.toString());
            return m;
        }

        @Override
        public String toString() {
            return "Details[<redacted>]";
        }
    }

    private Details details(UUID storeId, String method, StoreViews.PaymentMethodUpdate r, Config current) {
        Details existing = Details.of(current, this);
        String name = r.accountName() == null ? existing.accountName() : StoreService.blankToNull(r.accountName());
        if (name != null && (name.length() > 120 || name.chars().anyMatch(Character::isISOControl))) {
            throw new FieldValidationException("accountName", "VALIDATION_FAILED", "Enter the account holder name (up to 120 characters).");
        }
        String bank = null;
        String number = null;
        UUID khqr = null;
        if ("BANK_TRANSFER".equals(method)) {
            bank = r.bankName() == null ? existing.bankName() : StoreService.blankToNull(r.bankName());
            if (bank != null && bank.length() > 120) {
                throw new FieldValidationException("bankName", "VALIDATION_FAILED", "Enter the bank name (up to 120 characters).");
            }
            number = r.accountNumber() == null ? existing.accountNumber() : StoreService.blankToNull(r.accountNumber());
            if (number != null) {
                number = number.replaceAll("[\\s-]", "");
                if (!number.matches("^[0-9]{6,24}$")) {
                    throw new FieldValidationException("accountNumber", "VALIDATION_FAILED", "Enter the account number (6–24 digits).");
                }
            }
            if (r.khqrImageId() != null) {
                throw new FieldValidationException("khqrImageId", "VALIDATION_FAILED", "Bank transfer has no KHQR image.");
            }
        } else {
            if (r.bankName() != null || r.accountNumber() != null) {
                throw new FieldValidationException("accountNumber", "VALIDATION_FAILED", "KHQR uses the QR image, not an account number.");
            }
            khqr = r.khqrImageId() == null ? existing.khqrObjectId() : r.khqrImageId();
            if (r.khqrImageId() != null && !r.khqrImageId().equals(existing.khqrObjectId())) {
                StoredObjects.StoredObject o = objects.find(r.khqrImageId()).filter(x -> storeId.equals(x.storeId()))
                        .filter(x -> x.bucket() == BucketClass.PRIVATE_MEDIA && "PAYMENT_KHQR".equals(x.ownerType()))
                        .orElseThrow(() -> new FieldValidationException("khqrImageId", "VALIDATION_FAILED", "Upload the KHQR image again."));
                khqr = o.id();
            }
        }
        return new Details(name, bank, number, khqr);
    }

    private List<String> triggers(UUID sellerId, UUID storeId, UUID configId, Config current, Details next, Instant now) {
        List<String> reasons = new ArrayList<>();
        reasons.add("OWNERSHIP_VERIFICATION_REQUIRED");
        accounts.find(sellerId).filter(s -> s.passwordChangedAt() != null && s.passwordChangedAt().isAfter(now.minus(Duration.ofHours(24))))
                .filter(s -> s.passwordChangedAt().isAfter(s.createdAt().plusSeconds(60)))
                .ifPresent(s -> reasons.add("RECENT_PASSWORD_CHANGE"));
        if (current.accountName() != null && next.accountName() != null && !current.accountName().equalsIgnoreCase(next.accountName())) {
            reasons.add("ACCOUNT_HOLDER_CHANGED");
        }
        int recent = jdbc.sql("""
                SELECT count(*) FROM payment_method_config_history WHERE store_id = :s AND config_id = :c AND change_type = 'DETAILS'
                   AND occurred_at > :since
                """).param("s", storeId).param("c", configId).param("since", Timestamp.from(now.minus(Duration.ofDays(7))))
                .query(Integer.class).single();
        if (recent + 1 > 2) {
            reasons.add("FREQUENT_CHANGES");
        }
        return reasons;
    }

    UUID history(UUID storeId, UUID configId, String type, Map<String, Object> values, UUID actor, Instant now, boolean flagged) {
        UUID id = ids.newId();
        byte[] sealed = secrets.seal(json.writeValueAsString(values).getBytes(StandardCharsets.UTF_8), AAD + "_history");
        jdbc.sql("""
                INSERT INTO payment_method_config_history (id, store_id, config_id, change_type, values_ciphertext, changed_by,
                    reauthenticated_at, flagged, occurred_at) VALUES (:id, :s, :c, :t, :v, :a, :now, :f, :now)
                """).param("id", id).param("s", storeId).param("c", configId).param("t", type).param("v", sealed).param("a", actor)
                .param("now", Timestamp.from(now)).param("f", flagged).update();
        return id;
    }

    Map<String, Object> historyValues(UUID historyId) {
        byte[] sealed = jdbc.sql("SELECT values_ciphertext FROM payment_method_config_history WHERE id = :id").param("id", historyId)
                .query(byte[].class).single();
        @SuppressWarnings("unchecked")
        Map<String, Object> values = json.readValue(new String(secrets.open(sealed, AAD + "_history"), StandardCharsets.UTF_8), Map.class);
        return values;
    }

    private void auditChange(UUID sellerId, UUID storeId, String method, String change, List<String> reasons) {
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, storeId, "payment.method_updated", "store", storeId.toString(),
                AuditEntry.Outcome.SUCCESS, null, Map.of("method", method, "change", change, "flags", reasons)));
    }

    static String base64(byte[] v) {
        return v == null ? null : Base64.getEncoder().encodeToString(v);
    }

    static boolean same(Object a, Object b) {
        return Objects.equals(a, b);
    }
}
