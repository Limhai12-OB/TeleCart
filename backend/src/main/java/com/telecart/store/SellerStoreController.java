package com.telecart.store;

import com.telecart.identity.RecentAuthentication;
import com.telecart.identity.TeleCartPrincipal;
import com.telecart.identity.authorization.StoreAccess;
import com.telecart.platform.idempotency.IdempotencyScope;
import com.telecart.platform.idempotency.IdempotentCommands;
import com.telecart.platform.storage.StoredObjects;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.Versions;
import com.telecart.seller.SellerStanding;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.UUID;

/** Seller store operations (TD-019 "Stores"). Every store-scoped call goes through {@link StoreAccess}. */
@RestController
@RequestMapping("/api/v1/seller")
public class SellerStoreController {

    public record SlugChange(String slug) {
    }

    public record EvidenceView(UUID evidenceId, String contentType, long bytes, String scanStatus) {
    }

    private final StoreAccess access;
    private final RecentAuthentication principals;
    private final IdempotentCommands idempotent;
    private final StoreService stores;
    private final StoreLifecycleService lifecycle;
    private final StoreSettingsService settings;
    private final PaymentSettingsService payments;
    private final SellerStanding standing;
    private final StoredObjects objects;
    private final StoreDisclosures disclosures;
    private final PlatformPolicies platformPolicies;

    public SellerStoreController(StoreDisclosures disclosures, PlatformPolicies platformPolicies, StoreAccess access, RecentAuthentication principals, IdempotentCommands idempotent, StoreService stores,
                                 StoreLifecycleService lifecycle, StoreSettingsService settings, PaymentSettingsService payments,
                                 SellerStanding standing, StoredObjects objects) {
        this.platformPolicies = platformPolicies;
        this.access = access;
        this.principals = principals;
        this.idempotent = idempotent;
        this.stores = stores;
        this.lifecycle = lifecycle;
        this.settings = settings;
        this.payments = payments;
        this.standing = standing;
        this.objects = objects;
        this.disclosures = disclosures;
    }

    // ---------------------------------------------------------------- seller scope

    @GetMapping("/quotas")
    StoreViews.QuotaUsage quotas() {
        return new StoreViews.QuotaUsage(stores.quota(access.currentSeller()));
    }

    /** Store link check before creation or a slug change (PROMPT-014B batch C); advisory only. */
    @GetMapping("/store-slug-availability")
    StoreService.SlugAvailability slugAvailability(@RequestParam("slug") String slug) {
        return stores.slugAvailability(access.currentSeller(), slug.length() > 64 ? slug.substring(0, 64) : slug);
    }

    @GetMapping("/stores")
    StoreViews.StoreSummaryList list() {
        return new StoreViews.StoreSummaryList(stores.list(access.currentSeller()).stream()
                .map(s -> new StoreViews.StoreSummary(s.id(), s.name(), s.slug(), s.status(), s.countsTowardQuota())).toList());
    }

    @PostMapping("/stores")
    ResponseEntity<StoreViews.Store> create(@RequestHeader(value = "Idempotency-Key", required = false) String key,
                                            @RequestBody StoreService.StoreCreate body) {
        UUID seller = access.currentSeller();
        return idempotent.execute(IdempotencyScope.SELLER, seller, key, "createStore", body, StoreViews.Store.class,
                () -> {
                    StoreViews.Store store = stores.view(stores.create(seller, body));
                    return ResponseEntity.status(HttpStatus.CREATED).eTag(Versions.etag(store.version())).body(store);
                });
    }

    // ---------------------------------------------------------------- store profile

    @GetMapping("/stores/{storeId}")
    ResponseEntity<StoreViews.Store> get(@PathVariable UUID storeId) {
        StoreViews.Store store = access.inOwnedStore(storeId, () -> stores.view(stores.get(storeId)));
        return ResponseEntity.ok().eTag(Versions.etag(store.version())).body(store);
    }

