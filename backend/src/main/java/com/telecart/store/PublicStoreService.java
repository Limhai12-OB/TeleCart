package com.telecart.store;

import com.telecart.platform.storage.StoredObjects;
import com.telecart.platform.tenant.TenantTransactions;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.util.Optional;
import java.util.UUID;

/**
 * Anonymous storefront reads (FR-SHOP-001, FR-SHOP-016, FR-STORE-020). A slug is resolved by a
 * narrow database function that only knows readable stores; all further reads run in that store's
 * tenant context. Draft, suspended, closing and closed stores are not found.
 */
@Service
public class PublicStoreService {

    public static final String ATTRIBUTION = "Powered by TeleCart";

    public record Resolved(UUID storeId, String canonicalSlug, boolean redirected) {
    }

    private final JdbcClient jdbc;
    private final TenantTransactions tenants;
    private final StoreRepository stores;
    private final StoreSettingsService settings;
    private final StoredObjects objects;
    private final JsonMapper json;
    private final StoreCheckoutTerms checkoutTerms;

    public PublicStoreService(JdbcClient jdbc, TenantTransactions tenants, StoreRepository stores, StoreSettingsService settings,
                              StoredObjects objects, JsonMapper json, StoreCheckoutTerms checkoutTerms) {
        this.jdbc = jdbc;
        this.tenants = tenants;
        this.stores = stores;
        this.settings = settings;
        this.objects = objects;
        this.json = json;
        this.checkoutTerms = checkoutTerms;
    }

    public Optional<Resolved> resolve(String slug) {
        if (slug == null || !slug.matches("^[a-z0-9-]{3,32}$")) {
            return Optional.empty();
        }
        return jdbc.sql("SELECT store_id, canonical_slug, redirected FROM resolve_public_store(:slug)").param("slug", slug)
                .query((rs, n) -> new Resolved(rs.getObject(1, UUID.class), rs.getString(2), rs.getBoolean(3))).optional();
    }

    /**
     * A readable store (Published or Paused) for storefront catalog and cart operations (PROMPT-015).
     * A retired slug resolves to its store as well; anything else is not found.
     */
    public record Shop(UUID storeId, String slug, String status, String currency) {
        public boolean acceptsOrders() {
            return "PUBLISHED".equals(status);
        }
    }

    public Optional<Shop> shop(String slug) {
        return resolve(slug).flatMap(r -> tenants.inTenant(r.storeId(), () -> stores.find(r.storeId())
                .filter(s -> "PUBLISHED".equals(s.status()) || "PAUSED".equals(s.status()))
                .map(s -> new Shop(s.id(), s.slug(), s.status(), s.primaryCurrency()))));
    }

    public Optional<StoreViews.PublicStore> store(String slug, String language) {
        return resolve(slug).filter(r -> !r.redirected()).flatMap(r -> tenants.inTenant(r.storeId(), () -> stores.find(r.storeId())
                .filter(s -> "PUBLISHED".equals(s.status()) || "PAUSED".equals(s.status()))
                .map(s -> {
                    StoreViews.LocalizedText description = s.descriptionJson() == null ? null
                            : json.readValue(s.descriptionJson(), StoreViews.LocalizedText.class);
                    boolean paused = "PAUSED".equals(s.status());
                    // PROMPT-016A: a Published store takes order requests when its checkout terms allow them.
                    boolean accepting = checkoutTerms.terms(s.id()).map(t -> t.refusal().isEmpty()).orElse(false);
                    return new StoreViews.PublicStore(s.id(), s.slug(), s.slug(), s.name(), description == null ? null : description.pick(language),
                            s.logoObjectId() == null ? null : StoreService.publicMediaUrl(s.logoObjectId()),
                            s.bannerObjectId() == null ? null : StoreService.publicMediaUrl(s.bannerObjectId()), s.themeColor(), s.status(),
                            accepting, s.primaryCurrency(), ATTRIBUTION, paused ? "STORE_PAUSED" : accepting ? null : "ORDERING_NOT_AVAILABLE");
                })));
    }

    public Optional<StoreViews.PublicStorePolicies> policies(String slug) {
        return resolve(slug).filter(r -> !r.redirected()).flatMap(r -> tenants.inTenant(r.storeId(), () -> {
            Optional<StoreViews.PolicyVersion> policy = settings.currentPolicy(r.storeId());
            StoreRecord s = stores.find(r.storeId()).orElseThrow();
            if (policy.isEmpty()) {
                return Optional.<StoreViews.PublicStorePolicies>empty();
            }
            StoreViews.PolicyVersion p = policy.get();
            StoreViews.StoreContact contact = s.contactJson() == null ? new StoreViews.StoreContact(null, null, null)
                    : json.readValue(s.contactJson(), StoreViews.StoreContact.class);
            Optional<StoreSettingsService.Fulfillment> f = settings.fulfillment(r.storeId());
            // RD-O04: delivery fees are confirmed per order, so legacy zone fees are no longer shown to customers.
            StoreViews.PublicFulfillment methods = new StoreViews.PublicFulfillment(f.map(StoreSettingsService.Fulfillment::pickup).orElse(false),
                    f.map(StoreSettingsService.Fulfillment::byApp).orElse(false), f.map(StoreSettingsService.Fulfillment::byStore).orElse(false));
            return Optional.of(new StoreViews.PublicStorePolicies(p.policyVersionId(), p.returnWindowDays(), p.returnConditions(),
                    p.deliveryFeeRefundTreatment(), p.disclosures(), contact, null,
                    f.filter(StoreSettingsService.Fulfillment::pickup).map(settings::pickup).orElse(null), p.policyModel(),
                    p.returnPreference(), methods));
        }));
    }

    /** Public media of a readable store, or empty. */
    public Optional<Media> media(UUID mediaId) {
        UUID storeId = jdbc.sql("SELECT resolve_public_media(:id)").param("id", mediaId).query(UUID.class).optional().orElse(null);
        if (storeId == null) {
            return Optional.empty();
        }
        return tenants.inTenant(storeId, () -> objects.find(mediaId).map(o -> new Media(o, objects.read(o))));
    }

    public record Media(StoredObjects.StoredObject object, byte[] bytes) {
    }
}
