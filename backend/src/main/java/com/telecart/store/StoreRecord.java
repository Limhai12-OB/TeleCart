package com.telecart.store;

import java.time.Instant;
import java.util.UUID;

/** A store row (TENANT-ROOT). Contact and description are JSON text {km,en} / {telegramUsername,phone,address}. */
public record StoreRecord(UUID id, UUID ownerSellerId, String name, String slug, String status, String primaryCurrency,
                          String defaultLanguage, String descriptionJson, String contactJson, String themeColor, UUID logoObjectId,
                          UUID bannerObjectId, Instant publishedAt, Instant closingStartedAt, Instant closedAt, boolean countsTowardQuota,
                          Instant createdAt, long version) {
}
