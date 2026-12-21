package com.telecart.seller;

import com.telecart.identity.TelegramIdentityVerification;
import org.springframework.stereotype.Component;

import java.util.UUID;

/** FR-ONB-011 for the identity module (RD-N03): Telegram verification from Seller Mini App sign-in. */
@Component
class TelegramIdentityVerificationAdapter implements TelegramIdentityVerification {

    private final SellerVerificationService verification;
    private final SellerVerificationRepository repository;

    TelegramIdentityVerificationAdapter(SellerVerificationService verification, SellerVerificationRepository repository) {
        this.verification = verification;
        this.repository = repository;
    }

    @Override
    public Result recordFromTelegramSignIn(UUID sellerId, long telegramUserId) {
        return switch (verification.recordFromTelegramSignIn(sellerId, telegramUserId)) {
            case VERIFIED -> Result.VERIFIED;
            case ALREADY_VERIFIED -> Result.ALREADY_VERIFIED;
            case IDENTITY_IN_USE -> Result.IDENTITY_IN_USE;
            case CHANGE_NOT_ALLOWED -> Result.KEPT_EXISTING;
        };
    }

    @Override
    public Relation relation(UUID sellerId, long signInTelegramUserId) {
        return repository.find(sellerId).filter(SellerVerificationRecord::telegramVerified)
                .map(v -> v.telegramUserId() != null && v.telegramUserId() == signInTelegramUserId
                        ? Relation.SAME_AS_SIGN_IN : Relation.DIFFERENT_FROM_SIGN_IN)
                .orElse(Relation.NONE);
    }

    @Override
    public boolean verifiedForAnySeller(long telegramUserId) {
        return repository.jdbc().sql("SELECT EXISTS (SELECT 1 FROM seller_verification WHERE telegram_user_id = :tg AND telegram_verified_at IS NOT NULL)")
                .param("tg", telegramUserId).query(Boolean.class).single();
    }
}
