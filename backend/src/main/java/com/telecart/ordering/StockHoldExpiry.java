package com.telecart.ordering;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.inventory.OrderReservations;
import com.telecart.platform.tenant.TenantTransactions;
import com.telecart.seller.SellerStanding;
import com.telecart.store.StoreCheckoutTerms;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * The maximum unverified stock hold (OI-097, RD-U04) and the scheduled escalation sweeps (FR-RET-019 overdue refunds, OI-098
 * seller lockdown), a sibling of {@link PaymentDeadlines} with the same interval. The hold deadline is a column fixed when
 * the order became payable (payable_at + 48 hours); reports, retries, seller actions and restarts never move it.
 *
 * <p>At the deadline, a Confirmed online order whose payment is still unresolved has its remaining reservations released
 * exactly once; the payment status and the customer's claim are kept (never discarded), an administrator case is ensured,
 * and seller and customer are told. Verified or cash orders are never touched. Each order runs in its own tenant transaction
 * that locks the order row and re-checks the state, so a competing run or a simultaneous seller verification produces one
 * consistent outcome (the verification sees the release and is refused with STOCK_RELEASED, or the job sees Verified and
 * does nothing).
 */
@Component
public class StockHoldExpiry {

    private static final Logger log = LoggerFactory.getLogger(StockHoldExpiry.class);
    static final int BATCH = 100;

    private record Due(UUID storeId, UUID orderId, UUID refundId) {
    }

    private final JdbcClient jdbc;
    private final TenantTransactions tenants;
    private final OrderRecords records;
    private final OrderReservations reservations;
    private final OrderJournal journal;
    private final OrderEscalations escalations;
    private final OrderSettlement settlement;
    private final AuditRecorder audit;
    private final StoreCheckoutTerms terms;
    private final SellerStanding standing;
    private final Clock clock;

    StockHoldExpiry(JdbcClient jdbc, TenantTransactions tenants, OrderRecords records, OrderReservations reservations, OrderJournal journal,
                    OrderEscalations escalations, OrderSettlement settlement, AuditRecorder audit, StoreCheckoutTerms terms,
                    SellerStanding standing, Clock clock) {
        this.jdbc = jdbc;
        this.tenants = tenants;
        this.records = records;
        this.reservations = reservations;
        this.journal = journal;
        this.escalations = escalations;
        this.settlement = settlement;
        this.audit = audit;
        this.terms = terms;
        this.standing = standing;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${telecart.orders.expiry-interval:30s}", initialDelayString = "${telecart.orders.expiry-interval:30s}")
    public void run() {
        processDue();
        overdueRefunds();
        lockdownSweep();
    }

    /** Releases every order whose hold deadline passed; returns how many were released now. */
    public int processDue() {
        int changed = 0;
        for (int round = 0; round < 50; round++) {
            Instant now = clock.instant();
            List<Due> due = tenants.inPlatformScope(() -> jdbc.sql("""
                    SELECT store_id, id FROM customer_order
                     WHERE status = 'CONFIRMED' AND stock_released_at IS NULL AND stock_hold_deadline <= :now
                       AND payment_status IN ('AWAITING_PAYMENT', 'PENDING_VERIFICATION', 'VERIFICATION_FAILED', 'MISMATCH_RECONCILIATION',
                                              'RECONCILIATION_REQUIRED', 'RECONCILIATION_ESCALATED')
                     ORDER BY stock_hold_deadline, id LIMIT :lim
                    """).param("now", Timestamp.from(now)).param("lim", BATCH)
                    .query((rs, n) -> new Due(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), null)).list());
            int thisRound = 0;
            for (Due d : due) {
                try {
                    if (releaseOne(d.storeId(), d.orderId())) {
                        thisRound++;
                    }
                } catch (RuntimeException e) {
                    log.warn("Stock hold release failed for an order (store {}): {}", d.storeId(), e.getClass().getSimpleName());
                }
            }
            changed += thisRound;
            if (due.size() < BATCH || thisRound == 0) {
                break;
            }
        }
        if (changed > 0) {
            log.info("Maximum stock hold released {} orders", changed);
        }
        return changed;
    }

