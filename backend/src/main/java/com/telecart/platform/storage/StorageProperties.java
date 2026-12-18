package com.telecart.platform.storage;

import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Local object storage (development and tests). The root must not be a web-served directory;
 * the default lives outside the repository.
 */
@Validated
@ConfigurationProperties(prefix = "telecart.storage")
public record StorageProperties(@NotBlank String localRoot) {
}
