package com.telecart.identity.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.time.Duration;
import java.util.Map;

/**
 * Security parameters (OI-036 reconciliation, Checkpoint I5). Values are configuration, validated
 * at startup; defaults live in application.yml. Bounds below are hard limits taken from approved
 * requirements (RD-B03, RD-B11, RD-D08) and NIST SP 800-63B rev. 4.
 */
@Validated
@ConfigurationProperties(prefix = "telecart.identity")
public record IdentityProperties(
        @NotNull @Valid Password password,
        @NotNull @Valid Seller seller,
        @NotNull @Valid Admin admin,
        @NotNull Duration recentAuthentication,
        @NotNull Duration passwordResetToken,
        @NotNull Duration emailVerificationToken,
        @NotNull @Valid Totp totp,
        @Min(5) @Max(20) int recoveryCodes,
        @NotNull @Valid Telegram telegram,
        @NotNull @Valid Cookies cookies,
        @NotNull @Valid Urls urls,
        @NotEmpty Map<String, @Valid ThrottlePolicy> throttle,
        @NotBlank String currentTermsVersion) {

    public record Password(@Min(15) int minLength, @Min(64) @Max(256) int maxLength,
                           @Min(19456) int argon2MemoryKib, @Min(1) int argon2Iterations, @Min(1) @Max(8) int argon2Parallelism) {
    }

    public record Seller(@NotNull Duration idleTimeout, @NotNull Duration absoluteTimeout, @NotNull Duration rememberedDevice) {
        @AssertTrue(message = "seller idle timeout must be <= 30 minutes and absolute timeout <= 24 hours (RD-B03, NIST AAL2)")
        public boolean isWithinApprovedBounds() {
            return idleTimeout != null && absoluteTimeout != null && rememberedDevice != null
                    && idleTimeout.compareTo(Duration.ofMinutes(30)) <= 0 && absoluteTimeout.compareTo(Duration.ofHours(24)) <= 0
                    && rememberedDevice.compareTo(Duration.ofDays(30)) <= 0;
        }
    }

    public record Admin(@NotNull Duration idleTimeout, @NotNull Duration absoluteTimeout, @NotNull Duration challengeTimeout,
                        @NotNull Duration enrolmentTimeout, @NotNull Duration stepUp,
                        @Min(1) @Max(10) int maxChallengeFailures) {
        @AssertTrue(message = "administrator idle timeout must be <= 15 minutes and absolute timeout <= 8 hours")
        public boolean isWithinApprovedBounds() {
            return idleTimeout != null && absoluteTimeout != null
                    && idleTimeout.compareTo(Duration.ofMinutes(15)) <= 0 && absoluteTimeout.compareTo(Duration.ofHours(8)) <= 0;
        }
    }

    public record Totp(@Min(6) @Max(8) int digits, @NotNull Duration period, @Min(0) @Max(1) int allowedPastSteps) {
    }

    public record Telegram(String botToken, @NotNull Duration maxInitDataAge, @NotNull Duration allowedFutureSkew,
                           @NotNull Duration customerSession, @Min(512) @Max(16384) int maxInitDataBytes) {
        @AssertTrue(message = "Telegram init data age must be <= 5 minutes and customer sessions <= 24 hours (RD-B11)")
        public boolean isWithinApprovedBounds() {
            return maxInitDataAge != null && customerSession != null
                    && maxInitDataAge.compareTo(Duration.ofMinutes(5)) <= 0 && customerSession.compareTo(Duration.ofHours(24)) <= 0;
        }

        public boolean configured() {
            return botToken != null && botToken.matches("^[0-9]{3,20}:[A-Za-z0-9_-]{20,}$");
        }
    }

    public record Cookies(boolean secure, @NotBlank String sellerSessionName, @NotBlank String sellerSessionPath,
                          @NotBlank String adminSessionName, @NotBlank String adminSessionPath,
                          @NotBlank String deviceName, @NotBlank String devicePath, @NotBlank String csrfName) {
    }

    public record Urls(@NotBlank String sellerApp, @NotBlank String adminApp) {
    }

    public record ThrottlePolicy(@Min(1) int maxAttempts, @NotNull Duration window, @NotNull Duration block, @NotNull Duration maxBlock) {
    }
}
