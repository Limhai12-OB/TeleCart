package com.telecart.platform.security;

import com.telecart.platform.config.TeleCartProperties;
import com.telecart.platform.web.ApiProblems;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.util.List;

/**
 * Security foundation (TD-018). Deny by default: only the public read-only API and health
 * probes are reachable anonymously. No authentication mechanism exists before IM1, so every
 * other request is rejected with 401. CSRF protection stays enabled (TD-016 §5); unsafe
 * methods without a token are rejected with 403. Sessions are not created until IM1 defines
 * the session architecture.
 */
@Configuration(proxyBeanMethods = false)
public class SecurityConfiguration {

    private static final String API_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'";

    @Bean
    SecurityFilterChain apiSecurity(HttpSecurity http, JsonMapper jsonMapper) throws Exception {
        http
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.GET, "/api/v1/public/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/actuator/health", "/actuator/health/**").permitAll()
                .requestMatchers("/error").permitAll()
                .anyRequest().authenticated())
            .cors(Customizer.withDefaults())
            .csrf(Customizer.withDefaults())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .httpBasic(b -> b.disable())
            .formLogin(f -> f.disable())
            .logout(l -> l.disable())
            .requestCache(c -> c.disable())
            .anonymous(Customizer.withDefaults())
            .headers(h -> h
                .contentSecurityPolicy(csp -> csp.policyDirectives(API_CSP))
                .frameOptions(f -> f.deny())
                .referrerPolicy(r -> r.policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER)))
            .exceptionHandling(e -> e
                .authenticationEntryPoint((request, response, ex) -> write(response, jsonMapper,
                    ApiProblems.problem(HttpStatus.UNAUTHORIZED, "AUTHENTICATION_REQUIRED",
                        "Authentication required", "Sign in to access this resource.")))
                .accessDeniedHandler((request, response, ex) -> write(response, jsonMapper,
                    ex instanceof CsrfException
                        ? ApiProblems.problem(HttpStatus.FORBIDDEN, "CSRF_TOKEN_INVALID",
                            "Request refused", "A valid CSRF token is required.")
                        : ApiProblems.problem(HttpStatus.FORBIDDEN, "FORBIDDEN",
                            "Access denied", "You are not allowed to perform this action."))));
        return http.build();
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource(TeleCartProperties properties) {
        CorsConfiguration cors = new CorsConfiguration();
        cors.setAllowedOrigins(properties.cors().allowedOrigins());
        cors.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE"));
        cors.setAllowedHeaders(List.of("Content-Type", "Accept", "Accept-Language", "X-Correlation-Id",
                "X-CSRF-Token", "Idempotency-Key", "If-Match", "Authorization"));
        cors.setExposedHeaders(List.of("X-Correlation-Id", "ETag", "Retry-After"));
        cors.setAllowCredentials(true);
        cors.setMaxAge(600L);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", cors);
        return source;
    }

    private static void write(HttpServletResponse response, JsonMapper mapper, ProblemDetail problem)
            throws IOException {
        response.setStatus(problem.getStatus());
        response.setContentType(ApiProblems.PROBLEM_JSON_VALUE);
        mapper.writeValue(response.getOutputStream(), problem);
    }
}
