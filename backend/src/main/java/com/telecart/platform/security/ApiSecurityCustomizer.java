package com.telecart.platform.security;

import org.springframework.security.config.annotation.web.builders.HttpSecurity;

/**
 * Extension point for modules that authenticate API callers (identity, IM1). Customizers are
 * applied before the platform's deny-by-default rule, so they may add filters, CSRF settings and
 * more specific authorization rules, but cannot remove the final {@code authenticated()} rule.
 */
public interface ApiSecurityCustomizer {

    void customize(HttpSecurity http) throws Exception;
}