    /** One order under its row lock; false when nothing was due or another transition got there first. */
    public boolean releaseOne(UUID storeId, UUID orderId) {
        return tenants.inTenant(storeId, () -> records.byId(storeId, orderId, true).map(o -> {
            Instant now = clock.instant();
            if (!OrderGuards.confirmed(o) || o.s().stockReleasedAt() != null || o.s().stockHoldDeadline() == null
                    || now.isBefore(o.s().stockHoldDeadline()) || !OrderGuards.UNRESOLVED.contains(o.paymentStatus())) {
                return false;
            }
            int updated = jdbc.sql("""
                    UPDATE customer_order SET stock_released_at = :now, version = version + 1
                     WHERE store_id = :s AND id = :id AND status = 'CONFIRMED' AND stock_released_at IS NULL AND payment_status = :pay
                    """).param("now", Timestamp.from(now)).param("s", storeId).param("id", orderId).param("pay", o.paymentStatus()).update();
            if (updated != 1) {
                return false;
            }
            String prior = jdbc.sql("""
                    SELECT status FROM inventory_reservation WHERE store_id = :s AND order_id = :o AND status IN ('ACTIVE', 'RECONCILIATION_HOLD')
                     ORDER BY (status = 'RECONCILIATION_HOLD') DESC LIMIT 1
                    """).param("s", storeId).param("o", orderId).query(String.class).optional().orElse("ACTIVE");
            int released = reservations.release(storeId, orderId, "MAX_HOLD_EXPIRED");
            if (released > 0) {
                journal.history(storeId, orderId, "RESERVATION", prior, "RELEASED", "SYSTEM", null, "MAX_HOLD_EXPIRED", null, now);
            }
            settlement.paymentEvent(o, "STOCK_HOLD_RELEASED", null, null, null, null, "MAX_HOLD_EXPIRED", null, false, "SYSTEM", null, now);
            String kind = "MISMATCH_RECONCILIATION".equals(o.paymentStatus()) ? "PAYMENT_MISMATCH" : "PAYMENT_RECONCILIATION";
            escalations.open(o, kind, "MAX_HOLD_EXPIRED", null, AuditEntry.ActorType.SYSTEM, null);
            audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, storeId, "order.stock_hold_released", "customer_order",
                    orderId.toString(), AuditEntry.Outcome.SUCCESS, "MAX_HOLD_EXPIRED", Map.of("reference", o.reference(),
                    "paymentStatus", o.paymentStatus(), "reservationsReleased", released)));
            journal.event("ordering.stock_hold.released", storeId, orderId, Map.of());
            journal.customerNotice(storeId, orderId, "STOCK_RELEASED", Map.of());
            return true;
        }).orElse(false));
    }

    /**
     * FR-RET-019: a refund not initiated by its provisional target opens a REFUND_OVERDUE case, once per refund: a case an
     * administrator resolved (for example NO_FURTHER_ACTION) is never reopened by the sweep. A refund with a PENDING financial
     * correction is skipped until the administrator decides (PROMPT-017.1 review finding 4).
     */
    public int overdueRefunds() {
        Instant now = clock.instant();
        List<Due> due = tenants.inPlatformScope(() -> jdbc.sql("""
                SELECT f.store_id, f.order_id, f.id FROM refund_obligation f
                 WHERE f.status IN ('REQUIRED', 'ACKNOWLEDGED') AND f.initiate_due_at < :now
                   AND NOT EXISTS (SELECT 1 FROM order_escalation e WHERE e.refund_obligation_id = f.id AND e.kind = 'REFUND_OVERDUE')
                   AND NOT EXISTS (SELECT 1 FROM financial_correction c WHERE c.store_id = f.store_id AND c.refund_obligation_id = f.id
                                    AND c.status = 'PENDING')
                 ORDER BY f.initiate_due_at, f.id LIMIT :lim
                """).param("now", Timestamp.from(now)).param("lim", BATCH)
                .query((rs, n) -> new Due(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getObject(3, UUID.class))).list());
        int opened = 0;
        for (Due d : due) {
            try {
                // PROMPT-017.1: a refund waiting for an administrator's correction decision cannot be initiated, so it is not
                // overdue meanwhile (re-checked under the order lock).
                boolean done = tenants.inTenant(d.storeId(), () -> records.byId(d.storeId(), d.orderId(), true)
                        .filter(o -> !jdbc.sql("SELECT EXISTS (SELECT 1 FROM financial_correction WHERE store_id = :s AND refund_obligation_id = :f"
                                + " AND status = 'PENDING')").param("s", d.storeId()).param("f", d.refundId()).query(Boolean.class).single())
                        .flatMap(o -> escalations.open(o, "REFUND_OVERDUE", "INITIATE_TARGET_PASSED", d.refundId(), AuditEntry.ActorType.SYSTEM,
                                null)).isPresent());
                if (done) {
                    opened++;
                }
            } catch (RuntimeException e) {
                log.warn("Refund overdue case failed (store {}): {}", d.storeId(), e.getClass().getSimpleName());
            }
        }
        return opened;
    }

    /**
     * OI-098: an order with an unresolved payment or an outstanding refund in a store whose owner is under security lockdown
     * opens a SELLER_LOCKDOWN case (bounded per run). Candidates are selected only in stores whose owner is under lockdown, so
     * other stores cannot starve them; SellerStanding re-checks each store. The lockdown start time is not recorded, so any
     * earlier SELLER_LOCKDOWN case of the order (in any status) suppresses a new one: a resolved case is never reopened.
     */
    public int lockdownSweep() {
        List<Due> candidates = tenants.inPlatformScope(() -> jdbc.sql("""
                SELECT o.store_id, o.id FROM customer_order o
                  JOIN store st ON st.id = o.store_id
                  JOIN seller_account a ON a.id = st.owner_seller_id AND a.restriction_status = 'SECURITY_LOCKDOWN'
                 WHERE ((o.status = 'CONFIRMED' AND o.payment_status IN ('AWAITING_PAYMENT', 'PENDING_VERIFICATION', 'VERIFICATION_FAILED',
                          'MISMATCH_RECONCILIATION', 'RECONCILIATION_REQUIRED', 'RECONCILIATION_ESCALATED'))
                        OR EXISTS (SELECT 1 FROM refund_obligation f WHERE f.order_id = o.id
                                    AND f.status IN ('REQUIRED', 'ACKNOWLEDGED', 'INITIATED', 'FAILED', 'DISPUTED', 'ESCALATED')))
                   AND NOT EXISTS (SELECT 1 FROM order_escalation e WHERE e.order_id = o.id AND e.kind = 'SELLER_LOCKDOWN')
                 ORDER BY o.store_id, o.created_at LIMIT 500
                """).query((rs, n) -> new Due(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), null)).list());
        Map<UUID, Boolean> locked = new HashMap<>();
        int opened = 0;
        for (Due d : candidates) {
            boolean lockdown = locked.computeIfAbsent(d.storeId(), s -> tenants.inTenant(s, () -> terms.terms(s)
                    .map(t -> "SECURITY_LOCKDOWN".equals(standing.restriction(t.sellerId()))).orElse(false)));
            if (!lockdown) {
                continue;
            }
            try {
                boolean done = tenants.inTenant(d.storeId(), () -> records.byId(d.storeId(), d.orderId(), true)
                        .flatMap(o -> escalations.open(o, "SELLER_LOCKDOWN", "SELLER_SECURITY_LOCKDOWN", null, AuditEntry.ActorType.SYSTEM, null))
                        .isPresent());
                if (done) {
                    opened++;
                }
            } catch (RuntimeException e) {
                log.warn("Seller lockdown case failed (store {}): {}", d.storeId(), e.getClass().getSimpleName());
            }
        }
        return opened;
    }
}
