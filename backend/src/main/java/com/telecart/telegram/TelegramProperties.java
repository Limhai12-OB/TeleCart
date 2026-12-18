package com.telecart.telegram;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Bot integration settings (TD-020). All values come from the environment; none is committed.
 * The webhook is disabled while {@code webhookSecret} is blank; deep links are unavailable while
 * {@code botUsername} is blank; messages are only sent when {@code deliveryEnabled} is true.
 */
@ConfigurationProperties(prefix = "telecart.telegram")
public record TelegramProperties(String botUsername, String botToken, String webhookSecret, String apiBaseUrl,
                                 boolean deliveryEnabled) {

    public TelegramProperties {
        apiBaseUrl = apiBaseUrl == null || apiBaseUrl.isBlank() ? "https://api.telegram.org" : apiBaseUrl;
    }

    boolean webhookEnabled() {
        // The .env.example placeholder never enables the webhook.
        return webhookSecret != null && webhookSecret.length() >= 16 && !webhookSecret.startsWith("change-me");
    }

    boolean deepLinksEnabled() {
        return botUsername != null && botUsername.matches("^[A-Za-z][A-Za-z0-9_]{3,31}$");
    }

    @Override
    public String toString() {
        return "TelegramProperties[botUsername=" + botUsername + ", deliveryEnabled=" + deliveryEnabled + "]";
    }
}
