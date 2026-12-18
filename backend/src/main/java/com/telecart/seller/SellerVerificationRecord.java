package com.telecart.seller;

import java.time.Instant;
import java.util.UUID;

/** A seller's verification state (seller_verification). Phone numbers are confidential. */
public record SellerVerificationRecord(UUID id, UUID sellerId, String status, Long telegramUserId, Instant telegramVerifiedAt,
                                       String phoneE164, Instant phoneVerifiedAt, String phoneMethod, Instant submittedAt,
                                       Instant decidedAt, UUID decidedBy, String rejectionReason, long version) {

    public boolean telegramVerified() {
        return telegramVerifiedAt != null;
    }

    public boolean phoneVerified() {
        return phoneVerifiedAt != null;
    }

    public String phoneMasked() {
        if (phoneE164 == null || phoneE164.length() < 6) {
            return null;
        }
        return phoneE164.substring(0, 4) + "•••" + phoneE164.substring(phoneE164.length() - 3);
    }

    @Override
    public String toString() {
        return "SellerVerificationRecord[sellerId=" + sellerId + ", status=" + status + "]";
    }
}
