package com.telecart.store;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.identity.throttle.ThrottleService;
import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.storage.BucketClass;
import com.telecart.platform.storage.StoredObjects;
import com.telecart.platform.storage.UploadPolicy;
import com.telecart.platform.tenant.TenantTransactions;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.FieldValidationException;
import com.telecart.platform.web.Versions;
import com.telecart.seller.SellerStanding;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Store creation and profile (FR-STORE-001 to FR-STORE-008, FR-STORE-020). Callers pass the
 * seller from the session; store-scoped methods run inside {@code StoreAccess.inOwnedStore}.
 */
@Service
public class StoreService {

    static final Duration SLUG_REDIRECT = Duration.ofDays(90);
    static final Set<String> MUTABLE = Set.of("DRAFT", "PUBLISHED", "PAUSED", "SUSPENDED", "CLOSING");

    public record StoreCreate(String name, String slug, String primaryCurrency, String defaultLanguage) {
    }

    public record ProfileUpdate(String name, StoreViews.LocalizedText description, StoreViews.StoreContact contact, String themeColor) {
    }

    private final StoreRepository stores;
    private final StoreQuota quota;
    private final TenantTransactions tenants;
    private final SellerStanding standing;
    private final StoredObjects objects;
    private final ThrottleService throttle;
    private final AuditRecorder audit;
    private final IdGenerator ids;
    private final Clock clock;
    private final JsonMapper json;
    private final String botUsername;

    public StoreService(StoreRepository stores, StoreQuota quota, TenantTransactions tenants, SellerStanding standing,
                        StoredObjects objects, ThrottleService throttle, AuditRecorder audit, IdGenerator ids, Clock clock, JsonMapper json,
                        @Value("${telecart.store.customer-bot-username:}") String botUsername) {
        this.stores = stores;
        this.quota = quota;
        this.tenants = tenants;
        this.standing = standing;
        this.objects = objects;
        this.throttle = throttle;
        this.audit = audit;
        this.ids = ids;
        this.clock = clock;
        this.json = json;
        this.botUsername = botUsername;
    }

    // ---------------------------------------------------------------- seller scope

    public StoreViews.QuotaCounter quota(UUID sellerId) {
        StoreQuota.Quota q = tenants.inSellerScope(sellerId, () -> quota.quota(sellerId));
        return new StoreViews.QuotaCounter(q.counted(), q.limit(), q.overrideApplied());
    }

    public List<StoreRecord> list(UUID sellerId) {
        return tenants.inSellerScope(sellerId, () -> stores.byOwner(sellerId));
    }

    /** Answer of the store link check (PROMPT-014B batch C). reason: SLUG_INVALID, SLUG_RESERVED or SLUG_UNAVAILABLE. */
    public record SlugAvailability(String slug, boolean available, String reason) {
    }

    /**
     * Whether a store link name can be used now, with the same rules as creation (FR-STORE-004). Any
     * slug ever used (current or retired) stays unavailable, like the unique constraint. The answer is
     * advisory: creation and slug changes still decide. Counted per seller (store-slug-check).
     */
    public SlugAvailability slugAvailability(UUID sellerId, String requested) {
        throttle.consume("store-slug-check", sellerId.toString());
        String slug;
        try {
            slug = StoreSlugs.normalize(requested);
        } catch (FieldValidationException e) {
            return new SlugAvailability(null, false, e.code());
        }
        boolean used = tenants.inPlatformScope(() -> stores.jdbc()
                .sql("SELECT EXISTS (SELECT 1 FROM store_slug_history WHERE slug = :slug)").param("slug", slug)
                .query(Boolean.class).single());
        return new SlugAvailability(slug, !used, used ? "SLUG_UNAVAILABLE" : null);
    }

