package com.telecart.support;

import jakarta.servlet.http.Cookie;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * A browser-like API client for tests: keeps a cookie jar from Set-Cookie headers, sends the
 * Origin header of an application and the CSRF token obtained from the session-state endpoint,
 * exactly as the SPAs do. No test-only header or bypass is involved.
 */
public class HttpClientSession {

    public record Response(int status, JsonNode body, MockHttpServletResponse raw) {
        public String code() {
            return body == null || body.get("code") == null ? null : body.get("code").asString();
        }

        public List<String> setCookies() {
            return raw.getHeaders("Set-Cookie");
        }
    }

    private final MockMvc mvc;
    private final JsonMapper json = JsonMapper.builder().build();
    private final Map<String, String> cookies = new LinkedHashMap<>();
    private String origin;
    private String csrf;
    private String bearer;

    public HttpClientSession(MockMvc mvc, String origin) {
        this.mvc = mvc;
        this.origin = origin;
    }

    public HttpClientSession origin(String value) {
        this.origin = value;
        return this;
    }

    public HttpClientSession csrf(String value) {
        this.csrf = value;
        return this;
    }

    public String csrf() {
        return csrf;
    }

    public HttpClientSession bearer(String value) {
        this.bearer = value;
        return this;
    }

    public String bearer() {
        return bearer;
    }

    public Map<String, String> cookies() {
        return cookies;
    }

    public Response get(String path) {
        return send(HttpMethod.GET, path, null);
    }

    public Response post(String path, Object body) {
        return send(HttpMethod.POST, path, body);
    }

    public Response put(String path, Object body) {
        return send(HttpMethod.PUT, path, body);
    }

    public Response patch(String path, Object body) {
        return send(HttpMethod.PATCH, path, body);
    }

    public Response delete(String path) {
        return send(HttpMethod.DELETE, path, null);
    }

    /** GET the realm's session-state endpoint and keep its CSRF token. */
    public Response primeCsrf(String sessionPath) {
        Response r = get(sessionPath);
        if (r.body() != null && r.body().get("csrfToken") != null) {
            csrf = r.body().get("csrfToken").asString();
        }
        return r;
    }

    public Response send(HttpMethod method, String path, Object body) {
        return send(method, path, body, Map.of());
    }

    public Response send(HttpMethod method, String path, Object body, Map<String, String> headers) {
        return execute(MockMvcRequestBuilders.request(method, path), method, body, headers);
    }

    /** multipart/form-data upload with one file part named "file" plus text parts. */
    public Response multipart(String path, Map<String, String> parts, String fileName, String contentType, byte[] content) {
        var request = MockMvcRequestBuilders.multipart(path)
                .file(new org.springframework.mock.web.MockMultipartFile("file", fileName, contentType, content));
        parts.forEach(request::param);
        return execute(request, HttpMethod.POST, null, Map.of());
    }

    /** multipart/form-data with a named file part (omitted when {@code content} is null), text parts and headers. */
    public Response multipart(String path, String fileField, Map<String, String> parts, byte[] content, Map<String, String> headers) {
        var request = MockMvcRequestBuilders.multipart(path);
        if (content != null) {
            request.file(new org.springframework.mock.web.MockMultipartFile(fileField, "upload.png", "image/png", content));
        }
        parts.forEach(request::param);
        return execute(request, HttpMethod.POST, null, headers);
    }

    private Response execute(org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder<?> request, HttpMethod method, Object body, Map<String, String> headers) {
        try {
            request.accept(MediaType.APPLICATION_JSON).header("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0");
            headers.forEach(request::header);
            if (origin != null && method != HttpMethod.GET) {
                request.header("Origin", origin);
            }
            if (csrf != null && method != HttpMethod.GET) {
                request.header("X-CSRF-Token", csrf);
            }
            if (bearer != null) {
                request.header("Authorization", "Bearer " + bearer);
            }
            if (!cookies.isEmpty()) {
                request.cookie(cookies.entrySet().stream().map(e -> new Cookie(e.getKey(), e.getValue())).toArray(Cookie[]::new));
            }
            if (body != null) {
                request.contentType(MediaType.APPLICATION_JSON).content(body instanceof String s ? s : json.writeValueAsString(body));
            }
            MockHttpServletResponse response = mvc.perform(request).andReturn().getResponse();
            for (String header : response.getHeaders("Set-Cookie")) {
                String pair = header.split(";", 2)[0];
                int eq = pair.indexOf('=');
                String name = pair.substring(0, eq);
                String value = pair.substring(eq + 1);
                if (header.contains("Max-Age=0") || value.isEmpty()) {
                    cookies.remove(name);
                } else {
                    cookies.put(name, value);
                }
            }
            String type = response.getContentType();
            String content = type != null && !type.contains("json") ? "" : response.getContentAsString();
            return new Response(response.getStatus(), content.isBlank() ? null : json.readTree(content), response);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
