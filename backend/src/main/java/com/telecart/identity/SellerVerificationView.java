package com.telecart.identity;

import java.util.UUID;

/**
 * Seller verification summary shown on the seller account (FR-ONB-003). Provided by the seller
 * module through {@link SellerVerificationLookup}; identity never reads seller tables.
 */
public record SellerVerificationView(String status, boolean telegramVerified, boolean phoneVerified, String rejectionReason) {

    public static final SellerVerificationView NONE = new SellerVerificationView("NOT_SUBMITTED", false, false, null);

    /** Extension point implemented by the seller module. */
    public interface SellerVerificationLookup {
        SellerVerificationView find(UUID sellerId);
    }
}