    @PatchMapping("/stores/{storeId}")
    ResponseEntity<StoreViews.Store> update(@PathVariable UUID storeId, @RequestHeader(value = "If-Match", required = false) String ifMatch,
                                            @RequestBody StoreService.ProfileUpdate body) {
        long version = Versions.ifMatch(ifMatch, true);
        UUID seller = access.currentSeller();
        StoreViews.Store store = access.inOwnedStore(storeId, () -> stores.view(stores.updateProfile(seller, storeId, version, body)));
        return ResponseEntity.ok().eTag(Versions.etag(store.version())).body(store);
    }

    @PutMapping("/stores/{storeId}/slug")
    StoreViews.Store changeSlug(@PathVariable UUID storeId, @RequestBody SlugChange body) {
        UUID seller = access.currentSeller();
        return access.inOwnedStore(storeId, () -> stores.view(stores.changeSlug(seller, storeId, body.slug())));
    }

    @PostMapping(path = "/stores/{storeId}/branding-images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    ResponseEntity<StoreViews.MediaAsset> branding(@PathVariable UUID storeId, @RequestParam("kind") String kind,
                                                   @RequestParam("file") MultipartFile file) {
        UUID seller = access.currentSeller();
        byte[] data = bytes(file);
        StoredObjects.StoredObject o = access.inOwnedStore(storeId, () -> stores.uploadBranding(seller, storeId, kind, data));
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new StoreViews.MediaAsset(o.id(), StoreService.sellerMediaUrl(storeId, o.id()), o.width(), o.height()));
    }

    /** Media of the seller's own store (branding, KHQR image, own evidence). Never served from a public path. */
    @GetMapping("/stores/{storeId}/media/{mediaId}")
    ResponseEntity<byte[]> media(@PathVariable UUID storeId, @PathVariable UUID mediaId) {
        return access.inOwnedStore(storeId, () -> {
            StoredObjects.StoredObject o = objects.find(mediaId).filter(x -> storeId.equals(x.storeId()))
                    .orElseThrow(StoreService::notFound);
            return MediaResponses.privateFile(o, objects.read(o));
        });
    }

    // ---------------------------------------------------------------- publication and lifecycle

    @GetMapping("/stores/{storeId}/publication-checklist")
    StoreViews.PublicationChecklist checklist(@PathVariable UUID storeId) {
        return access.inOwnedStore(storeId, () -> lifecycle.checklist(stores.get(storeId)));
    }

    @PostMapping("/stores/{storeId}/publication")
    StoreViews.Store publish(@PathVariable UUID storeId) {
        UUID seller = access.currentSeller();
        return access.inOwnedStore(storeId, () -> stores.view(lifecycle.publish(seller, storeId)));
    }

    @PostMapping("/stores/{storeId}/pause")
    StoreViews.Store pause(@PathVariable UUID storeId, @RequestBody StoreViews.ReasonRequest body) {
        UUID seller = access.currentSeller();
        return access.inOwnedStore(storeId, () -> stores.view(lifecycle.pause(seller, storeId, body)));
    }

    @PostMapping("/stores/{storeId}/resumption")
    StoreViews.Store resume(@PathVariable UUID storeId) {
        UUID seller = access.currentSeller();
        return access.inOwnedStore(storeId, () -> stores.view(lifecycle.resume(seller, storeId)));
    }

    /**
     * listClosureObligations: no order, payment, return, refund or dispute records exist before
     * IM5, so the counts are zero; the item shows that the obligations check itself is not
     * available yet, which is why finalization fails closed.
     */
    @GetMapping("/stores/{storeId}/closure-obligations")
    StoreViews.ClosureObligations closureObligations(@PathVariable UUID storeId) {
        return access.inOwnedStore(storeId, () -> {
            stores.get(storeId);
            return new StoreViews.ClosureObligations(0, 0, 0, 0, 0,
                    java.util.List.of(new StoreViews.ChecklistItem("OBLIGATIONS_VERIFIABLE", false, "IM5")));
        });
    }

    @PostMapping("/stores/{storeId}/closure")
    ResponseEntity<StoreViews.Store> requestClosure(@PathVariable UUID storeId,
                                                    @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                    @RequestBody StoreViews.ClosureConfirmation body) {
        TeleCartPrincipal p = principals.require();
        return idempotent.execute(IdempotencyScope.SELLER, p.accountId(), key, "requestStoreClosure:" + storeId, body, StoreViews.Store.class,
                () -> ResponseEntity.ok(access.inOwnedStore(storeId,
                        () -> stores.view(lifecycle.requestClosure(p.accountId(), storeId, p.recentAuthenticationAt(), body)))));
    }

    @PostMapping("/stores/{storeId}/closure/finalization")
    ResponseEntity<StoreViews.Store> finalizeClosure(@PathVariable UUID storeId,
                                                     @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                     @RequestBody StoreViews.ClosureConfirmation body) {
        TeleCartPrincipal p = principals.require();
        return idempotent.execute(IdempotencyScope.SELLER, p.accountId(), key, "finalizeStoreClosure:" + storeId, body, StoreViews.Store.class,
                () -> ResponseEntity.ok(access.inOwnedStore(storeId,
                        () -> stores.view(lifecycle.finalizeClosure(p.accountId(), storeId, p.recentAuthenticationAt(), body)))));
    }

    @PostMapping("/stores/{storeId}/closure/cancellation")
    StoreViews.Store cancelClosure(@PathVariable UUID storeId) {
        UUID seller = access.currentSeller();
        return access.inOwnedStore(storeId, () -> stores.view(lifecycle.cancelClosure(seller, storeId)));
    }

    // ---------------------------------------------------------------- disclosures (RD-K04)

    @GetMapping("/stores/{storeId}/disclosures")
    ResponseEntity<StoreDisclosures.View> disclosures(@PathVariable UUID storeId) {
        StoreDisclosures.View view = access.inOwnedStore(storeId, () -> disclosures.view(stores.get(storeId)));
        return ResponseEntity.ok().eTag(Versions.etag(view.version())).body(view);
    }

    @PutMapping("/stores/{storeId}/disclosures")
    ResponseEntity<StoreDisclosures.View> saveDisclosures(@PathVariable UUID storeId,
                                                          @RequestHeader(value = "If-Match", required = false) String ifMatch,
                                                          @RequestBody StoreDisclosures.Update body) {
        long version = Versions.ifMatch(ifMatch, true);
        UUID seller = access.currentSeller();
        StoreDisclosures.View view = access.inOwnedStore(storeId,
                () -> disclosures.save(seller, stores.lockMutable(storeId), version, body));
        return ResponseEntity.ok().eTag(Versions.etag(view.version())).body(view);
    }

    // ---------------------------------------------------------------- platform policies (RD-O01)

    @GetMapping("/stores/{storeId}/platform-policies")
    PlatformPolicies.SellerView platformPolicies(@PathVariable UUID storeId) {
        return access.inOwnedStore(storeId, () -> platformPolicies.view(storeId));
    }

    @PostMapping("/stores/{storeId}/platform-policies/acknowledgment")
    PlatformPolicies.SellerView acknowledgePlatformPolicies(@PathVariable UUID storeId, @RequestBody PlatformPolicies.Acknowledgment body) {
        UUID seller = access.currentSeller();
        return access.inOwnedStore(storeId, () -> {
            stores.lockMutable(storeId);
            return platformPolicies.acknowledge(seller, storeId, body);
        });
    }

    // ---------------------------------------------------------------- policies

    @GetMapping("/stores/{storeId}/policies")
    StoreViews.PolicyVersionList policies(@PathVariable UUID storeId) {
        return access.inOwnedStore(storeId, () -> settings.policies(storeId));
    }

    @PostMapping("/stores/{storeId}/policies")
    ResponseEntity<StoreViews.PolicyVersion> publishPolicy(@PathVariable UUID storeId,
                                                           @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                           @RequestBody StoreViews.PolicyVersionCreate body) {
        UUID seller = access.currentSeller();
        return idempotent.execute(IdempotencyScope.SELLER, seller, key, "publishStorePolicyVersion:" + storeId, body,
                StoreViews.PolicyVersion.class, () -> ResponseEntity.ok(access.inOwnedStore(storeId, () -> {
                    stores.lockMutable(storeId);
                    return settings.publishPolicy(seller, storeId, body);
                })));
    }

    // ---------------------------------------------------------------- fulfillment

    @GetMapping("/stores/{storeId}/fulfillment-settings")
    ResponseEntity<StoreViews.FulfillmentSettings> fulfillment(@PathVariable UUID storeId) {
        StoreViews.FulfillmentSettings f = access.inOwnedStore(storeId, () -> settings.settings(storeId));
        return ResponseEntity.ok().eTag(Versions.etag(f.version())).body(f);
    }

    @PutMapping("/stores/{storeId}/fulfillment-settings")
    ResponseEntity<StoreViews.FulfillmentSettings> updateFulfillment(@PathVariable UUID storeId,
                                                                     @RequestHeader(value = "If-Match", required = false) String ifMatch,
                                                                     @RequestBody StoreViews.FulfillmentSettings body) {
        long version = Versions.ifMatch(ifMatch, true);
        UUID seller = access.currentSeller();
        StoreViews.FulfillmentSettings f = access.inOwnedStore(storeId,
                () -> settings.update(seller, stores.lockMutable(storeId), version, body));
        return ResponseEntity.ok().eTag(Versions.etag(f.version())).body(f);
    }

    // ---------------------------------------------------------------- payment settings

    @GetMapping("/stores/{storeId}/payment-settings")
    StoreViews.PaymentSettings payments(@PathVariable UUID storeId) {
        return access.inOwnedStore(storeId, () -> payments.settings(storeId));
    }

    @PutMapping("/stores/{storeId}/payment-settings/methods/{method}")
    StoreViews.PaymentSettings updatePayment(@PathVariable UUID storeId, @PathVariable String method,
                                             @RequestHeader(value = "If-Match", required = false) String ifMatch,
                                             @RequestBody StoreViews.PaymentMethodUpdate body) {
        long version = Versions.ifMatch(ifMatch, true);
        TeleCartPrincipal p = principals.require();
        requireActive(p.accountId());
        return access.inOwnedStore(storeId, () -> {
            stores.lockMutable(storeId);
            return payments.update(p.accountId(), p.sessionId(), storeId, method, version, body);
        });
    }

    /** uploadKhqrImage: KHQR image stored privately for review and later display. */
    @PostMapping(path = "/stores/{storeId}/payment-settings/khqr-images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    ResponseEntity<StoreViews.MediaAsset> khqr(@PathVariable UUID storeId, @RequestParam("file") MultipartFile file) {
        TeleCartPrincipal p = principals.require();
        requireActive(p.accountId());
        byte[] data = bytes(file);
        StoredObjects.StoredObject o = access.inOwnedStore(storeId, () -> {
            stores.lockMutable(storeId);
            return payments.uploadKhqr(p.accountId(), storeId, data);
        });
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new StoreViews.MediaAsset(o.id(), StoreService.sellerMediaUrl(storeId, o.id()), o.width(), o.height()));
    }

    /** IM2 contract addition uploadPaymentOwnershipEvidence (TOD-07 manual review). */
    @PostMapping(path = "/stores/{storeId}/payment-settings/methods/{method}/ownership-evidence",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    ResponseEntity<EvidenceView> evidence(@PathVariable UUID storeId, @PathVariable String method, @RequestParam("file") MultipartFile file) {
        TeleCartPrincipal p = principals.require();
        byte[] data = bytes(file);
        StoredObjects.StoredObject o = access.inOwnedStore(storeId, () -> payments.uploadEvidence(p.accountId(), storeId, method, data));
        return ResponseEntity.status(HttpStatus.CREATED).body(new EvidenceView(o.id(), o.contentType(), o.bytes(), o.scanStatus()));
    }

    private void requireActive(UUID sellerId) {
        if (!"ACTIVE".equals(standing.restriction(sellerId))) {
            throw new BusinessRuleViolation(HttpStatus.FORBIDDEN, "SELLER_RESTRICTED", "Your account is restricted. Contact TeleCart support.");
        }
    }

    static byte[] bytes(MultipartFile file) {
        try {
            return file.getBytes();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
