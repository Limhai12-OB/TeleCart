package com.telecart.store;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.platform.config.PlatformSettings;
import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.web.FieldValidationException;
import com.telecart.platform.web.Versions;
import com.telecart.seller.BusinessProfiles;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Store disclosures (RD-K04, FR-STORE-009, simplified by RD-O01). One structure per store that reuses
 * existing data (store contact, fulfillment, payment methods and currency, return preference, seller
 * profile) and adds only what is seller-specific: the public seller name and the registration opt-in.
 * The privacy notice and terms are platform-managed and acknowledged per store ({@link PlatformPolicies});
 * texts sellers wrote before PROMPT-014B.1 stay stored and are kept unless a request replaces them.
 * Completeness is computed here; legal approval is a separate platform gate
 * ({@code legal.disclosures_approved}) that no seller action can set (OI-019).
 */
@Service
public class StoreDisclosures {

    public static final String LEGAL_GATE = "legal.disclosures_approved";

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Section(String code, String state, String blockedBy) {
    }

    public record Update(String publicSellerName, StoreViews.LocalizedText privacyNotice, StoreViews.LocalizedText terms,
                         Boolean showRegistration) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record View(String publicSellerName, StoreViews.LocalizedText privacyNotice, StoreViews.LocalizedText terms,
                       boolean showRegistration, List<Section> sections, boolean complete, String legalStatus, Instant updatedAt,
                       long version) {
    }

    record Stored(String publicSellerName, String privacyJson, String termsJson, boolean showRegistration, Instant updatedAt, long version) {
    }

    private final JdbcClient jdbc;
    private final StoreSettingsService settings;
    private final PaymentSettingsService payments;
    private final BusinessProfiles profiles;
    private final PlatformSettings platform;
    private final PlatformPolicies platformPolicies;
    private final AuditRecorder audit;
    private final IdGenerator ids;
    private final Clock clock;
    private final JsonMapper json;

    public StoreDisclosures(JdbcClient jdbc, StoreSettingsService settings, PaymentSettingsService payments, BusinessProfiles profiles,
                            PlatformSettings platform, PlatformPolicies platformPolicies, AuditRecorder audit, IdGenerator ids, Clock clock, JsonMapper json) {
        this.jdbc = jdbc;
        this.settings = settings;
        this.payments = payments;
        this.profiles = profiles;
        this.platform = platform;
        this.platformPolicies = platformPolicies;
        this.audit = audit;
        this.ids = ids;
        this.clock = clock;
        this.json = json;
    }

    /**
     * Legal approval of disclosures (platform-wide gate, OI-019). Never true while synthetic platform policy text is in
     * force (RD-O01): test content cannot stand in for reviewed legal content, whatever the gate says.
     */
    public boolean legallyApproved() {
        return platform.flag(LEGAL_GATE) && !platformPolicies.testContentInForce();
    }

    public View view(StoreRecord store) {
        Optional<Stored> stored = load(store.id());
        List<Section> sections = sections(store, stored);
        boolean complete = sections.stream().allMatch(s -> !"INCOMPLETE".equals(s.state()));
        String legal = !complete ? "INCOMPLETE" : legallyApproved() ? "APPROVED" : "PENDING_LEGAL_APPROVAL";
        return stored.map(d -> new View(d.publicSellerName(), text(d.privacyJson()), text(d.termsJson()), d.showRegistration(), sections,
                        complete, legal, d.updatedAt(), d.version()))
                .orElse(new View(null, null, null, false, sections, complete, legal, null, 0));
    }

    public boolean complete(StoreRecord store) {
        return sections(store, load(store.id())).stream().noneMatch(s -> "INCOMPLETE".equals(s.state()));
    }

