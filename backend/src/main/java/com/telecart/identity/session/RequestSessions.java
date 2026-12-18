package com.telecart.identity.session;

import jakarta.servlet.http.HttpServletRequest;

import java.util.Optional;

/** Request attributes set by {@link IdentityAuthenticationFilter} for identity controllers. */
public final class RequestSessions {

    static final String RESOLVED = RequestSessions.class.getName() + ".resolved";
    static final String CUSTOMER = RequestSessions.class.getName() + ".customer";

    private RequestSessions() {
    }

    /** The seller or administrator session resolved for this request (any state), if any. */
    public static Optional<SessionStore.Resolved> resolved(HttpServletRequest request) {
        return Optional.ofNullable((SessionStore.Resolved) request.getAttribute(RESOLVED));
    }

    public static Optional<CustomerSessionStore.CustomerSession> customer(HttpServletRequest request) {
        return Optional.ofNullable((CustomerSessionStore.CustomerSession) request.getAttribute(CUSTOMER));
    }
}
