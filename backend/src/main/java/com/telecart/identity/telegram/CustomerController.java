package com.telecart.identity.telegram;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.telecart.identity.RecentAuthentication;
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

    public record PreferencesUpdate(@NotNull @Pattern(regexp = "km|en") String language) {
    }

    private final CustomerAuthService service;
    private final CustomerSessionStore sessions;
    private final RecentAuthentication principals;
    private final ClientAddressResolver addresses;

    public CustomerController(CustomerAuthService service, CustomerSessionStore sessions, RecentAuthentication principals,
                              ClientAddressResolver addresses) {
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
