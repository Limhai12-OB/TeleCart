package com.telecart.platform.web;

import com.telecart.support.PostgresTestSupport;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Validation and error mapping foundation, exercised through a test-only controller. */
@SpringBootTest(properties = "telecart.environment=test")
@AutoConfigureMockMvc
@Import(ValidationIntegrationTest.ProbeController.class)
class ValidationIntegrationTest extends PostgresTestSupport {

    @TestConfiguration
    @RestController
    static class ProbeController {
        @GetMapping("/api/v1/public/test-probe")
        String probe(@RequestParam @Min(1) @Max(100) int limit) {
            return "ok";
        }

        @GetMapping("/api/v1/public/test-failure")
        String failure() {
            throw new IllegalStateException("internal detail that must not leak");
        }

        @GetMapping("/api/v1/public/test-rule")
        String rule() {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "INVALID_STATE_TRANSITION", "Not allowed now.");
        }
    }

    @Autowired
    MockMvc mvc;

    @Test
    void invalidParameterReturns422WithFieldErrors() throws Exception {
        mvc.perform(get("/api/v1/public/test-probe").param("limit", "500"))
                .andExpect(status().isUnprocessableContent())
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"))
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.errors[0].field").value("limit"));
    }

    @Test
    void malformedParameterReturns400() throws Exception {
        mvc.perform(get("/api/v1/public/test-probe").param("limit", "abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));
    }

    @Test
    void unexpectedErrorsDoNotLeakInternals() throws Exception {
        mvc.perform(get("/api/v1/public/test-failure"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.code").value("INTERNAL_ERROR"))
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("internal detail"))));
    }

    @Test
    void businessRuleViolationsUseTheirStableCode() throws Exception {
        mvc.perform(get("/api/v1/public/test-rule"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INVALID_STATE_TRANSITION"))
                .andExpect(jsonPath("$.type").value("urn:telecart:problem:invalid-state-transition"));
    }
}
