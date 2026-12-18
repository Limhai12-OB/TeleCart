package com.telecart.identity.password;

import com.telecart.identity.config.IdentityProperties;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;

/**
 * Password policy per NIST SP 800-63B rev. 4 and OWASP: length only (15..max code points), no
 * composition rules, no truncation, paste allowed, local blocklist of common and breached
 * passwords plus context words. Nothing is sent to external services.
 */
@Component
public class PasswordPolicy {

    public enum Violation { TOO_SHORT, TOO_LONG, COMMON_PASSWORD, CONTAINS_USERNAME, CONTAINS_SERVICE_NAME, REPETITIVE }

    private static final Set<String> CONTEXT_WORDS = Set.of("telecart", "tele cart", "tele-cart");

    private final int minLength;
    private final int maxLength;
    private final Set<String> blocklist;

    public PasswordPolicy(IdentityProperties properties) {
        this.minLength = properties.password().minLength();
        this.maxLength = properties.password().maxLength();
        this.blocklist = load();
    }

    public int minLength() {
        return minLength;
    }

    public int maxLength() {
        return maxLength;
    }

    /** Input-size guard applied before any hashing (resource exhaustion). */
    public boolean withinInputBound(String password) {
        return password != null && password.length() <= maxLength * 2;
    }

    public Optional<Violation> check(String password, String username) {
        int length = password.codePointCount(0, password.length());
        if (length < minLength) {
            return Optional.of(Violation.TOO_SHORT);
        }
        if (length > maxLength) {
            return Optional.of(Violation.TOO_LONG);
        }
        String lower = password.toLowerCase(Locale.ROOT);
        if (blocklist.contains(lower)) {
            return Optional.of(Violation.COMMON_PASSWORD);
        }
        if (username != null && username.length() >= 3 && lower.contains(username.toLowerCase(Locale.ROOT))) {
            return Optional.of(Violation.CONTAINS_USERNAME);
        }
        for (String word : CONTEXT_WORDS) {
            if (lower.contains(word)) {
                return Optional.of(Violation.CONTAINS_SERVICE_NAME);
            }
        }
        if (password.codePoints().distinct().count() <= 2) {
            return Optional.of(Violation.REPETITIVE);
        }
        return Optional.empty();
    }

    int blocklistSize() {
        return blocklist.size();
    }

    private static Set<String> load() {
        Set<String> words = new HashSet<>(16_384);
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                new ClassPathResource("security/common-passwords.txt").getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                if (!line.isBlank()) {
                    words.add(line.trim().toLowerCase(Locale.ROOT));
                }
            }
        } catch (IOException e) {
            throw new UncheckedIOException("Password blocklist missing", e);
        }
        return Set.copyOf(words);
    }
}
