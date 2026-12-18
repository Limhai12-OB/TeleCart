/**
 * Seller onboarding and verification module (TD-006). Implemented in IM2: verification state
 * (SM-01), phone verification boundary (TOD-09), Telegram identity recording, submission and
 * administrator review. Verification checks only phone and Telegram control (FR-ONB-008).
 *
 * <p>Allowed dependencies are the modules below it in the dependency order of TD-006 §1.
 */
@ApplicationModule(displayName = "Seller onboarding and verification",
        allowedDependencies = {"audit", "identity", "identity :: *", "platform :: *"})
package com.telecart.seller;

import org.springframework.modulith.ApplicationModule;
