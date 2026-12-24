package com.telecart.inventory;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.catalog.SkuInventory;
import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.outbox.OutboxEventDraft;
import com.telecart.platform.outbox.OutboxWriter;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.FieldValidationException;
import com.telecart.platform.web.Versions;
import com.telecart.store.StoreService;
import com.telecart.store.StoreViews;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * SKU inventory (FR-INV-001, -002, -009 to -018). Balances change only together with an insert into
 * the append-only ledger, in the same transaction. Writers lock the balance rows they change in
 * ascending variant id order (no deadlocks between bulk and single adjustments); the database
 * constraints (on_hand ≥ 0, 0 ≤ reserved ≤ on_hand) are the last line of defense.
 */
@Service
public class InventoryService implements SkuInventory {

    public static final int DEFAULT_LOW_STOCK = 5;
    static final int MAX_QUANTITY = 1_000_000;
    static final int BULK_MAX = 100;

    /** Seller adjustment types and the sign they require (FR-INV-010, -012, -013; BUSINESS_POLICIES §7.1). */
    enum Kind {
        INITIAL_STOCK(1, false), RESTOCK(1, true), EXTERNAL_SALE(-1, false), DAMAGED(-1, true), LOST(-1, true),
        MANUAL_CORRECTION(0, true), MISSING_STOCK_CORRECTION(-1, true);

        final int sign;
        final boolean reasonRequired;

        Kind(int sign, boolean reasonRequired) {
            this.sign = sign;
            this.reasonRequired = reasonRequired;
        }
    }

    record Balance(UUID variantId, int onHand, int reserved, Integer threshold, boolean alerted, long version) {
    }

    record Settings(int defaultThreshold, String quantityDisplay, String soldOutDisplay, long version) {
    }

    static final TypeReference<List<StoreViews.LocalizedText>> VALUES = new TypeReference<>() {
    };

    private final JdbcClient jdbc;
    private final AuditRecorder audit;
    private final OutboxWriter outbox;
    private final IdGenerator ids;
    private final Clock clock;
    private final JsonMapper json;

    public InventoryService(JdbcClient jdbc, AuditRecorder audit, OutboxWriter outbox, IdGenerator ids, Clock clock, JsonMapper json) {
        this.jdbc = jdbc;
        this.audit = audit;
        this.outbox = outbox;
        this.ids = ids;
        this.clock = clock;
        this.json = json;
    }

    // ---------------------------------------------------------------- SkuInventory (catalog)

    @Override
    public void initialize(UUID storeId, UUID variantId) {
        jdbc.sql("INSERT INTO inventory_balance (store_id, variant_id) VALUES (:s, :v) ON CONFLICT DO NOTHING").param("s", storeId)
                .param("v", variantId).update();
    }

    @Override
    public Map<UUID, Stock> stock(UUID storeId, Collection<UUID> variantIds) {
        if (variantIds.isEmpty()) {
            return Map.of();
        }
        int fallback = settings(storeId).defaultThreshold();
        Map<UUID, Stock> out = new HashMap<>();
        jdbc.sql("SELECT variant_id, on_hand, reserved, low_stock_threshold FROM inventory_balance WHERE store_id = :s AND variant_id IN (:v)")
                .param("s", storeId).param("v", variantIds).query((rs, n) -> {
                    int onHand = rs.getInt(2);
                    int reserved = rs.getInt(3);
                    Integer t = (Integer) rs.getObject(4);
                    int available = onHand - reserved;
                    out.put(rs.getObject(1, UUID.class), new Stock(onHand, reserved, available,
                            available > 0 && available <= (t == null ? fallback : t)));
                    return null;
                }).list();
        return out;
    }

    @Override
    public Display display(UUID storeId) {
        Settings s = settings(storeId);
        return new Display("EXACT".equals(s.quantityDisplay()), "HIDE".equals(s.soldOutDisplay()));
    }

    @Override
    public boolean hasMovements(UUID storeId, Collection<UUID> variantIds) {
        return !variantIds.isEmpty() && jdbc.sql("SELECT EXISTS (SELECT 1 FROM inventory_movement WHERE store_id = :s AND variant_id IN (:v))")
                .param("s", storeId).param("v", variantIds).query(Boolean.class).single();
    }

    @Override
    public void removeUnused(UUID storeId, Collection<UUID> variantIds) {
        if (variantIds.isEmpty()) {
            return;
        }
        if (hasMovements(storeId, variantIds)) {
            throw new IllegalStateException("SKU with movements cannot be removed");
        }
        jdbc.sql("DELETE FROM inventory_balance WHERE store_id = :s AND variant_id IN (:v) AND on_hand = 0 AND reserved = 0")
                .param("s", storeId).param("v", variantIds).update();
    }

