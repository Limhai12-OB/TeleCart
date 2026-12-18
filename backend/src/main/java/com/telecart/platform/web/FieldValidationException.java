package com.telecart.platform.web;

/** A single invalid field detected by business validation; rendered as 422 VALIDATION_FAILED with errors[]. */
public class FieldValidationException extends RuntimeException {

    private final String field;
    private final String code;

    public FieldValidationException(String field, String code, String message) {
        super(message);
        this.field = field;
        this.code = code;
    }

    public String field() {
        return field;
    }

    public String code() {
        return code;
    }
}
