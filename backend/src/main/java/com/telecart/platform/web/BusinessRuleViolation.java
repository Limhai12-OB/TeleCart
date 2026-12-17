package com.telecart.platform.web;

import org.springframework.http.HttpStatus;

/** Business rule refusal mapped to a problem response with a stable code (TD-007 §5). */
public class BusinessRuleViolation extends RuntimeException {

    private final HttpStatus status;
    private final String code;

    public BusinessRuleViolation(HttpStatus status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }

    public HttpStatus status() {
        return status;
    }

    public String code() {
        return code;
    }
}
