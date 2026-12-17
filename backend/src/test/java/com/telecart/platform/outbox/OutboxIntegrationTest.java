package com.telecart.platform.outbox;

import com.telecart.support.PostgresTestSupport;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest(properties = "telecart.environment=test")
class OutboxIntegrationTest extends PostgresTestSupport {

    @Autowired
    OutboxWriter writer;

    @Autowired
    OutboxStore store;

    @Autowired
    TransactionTemplate tx;

    @Autowired
    JdbcClient jdbc;

    @BeforeEach
    void drainPending() {
        // Isolate tests from each other: complete anything left by earlier tests.
        jdbc.sql("UPDATE outbox_event SET status = 'DONE', processed_at = now(), claimed_by = NULL, claimed_until = NULL WHERE status <> 'DONE'").update();
    }

    private OutboxEventDraft draft(UUID aggregate) {
        return new OutboxEventDraft("platform.test.happened", 1, "test", aggregate, null, null, "{\"n\":1}", null);
    }

    private String status(UUID id) {
        return jdbc.sql("SELECT status FROM outbox_event WHERE id = :id").param("id", id).query(String.class).single();
    }

    @Test
    void eventsArePersistedOnlyWithTheirTransaction() {
        UUID committed = tx.execute(s -> writer.append(draft(UUID.randomUUID())));
        assertThat(status(committed)).isEqualTo("PENDING");

        UUID[] rolledBack = new UUID[1];
        assertThatThrownBy(() -> tx.executeWithoutResult(s -> {
            rolledBack[0] = writer.append(draft(UUID.randomUUID()));
            throw new IllegalStateException("rollback");
        })).hasMessage("rollback");
        assertThat(jdbc.sql("SELECT count(*) FROM outbox_event WHERE id = :id").param("id", rolledBack[0])
                .query(Long.class).single()).isZero();

        assertThatThrownBy(() -> writer.append(draft(UUID.randomUUID())))
                .isInstanceOf(IllegalTransactionStateException.class);
    }

    @Test
    void claimCompleteAndRetryLifecycle() {
        UUID id = tx.execute(s -> writer.append(draft(UUID.randomUUID())));
        List<ClaimedOutboxEvent> claimed = store.claimDue("worker-1", 10, Duration.ofSeconds(60));
        assertThat(claimed).extracting(ClaimedOutboxEvent::id).containsExactly(id);
        assertThat(claimed.get(0).attempts()).isEqualTo(1);
        assertThat(store.claimDue("worker-2", 10, Duration.ofSeconds(60))).isEmpty();

        assertThat(store.markAttemptFailed(id, "worker-1", "x".repeat(900), Duration.ZERO, 2)).isTrue();
        assertThat(status(id)).isEqualTo("PENDING");
        assertThat(jdbc.sql("SELECT length(last_error) FROM outbox_event WHERE id = :id").param("id", id)
                .query(Integer.class).single()).isEqualTo(500);

        assertThat(store.claimDue("worker-1", 10, Duration.ofSeconds(60))).hasSize(1);
        assertThat(store.markAttemptFailed(id, "worker-1", "again", Duration.ZERO, 2)).isTrue();
        assertThat(status(id)).as("max attempts reached").isEqualTo("FAILED");

        UUID done = tx.execute(s -> writer.append(draft(UUID.randomUUID())));
        store.claimDue("worker-1", 10, Duration.ofSeconds(60));
        assertThat(store.markDone(done, "worker-other")).as("only the claiming worker completes").isFalse();
        assertThat(store.markDone(done, "worker-1")).isTrue();
        assertThat(status(done)).isEqualTo("DONE");
    }

    @Test
    void eventsOfOneAggregateAreClaimedInOrder() {
        UUID aggregate = UUID.randomUUID();
        UUID first = tx.execute(s -> writer.append(draft(aggregate)));
        UUID second = tx.execute(s -> writer.append(draft(aggregate)));
        assertThat(store.claimDue("w", 10, Duration.ofSeconds(60))).extracting(ClaimedOutboxEvent::id).containsExactly(first);
        store.markDone(first, "w");
        assertThat(store.claimDue("w", 10, Duration.ofSeconds(60))).extracting(ClaimedOutboxEvent::id).containsExactly(second);
    }

    @Test
    void concurrentWorkersClaimDisjointEvents() throws Exception {
        for (int i = 0; i < 40; i++) {
            tx.executeWithoutResult(s -> writer.append(draft(UUID.randomUUID())));
        }
        ExecutorService pool = Executors.newFixedThreadPool(4);
        try {
            List<Callable<List<ClaimedOutboxEvent>>> workers = List.of(
                    () -> store.claimDue("w1", 15, Duration.ofSeconds(60)),
                    () -> store.claimDue("w2", 15, Duration.ofSeconds(60)),
                    () -> store.claimDue("w3", 15, Duration.ofSeconds(60)),
                    () -> store.claimDue("w4", 15, Duration.ofSeconds(60)));
            Set<UUID> seen = new HashSet<>();
            int total = 0;
            for (Future<List<ClaimedOutboxEvent>> f : pool.invokeAll(workers)) {
                for (ClaimedOutboxEvent e : f.get()) {
                    total++;
                    seen.add(e.id());
                }
            }
            assertThat(total).isEqualTo(seen.size()).isEqualTo(40);
        } finally {
            pool.shutdownNow();
        }
    }
}
