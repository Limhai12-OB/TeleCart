package com.telecart.store;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.web.FieldValidationException;
import com.telecart.platform.web.Versions;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * Fulfillment settings (FR-FUL-001, FR-FUL-003, FR-FUL-004; simplified by RD-O02) and versioned store return
 * preferences (FR-RET-009 as revised by RD-O07 and RD-O08).
 */
@Service
public class StoreSettingsService {

    private final JdbcClient jdbc;
    private final AuditRecorder audit;
    private final IdGenerator ids;
    private final Clock clock;
    private final JsonMapper json;

    public StoreSettingsService(JdbcClient jdbc, AuditRecorder audit, IdGenerator ids, Clock clock, JsonMapper json) {
        this.jdbc = jdbc;
        this.audit = audit;
        this.ids = ids;
        this.clock = clock;
        this.json = json;
    }

    // ---------------------------------------------------------------- fulfillment

    /** Store fulfillment methods (RD-O02). Delivery is offered when either delivery method is on. */
    record Fulfillment(boolean byApp, boolean byStore, boolean pickup, String location, String instructionsJson, Integer collectionHours,
                       long version) {
        boolean delivery() {
            return byApp || byStore;
        }

        /** At least one method a customer can use; pickup needs its location, which the table enforces. */
        boolean usable() {
            return delivery() || (pickup && location != null);
        }
    }

    Optional<Fulfillment> fulfillment(UUID storeId) {
        return jdbc.sql("""
                SELECT delivery_by_app_enabled, delivery_by_store_enabled, pickup_enabled, pickup_location, CAST(pickup_instructions AS text),
                       collection_period_hours, version
                  FROM fulfillment_config WHERE store_id = :s
                """).param("s", storeId).query((rs, n) -> new Fulfillment(rs.getBoolean(1), rs.getBoolean(2), rs.getBoolean(3),
                rs.getString(4), rs.getString(5), (Integer) rs.getObject(6), rs.getLong(7))).optional();
    }

    public List<StoreViews.DeliveryZone> zones(UUID storeId, boolean activeOnly) {
        return jdbc.sql("SELECT id, CAST(name AS text), fee_amount, currency, CAST(estimated_period AS text), active FROM delivery_zone "
                        + "WHERE store_id = :s" + (activeOnly ? " AND active" : "") + " ORDER BY position, id")
                .param("s", storeId).query((rs, n) -> new StoreViews.DeliveryZone(rs.getObject(1, UUID.class),
                        json.readValue(rs.getString(2), StoreViews.LocalizedText.class),
                        StoreViews.Money.of(rs.getBigDecimal(3), rs.getString(4)),
                        rs.getString(5) == null ? null : json.readValue(rs.getString(5), StoreViews.LocalizedText.class), rs.getBoolean(6)))
                .list();
    }

    public StoreViews.FulfillmentSettings settings(UUID storeId) {
        Fulfillment f = fulfillment(storeId).orElse(new Fulfillment(false, false, false, null, null, null, 0));
        return new StoreViews.FulfillmentSettings(f.delivery(), f.pickup(), f.byApp(), f.byStore(), zones(storeId, false), pickup(f),
                f.version());
    }

    StoreViews.PickupSettings pickup(Fulfillment f) {
        return new StoreViews.PickupSettings(f.pickup(), f.location(),
                f.instructionsJson() == null ? null : json.readValue(f.instructionsJson(), StoreViews.LocalizedText.class), f.collectionHours());
    }

