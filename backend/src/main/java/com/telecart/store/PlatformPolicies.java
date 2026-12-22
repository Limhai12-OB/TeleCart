package com.telecart.store;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.platform.config.PlatformSettings;
import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.FieldValidationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Platform-managed policies (RD-O01): platform terms, privacy notice and commerce standards, versioned and
 * bilingual. Sellers read and acknowledge them per store; they never write them. Content is inserted only by an
 * operator (the application role can only read the table), and synthetic test content is never presented as
 * legally approved. Legal approval itself stays the platform gate of OI-019.
 */
@Service
public class PlatformPolicies {

    public static final String CODE_COMMERCE = "COMMERCE_STANDARDS";

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Policy(UUID policyVersionId, String code, int versionNumber, StoreViews.LocalizedText title, StoreViews.LocalizedText body,
                         Instant effectiveFrom, boolean acknowledgmentRequired, boolean synthetic, Boolean acknowledged,
                         Instant acknowledgedAt) {
    }

    /** status: UNAVAILABLE (nothing published), TEST_CONTENT (synthetic), PENDING_LEGAL_APPROVAL or APPROVED. */
    public record SellerView(List<Policy> items, boolean allAcknowledged, String status) {
    }

    public record PublicView(List<Policy> items, String status) {
    }

    public record Acknowledgment(List<UUID> policyVersionIds) {
    }

    private final JdbcClient jdbc;
    private final PlatformSettings platform;
    private final AuditRecorder audit;
    private final IdGenerator ids;
    private final java.time.Clock clock;
    private final JsonMapper json;

    public PlatformPolicies(JdbcClient jdbc, PlatformSettings platform, AuditRecorder audit, IdGenerator ids, java.time.Clock clock,
                            JsonMapper json) {
        this.jdbc = jdbc;
        this.platform = platform;
        this.audit = audit;
        this.ids = ids;
        this.clock = clock;
        this.json = json;
    }

    /** The version in force for each policy code: the newest one whose effective time has passed. */
    public List<Policy> current() {
        return jdbc.sql("""
                SELECT DISTINCT ON (policy_code) id, policy_code, version_number, CAST(title AS text), CAST(body AS text), effective_from,
                       seller_ack_required, synthetic
                  FROM platform_policy_version
                 WHERE effective_from <= :now
                 ORDER BY policy_code, effective_from DESC, version_number DESC
                """).param("now", Timestamp.from(clock.instant())).query((rs, n) -> new Policy(rs.getObject(1, UUID.class), rs.getString(2),
                rs.getInt(3), text(rs.getString(4)), text(rs.getString(5)), rs.getObject(6, OffsetDateTime.class).toInstant(), rs.getBoolean(7),
                rs.getBoolean(8), null, null)).list();
    }

    /** True when any policy in force is synthetic test content: then nothing may count as legally approved. */
    public boolean testContentInForce() {
        return current().stream().anyMatch(Policy::synthetic);
    }

    public PublicView publicView() {
        List<Policy> items = current();
        return new PublicView(items, status(items));
    }

    /** Call inside the owned-store scope: acknowledgments are tenant rows. */
    public SellerView view(UUID storeId) {
        List<Policy> items = current();
        Map<UUID, Instant> acknowledged = new HashMap<>();
        jdbc.sql("SELECT platform_policy_version_id, acknowledged_at FROM store_policy_acknowledgment WHERE store_id = :s")
                .param("s", storeId).query((rs, n) -> acknowledged.put(rs.getObject(1, UUID.class),
                        rs.getObject(2, OffsetDateTime.class).toInstant())).list();
        List<Policy> withState = items.stream().map(p -> new Policy(p.policyVersionId(), p.code(), p.versionNumber(), p.title(), p.body(),
                p.effectiveFrom(), p.acknowledgmentRequired(), p.synthetic(), acknowledged.containsKey(p.policyVersionId()),
                acknowledged.get(p.policyVersionId()))).toList();
        return new SellerView(withState, allAcknowledged(withState), status(items));
    }

    /** True when policies are published and every one that needs acknowledgment is acknowledged for this store. */
    public boolean acknowledged(UUID storeId) {
        return view(storeId).allAcknowledged();
    }

    /**
     * Records the seller's acknowledgment of exactly the versions in force that need it. A list that names an
     * older or unknown version is refused, so a seller never acknowledges text they were not shown. Repeating it
     * changes nothing.
     */
    public SellerView acknowledge(UUID sellerId, UUID storeId, Acknowledgment request) {
        List<Policy> items = current();
        Set<UUID> required = new HashSet<>();
        items.stream().filter(Policy::acknowledgmentRequired).forEach(p -> required.add(p.policyVersionId()));
        if (required.isEmpty()) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "PLATFORM_POLICIES_UNAVAILABLE", "TeleCart has not published its policies yet.");
        }
        Set<UUID> sent = request == null || request.policyVersionIds() == null ? Set.of() : new HashSet<>(request.policyVersionIds());
        if (sent.isEmpty() || sent.size() > 10) {
            throw new FieldValidationException("policyVersionIds", "VALIDATION_FAILED", "Send the policy versions you read.");
        }
        if (!sent.equals(required)) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "POLICY_VERSION_CHANGED",
                    "The policies changed since you opened them. Read the current versions and try again.");
        }
        Instant now = clock.instant();
        int added = 0;
        for (UUID version : required) {
            added += jdbc.sql("""
                    INSERT INTO store_policy_acknowledgment (id, store_id, platform_policy_version_id, seller_id, acknowledged_at)
                    VALUES (:id, :s, :p, :by, :now) ON CONFLICT (store_id, platform_policy_version_id) DO NOTHING
                    """).param("id", ids.newId()).param("s", storeId).param("p", version).param("by", sellerId)
                    .param("now", Timestamp.from(now)).update();
        }
        if (added > 0) {
            audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, storeId, "store.platform_policies_acknowledged", "store",
                    storeId.toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("versions", items.stream()
                    .filter(Policy::acknowledgmentRequired).map(p -> p.code() + ":" + p.versionNumber()).sorted().toList())));
        }
        return view(storeId);
    }

    private static boolean allAcknowledged(List<Policy> items) {
        return items.stream().anyMatch(Policy::acknowledgmentRequired)
                && items.stream().filter(Policy::acknowledgmentRequired).allMatch(p -> Boolean.TRUE.equals(p.acknowledged()));
    }

    private String status(List<Policy> items) {
        if (items.isEmpty()) {
            return "UNAVAILABLE";
        }
        if (items.stream().anyMatch(Policy::synthetic)) {
            return "TEST_CONTENT";
        }
        return platform.flag(StoreDisclosures.LEGAL_GATE) ? "APPROVED" : "PENDING_LEGAL_APPROVAL";
    }

    private StoreViews.LocalizedText text(String value) {
        return value == null ? null : json.readValue(value, StoreViews.LocalizedText.class);
    }
}
