package com.telecart.inventory;

import com.telecart.platform.id.IdGenerator;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Order reservations (SM-07; FR-INV-003 to FR-INV-006, XI-07, INV-001 to INV-004). Called by {@code ordering} inside
 * its order transaction (propagation MANDATORY), so an order, its lines and its reservations commit or roll back
 * together (FR-CHK-011).
 *
 * <ul>
 *   <li>Reserving raises {@code reserved} and never touches {@code on_hand}; available = on_hand − reserved.</li>
 *   <li>Balance rows are locked in ascending variant id order, as every other inventory writer does (TD-017 §5),
 *       so concurrent submissions and seller adjustments queue instead of deadlocking or overselling.</li>
 *   <li>If any line is short, nothing is written and {@link InsufficientStock} names every short SKU.</li>
 *   <li>Releasing ends each ACTIVE reservation once (conditional update) and restores availability; a repeated
 *       release finds nothing ACTIVE and changes nothing. On-hand deduction belongs to dispatch or collection
 *       (FR-INV-008, PROMPT-016C).</li>
 *   <li>Every change writes an inventory movement linked to the order and reservation; a unique index allows one
 *       reservation and one release movement per reservation.</li>
 * </ul>
 */
@Service
public class OrderReservations {

    public record Line(UUID orderLineId, UUID variantId, int quantity) {
    }

    /** At least one SKU is short; {@code shortSkus} maps each to the quantity available now. */
    public static final class InsufficientStock extends RuntimeException {
        private final Map<UUID, Integer> shortSkus;

        InsufficientStock(Map<UUID, Integer> shortSkus) {
            super("Insufficient stock", null, false, false);
            this.shortSkus = Map.copyOf(shortSkus);
        }

        public Map<UUID, Integer> shortSkus() {
            return shortSkus;
        }
    }

    private record Locked(UUID variantId, int onHand, int reserved) {
    }

    private final JdbcClient jdbc;
    private final IdGenerator ids;
    private final Clock clock;

    public OrderReservations(JdbcClient jdbc, IdGenerator ids, Clock clock) {
        this.jdbc = jdbc;
        this.ids = ids;
        this.clock = clock;
    }

    /** Reserves every line or nothing. The caller has already written the order and its lines (foreign keys). */
    @Transactional(propagation = Propagation.MANDATORY)
    public void reserve(UUID storeId, UUID orderId, List<Line> lines) {
        Map<UUID, Integer> wanted = new LinkedHashMap<>();
        lines.forEach(l -> wanted.merge(l.variantId(), l.quantity(), Integer::sum));
        Map<UUID, Locked> balances = lock(storeId, wanted.keySet().stream().toList());
        Map<UUID, Integer> shortSkus = new LinkedHashMap<>();
        for (Map.Entry<UUID, Integer> w : wanted.entrySet()) {
            Locked b = balances.get(w.getKey());
            int available = b == null ? 0 : b.onHand() - b.reserved();
            if (available < w.getValue()) {
                shortSkus.put(w.getKey(), Math.max(available, 0));
            }
        }
        if (!shortSkus.isEmpty()) {
            throw new InsufficientStock(shortSkus);
        }
        Instant now = clock.instant();
        Map<UUID, int[]> state = new LinkedHashMap<>();
        balances.forEach((k, b) -> state.put(k, new int[]{b.onHand(), b.reserved()}));
        for (Line l : lines.stream().sorted(Comparator.comparing(Line::variantId)).toList()) {
            int[] s = state.get(l.variantId());
            s[1] += l.quantity();
            UUID reservationId = ids.newId();
            jdbc.sql("""
                    INSERT INTO inventory_reservation (id, store_id, order_id, order_mode, order_line_id, variant_id, quantity, status, created_at)
                    VALUES (:id, :s, :o, 'LIVE', :line, :v, :q, 'ACTIVE', :now)
                    """).param("id", reservationId).param("s", storeId).param("o", orderId).param("line", l.orderLineId())
                    .param("v", l.variantId()).param("q", l.quantity()).param("now", Timestamp.from(now)).update();
            movement(storeId, l.variantId(), "ORDER_RESERVATION", l.quantity(), s[0], s[1], orderId, reservationId, now);
        }
        state.forEach((variant, s) -> write(storeId, variant, s[1], now));
    }

