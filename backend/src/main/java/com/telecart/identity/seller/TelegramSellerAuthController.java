package com.telecart.identity.seller;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.telecart.identity.RecentAuthentication;
import com.telecart.identity.TeleCartPrincipal;
import com.telecart.identity.config.IdentityProperties;
import com.telecart.identity.session.AuthSession;
import com.telecart.identity.session.RequestSessions;
import com.telecart.identity.session.SessionStore;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.ClientAddressResolver;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.UUID;

/**
 * Seller Mini App identity API (PROMPT-014A batch B). The Mini App credential is returned only in the
 * response body, never as a cookie, with {@code Cache-Control: no-store}; the app keeps it in memory.
 */
@RestController
@RequestMapping("/api/v1/seller")
public class TelegramSellerAuthController {

    public record TelegramLaunch(@NotBlank @Size(max = 16384) String initData) {
        @Override
        public String toString() {
            return "TelegramLaunch[<redacted>]";
        }
    }

    public record TelegramRegistration(@NotBlank @Size(max = 128) String enrolmentTicket,
                                       @NotBlank @Size(max = 500) String acceptedTermsVersion) {
        @Override
        public String toString() {
            return "TelegramRegistration[<redacted>]";
        }
    }

    public record TelegramAccountLink(@NotBlank @Size(max = 128) String enrolmentTicket,
                                      @NotBlank @Size(max = 500) String username,
                                      @NotNull @Size(min = 1, max = 256) String password) {
        @Override
        public String toString() {
            return "TelegramAccountLink[username=" + username + "]";
        }
    }

    public record PasswordEnrolment(@NotBlank @Size(max = 500) String username, @NotNull @Size(min = 1, max = 256) String password) {
        @Override
        public String toString() {
            return "PasswordEnrolment[username=" + username + "]";
        }
    }

    public record RecoveryEmailEntry(@NotBlank @Size(max = 254) String recoveryEmail) {
    }

