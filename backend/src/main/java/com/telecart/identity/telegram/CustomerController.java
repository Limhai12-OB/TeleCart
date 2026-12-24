package com.telecart.identity.telegram;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.telecart.identity.ActorType;
import com.telecart.identity.CustomerMessaging;
import com.telecart.identity.RecentAuthentication;
import com.telecart.identity.TeleCartPrincipal;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.FieldValidationException;
import com.telecart.platform.web.RequestRateLimits;
import com.telecart.identity.session.CustomerSessionStore;
import com.telecart.identity.session.RequestSessions;
import com.telecart.platform.web.ClientAddressResolver;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.UUID;

/** Customer identity API for the Telegram Mini App (createCustomerSession … updateCustomerPreferences). */
@RestController
@RequestMapping("/api/v1/customer")
public class CustomerController {

    public record TelegramSessionRequest(@NotBlank @Size(max = 4000) String initData, @Size(max = 500) String storeSlug) {
        @Override
        public String toString() {
            return "TelegramSessionRequest[<redacted>]";
        }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record CustomerProfileView(UUID customerId, String displayName, String language) {
    }

    public record CustomerSessionView(String accessToken, Instant expiresAt, CustomerProfileView customer) {
        @Override
        public String toString() {
            return "CustomerSessionView[<redacted>]";
        }
    }

    /** getCustomerNotificationPermission / updateCustomerNotificationPermission (RD-T01). */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record NotificationPermissionView(String status, boolean mayPrompt, Instant updatedAt) {
    }

    public record NotificationPermissionUpdate(String decision) {
    }

    public record PreferencesUpdate(@NotNull @Pattern(regexp = "km|en") String language) {
    }

    private final CustomerAuthService service;
    private final CustomerSessionStore sessions;
    private final RecentAuthentication principals;
    private final ClientAddressResolver addresses;
    private final CustomerMessaging messaging;
    private final RequestRateLimits limits;

    public CustomerController(CustomerAuthService service, CustomerSessionStore sessions, RecentAuthentication principals,
                              ClientAddressResolver addresses, CustomerMessaging messaging, RequestRateLimits limits) {
        this.messaging = messaging;
        this.limits = limits;
        this.service = service;
        this.sessions = sessions;
        this.principals = principals;
        this.addresses = addresses;
    }

    @PostMapping("/auth/telegram-sessions")
    ResponseEntity<CustomerSessionView> createSession(@Valid @RequestBody TelegramSessionRequest body, HttpServletRequest request) {
        CustomerAuthService.CustomerSessionGrant grant = service.createSession(body.initData(), addresses.clientAddress(request));
        return ResponseEntity.status(HttpStatus.CREATED).header("Cache-Control", "no-store")
                .body(new CustomerSessionView(grant.session().secret(), grant.session().expiresAt(), view(grant.profile())));
    }

    @DeleteMapping("/auth/session")
    ResponseEntity<Void> deleteSession(HttpServletRequest request) {
        RequestSessions.customer(request).ifPresent(s -> sessions.revoke(s.sessionId()));
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/notification-permission")
    ResponseEntity<NotificationPermissionView> notificationPermission() {
        UUID customer = customerId();
        limits.check(RequestRateLimits.Category.AUTHENTICATED, customer.toString());
        return ResponseEntity.ok().header("Cache-Control", "no-store").body(permissionView(messaging.permission(customer)));
    }

    /**
     * The customer's choice after Telegram's write-access prompt, or turning messages on or off later (RD-T01). The
     * destination is always the session's validated Telegram user; the request carries no chat or user id.
     */
    @PutMapping("/notification-permission")
    ResponseEntity<NotificationPermissionView> updateNotificationPermission(@RequestBody(required = false) NotificationPermissionUpdate body) {
        UUID customer = customerId();
        limits.check(RequestRateLimits.Category.AUTHENTICATED, customer.toString());
        if (body == null || body.decision() == null || !CustomerMessaging.DECISIONS.contains(body.decision())) {
            throw new FieldValidationException("decision", "VALIDATION_FAILED", "Choose ALLOWED, DECLINED or TURNED_OFF.");
        }
        return ResponseEntity.ok().header("Cache-Control", "no-store").body(permissionView(messaging.decide(customer, body.decision())));
    }

    private UUID customerId() {
        TeleCartPrincipal principal = principals.current();
        if (principal.actorType() != ActorType.CUSTOMER) {
            throw new BusinessRuleViolation(HttpStatus.FORBIDDEN, "FORBIDDEN", "This action is not available for this account.");
        }
        return principal.accountId();
    }

    private static NotificationPermissionView permissionView(CustomerMessaging.Permission p) {
        return new NotificationPermissionView(p.status(), p.mayPrompt(), p.updatedAt());
    }

    @GetMapping("/me")
    CustomerProfileView profile() {
        return view(service.profile(principals.current().accountId()));
    }

    @PatchMapping("/me/preferences")
    CustomerProfileView preferences(@Valid @RequestBody PreferencesUpdate body) {
        return view(service.updateLanguage(principals.current().accountId(), body.language()));
    }

    private static CustomerProfileView view(CustomerAuthService.CustomerProfile p) {
        return new CustomerProfileView(p.customerId(), p.displayName(), p.language());
    }
}
