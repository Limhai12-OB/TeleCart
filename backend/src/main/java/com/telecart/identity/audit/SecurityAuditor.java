package com.telecart.identity.audit;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Map;
import java.util.UUID;

/**
 * Identity security events in the audit log. Successful changes are audited in the same
 * transaction ({@link #success}); failures and refusals are audited in a separate transaction
 * ({@link #failure}) so they persist although the operation rolls back. Details must never
 * contain credentials; the recorder additionally redacts sensitive keys.
 */
@Component
public class SecurityAuditor {

    private final AuditRecorder recorder;
    private final TransactionTemplate separate;

    public SecurityAuditor(AuditRecorder recorder, PlatformTransactionManager tm) {
        this.recorder = recorder;
        this.separate = new TransactionTemplate(tm);
        this.separate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    public void success(AuditEntry.ActorType actorType, UUID actorId, String action, String targetType, UUID targetId,
                        Map<String, Object> details) {
        recorder.record(new AuditEntry(actorType, actorId, null, action, targetType,
                targetId == null ? null : targetId.toString(), AuditEntry.Outcome.SUCCESS, null, details));
    }

    public void failure(AuditEntry.ActorType actorType, UUID actorId, String action, String targetType, UUID targetId,
                        String reason) {
        separate.executeWithoutResult(status -> recorder.record(new AuditEntry(actorType, actorId, null, action, targetType,
                targetId == null ? null : targetId.toString(), AuditEntry.Outcome.REFUSED, reason, Map.of())));
    }
}
