package com.telecart.ordering;

import com.telecart.platform.tenant.TenantTransactions;
import com.telecart.platform.web.BusinessRuleViolation;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Durable, server-side payment deadlines (FR-PAY-007, FR-PAY-016, RD-G09; PROMPT-016C), a sibling of {@link OrderExpiry} with
 * the same interval. The deadlines are columns, so a restart only delays the next run; nothing depends on an in-memory
 * timer or on the customer keeping Telegram open.
 *
 * <ul>
 *   <li>Payment deadline passed while Awaiting payment, Pending verification or Verification failed → Reconciliation
 *       required, reservations on hold.</li>
 *   <li>Reconciliation deadline passed: Reconciliation required → Expired (order Expired, reservations released once) or
 *       Reconciliation escalated (undecided customer report); Mismatch reconciliation → escalation recorded only.</li>
 *   <li>Confirmed orders still UNPAID (confirmed under PROMPT-016B, synthetic data) are made payable once.</li>
 * </ul>
 * Each due order is handled in its own tenant transaction that locks the order row and re-checks status and deadline, so
 * competing runs (several instances, a retried run, a simultaneous seller verification) produce exactly one transition and
 * one reservation release; the loser sees a changed row and does nothing.
 */
@Component
public class PaymentDeadlines {

    private static final Logger log = LoggerFactory.getLogger(PaymentDeadlines.class);
    static final int BATCH = 100;
    static final int LEGACY_BATCH = 20;
    static final java.time.Duration LEGACY_RETRY_AFTER = java.time.Duration.ofHours(1);
    /** Legacy orders that failed in this process, with the time of the failure (in memory; a restart retries them). */
    private final java.util.Map<UUID, Instant> legacyFailures = new java.util.concurrent.ConcurrentHashMap<>();

    private record Due(UUID storeId, UUID orderId) {
    }

    private final JdbcClient jdbc;
    private final TenantTransactions tenants;
    private final OrderRecords records;
    private final OrderSettlement settlement;
    private final Clock clock;

    public PaymentDeadlines(JdbcClient jdbc, TenantTransactions tenants, OrderRecords records, OrderSettlement settlement, Clock clock) {
        this.jdbc = jdbc;
        this.tenants = tenants;
        this.records = records;
        this.settlement = settlement;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${telecart.orders.expiry-interval:30s}", initialDelayString = "${telecart.orders.expiry-interval:30s}")
    public void run() {
        processDue();
    }

    /** Handles every order due now, in batches; returns how many changed. */
    public int processDue() {
        int changed = 0;
        for (int round = 0; round < 50; round++) {
            Instant now = clock.instant();
            List<Due> due = tenants.inPlatformScope(() -> jdbc.sql("""
                    SELECT store_id, id FROM (
                        (SELECT store_id, id, payment_deadline AS due FROM customer_order
                          WHERE status = 'CONFIRMED' AND payment_status IN ('AWAITING_PAYMENT', 'PENDING_VERIFICATION', 'VERIFICATION_FAILED')
                            AND payment_deadline <= :now ORDER BY payment_deadline LIMIT :lim)
                        UNION ALL
                        (SELECT store_id, id, reconciliation_deadline AS due FROM customer_order
                          WHERE status = 'CONFIRMED' AND payment_status = 'RECONCILIATION_REQUIRED' AND reconciliation_deadline <= :now
                          ORDER BY reconciliation_deadline LIMIT :lim)
                        UNION ALL
                        (SELECT o.store_id, o.id, o.reconciliation_deadline AS due FROM customer_order o
                          WHERE o.status = 'CONFIRMED' AND o.payment_status = 'MISMATCH_RECONCILIATION' AND o.reconciliation_deadline <= :now
                            AND NOT EXISTS (SELECT 1 FROM order_payment_event e WHERE e.store_id = o.store_id AND e.order_id = o.id
                                             AND e.kind = 'RECONCILIATION_ESCALATED')
                          ORDER BY o.reconciliation_deadline LIMIT :lim)
                    ) d ORDER BY due LIMIT :lim
                    """).param("now", Timestamp.from(now)).param("lim", BATCH)
                    .query((rs, n) -> new Due(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class))).list());
            int thisRound = 0;
            for (Due d : due) {
                try {
                    if (processOne(d.storeId(), d.orderId())) {
                        thisRound++;
                    }
                } catch (RuntimeException e) {
                    log.warn("Payment deadline step failed for an order (store {}): {}", d.storeId(), e.getClass().getSimpleName());
                }
            }
            changed += thisRound;
            if (due.size() < BATCH || thisRound == 0) {
                break;
            }
        }
        changed += legacySweep();
        if (changed > 0) {
            log.info("Payment deadlines changed {} orders", changed);
        }
        return changed;
    }

    /**
     * M4: legacy Confirmed + UNPAID orders, after the deadline steps and bounded ({@value #LEGACY_BATCH} per run, oldest
     * confirmation first), so they can never starve real deadlines. An order that failed in this process within the last
     * hour (for example its online method is not available now) is skipped; each order is isolated.
     */
    int legacySweep() {
        Instant now = clock.instant();
        legacyFailures.values().removeIf(at -> at.isBefore(now.minus(LEGACY_RETRY_AFTER)));
        List<Due> legacy = tenants.inPlatformScope(() -> jdbc.sql("""
                SELECT store_id, id FROM customer_order WHERE status = 'CONFIRMED' AND payment_status = 'UNPAID'
                 ORDER BY confirmed_at, id LIMIT :lim
                """).param("lim", LEGACY_BATCH + legacyFailures.size())
                .query((rs, n) -> new Due(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class))).list());
        int changed = 0;
        int tried = 0;
        for (Due d : legacy) {
            if (tried == LEGACY_BATCH) {
                break;
            }
            if (legacyFailures.containsKey(d.orderId())) {
                continue;
            }
            tried++;
            try {
                if (processOne(d.storeId(), d.orderId())) {
                    changed++;
                }
            } catch (RuntimeException e) {
                legacyFailures.put(d.orderId(), now);
                log.warn("Legacy payable step failed for an order (store {}): {}", d.storeId(),
                        e instanceof BusinessRuleViolation b ? b.code() : e.getClass().getSimpleName());
            }
        }
        return changed;
    }

    /** One order, under its row lock. Returns false when nothing was due or another transition got there first. */
    public boolean processOne(UUID storeId, UUID orderId) {
        return tenants.inTenant(storeId, () -> records.byId(storeId, orderId, true).map(o -> {
            Instant now = clock.instant();
            return switch (o.paymentStatus()) {
                case "AWAITING_PAYMENT", "PENDING_VERIFICATION", "VERIFICATION_FAILED" -> settlement.startReconciliation(o, now);
                case "RECONCILIATION_REQUIRED", "MISMATCH_RECONCILIATION" -> settlement.endReconciliation(o, now);
                case "UNPAID" -> settlement.makeLegacyPayable(o);
                default -> false;
            };
        }).orElse(false));
    }
}
