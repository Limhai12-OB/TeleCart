package com.telecart.identity.seller;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Request and response bodies of the seller authentication API (contract TD-019). */
public final class SellerAuthDtos {

    private SellerAuthDtos() {
    }

    public record SellerRegistration(@NotBlank @Size(max = 500) String username,
                                     @NotNull @Size(min = 1, max = 256) String password,
                                     @NotBlank @Size(max = 254) String recoveryEmail,
                                     @NotBlank @Size(max = 500) String acceptedTermsVersion) {
        @Override
        public String toString() {
            return "SellerRegistration[username=" + username + "]";
        }
    }

    public record SellerLogin(@NotBlank @Size(max = 500) String username,
                              @NotNull @Size(min = 1, max = 256) String password,
                              Boolean rememberDevice) {
        @Override
        public String toString() {
            return "SellerLogin[username=" + username + "]";
        }
    }

    public record PasswordConfirmation(@NotNull @Size(min = 1, max = 256) String password) {
        @Override
        public String toString() {
            return "PasswordConfirmation[<redacted>]";
        }
    }

    public record PasswordChange(@NotNull @Size(min = 1, max = 256) String currentPassword,
                                 @NotNull @Size(min = 1, max = 256) String newPassword) {
        @Override
        public String toString() {
            return "PasswordChange[<redacted>]";
        }
    }

    public record PasswordResetRequest(@NotBlank @Size(max = 500) String usernameOrEmail) {
    }

    public record PasswordResetCompletion(@NotNull @Size(min = 1, max = 256) String token,
                                          @NotNull @Size(min = 1, max = 256) String newPassword) {
        @Override
        public String toString() {
            return "PasswordResetCompletion[<redacted>]";
        }
    }

    public record RecoveryEmailChange(@NotBlank @Size(max = 254) String recoveryEmail) {
    }

    public record TokenConfirmation(@NotNull @Size(min = 1, max = 256) String token) {
        @Override
        public String toString() {
            return "TokenConfirmation[<redacted>]";
        }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record SellerSessionState(String state, UUID sellerId, String username, Boolean emailVerified,
                                     Instant idleExpiresAt, Instant absoluteExpiresAt, Instant recentAuthenticationUntil,
                                     String csrfToken, Boolean remembered) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record SessionInfo(UUID sessionId, Instant createdAt, Instant lastActivityAt, boolean remembered, boolean current,
                              String deviceLabel, String kind) {
    }

    public record SessionList(List<SessionInfo> items) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record SellerAccountView(UUID sellerId, String username, String recoveryEmailMasked, boolean recoveryEmailVerified,
                                    String verification, String restriction, boolean telegramVerified, boolean phoneVerified,
                                    String rejectionReason) {
    }
}
