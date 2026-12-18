package com.telecart.identity.password;

import com.telecart.identity.config.IdentityProperties;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Argon2id hashing (NFR-SEC-001; OWASP minimum m=19 MiB, t=2, p=1, benchmarked in IM1). The
 * encoded hash carries its parameters, so changing configuration upgrades hashes on next login.
 * A dummy hash is verified for unknown accounts so response time does not reveal existence.
 */
@Component
public class PasswordHasher {

    private final Argon2PasswordEncoder encoder;
    private final String dummyHash;

    public PasswordHasher(IdentityProperties properties) {
        IdentityProperties.Password p = properties.password();
        this.encoder = new Argon2PasswordEncoder(16, 32, p.argon2Parallelism(), p.argon2MemoryKib(), p.argon2Iterations());
        this.dummyHash = encoder.encode(UUID.randomUUID().toString());
    }

    public String hash(String password) {
        return encoder.encode(password);
    }

    public boolean matches(String password, String hash) {
        return encoder.matches(password, hash);
    }

    public boolean needsRehash(String hash) {
        return encoder.upgradeEncoding(hash);
    }

    /** Performs a full verification against a dummy hash (timing equalization); always false. */
    public boolean matchesNothing(String password) {
        encoder.matches(password, dummyHash);
        return false;
    }
}
