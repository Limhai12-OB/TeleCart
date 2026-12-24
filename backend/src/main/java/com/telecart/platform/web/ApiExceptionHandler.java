package com.telecart.platform.web;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.List;
import java.util.Map;

/**
 * Maps exceptions to RFC 9457 problems (TD-014 §6). Never exposes stack traces, SQL or class names.
 */
@RestControllerAdvice
public class ApiExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    @ExceptionHandler(BusinessRuleViolation.class)
    ResponseEntity<ProblemDetail> businessRule(BusinessRuleViolation ex) {
        ResponseEntity<ProblemDetail> response = ApiProblems.response(ex.status(), ex.code(), "Request refused", ex.getMessage());
        ex.properties().forEach(response.getBody()::setProperty);
        return response;
    }

    @ExceptionHandler(FieldValidationException.class)
    ResponseEntity<ProblemDetail> invalidField(FieldValidationException ex) {
        return validation(List.of(Map.of("field", ex.field(), "code", ex.code(), "message", ex.getMessage())));
    }

    @ExceptionHandler(RateLimitedException.class)
    ResponseEntity<ProblemDetail> rateLimited(RateLimitedException ex) {
        // Round up: Retry-After must never tell the client to retry before the block ends.
        long seconds = Math.max(1, (ex.retryAfter().toMillis() + 999) / 1000);
        ResponseEntity<ProblemDetail> response = ApiProblems.response(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED",
                "Too many requests", "Too many attempts. Try again later.");
        response.getBody().setProperty("retryAfterSeconds", seconds);
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).contentType(ApiProblems.PROBLEM_JSON)
                .header("Retry-After", String.valueOf(seconds)).body(response.getBody());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ProblemDetail> invalidBody(MethodArgumentNotValidException ex) {
        List<Map<String, String>> errors = ex.getBindingResult().getFieldErrors().stream()
                .map(e -> Map.of("field", e.getField(), "code", String.valueOf(e.getCode()),
                        "message", String.valueOf(e.getDefaultMessage())))
                .toList();
        return validation(errors);
    }

    @ExceptionHandler(HandlerMethodValidationException.class)
    ResponseEntity<ProblemDetail> invalidParameters(HandlerMethodValidationException ex) {
        List<Map<String, String>> errors = ex.getParameterValidationResults().stream()
                .flatMap(r -> r.getResolvableErrors().stream().map(e -> Map.of(
                        "field", String.valueOf(r.getMethodParameter().getParameterName()),
                        "code", String.valueOf(e.getCodes() == null || e.getCodes().length == 0 ? "Invalid" : e.getCodes()[e.getCodes().length - 1]),
                        "message", String.valueOf(e.getDefaultMessage()))))
                .toList();
        return validation(errors);
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class,
            MissingServletRequestParameterException.class, MissingRequestHeaderException.class})
    ResponseEntity<ProblemDetail> malformed(Exception ex) {
        return ApiProblems.response(HttpStatus.BAD_REQUEST, "MALFORMED_REQUEST", "Malformed request",
                "The request could not be read.");
    }

    @ExceptionHandler(NoResourceFoundException.class)
    ResponseEntity<ProblemDetail> notFound(NoResourceFoundException ex) {
        return ApiProblems.response(HttpStatus.NOT_FOUND, "NOT_FOUND", "Not found", "The resource does not exist.");
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    ResponseEntity<ProblemDetail> methodNotAllowed(HttpRequestMethodNotSupportedException ex) {
        return ApiProblems.response(HttpStatus.METHOD_NOT_ALLOWED, "METHOD_NOT_ALLOWED", "Method not allowed",
                "The method is not supported for this resource.");
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    ResponseEntity<ProblemDetail> unsupportedMediaType(HttpMediaTypeNotSupportedException ex) {
        return ApiProblems.response(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "UNSUPPORTED_MEDIA_TYPE",
                "Unsupported media type", "The content type is not supported.");
    }

    @ExceptionHandler(org.springframework.web.multipart.MaxUploadSizeExceededException.class)
    ResponseEntity<ProblemDetail> tooLarge(org.springframework.web.multipart.MaxUploadSizeExceededException ex) {
        return ApiProblems.response(HttpStatus.PAYLOAD_TOO_LARGE, "PAYLOAD_TOO_LARGE", "File too large",
                "The file is larger than allowed.");
    }

    @ExceptionHandler({org.springframework.web.multipart.MultipartException.class,
            org.springframework.web.multipart.support.MissingServletRequestPartException.class})
    ResponseEntity<ProblemDetail> badMultipart(Exception ex) {
        return ApiProblems.response(HttpStatus.BAD_REQUEST, "MALFORMED_REQUEST", "Malformed request",
                "The upload is incomplete. Choose the file again.");
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ProblemDetail> unexpected(Exception ex) {
        log.error("Unexpected error", ex);
        return ApiProblems.response(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Unexpected error",
                "An unexpected error occurred. Quote the correlation identifier when reporting it.");
    }

    private ResponseEntity<ProblemDetail> validation(List<Map<String, String>> errors) {
        ResponseEntity<ProblemDetail> response = ApiProblems.response(HttpStatus.UNPROCESSABLE_CONTENT,
                "VALIDATION_FAILED", "Validation failed", "One or more fields are invalid.");
        response.getBody().setProperty("errors", errors);
        return response;
    }
}