    /**
     * Ends the order's ACTIVE reservations once (expiry, cancellation, rejection). Returns how many were released;
     * zero when they were already released, so a repeated or concurrent second call has no effect.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public int release(UUID storeId, UUID orderId, String endReason) {
        record Open(UUID id, UUID variantId, int quantity) {
        }
        List<Open> open = jdbc.sql("""
                SELECT id, variant_id, quantity FROM inventory_reservation
                 WHERE store_id = :s AND order_id = :o AND status = 'ACTIVE' ORDER BY variant_id, id FOR UPDATE
                """).param("s", storeId).param("o", orderId)
                .query((rs, n) -> new Open(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getInt(3))).list();
        if (open.isEmpty()) {
            return 0;
        }
        Map<UUID, Locked> balances = lock(storeId, open.stream().map(Open::variantId).distinct().toList());
        Map<UUID, int[]> state = new LinkedHashMap<>();
        balances.forEach((k, b) -> state.put(k, new int[]{b.onHand(), b.reserved()}));
        Instant now = clock.instant();
        int released = 0;
        for (Open r : open) {
            int ended = jdbc.sql("""
                    UPDATE inventory_reservation SET status = 'RELEASED', ended_at = :now, end_reason = :reason
                     WHERE store_id = :s AND id = :id AND status = 'ACTIVE'
                    """).param("now", Timestamp.from(now)).param("reason", endReason).param("s", storeId).param("id", r.id()).update();
            if (ended != 1) {
                continue;
            }
            int[] s = state.get(r.variantId());
            s[1] -= r.quantity();
            movement(storeId, r.variantId(), "RESERVATION_RELEASE", -r.quantity(), s[0], s[1], orderId, r.id(), now);
            released++;
        }
        state.forEach((variant, s) -> write(storeId, variant, s[1], now));
        return released;
    }

    private Map<UUID, Locked> lock(UUID storeId, List<UUID> variantIds) {
        Map<UUID, Locked> balances = new LinkedHashMap<>();
        if (variantIds.isEmpty()) {
            return balances;
        }
        jdbc.sql("""
                SELECT variant_id, on_hand, reserved FROM inventory_balance
                 WHERE store_id = :s AND variant_id IN (:v) ORDER BY variant_id FOR UPDATE
                """).param("s", storeId).param("v", new ArrayList<>(variantIds))
                .query((rs, n) -> new Locked(rs.getObject(1, UUID.class), rs.getInt(2), rs.getInt(3))).list()
                .forEach(b -> balances.put(b.variantId(), b));
        return balances;
    }

    private void write(UUID storeId, UUID variantId, int reserved, Instant now) {
        // The CHECK constraint (0 ≤ reserved ≤ on_hand) is the last line of defense against a logic error.
        jdbc.sql("UPDATE inventory_balance SET reserved = :r, version = version + 1, updated_at = :now WHERE store_id = :s AND variant_id = :v")
                .param("r", reserved).param("now", Timestamp.from(now)).param("s", storeId).param("v", variantId).update();
    }

    private void movement(UUID storeId, UUID variantId, String type, int reservedDelta, int onHandAfter, int reservedAfter, UUID orderId,
                          UUID reservationId, Instant now) {
        jdbc.sql("""
                INSERT INTO inventory_movement (id, store_id, variant_id, type, on_hand_delta, reserved_delta, on_hand_after, reserved_after,
                    order_id, order_mode, reservation_id, actor_type, occurred_at)
                VALUES (:id, :s, :v, :t, 0, :rd, :oh, :ra, :o, 'LIVE', :res, 'SYSTEM', :now)
                """).param("id", ids.newId()).param("s", storeId).param("v", variantId).param("t", type).param("rd", reservedDelta)
                .param("oh", onHandAfter).param("ra", reservedAfter).param("o", orderId).param("res", reservationId)
                .param("now", Timestamp.from(now)).update();
    }
}
