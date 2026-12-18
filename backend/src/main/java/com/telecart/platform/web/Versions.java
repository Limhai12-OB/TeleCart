package com.telecart.platform.web;

import org.springframework.http.HttpStatus;

/** Optimistic concurrency helpers for quoted ETag / If-Match versions (API design standard). */
public final class Versions {

    private Versions() {
    }

    public static String etag(long version) {
        return "\"" + version + "\"";
    }

    /** Parses an If-Match header; throws 428 when required and missing, 400 when malformed. */
    public static Long ifMatch(String header, boolean required) {
        if (header == null || header.isBlank()) {
            if (required) {
                throw new BusinessRuleViolation(HttpStatus.PRECONDITION_REQUIRED, "PRECONDITION_REQUIRED",
                        "Send the current version in an If-Match header.");
            }
            return null;
        }
        String value = header.trim();
        if (value.startsWith("W/")) {
            value = value.substring(2);
        }
        value = value.replace("\"", "");
        try {
            return Long.parseLong(value);
        } catch (NumberFormatException e) {
            throw new BusinessRuleViolation(HttpStatus.BAD_REQUEST, "MALFORMED_REQUEST", "If-Match must be a version number.");
        }
    }

    public static BusinessRuleViolation conflict() {
        return new BusinessRuleViolation(HttpStatus.PRECONDITION_FAILED, "VERSION_CONFLICT",
                "This item was changed by someone else. Reload and try again.");
    }
}
