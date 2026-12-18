package com.telecart.seller;

/**
 * Delivers a phone verification code through a real channel (SMS or another approved method).
 * No implementation exists at runtime until the method and provider are approved (TOD-09,
 * OI-004): phone verification then reports "unavailable" and is never simulated.
 */
public interface PhoneVerificationProvider {

    /** Method name stored with the verification (for example SMS). */
    String method();

    /** Sends {@code code} to {@code phoneE164}. Must not log the code. */
    void deliver(String phoneE164, String code);
}
