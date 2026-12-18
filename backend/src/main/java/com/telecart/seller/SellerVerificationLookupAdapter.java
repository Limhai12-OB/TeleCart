package com.telecart.seller;

import com.telecart.identity.SellerVerificationView;
import org.springframework.stereotype.Component;

import java.util.UUID;

/** Supplies verification state to the identity module's seller account view. */
@Component
class SellerVerificationLookupAdapter implements SellerVerificationView.SellerVerificationLookup {

    private final SellerVerificationRepository repository;

    SellerVerificationLookupAdapter(SellerVerificationRepository repository) {
        this.repository = repository;
    }

    @Override
    public SellerVerificationView find(UUID sellerId) {
        return repository.find(sellerId)
                .map(v -> new SellerVerificationView(v.status(), v.telegramVerified(), v.phoneVerified(), v.rejectionReason()))
                .orElse(SellerVerificationView.NONE);
    }
}
