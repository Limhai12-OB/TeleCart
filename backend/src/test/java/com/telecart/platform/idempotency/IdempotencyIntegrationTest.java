package com.telecart.platform.idempotency;

import com.telecart.support.PostgresTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(properties = "telecart.environment=test")
class IdempotencyIntegrationTest extends PostgresTestSupport {

    @Autowired
    IdempotencyGuard guard;

    @Autowired
    TransactionTemplate tx;

    @Test
    void newThenInProgressThenReplayThenMismatch() {
        UUID actor = UUID.randomUUID();
        UUID key = UUID.randomUUID();
        byte[] hash = IdempotencyGuard.hash("{\"quantity\":1}");
        Duration ttl = Duration.ofHours(24);

        assertThat(tx.execute(s -> guard.begin(IdempotencyScope.SELLER, actor, key, "op", hash, ttl)).outcome())
                .isEqualTo(IdempotencyGuard.Outcome.NEW);
        assertThat(tx.execute(s -> guard.begin(IdempotencyScope.SELLER, actor, key, "op", hash, ttl)).outcome())
                .isEqualTo(IdempotencyGuard.Outcome.IN_PROGRESS);

        UUID resource = UUID.randomUUID();
        tx.executeWithoutResult(s -> guard.complete(IdempotencyScope.SELLER, actor, key, 201, "{\"id\":1}", resource));
        IdempotencyGuard.Result replay = tx.execute(s -> guard.begin(IdempotencyScope.SELLER, actor, key, "op", hash, ttl));
        assertThat(replay.outcome()).isEqualTo(IdempotencyGuard.Outcome.REPLAY);
        assertThat(replay.storedStatus()).isEqualTo(201);
        assertThat(replay.resourceId()).isEqualTo(resource);

        byte[] other = IdempotencyGuard.hash("{\"quantity\":2}");
        assertThat(tx.execute(s -> guard.begin(IdempotencyScope.SELLER, actor, key, "op", other, ttl)).outcome())
                .isEqualTo(IdempotencyGuard.Outcome.KEY_REUSED_WITH_DIFFERENT_REQUEST);
        assertThat(tx.execute(s -> guard.begin(IdempotencyScope.CUSTOMER, actor, key, "op", hash, ttl)).outcome())
                .as("keys are scoped by realm").isEqualTo(IdempotencyGuard.Outcome.NEW);
    }
}
