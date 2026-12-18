package com.telecart.seller;

import com.telecart.platform.web.FieldValidationException;

/**
 * Phone normalization to E.164 (FR-ONB-001). Cambodian national numbers (leading 0, 8–9 digits
 * after it) become +855…; other numbers must already be international (+ and 8–15 digits). The
 * accepted country list is pending OI-004, so any valid E.164 number is accepted. A valid format
 * proves nothing about ownership.
 */
public final class PhoneNumbers {

    private PhoneNumbers() {
    }

    public static String normalize(String raw) {
        if (raw == null) {
            throw invalid();
        }
        String compact = raw.trim().replaceAll("[\\s().-]", "");
        if (compact.startsWith("00")) {
            compact = "+" + compact.substring(2);
        }
        if (compact.matches("^0[1-9][0-9]{7,8}$")) {
            compact = "+855" + compact.substring(1);
        }
        if (compact.startsWith("+8550")) {
            compact = "+855" + compact.substring(5);
        }
        if (!compact.matches("^\\+[1-9][0-9]{7,14}$")) {
            throw invalid();
        }
        if (compact.startsWith("+855") && !compact.matches("^\\+855[1-9][0-9]{7,8}$")) {
            throw invalid();
        }
        return compact;
    }

    private static FieldValidationException invalid() {
        return new FieldValidationException("phoneE164", "PHONE_INVALID",
                "Enter a Cambodian mobile number (for example 012 345 678) or an international number starting with +.");
    }
}
