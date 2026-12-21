package com.telecart.seller;

import com.telecart.identity.SellerAccountOperations;
import org.springframework.stereotype.Component;

import java.util.UUID;

/** Public seller-module API for other modules: verification and restriction standing. */
@Component
public class SellerStanding {

    private final SellerVerificationRepository verifications;
    private final SellerAccountOperations accounts;

    public SellerStanding(SellerVerificationRepository verifications, SellerAccountOperations accounts) {
        this.verifications = verifications;
        this.accounts = accounts;
    }

    public String verificationStatus(UUID sellerId) {
        return verifications.find(sellerId).map(SellerVerificationRecord::status).orElse("NOT_SUBMITTED");
    }

    public String restriction(UUID sellerId) {
        return accounts.find(sellerId).map(SellerAccountOperations.SellerSummary::restriction).orElse("DEACTIVATED");
    }

    /** FR-AUTH-023 (BD Q5): a verified recovery email is required before a store is published, resumed or reinstated. */
    public boolean recoveryEmailVerified(UUID sellerId) {
        return accounts.find(sellerId).map(SellerAccountOperations.SellerSummary::emailVerified).orElse(false);
    }

    /** "Seller Approved and Active" guard (SM-02 publish, resume, reinstate). */
    public boolean approvedAndActive(UUID sellerId) {
        return "APPROVED".equals(verificationStatus(sellerId)) && "ACTIVE".equals(restriction(sellerId));
    }
}