    public View save(UUID sellerId, StoreRecord store, long expectedVersion, Update u) {
        String name = u.publicSellerName() == null || u.publicSellerName().isBlank() ? null : u.publicSellerName().strip();
        if (name != null && (name.length() > 160 || name.chars().anyMatch(Character::isISOControl))) {
            throw new FieldValidationException("publicSellerName", "VALIDATION_FAILED", "Use at most 160 characters.");
        }
        checkLength(u.privacyNotice(), "privacyNotice");
        checkLength(u.terms(), "terms");
        Optional<Long> current = jdbc.sql("SELECT version FROM store_disclosure WHERE store_id = :s FOR UPDATE").param("s", store.id())
                .query(Long.class).optional();
        if (current.orElse(0L) != expectedVersion) {
            throw Versions.conflict();
        }
        Instant now = clock.instant();
        // Legacy seller-written texts (RD-O01): left out of a request, they are kept as stored; an empty value clears them.
        Optional<Stored> before = load(store.id());
        String privacy = u.privacyNotice() == null ? before.map(Stored::privacyJson).orElse(null)
                : u.privacyNotice().isBlank() ? null : json.writeValueAsString(u.privacyNotice());
        String terms = u.terms() == null ? before.map(Stored::termsJson).orElse(null)
                : u.terms().isBlank() ? null : json.writeValueAsString(u.terms());
        boolean showRegistration = Boolean.TRUE.equals(u.showRegistration());
        if (current.isEmpty()) {
            jdbc.sql("""
                    INSERT INTO store_disclosure (store_id, public_seller_name, privacy_notice, terms, show_registration, version, updated_at)
                    VALUES (:s, :n, CAST(:p AS jsonb), CAST(:t AS jsonb), :r, 1, :now)
                    """).param("s", store.id()).param("n", name).param("p", privacy).param("t", terms).param("r", showRegistration)
                    .param("now", Timestamp.from(now)).update();
        } else {
            jdbc.sql("""
                    UPDATE store_disclosure SET public_seller_name = :n, privacy_notice = CAST(:p AS jsonb), terms = CAST(:t AS jsonb),
                           show_registration = :r, version = version + 1, updated_at = :now WHERE store_id = :s
                    """).param("s", store.id()).param("n", name).param("p", privacy).param("t", terms).param("r", showRegistration)
                    .param("now", Timestamp.from(now)).update();
        }
        int number = jdbc.sql("SELECT coalesce(max(version_number), 0) + 1 FROM store_disclosure_version WHERE store_id = :s")
                .param("s", store.id()).query(Integer.class).single();
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("publicSellerName", name);
        snapshot.put("privacyNotice", text(privacy));
        snapshot.put("terms", text(terms));
        snapshot.put("showRegistration", showRegistration);
        jdbc.sql("""
                INSERT INTO store_disclosure_version (id, store_id, version_number, snapshot, created_by, created_at)
                VALUES (:id, :s, :n, CAST(:j AS jsonb), :by, :now)
                """).param("id", ids.newId()).param("s", store.id()).param("n", number).param("j", json.writeValueAsString(snapshot))
                .param("by", sellerId).param("now", Timestamp.from(now)).update();
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, store.id(), "store.disclosures_saved", "store",
                store.id().toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("versionNumber", number)));
        return view(store);
    }

    private List<Section> sections(StoreRecord store, Optional<Stored> d) {
        List<Section> s = new ArrayList<>();
        Optional<BusinessProfiles.Profile> profile = profiles.find(store.ownerSellerId());
        boolean identity = d.map(Stored::publicSellerName).isPresent() && profile.isPresent() && profile.map(profiles::complete).orElse(false);
        s.add(new Section("SELLER_IDENTITY", identity ? "COMPLETE" : "INCOMPLETE", null));
        StoreViews.StoreContact contact = store.contactJson() == null ? null : json.readValue(store.contactJson(), StoreViews.StoreContact.class);
        s.add(new Section("SUPPORT_CONTACT", contact != null && (contact.telegramUsername() != null || contact.phone() != null)
                ? "COMPLETE" : "INCOMPLETE", null));
        Optional<StoreSettingsService.Fulfillment> f = settings.fulfillment(store.id());
        boolean delivery = f.map(StoreSettingsService.Fulfillment::delivery).orElse(false);
        boolean pickup = f.map(StoreSettingsService.Fulfillment::pickup).orElse(false);
        s.add(new Section("DELIVERY_PICKUP", f.map(StoreSettingsService.Fulfillment::usable).orElse(false) ? "COMPLETE" : "INCOMPLETE", null));
        s.add(new Section("PAYMENT_METHODS", payments.hasUsableMethod(store.id(), delivery, pickup) ? "COMPLETE" : "INCOMPLETE", null));
        s.add(new Section("RETURN_POLICY", settings.currentPolicy(store.id()).isPresent() ? "COMPLETE" : "INCOMPLETE", null));
        // Privacy notice and terms are TeleCart's (RD-O01): the seller acknowledges them instead of writing them.
        s.add(new Section("PLATFORM_POLICIES", platformPolicies.acknowledged(store.id()) ? "COMPLETE" : "INCOMPLETE", null));
        boolean registrationApplies = profile.map(p -> "BUSINESS".equals(p.sellerType())).orElse(false) && profiles.policy().registrationRequired();
        if (!registrationApplies) {
            s.add(new Section("BUSINESS_REGISTRATION", "NOT_APPLICABLE", "OI-019"));
        } else {
            boolean ok = profile.map(BusinessProfiles.Profile::registrationNumber).isPresent() && d.map(Stored::showRegistration).orElse(false);
            s.add(new Section("BUSINESS_REGISTRATION", ok ? "COMPLETE" : "INCOMPLETE", null));
        }
        return s;
    }

    private Optional<Stored> load(UUID storeId) {
        return jdbc.sql("""
                SELECT public_seller_name, CAST(privacy_notice AS text), CAST(terms AS text), show_registration, updated_at, version
                  FROM store_disclosure WHERE store_id = :s
                """).param("s", storeId).query((rs, n) -> new Stored(rs.getString(1), rs.getString(2), rs.getString(3), rs.getBoolean(4),
                rs.getObject(5, java.time.OffsetDateTime.class).toInstant(), rs.getLong(6))).optional();
    }

    private StoreViews.LocalizedText text(String value) {
        return value == null ? null : json.readValue(value, StoreViews.LocalizedText.class);
    }

    private static void checkLength(StoreViews.LocalizedText t, String field) {
        if (t != null && (StoreService.length(t.km()) > 4000 || StoreService.length(t.en()) > 4000)) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "Keep each language under 4000 characters.");
        }
    }
}
