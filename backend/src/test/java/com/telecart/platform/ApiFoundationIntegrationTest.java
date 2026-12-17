package com.telecart.platform;

import com.telecart.support.PostgresTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalManagementPort;
import org.springframework.boot.test.web.server.LocalServerPort;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Real HTTP against the running application on PostgreSQL: public status operation, health,
 * correlation identifiers, problem responses, deny-by-default and security headers.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"management.server.port=0", "telecart.environment=test"})
class ApiFoundationIntegrationTest extends PostgresTestSupport {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private final HttpClient http = HttpClient.newHttpClient();

    @LocalServerPort
    int port;

    @LocalManagementPort
    int managementPort;

    private HttpResponse<String> send(HttpRequest.Builder request) throws Exception {
        return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpRequest.Builder get(String path) {
        return HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).GET();
    }

    @Test
    void platformStatusIsPublicAndMatchesTheContract() throws Exception {
        HttpResponse<String> response = send(get("/api/v1/public/platform-status"));
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.headers().firstValue("Content-Type")).hasValueSatisfying(v -> assertThat(v).startsWith("application/json"));
        JsonNode body = JSON.readTree(response.body());
        assertThat(body.get("maintenanceScheduled").asBoolean()).isFalse();
        assertThat(body.has("maintenanceStartsAt")).isFalse();
    }

    @Test
    void correlationIdIsEchoedWhenValidAndGeneratedOtherwise() throws Exception {
        HttpResponse<String> echoed = send(get("/api/v1/public/platform-status").header("X-Correlation-Id", "test-corr-0001"));
        assertThat(echoed.headers().firstValue("X-Correlation-Id")).contains("test-corr-0001");
        HttpResponse<String> replaced = send(get("/api/v1/public/platform-status").header("X-Correlation-Id", "bad id <script>"));
        assertThat(replaced.headers().firstValue("X-Correlation-Id")).hasValueSatisfying(v ->
                assertThat(v).matches("^[0-9a-f-]{36}$"));
    }

    @Test
    void protectedEndpointsAreDeniedByDefaultWithAProblemResponse() throws Exception {
        HttpResponse<String> response = send(get("/api/v1/seller/stores").header("X-Correlation-Id", "test-corr-0002"));
        assertThat(response.statusCode()).isEqualTo(401);
        assertThat(response.headers().firstValue("Content-Type")).hasValueSatisfying(v -> assertThat(v).startsWith("application/problem+json"));
        JsonNode problem = JSON.readTree(response.body());
        assertThat(problem.get("code").asString()).isEqualTo("AUTHENTICATION_REQUIRED");
        assertThat(problem.get("status").asInt()).isEqualTo(401);
        assertThat(problem.get("correlationId").asString()).isEqualTo("test-corr-0002");
        assertThat(response.body()).doesNotContain("Exception").doesNotContain("at com.");
    }

    @Test
    void adminAndCustomerRealmsAreAlsoDenied() throws Exception {
        assertThat(send(get("/api/v1/admin/platform-settings")).statusCode()).isEqualTo(401);
        assertThat(send(get("/api/v1/customer/me")).statusCode()).isEqualTo(401);
        assertThat(send(get("/api/v1/integrations/telegram/webhook")).statusCode()).isEqualTo(401);
    }

    @Test
    void unsafeMethodsWithoutCsrfTokenAreRefused() throws Exception {
        HttpResponse<String> response = send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/seller/stores"))
                .POST(HttpRequest.BodyPublishers.ofString("{}")).header("Content-Type", "application/json"));
        assertThat(response.statusCode()).isEqualTo(403);
        assertThat(JSON.readTree(response.body()).get("code").asString()).isEqualTo("CSRF_TOKEN_INVALID");
    }

    @Test
    void unknownPublicResourcesReturnNotFoundProblem() throws Exception {
        HttpResponse<String> response = send(get("/api/v1/public/does-not-exist"));
        assertThat(response.statusCode()).isEqualTo(404);
        assertThat(JSON.readTree(response.body()).get("code").asString()).isEqualTo("NOT_FOUND");
    }

    @Test
    void securityHeadersArePresent() throws Exception {
        HttpResponse<String> response = send(get("/api/v1/public/platform-status"));
        assertThat(response.headers().firstValue("Content-Security-Policy")).hasValueSatisfying(v -> assertThat(v).contains("default-src 'none'"));
        assertThat(response.headers().firstValue("X-Content-Type-Options")).contains("nosniff");
        assertThat(response.headers().firstValue("X-Frame-Options")).contains("DENY");
        assertThat(response.headers().firstValue("Referrer-Policy")).contains("no-referrer");
    }

    @Test
    void corsAllowsConfiguredOriginsOnly() throws Exception {
        HttpResponse<String> allowed = send(get("/api/v1/public/platform-status").header("Origin", "http://localhost:3000"));
        assertThat(allowed.headers().firstValue("Access-Control-Allow-Origin")).contains("http://localhost:3000");
        HttpResponse<String> refused = send(get("/api/v1/public/platform-status").header("Origin", "http://evil.example.test"));
        assertThat(refused.statusCode()).isEqualTo(403);
        assertThat(refused.headers().firstValue("Access-Control-Allow-Origin")).isEmpty();
    }

    @Test
    void healthProbesAreServedOnTheManagementPortWithoutDetails() throws Exception {
        for (String path : new String[] {"/actuator/health", "/actuator/health/liveness", "/actuator/health/readiness"}) {
            HttpResponse<String> response = http.send(HttpRequest.newBuilder(
                    URI.create("http://127.0.0.1:" + managementPort + path)).GET().build(), HttpResponse.BodyHandlers.ofString());
            assertThat(response.statusCode()).as(path).isEqualTo(200);
            JsonNode body = JSON.readTree(response.body());
            assertThat(body.get("status").asString()).isEqualTo("UP");
            assertThat(body.has("components")).isFalse();
        }
        assertThat(send(get("/actuator/health")).statusCode()).isEqualTo(404);
        HttpResponse<String> env = http.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + managementPort + "/actuator/env"))
                .GET().build(), HttpResponse.BodyHandlers.ofString());
        assertThat(env.statusCode()).isIn(401, 404);
    }
}
