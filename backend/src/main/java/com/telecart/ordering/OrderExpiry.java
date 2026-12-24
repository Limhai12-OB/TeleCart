package com.telecart.ordering;

import com.telecart.platform.tenant.TenantTransactions;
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
 * Expires order requests whose seller confirmation deadline has passed (FR-ORDER-008, SM-04 "Confirmation deadline
 * passed"). Durable: the deadline is a column, so a restart only delays the next run; nothing depends on an in-memory
 * timer or on the customer keeping Telegram open.
 *
 * <p>Each due order is handled in its own tenant transaction that locks the order row and re-checks status and deadline,
 * so concurrent runs (several instances, a retried run, a simultaneous customer cancellation) produce exactly one
 * transition and one reservation release; the loser sees a non-pending row and does nothing.
 */
@Component
public class OrderExpiry {

    private static final Logger log = LoggerFactory.getLogger(OrderExpiry.class);
    static final int BATCH = 100;

    private record Due(UUID storeId, UUID orderId) {
    }

    private final JdbcClient jdbc;
    private final TenantTransactions tenants;
    private final OrderRecords records;
    private final OrderTransitions transitions;
    private final Clock clock;

    public OrderExpiry(JdbcClient jdbc, TenantTransactions tenants, OrderRecords records, OrderTransitions transitions, Clock clock) {
        this.jdbc = jdbc;
        this.tenants = tenants;
        this.records = records;
        this.transitions = transitions;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${telecart.orders.expiry-interval:30s}", initialDelayString = "${telecart.orders.expiry-interval:30s}")
    public void run() {
        expireDue();
    }

    /** Expires every order due now, in batches; returns how many this call expired. */
    public int expireDue() {
        int expired = 0;
        for (int round = 0; round < 50; round++) {
            Instant now = clock.instant();
            List<Due> due = tenants.inPlatformScope(() -> jdbc.sql("""
                    SELECT store_id, id FROM customer_order WHERE status = 'PENDING_CONFIRMATION' AND confirmation_deadline <= :now
                     ORDER BY confirmation_deadline LIMIT :lim
                    """).param("now", Timestamp.from(now)).param("lim", BATCH)
                    .query((rs, n) -> new Due(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class))).list());
            int thisRound = 0;
            for (Due d : due) {
                try {
                    if (expireOne(d.storeId(), d.orderId())) {
                        thisRound++;
                    }
                } catch (RuntimeException e) {
                    log.warn("Order expiry failed for an order (store {}): {}", d.storeId(), e.getClass().getSimpleName());
                }
            }
            expired += thisRound;
            if (due.size() < BATCH || thisRound == 0) {
                break;
            }
        }
        if (expired > 0) {
            log.info("Order expiry ended {} order requests past their confirmation deadline", expired);
        }
        return expired;
    }

    /** One order, under its row lock. Returns false when another transition got there first. */
    public boolean expireOne(UUID storeId, UUID orderId) {
        return tenants.inTenant(storeId, () -> records.byId(storeId, orderId, true)
                .filter(o -> "PENDING_CONFIRMATION".equals(o.status()) && !o.confirmationDeadline().isAfter(clock.instant()))
                .map(o -> {
                    transitions.expire(o);
                    return true;
                }).orElse(false));
    }
}
