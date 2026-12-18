package com.telecart.platform.crypto;

import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;

/**
 * AES-256-GCM authenticated encryption with a key ring. Output format:
 * {@code keyIdLength(1) | keyId | nonce(12) | ciphertext+tag}. A fresh random 96-bit nonce is used
 * for every encryption. The associated data binds a ciphertext to its purpose (for example
 * {@code "admin-mfa-secret:<adminId>"}), so it cannot be moved to another record.
 */
@Component
public class SecretBox {

    private static final int NONCE_BYTES = 12;
    private static final int TAG_BITS = 128;

    private final Map<String, SecretKey> keys = new HashMap<>();
    private final String activeKeyId;
    private final SecureRandom random = new SecureRandom();

    public SecretBox(CryptoProperties properties) {
        for (String entry : properties.keys().split(",")) {
            String[] parts = entry.trim().split(":", 2);
            if (parts.length != 2) {
                throw new IllegalStateException("Invalid encryption key entry (expected keyId:base64)");
            }
            byte[] raw = Base64.getDecoder().decode(parts[1].trim());
            if (raw.length != 32) {
                throw new IllegalStateException("Encryption key " + parts[0] + " must be 32 bytes (256 bits)");
            }
            keys.put(parts[0].trim(), new SecretKeySpec(raw, "AES"));
        }
        if (!keys.containsKey(properties.activeKeyId())) {
            throw new IllegalStateException("Active encryption key id is not in the key ring");
        }
        this.activeKeyId = properties.activeKeyId();
    }

    /** Purpose-specific key derived from the active key (HMAC-SHA-256), e.g. for keyed digests. */
    public byte[] derivedKey(String purpose) {
        return Digests.hmacSha256(keys.get(activeKeyId).getEncoded(), ("telecart-derived-key:" + purpose).getBytes(StandardCharsets.UTF_8));
    }

    public byte[] seal(byte[] plaintext, String associatedData) {
        try {
            byte[] nonce = new byte[NONCE_BYTES];
            random.nextBytes(nonce);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, keys.get(activeKeyId), new GCMParameterSpec(TAG_BITS, nonce));
            cipher.updateAAD(associatedData.getBytes(StandardCharsets.UTF_8));
            byte[] ciphertext = cipher.doFinal(plaintext);
            byte[] id = activeKeyId.getBytes(StandardCharsets.US_ASCII);
            return ByteBuffer.allocate(1 + id.length + NONCE_BYTES + ciphertext.length)
                    .put((byte) id.length).put(id).put(nonce).put(ciphertext).array();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Encryption failed", e);
        }
    }

    public byte[] open(byte[] sealed, String associatedData) {
        try {
            ByteBuffer buffer = ByteBuffer.wrap(sealed);
            byte[] id = new byte[buffer.get()];
            buffer.get(id);
            SecretKey key = keys.get(new String(id, StandardCharsets.US_ASCII));
            if (key == null) {
                throw new IllegalStateException("Unknown encryption key id");
            }
            byte[] nonce = new byte[NONCE_BYTES];
            buffer.get(nonce);
            byte[] ciphertext = new byte[buffer.remaining()];
            buffer.get(ciphertext);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, nonce));
            cipher.updateAAD(associatedData.getBytes(StandardCharsets.UTF_8));
            return cipher.doFinal(ciphertext);
        } catch (GeneralSecurityException | RuntimeException e) {
            throw new IllegalStateException("Decryption failed (wrong key, tampered data or wrong purpose)");
        }
    }
}
