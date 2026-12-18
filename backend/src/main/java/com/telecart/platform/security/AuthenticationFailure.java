package com.telecart.platform.security;

import jakarta.servlet.http.HttpServletRequest;

/**
 * Specific reason an authentication attempt was refused (for example SESSION_LOCKED), recorded
 * by an authentication filter and rendered by the platform's 401 entry point.
 */
public record AuthenticationFailure(String code, String detail) {

    public static final String ATTRIBUTE = AuthenticationFailure.class.getName();

    public static void record(HttpServletRequest request, String code, String detail) {
        request.setAttribute(ATTRIBUTE, new AuthenticationFailure(code, detail));
    }
}
