package com.telecart.platform.crypto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Encryption key ring (IMP-004 {@code TELECART_ENCRYPTION_KEYS}): comma-separated
 * {@code keyId:base64(32 bytes)} entries; {@code activeKeyId} encrypts new data, all listed keys
 * can decrypt (rotation). Keys live outside the database and outside source control.
 */
@Validated
@ConfigurationProperties(prefix = "telecart.crypto")
public record CryptoProperties(
        @NotBlank(message = "TELECART_ENCRYPTION_KEYS must be set") String keys,
        @NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{1,16}") String activeKeyId) {
}
