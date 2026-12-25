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
 * Exchange proposal expiry and the single reminder (PROMPT-017.1 §2.6, RD-V04), a sibling of {@link StockHoldExpiry} with the
 * same fixed delay. Due rows are found in platform scope; each is handled in its own tenant transaction that locks the original
 * order row and changes the proposal with a conditional update, so restarts, overlapping runs and a simultaneous customer
 * decision produce exactly one outcome. No in-memory timers; nothing is reserved, so expiry releases nothing.
 */
@Component
public class ExchangeProposalJob {

    private static final Logger log = LoggerFactory.getLogger(ExchangeProposalJob.class);
    static final int BATCH = 100;

    private record Due(UUID storeId, UUID orderId, UUID proposalId) {
    }

    private final JdbcClient jdbc;
    private final TenantTransactions tenants;
    private final OrderRecords records;
    private final ExchangeProposals proposals;
    private final Clock clock;

    ExchangeProposalJob(JdbcClient jdbc, TenantTransactions tenants, OrderRecords records, ExchangeProposals proposals, Clock clock) {
        this.jdbc = jdbc;
        this.tenants = tenants;
        this.records = records;
        this.proposals = proposals;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${telecart.orders.expiry-interval:30s}", initialDelayString = "${telecart.orders.expiry-interval:30s}")
    public void run() {
        expireDue();
        remindDue();
    }

    public int expireDue() {
        return each("""
                SELECT store_id, order_id, id FROM exchange_proposal WHERE status = 'OPEN' AND expires_at <= :now
                 ORDER BY expires_at, id LIMIT :lim
                """, true);
    }

    public int remindDue() {
        return each("""
                SELECT store_id, order_id, id FROM exchange_proposal
                 WHERE status = 'OPEN' AND reminded_at IS NULL AND remind_at <= :now AND expires_at > :now
                 ORDER BY remind_at, id LIMIT :lim
                """, false);
    }

    private int each(String sql, boolean expire) {
        Instant now = clock.instant();
        List<Due> due = tenants.inPlatformScope(() -> jdbc.sql(sql).param("now", Timestamp.from(now)).param("lim", BATCH)
                .query((rs, n) -> new Due(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getObject(3, UUID.class))).list());
        int changed = 0;
        for (Due d : due) {
            try {
                boolean done = tenants.inTenant(d.storeId(), () -> records.byId(d.storeId(), d.orderId(), true)
                        .map(o -> expire ? proposals.expire(o, d.proposalId()) : proposals.remind(o, d.proposalId())).orElse(false));
                if (done) {
                    changed++;
                }
            } catch (RuntimeException e) {
                log.warn("Exchange proposal {} failed (store {}): {}", expire ? "expiry" : "reminder", d.storeId(), e.getClass().getSimpleName());
            }
        }
        return changed;
    }
}
