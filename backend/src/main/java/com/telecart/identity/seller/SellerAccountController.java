package com.telecart.identity.seller;

import com.telecart.identity.RecentAuthentication;
import com.telecart.identity.SellerVerificationView;
import com.telecart.identity.password.Emails;
import com.telecart.identity.seller.SellerAuthDtos.PasswordChange;
import com.telecart.identity.seller.SellerAuthDtos.RecoveryEmailChange;
import com.telecart.identity.seller.SellerAuthDtos.SellerAccountView;
import com.telecart.identity.seller.SellerAuthDtos.TokenConfirmation;
import com.telecart.platform.web.ClientAddressResolver;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Seller account security operations. Sensitive changes require recent re-authentication on the
 * server (FR-AUTH-017). Seller business verification fields are reported as not submitted until
 * IM2 implements verification.
 */
@RestController
@RequestMapping("/api/v1/seller/account")
public class SellerAccountController {

    private final SellerAuthService service;
    private final SellerAccounts accounts;
    private final RecentAuthentication recent;
    private final ClientAddressResolver addresses;
    private final org.springframework.beans.factory.ObjectProvider<SellerVerificationView.SellerVerificationLookup> verification;

    public SellerAccountController(SellerAuthService service, SellerAccounts accounts, RecentAuthentication recent,
                                   ClientAddressResolver addresses,
                                   org.springframework.beans.factory.ObjectProvider<SellerVerificationView.SellerVerificationLookup> verification) {
        this.verification = verification;
        this.service = service;
        this.accounts = accounts;
        this.recent = recent;
        this.addresses = addresses;
    }

    @GetMapping
    SellerAccountView account() {
        return view(accounts.byId(recent.current().accountId()).orElseThrow());
    }

    @PostMapping("/password")
    ResponseEntity<Void> changePassword(@Valid @RequestBody PasswordChange body, HttpServletRequest request) {
        var principal = recent.require();
        service.changePassword(principal.accountId(), principal.sessionId(), body.currentPassword(), body.newPassword(),
                addresses.clientAddress(request));
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/recovery-email")
    SellerAccountView changeRecoveryEmail(@Valid @RequestBody RecoveryEmailChange body) {
        return view(service.changeRecoveryEmail(recent.require().accountId(), body.recoveryEmail()));
    }

    @PostMapping("/recovery-email/verification-requests")
    ResponseEntity<Void> resendVerification() {
        service.resendVerification(recent.current().accountId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/recovery-email/confirmations")
    SellerAccountView confirmRecoveryEmail(@Valid @RequestBody TokenConfirmation body, HttpServletRequest request) {
        return view(service.confirmRecoveryEmail(recent.current().accountId(), body.token(), addresses.clientAddress(request)));
    }

    private SellerAccountView view(SellerAccounts.SellerAccount a) {
        SellerVerificationView v = verification.getIfAvailable(() -> id -> SellerVerificationView.NONE).find(a.id());
        return new SellerAccountView(a.id(), a.usernameDisplay(), Emails.masked(a.recoveryEmail()), a.emailVerified(),
                v.status(), a.restrictionStatus(), v.telegramVerified(), v.phoneVerified(), v.rejectionReason());
    }
}
