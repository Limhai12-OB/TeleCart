package com.telecart.audit;

import com.telecart.support.PostgresTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest(properties = "telecart.environment=test")
class AuditRecorderIntegrationTest extends PostgresTestSupport {

    @Autowired
    AuditRecorder recorder;

    @Autowired
    AuditChainVerifier verifier;

    @Autowired
    TransactionTemplate tx;

    @Autowired
    JdbcClient jdbc;

    private AuditEntry entry(String action, Map<String, Object> details) {
        return new AuditEntry(AuditEntry.ActorType.SYSTEM, null, null, action, "platform_setting",
                "platform.maintenance", AuditEntry.Outcome.SUCCESS, "test", details);
    }

    @Test
    void recordsHashChainedEventsWithRedactedDetails() {
        UUID first = tx.execute(s -> recorder.record(entry("platform.setting_checked", Map.of("token", "secret-value"))));
        UUID second = tx.execute(s -> recorder.record(entry("platform.setting_checked", Map.of("count", 1))));

        assertThat(verifier.firstBrokenEvent()).isEmpty();
        String details = jdbc.sql("SELECT details::text FROM audit_event WHERE id = :id").param("id", first)
                .query(String.class).single();
        assertThat(details).contains("[REDACTED]").doesNotContain("secret-value");
        byte[] prev = jdbc.sql("SELECT prev_hash FROM audit_event WHERE id = :id").param("id", second)
                .query(byte[].class).single();
        byte[] firstHash = jdbc.sql("SELECT hash FROM audit_event WHERE id = :id").param("id", first)
                .query(byte[].class).single();
        assertThat(prev).isEqualTo(firstHash);
    }

    @Test
    void auditRequiresTheCallersTransactionAndRollsBackWithIt() {
        assertThatThrownBy(() -> recorder.record(entry("platform.no_transaction", null)))
                .isInstanceOf(IllegalTransactionStateException.class);

        long before = jdbc.sql("SELECT count(*) FROM audit_event").query(Long.class).single();
        assertThatThrownBy(() -> tx.executeWithoutResult(s -> {
            recorder.record(entry("platform.rolled_back", null));
            throw new IllegalStateException("business change failed");
        })).hasMessage("business change failed");
        long after = jdbc.sql("SELECT count(*) FROM audit_event").query(Long.class).single();
        assertThat(after).isEqualTo(before);
    }
}
