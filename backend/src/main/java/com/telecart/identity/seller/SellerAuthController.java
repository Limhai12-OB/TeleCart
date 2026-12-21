package com.telecart.identity.seller;

import com.telecart.identity.ActorType;
import com.telecart.identity.RecentAuthentication;
import com.telecart.identity.TeleCartPrincipal;
import com.telecart.identity.config.IdentityProperties;
import com.telecart.identity.seller.SellerAuthDtos.PasswordConfirmation;
import com.telecart.identity.seller.SellerAuthDtos.PasswordResetCompletion;
import com.telecart.identity.seller.SellerAuthDtos.PasswordResetRequest;
import com.telecart.identity.seller.SellerAuthDtos.SellerLogin;
import com.telecart.identity.seller.SellerAuthDtos.SellerRegistration;
import com.telecart.identity.seller.SellerAuthDtos.SellerSessionState;
import com.telecart.identity.seller.SellerAuthDtos.SessionInfo;
import com.telecart.identity.seller.SellerAuthDtos.SessionList;
import com.telecart.identity.session.AuthSession;
import com.telecart.identity.session.IssuedSecret;
import com.telecart.identity.session.RememberedDevices;
import com.telecart.identity.session.RequestSessions;
import com.telecart.identity.session.SessionCookies;
import com.telecart.identity.session.SessionStore;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.ClientAddressResolver;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

/** Seller authentication API (registerSeller … completePasswordReset, TD-019 "Seller authentication"). */
@RestController
@RequestMapping("/api/v1/seller")
public class SellerAuthController {

    private final SellerAuthService service;
    private final SellerAccounts accounts;
    private final SessionStore sessions;
    private final RememberedDevices devices;
    private final SessionCookies cookies;
    private final ClientAddressResolver addresses;
    private final RecentAuthentication recent;
    private final IdentityProperties properties;
    private final Clock clock;

    public SellerAuthController(SellerAuthService service, SellerAccounts accounts, SessionStore sessions,
                                RememberedDevices devices, SessionCookies cookies, ClientAddressResolver addresses,
                                RecentAuthentication recent, IdentityProperties properties, Clock clock) {
        this.service = service;
        this.accounts = accounts;
        this.sessions = sessions;
        this.devices = devices;
        this.cookies = cookies;
        this.addresses = addresses;
        this.recent = recent;
        this.properties = properties;
        this.clock = clock;
    }

    @PostMapping("/registrations")
    ResponseEntity<SellerSessionState> register(@Valid @RequestBody SellerRegistration body, HttpServletRequest request,
                                                HttpServletResponse response,
                                                @RequestHeader(value = "Accept-Language", required = false) String language) {
        SellerAuthService.SessionGrant grant = service.register(body.username(), body.password(), body.recoveryEmail(),
                body.acceptedTermsVersion(), language == null ? null : language.toLowerCase(Locale.ROOT).startsWith("en") ? "en" : "km",
                addresses.clientAddress(request), request.getHeader("User-Agent"));
        writeGrant(response, grant);
        return ResponseEntity.status(HttpStatus.CREATED).body(state(grant.session().id(), request, "ACTIVE"));
    }

    @PostMapping("/auth/login")
    SellerSessionState login(@Valid @RequestBody SellerLogin body, HttpServletRequest request, HttpServletResponse response) {
        UUID presented = RequestSessions.resolved(request).map(SessionStore.Resolved::session).map(AuthSession::id).orElse(null);
        SellerAuthService.SessionGrant grant = service.login(body.username(), body.password(), Boolean.TRUE.equals(body.rememberDevice()),
                addresses.clientAddress(request), request.getHeader("User-Agent"), presented);
        writeGrant(response, grant);
        return state(grant.session().id(), request, "ACTIVE");
    }

    /** Session state for the SPA; never refreshes activity, always issues a CSRF token. */
    @GetMapping("/auth/session")
    SellerSessionState session(HttpServletRequest request) {
        Optional<SessionStore.Resolved> resolved = RequestSessions.resolved(request);
        if (resolved.isPresent() && resolved.get().resolution() == SessionStore.Resolution.ACTIVE) {
            return state(resolved.get().session().id(), request, "ACTIVE");
        }
        if (resolved.isPresent() && resolved.get().resolution() == SessionStore.Resolution.LOCKED) {
            AuthSession s = resolved.get().session();
            return new SellerSessionState("LOCKED", null, s.username(), null, null, s.absoluteExpiresAt(), null,
                    csrf(request), s.rememberedDeviceId() != null);
        }
        Optional<RememberedDevices.Device> device = devices.resolve(cookies.read(request, SessionCookies.Kind.DEVICE).orElse(null));
        if (device.isPresent()) {
            return new SellerSessionState("LOCKED", null, device.get().username(), null, null, null, null, csrf(request), true);
        }
        return new SellerSessionState("ANONYMOUS", null, null, null, null, null, null, csrf(request), null);
    }

