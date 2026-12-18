package com.telecart.platform.crypto;

import java.security.SecureRandom;
import java.util.Base64;

/** Unpredictable secrets from a CSPRNG, encoded base64url without padding. */
public final class SecureTokens {

    private static final SecureRandom RANDOM = new SecureRandom();

    private SecureTokens() {
    }

    /** 256-bit secret (43 characters). */
    public static String newToken() {
        return random(32);
    }

    public static String random(int bytes) {
        byte[] buffer = new byte[bytes];
        RANDOM.nextBytes(buffer);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(buffer);
    }

    public static byte[] randomBytes(int bytes) {
        byte[] buffer = new byte[bytes];
        RANDOM.nextBytes(buffer);
        return buffer;
    }

    /** SHA-256 digest of a token, as stored in the database. */
    public static byte[] digest(String token) {
        return Digests.sha256(token);
    }
}
