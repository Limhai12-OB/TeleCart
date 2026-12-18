package com.telecart.telegram;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.telecart.identity.RecentAuthentication;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

/** createTelegramVerificationLink, createBotLinkToken, getBotLink, unlinkBot. */
@RestController
public class SellerTelegramController {

    public record BotDeepLink(String url, Instant expiresAt) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record BotLinkStatus(boolean linked, Instant linkedAt, String telegramUsernameMasked) {
    }

    private final TelegramLinkService service;
    private final RecentAuthentication principals;

    public SellerTelegramController(TelegramLinkService service, RecentAuthentication principals) {
        this.service = service;
        this.principals = principals;
    }

    @PostMapping("/api/v1/seller/verification/telegram-links")
    ResponseEntity<BotDeepLink> verificationLink() {
        TelegramLinkService.DeepLink link = service.createVerificationLink(principals.current().accountId());
        return ResponseEntity.status(HttpStatus.CREATED).body(new BotDeepLink(link.url(), link.expiresAt()));
    }

    @PostMapping("/api/v1/seller/telegram-link/tokens")
    ResponseEntity<BotDeepLink> botLinkToken() {
        TelegramLinkService.DeepLink link = service.createBotLink(principals.current().accountId());
        return ResponseEntity.status(HttpStatus.CREATED).body(new BotDeepLink(link.url(), link.expiresAt()));
    }

    @GetMapping("/api/v1/seller/telegram-link")
    BotLinkStatus status() {
        return service.status(principals.current().accountId())
                .map(l -> new BotLinkStatus(true, l.linkedAt(), null)).orElse(new BotLinkStatus(false, null, null));
    }

    @DeleteMapping("/api/v1/seller/telegram-link")
    ResponseEntity<Void> unlink() {
        service.unlink(principals.current().accountId());
        return ResponseEntity.noContent().build();
    }
}
