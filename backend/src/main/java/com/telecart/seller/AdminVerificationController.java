package com.telecart.seller;

import com.telecart.identity.RecentAuthentication;
import com.telecart.identity.SellerAccountOperations;
import com.telecart.identity.TeleCartPrincipal;
import com.telecart.platform.idempotency.IdempotencyScope;
import com.telecart.platform.idempotency.IdempotentCommands;
import com.telecart.platform.web.BusinessRuleViolation;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.UUID;

/** listVerificationQueue, getVerificationSubmission, decideVerificationSubmission (FR-ADMIN-001, FR-ONB-004). */
@RestController
@RequestMapping("/api/v1/admin/verification-submissions")
public class AdminVerificationController {

    /** Contract VerificationSubmission plus the optional IM2 additions username and rejectionReason (reported). */
    @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL)
    public record VerificationSubmission(UUID submissionId, UUID sellerId, String username, String status, Instant telegramVerifiedAt,
                                         Instant phoneVerifiedAt, String phoneMasked, String phoneMethod, Instant submittedAt,
                                         String rejectionReason) {
    }

    public record VerificationSubmissionPage(List<VerificationSubmission> items, String nextCursor) {
    }

    public record DecisionRequest(@NotNull @Pattern(regexp = "APPROVE|REJECT|DECLINE|DEFER|COMPLETE") String decision, @Size(max = 100) String reasonCode,
                                  @Size(max = 4000) String note) {
    }

    private final SellerVerificationRepository repository;
    private final SellerVerificationService service;
    private final SellerAccountOperations accounts;
    private final RecentAuthentication principals;
    private final IdempotentCommands idempotent;

    public AdminVerificationController(SellerVerificationRepository repository, SellerVerificationService service,
                                       SellerAccountOperations accounts, RecentAuthentication principals,
                                       IdempotentCommands idempotent) {
        this.repository = repository;
        this.service = service;
        this.accounts = accounts;
        this.principals = principals;
        this.idempotent = idempotent;
    }

    @GetMapping
    VerificationSubmissionPage queue(@RequestParam(defaultValue = "PENDING_REVIEW") String status,
                                     @RequestParam(required = false) String cursor, @RequestParam(defaultValue = "25") int limit) {
        if (!List.of("PENDING_REVIEW", "APPROVED", "REJECTED", "REVOKED").contains(status)) {
            throw new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "VALIDATION_FAILED", "Unknown status filter.");
        }
        int size = Math.max(1, Math.min(limit, 100));
        Instant after = null;
        UUID afterId = null;
        if (cursor != null && !cursor.isBlank()) {
            try {
                String[] parts = new String(Base64.getUrlDecoder().decode(cursor), StandardCharsets.US_ASCII).split("\\|");
                after = Instant.parse(parts[0]);
                afterId = UUID.fromString(parts[1]);
            } catch (RuntimeException e) {
                throw new BusinessRuleViolation(HttpStatus.BAD_REQUEST, "MALFORMED_REQUEST", "Invalid cursor.");
            }
        }
        List<SellerVerificationRecord> rows = repository.queue(status, after, afterId, size + 1);
        String next = null;
        if (rows.size() > size) {
            SellerVerificationRecord last = rows.get(size - 1);
            next = Base64.getUrlEncoder().withoutPadding()
                    .encodeToString((last.submittedAt() + "|" + last.id()).getBytes(StandardCharsets.US_ASCII));
            rows = rows.subList(0, size);
        }
        return new VerificationSubmissionPage(rows.stream().map(v -> view(v, false)).toList(), next);
    }

    @GetMapping("/{submissionId}")
    VerificationSubmission get(@PathVariable UUID submissionId) {
        return view(repository.findById(submissionId).filter(v -> v.submittedAt() != null)
                .orElseThrow(() -> new BusinessRuleViolation(HttpStatus.NOT_FOUND, "NOT_FOUND", "The requested resource was not found.")), true);
    }

    @PostMapping("/{submissionId}/decision")
    ResponseEntity<VerificationSubmission> decide(@PathVariable UUID submissionId, @Valid @RequestBody DecisionRequest body,
                                                  @RequestHeader(value = "Idempotency-Key", required = false) String key) {
        TeleCartPrincipal admin = principals.require();
        if (!"APPROVE".equals(body.decision()) && !"REJECT".equals(body.decision())) {
            throw new com.telecart.platform.web.FieldValidationException("decision", "VALIDATION_FAILED",
                    "A verification decision is APPROVE or REJECT.");
        }
        String reason = body.note() != null && !body.note().isBlank() ? body.note()
                : body.reasonCode();
        return idempotent.execute(IdempotencyScope.ADMIN, admin.accountId(), key, "decideVerification:" + submissionId,
                body, VerificationSubmission.class,
                () -> ResponseEntity.ok(view(service.decide(submissionId, admin.accountId(), "APPROVE".equals(body.decision()), reason), true)));
    }

    private VerificationSubmission view(SellerVerificationRecord v, boolean withHistory) {
        String username = accounts.find(v.sellerId()).map(SellerAccountOperations.SellerSummary::username).orElse(null);
        return new VerificationSubmission(v.id(), v.sellerId(), username, v.status(), v.telegramVerifiedAt(), v.phoneVerifiedAt(),
                v.phoneMasked(), v.phoneMethod(), v.submittedAt(), v.rejectionReason());
    }
}
