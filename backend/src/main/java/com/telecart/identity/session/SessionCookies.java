package com.telecart.identity.session;

import com.telecart.identity.config.IdentityProperties;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Optional;

/**
 * Session cookies (TD-016 §2): HttpOnly, SameSite=Strict, Secure outside local development, no
 * Domain attribute. Production names use the {@code __Host-} prefix with Path=/ (enforced by
 * IdentityConfigurationGuard); local development scopes cookies by path because the seller and
 * administrator apps share the host name {@code localhost}.
 */
@Component
public class SessionCookies {

    public enum Kind { SELLER_SESSION, ADMIN_SESSION, DEVICE, CSRF }

    private final IdentityProperties.Cookies cookies;

    public SessionCookies(IdentityProperties properties) {
        this.cookies = properties.cookies();
    }

    public Optional<String> read(HttpServletRequest request, Kind kind) {
        Cookie[] all = request.getCookies();
        if (all == null) {
            return Optional.empty();
        }
        String name = name(kind);
        String found = null;
        for (Cookie cookie : all) {
            if (name.equals(cookie.getName())) {
                if (found != null) {
                    return Optional.empty(); // duplicate cookies (cookie tossing): trust neither
                }
                found = cookie.getValue();
            }
        }
        return Optional.ofNullable(found).filter(v -> v.length() >= 32 && v.length() <= 200);
    }

    /** Writes a cookie; {@code maxAge} null means a browser-session cookie. */
    public void write(HttpServletResponse response, Kind kind, String value, Duration maxAge) {
        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie.from(name(kind), value)
                .httpOnly(true).secure(cookies.secure()).sameSite("Strict").path(path(kind));
        if (maxAge != null) {
            builder.maxAge(maxAge);
        }
        response.addHeader(HttpHeaders.SET_COOKIE, builder.build().toString());
    }

    public void clear(HttpServletResponse response, Kind kind) {
        response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from(name(kind), "")
                .httpOnly(true).secure(cookies.secure()).sameSite("Strict").path(path(kind)).maxAge(0).build().toString());
    }

    String name(Kind kind) {
        return switch (kind) {
            case SELLER_SESSION -> cookies.sellerSessionName();
            case ADMIN_SESSION -> cookies.adminSessionName();
            case DEVICE -> cookies.deviceName();
            case CSRF -> cookies.csrfName();
        };
    }

    String path(Kind kind) {
        return switch (kind) {
            case SELLER_SESSION -> cookies.sellerSessionPath();
            case ADMIN_SESSION -> cookies.adminSessionPath();
            case DEVICE -> cookies.devicePath();
            case CSRF -> cookies.secure() && cookies.csrfName().startsWith("__Host-") ? "/" : "/api";
        };
    }
}
