package com.telecart.identity.session;

import com.telecart.platform.crypto.Digests;
import com.telecart.platform.crypto.SecretBox;
import com.telecart.platform.crypto.SecureTokens;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.csrf.DefaultCsrfToken;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

/**
 * Signed double-submit CSRF token (OWASP CSRF cheat sheet, "signed double-submit cookie"). The
 * token is kept in an HttpOnly, SameSite=Strict cookie and handed to the SPA in the session-state
 * response body; the SPA keeps it in memory and returns it in {@code X-CSRF-Token}. The HMAC
 * prevents an attacker who can plant cookies from choosing a valid token. Spring Security's
 * CsrfFilter performs the comparison (with BREACH masking of the value given to the client).
 */
@Component
public class SignedCsrfTokenRepository implements CsrfTokenRepository {

    public static final String HEADER = "X-CSRF-Token";
    private static final String PARAMETER = "_csrf";

    private final SessionCookies cookies;
    private final byte[] key;

    public SignedCsrfTokenRepository(SessionCookies cookies, SecretBox secrets) {
        this.cookies = cookies;
        this.key = secrets.derivedKey("csrf-token");
    }

    @Override
    public CsrfToken generateToken(HttpServletRequest request) {
        String nonce = SecureTokens.random(24);
        return new DefaultCsrfToken(HEADER, PARAMETER, nonce + "." + sign(nonce));
    }

    @Override
    public void saveToken(CsrfToken token, HttpServletRequest request, HttpServletResponse response) {
        if (IdentityAuthenticationFilter.bearer(request) != null) {
            // Bearer requests (seller app, customer app) carry no ambient credential and are given no
            // cookie at all: a cookie would make the next app request look like a cookie request.
            return;
        }
        if (token == null) {
            cookies.clear(response, SessionCookies.Kind.CSRF);
        } else {
            cookies.write(response, SessionCookies.Kind.CSRF, token.getToken(), null);
        }
    }

    @Override
    public CsrfToken loadToken(HttpServletRequest request) {
        return cookies.read(request, SessionCookies.Kind.CSRF).filter(this::valid)
                .map(value -> new DefaultCsrfToken(HEADER, PARAMETER, value)).orElse(null);
    }

    private boolean valid(String value) {
        int dot = value.indexOf('.');
        if (dot <= 0) {
            return false;
        }
        byte[] expected = sign(value.substring(0, dot)).getBytes(StandardCharsets.US_ASCII);
        return Digests.equal(expected, value.substring(dot + 1).getBytes(StandardCharsets.US_ASCII));
    }

    private String sign(String nonce) {
        return Base64.getUrlEncoder().withoutPadding()
                .encodeToString(Digests.hmacSha256(key, nonce.getBytes(StandardCharsets.US_ASCII)));
    }
}
