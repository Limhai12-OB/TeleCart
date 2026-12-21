package com.telecart.identity;

import java.util.UUID;

/**
 * Records the Telegram identity proven by server-validated Mini App launch data as the seller's
 * verified Telegram identity (FR-ONB-011; owner decision Q-B3, RD-N03). Implemented by the seller
 * module; identity never reads or writes seller tables.
 *
 * <p>The sign-in link, the verified identity and the bot notification destination stay separate
 * concepts (RD-M02). An existing verified identity is never replaced from here: changing it needs the
 * established verification workflow.
 */
public interface TelegramIdentityVerification {

    enum Result {
        /** The Telegram identity is now the seller's verified identity. */
        VERIFIED,
        /** It already was. */
        ALREADY_VERIFIED,
        /** The seller has a different verified Telegram identity; it was kept unchanged. */
        KEPT_EXISTING,
        /** Another seller has this Telegram identity verified; nothing was recorded. */
        IDENTITY_IN_USE
    }

    /** How the seller's verified Telegram identity relates to the sign-in link; never exposes the identity. */
    enum Relation { SAME_AS_SIGN_IN, DIFFERENT_FROM_SIGN_IN, NONE }

    /** Called in the caller's transaction, after the seller account exists. */
    Result recordFromTelegramSignIn(UUID sellerId, long telegramUserId);

    Relation relation(UUID sellerId, long signInTelegramUserId);

    /** Whether any seller already has this Telegram identity verified (prevents a duplicate seller). */
    boolean verifiedForAnySeller(long telegramUserId);
}
