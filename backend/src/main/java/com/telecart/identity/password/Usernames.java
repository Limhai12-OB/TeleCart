package com.telecart.identity.password;

import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Pattern;

/** Username rules (OI-036 proposal): NFKC, 3-32 of [A-Za-z0-9._], compared case-insensitively. */
public final class Usernames {

    private static final Pattern DISPLAY = Pattern.compile("^[A-Za-z0-9._]{3,32}$");

    private Usernames() {
    }

    public static String display(String raw) {
        return raw == null ? "" : Normalizer.normalize(raw.trim(), Normalizer.Form.NFKC);
    }

    public static boolean valid(String display) {
        return DISPLAY.matcher(display).matches();
    }

    public static String normalized(String raw) {
        return display(raw).toLowerCase(Locale.ROOT);
    }
}
