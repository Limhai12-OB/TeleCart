package com.telecart.store;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** API bodies of the store operations (contract TD-019; IM2 additions are optional fields, reported). */
public final class StoreViews {

    private StoreViews() {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record LocalizedText(String km, String en) {
        boolean isBlank() {
            return (km == null || km.isBlank()) && (en == null || en.isBlank());
        }

        String pick(String language) {
            String preferred = "en".equals(language) ? en : km;
            String fallback = "en".equals(language) ? km : en;
            return preferred != null && !preferred.isBlank() ? preferred : fallback;
        }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record StoreContact(String telegramUsername, String phone, String address) {
    }

    public record QuotaCounter(int counted, int limit, boolean overrideApplied) {
    }

    public record QuotaUsage(QuotaCounter stores) {
    }

    /** Contract Store; defaultLanguage and telegramLink are IM2 optional additions. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Store(UUID storeId, String name, String slug, String status, String primaryCurrency, String defaultLanguage,
                        LocalizedText description, StoreContact contact, String themeColor, String logoUrl, String bannerUrl,
                        String telegramLink, long version) {
    }

    public record StoreSummary(UUID storeId, String name, String slug, String status, boolean counted) {
    }

    public record StoreSummaryList(List<StoreSummary> items) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record MediaAsset(UUID mediaId, String url, Integer width, Integer height) {
    }

    public record Money(String amount, String currency) {
        public static Money of(BigDecimal amount, String currency) {
            return new Money("KHR".equals(currency) ? amount.setScale(0, java.math.RoundingMode.UNNECESSARY).toPlainString()
                    : amount.setScale(2, java.math.RoundingMode.UNNECESSARY).toPlainString(), currency);
        }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record DeliveryZone(UUID zoneId, LocalizedText name, Money fee, LocalizedText estimatedPeriod, Boolean active) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record PickupSettings(Boolean enabled, String location, LocalizedText instructions, Integer collectionPeriodHours) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record FulfillmentSettings(Boolean deliveryEnabled, Boolean pickupEnabled, Boolean deliveryByAppEnabled,
                                      Boolean deliveryByStoreEnabled, List<DeliveryZone> zones, PickupSettings pickup, Long version) {
    }

    /** Contract PolicyVersion; the three texts are IM2 optional additions. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record PolicyVersion(UUID policyVersionId, int versionNumber, Instant effectiveFrom, int returnWindowDays,
                                String deliveryFeeRefundable, LocalizedText returnConditions, LocalizedText deliveryFeeRefundTreatment,
                                LocalizedText disclosures, String policyModel, String returnPreference) {
    }

    public record PolicyVersionList(List<PolicyVersion> items) {
    }

    /** PROMPT-014B.1 (RD-O07): new versions carry only a return preference; the legacy text fields are refused. */
    public record PolicyVersionCreate(String returnPreference, Integer returnWindowDays, LocalizedText returnConditions,
                                      LocalizedText deliveryFeeRefundTreatment, String deliveryFeeRefundable, LocalizedText disclosures) {
    }

    /** blockedBy (IM2 optional addition) names the milestone or open issue that blocks an item. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ChecklistItem(String code, boolean satisfied, String blockedBy) {
    }

    public record PublicationChecklist(boolean ready, List<ChecklistItem> items) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record PaymentMethodSetting(String method, boolean enabled, String status, String accountName, String bankName,
                                       String accountNumberMasked, UUID khqrImageId, long version) {
    }

    public record PaymentSettings(List<PaymentMethodSetting> methods) {
    }

    public record PaymentMethodUpdate(Boolean enabled, String accountName, String bankName, String accountNumber, UUID khqrImageId) {
        @Override
        public String toString() {
            return "PaymentMethodUpdate[enabled=" + enabled + "]";
        }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record PublicStore(UUID storeId, String slug, String canonicalSlug, String name, String description, String logoUrl,
                              String bannerUrl, String themeColor, String status, boolean acceptingOrders, String primaryCurrency,
                              String attribution, String noticeCode) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    /** Fulfillment methods a customer may choose (RD-O02); fees are confirmed per order, so none are listed. */
    public record PublicFulfillment(boolean pickup, boolean deliveryByApp, boolean deliveryByStore) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record PublicStorePolicies(UUID policyVersionId, Integer returnWindowDays, LocalizedText returnConditions,
                                      LocalizedText deliveryFeeRefundTreatment, LocalizedText disclosures, StoreContact contact,
                                      List<DeliveryZone> deliveryZones, PickupSettings pickup, String policyModel, String returnPreference,
                                      PublicFulfillment fulfillment) {
    }

    public record ClosureObligations(int openOrders, int unresolvedPayments, int openReturns, int openRefunds, int openDisputes,
                                     List<ChecklistItem> items) {
    }

    public record ReasonRequest(String reasonCode, String note) {
    }

    public record ClosureConfirmation(String confirmStoreSlug, Boolean acknowledged) {
    }

    /** ownerUsername, ownerVerification and ownerRestriction are PROMPT-008.1 optional additions (C3). */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record AdminStore(UUID storeId, UUID ownerSellerId, String name, String slug, String status, String suspensionReason,
                             String ownerUsername, String ownerVerification, String ownerRestriction) {
    }

    public record AdminStorePage(List<AdminStore> items, String nextCursor) {
    }

    public record AdminSeller(UUID sellerId, String username, String verification, String restriction, int storeCount, Instant createdAt) {
    }

    public record AdminSellerPage(List<AdminSeller> items, String nextCursor) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record PaymentConfigReview(UUID reviewId, UUID storeId, String method, String status, Instant flaggedAt, List<String> flagReasons,
                                      ReviewDetail detail) {
    }

    /** IM2 addition (getPaymentConfigurationReview): what the administrator compares with the evidence. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ReviewDetail(String storeName, String storeSlug, String accountName, String bankName, String accountNumberMasked,
                               UUID khqrImageId, String previousVerifiedAccountName, String decisionReason, Instant decidedAt,
                               List<EvidenceFile> evidence) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record EvidenceFile(UUID evidenceId, String contentType, long bytes, String scanStatus, String url, Instant expiresAt) {
    }

    public record PaymentConfigReviewPage(List<PaymentConfigReview> items, String nextCursor) {
    }
}
