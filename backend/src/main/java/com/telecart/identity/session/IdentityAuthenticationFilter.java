package com.telecart.identity.session;

import com.telecart.identity.ActorType;
import com.telecart.identity.TeleCartPrincipal;
import com.telecart.platform.security.AuthenticationFailure;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * Resolves the caller's identity for each API request from server-side records only (TD-016):
 * the seller cookie for {@code /api/v1/seller/**}, the administrator cookie for
 * {@code /api/v1/admin/**} and the bearer token for {@code /api/v1/customer/**}. On seller paths a
 * bearer token is the seller Mini App credential (PROMPT-014A); it is looked up only among Mini App
 * sessions, never among customer sessions, and is never read on administrator paths. A credential of
 * one realm is never read on another realm's paths. No header, parameter or body field can
 * supply an identity or role.
 */
public class IdentityAuthenticationFilter extends OncePerRequestFilter {

    public static final String ROLE_SELLER = "ROLE_SELLER";
    public static final String ROLE_ADMIN = "ROLE_ADMIN";
    public static final String ROLE_CUSTOMER = "ROLE_CUSTOMER";
    public static final String ADMIN_MFA_PENDING = "ADMIN_MFA_PENDING";
    public static final String ADMIN_MFA_ENROLMENT = "ADMIN_MFA_ENROLMENT";

    static final String SELLER_PREFIX = "/api/v1/seller/";
    static final String ADMIN_PREFIX = "/api/v1/admin/";
    static final String CUSTOMER_PREFIX = "/api/v1/customer/";

    private final SessionStore sessions;
    private final CustomerSessionStore customerSessions;
    private final SessionCookies cookies;

    public IdentityAuthenticationFilter(SessionStore sessions, CustomerSessionStore customerSessions, SessionCookies cookies) {
        this.sessions = sessions;
        this.customerSessions = customerSessions;
        this.cookies = cookies;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        if (path.startsWith(SELLER_PREFIX)) {
            String bearer = bearer(request);
            if (bearer != null) {
                // Seller Mini App credential (PROMPT-014A D-06): only Mini App sessions match, and the
                // seller cookie is not read at all, so one request never carries two identities.
                miniAppSession(request, bearer, !path.equals(SELLER_PREFIX + "auth/session"));
            } else {
                cookieSession(request, ActorType.SELLER, cookies.read(request, SessionCookies.Kind.SELLER_SESSION).orElse(null),
                        !path.equals(SELLER_PREFIX + "auth/session"));
            }
        } else if (path.startsWith(ADMIN_PREFIX)) {
            cookieSession(request, ActorType.ADMIN, cookies.read(request, SessionCookies.Kind.ADMIN_SESSION).orElse(null),
                    !path.equals(ADMIN_PREFIX + "auth/session"));
        } else if (path.startsWith(CUSTOMER_PREFIX)) {
            String token = bearer(request);
            if (token != null) {
                customerSessions.resolve(token).ifPresentOrElse(session -> {
                    request.setAttribute(RequestSessions.CUSTOMER, session);
                    authenticate(new TeleCartPrincipal(ActorType.CUSTOMER, session.customerId(), session.sessionId(),
                            null, null, null), List.of(new SimpleGrantedAuthority(ROLE_CUSTOMER)));
                }, () -> AuthenticationFailure.record(request, "SESSION_EXPIRED", "Your session has ended. Open the shop again."));
            }
        }
        try {
            chain.doFilter(request, response);
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    /** The bearer token of the Authorization header, or null. */
    static String bearer(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        return header != null && header.regionMatches(true, 0, "Bearer ", 0, 7) ? header.substring(7).trim() : null;
    }

    private void miniAppSession(HttpServletRequest request, String secret, boolean touch) {
        SessionStore.Resolved resolved = sessions.resolveMiniApp(secret, touch);
        request.setAttribute(RequestSessions.RESOLVED, resolved);
        AuthSession s = resolved.session();
        if (resolved.resolution() == SessionStore.Resolution.ACTIVE) {
            authenticate(new TeleCartPrincipal(ActorType.SELLER, s.accountId(), s.id(), s.username(), s.recentAuthAt(), null),
                    List.of(new SimpleGrantedAuthority(ROLE_SELLER)));
        } else {
            AuthenticationFailure.record(request, "SESSION_EXPIRED",
                    "Your seller app session has ended. Close the app and open it again from Telegram.");
        }
    }

    private void cookieSession(HttpServletRequest request, ActorType actor, String secret, boolean touch) {
        if (secret == null) {
            return;
        }
        SessionStore.Resolved resolved = sessions.resolve(actor, secret, touch);
        request.setAttribute(RequestSessions.RESOLVED, resolved);
        AuthSession s = resolved.session();
        switch (resolved.resolution()) {
            case ACTIVE -> authenticate(new TeleCartPrincipal(actor, s.accountId(), s.id(), s.username(), s.recentAuthAt(),
                    s.mfaVerifiedAt()), List.of(new SimpleGrantedAuthority(actor == ActorType.SELLER ? ROLE_SELLER : ROLE_ADMIN)));
            case CHALLENGE -> authenticate(new TeleCartPrincipal(actor, s.accountId(), s.id(), s.username(), null, null),
                    List.of(new SimpleGrantedAuthority(s.state() == AuthSession.State.MFA_REQUIRED ? ADMIN_MFA_PENDING : ADMIN_MFA_ENROLMENT)));
            case LOCKED -> AuthenticationFailure.record(request, "SESSION_LOCKED",
                    actor == ActorType.SELLER ? "Your session is locked. Enter your password to continue." : "Your session timed out. Sign in again.");
            case EXPIRED -> AuthenticationFailure.record(request, "SESSION_EXPIRED", "Your session has ended. Sign in again.");
            case NONE -> AuthenticationFailure.record(request, "SESSION_EXPIRED", "Your session has ended. Sign in again.");
        }
    }

    private static void authenticate(TeleCartPrincipal principal, List<GrantedAuthority> authorities) {
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(new PrincipalAuthentication(principal, authorities));
        SecurityContextHolder.setContext(context);
    }

    static final class PrincipalAuthentication extends AbstractAuthenticationToken {

        private final TeleCartPrincipal principal;

        PrincipalAuthentication(TeleCartPrincipal principal, List<GrantedAuthority> authorities) {
            super(authorities);
            this.principal = principal;
            setAuthenticated(true);
        }

        @Override
        public Object getCredentials() {
            return null;
        }

        @Override
        public Object getPrincipal() {
            return principal;
        }
    }
}
