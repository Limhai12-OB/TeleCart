package com.telecart.ordering;

import com.telecart.platform.tenant.TenantTransactions;
import com.telecart.store.StoreCheckoutTerms;
import com.telecart.store.StoreViews;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Minimal facts for seller order notices (FR-NOTIF-020, FR-NOTIF-021, RD-P03; PROMPT-016A), read by the {@code telegram}
 * module after the order transaction committed (requests, cancellations, expiries and, from PROMPT-016B, the customer's
 * quote decisions and quote expiry). Customer data is reduced to the first word of the contact name: phone,
 * address and notes are shown only in the authenticated Seller Mini App.
 */
@Service
public class OrderNotices {

    public record Item(StoreViews.LocalizedText productName, StoreViews.LocalizedText variantLabel, int quantity) {
    }

    public record SellerNotice(UUID storeId, UUID orderId, UUID sellerId, String storeName, String language, String reference, String status,
                               List<Item> items, StoreViews.Money merchandiseTotal, String fulfillmentMethod, String preferredDeliveryService,
                               String deliveryFeeStatus, String customerFirstName, Instant confirmationDeadline, StoreViews.Money total) {
    }

    private final TenantTransactions tenants;
    private final OrderRecords records;
    private final StoreCheckoutTerms terms;

    public OrderNotices(TenantTransactions tenants, OrderRecords records, StoreCheckoutTerms terms) {
        this.tenants = tenants;
        this.records = records;
        this.terms = terms;
    }

    public Optional<SellerNotice> sellerNotice(UUID storeId, UUID orderId) {
        return tenants.inTenant(storeId, () -> records.byId(storeId, orderId, false).flatMap(r -> terms.terms(storeId).map(t -> {
            List<Item> items = records.lines(storeId, orderId, r.currency()).stream()
                    .map(l -> new Item(l.productName(), l.variantLabel(), l.quantity())).toList();
            String first = r.contactName().strip().split("\\s+", 2)[0];
            return new SellerNotice(storeId, orderId, t.sellerId(), t.name(), t.defaultLanguage(), r.reference(), r.status(), items,
                    StoreViews.Money.of(r.merchandiseTotal(), r.currency()), r.fulfillmentMethod(), r.preferredDeliveryService(),
                    r.deliveryFeeStatus(), first, r.confirmationDeadline(),
                    r.orderTotal() == null ? null : StoreViews.Money.of(r.orderTotal(), r.currency()));
        })));
    }
}
