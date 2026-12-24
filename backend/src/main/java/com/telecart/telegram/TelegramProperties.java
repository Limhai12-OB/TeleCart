package com.telecart.telegram;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Bot integration settings (TD-020). All values come from the environment; none is committed.
 * The webhook is disabled while {@code webhookSecret} is blank; deep links are unavailable while
 * {@code botUsername} is blank; messages are only sent when {@code deliveryEnabled} is true.
 * {@code knownSellersOnly} (isolated test bot, PROMPT-014B batch L) answers only Telegram accounts
 * that already sign in to or are verified for a seller account; {@code webhookMaxPerMinute} limits
 * webhook requests per backend (0: no limit).
 */
@ConfigurationProperties(prefix = "telecart.telegram")
public record TelegramProperties(String botUsername, String botToken, String webhookSecret, String apiBaseUrl,
                                 boolean deliveryEnabled, boolean knownSellersOnly, int webhookMaxPerMinute, String sellerAppUrl,
                                 String customerAppUrl) {

    public TelegramProperties {
        apiBaseUrl = apiBaseUrl == null || apiBaseUrl.isBlank() ? "https://api.telegram.org" : apiBaseUrl;
    }

    boolean webhookEnabled() {
        // The .env.example placeholder never enables the webhook.
        return webhookSecret != null && webhookSecret.length() >= 16 && !webhookSecret.startsWith("change-me");
    }

    /** The Seller Mini App address for notice buttons, only when it is an HTTPS URL (PROMPT-016A). */
    java.util.Optional<String> sellerApp() {
        return sellerAppUrl != null && sellerAppUrl.matches("^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?(/[A-Za-z0-9._~/-]*)?$")
                ? java.util.Optional.of(sellerAppUrl) : java.util.Optional.empty();
    }

    /**
     * The Customer Mini App address for customer order notices (PROMPT-016C, RD-T01), only when it is an HTTPS URL; without
     * it customer notices carry no button.
     */
    java.util.Optional<String> customerApp() {
        return customerAppUrl != null && customerAppUrl.matches("^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?(/[A-Za-z0-9._~/-]*)?$")
                ? java.util.Optional.of(customerAppUrl) : java.util.Optional.empty();
    }

    boolean deepLinksEnabled() {
        return botUsername != null && botUsername.matches("^[A-Za-z][A-Za-z0-9_]{3,31}$");
    }

    @Override
    public String toString() {
        return "TelegramProperties[botUsername=" + botUsername + ", deliveryEnabled=" + deliveryEnabled
                + ", knownSellersOnly=" + knownSellersOnly + ", webhookMaxPerMinute=" + webhookMaxPerMinute + "]";
    }
}
