package com.telecart.identity;

import com.telecart.identity.config.IdentityProperties;
import com.telecart.platform.web.BusinessRuleViolation;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Instant;

/**
 * Reusable recent-authentication guard (FR-AUTH-017, RD-F05): sensitive operations call
 * {@link #require()} inside their transaction. The window is configuration
 * ({@code telecart.identity.recent-authentication}); a frontend dialog alone never satisfies it.
 */
@Component
public class RecentAuthentication {

    private final IdentityProperties properties;
    private final Clock clock;

    public RecentAuthentication(IdentityProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
    }

    public TeleCartPrincipal current() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof TeleCartPrincipal principal) {
            return principal;
        }
        throw new BusinessRuleViolation(HttpStatus.UNAUTHORIZED, "AUTHENTICATION_REQUIRED", "Sign in to continue.");
    }

    /** Throws 403 REAUTHENTICATION_REQUIRED (sellers) or MFA_STEP_UP_REQUIRED (administrators). */
    public TeleCartPrincipal require() {
        TeleCartPrincipal principal = current();
        Instant now = clock.instant();
        if (principal.actorType() == ActorType.ADMIN) {
            if (principal.mfaVerifiedAt() == null || principal.mfaVerifiedAt().plus(properties.admin().stepUp()).isBefore(now)) {
                throw new BusinessRuleViolation(HttpStatus.FORBIDDEN, "MFA_STEP_UP_REQUIRED", "Confirm with your authenticator code.");
            }
            return principal;
        }
        if (principal.recentAuthenticationAt() == null
                || principal.recentAuthenticationAt().plus(properties.recentAuthentication()).isBefore(now)) {
            throw new BusinessRuleViolation(HttpStatus.FORBIDDEN, "REAUTHENTICATION_REQUIRED", "Enter your password again to continue.");
        }
        return principal;
    }
}