    @PostMapping("/auth/session/unlock")
    SellerSessionState unlock(@Valid @RequestBody PasswordConfirmation body, HttpServletRequest request, HttpServletResponse response) {
        AuthSession locked = RequestSessions.resolved(request)
                .filter(r -> r.resolution() == SessionStore.Resolution.LOCKED).map(SessionStore.Resolved::session).orElse(null);
        RememberedDevices.Device device = locked != null ? null
                : devices.resolve(cookies.read(request, SessionCookies.Kind.DEVICE).orElse(null)).orElse(null);
        SellerAuthService.SessionGrant grant = service.unlock(locked, device, body.password(), addresses.clientAddress(request),
                request.getHeader("User-Agent"));
        writeGrant(response, grant);
        return state(grant.session().id(), request, "ACTIVE");
    }

    @PostMapping("/auth/reauthentication")
    SellerSessionState reauthenticate(@Valid @RequestBody PasswordConfirmation body, HttpServletRequest request) {
        TeleCartPrincipal principal = recent.current();
        service.reauthenticate(principal.accountId(), principal.sessionId(), body.password(), addresses.clientAddress(request));
        return state(principal.sessionId(), request, "REAUTHENTICATED");
    }

    @PostMapping("/auth/logout")
    ResponseEntity<Void> logout(HttpServletRequest request, HttpServletResponse response) {
        RequestSessions.resolved(request).map(SessionStore.Resolved::session).ifPresent(service::logout);
        devices.resolve(cookies.read(request, SessionCookies.Kind.DEVICE).orElse(null)).ifPresent(service::logoutDevice);
        cookies.clear(response, SessionCookies.Kind.SELLER_SESSION);
        cookies.clear(response, SessionCookies.Kind.DEVICE);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/auth/sessions")
    SessionList sessions() {
        TeleCartPrincipal principal = recent.current();
        return new SessionList(sessions.liveSessions(ActorType.SELLER, principal.accountId()).stream()
                .map(s -> new SessionInfo(s.id(), s.createdAt(), s.lastActivityAt(), s.rememberedDeviceId() != null,
                        s.id().equals(principal.sessionId()), sessions.deviceLabel(s.id()).orElse(null),
                        s.miniApp() ? "SELLER_APP" : "WEBSITE"))
                .toList());
    }

    @DeleteMapping("/auth/sessions/{sessionId}")
    ResponseEntity<Void> revoke(@PathVariable UUID sessionId) {
        if (!service.revokeSession(recent.current().accountId(), sessionId)) {
            throw new BusinessRuleViolation(HttpStatus.NOT_FOUND, "NOT_FOUND", "The requested resource was not found.");
        }
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/auth/sessions/revocation")
    ResponseEntity<Void> logoutAll(HttpServletResponse response) {
        service.logoutAll(recent.current().accountId());
        cookies.clear(response, SessionCookies.Kind.SELLER_SESSION);
        cookies.clear(response, SessionCookies.Kind.DEVICE);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/auth/password-reset-requests")
    ResponseEntity<Void> requestReset(@Valid @RequestBody PasswordResetRequest body, HttpServletRequest request) {
        service.requestPasswordReset(body.usernameOrEmail(), addresses.clientAddress(request));
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/auth/password-resets")
    ResponseEntity<Void> completeReset(@Valid @RequestBody PasswordResetCompletion body, HttpServletRequest request,
                                       HttpServletResponse response) {
        service.completePasswordReset(body.token(), body.newPassword(), addresses.clientAddress(request));
        cookies.clear(response, SessionCookies.Kind.SELLER_SESSION);
        cookies.clear(response, SessionCookies.Kind.DEVICE);
        return ResponseEntity.noContent().build();
    }

    private void writeGrant(HttpServletResponse response, SellerAuthService.SessionGrant grant) {
        IssuedSecret device = grant.device();
        Duration sessionCookieAge = device == null ? null
                : Duration.between(clock.instant(), grant.session().expiresAt());
        cookies.write(response, SessionCookies.Kind.SELLER_SESSION, grant.session().secret(), sessionCookieAge);
        if (device != null) {
            cookies.write(response, SessionCookies.Kind.DEVICE, device.secret(), Duration.between(clock.instant(), device.expiresAt()));
        }
    }

    private SellerSessionState state(UUID sessionId, HttpServletRequest request, String state) {
        AuthSession s = sessions.find(sessionId).orElseThrow();
        boolean emailVerified = accounts.byId(s.accountId()).map(SellerAccounts.SellerAccount::emailVerified).orElse(false);
        Instant recentUntil = s.recentAuthAt() == null ? null : s.recentAuthAt().plus(properties.recentAuthentication());
        if (recentUntil != null && recentUntil.isBefore(clock.instant())) {
            recentUntil = null;
        }
        return new SellerSessionState(state, s.accountId(), s.username(), emailVerified, s.idleExpiresAt(),
                s.absoluteExpiresAt(), recentUntil, csrf(request), s.rememberedDeviceId() != null);
    }

    static String csrf(HttpServletRequest request) {
        CsrfToken token = (CsrfToken) request.getAttribute(CsrfToken.class.getName());
        return token == null ? null : token.getToken();
    }
}
