package com.telecart.identity.admin;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.telecart.identity.RecentAuthentication;
import com.telecart.identity.config.IdentityProperties;
import com.telecart.identity.session.AuthSession;
import com.telecart.identity.session.RequestSessions;
import com.telecart.identity.session.SessionCookies;
import com.telecart.identity.session.SessionStore;
import com.telecart.platform.web.ClientAddressResolver;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.ResponseEntity;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Administrator authentication API (loginAdministrator … logoutAdministrator, TD-019). */
@RestController
@RequestMapping("/api/v1/admin/auth")
public class AdminAuthController {

    public record AdminLogin(@NotBlank @Size(max = 500) String username, @NotNull @Size(min = 1, max = 256) String password) {
        @Override
        public String toString() {
            return "AdminLogin[username=" + username + "]";
        }
    }

    public record MfaCode(@NotNull @Size(min = 1, max = 256) String code) {
        @Override
        public String toString() {
            return "MfaCode[<redacted>]";
        }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record AdminAuthState(String state, UUID administratorId, String username, Instant mfaFreshUntil,
                                 Instant challengeExpiresAt, String csrfToken, List<String> recoveryCodes,
                                 Integer recoveryCodesRemaining) {
    }

    public record MfaEnrolment(String otpauthUri, Instant expiresAt) {
    }

    public record RecoveryCodeSet(List<String> recoveryCodes) {
    }

    private final AdminAuthService service;
    private final SessionStore sessions;
    private final SessionCookies cookies;
    private final ClientAddressResolver addresses;
    private final RecentAuthentication recent;
    private final IdentityProperties properties;
    private final Clock clock;

    public AdminAuthController(AdminAuthService service, SessionStore sessions, SessionCookies cookies,
                               ClientAddressResolver addresses, RecentAuthentication recent, IdentityProperties properties,
                               Clock clock) {
        this.service = service;
        this.sessions = sessions;
        this.cookies = cookies;
        this.addresses = addresses;
        this.recent = recent;
        this.properties = properties;
        this.clock = clock;
    }

    @PostMapping("/login")
    AdminAuthState login(@Valid @RequestBody AdminLogin body, HttpServletRequest request, HttpServletResponse response) {
        UUID presented = RequestSessions.resolved(request).map(SessionStore.Resolved::session).map(AuthSession::id).orElse(null);
        AdminAuthService.Grant grant = service.login(body.username(), body.password(), addresses.clientAddress(request),
                request.getHeader("User-Agent"), presented);
        cookies.write(response, SessionCookies.Kind.ADMIN_SESSION, grant.session().secret(), null);
        return state(grant.sessionId(), request, null);
    }

    @GetMapping("/session")
    AdminAuthState session(HttpServletRequest request) {
        Optional<SessionStore.Resolved> resolved = RequestSessions.resolved(request);
        if (resolved.isEmpty()) {
            return anonymous(request);
        }
        return switch (resolved.get().resolution()) {
            case ACTIVE, CHALLENGE -> state(resolved.get().session().id(), request, null);
            case LOCKED -> new AdminAuthState("LOCKED", null, null, null, null, csrf(request), null, null);
            default -> anonymous(request);
        };
    }

    @PostMapping("/mfa-verification")
    AdminAuthState verify(@Valid @RequestBody MfaCode body, HttpServletRequest request, HttpServletResponse response) {
        AuthSession session = current(request);
        AdminAuthService.Grant grant = service.verifyMfa(session, body.code());
        if (grant.rotatedSecret() != null) {
            cookies.write(response, SessionCookies.Kind.ADMIN_SESSION, grant.rotatedSecret(), null);
        }
        return state(grant.sessionId(), request, null);
    }

    @PostMapping("/mfa-enrolment")
    MfaEnrolment startEnrolment(HttpServletRequest request) {
        AdminAuthService.Enrolment enrolment = service.startEnrolment(current(request));
        return new MfaEnrolment(enrolment.otpauthUri(), enrolment.expiresAt());
    }

    @PostMapping("/mfa-enrolment/confirmation")
    AdminAuthState confirmEnrolment(@Valid @RequestBody MfaCode body, HttpServletRequest request, HttpServletResponse response) {
        AdminAuthService.Grant grant = service.confirmEnrolment(current(request), body.code());
        cookies.write(response, SessionCookies.Kind.ADMIN_SESSION, grant.rotatedSecret(), null);
        return state(grant.sessionId(), request, grant.recoveryCodes());
    }

    @PostMapping("/recovery-codes")
    RecoveryCodeSet regenerateRecoveryCodes() {
        return new RecoveryCodeSet(service.regenerateRecoveryCodes(recent.require().accountId()));
    }

    @PostMapping("/logout")
    ResponseEntity<Void> logout(HttpServletRequest request, HttpServletResponse response) {
        RequestSessions.resolved(request).map(SessionStore.Resolved::session).ifPresent(service::logout);
        cookies.clear(response, SessionCookies.Kind.ADMIN_SESSION);
        return ResponseEntity.noContent().build();
    }

    private AuthSession current(HttpServletRequest request) {
        return RequestSessions.resolved(request).map(SessionStore.Resolved::session).orElseThrow();
    }

    private AdminAuthState state(UUID sessionId, HttpServletRequest request, List<String> codes) {
        AuthSession s = sessions.find(sessionId).orElseThrow();
        Instant fresh = s.mfaVerifiedAt() == null ? null : s.mfaVerifiedAt().plus(properties.admin().stepUp());
        if (fresh != null && fresh.isBefore(clock.instant())) {
            fresh = null;
        }
        boolean active = s.state() == AuthSession.State.ACTIVE;
        return new AdminAuthState(s.state().name(), active ? s.accountId() : null, s.username(), fresh,
                active ? null : s.challengeExpiresAt(), csrf(request), codes,
                active ? service.remainingRecoveryCodes(s.accountId()) : null);
    }

    private static AdminAuthState anonymous(HttpServletRequest request) {
        return new AdminAuthState("ANONYMOUS", null, null, null, null, csrf(request), null, null);
    }

    private static String csrf(HttpServletRequest request) {
        CsrfToken token = (CsrfToken) request.getAttribute(CsrfToken.class.getName());
        return token == null ? null : token.getToken();
    }
}