    public StoreViews.FulfillmentSettings update(UUID sellerId, StoreRecord store, long expectedVersion, StoreViews.FulfillmentSettings r) {
        UUID storeId = store.id();
        Optional<Fulfillment> current = fulfillment(storeId);
        if (current.map(Fulfillment::version).orElse(0L) != expectedVersion) {
            throw Versions.conflict();
        }
        boolean byApp;
        boolean byStore;
        if (r.deliveryByAppEnabled() != null || r.deliveryByStoreEnabled() != null) {
            byApp = Boolean.TRUE.equals(r.deliveryByAppEnabled());
            byStore = Boolean.TRUE.equals(r.deliveryByStoreEnabled());
        } else {
            // Compatibility with clients that send only deliveryEnabled: switching delivery off turns both methods off;
            // switching it on keeps the current methods, or delivery by store when none was on. Never delivery by app.
            boolean wanted = Boolean.TRUE.equals(r.deliveryEnabled());
            boolean wasOn = current.map(Fulfillment::delivery).orElse(false);
            byApp = wanted && wasOn && current.get().byApp();
            byStore = wanted && (!wasOn || current.get().byStore());
        }
        boolean delivery = byApp || byStore;
        boolean pickupEnabled = Boolean.TRUE.equals(r.pickupEnabled());
        // Zones are legacy (RD-O04): when a request leaves them out, the stored zones are kept unchanged.
        boolean replaceZones = r.zones() != null;
        List<StoreViews.DeliveryZone> zones = replaceZones ? r.zones() : List.of();
        if (zones.size() > 100) {
            throw new FieldValidationException("zones", "VALIDATION_FAILED", "Use at most 100 delivery zones.");
        }
        List<Object[]> validated = new ArrayList<>();
        for (int i = 0; i < zones.size(); i++) {
            StoreViews.DeliveryZone z = zones.get(i);
            String field = "zones[" + i + "]";
            if (z.name() == null || z.name().isBlank() || StoreService.length(z.name().km()) > 100 || StoreService.length(z.name().en()) > 100) {
                throw new FieldValidationException(field + ".name", "VALIDATION_FAILED", "Enter a zone name of up to 100 characters.");
            }
            BigDecimal fee = fee(z.fee(), store.primaryCurrency(), field + ".fee");
            validated.add(new Object[] {z, fee});
        }
        StoreViews.PickupSettings p = r.pickup() == null ? new StoreViews.PickupSettings(pickupEnabled, null, null, null) : r.pickup();
        String location = StoreService.blankToNull(p.location());
        if (pickupEnabled && location == null) {
            throw new FieldValidationException("pickup.location", "VALIDATION_FAILED", "Enter the pickup location.");
        }
        if (StoreService.length(location) > 500) {
            throw new FieldValidationException("pickup.location", "VALIDATION_FAILED", "Keep the location under 500 characters.");
        }
        Integer hours = p.collectionPeriodHours();
        if (hours != null && (hours < 1 || hours > 720)) {
            throw new FieldValidationException("pickup.collectionPeriodHours", "VALIDATION_FAILED", "Use 1 to 720 hours.");
        }
        String instructions = p.instructions() == null || p.instructions().isBlank() ? null : json.writeValueAsString(p.instructions());
        if (current.isEmpty()) {
            jdbc.sql("""
                    INSERT INTO fulfillment_config (store_id, delivery_enabled, delivery_by_app_enabled, delivery_by_store_enabled,
                        pickup_enabled, pickup_location, pickup_instructions, collection_period_hours, version)
                    VALUES (:s, :d, :a, :st, :p, :l, CAST(:i AS jsonb), :h, 1)
                    """).param("s", storeId).param("d", delivery).param("a", byApp).param("st", byStore).param("p", pickupEnabled).param("l", location).param("i", instructions)
                    .param("h", hours).update();
        } else {
            int updated = jdbc.sql("""
                    UPDATE fulfillment_config SET delivery_enabled = :d, delivery_by_app_enabled = :a, delivery_by_store_enabled = :st,
                           pickup_enabled = :p, pickup_location = :l, pickup_instructions = CAST(:i AS jsonb), collection_period_hours = :h,
                           version = version + 1
                     WHERE store_id = :s AND version = :v
                    """).param("s", storeId).param("d", delivery).param("a", byApp).param("st", byStore).param("p", pickupEnabled).param("l", location).param("i", instructions)
                    .param("h", hours).param("v", expectedVersion).update();
            if (updated == 0) {
                throw Versions.conflict();
            }
        }
        if (replaceZones) {
            replaceZones(store, validated);
        }
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, storeId, "store.fulfillment_updated", "store", storeId.toString(),
                AuditEntry.Outcome.SUCCESS, null, Map.of("deliveryByApp", byApp, "deliveryByStore", byStore, "pickup", pickupEnabled,
                        "zonesReplaced", replaceZones)));
        return settings(storeId);
    }

    private void replaceZones(StoreRecord store, List<Object[]> validated) {
        UUID storeId = store.id();
        Set<UUID> existing = new HashSet<>(jdbc.sql("SELECT id FROM delivery_zone WHERE store_id = :s").param("s", storeId)
                .query(UUID.class).list());
        Set<UUID> kept = new HashSet<>();
        for (int i = 0; i < validated.size(); i++) {
            StoreViews.DeliveryZone z = (StoreViews.DeliveryZone) validated.get(i)[0];
            BigDecimal fee = (BigDecimal) validated.get(i)[1];
            String name = json.writeValueAsString(z.name());
            String period = z.estimatedPeriod() == null || z.estimatedPeriod().isBlank() ? null : json.writeValueAsString(z.estimatedPeriod());
            boolean active = !Boolean.FALSE.equals(z.active());
            if (z.zoneId() != null && existing.contains(z.zoneId())) {
                kept.add(z.zoneId());
                jdbc.sql("""
                        UPDATE delivery_zone SET name = CAST(:n AS jsonb), fee_amount = :f, currency = :c, estimated_period = CAST(:e AS jsonb),
                               active = :a, position = :pos, version = version + 1 WHERE id = :id AND store_id = :s
                        """).param("n", name).param("f", fee).param("c", store.primaryCurrency()).param("e", period).param("a", active)
                        .param("pos", i).param("id", z.zoneId()).param("s", storeId).update();
            } else {
                jdbc.sql("""
                        INSERT INTO delivery_zone (id, store_id, name, fee_amount, currency, estimated_period, active, position)
                        VALUES (:id, :s, CAST(:n AS jsonb), :f, :c, CAST(:e AS jsonb), :a, :pos)
                        """).param("id", ids.newId()).param("s", storeId).param("n", name).param("f", fee).param("c", store.primaryCurrency())
                        .param("e", period).param("a", active).param("pos", i).update();
            }
        }
        for (UUID removed : existing) {
            if (!kept.contains(removed)) {
                // No order references delivery zones before IM5, so removal is a delete.
                jdbc.sql("DELETE FROM delivery_zone WHERE id = :id AND store_id = :s").param("id", removed).param("s", storeId).update();
            }
        }
    }

    private static BigDecimal fee(StoreViews.Money money, String currency, String field) {
        if (money == null || money.amount() == null) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "Enter the delivery fee.");
        }
        if (!currency.equals(money.currency())) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "Delivery fees use the store currency (" + currency + ").");
        }
        String pattern = "KHR".equals(currency) ? "^[0-9]{1,12}$" : "^[0-9]{1,12}(\\.[0-9]{1,2})?$";
        if (!money.amount().matches(pattern)) {
            throw new FieldValidationException(field, "VALIDATION_FAILED",
                    "KHR".equals(currency) ? "Enter whole riel without decimals." : "Enter an amount with at most 2 decimals.");
        }
        return new BigDecimal(money.amount());
    }

    // ---------------------------------------------------------------- policies

    public StoreViews.PolicyVersionList policies(UUID storeId) {
        return new StoreViews.PolicyVersionList(jdbc.sql("""
                SELECT id, version_number, effective_from, return_window_days, delivery_fee_refundable, CAST(return_conditions AS text),
                       CAST(delivery_fee_refund_treatment AS text), CAST(disclosures AS text), policy_model, return_preference
                  FROM store_policy_version WHERE store_id = :s ORDER BY version_number DESC LIMIT 50
                """).param("s", storeId).query((rs, n) -> new StoreViews.PolicyVersion(rs.getObject(1, UUID.class), rs.getInt(2),
                rs.getObject(3, java.time.OffsetDateTime.class).toInstant(), rs.getInt(4), rs.getString(5), text(rs.getString(6)),
                text(rs.getString(7)), text(rs.getString(8)), rs.getString(9), rs.getString(10))).list());
    }

    public Optional<StoreViews.PolicyVersion> currentPolicy(UUID storeId) {
        return policies(storeId).items().stream().findFirst();
    }

    /** Return preferences (RD-O07): one choice; the window follows from it and is never entered by the seller. */
    static final Map<String, Integer> RETURN_PREFERENCES = Map.of("RETURNS_7_DAYS", 7, "EXCHANGES_7_DAYS", 7, "STANDARD_ONLY", 0);

    /**
     * Publishes a new standard version for future orders (RD-O07, RD-O08). Earlier versions, including legacy
     * seller-written ones, stay stored and keep governing the orders placed under them.
     */
    public StoreViews.PolicyVersion publishPolicy(UUID sellerId, UUID storeId, StoreViews.PolicyVersionCreate r) {
        Integer window = r.returnPreference() == null ? null : RETURN_PREFERENCES.get(r.returnPreference());
        if (window == null) {
            throw new FieldValidationException("returnPreference", "VALIDATION_FAILED",
                    "Choose RETURNS_7_DAYS, EXCHANGES_7_DAYS or STANDARD_ONLY.");
        }
        // Written return windows, conditions and delivery-fee wording are platform-managed now (RD-O01, RD-O08).
        if (r.returnWindowDays() != null || r.returnConditions() != null || r.deliveryFeeRefundTreatment() != null
                || r.deliveryFeeRefundable() != null || r.disclosures() != null) {
            throw new FieldValidationException("returnPreference", "VALIDATION_FAILED",
                    "Send only returnPreference: return windows and wording are set by TeleCart's standard rules.");
        }
        jdbc.sql("SELECT pg_advisory_xact_lock(hashtextextended('store-policy:' || :s, 0))").param("s", storeId.toString()).query().listOfRows();
        int next = jdbc.sql("SELECT coalesce(max(version_number), 0) + 1 FROM store_policy_version WHERE store_id = :s").param("s", storeId)
                .query(Integer.class).single();
        UUID id = ids.newId();
        Instant now = clock.instant();
        jdbc.sql("""
                INSERT INTO store_policy_version (id, store_id, version_number, return_window_days, delivery_fee_refundable, effective_from,
                    created_by, policy_model, return_preference)
                VALUES (:id, :s, :n, :w, 'CONDITIONAL', :now, :by, 'STANDARD', :pref)
                """).param("id", id).param("s", storeId).param("n", next).param("w", window).param("now", Timestamp.from(now))
                .param("by", sellerId).param("pref", r.returnPreference()).update();
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, storeId, "store.policy_published", "store_policy_version",
                id.toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("versionNumber", next, "returnPreference", r.returnPreference())));
        return currentPolicy(storeId).orElseThrow();
    }

    private StoreViews.LocalizedText text(String value) {
        return value == null ? null : json.readValue(value, StoreViews.LocalizedText.class);
    }
}
