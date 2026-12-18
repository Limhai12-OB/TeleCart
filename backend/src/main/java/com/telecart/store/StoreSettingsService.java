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

/** Fulfillment settings (FR-FUL-001 to FR-FUL-004) and versioned store policies (FR-RET-009, FR-STORE-010). */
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

    record Fulfillment(boolean delivery, boolean pickup, String location, String instructionsJson, Integer collectionHours, long version) {
    }

    Optional<Fulfillment> fulfillment(UUID storeId) {
        return jdbc.sql("""
                SELECT delivery_enabled, pickup_enabled, pickup_location, CAST(pickup_instructions AS text), collection_period_hours, version
                  FROM fulfillment_config WHERE store_id = :s
                """).param("s", storeId).query((rs, n) -> new Fulfillment(rs.getBoolean(1), rs.getBoolean(2), rs.getString(3),
                rs.getString(4), (Integer) rs.getObject(5), rs.getLong(6))).optional();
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
        Fulfillment f = fulfillment(storeId).orElse(new Fulfillment(false, false, null, null, null, 0));
        return new StoreViews.FulfillmentSettings(f.delivery(), f.pickup(), zones(storeId, false), pickup(f), f.version());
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
        boolean delivery = Boolean.TRUE.equals(r.deliveryEnabled());
        boolean pickupEnabled = Boolean.TRUE.equals(r.pickupEnabled());
        List<StoreViews.DeliveryZone> zones = r.zones() == null ? List.of() : r.zones();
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
        if (delivery && zones.stream().noneMatch(z -> !Boolean.FALSE.equals(z.active()))) {
            throw new FieldValidationException("zones", "VALIDATION_FAILED", "Add at least one active delivery zone to offer delivery.");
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
                    INSERT INTO fulfillment_config (store_id, delivery_enabled, pickup_enabled, pickup_location, pickup_instructions,
                        collection_period_hours, version) VALUES (:s, :d, :p, :l, CAST(:i AS jsonb), :h, 1)
                    """).param("s", storeId).param("d", delivery).param("p", pickupEnabled).param("l", location).param("i", instructions)
                    .param("h", hours).update();
        } else {
            int updated = jdbc.sql("""
                    UPDATE fulfillment_config SET delivery_enabled = :d, pickup_enabled = :p, pickup_location = :l,
                           pickup_instructions = CAST(:i AS jsonb), collection_period_hours = :h, version = version + 1
                     WHERE store_id = :s AND version = :v
                    """).param("s", storeId).param("d", delivery).param("p", pickupEnabled).param("l", location).param("i", instructions)
                    .param("h", hours).param("v", expectedVersion).update();
            if (updated == 0) {
                throw Versions.conflict();
            }
        }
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
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, storeId, "store.fulfillment_updated", "store", storeId.toString(),
                AuditEntry.Outcome.SUCCESS, null, Map.of("delivery", delivery, "pickup", pickupEnabled, "zones", zones.size())));
        return settings(storeId);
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
                       CAST(delivery_fee_refund_treatment AS text), CAST(disclosures AS text)
                  FROM store_policy_version WHERE store_id = :s ORDER BY version_number DESC LIMIT 50
                """).param("s", storeId).query((rs, n) -> new StoreViews.PolicyVersion(rs.getObject(1, UUID.class), rs.getInt(2),
                rs.getObject(3, java.time.OffsetDateTime.class).toInstant(), rs.getInt(4), rs.getString(5), text(rs.getString(6)),
                text(rs.getString(7)), text(rs.getString(8)))).list());
    }

    public Optional<StoreViews.PolicyVersion> currentPolicy(UUID storeId) {
        return policies(storeId).items().stream().findFirst();
    }

    public StoreViews.PolicyVersion publishPolicy(UUID sellerId, UUID storeId, StoreViews.PolicyVersionCreate r) {
        if (r.returnWindowDays() == null || r.returnWindowDays() < 0 || r.returnWindowDays() > 365) {
            throw new FieldValidationException("returnWindowDays", "VALIDATION_FAILED", "Use 0 to 365 days.");
        }
        localized(r.returnConditions(), "returnConditions", true);
        localized(r.deliveryFeeRefundTreatment(), "deliveryFeeRefundTreatment", true);
        localized(r.disclosures(), "disclosures", false);
        if (!List.of("YES", "NO", "CONDITIONAL").contains(r.deliveryFeeRefundable())) {
            throw new FieldValidationException("deliveryFeeRefundable", "VALIDATION_FAILED", "Choose YES, NO or CONDITIONAL.");
        }
        jdbc.sql("SELECT pg_advisory_xact_lock(hashtextextended('store-policy:' || :s, 0))").param("s", storeId.toString()).query().listOfRows();
        int next = jdbc.sql("SELECT coalesce(max(version_number), 0) + 1 FROM store_policy_version WHERE store_id = :s").param("s", storeId)
                .query(Integer.class).single();
        UUID id = ids.newId();
        Instant now = clock.instant();
        jdbc.sql("""
                INSERT INTO store_policy_version (id, store_id, version_number, return_window_days, return_conditions, delivery_fee_refundable,
                    delivery_fee_refund_treatment, disclosures, effective_from, created_by)
                VALUES (:id, :s, :n, :w, CAST(:rc AS jsonb), :ref, CAST(:t AS jsonb), CAST(:d AS jsonb), :now, :by)
                """).param("id", id).param("s", storeId).param("n", next).param("w", r.returnWindowDays())
                .param("rc", json.writeValueAsString(r.returnConditions())).param("ref", r.deliveryFeeRefundable())
                .param("t", json.writeValueAsString(r.deliveryFeeRefundTreatment()))
                .param("d", r.disclosures() == null || r.disclosures().isBlank() ? null : json.writeValueAsString(r.disclosures()))
                .param("now", Timestamp.from(now)).param("by", sellerId).update();
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, storeId, "store.policy_published", "store_policy_version",
                id.toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("versionNumber", next)));
        return currentPolicy(storeId).orElseThrow();
    }

    private static void localized(StoreViews.LocalizedText t, String field, boolean required) {
        if (t == null || t.isBlank()) {
            if (required) {
                throw new FieldValidationException(field, "VALIDATION_FAILED", "Enter this text in Khmer or English.");
            }
            return;
        }
        if (StoreService.length(t.km()) > 500 || StoreService.length(t.en()) > 500) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "Keep each language under 500 characters.");
        }
    }

    private StoreViews.LocalizedText text(String value) {
        return value == null ? null : json.readValue(value, StoreViews.LocalizedText.class);
    }
}
