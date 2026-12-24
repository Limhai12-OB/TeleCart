package com.telecart.platform.web;

import org.springframework.http.HttpStatus;

/** Business rule refusal mapped to a problem response with a stable code (TD-007 §5). */
public class BusinessRuleViolation extends RuntimeException {

    private final HttpStatus status;
    private final String code;
    private final java.util.Map<String, Object> properties;

    public BusinessRuleViolation(HttpStatus status, String code, String message) {
        this(status, code, message, java.util.Map.of());
    }

    /** With extra problem members (for example the SKUs that are short); never personal data or secrets. */
    public BusinessRuleViolation(HttpStatus status, String code, String message, java.util.Map<String, Object> properties) {
        super(message);
        this.status = status;
        this.code = code;
        this.properties = java.util.Map.copyOf(properties);
    }

    public java.util.Map<String, Object> properties() {
        return properties;
    }

    public HttpStatus status() {
        return status;
    }

    public String code() {
        return code;
    }
}