    public StoreRecord create(UUID sellerId, StoreCreate request) {
        if (!"ACTIVE".equals(standing.restriction(sellerId))) {
            throw new BusinessRuleViolation(HttpStatus.FORBIDDEN, "SELLER_RESTRICTED",
                    "Your account is restricted, so you cannot create stores. Contact TeleCart support.");
        }
        String name = validName(request.name());
        String slug = StoreSlugs.normalize(request.slug());
        String currency = request.primaryCurrency();
        if (!"USD".equals(currency) && !"KHR".equals(currency)) {
            throw new FieldValidationException("primaryCurrency", "VALIDATION_FAILED", "Choose USD or KHR.");
        }
        String language = request.defaultLanguage() == null ? "km" : request.defaultLanguage();
        if (!"km".equals(language) && !"en".equals(language)) {
            throw new FieldValidationException("defaultLanguage", "VALIDATION_FAILED", "Choose Khmer or English.");
        }
        try {
            return tenants.inSellerScope(sellerId, () -> {
                // Serializes creations of one seller so concurrent requests cannot exceed the quota.
                stores.jdbc().sql("SELECT pg_advisory_xact_lock(hashtextextended('store-quota:' || :s, 0))")
                        .param("s", sellerId.toString()).query().listOfRows();
                StoreQuota.Quota q = quota.quota(sellerId);
                if (q.counted() >= q.limit()) {
                    throw new BusinessRuleViolation(HttpStatus.CONFLICT, "QUOTA_EXCEEDED",
                            "You have reached your limit of " + q.limit() + " stores. Close a store or contact TeleCart support.");
                }
                UUID id = ids.newId();
                Instant now = clock.instant();
                stores.jdbc().sql("""
                        INSERT INTO store (id, owner_seller_id, name, slug, status, primary_currency, default_language, created_at)
                        VALUES (:id, :s, :name, :slug, 'DRAFT', :cur, :lang, :now)
                        """).param("id", id).param("s", sellerId).param("name", name).param("slug", slug).param("cur", currency)
                        .param("lang", language).param("now", Timestamp.from(now)).update();
                tenants.bindCreatedStore(id);
                stores.jdbc().sql("INSERT INTO store_slug_history (id, store_id, slug, active_from) VALUES (:id, :store, :slug, :now)")
                        .param("id", ids.newId()).param("store", id).param("slug", slug).param("now", Timestamp.from(now)).update();
                stores.jdbc().sql("INSERT INTO store_lifecycle_event (id, store_id, from_status, to_status, actor_type, actor_id, occurred_at) "
                                + "VALUES (:id, :store, NULL, 'DRAFT', 'SELLER', :s, :now)")
                        .param("id", ids.newId()).param("store", id).param("s", sellerId).param("now", Timestamp.from(now)).update();
                audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, id, "store.created", "store", id.toString(),
                        AuditEntry.Outcome.SUCCESS, null, Map.of("slug", slug, "currency", currency)));
                return stores.find(id).orElseThrow();
            });
        } catch (DataIntegrityViolationException e) {
            throw slugUnavailable();
        }
    }

    // ---------------------------------------------------------------- store scope (inside StoreAccess)

    public StoreRecord get(UUID storeId) {
        return stores.find(storeId).orElseThrow(StoreService::notFound);
    }

    public StoreRecord updateProfile(UUID sellerId, UUID storeId, long expectedVersion, ProfileUpdate update) {
        StoreRecord store = lockMutable(storeId);
        if (store.version() != expectedVersion) {
            throw Versions.conflict();
        }
        String name = update.name() == null ? store.name() : validName(update.name());
        String description = update.description() == null ? store.descriptionJson() : json.writeValueAsString(validDescription(update.description()));
        String contact = update.contact() == null ? store.contactJson() : json.writeValueAsString(validContact(update.contact()));
        String color = update.themeColor() == null ? store.themeColor() : validColor(update.themeColor());
        stores.jdbc().sql("""
                UPDATE store SET name = :name, description = CAST(:d AS jsonb), contact = CAST(:c AS jsonb), theme_color = :color,
                       version = version + 1 WHERE id = :id AND version = :v
                """).param("name", name).param("d", description).param("c", contact).param("color", color)
                .param("id", storeId).param("v", expectedVersion).update();
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, storeId, "store.profile_updated", "store", storeId.toString(),
                AuditEntry.Outcome.SUCCESS, null, Map.of("fields", changedFields(update))));
        return get(storeId);
    }

    public StoreRecord changeSlug(UUID sellerId, UUID storeId, String requested) {
        String slug = StoreSlugs.normalize(requested);
        StoreRecord store = lockMutable(storeId);
        if (store.slug().equals(slug)) {
            return store;
        }
        Instant now = clock.instant();
        try {
            stores.jdbc().sql("UPDATE store_slug_history SET retired_at = :now, redirect_until = :until WHERE store_id = :id AND retired_at IS NULL")
                    .param("now", Timestamp.from(now)).param("until", Timestamp.from(now.plus(SLUG_REDIRECT))).param("id", storeId).update();
            stores.jdbc().sql("INSERT INTO store_slug_history (id, store_id, slug, active_from) VALUES (:hid, :id, :slug, :now)")
                    .param("hid", ids.newId()).param("id", storeId).param("slug", slug).param("now", Timestamp.from(now)).update();
            stores.jdbc().sql("UPDATE store SET slug = :slug, version = version + 1 WHERE id = :id").param("slug", slug).param("id", storeId)
                    .update();
        } catch (DataIntegrityViolationException e) {
            throw slugUnavailable();
        }
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, storeId, "store.slug_changed", "store", storeId.toString(),
                AuditEntry.Outcome.SUCCESS, null, Map.of("from", store.slug(), "to", slug)));
        return get(storeId);
    }

    public StoredObjects.StoredObject uploadBranding(UUID sellerId, UUID storeId, String kind, byte[] data) {
        if (!"LOGO".equals(kind) && !"BANNER".equals(kind)) {
            throw new FieldValidationException("kind", "VALIDATION_FAILED", "Choose LOGO or BANNER.");
        }
        throttle.consume("store-upload", sellerId.toString());
        StoreRecord store = lockMutable(storeId);
        StoredObjects.StoredObject object = objects.store(storeId, BucketClass.PUBLIC_MEDIA, data, UploadPolicy.BRANDING, "file",
                "STORE_" + kind, storeId);
        objects.attach(object.id());
        UUID previous = "LOGO".equals(kind) ? store.logoObjectId() : store.bannerObjectId();
        stores.jdbc().sql("UPDATE store SET " + ("LOGO".equals(kind) ? "logo_object_id" : "banner_object_id")
                + " = :o, version = version + 1 WHERE id = :id").param("o", object.id()).param("id", storeId).update();
        if (previous != null) {
            objects.delete(previous);
        }
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, storeId, "store.branding_uploaded", "store", storeId.toString(),
                AuditEntry.Outcome.SUCCESS, null, Map.of("kind", kind, "bytes", object.bytes())));
        return object;
    }

    // ---------------------------------------------------------------- views

    StoreViews.Store view(StoreRecord s) {
        return new StoreViews.Store(s.id(), s.name(), s.slug(), s.status(), s.primaryCurrency(), s.defaultLanguage(),
                s.descriptionJson() == null ? null : json.readValue(s.descriptionJson(), StoreViews.LocalizedText.class),
                s.contactJson() == null ? null : json.readValue(s.contactJson(), StoreViews.StoreContact.class), s.themeColor(),
                s.logoObjectId() == null ? null : sellerMediaUrl(s.id(), s.logoObjectId()),
                s.bannerObjectId() == null ? null : sellerMediaUrl(s.id(), s.bannerObjectId()), telegramLink(s.slug()), s.version());
    }

    String telegramLink(String slug) {
        return botUsername == null || botUsername.isBlank() ? null : "https://t.me/" + botUsername + "?startapp=" + slug;
    }

    public static String sellerMediaUrl(UUID storeId, UUID mediaId) {
        return "/api/v1/seller/stores/" + storeId + "/media/" + mediaId;
    }

    public static String publicMediaUrl(UUID mediaId) {
        return "/api/v1/public/media/" + mediaId;
    }

    // ---------------------------------------------------------------- helpers

    /** Refuses changes to the catalog and inventory of a closed store (call inside the store's tenant context). */
    public void requireMutable(UUID storeId) {
        StoreRecord store = stores.find(storeId).orElseThrow(StoreService::notFound);
        if (!MUTABLE.contains(store.status())) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION", "This store is closed and can no longer be changed.");
        }
    }

    StoreRecord lockMutable(UUID storeId) {
        StoreRecord store = stores.lock(storeId).orElseThrow(StoreService::notFound);
        if (!MUTABLE.contains(store.status())) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION", "This store is closed and can no longer be changed.");
        }
        return store;
    }

    static BusinessRuleViolation notFound() {
        return new BusinessRuleViolation(HttpStatus.NOT_FOUND, "NOT_FOUND", "The requested resource was not found.");
    }

    private static BusinessRuleViolation slugUnavailable() {
        return new BusinessRuleViolation(HttpStatus.CONFLICT, "SLUG_UNAVAILABLE", "This link name is not available. Choose another one.");
    }

    static String validName(String raw) {
        String name = raw == null ? "" : raw.strip().replaceAll("\\s+", " ");
        if (name.isEmpty() || name.length() > 80 || name.chars().anyMatch(Character::isISOControl)) {
            throw new FieldValidationException("name", "VALIDATION_FAILED", "Enter a store name of 1–80 characters.");
        }
        return name;
    }

    private static StoreViews.LocalizedText validDescription(StoreViews.LocalizedText d) {
        if (length(d.km()) > 500 || length(d.en()) > 500) {
            throw new FieldValidationException("description", "VALIDATION_FAILED", "Keep each description under 500 characters.");
        }
        return new StoreViews.LocalizedText(blankToNull(d.km()), blankToNull(d.en()));
    }

    static StoreViews.StoreContact validContact(StoreViews.StoreContact c) {
        String tg = blankToNull(c.telegramUsername());
        if (tg != null) {
            tg = tg.startsWith("@") ? tg.substring(1) : tg;
            if (!tg.matches("^[A-Za-z][A-Za-z0-9_]{4,31}$")) {
                throw new FieldValidationException("contact.telegramUsername", "VALIDATION_FAILED",
                        "Enter a Telegram username of 5–32 letters, digits or underscores.");
            }
        }
        String phone = blankToNull(c.phone());
        if (phone != null) {
            phone = phone.replaceAll("[\\s().-]", "");
            if (!phone.matches("^(\\+[1-9][0-9]{7,14}|0[1-9][0-9]{7,8})$")) {
                throw new FieldValidationException("contact.phone", "VALIDATION_FAILED", "Enter a valid phone number.");
            }
        }
        String address = blankToNull(c.address());
        if (length(address) > 500) {
            throw new FieldValidationException("contact.address", "VALIDATION_FAILED", "Keep the address under 500 characters.");
        }
        return new StoreViews.StoreContact(tg, phone, address);
    }

    private static String validColor(String color) {
        if (color.isBlank()) {
            return null;
        }
        if (!color.matches("^#[0-9A-Fa-f]{6}$")) {
            throw new FieldValidationException("themeColor", "VALIDATION_FAILED", "Use a colour like #1A73E8.");
        }
        return color.toUpperCase(java.util.Locale.ROOT);
    }

    private static List<String> changedFields(ProfileUpdate u) {
        java.util.ArrayList<String> fields = new java.util.ArrayList<>();
        if (u.name() != null) fields.add("name");
        if (u.description() != null) fields.add("description");
        if (u.contact() != null) fields.add("contact");
        if (u.themeColor() != null) fields.add("themeColor");
        return fields;
    }

    static String blankToNull(String v) {
        return v == null || v.isBlank() ? null : v.strip();
    }

    static int length(String v) {
        return v == null ? 0 : v.length();
    }
}
