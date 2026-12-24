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

    /** Lets a command store its response inside its own transaction (see {@link #executeAtomically}). */
    public interface Completion {
        /** Call inside the command's transaction, after the business change and before commit. */
        void complete(int status, Object body, UUID resourceId);
    }

    /**
     * Like {@link #execute}, but the command stores its own response inside its transaction through {@link Completion}
     * (order submission, PROMPT-016A). The business change and the stored response therefore commit together: a client
     * whose response was lost after the commit gets the stored response on retry, never a second execution. A
     * concurrent request with the same key waits a bounded time for the first to finish and then returns its stored
     * response; if the first failed, the key was released and the waiting request runs the command itself.
     * {@code onNew} runs only for a request that will execute (for example a rate limit that replays must not use up).
     */
    public <T> ResponseEntity<T> executeAtomically(IdempotencyScope scope, UUID actorId, String keyHeader, String operationId,
                                                   Object request, Class<T> responseType, Runnable onNew,
                                                   java.util.function.Function<Completion, ResponseEntity<T>> command) {
        UUID key = parseKey(keyHeader);
        byte[] hash = IdempotencyGuard.hash(operationId + "|" + json.writeValueAsString(request));
        IdempotencyGuard.Result started = null;
        for (int attempt = 0; attempt < WAIT_ATTEMPTS; attempt++) {
            started = separate.execute(s -> guard.begin(scope, actorId, key, operationId, hash, RETENTION));
            if (started.outcome() != IdempotencyGuard.Outcome.IN_PROGRESS) {
                break;
            }
            try {
                Thread.sleep(WAIT_STEP_MILLIS);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                break;
            }
        }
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
            onNew.run();
            response = command.apply((status, responseBody, resourceId) -> guard.complete(scope, actorId, key, status,
                    responseBody == null ? null : json.writeValueAsString(responseBody), resourceId));
        } catch (RuntimeException e) {
            separate.executeWithoutResult(s -> guard.release(scope, actorId, key));
            throw e;
        }
        return response;
    }

    private static final int WAIT_ATTEMPTS = 50;
    private static final long WAIT_STEP_MILLIS = 100;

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
