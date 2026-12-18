package com.telecart.identity;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

/**
 * Bounded retention of identity security records (PROMPT-007 §22). Throttle state is removed
 * only after it can no longer affect a decision (no active block, idle for 48 hours, beyond the
 * 24-hour progressive-backoff memory). Ended sessions and used tokens are kept 30 days for
 * investigation, then deleted; audit events are not touched.
 */
@Component
public class IdentityHousekeeping {

    private static final Logger log = LoggerFactory.getLogger(IdentityHousekeeping.class);
    static final Duration THROTTLE_IDLE = Duration.ofHours(48);
    static final Duration RECORD_RETENTION = Duration.ofDays(30);

    private final JdbcClient jdbc;
    private final Clock clock;

    public IdentityHousekeeping(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${telecart.identity.housekeeping-interval:1h}", initialDelayString = "5m")
    @Transactional
    public int purge() {
        Instant now = clock.instant();
        Timestamp throttleCutoff = Timestamp.from(now.minus(THROTTLE_IDLE));
        Timestamp recordCutoff = Timestamp.from(now.minus(RECORD_RETENTION));
        int removed = jdbc.sql("DELETE FROM auth_throttle WHERE updated_at < :c AND (blocked_until IS NULL OR blocked_until < :now)")
                .param("c", throttleCutoff).param("now", Timestamp.from(now)).update();
        removed += jdbc.sql("DELETE FROM telegram_init_data_receipt WHERE expires_at < :now").param("now", Timestamp.from(now)).update();
        removed += jdbc.sql("DELETE FROM one_time_token WHERE expires_at < :c").param("c", recordCutoff).update();
        removed += jdbc.sql("DELETE FROM customer_session WHERE expires_at < :c").param("c", recordCutoff).update();
        removed += jdbc.sql("DELETE FROM auth_session WHERE absolute_expires_at < :c OR (revoked_at IS NOT NULL AND revoked_at < :c)")
                .param("c", recordCutoff).update();
        if (removed > 0) {
            log.info("Identity housekeeping removed {} expired records", removed);
        }
        return removed;
    }
}
