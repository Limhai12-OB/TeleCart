package com.telecart.store;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.identity.SellerAccountOperations;
import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.tenant.TenantTransactions;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.FieldValidationException;
import com.telecart.seller.SellerStanding;
import com.telecart.seller.SellerVerificationService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Administrator seller management (FR-ADMIN-002, FR-ADMIN-017, SM-01b). Runs in platform scope.
 * Lockdown resolution needs the FR-ADMIN-019 procedure and is refused in IM2.
 */
@Service
public class AdminSellerService {

    public record LimitOverrideView(UUID overrideId, String limit, int value, Instant createdAt) {
    }

    private final SellerAccountOperations accounts;
    private final SellerStanding standing;
    private final SellerVerificationService verification;
    private final TenantTransactions tenants;
    private final JdbcClient jdbc;
    private final AuditRecorder audit;
    private final IdGenerator ids;
    private final Clock clock;

    public AdminSellerService(SellerAccountOperations accounts, SellerStanding standing, SellerVerificationService verification,
                              TenantTransactions tenants, JdbcClient jdbc, AuditRecorder audit, IdGenerator ids, Clock clock) {
        this.accounts = accounts;
        this.standing = standing;
        this.verification = verification;
        this.tenants = tenants;
        this.jdbc = jdbc;
        this.audit = audit;
        this.ids = ids;
        this.clock = clock;
    }

    public List<StoreViews.AdminSeller> list(String query, Instant before, int limit) {
        return tenants.inPlatformScope(() -> accounts.search(query, limit, before).stream().map(this::view).toList());
    }

    public StoreViews.AdminSeller get(UUID adminId, UUID sellerId) {
        return tenants.inPlatformScope(() -> {
            StoreViews.AdminSeller seller = accounts.find(sellerId).map(this::view).orElseThrow(StoreService::notFound);
            audit.record(new AuditEntry(AuditEntry.ActorType.ADMIN, adminId, null, "admin.seller_viewed", "seller_account",
                    sellerId.toString(), AuditEntry.Outcome.SUCCESS, null, Map.of()));
            return seller;
        });
    }

    public StoreViews.AdminSeller changeRestriction(UUID adminId, UUID sellerId, String action, String reason) {
        String trimmed = reason == null ? "" : reason.strip();
        if (trimmed.isEmpty() || trimmed.length() > 4000) {
            throw new FieldValidationException("reason", "VALIDATION_FAILED", "Enter a reason.");
        }
        return tenants.inPlatformScope(() -> {
            accounts.find(sellerId).orElseThrow(StoreService::notFound);
            switch (action) {
                case "RESTRICT" -> {
                    require(accounts.changeRestriction(sellerId, List.of("ACTIVE"), "RESTRICTED"), "Only an active seller can be restricted.");
                    accounts.revokeAllSessions(sellerId, "seller-restricted");
                }
                case "REINSTATE" -> require(accounts.changeRestriction(sellerId, List.of("RESTRICTED"), "ACTIVE"),
                        "Only a restricted seller can be reinstated.");
                case "LOCKDOWN" -> {
                    require(accounts.changeRestriction(sellerId, List.of("ACTIVE", "RESTRICTED"), "SECURITY_LOCKDOWN"),
                            "This seller cannot be locked down from the current state.");
                    accounts.revokeAllSessions(sellerId, "security-lockdown");
                }
                case "REVOKE_VERIFICATION" -> {
                    require(verification.revoke(sellerId, adminId, trimmed), "Only an approved verification can be revoked.");
                    accounts.changeRestriction(sellerId, List.of("ACTIVE"), "RESTRICTED");
                    accounts.revokeAllSessions(sellerId, "verification-revoked");
                }
                case "RESOLVE_LOCKDOWN_TO_ACTIVE", "RESOLVE_LOCKDOWN_TO_RESTRICTED" -> throw new BusinessRuleViolation(HttpStatus.CONFLICT,
                        "INVALID_STATE_TRANSITION", "Lockdown resolution needs the recovery procedure (FR-ADMIN-019), which is not available yet.");
                default -> throw new FieldValidationException("action", "VALIDATION_FAILED", "Unknown action.");
            }
            audit.record(new AuditEntry(AuditEntry.ActorType.ADMIN, adminId, null, "admin.seller_restriction_changed", "seller_account",
                    sellerId.toString(), AuditEntry.Outcome.SUCCESS, trimmed, Map.of("action", action)));
            return accounts.find(sellerId).map(this::view).orElseThrow();
        });
    }

    public LimitOverrideView grantOverride(UUID adminId, UUID sellerId, String limit, Integer value, UUID storeId, String reason) {
        String trimmed = reason == null ? "" : reason.strip();
        if (trimmed.isEmpty() || trimmed.length() > 4000) {
            throw new FieldValidationException("reason", "VALIDATION_FAILED", "Enter a reason.");
        }
        if (!"STORES_PER_SELLER".equals(limit)) {
            throw new FieldValidationException("limit", "VALIDATION_FAILED", "Only the store limit can be changed in this release.");
        }
        if (value == null || value < 1 || value > 50 || storeId != null) {
            throw new FieldValidationException("value", "VALIDATION_FAILED", "Use a store limit between 1 and 50 (seller-wide).");
        }
        return tenants.inPlatformScope(() -> {
            accounts.find(sellerId).orElseThrow(StoreService::notFound);
            Instant now = clock.instant();
            jdbc.sql("UPDATE limit_override SET revoked_at = :now WHERE seller_id = :s AND limit_key = :k AND revoked_at IS NULL")
                    .param("now", Timestamp.from(now)).param("s", sellerId).param("k", limit).update();
            UUID id = ids.newId();
            jdbc.sql("""
                    INSERT INTO limit_override (id, seller_id, limit_key, value, reason, granted_by, created_at)
                    VALUES (:id, :s, :k, :v, :r, :a, :now)
                    """).param("id", id).param("s", sellerId).param("k", limit).param("v", value).param("r", trimmed).param("a", adminId)
                    .param("now", Timestamp.from(now)).update();
            audit.record(new AuditEntry(AuditEntry.ActorType.ADMIN, adminId, null, "admin.limit_override_granted", "seller_account",
                    sellerId.toString(), AuditEntry.Outcome.SUCCESS, trimmed, Map.of("limit", limit, "value", value)));
            return new LimitOverrideView(id, limit, value, now);
        });
    }

    private StoreViews.AdminSeller view(SellerAccountOperations.SellerSummary s) {
        int stores = jdbc.sql("SELECT count(*) FROM store WHERE owner_seller_id = :s AND counts_toward_quota").param("s", s.sellerId())
                .query(Integer.class).single();
        return new StoreViews.AdminSeller(s.sellerId(), s.username(), standing.verificationStatus(s.sellerId()), s.restriction(), stores,
                s.createdAt());
    }

    private static void require(boolean ok, String message) {
        if (!ok) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION", message);
        }
    }
}
