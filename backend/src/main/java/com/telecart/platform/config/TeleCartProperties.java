package com.telecart.platform.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.util.List;

/**
 * Application configuration validated at startup (IMP-004 §4). Invalid configuration stops the
 * application instead of running with unsafe defaults.
 */
@Validated
@ConfigurationProperties(prefix = "telecart")
public record TeleCartProperties(
        @NotNull @Pattern(regexp = "local|test|ci|staging|production") String environment,
        @NotNull @Valid Cors cors) {

    public record Cors(@NotEmpty List<@Pattern(regexp = "^https?://[A-Za-z0-9.-]+(:[0-9]{1,5})?$") String> allowedOrigins) {
    }

    /** Production and staging must use HTTPS origins only (no wildcard is ever accepted by the pattern). */
    @AssertTrue(message = "Non-local environments must use https:// CORS origins")
    public boolean isOriginPolicySafe() {
        if (cors == null || cors.allowedOrigins() == null || "local".equals(environment)
                || "test".equals(environment) || "ci".equals(environment)) {
            return true;
        }
        return cors.allowedOrigins().stream().allMatch(o -> o.startsWith("https://"));
    }
}
