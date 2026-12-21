package com.telecart.identity.password;

import java.util.Locale;
import java.util.regex.Pattern;

/** Recovery email normalization: trimmed, domain lower-cased; local part preserved. */
public final class Emails {

    private static final Pattern SHAPE = Pattern.compile("^[^\\s@]{1,64}@[A-Za-z0-9.-]{1,253}\\.[A-Za-z]{2,63}$");

    private Emails() {
    }

    public static String normalize(String raw) {
        String value = raw == null ? "" : raw.trim();
        int at = value.lastIndexOf('@');
        return at < 0 ? value : value.substring(0, at) + "@" + value.substring(at + 1).toLowerCase(Locale.ROOT);
    }

    public static boolean valid(String normalized) {
        return normalized.length() <= 254 && SHAPE.matcher(normalized).matches();
    }

    public static String masked(String email) {
        if (email == null) {
            return null;
        }
        int at = email.indexOf('@');
        if (at <= 1) {
            return "***" + email.substring(Math.max(at, 0));
        }
        return email.charAt(0) + "***" + email.substring(at);
    }
}
