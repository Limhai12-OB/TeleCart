package com.telecart.store;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.identity.RecentAuthentication;
import com.telecart.identity.TeleCartPrincipal;
import com.telecart.platform.idempotency.IdempotencyScope;
import com.telecart.platform.idempotency.IdempotentCommands;
import com.telecart.platform.storage.StoredObjects;
import com.telecart.platform.tenant.TenantTransactions;
import com.telecart.platform.web.BusinessRuleViolation;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Administrator store, seller and payment-review operations (platform scope, audited). */
@RestController
@RequestMapping("/api/v1/admin")
public class AdminStoreController {

    public record AdminStoreTransition(String action, String reason) {
    }

    public record RestrictionTransition(String action, String reason) {
    }

    public record LimitOverrideCreate(String limit, UUID storeId, Integer value, String reason) {
    }

    public record ReviewDecision(String decision, String reason) {
    }

    private final TenantTransactions tenants;
    private final RecentAuthentication principals;
    private final IdempotentCommands idempotent;
    private final StoreRepository stores;
    private final StoreLifecycleService lifecycle;
    private final AdminSellerService sellers;
    private final PaymentReviewService reviews;
    private final StoredObjects objects;
    private final AuditRecorder audit;
    private final com.telecart.seller.SellerStanding standing;
    private final com.telecart.identity.SellerAccountOperations accounts;

    public AdminStoreController(com.telecart.seller.SellerStanding standing, com.telecart.identity.SellerAccountOperations accounts,
                                TenantTransactions tenants, RecentAuthentication principals, IdempotentCommands idempotent,
                                StoreRepository stores, StoreLifecycleService lifecycle, AdminSellerService sellers,
                                PaymentReviewService reviews, StoredObjects objects, AuditRecorder audit) {
        this.standing = standing;
        this.accounts = accounts;
        this.tenants = tenants;
        this.principals = principals;
        this.idempotent = idempotent;
        this.stores = stores;
        this.lifecycle = lifecycle;
        this.sellers = sellers;
        this.reviews = reviews;
        this.objects = objects;
        this.audit = audit;
    }

    // ---------------------------------------------------------------- stores

    @GetMapping("/stores")
    StoreViews.AdminStorePage listStores(@RequestParam(required = false) String q, @RequestParam(required = false) String status,
                                         @RequestParam(required = false) String cursor, @RequestParam(defaultValue = "25") int limit) {
        int size = Math.max(1, Math.min(limit, 100));
        Instant before = decodeInstant(cursor);
        List<StoreRecord> rows = tenants.inPlatformScope(() -> stores.search(q, status, before, size + 1));
        String next = rows.size() > size ? encode(rows.get(size - 1).createdAt()) : null;
        return new StoreViews.AdminStorePage(rows.stream().limit(size).map(s -> admin(s, null)).toList(), next);
    }

    @GetMapping("/stores/{storeId}")
    StoreViews.AdminStore getStore(@PathVariable UUID storeId) {
        UUID admin = principals.current().accountId();
        return tenants.inPlatformScope(() -> {
            StoreRecord s = stores.find(storeId).orElseThrow(StoreService::notFound);
            audit.record(new AuditEntry(AuditEntry.ActorType.ADMIN, admin, storeId, "admin.store_viewed", "store", storeId.toString(),
                    AuditEntry.Outcome.SUCCESS, null, Map.of()));
            return detailed(s, lifecycle.suspensionReason(storeId).orElse(null));
        });
    }

    /** Store detail with the owner's username and standing (no contact or verification evidence). */
    private StoreViews.AdminStore detailed(StoreRecord s, String suspensionReason) {
        String username = accounts.find(s.ownerSellerId()).map(com.telecart.identity.SellerAccountOperations.SellerSummary::username)
                .orElse(null);
        return new StoreViews.AdminStore(s.id(), s.ownerSellerId(), s.name(), s.slug(), s.status(),
                "SUSPENDED".equals(s.status()) ? suspensionReason : null, username, standing.verificationStatus(s.ownerSellerId()),
                standing.restriction(s.ownerSellerId()));
    }

    @PostMapping("/stores/{storeId}/lifecycle-transitions")
    ResponseEntity<StoreViews.AdminStore> transition(@PathVariable UUID storeId,
                                                     @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                     @RequestBody AdminStoreTransition body) {
        TeleCartPrincipal admin = principals.require();
        return idempotent.execute(IdempotencyScope.ADMIN, admin.accountId(), key, "changeStoreLifecycleAdmin:" + storeId, body,
                StoreViews.AdminStore.class, () -> ResponseEntity.ok(tenants.inPlatformScope(() -> {
                    StoreRecord s = lifecycle.adminTransition(admin.accountId(), storeId, body.action(), body.reason());
                    return detailed(s, lifecycle.suspensionReason(storeId).orElse(null));
                })));
    }

    // ---------------------------------------------------------------- sellers

    @GetMapping("/sellers")
    StoreViews.AdminSellerPage listSellers(@RequestParam(required = false) String q, @RequestParam(required = false) String cursor,
                                           @RequestParam(defaultValue = "25") int limit) {
        int size = Math.max(1, Math.min(limit, 100));
        List<StoreViews.AdminSeller> rows = sellers.list(q, decodeInstant(cursor), size + 1);
        String next = rows.size() > size ? encode(rows.get(size - 1).createdAt()) : null;
        return new StoreViews.AdminSellerPage(rows.stream().limit(size).toList(), next);
    }

    @GetMapping("/sellers/{sellerId}")
    StoreViews.AdminSeller getSeller(@PathVariable UUID sellerId) {
        return sellers.get(principals.current().accountId(), sellerId);
    }