    @Override
    public void recordInitialStock(UUID sellerId, UUID storeId, Map<UUID, Integer> quantities) {
        if (quantities.isEmpty()) {
            return;
        }
        bulk(sellerId, storeId, quantities.entrySet().stream()
                .map(e -> new InventoryViews.StockAdjustment(e.getKey(), Kind.INITIAL_STOCK.name(), String.valueOf(e.getValue()), null, null))
                .toList());
    }

    // ---------------------------------------------------------------- adjustments

    public InventoryViews.InventoryBalance adjust(UUID sellerId, UUID storeId, InventoryViews.StockAdjustment a) {
        return bulk(sellerId, storeId, List.of(a)).getFirst();
    }

    /** All-or-nothing: every adjustment is validated against the locked balances before anything is written. */
    public List<InventoryViews.InventoryBalance> bulk(UUID sellerId, UUID storeId, List<InventoryViews.StockAdjustment> adjustments) {
        if (adjustments == null || adjustments.isEmpty() || adjustments.size() > BULK_MAX) {
            throw new FieldValidationException("adjustments", "VALIDATION_FAILED", "Submit 1 to " + BULK_MAX + " adjustments.");
        }
        record Parsed(int index, UUID sku, Kind kind, int delta, String reason, Long expectedVersion) {
        }
        List<Parsed> parsed = new ArrayList<>();
        for (int i = 0; i < adjustments.size(); i++) {
            InventoryViews.StockAdjustment a = adjustments.get(i);
            String prefix = adjustments.size() == 1 ? "" : "adjustments[" + i + "].";
            if (a.skuId() == null) {
                throw new FieldValidationException(prefix + "skuId", "VALIDATION_FAILED", "Choose a SKU.");
            }
            Kind kind;
            try {
                kind = Kind.valueOf(a.type() == null ? "" : a.type());
            } catch (IllegalArgumentException e) {
                throw new FieldValidationException(prefix + "type", "VALIDATION_FAILED", "Choose an adjustment type.");
            }
            String raw = a.quantityDelta() == null ? "" : a.quantityDelta().strip();
            if (!raw.matches("^[+-]?[0-9]{1,7}$")) {
                throw new FieldValidationException(prefix + "quantityDelta", "VALIDATION_FAILED", "Enter a whole number.");
            }
            int value = Integer.parseInt(raw);
            if (value == 0 || Math.abs(value) > MAX_QUANTITY) {
                throw new FieldValidationException(prefix + "quantityDelta", "VALIDATION_FAILED", "Enter a non-zero quantity up to 1,000,000.");
            }
            // Additions need a positive quantity; removals accept the quantity to remove ("3" or "-3");
            // a manual correction is signed as entered.
            if (kind.sign > 0 && value < 0) {
                throw new FieldValidationException(prefix + "quantityDelta", "VALIDATION_FAILED", "Enter a positive quantity.");
            }
            if (kind.sign < 0 && raw.startsWith("+")) {
                throw new FieldValidationException(prefix + "quantityDelta", "VALIDATION_FAILED", "Enter the quantity to remove.");
            }
            int delta = kind.sign == 0 ? value : kind.sign * Math.abs(value);
            String reason = a.reasonNote() == null || a.reasonNote().isBlank() ? null : a.reasonNote().strip();
            if (reason != null && (reason.length() > 500 || reason.chars().anyMatch(c -> Character.isISOControl(c) && c != '\n'))) {
                throw new FieldValidationException(prefix + "reasonNote", "VALIDATION_FAILED", "Use at most 500 characters.");
            }
            if (kind.reasonRequired && reason == null) {
                throw new FieldValidationException(prefix + "reasonNote", "VALIDATION_FAILED", "Enter a reason for this adjustment.");
            }
            parsed.add(new Parsed(i, a.skuId(), kind, delta, reason, a.expectedVersion()));
        }
        List<UUID> skus = parsed.stream().map(Parsed::sku).distinct().sorted().toList();
        // Lock in ascending variant id order (TD-017 §5): concurrent writers queue instead of deadlocking.
        Map<UUID, Balance> balances = new LinkedHashMap<>();
        jdbc.sql("""
                SELECT variant_id, on_hand, reserved, low_stock_threshold, low_stock_alerted, version FROM inventory_balance
                 WHERE store_id = :s AND variant_id IN (:v) ORDER BY variant_id FOR UPDATE
                """).param("s", storeId).param("v", skus).query(InventoryService::balance).list()
                .forEach(b -> balances.put(b.variantId(), b));
        if (balances.size() != skus.size()) {
            throw new BusinessRuleViolation(HttpStatus.NOT_FOUND, "NOT_FOUND", "The requested resource was not found.");
        }
        Set<UUID> moved = Set.copyOf(jdbc.sql("SELECT DISTINCT variant_id FROM inventory_movement WHERE store_id = :s AND variant_id IN (:v)")
                .param("s", storeId).param("v", skus).query(UUID.class).list());
        Map<UUID, int[]> state = new HashMap<>();
        balances.forEach((k, b) -> state.put(k, new int[]{b.onHand(), b.reserved()}));
        List<Object[]> movements = new ArrayList<>();
        Set<UUID> initialised = new java.util.HashSet<>(moved);
        for (Parsed p : parsed) {
            Balance b = balances.get(p.sku());
            String prefix = parsed.size() == 1 ? "" : "adjustments[" + p.index() + "].";
            if (p.expectedVersion() != null && p.expectedVersion() != b.version()) {
                throw Versions.conflict();
            }
            if (p.kind() == Kind.INITIAL_STOCK && !initialised.add(p.sku())) {
                throw new FieldValidationException(prefix + "type", "VALIDATION_FAILED",
                        "Initial stock is recorded once per SKU. Use a restock or a correction.");
            }
            initialised.add(p.sku());
            int[] s = state.get(p.sku());
            long next = (long) s[0] + p.delta();
            if (next > Integer.MAX_VALUE / 2) {
                throw new FieldValidationException(prefix + "quantityDelta", "VALIDATION_FAILED", "The resulting stock is too large.");
            }
            if (next < s[1]) {
                // FR-INV-011: never below reserved; no clamping.
                throw new BusinessRuleViolation(HttpStatus.CONFLICT, "ADJUSTMENT_BELOW_RESERVED", next < 0
                        ? "On-hand stock cannot go below zero. Available now: " + (s[0] - s[1]) + "."
                        : "This would leave less stock than open orders have reserved (" + s[1] + "). Resolve those orders first.");
            }
            s[0] = (int) next;
            movements.add(new Object[]{p.sku(), p.kind().name(), p.delta(), s[0], s[1], p.reason()});
        }
        Instant now = clock.instant();
        Settings settings = settings(storeId);
        for (UUID sku : skus) {
            Balance b = balances.get(sku);
            int[] s = state.get(sku);
            int available = s[0] - s[1];
            int threshold = b.threshold() == null ? settings.defaultThreshold() : b.threshold();
            boolean alerted = b.alerted();
            boolean crossing = !alerted && available <= threshold && (b.onHand() - b.reserved()) > threshold;
            if (crossing) {
                alerted = true;
            } else if (alerted && available > threshold) {
                alerted = false;
            }
            int updated = jdbc.sql("""
                    UPDATE inventory_balance SET on_hand = :oh, low_stock_alerted = :al, version = version + 1, updated_at = :now
                     WHERE store_id = :s AND variant_id = :v AND version = :ver
                    """).param("oh", s[0]).param("al", alerted).param("now", Timestamp.from(now)).param("s", storeId).param("v", sku)
                    .param("ver", b.version()).update();
            if (updated != 1) {
                throw Versions.conflict();
            }
            if (crossing) {
                // FR-INV-015: recorded once per crossing; delivery (bot with dashboard fallback) is FR-NOTIF-009.
                outbox.append(new OutboxEventDraft("inventory.low_stock_reached", 1, "product_variant", sku, storeId, null,
                        json.writeValueAsString(Map.of("skuId", sku.toString(), "available", available, "threshold", threshold)), null));
            }
        }
        for (Object[] m : movements) {
            jdbc.sql("""
                    INSERT INTO inventory_movement (id, store_id, variant_id, type, on_hand_delta, reserved_delta, on_hand_after, reserved_after,
                        actor_type, actor_id, reason, occurred_at)
                    VALUES (:id, :s, :v, :t, :d, 0, :oh, :r, 'SELLER', :actor, :reason, :now)
                    """).param("id", ids.newId()).param("s", storeId).param("v", m[0]).param("t", m[1]).param("d", m[2]).param("oh", m[3])
                    .param("r", m[4]).param("actor", sellerId).param("reason", m[5]).param("now", Timestamp.from(now)).update();
        }
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, storeId, "inventory.stock_adjusted", "store", storeId.toString(),
                AuditEntry.Outcome.SUCCESS, null, Map.of("adjustments", parsed.size(), "skus", skus.size())));
        Map<UUID, InventoryViews.InventoryBalance> views = new HashMap<>();
        rows(storeId, skus).forEach(v -> views.put(v.skuId(), v));
        return parsed.stream().map(p -> views.get(p.sku())).distinct().toList();
    }

    // ---------------------------------------------------------------- reads

    public record ListQuery(String q, String availability, UUID productId, String cursor, int limit) {
    }

    public InventoryViews.InventoryPage list(UUID storeId, ListQuery query) {
        int size = Math.max(1, Math.min(query.limit(), 100));
        int offset = offset(query.cursor());
        String availability = query.availability() == null || query.availability().isBlank() ? null : query.availability();
        if (availability != null && !Set.of("IN_STOCK", "LOW_STOCK", "OUT_OF_STOCK").contains(availability)) {
            throw new FieldValidationException("availability", "VALIDATION_FAILED", "Unknown availability.");
        }
        String q = query.q() == null || query.q().isBlank() ? null
                : "%" + query.q().strip().toLowerCase(java.util.Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
        int fallback = settings(storeId).defaultThreshold();
        List<UUID> ids = jdbc.sql("""
                SELECT v.id FROM product_variant v
                  JOIN product p ON p.store_id = v.store_id AND p.id = v.product_id
                  JOIN inventory_balance b ON b.store_id = v.store_id AND b.variant_id = v.id
                 WHERE v.store_id = :s AND p.status <> 'ARCHIVED'
                   AND (CAST(:product AS uuid) IS NULL OR p.id = CAST(:product AS uuid))
                   AND (CAST(:q AS text) IS NULL OR lower(v.sku_code) LIKE CAST(:q AS text) OR p.search_text LIKE CAST(:q AS text))
                   AND (CAST(:a AS text) IS NULL
                        OR (CAST(:a AS text) = 'OUT_OF_STOCK' AND b.on_hand - b.reserved = 0)
                        OR (CAST(:a AS text) = 'LOW_STOCK' AND b.on_hand - b.reserved > 0
                            AND b.on_hand - b.reserved <= coalesce(b.low_stock_threshold, :fallback))
                        OR (CAST(:a AS text) = 'IN_STOCK' AND b.on_hand - b.reserved > coalesce(b.low_stock_threshold, :fallback)))
                 ORDER BY p.search_text, v.position, v.sku_code, v.id
                 LIMIT :lim OFFSET :off
                """).param("s", storeId).param("product", query.productId()).param("q", q).param("a", availability).param("fallback", fallback)
                .param("lim", size + 1).param("off", offset).query(UUID.class).list();
        boolean more = ids.size() > size;
        List<UUID> page = more ? ids.subList(0, size) : ids;
        Map<UUID, InventoryViews.InventoryBalance> byId = new HashMap<>();
        rows(storeId, page).forEach(r -> byId.put(r.skuId(), r));
        return new InventoryViews.InventoryPage(page.stream().map(byId::get).toList(), more ? cursor(offset + size) : null);
    }

    public InventoryViews.MovementPage movements(UUID storeId, UUID skuId, String cursor, int limit) {
        int size = Math.max(1, Math.min(limit, 100));
        int offset = offset(cursor);
        List<InventoryViews.InventoryMovement> items = jdbc.sql("""
                SELECT m.id, m.variant_id, v.sku_code, m.type, m.on_hand_delta, m.reserved_delta, m.on_hand_after, m.reserved_after, m.order_id,
                       m.actor_type, m.reason, m.occurred_at, p.id AS product_id, CAST(p.name AS text) AS name,
                       CAST(v.attribute_values AS text) AS vals, p.status
                  FROM inventory_movement m JOIN product_variant v ON v.store_id = m.store_id AND v.id = m.variant_id
                  JOIN product p ON p.store_id = v.store_id AND p.id = v.product_id
                 WHERE m.store_id = :s AND (CAST(:sku AS uuid) IS NULL OR m.variant_id = CAST(:sku AS uuid))
                 ORDER BY m.occurred_at DESC, m.id DESC LIMIT :lim OFFSET :off
                """).param("s", storeId).param("sku", skuId).param("lim", size + 1).param("off", offset)
                .query((rs, n) -> new InventoryViews.InventoryMovement(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3),
                        rs.getString(4), signed(rs.getInt(5)), signed(rs.getInt(6)), rs.getInt(7), rs.getInt(8), rs.getObject(9, UUID.class), rs.getString(10),
                        rs.getString(11), rs.getObject(12, OffsetDateTime.class).toInstant(), rs.getObject("product_id", UUID.class),
                        json.readValue(rs.getString("name"), StoreViews.LocalizedText.class),
                        rs.getString("vals") == null ? List.of() : json.readValue(rs.getString("vals"), VALUES), rs.getString("status"))).list();
        boolean more = items.size() > size;
        return new InventoryViews.MovementPage(more ? items.subList(0, size) : items, more ? cursor(offset + size) : null);
    }

    // ---------------------------------------------------------------- settings (FR-INV-014, -016, -017)

    public Settings settings(UUID storeId) {
        return jdbc.sql("SELECT default_low_stock_threshold, quantity_display, sold_out_display, version FROM inventory_settings WHERE store_id = :s")
                .param("s", storeId).query((rs, n) -> new Settings(rs.getInt(1), rs.getString(2), rs.getString(3), rs.getLong(4))).optional()
                .orElse(new Settings(DEFAULT_LOW_STOCK, "STATE", "SHOW", 0));
    }

    public InventoryViews.LowStockSettings settingsView(UUID storeId) {
        Settings s = settings(storeId);
        List<InventoryViews.SkuThreshold> perSku = jdbc.sql("""
                SELECT variant_id, low_stock_threshold FROM inventory_balance WHERE store_id = :s AND low_stock_threshold IS NOT NULL
                 ORDER BY variant_id
                """).param("s", storeId).query((rs, n) -> new InventoryViews.SkuThreshold(rs.getObject(1, UUID.class), rs.getInt(2))).list();
        return new InventoryViews.LowStockSettings(s.defaultThreshold(), perSku, s.quantityDisplay(), s.soldOutDisplay(), s.version());
    }

    public InventoryViews.LowStockSettings updateSettings(UUID sellerId, UUID storeId, InventoryViews.LowStockSettings u) {
        Settings current = jdbc.sql("""
                SELECT default_low_stock_threshold, quantity_display, sold_out_display, version FROM inventory_settings WHERE store_id = :s FOR UPDATE
                """).param("s", storeId).query((rs, n) -> new Settings(rs.getInt(1), rs.getString(2), rs.getString(3), rs.getLong(4)))
                .optional().orElse(null);
        long version = current == null ? 0 : current.version();
        if (u.version() == null || u.version() != version) {
            throw Versions.conflict();
        }
        Settings base = current == null ? new Settings(DEFAULT_LOW_STOCK, "STATE", "SHOW", 0) : current;
        int threshold = u.defaultThreshold() == null ? base.defaultThreshold() : threshold(u.defaultThreshold(), "defaultThreshold");
        String quantity = u.quantityDisplay() == null ? base.quantityDisplay() : u.quantityDisplay();
        String soldOut = u.soldOutDisplay() == null ? base.soldOutDisplay() : u.soldOutDisplay();
        if (!Set.of("STATE", "EXACT").contains(quantity)) {
            throw new FieldValidationException("quantityDisplay", "VALIDATION_FAILED", "Choose STATE or EXACT.");
        }
        if (!Set.of("SHOW", "HIDE").contains(soldOut)) {
            throw new FieldValidationException("soldOutDisplay", "VALIDATION_FAILED", "Choose SHOW or HIDE.");
        }
        if (current == null) {
            jdbc.sql("""
                    INSERT INTO inventory_settings (store_id, default_low_stock_threshold, quantity_display, sold_out_display, version)
                    VALUES (:s, :t, :q, :o, 1)
                    """).param("s", storeId).param("t", threshold).param("q", quantity).param("o", soldOut).update();
        } else {
            jdbc.sql("""
                    UPDATE inventory_settings SET default_low_stock_threshold = :t, quantity_display = :q, sold_out_display = :o, version = version + 1
                     WHERE store_id = :s
                    """).param("s", storeId).param("t", threshold).param("q", quantity).param("o", soldOut).update();
        }
        if (u.perSku() != null) {
            List<InventoryViews.SkuThreshold> sorted = u.perSku().stream()
                    .sorted(java.util.Comparator.comparing(InventoryViews.SkuThreshold::skuId, java.util.Comparator.nullsFirst(UUID::compareTo))).toList();
            for (InventoryViews.SkuThreshold t : sorted) {
                if (t.skuId() == null) {
                    throw new FieldValidationException("perSku", "VALIDATION_FAILED", "Choose a SKU.");
                }
                Integer value = t.threshold() == null ? null : threshold(t.threshold(), "perSku");
                int n = jdbc.sql("UPDATE inventory_balance SET low_stock_threshold = :t WHERE store_id = :s AND variant_id = :v")
                        .param("t", value).param("s", storeId).param("v", t.skuId()).update();
                if (n != 1) {
                    throw new FieldValidationException("perSku", "VALIDATION_FAILED", "Choose SKUs of this store.");
                }
            }
        }
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, storeId, "inventory.settings_updated", "store", storeId.toString(),
                AuditEntry.Outcome.SUCCESS, null, Map.of("defaultThreshold", threshold, "quantityDisplay", quantity, "soldOutDisplay", soldOut)));
        return settingsView(storeId);
    }

    // ---------------------------------------------------------------- helpers

    List<InventoryViews.InventoryBalance> rows(UUID storeId, Collection<UUID> variantIds) {
        if (variantIds.isEmpty()) {
            return List.of();
        }
        int fallback = settings(storeId).defaultThreshold();
        return jdbc.sql("""
                SELECT v.id, v.sku_code, p.id AS product_id, CAST(p.name AS text) AS name, CAST(v.attribute_values AS text) AS vals, p.status,
                       b.on_hand, b.reserved, b.low_stock_threshold, b.version, thumb.object_id AS thumbnail
                  FROM inventory_balance b
                  JOIN product_variant v ON v.store_id = b.store_id AND v.id = b.variant_id
                  JOIN product p ON p.store_id = v.store_id AND p.id = v.product_id
                  -- D-18: one small photo per row, in the same query (no N+1); same store only.
                  LEFT JOIN LATERAL (SELECT coalesce(pm.thumbnail_object_id, pm.display_object_id) AS object_id FROM product_media pm
                                      WHERE pm.store_id = p.store_id AND pm.product_id = p.id AND pm.status = 'READY'
                                      ORDER BY pm.position, pm.id LIMIT 1) thumb ON true
                 WHERE b.store_id = :s AND b.variant_id IN (:v)
                """).param("s", storeId).param("v", variantIds).query((rs, n) -> {
            int onHand = rs.getInt("on_hand");
            int reserved = rs.getInt("reserved");
            Integer t = (Integer) rs.getObject("low_stock_threshold");
            int effective = t == null ? fallback : t;
            int available = onHand - reserved;
            String vals = rs.getString("vals");
            return new InventoryViews.InventoryBalance(rs.getObject("id", UUID.class), rs.getString("sku_code"), rs.getObject("product_id", UUID.class),
                    json.readValue(rs.getString("name"), StoreViews.LocalizedText.class), vals == null ? List.of() : json.readValue(vals, VALUES),
                    rs.getString("status"), onHand, reserved, available, t, effective,
                    available == 0 ? "OUT_OF_STOCK" : available <= effective ? "LOW_STOCK" : "IN_STOCK", rs.getLong("version"),
                    rs.getObject("thumbnail", UUID.class) == null ? null
                            : StoreService.sellerMediaUrl(storeId, rs.getObject("thumbnail", UUID.class)));
        }).list();
    }

    /** Movement deltas are signed strings in the contract ("+5", "-2", "0"). */
    private static String signed(int value) {
        return value > 0 ? "+" + value : String.valueOf(value);
    }

    private static int threshold(int value, String field) {
        if (value < 0 || value > 100_000) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "Enter a whole number from 0 to 100,000.");
        }
        return value;
    }

    private static Balance balance(ResultSet rs, int n) throws SQLException {
        return new Balance(rs.getObject(1, UUID.class), rs.getInt(2), rs.getInt(3), (Integer) rs.getObject(4), rs.getBoolean(5), rs.getLong(6));
    }

    private static String cursor(int offset) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(String.valueOf(offset).getBytes(StandardCharsets.US_ASCII));
    }

    private static int offset(String cursor) {
        if (cursor == null || cursor.isBlank()) {
            return 0;
        }
        try {
            return Math.max(0, Integer.parseInt(new String(Base64.getUrlDecoder().decode(cursor), StandardCharsets.US_ASCII)));
        } catch (RuntimeException e) {
            throw new BusinessRuleViolation(HttpStatus.BAD_REQUEST, "MALFORMED_REQUEST", "Invalid cursor.");
        }
    }
}
