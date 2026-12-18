package com.telecart.telegram;

import com.telecart.platform.security.ApiSecurityCustomizer;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.stereotype.Component;

/**
 * The webhook is called by Telegram's servers: no session and no CSRF token. It is authenticated
 * by the secret token header instead ({@link TelegramWebhookController}).
 */
@Component
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
class TelegramSecurityCustomizer implements ApiSecurityCustomizer {

    static final String WEBHOOK_PATH = "/api/v1/integrations/telegram/webhook";

    @Override
    public void customize(HttpSecurity http) throws Exception {
        PathPatternRequestMatcher.Builder p = PathPatternRequestMatcher.withDefaults();
        http.csrf(csrf -> csrf.ignoringRequestMatchers(p.matcher(HttpMethod.POST, WEBHOOK_PATH)))
                .authorizeHttpRequests(auth -> auth.requestMatchers(p.matcher(HttpMethod.POST, WEBHOOK_PATH)).permitAll());
    }
}
