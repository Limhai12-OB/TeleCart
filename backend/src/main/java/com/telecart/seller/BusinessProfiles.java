package com.telecart.seller;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.platform.config.PlatformSettings;
import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.web.FieldValidationException;
import com.telecart.platform.web.Versions;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Seller business profile (RD-K03): private identity of the seller, separate from public store
 * information. Registration number and business address are conditional and enforced only when
 * the platform policy gates are switched on (legal conditions unknown). The verified phone and
 * Telegram identity stay in seller_verification and are never copied here. Not a verification
 * prerequisite: approved sellers keep their status (transition policy, IMP-009).
 */
@Service
public class BusinessProfiles {

    public static final String REGISTRATION_REQUIRED = "business.registration_required";
    public static final String ADDRESS_REQUIRED = "business.address_required";

    public record Profile(UUID sellerId, String sellerType, String legalName, String tradingName, String registrationNumber,
                          String businessAddress, String province, Instant updatedAt, long version) {
        @Override
        public String toString() {
            return "Profile[sellerId=" + sellerId + ", type=" + sellerType + "]";
        }
    }

    public record Update(String sellerType, String legalName, String tradingName, String registrationNumber, String businessAddress,
                         String province) {
        @Override
        public String toString() {
            return "Update[<redacted>]";
        }
    }

    public record Policy(boolean registrationRequired, boolean addressRequired) {
    }

    private final JdbcClient jdbc;
    private final PlatformSettings settings;
    private final AuditRecorder audit;
    private final IdGenerator ids;
    private final Clock clock;
    private final JsonMapper json;

    public BusinessProfiles(JdbcClient jdbc, PlatformSettings settings, AuditRecorder audit, IdGenerator ids, Clock clock, JsonMapper json) {
        this.jdbc = jdbc;
        this.settings = settings;
        this.audit = audit;
        this.ids = ids;
        this.clock = clock;
        this.json = json;
    }

    public Policy policy() {
        return new Policy(settings.flag(REGISTRATION_REQUIRED), settings.flag(ADDRESS_REQUIRED));
    }

    public Optional<Profile> find(UUID sellerId) {
        return jdbc.sql("""
                SELECT seller_id, seller_type, legal_name, trading_name, registration_number, business_address, province, updated_at, version
                  FROM seller_business_profile WHERE seller_id = :s
                """).param("s", sellerId).query((rs, n) -> new Profile(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3),
                rs.getString(4), rs.getString(5), rs.getString(6), rs.getString(7), rs.getObject(8, OffsetDateTime.class).toInstant(),
                rs.getLong(9))).optional();
    }

    /** Whether the profile satisfies the current policy (used by store disclosures). */
    public boolean complete(Profile p) {
        Policy policy = policy();
        if (!"BUSINESS".equals(p.sellerType())) {
            return true;
        }
        return (!policy.registrationRequired() || p.registrationNumber() != null)
                && (!policy.addressRequired() || p.businessAddress() != null);
    }

    @Transactional
    public Profile save(UUID sellerId, long expectedVersion, Update u) {
        String type = u.sellerType();
        if (!"INDIVIDUAL".equals(type) && !"BUSINESS".equals(type)) {
            throw new FieldValidationException("sellerType", "VALIDATION_FAILED", "Choose individual or business.");
        }
        String legalName = text(u.legalName(), 160, "legalName");
        if (legalName == null || legalName.length() < 2) {
            throw new FieldValidationException("legalName", "VALIDATION_FAILED",
                    "BUSINESS".equals(type) ? "Enter the business name." : "Enter your full legal name.");
        }
        String trading = text(u.tradingName(), 160, "tradingName");
        String province = text(u.province(), 64, "province");
        String registration = null;
        String address = null;
        Policy policy = policy();
        if ("BUSINESS".equals(type)) {
            registration = text(u.registrationNumber(), 64, "registrationNumber");
            if (registration != null && !registration.matches("^[A-Za-z0-9./ -]{2,64}$")) {
                throw new FieldValidationException("registrationNumber", "VALIDATION_FAILED", "Use letters, digits, spaces, '.', '/' or '-'.");
            }
            if (policy.registrationRequired() && registration == null) {
                throw new FieldValidationException("registrationNumber", "VALIDATION_FAILED", "Enter the business registration number.");
            }
            address = text(u.businessAddress(), 500, "businessAddress");
            if (policy.addressRequired() && address == null) {
                throw new FieldValidationException("businessAddress", "VALIDATION_FAILED", "Enter the business address.");
            }
        } else {
            // Individuals are never asked for company registration; an address stays optional and private.
            address = text(u.businessAddress(), 500, "businessAddress");
        }
        Optional<Profile> current = jdbc.sql("SELECT version FROM seller_business_profile WHERE seller_id = :s FOR UPDATE")
                .param("s", sellerId).query(Long.class).optional().flatMap(v -> find(sellerId));
        long version = current.map(Profile::version).orElse(0L);
        if (version != expectedVersion) {
            throw Versions.conflict();
        }
        Instant now = clock.instant();
        if (current.isEmpty()) {
            jdbc.sql("""
                    INSERT INTO seller_business_profile (seller_id, seller_type, legal_name, trading_name, registration_number, business_address,
                        province, version, updated_at) VALUES (:s, :t, :l, :tr, :r, :a, :p, 1, :now)
                    """).param("s", sellerId).param("t", type).param("l", legalName).param("tr", trading).param("r", registration)
                    .param("a", address).param("p", province).param("now", Timestamp.from(now)).update();
        } else {
            jdbc.sql("""
                    UPDATE seller_business_profile SET seller_type = :t, legal_name = :l, trading_name = :tr, registration_number = :r,
                           business_address = :a, province = :p, version = version + 1, updated_at = :now WHERE seller_id = :s
                    """).param("s", sellerId).param("t", type).param("l", legalName).param("tr", trading).param("r", registration)
                    .param("a", address).param("p", province).param("now", Timestamp.from(now)).update();
        }
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("sellerType", type);
        snapshot.put("legalName", legalName);
        snapshot.put("tradingName", trading);
        snapshot.put("registrationNumber", registration);
        snapshot.put("businessAddress", address);
        snapshot.put("province", province);
        jdbc.sql("INSERT INTO seller_business_profile_history (id, seller_id, snapshot, changed_at) VALUES (:id, :s, CAST(:j AS jsonb), :now)")
                .param("id", ids.newId()).param("s", sellerId).param("j", json.writeValueAsString(snapshot))
                .param("now", Timestamp.from(now)).update();
        // Audit records which fields exist, never their values.
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, null, "seller.business_profile_saved", "seller_account",
                sellerId.toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("sellerType", type, "fields",
                List.of(trading != null ? "tradingName" : "", registration != null ? "registrationNumber" : "",
                        address != null ? "businessAddress" : "", province != null ? "province" : "").stream().filter(x -> !x.isEmpty()).toList())));
        return find(sellerId).orElseThrow();
    }

    private static String text(String value, int max, String field) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String v = value.strip().replaceAll("\\s+", " ");
        if (v.length() > max || v.chars().anyMatch(Character::isISOControl)) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "Use at most " + max + " characters.");
        }
        return v;
    }
}
