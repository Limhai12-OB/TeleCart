package com.telecart.telegram;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.identity.throttle.ThrottleService;
import com.telecart.identity.token.OneTimeTokens;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.seller.SellerVerificationService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Seller-side Telegram flows (TD-020 §4). A deep link carries a 256-bit single-use token valid
 * ten minutes (stored as a digest). Completing the link in the bot proves control of the Telegram
 * account: the Telegram user id is taken from the webhook update, never from the browser.
 */
@Service
public class TelegramLinkService {

    static final Duration LINK_LIFETIME = Duration.ofMinutes(10);
    static final String VERIFY_PREFIX = "v_";
    static final String BOT_LINK_PREFIX = "b_";

    public record DeepLink(String url, Instant expiresAt) {
    }

    private final OneTimeTokens tokens;
    private final TelegramProperties properties;
    private final SellerVerificationService verification;
    private final BotLinks links;
    private final ThrottleService throttle;
    private final AuditRecorder audit;
    private final Clock clock;

    public TelegramLinkService(OneTimeTokens tokens, TelegramProperties properties, SellerVerificationService verification,
                               BotLinks links, ThrottleService throttle, AuditRecorder audit, Clock clock) {
        this.tokens = tokens;
        this.properties = properties;
        this.verification = verification;
        this.links = links;
        this.throttle = throttle;
        this.audit = audit;
        this.clock = clock;
    }

    @Transactional
    public DeepLink createVerificationLink(UUID sellerId) {
        requireBot();
        verification.requireTelegramChangeAllowed(sellerId);
        throttle.consume("telegram-link", sellerId.toString());
        String token = tokens.issue(OneTimeTokens.Purpose.TELEGRAM_VERIFICATION, "SELLER", sellerId, LINK_LIFETIME, null);
        audit(sellerId, "telegram.verification_link_created");
        return deepLink(VERIFY_PREFIX + token);
    }

    @Transactional
    public DeepLink createBotLink(UUID sellerId) {
        requireBot();
        if (verification.verifiedTelegramUser(sellerId).isEmpty()) {
            throw new BusinessRuleViolation(HttpStatus.UNPROCESSABLE_CONTENT, "VERIFICATION_INCOMPLETE",
                    "Verify your Telegram account first; notifications go only to that account.");
        }
        throttle.consume("telegram-link", sellerId.toString());
        String token = tokens.issue(OneTimeTokens.Purpose.BOT_LINK, "SELLER", sellerId, LINK_LIFETIME, null);
        audit(sellerId, "telegram.bot_link_token_created");
        return deepLink(BOT_LINK_PREFIX + token);
    }

    public Optional<BotLinks.BotLink> status(UUID sellerId) {
        return links.active(sellerId);
    }

    @Transactional
    public void unlink(UUID sellerId) {
        if (links.end(sellerId, "UNLINKED", clock.instant())) {
            audit(sellerId, "telegram.bot_unlinked");
        }
    }

    private DeepLink deepLink(String payload) {
        return new DeepLink("https://t.me/" + properties.botUsername() + "?start=" + payload, clock.instant().plus(LINK_LIFETIME));
    }

    private void requireBot() {
        if (!properties.deepLinksEnabled()) {
            throw new BusinessRuleViolation(HttpStatus.SERVICE_UNAVAILABLE, "PROVIDER_UNAVAILABLE",
                    "Telegram linking is not available right now. Try again later.");
        }
    }

    private void audit(UUID sellerId, String action) {
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, null, action, "seller_account", sellerId.toString(),
                AuditEntry.Outcome.SUCCESS, null, Map.of()));
    }
}
