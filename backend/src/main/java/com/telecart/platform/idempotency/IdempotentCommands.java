package com.telecart.platform.idempotency;

import com.telecart.platform.web.BusinessRuleViolation;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

import java.time.Duration;
import java.util.UUID;
import java.util.function.Supplier;

/**
 * Runs a command at most once per {@code Idempotency-Key} (TD-013 §4). The key is reserved in
 * its own transaction; the command runs; its response is stored. A repeat with the same key and
 * request returns the stored response; a different request with the same key is refused; a
 * failed command releases the key so the client may retry.
 */
@Component
public class IdempotentCommands {

    private static final Duration RETENTION = Duration.ofHours(24);

    private final IdempotencyGuard guard;
    private final TransactionTemplate separate;
    private final JsonMapper json;

    public IdempotentCommands(IdempotencyGuard guard, PlatformTransactionManager tm, JsonMapper json) {
        this.guard = guard;
        this.separate = new TransactionTemplate(tm);
        this.separate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.json = json;
    }

    public <T> ResponseEntity<T> execute(IdempotencyScope scope, UUID actorId, String keyHeader, String operationId,
                                         Object request, Class<T> responseType, Supplier<ResponseEntity<T>> command) {
        UUID key = parseKey(keyHeader);
        byte[] hash = IdempotencyGuard.hash(operationId + "|" + json.writeValueAsString(request));
        IdempotencyGuard.Result started = separate.execute(s -> guard.begin(scope, actorId, key, operationId, hash, RETENTION));
        switch (started.outcome()) {
            case REPLAY:
                T body = started.storedBodyJson() == null ? null : json.readValue(started.storedBodyJson(), responseType);
                return ResponseEntity.status(started.storedStatus()).header("Idempotency-Replayed", "true").body(body);
            case IN_PROGRESS:
                throw new BusinessRuleViolation(HttpStatus.CONFLICT, "IDEMPOTENCY_KEY_IN_USE",
                        "The same request is still being processed. Try again shortly.");
            case KEY_REUSED_WITH_DIFFERENT_REQUEST:
                throw new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "IDEMPOTENCY_KEY_REUSED",
                        "This Idempotency-Key was already used for a different request.");
            default:
                break;
        }
        ResponseEntity<T> response;
        try {
            response = command.get();
        } catch (RuntimeException e) {
            separate.executeWithoutResult(s -> guard.release(scope, actorId, key));
            throw e;
        }
        String stored = response.getBody() == null ? null : json.writeValueAsString(response.getBody());
        separate.executeWithoutResult(s -> guard.complete(scope, actorId, key, response.getStatusCode().value(), stored, null));
        return response;
    }

    static UUID parseKey(String header) {
        if (header == null || header.isBlank()) {
            throw new BusinessRuleViolation(HttpStatus.BAD_REQUEST, "IDEMPOTENCY_KEY_REQUIRED",
                    "This operation requires an Idempotency-Key header (UUID).");
        }
        try {
            return UUID.fromString(header.trim());
        } catch (IllegalArgumentException e) {
            throw new BusinessRuleViolation(HttpStatus.BAD_REQUEST, "IDEMPOTENCY_KEY_INVALID", "Idempotency-Key must be a UUID.");
        }
    }
}
