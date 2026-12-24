package com.telecart.ordering;

import com.telecart.platform.crypto.Digests;
import com.telecart.platform.crypto.SecretBox;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.UUID;

/**
 * RD-T03 pickup codes: 6 random digits from {@link SecureRandom}, stored only as SecretBox ciphertext bound to the order
 * (associated data), compared in constant time. The code is never logged, never sent in Telegram and never shown to the
 * seller; the customer sees it in My orders while the order is Ready for pickup.
 */
final class PickupCodes {

    static final int MAX_FAILURES = 5;
    static final java.time.Duration LOCK = java.time.Duration.ofMinutes(15);
    private static final SecureRandom RANDOM = new SecureRandom();

    private PickupCodes() {
    }

    static String generate() {
        return String.format("%06d", RANDOM.nextInt(1_000_000));
    }

    static byte[] seal(SecretBox secrets, UUID orderId, String code) {
        return secrets.seal(code.getBytes(StandardCharsets.US_ASCII), aad(orderId));
    }

    static String open(SecretBox secrets, UUID orderId, byte[] sealed) {
        return new String(secrets.open(sealed, aad(orderId)), StandardCharsets.US_ASCII);
    }

    static boolean matches(SecretBox secrets, UUID orderId, byte[] sealed, String candidate) {
        byte[] expected = secrets.open(sealed, aad(orderId));
        return Digests.equal(expected, candidate.getBytes(StandardCharsets.US_ASCII));
    }

    private static String aad(UUID orderId) {
        return "order_pickup_code:" + orderId;
    }
}
