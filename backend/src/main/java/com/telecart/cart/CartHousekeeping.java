package com.telecart.cart;

import com.telecart.platform.tenant.TenantTransactions;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.Clock;

/**
 * Removes carts that have not changed for the retention period (FR-CART-002, RD-E07 proposal of
 * 90 days, OI-008). Cart lines go with their cart (ON DELETE CASCADE). Nothing else is touched.
 */
@Component
public class CartHousekeeping {

    private static final Logger log = LoggerFactory.getLogger(CartHousekeeping.class);

    private final JdbcClient jdbc;
    private final TenantTransactions tenants;
    private final Clock clock;

    public CartHousekeeping(JdbcClient jdbc, TenantTransactions tenants, Clock clock) {
        this.jdbc = jdbc;
        this.tenants = tenants;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${telecart.cart.housekeeping-interval:6h}", initialDelayString = "10m")
    public int purge() {
        int removed = tenants.inPlatformScope(() -> jdbc.sql("DELETE FROM cart WHERE expires_at < :now")
                .param("now", Timestamp.from(clock.instant())).update());
        if (removed > 0) {
            log.info("Cart housekeeping removed {} inactive carts", removed);
        }
        return removed;
    }
}
