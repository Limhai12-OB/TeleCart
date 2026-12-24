package com.telecart.store;

import com.telecart.seller.SellerStanding;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * What a customer may choose at checkout in one store (PROMPT-016A; FR-CHK-003, FR-CHK-007, FR-CHK-013, RD-O02).
 * Read inside the caller's tenant transaction, so the order submission sees the same settings it validates.
 *
 * <ul>
 *   <li>Only methods the seller enabled are offered; pickup needs its location (FR-FUL-020).</li>
 *   <li>Online methods (KHQR, bank transfer) are offered only while ACTIVE, which requires verified details
 *       (RD-J08); cash on delivery only with a delivery method, cash on pickup only with pickup (FR-CHK-007).</li>
 *   <li>New orders need a Published store whose seller is not restricted (FR-CHK-013, BR-B008, RD-G06).</li>
 * </ul>
 */
@Service
public class StoreCheckoutTerms {

    public static final String PICKUP = "PICKUP";
    public static final String DELIVERY_BY_APP = "DELIVERY_BY_APP";
    public static final String DELIVERY_BY_STORE = "DELIVERY_BY_STORE";

    /** The pickup location and optional instructions as the customer is shown them (snapshotted on the order). */
    public record Pickup(String location, StoreViews.LocalizedText instructions) {
    }

    public record Terms(UUID storeId, UUID sellerId, String name, String slug, String status, String currency, String defaultLanguage,
                        List<String> fulfillmentMethods, Pickup pickup, Set<String> activePaymentMethods, UUID policyVersionId,
                        boolean sellerActive) {

        /** Why new orders are refused now, or empty when they are accepted. */
        public Optional<String> refusal() {
            if (!"PUBLISHED".equals(status)) {
                return Optional.of("PAUSED".equals(status) ? "STORE_PAUSED" : "STORE_NOT_ACCEPTING_ORDERS");
            }
            // A way to receive the order is usable only with an eligible payment method (pickup needs cash at pickup or
            // an online method, delivery cash on delivery or an online method); without one the store cannot take orders.
            boolean usable = fulfillmentMethods.stream().anyMatch(m -> !paymentMethodsFor(m).isEmpty());
            if (!sellerActive || !usable || policyVersionId == null) {
                return Optional.of("STORE_NOT_ACCEPTING_ORDERS");
            }
            return Optional.empty();
        }

        /** Payment methods the customer may prefer for a fulfillment method (FR-CHK-007). */
        public List<String> paymentMethodsFor(String fulfillmentMethod) {
            boolean pickupMethod = PICKUP.equals(fulfillmentMethod);
            return PaymentSettingsService.METHODS.stream().filter(activePaymentMethods::contains).filter(m -> switch (m) {
                case "CASH_ON_DELIVERY" -> !pickupMethod;
                case "CASH_ON_PICKUP" -> pickupMethod;
                default -> true;
            }).toList();
        }
    }

    private final StoreRepository stores;
    private final StoreSettingsService settings;
    private final PaymentSettingsService payments;
    private final SellerStanding standing;
    private final JsonMapper json;

    public StoreCheckoutTerms(StoreRepository stores, StoreSettingsService settings, PaymentSettingsService payments, SellerStanding standing,
                              JsonMapper json) {
        this.stores = stores;
        this.settings = settings;
        this.payments = payments;
        this.standing = standing;
        this.json = json;
    }

    /**
     * The collection period the store discloses now (RD-G01), read when a pickup order becomes Ready for pickup; later
     * setting changes never alter a recorded collection deadline. Empty when no period is set.
     */
    public Optional<Integer> collectionPeriodHours(UUID storeId) {
        return settings.fulfillment(storeId).map(StoreSettingsService.Fulfillment::collectionHours);
    }

    /** Must run in the store's tenant transaction. Empty when the store does not exist. */
    public Optional<Terms> terms(UUID storeId) {
        return stores.find(storeId).map(s -> {
            Optional<StoreSettingsService.Fulfillment> f = settings.fulfillment(storeId);
            List<String> methods = new java.util.ArrayList<>();
            Pickup pickup = null;
            if (f.isPresent()) {
                StoreSettingsService.Fulfillment c = f.get();
                if (c.pickup() && c.location() != null && !c.location().isBlank()) {
                    methods.add(PICKUP);
                    pickup = new Pickup(c.location(), c.instructionsJson() == null ? null
                            : json.readValue(c.instructionsJson(), StoreViews.LocalizedText.class));
                }
                if (c.byApp()) {
                    methods.add(DELIVERY_BY_APP);
                }
                if (c.byStore()) {
                    methods.add(DELIVERY_BY_STORE);
                }
            }
            Set<String> active = payments.all(storeId).stream().filter(c -> c.enabled() && "ACTIVE".equals(c.status()))
                    .map(PaymentSettingsService.Config::method).collect(Collectors.toUnmodifiableSet());
            UUID policy = settings.currentPolicy(storeId).map(StoreViews.PolicyVersion::policyVersionId).orElse(null);
            return new Terms(s.id(), s.ownerSellerId(), s.name(), s.slug(), s.status(), s.primaryCurrency(), s.defaultLanguage(),
                    List.copyOf(methods), pickup, active, policy, "ACTIVE".equals(standing.restriction(s.ownerSellerId())));
        });
    }
}
