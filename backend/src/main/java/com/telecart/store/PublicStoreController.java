package com.telecart.store;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.util.Optional;
import java.util.UUID;

/** getPublicStore, getStorePolicies, listPlatformPolicies and public branding media. */
@RestController
public class PublicStoreController {

    private final PublicStoreService service;
    private final PlatformPolicies platformPolicies;

    public PublicStoreController(PublicStoreService service, PlatformPolicies platformPolicies) {
        this.service = service;
        this.platformPolicies = platformPolicies;
    }

    /** PROMPT-014B.1 (RD-O01): TeleCart's policies in force, readable by customers before they order. */
    @GetMapping("/api/v1/public/platform-policies")
    PlatformPolicies.PublicView platformPolicies() {
        return platformPolicies.publicView();
    }

    @GetMapping("/api/v1/public/stores/{storeSlug}")
    ResponseEntity<StoreViews.PublicStore> store(@PathVariable String storeSlug,
                                                 @RequestHeader(value = "Accept-Language", required = false) String language) {
        Optional<PublicStoreService.Resolved> resolved = service.resolve(storeSlug);
        if (resolved.isPresent() && resolved.get().redirected()) {
            return ResponseEntity.status(HttpStatus.PERMANENT_REDIRECT)
                    .location(URI.create("/api/v1/public/stores/" + resolved.get().canonicalSlug())).build();
        }
        return service.store(storeSlug, lang(language)).map(ResponseEntity::ok).orElseThrow(StoreService::notFound);
    }

    @GetMapping("/api/v1/public/stores/{storeSlug}/policies")
    StoreViews.PublicStorePolicies policies(@PathVariable String storeSlug) {
        return service.policies(storeSlug).orElseThrow(StoreService::notFound);
    }

    /** IM2 contract addition getPublicMedia: attached public media of a readable store only. */
    @GetMapping("/api/v1/public/media/{mediaId}")
    ResponseEntity<byte[]> media(@PathVariable UUID mediaId) {
        PublicStoreService.Media media = service.media(mediaId).orElseThrow(StoreService::notFound);
        return MediaResponses.publicImage(media.object(), media.bytes());
    }

    static String lang(String header) {
        return header != null && header.toLowerCase(java.util.Locale.ROOT).startsWith("en") ? "en" : "km";
    }
}
