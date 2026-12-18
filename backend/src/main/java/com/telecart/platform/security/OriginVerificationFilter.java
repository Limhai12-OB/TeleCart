package com.telecart.platform.security;

import com.telecart.platform.web.ApiProblems;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.util.Set;

/**
 * Defence in depth for cookie-authenticated APIs (TD-016 §5): an unsafe request that carries an
 * {@code Origin} header must come from an allow-listed application origin or from the same origin
 * the request was addressed to (the SPAs call the API through a same-origin reverse proxy).
 * Requests without the header (non-browser clients) still need a valid CSRF token and session.
 */
public class OriginVerificationFilter extends OncePerRequestFilter {

    private static final Set<String> SAFE = Set.of("GET", "HEAD", "OPTIONS", "TRACE");

    private final Set<String> allowedOrigins;
    private final JsonMapper json;

    public OriginVerificationFilter(Set<String> allowedOrigins, JsonMapper json) {
        this.allowedOrigins = Set.copyOf(allowedOrigins);
        this.json = json;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String origin = request.getHeader("Origin");
        if (origin != null && !SAFE.contains(request.getMethod()) && !allowedOrigins.contains(origin)
                && !sameOrigin(origin, request)) {
            response.setStatus(HttpStatus.FORBIDDEN.value());
            response.setContentType(ApiProblems.PROBLEM_JSON_VALUE);
            json.writeValue(response.getOutputStream(), ApiProblems.problem(HttpStatus.FORBIDDEN, "ORIGIN_NOT_ALLOWED",
                    "Request refused", "Requests from this origin are not allowed."));
            return;
        }
        chain.doFilter(request, response);
    }

    private static boolean sameOrigin(String origin, HttpServletRequest request) {
        String host = request.getHeader("Host");
        return host != null && origin.equals(request.getScheme() + "://" + host);
    }
}
