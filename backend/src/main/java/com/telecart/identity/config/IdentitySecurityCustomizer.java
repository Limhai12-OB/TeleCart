package com.telecart.identity.config;

import com.telecart.identity.session.CustomerSessionStore;
import com.telecart.identity.session.IdentityAuthenticationFilter;
import com.telecart.identity.session.SessionCookies;
import com.telecart.identity.session.SessionStore;
import com.telecart.identity.session.SignedCsrfTokenRepository;
import com.telecart.platform.security.ApiSecurityCustomizer;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.authentication.session.NullAuthenticatedSessionStrategy;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Component;

import static com.telecart.identity.session.IdentityAuthenticationFilter.ADMIN_MFA_ENROLMENT;
import static com.telecart.identity.session.IdentityAuthenticationFilter.ADMIN_MFA_PENDING;
import static com.telecart.identity.session.IdentityAuthenticationFilter.ROLE_ADMIN;
import static com.telecart.identity.session.IdentityAuthenticationFilter.ROLE_CUSTOMER;
import static com.telecart.identity.session.IdentityAuthenticationFilter.ROLE_SELLER;

/**
 * Identity's contribution to the API security chain (TD-016, TD-017): authentication filter,
 * signed CSRF tokens, and realm rules. CSRF is not disabled anywhere; only the bearer-token
 * customer API is exempt because it carries no ambient (cookie) credential. Realms are
 * separated by path: a seller session can never satisfy an administrator rule and vice versa.
 */
@Component
public class IdentitySecurityCustomizer implements ApiSecurityCustomizer {

    private final SessionStore sessions;
    private final CustomerSessionStore customerSessions;
    private final SessionCookies cookies;
    private final SignedCsrfTokenRepository csrfTokens;

    public IdentitySecurityCustomizer(SessionStore sessions, CustomerSessionStore customerSessions, SessionCookies cookies,
                                      SignedCsrfTokenRepository csrfTokens) {
        this.sessions = sessions;
        this.customerSessions = customerSessions;
        this.cookies = cookies;
        this.csrfTokens = csrfTokens;
    }

    @Override
    public void customize(HttpSecurity http) throws Exception {
        PathPatternRequestMatcher.Builder p = PathPatternRequestMatcher.withDefaults();
        // The CSRF token is not bound to a servlet session (none exist), so Spring's
        // "clear token on authentication" strategy is not used; session secrets themselves are
        // rotated at login, unlock and MFA completion.
        http.csrf(csrf -> csrf.csrfTokenRepository(csrfTokens)
                        .sessionAuthenticationStrategy(new NullAuthenticatedSessionStrategy())
                        .ignoringRequestMatchers(p.matcher("/api/v1/customer/**"))
                        // Seller Mini App (PROMPT-014A): the anonymous Telegram entry points read no cookie,
                        // and requests authenticated by the in-memory bearer credential carry no ambient
                        // credential. A request that also sends any cookie keeps full CSRF protection.
                        .ignoringRequestMatchers(p.matcher(HttpMethod.POST, "/api/v1/seller/telegram-auth/sessions"),
                                p.matcher(HttpMethod.POST, "/api/v1/seller/telegram-auth/registrations"),
                                p.matcher(HttpMethod.POST, "/api/v1/seller/telegram-auth/account-links"),
                                IdentitySecurityCustomizer::sellerBearerWithoutCookies))
                .addFilterBefore(new IdentityAuthenticationFilter(sessions, customerSessions, cookies), CsrfFilter.class)
                .authorizeHttpRequests(auth -> auth
                        // Seller: anonymous entry points (no session yet, or a locked one)
                        .requestMatchers(p.matcher(HttpMethod.POST, "/api/v1/seller/registrations")).permitAll()
                        .requestMatchers(p.matcher(HttpMethod.POST, "/api/v1/seller/auth/login")).permitAll()
                        .requestMatchers(p.matcher(HttpMethod.GET, "/api/v1/seller/auth/session")).permitAll()
                        .requestMatchers(p.matcher(HttpMethod.POST, "/api/v1/seller/auth/session/unlock")).permitAll()
                        .requestMatchers(p.matcher(HttpMethod.POST, "/api/v1/seller/auth/logout")).permitAll()
                        .requestMatchers(p.matcher(HttpMethod.POST, "/api/v1/seller/auth/password-reset-requests")).permitAll()
                        .requestMatchers(p.matcher(HttpMethod.POST, "/api/v1/seller/auth/password-resets")).permitAll()
                        // Seller Mini App: fresh Telegram launch data or a single-use enrolment ticket
                        .requestMatchers(p.matcher(HttpMethod.POST, "/api/v1/seller/telegram-auth/sessions")).permitAll()
                        .requestMatchers(p.matcher(HttpMethod.POST, "/api/v1/seller/telegram-auth/registrations")).permitAll()
                        .requestMatchers(p.matcher(HttpMethod.POST, "/api/v1/seller/telegram-auth/account-links")).permitAll()
                        .requestMatchers(p.matcher("/api/v1/seller/**")).hasAuthority(ROLE_SELLER)
                        // Administrator: password step, then MFA challenge or enrolment, then full access
                        .requestMatchers(p.matcher(HttpMethod.POST, "/api/v1/admin/auth/login")).permitAll()
                        .requestMatchers(p.matcher(HttpMethod.GET, "/api/v1/admin/auth/session")).permitAll()
                        .requestMatchers(p.matcher(HttpMethod.POST, "/api/v1/admin/auth/logout")).permitAll()
                        .requestMatchers(p.matcher(HttpMethod.POST, "/api/v1/admin/auth/mfa-verification"))
                            .hasAnyAuthority(ADMIN_MFA_PENDING, ROLE_ADMIN)
                        .requestMatchers(p.matcher("/api/v1/admin/auth/mfa-enrolment/**")).hasAuthority(ADMIN_MFA_ENROLMENT)
                        .requestMatchers(p.matcher("/api/v1/admin/auth/mfa-enrolment")).hasAuthority(ADMIN_MFA_ENROLMENT)
                        .requestMatchers(p.matcher("/api/v1/admin/**")).hasAuthority(ROLE_ADMIN)
                        // Customer (Telegram Mini App)
                        .requestMatchers(p.matcher(HttpMethod.POST, "/api/v1/customer/auth/telegram-sessions")).permitAll()
                        .requestMatchers(p.matcher(HttpMethod.DELETE, "/api/v1/customer/auth/session")).permitAll()
                        .requestMatchers(p.matcher("/api/v1/customer/**")).hasAuthority(ROLE_CUSTOMER));
    }

    static boolean sellerBearerWithoutCookies(HttpServletRequest request) {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        String authorization = request.getHeader("Authorization");
        return path.startsWith("/api/v1/seller/") && authorization != null && authorization.regionMatches(true, 0, "Bearer ", 0, 7)
                && request.getHeader("Cookie") == null;
    }
}
