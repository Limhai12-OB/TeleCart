package com.telecart.platform.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Public storefront reads (store, policies, categories, products) count against the {@code public-catalog} limit of the
 * caller's network prefix (NFR-SEC-010; PROMPT-016A). Media downloads are excluded: one product page loads many images,
 * they are cacheable, and the gateway limits bodies and connections. An exceeded limit becomes 429 with Retry-After
 * through {@link ApiExceptionHandler}.
 */
@Configuration(proxyBeanMethods = false)
public class PublicRateLimitConfiguration implements WebMvcConfigurer {

    private final RequestRateLimits limits;
    private final ClientAddressResolver addresses;

    public PublicRateLimitConfiguration(RequestRateLimits limits, ClientAddressResolver addresses) {
        this.limits = limits;
        this.addresses = addresses;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
                limits.check(RequestRateLimits.Category.PUBLIC_CATALOG, ClientAddressResolver.networkPrefix(addresses.clientAddress(request)));
                return true;
            }
        }).addPathPatterns("/api/v1/public/stores/**");
    }
}
