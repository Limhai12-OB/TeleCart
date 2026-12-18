package com.telecart.platform.storage;

import com.telecart.platform.crypto.Digests;
import com.telecart.platform.crypto.SecretBox;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;
import java.util.UUID;

/**
 * Temporary access tokens for private objects (RD-J02): HMAC-signed, bound to one object and one
 * principal, valid five minutes. The serving endpoint additionally requires the principal's
 * current session, so a leaked link is useless to anyone else. Tokens are never logged.
 */
@Component
public class AccessLinks {

    public static final Duration LIFETIME = Duration.ofMinutes(5);

    public record Grant(UUID objectId, UUID principalId, Instant expiresAt) {
    }

    private final byte[] key;
    private final Clock clock;

    public AccessLinks(SecretBox secrets, Clock clock) {
        this.key = secrets.derivedKey("object-access-links");
        this.clock = clock;
    }

    public String issue(UUID objectId, UUID principalId) {
        long expires = clock.instant().plus(LIFETIME).getEpochSecond();
        String payload = objectId + "." + principalId + "." + expires;
        String body = Base64.getUrlEncoder().withoutPadding().encodeToString(payload.getBytes(StandardCharsets.US_ASCII));
        return body + "." + sign(body);
    }

    public Instant expiryOf(String token) {
        return parse(token).map(Grant::expiresAt).orElseThrow();
    }

    /** A valid, unexpired grant for {@code principalId}, or empty. */
    public Optional<Grant> verify(String token, UUID principalId) {
        return parse(token).filter(g -> g.principalId().equals(principalId)).filter(g -> g.expiresAt().isAfter(clock.instant()));
    }

    private Optional<Grant> parse(String token) {
        if (token == null || token.length() > 300) {
            return Optional.empty();
        }
        int dot = token.lastIndexOf('.');
        if (dot <= 0) {
            return Optional.empty();
        }
        String body = token.substring(0, dot);
        if (!Digests.equal(sign(body).getBytes(StandardCharsets.US_ASCII), token.substring(dot + 1).getBytes(StandardCharsets.US_ASCII))) {
            return Optional.empty();
        }
        try {
            String[] parts = new String(Base64.getUrlDecoder().decode(body), StandardCharsets.US_ASCII).split("\\.");
            return Optional.of(new Grant(UUID.fromString(parts[0]), UUID.fromString(parts[1]), Instant.ofEpochSecond(Long.parseLong(parts[2]))));
        } catch (RuntimeException e) {
            return Optional.empty();
        }
    }

    private String sign(String body) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(Digests.hmacSha256(key, body.getBytes(StandardCharsets.US_ASCII)));
    }
}
