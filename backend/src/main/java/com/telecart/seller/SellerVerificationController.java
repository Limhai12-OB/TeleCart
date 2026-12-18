package com.telecart.seller;

import com.telecart.identity.RecentAuthentication;
import com.telecart.identity.SellerAccountOperations;
import com.telecart.identity.TeleCartPrincipal;
import com.telecart.platform.idempotency.IdempotencyScope;
import com.telecart.platform.idempotency.IdempotentCommands;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.UUID;

/** startPhoneVerification, confirmPhoneVerification, submitVerification (TD-019 "Seller onboarding"). */
@RestController
@RequestMapping("/api/v1/seller/verification")
public class SellerVerificationController {

    public record PhoneChallengeCreate(@NotBlank @Size(max = 32) String phoneE164, @Size(max = 24) String method) {
    }

    @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL)
    public record PhoneChallengeView(UUID challengeId, Instant expiresAt, String method, String telegramLink) {
    }

    public record PhoneChallengeConfirm(@NotNull @Size(min = 1, max = 16) String code) {
        @Override
        public String toString() {
            return "PhoneChallengeConfirm[<redacted>]";
        }
    }

    public record VerificationSubmissionCreate(@Size(max = 4000) String note) {
    }

    /** Contract SellerAccount (identity facts plus verification state). */
    @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL)
    public record SellerAccount(UUID sellerId, String username, String recoveryEmailMasked, boolean recoveryEmailVerified,
                                String verification, String restriction, boolean telegramVerified, boolean phoneVerified,
                                String rejectionReason) {
    }

    private SellerAccount account(SellerVerificationRecord v) {
        SellerAccountOperations.AccountFacts f = accounts.facts(v.sellerId()).orElseThrow();
        return new SellerAccount(f.sellerId(), f.username(), f.recoveryEmailMasked(), f.recoveryEmailVerified(), v.status(),
                f.restriction(), v.telegramVerified(), v.phoneVerified(), v.rejectionReason());
    }

    private final SellerVerificationService service;
    private final RecentAuthentication principals;
    private final IdempotentCommands idempotent;
    private final SellerAccountOperations accounts;

    public SellerVerificationController(SellerVerificationService service, RecentAuthentication principals,
                                        IdempotentCommands idempotent, SellerAccountOperations accounts) {
        this.accounts = accounts;
        this.service = service;
        this.principals = principals;
        this.idempotent = idempotent;
    }

    @PostMapping("/phone-challenges")
    PhoneChallengeView start(@Valid @RequestBody PhoneChallengeCreate body) {
        SellerVerificationService.PhoneChallenge c = service.startPhoneVerification(principals.current().accountId(),
                body.phoneE164(), body.method());
        return new PhoneChallengeView(c.challengeId(), c.expiresAt(), c.method(), c.telegramLink());
    }

    @PostMapping("/phone-challenges/{challengeId}/confirmation")
    SellerAccount confirm(@PathVariable UUID challengeId, @Valid @RequestBody PhoneChallengeConfirm body) {
        return account(service.confirmPhoneVerification(principals.current().accountId(), challengeId, body.code()));
    }

    @PostMapping("/submissions")
    ResponseEntity<SellerAccount> submit(@RequestHeader(value = "Idempotency-Key", required = false) String key,
                                             @Valid @RequestBody(required = false) VerificationSubmissionCreate body) {
        TeleCartPrincipal p = principals.current();
        return idempotent.execute(IdempotencyScope.SELLER, p.accountId(), key, "submitVerification",
                body == null ? "" : body, SellerAccount.class,
                () -> ResponseEntity.status(HttpStatus.CREATED).body(account(service.submit(p.accountId()))));
    }
}
