package com.telecart.platform.crypto;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SecretBoxTest {

    private static String key() {
        return Base64.getEncoder().encodeToString(new SecureRandom().generateSeed(32));
    }

    @Test
    void sealsWithAuthenticatedEncryptionBoundToItsPurpose() {
        SecretBox box = new SecretBox(new CryptoProperties("k1:" + key(), "k1"));
        byte[] plain = "totp-secret-bytes".getBytes(StandardCharsets.UTF_8);
        byte[] sealed = box.seal(plain, "admin-mfa-secret:1");
        assertThat(new String(sealed, StandardCharsets.ISO_8859_1)).doesNotContain("totp-secret");
        assertThat(box.seal(plain, "admin-mfa-secret:1")).isNotEqualTo(sealed); // fresh nonce
        assertThat(box.open(sealed, "admin-mfa-secret:1")).isEqualTo(plain);
        assertThatThrownBy(() -> box.open(sealed, "admin-mfa-secret:2")).isInstanceOf(IllegalStateException.class);
        sealed[sealed.length - 1] ^= 1;
        assertThatThrownBy(() -> box.open(sealed, "admin-mfa-secret:1")).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void supportsKeyRotation() {
        String k1 = key();
        SecretBox old = new SecretBox(new CryptoProperties("k1:" + k1, "k1"));
        byte[] sealed = old.seal(new byte[] {1, 2, 3}, "p");
        SecretBox rotated = new SecretBox(new CryptoProperties("k1:" + k1 + ",k2:" + key(), "k2"));
        assertThat(rotated.open(sealed, "p")).containsExactly(1, 2, 3);
        assertThat(rotated.open(rotated.seal(new byte[] {4}, "p"), "p")).containsExactly(4);
        SecretBox withoutOldKey = new SecretBox(new CryptoProperties("k2:" + key(), "k2"));
        assertThatThrownBy(() -> withoutOldKey.open(sealed, "p")).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void rejectsWeakOrMalformedKeys() {
        assertThatThrownBy(() -> new SecretBox(new CryptoProperties("k1:" + Base64.getEncoder().encodeToString(new byte[16]), "k1")))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new SecretBox(new CryptoProperties("k1:" + key(), "k9"))).isInstanceOf(IllegalStateException.class);
    }
}