    public record EmailCode(@NotNull @Size(min = 1, max = 16) String code) {
        @Override
        public String toString() {
            return "EmailCode[<redacted>]";
        }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record MiniAppSessionGrant(String state, String accessToken, Instant expiresAt, Long idleTimeoutSeconds,
                                      UUID sellerId, String enrolmentTicket, Instant enrolmentTicketExpiresAt) {
        @Override
        public String toString() {
            return "MiniAppSessionGrant[state=" + state + "]";
        }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record TelegramSignInStatus(boolean linked, Instant linkedAt, String linkedVia, boolean passwordSet,
                                       boolean recoveryEmailVerified, boolean canUnlink, String verifiedTelegram) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    /**
     * Account facts for the seller app (PROMPT-014B batch B). Verification comes from the seller module
     * (status, Telegram and phone verified, rejection reason); no identifier, phone number or token.
     */
    public record SellerIdentityView(UUID sellerId, String username, boolean passwordSet, String recoveryEmailMasked,
                                     boolean recoveryEmailVerified, String restriction, String verificationStatus,
                                     boolean telegramVerified, boolean phoneVerified, String rejectionReason) {
    }

    private final TelegramSellerAuthService service;
    private final SellerAuthService auth;
    private final SellerAccounts accounts;
    private final RecentAuthentication recent;
    private final ClientAddressResolver addresses;
    private final IdentityProperties properties;
    private final java.time.Clock clock;
    private final org.springframework.beans.factory.ObjectProvider<com.telecart.identity.SellerVerificationView.SellerVerificationLookup> verification;

    public TelegramSellerAuthController(TelegramSellerAuthService service, SellerAuthService auth, SellerAccounts accounts,
                                        RecentAuthentication recent, ClientAddressResolver addresses, IdentityProperties properties,
                                        java.time.Clock clock,
                                        org.springframework.beans.factory.ObjectProvider<com.telecart.identity.SellerVerificationView.SellerVerificationLookup> verification) {
        this.verification = verification;
        this.clock = clock;
        this.service = service;
        this.auth = auth;
        this.accounts = accounts;
        this.recent = recent;
        this.addresses = addresses;
        this.properties = properties;
    }

    @PostMapping("/telegram-auth/sessions")
    ResponseEntity<MiniAppSessionGrant> start(@Valid @RequestBody TelegramLaunch body, HttpServletRequest request) {
        return grant(service.start(body.initData(), addresses.clientAddress(request), request.getHeader("User-Agent")));
    }

    @PostMapping("/telegram-auth/registrations")
    ResponseEntity<MiniAppSessionGrant> register(@Valid @RequestBody TelegramRegistration body, HttpServletRequest request) {
        return grant(service.register(body.enrolmentTicket(), body.acceptedTermsVersion(), addresses.clientAddress(request),
                request.getHeader("User-Agent")));
    }

    @PostMapping("/telegram-auth/account-links")
    ResponseEntity<MiniAppSessionGrant> linkExisting(@Valid @RequestBody TelegramAccountLink body, HttpServletRequest request) {
        return grant(service.linkExisting(body.enrolmentTicket(), body.username(), body.password(), addresses.clientAddress(request),
                request.getHeader("User-Agent")));
    }

    /** Signs out of the seller app: ends the presented Mini App session only. */
    @DeleteMapping("/telegram-auth/session")
    ResponseEntity<Void> signOut(HttpServletRequest request) {
        AuthSession current = miniAppSession(request);
        auth.logout(current);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/account/telegram-sign-in")
    TelegramSignInStatus status() {
        TelegramSellerAuthService.LinkStatus s = service.status(recent.current().accountId());
        return new TelegramSignInStatus(s.linked(), s.linkedAt(), s.linkedVia(), s.passwordSet(), s.recoveryEmailVerified(),
                s.linked() && s.passwordSet(), s.verifiedTelegram());
    }

    /** Turning Telegram sign-in off needs the password, entered recently (FR-AUTH-022, Q2). */
    @DeleteMapping("/account/telegram-sign-in")
    ResponseEntity<Void> unlink() {
        service.unlink(recent.require().accountId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/account/password-enrolment")
    SellerIdentityView enrolPassword(@Valid @RequestBody PasswordEnrolment body, HttpServletRequest request) {
        TeleCartPrincipal principal = recent.current();
        AuthSession current = RequestSessions.resolved(request).map(SessionStore.Resolved::session).orElse(null);
        return view(service.enrolPassword(principal.accountId(), current, body.username(), body.password()));
    }

    /**
     * Seller app: sets the recovery email and sends a code (Q7). The first address may be set from a
     * fresh Telegram sign-in; replacing an existing address needs recent password authentication (Q4).
     */
    @PutMapping("/account/recovery-email/code-delivery")
    SellerIdentityView setRecoveryEmailWithCode(@Valid @RequestBody RecoveryEmailEntry body, HttpServletRequest request) {
        TeleCartPrincipal principal = recent.current();
        if (service.hasRecoveryEmail(principal.accountId())) {
            recent.require();
        } else {
            AuthSession current = miniAppSession(request);
            if (current.createdAt().plus(properties.recentAuthentication()).isBefore(clock.instant())) {
                throw new BusinessRuleViolation(HttpStatus.FORBIDDEN, "TELEGRAM_SIGN_IN_REQUIRED",
                        "Close the seller app and open it again from Telegram, then add your email.");
            }
        }
        return view(auth.changeRecoveryEmail(principal.accountId(), body.recoveryEmail(), true));
    }

    @PostMapping("/account/recovery-email/codes")
    ResponseEntity<Void> sendCode() {
        service.sendEmailCode(recent.current().accountId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/account/recovery-email/code-confirmation")
    SellerIdentityView confirmCode(@Valid @RequestBody EmailCode body) {
        return view(service.confirmEmailCode(recent.current().accountId(), body.code()).orElseThrow(RecoveryEmailCodes::invalid));
    }

    @GetMapping("/account/identity")
    SellerIdentityView identity() {
        return view(accounts.byId(recent.current().accountId()).orElseThrow());
    }

    private static AuthSession miniAppSession(HttpServletRequest request) {
        return RequestSessions.resolved(request).filter(r -> r.resolution() == SessionStore.Resolution.ACTIVE)
                .map(SessionStore.Resolved::session).filter(AuthSession::miniApp)
                .orElseThrow(() -> new BusinessRuleViolation(HttpStatus.FORBIDDEN, "SELLER_APP_SESSION_REQUIRED",
                        "Open the seller app from Telegram to do this."));
    }

    private ResponseEntity<MiniAppSessionGrant> grant(TelegramSellerAuthService.StartResult result) {
        MiniAppSessionGrant body = result.outcome() == TelegramSellerAuthService.Outcome.SIGNED_IN
                ? new MiniAppSessionGrant("SIGNED_IN", result.session().secret(), result.session().expiresAt(),
                        properties.seller().idleTimeout().toSeconds(), result.sellerId(), null, null)
                : new MiniAppSessionGrant("NOT_LINKED", null, null, null, null, result.enrolmentTicket(), result.ticketExpiresAt());
        return ResponseEntity.status(result.outcome() == TelegramSellerAuthService.Outcome.SIGNED_IN ? HttpStatus.CREATED : HttpStatus.OK)
                .cacheControl(CacheControl.noStore()).body(body);
    }

    private SellerIdentityView view(SellerAccounts.SellerAccount a) {
        com.telecart.identity.SellerVerificationView v = verification
                .getIfAvailable(() -> id -> com.telecart.identity.SellerVerificationView.NONE).find(a.id());
        return new SellerIdentityView(a.id(), a.usernameDisplay(), a.passwordSet(), TelegramSellerAuthService.masked(a),
                a.emailVerified(), a.restrictionStatus(), v.status(), v.telegramVerified(), v.phoneVerified(), v.rejectionReason());
    }
}