    @PostMapping("/sellers/{sellerId}/restriction-transitions")
    ResponseEntity<StoreViews.AdminSeller> restriction(@PathVariable UUID sellerId,
                                                       @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                       @RequestBody RestrictionTransition body) {
        TeleCartPrincipal admin = principals.require();
        return idempotent.execute(IdempotencyScope.ADMIN, admin.accountId(), key, "changeSellerRestriction:" + sellerId, body,
                StoreViews.AdminSeller.class,
                () -> ResponseEntity.ok(sellers.changeRestriction(admin.accountId(), sellerId, body.action(), body.reason())));
    }

    @PostMapping("/sellers/{sellerId}/limit-overrides")
    ResponseEntity<AdminSellerService.LimitOverrideView> limitOverride(@PathVariable UUID sellerId,
                                                                       @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                                       @RequestBody LimitOverrideCreate body) {
        TeleCartPrincipal admin = principals.require();
        return idempotent.execute(IdempotencyScope.ADMIN, admin.accountId(), key, "grantLimitOverride:" + sellerId, body,
                AdminSellerService.LimitOverrideView.class, () -> ResponseEntity.ok(
                        sellers.grantOverride(admin.accountId(), sellerId, body.limit(), body.value(), body.storeId(), body.reason())));
    }

    // ---------------------------------------------------------------- payment configuration reviews

    @GetMapping("/payment-configuration-reviews")
    StoreViews.PaymentConfigReviewPage listReviews(@RequestParam(defaultValue = "FLAGGED") String status,
                                                   @RequestParam(required = false) String cursor, @RequestParam(defaultValue = "25") int limit) {
        if (!List.of("FLAGGED", "VERIFIED", "KEPT_DISABLED", "REVERTED").contains(status)) {
            throw new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "VALIDATION_FAILED", "Unknown status filter.");
        }
        int size = Math.max(1, Math.min(limit, 100));
        Instant after = null;
        UUID afterId = null;
        if (cursor != null && !cursor.isBlank()) {
            try {
                String[] parts = new String(Base64.getUrlDecoder().decode(cursor), StandardCharsets.US_ASCII).split("\\|");
                after = Instant.parse(parts[0]);
                afterId = UUID.fromString(parts[1]);
            } catch (RuntimeException e) {
                throw new BusinessRuleViolation(HttpStatus.BAD_REQUEST, "MALFORMED_REQUEST", "Invalid cursor.");
            }
        }
        Instant a = after;
        UUID aid = afterId;
        List<StoreViews.PaymentConfigReview> rows = tenants.inPlatformScope(() -> reviews.list(status, a, aid, size + 1));
        String next = null;
        if (rows.size() > size) {
            StoreViews.PaymentConfigReview last = rows.get(size - 1);
            next = Base64.getUrlEncoder().withoutPadding()
                    .encodeToString((last.flaggedAt() + "|" + last.reviewId()).getBytes(StandardCharsets.US_ASCII));
        }
        return new StoreViews.PaymentConfigReviewPage(rows.stream().limit(size).toList(), next);
    }

    /** IM2 contract addition getPaymentConfigurationReview: details and five-minute evidence links. */
    @GetMapping("/payment-configuration-reviews/{reviewId}")
    StoreViews.PaymentConfigReview review(@PathVariable UUID reviewId) {
        UUID admin = principals.current().accountId();
        return tenants.inPlatformScope(() -> reviews.detail(admin, reviewId));
    }

    @PostMapping("/payment-configuration-reviews/{reviewId}/decision")
    ResponseEntity<StoreViews.PaymentConfigReview> decide(@PathVariable UUID reviewId,
                                                          @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                          @RequestBody ReviewDecision body) {
        TeleCartPrincipal admin = principals.require();
        return idempotent.execute(IdempotencyScope.ADMIN, admin.accountId(), key, "decidePaymentConfigReview:" + reviewId, body,
                StoreViews.PaymentConfigReview.class, () -> ResponseEntity.ok(tenants.inPlatformScope(
                        () -> reviews.decide(admin.accountId(), reviewId, body.decision(), body.reason()))));
    }

    /** IM2 contract addition downloadEvidenceFile: valid only for the administrator it was issued to, for five minutes. */
    @GetMapping("/evidence-files/{token}")
    ResponseEntity<byte[]> evidenceFile(@PathVariable String token) {
        UUID admin = principals.current().accountId();
        return tenants.inPlatformScope(() -> {
            StoredObjects.StoredObject o = reviews.evidence(admin, token);
            return MediaResponses.privateFile(o, objects.read(o));
        });
    }

    // ---------------------------------------------------------------- helpers

    private static StoreViews.AdminStore admin(StoreRecord s, String suspensionReason) {
        return new StoreViews.AdminStore(s.id(), s.ownerSellerId(), s.name(), s.slug(), s.status(),
                "SUSPENDED".equals(s.status()) ? suspensionReason : null, null, null, null);
    }

    private static Instant decodeInstant(String cursor) {
        if (cursor == null || cursor.isBlank()) {
            return null;
        }
        try {
            return Instant.parse(new String(Base64.getUrlDecoder().decode(cursor), StandardCharsets.US_ASCII));
        } catch (RuntimeException e) {
            throw new BusinessRuleViolation(HttpStatus.BAD_REQUEST, "MALFORMED_REQUEST", "Invalid cursor.");
        }
    }

    private static String encode(Instant instant) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(instant.toString().getBytes(StandardCharsets.US_ASCII));
    }
}
