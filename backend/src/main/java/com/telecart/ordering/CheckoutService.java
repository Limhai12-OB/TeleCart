package com.telecart.ordering;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.cart.CartService;
import com.telecart.catalog.StorefrontCatalog;
import com.telecart.inventory.OrderReservations;
import com.telecart.platform.config.PlatformSettings;
import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.idempotency.IdempotentCommands;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.FieldValidationException;
import com.telecart.seller.PhoneNumbers;
import com.telecart.store.PublicStoreService;
import com.telecart.store.StoreCheckoutTerms;
import com.telecart.store.StoreViews;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

/**
 * Checkout and order request submission (PROMPT-016A; FR-CHK-001 to FR-CHK-013, FR-CHK-020, FR-CHK-021, FR-ORDER-001 to
 * FR-ORDER-003, FR-ORDER-007, FR-INV-003, FR-INV-004, XI-07, XI-09).
 *
 * <p>{@link #submit} is one tenant transaction: lock the customer's cart; revalidate store, fulfillment, payment
 * preference, products and prices against what the customer reviewed; write the store customer, the order and its
 * immutable line snapshots; reserve every line (all or nothing, deterministic lock order); record history and audit;
 * append the seller notification to the outbox; remove the submitted lines from the cart; store the idempotent response.
 * Any refusal throws, so nothing of it is committed and no notification exists for a rolled-back order. Nothing external
 * (Telegram, email) is called inside the transaction.
 */
@Service
public class CheckoutService {

    static final int MAX_NAME = 64;
    static final int MIN_ADDRESS = 10;
    static final int MAX_ADDRESS = 500;
    static final int MAX_TEXT = 500;
    static final int MAX_SERVICE = 60;
    static final int DEFAULT_PENDING_LIMIT = 5;
    private static final String REFERENCE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

    private final JdbcClient jdbc;
    private final CartService carts;
    private final StorefrontCatalog catalog;
    private final StoreCheckoutTerms checkoutTerms;
    private final OrderReservations reservations;
    private final OrderRecords records;
    private final OrderTransitions transitions;
    private final PlatformSettings settings;
    private final AuditRecorder audit;
    private final IdGenerator ids;
    private final Clock clock;
    private final JsonMapper json;
    private final SecureRandom random = new SecureRandom();

    public CheckoutService(JdbcClient jdbc, CartService carts, StorefrontCatalog catalog, StoreCheckoutTerms checkoutTerms,
                           OrderReservations reservations, OrderRecords records, OrderTransitions transitions, PlatformSettings settings,
                           AuditRecorder audit, IdGenerator ids, Clock clock, JsonMapper json) {
        this.jdbc = jdbc;
        this.carts = carts;
        this.catalog = catalog;
        this.checkoutTerms = checkoutTerms;
        this.reservations = reservations;
        this.records = records;
        this.transitions = transitions;
        this.settings = settings;
        this.audit = audit;
        this.ids = ids;
        this.clock = clock;
        this.json = json;
    }

    // ---------------------------------------------------------------- review

    /** quoteCheckout: everything the review screen shows, recalculated now. Runs in the store's tenant transaction. */
    public OrderViews.CheckoutQuote quote(UUID customerId, PublicStoreService.Shop shop) {
        StoreCheckoutTerms.Terms terms = checkoutTerms.terms(shop.storeId()).orElseThrow(OrderErrors::notFound);
        CartService.Cart cart = carts.get(customerId, shop);
        List<String> blockers = new ArrayList<>();
        terms.refusal().ifPresent(blockers::add);
        if (cart.items().isEmpty()) {
            blockers.add("CART_EMPTY");
        }
        // A price the customer saw earlier is not a blocker: the review shows the current price (FR-CHK-009).
        cart.warnings().stream().map(CartService.CartWarning::code).filter(c -> "NOT_PURCHASABLE".equals(c) || "INSUFFICIENT_STOCK".equals(c))
                .distinct().forEach(blockers::add);
        List<OrderViews.FulfillmentOption> options = terms.fulfillmentMethods().stream()
                .map(m -> new OrderViews.FulfillmentOption(m, terms.paymentMethodsFor(m))).filter(o -> !o.paymentMethods().isEmpty()).toList();
        if (options.isEmpty() && terms.refusal().isEmpty()) {
            blockers.add("STORE_NOT_ACCEPTING_ORDERS");
        }
        return new OrderViews.CheckoutQuote(terms.name(), terms.currency(), cart.items(), cart.subtotal(), cart.itemCount(), options,
                terms.fulfillmentMethods().contains(StoreCheckoutTerms.PICKUP) ? terms.pickup() : null, terms.policyVersionId(),
                savedContact(shop.storeId(), customerId), confirmationHours(), blockers.stream().distinct().toList(), cart.warnings());
    }

    // ---------------------------------------------------------------- submission

    /** Validated, normalized submission fields (validation happens before any transaction or lock). */
    record Validated(String fulfillmentMethod, String paymentMethod, String contactName, String contactPhone, String deliveryAddress,
                     String deliveryInstructions, String preferredDeliveryService, String note, Map<UUID, Reviewed> reviewed,
                     BigDecimal reviewedSubtotal, String reviewedCurrency, UUID acceptedPolicyVersionId) {
    }

    record Reviewed(int quantity, BigDecimal unitPrice) {
    }

    static Validated validate(OrderViews.CheckoutSubmission r) {
        if (r == null) {
            throw new FieldValidationException("body", "VALIDATION_FAILED", "Send the order request.");
        }
        String method = r.fulfillmentMethod();
        if (method == null || !List.of(StoreCheckoutTerms.PICKUP, StoreCheckoutTerms.DELIVERY_BY_APP, StoreCheckoutTerms.DELIVERY_BY_STORE).contains(method)) {
            throw new FieldValidationException("fulfillmentMethod", "VALIDATION_FAILED", "Choose how you want to receive the order.");
        }
        if (r.paymentMethod() == null || !List.of("KHQR", "BANK_TRANSFER", "CASH_ON_DELIVERY", "CASH_ON_PICKUP").contains(r.paymentMethod())) {
            throw new FieldValidationException("paymentMethod", "VALIDATION_FAILED", "Choose how you want to pay.");
        }
        String name = text(r.contactName(), "contactName", MAX_NAME, false);
        if (name == null) {
            throw new FieldValidationException("contactName", "VALIDATION_FAILED", "Enter your name.");
        }
        String phone;
        try {
            phone = PhoneNumbers.normalize(r.contactPhone());
        } catch (FieldValidationException e) {
            throw new FieldValidationException("contactPhone", "PHONE_INVALID", e.getMessage());
        }
        boolean delivery = !StoreCheckoutTerms.PICKUP.equals(method);
        String address = null;
        String instructions = null;
        String service = null;
        if (delivery) {
            address = text(r.deliveryAddress(), "deliveryAddress", MAX_ADDRESS, true);
            if (address == null || address.length() < MIN_ADDRESS) {
                throw new FieldValidationException("deliveryAddress", "VALIDATION_FAILED",
                        "Enter the delivery address (at least " + MIN_ADDRESS + " characters).");
            }
            instructions = text(r.deliveryInstructions(), "deliveryInstructions", MAX_TEXT, true);
            if (StoreCheckoutTerms.DELIVERY_BY_APP.equals(method)) {
                service = text(r.preferredDeliveryService(), "preferredDeliveryService", MAX_SERVICE, false);
            }
        }
        String note = text(r.note(), "note", MAX_TEXT, true);
        if (r.reviewedItems() == null || r.reviewedItems().isEmpty() || r.reviewedItems().size() > CartService.MAX_LINES) {
            throw new FieldValidationException("reviewedItems", "VALIDATION_FAILED", "Review your order before sending it.");
        }
        Map<UUID, Reviewed> reviewed = new LinkedHashMap<>();
        for (OrderViews.ReviewedLine l : r.reviewedItems()) {
            BigDecimal price = amount(l == null ? null : l.unitPrice(), "reviewedItems");
            if (l.skuId() == null || l.quantity() == null || l.quantity() < 1 || l.quantity() > CartService.MAX_QUANTITY
                    || reviewed.put(l.skuId(), new Reviewed(l.quantity(), price)) != null) {
                throw new FieldValidationException("reviewedItems", "VALIDATION_FAILED", "Review your order before sending it.");
            }
        }
        BigDecimal subtotal = amount(r.reviewedSubtotal(), "reviewedSubtotal");
        if (r.acceptedPolicyVersionId() == null) {
            throw new FieldValidationException("acceptedPolicyVersionId", "VALIDATION_FAILED", "Review the store's rules before sending.");
        }
        return new Validated(method, r.paymentMethod(), name, phone, address, instructions, service, note, reviewed, subtotal,
                r.reviewedSubtotal().currency(), r.acceptedPolicyVersionId());
    }

    /**
     * Creates the order request. Runs in the store's tenant transaction (the caller's); {@code completion} stores the
     * idempotent response in that same transaction.
     */
    public OrderViews.CustomerOrder submit(UUID customerId, PublicStoreService.Shop shop, UUID submissionKey, Validated v,
                                           IdempotentCommands.Completion completion) {
        UUID storeId = shop.storeId();
        // A submission whose idempotency record has expired still maps to its order (FR-CHK-012).
        Optional<OrderRecords.Row> earlier = records.bySubmission(storeId, customerId, submissionKey);
        if (earlier.isPresent()) {
            OrderViews.CustomerOrder view = records.customerView(earlier.get(), storeName(storeId), shop.slug());
            completion.complete(201, view, earlier.get().id());
            return view;
        }
        StoreCheckoutTerms.Terms terms = checkoutTerms.terms(storeId).orElseThrow(OrderErrors::notFound);
        terms.refusal().ifPresent(code -> {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, code, "This store is not taking orders right now.");
        });
        if (!terms.fulfillmentMethods().contains(v.fulfillmentMethod())) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "FULFILLMENT_METHOD_UNAVAILABLE",
                    "This store no longer offers that way to receive orders. Choose another.");
        }
        if (!terms.paymentMethodsFor(v.fulfillmentMethod()).contains(v.paymentMethod())) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "PAYMENT_METHOD_UNAVAILABLE",
                    "That payment method is not available for this order. Choose another.");
        }
        if (!Objects.equals(terms.policyVersionId(), v.acceptedPolicyVersionId())) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "POLICY_VERSION_CHANGED",
                    "The store's rules changed. Review them and send the request again.");
        }
        // Lock the cart: a concurrent cart change or a second submission of this cart waits for this transaction.
        List<CartService.SubmittedLine> cart = carts.lockForSubmission(customerId, storeId);
        if (cart.isEmpty()) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "CART_EMPTY", "Your cart is empty.");
        }
        Instant now = clock.instant();
        // OI-093: lock this customer's record in this store, then count, so concurrent submissions cannot exceed the limit.
        UUID storeCustomerId = lockStoreCustomer(storeId, customerId, now);
        enforcePendingLimit(storeId, customerId);
        List<UUID> skuIds = cart.stream().map(CartService.SubmittedLine::skuId).toList();
        Map<UUID, StorefrontCatalog.Sku> skus = catalog.skus(storeId, skuIds);
        List<String> gone = skuIds.stream().filter(id -> skus.get(id) == null || !skus.get(id).purchasable()).map(UUID::toString).toList();
        if (!gone.isEmpty()) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "PRODUCT_NOT_PURCHASABLE",
                    "Some items can no longer be bought. Review your cart.", Map.of("skuIds", gone));
        }
        // FR-CHK-009: the order is created only at exactly the lines, quantities and prices the customer reviewed.
        BigDecimal subtotal = BigDecimal.ZERO;
        boolean priceChanged = false;
        boolean linesChanged = cart.size() != v.reviewed().size() || !terms.currency().equals(v.reviewedCurrency());
        for (CartService.SubmittedLine l : cart) {
            StorefrontCatalog.Sku sku = skus.get(l.skuId());
            if (!terms.currency().equals(sku.currency())) {
                throw new BusinessRuleViolation(HttpStatus.CONFLICT, "PRODUCT_NOT_PURCHASABLE", "Some items can no longer be bought.",
                        Map.of("skuIds", List.of(l.skuId().toString())));
            }
            Reviewed seen = v.reviewed().get(l.skuId());
            if (seen == null || seen.quantity() != l.quantity()) {
                linesChanged = true;
            } else if (seen.unitPrice().compareTo(sku.unitPrice()) != 0) {
                priceChanged = true;
            }
            subtotal = subtotal.add(sku.unitPrice().multiply(BigDecimal.valueOf(l.quantity())));
        }
        if (linesChanged) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "CART_CHANGED", "Your cart changed. Review your order again.");
        }
        if (priceChanged || subtotal.compareTo(v.reviewedSubtotal()) != 0) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "PRICE_CHANGED", "A price changed. Review the new total and send again.");
        }
        if (subtotal.signum() <= 0) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "CART_EMPTY", "Your cart has nothing to order.");
        }

        UUID orderId = ids.newId();
        String reference = newReference(storeId);
        boolean pickup = StoreCheckoutTerms.PICKUP.equals(v.fulfillmentMethod());
        Instant deadline = now.plus(Duration.ofHours(confirmationHours()));
        jdbc.sql("""
                INSERT INTO customer_order (id, store_id, reference, customer_id, store_customer_id, submission_key, status, fulfillment_method,
                    payment_method, currency, merchandise_total, discount_total, delivery_fee, order_total, contact_name, contact_phone,
                    delivery_address, delivery_instructions, preferred_delivery_service, customer_note, pickup_snapshot, policy_version_id,
                    confirmation_deadline, created_at)
                VALUES (:id, :s, :ref, :c, :sc, :key, 'PENDING_CONFIRMATION', :fm, :pm, :cur, :mt, 0, :fee, :total, :name, :phone,
                    :addr, :instr, :svc, :note, CAST(:pickup AS jsonb), :policy, :deadline, :now)
                """).param("id", orderId).param("s", storeId).param("ref", reference).param("c", customerId).param("sc", storeCustomerId)
                .param("key", submissionKey).param("fm", v.fulfillmentMethod()).param("pm", v.paymentMethod()).param("cur", terms.currency())
                .param("mt", subtotal).param("fee", pickup ? BigDecimal.ZERO : null).param("total", pickup ? subtotal : null)
                .param("name", v.contactName()).param("phone", v.contactPhone()).param("addr", v.deliveryAddress())
                .param("instr", v.deliveryInstructions()).param("svc", v.preferredDeliveryService()).param("note", v.note())
                .param("pickup", pickup ? json.writeValueAsString(terms.pickup()) : null).param("policy", terms.policyVersionId())
                .param("deadline", Timestamp.from(deadline)).param("now", Timestamp.from(now)).update();

        Map<UUID, StorefrontCatalog.SkuSnapshot> snapshots = catalog.snapshots(storeId, skuIds);
        List<OrderReservations.Line> reserve = new ArrayList<>();
        int position = 0;
        for (CartService.SubmittedLine l : cart) {
            StorefrontCatalog.Sku sku = skus.get(l.skuId());
            StorefrontCatalog.SkuSnapshot snap = snapshots.get(l.skuId());
            UUID lineId = ids.newId();
            jdbc.sql("""
                    INSERT INTO order_line (id, store_id, order_id, variant_id, product_id, product_name, variant_label, sku_code, quantity,
                        unit_price, discount_amount, line_total, unit_cost_snapshot, position)
                    VALUES (:id, :s, :o, :v, :p, CAST(:name AS jsonb), CAST(:label AS jsonb), :sku, :q, :price, 0, :total, :cost, :pos)
                    """).param("id", lineId).param("s", storeId).param("o", orderId).param("v", l.skuId()).param("p", sku.productId())
                    .param("name", json.writeValueAsString(sku.productName()))
                    .param("label", sku.variantLabel() == null ? null : json.writeValueAsString(sku.variantLabel()))
                    .param("sku", snap.skuCode()).param("q", l.quantity()).param("price", sku.unitPrice())
                    .param("total", sku.unitPrice().multiply(BigDecimal.valueOf(l.quantity()))).param("cost", snap.unitCost())
                    .param("pos", position++).update();
            reserve.add(new OrderReservations.Line(lineId, l.skuId(), l.quantity()));
        }
        try {
            reservations.reserve(storeId, orderId, reserve);
        } catch (OrderReservations.InsufficientStock e) {
            boolean exact = catalog.showsExactQuantity(storeId);
            List<Map<String, Object>> shortItems = new ArrayList<>();
            e.shortSkus().forEach((sku, available) -> {
                Map<String, Object> item = new HashMap<>();
                item.put("skuId", sku.toString());
                if (exact) {
                    item.put("available", available); // FR-SHOP-009: numbers only where the store shows them
                }
                shortItems.add(item);
            });
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "INSUFFICIENT_STOCK",
                    "Some items do not have enough stock. Review your cart.", Map.of("items", shortItems));
        }
        transitions.history(storeId, orderId, "ORDER", null, "PENDING_CONFIRMATION", "CUSTOMER", customerId, null, now);
        transitions.history(storeId, orderId, "RESERVATION", null, "ACTIVE", "CUSTOMER", customerId, null, now);
        jdbc.sql("""
                UPDATE store_customer SET last_order_at = :now, live_order_count = live_order_count + 1 WHERE store_id = :s AND id = :id
                """).param("now", Timestamp.from(now)).param("s", storeId).param("id", storeCustomerId).update();
        audit.record(new AuditEntry(AuditEntry.ActorType.CUSTOMER, customerId, storeId, "order.submitted", "customer_order", orderId.toString(),
                AuditEntry.Outcome.SUCCESS, null, Map.of("reference", reference, "lines", cart.size(), "fulfillmentMethod",
                v.fulfillmentMethod())));
        transitions.event(OrderTransitions.REQUESTED_EVENT, storeId, orderId, Map.of());
        transitions.customerNotice(storeId, orderId, "SUBMITTED", Map.of());
        carts.removeSubmitted(customerId, storeId, skuIds);
        OrderViews.CustomerOrder view = records.customerView(records.byId(storeId, orderId, false).orElseThrow(), terms.name(), terms.slug());
        completion.complete(201, view, orderId);
        return view;
    }

    // ---------------------------------------------------------------- helpers

    int confirmationHours() {
        int hours = settings.intValue("orders.confirmation_deadline_hours", 24);
        return hours < 1 || hours > 168 ? 24 : hours;
    }

    private String storeName(UUID storeId) {
        return checkoutTerms.terms(storeId).map(StoreCheckoutTerms.Terms::name).orElse(null);
    }

    /**
     * The customer's record in this store (RD-E06), created if needed and then row-locked for the rest of the submission
     * transaction. Every submission of this customer in this store takes this lock before counting open requests (OI-093).
     */
    private UUID lockStoreCustomer(UUID storeId, UUID customerId, Instant now) {
        jdbc.sql("""
                INSERT INTO store_customer (id, store_id, customer_id, first_order_at, last_order_at, live_order_count)
                VALUES (:id, :s, :c, :now, :now, 0)
                ON CONFLICT (store_id, customer_id) DO NOTHING
                """).param("id", ids.newId()).param("s", storeId).param("c", customerId).param("now", Timestamp.from(now)).update();
        return jdbc.sql("SELECT id FROM store_customer WHERE store_id = :s AND customer_id = :c FOR UPDATE").param("s", storeId)
                .param("c", customerId).query(UUID.class).single();
    }

    /** OI-093 (approved): default 5; platform setting {@code orders.max_pending_per_customer}. */
    int maxPendingPerCustomer() {
        int limit = settings.intValue("orders.max_pending_per_customer", DEFAULT_PENDING_LIMIT);
        return limit < 1 || limit > 100 ? DEFAULT_PENDING_LIMIT : limit;
    }

    /**
     * OI-093: open requests (waiting for the seller or for the customer's quote acceptance) of this customer in this store.
     * The store customer row is locked by the caller. A lowered limit keeps existing requests and refuses new ones until
     * the count is below it.
     */
    private void enforcePendingLimit(UUID storeId, UUID customerId) {
        int limit = maxPendingPerCustomer();
        int open = jdbc.sql("""
                SELECT count(*) FROM customer_order
                 WHERE store_id = :s AND customer_id = :c AND status IN ('PENDING_CONFIRMATION', 'AWAITING_ACCEPTANCE')
                """).param("s", storeId).param("c", customerId).query(Integer.class).single();
        if (open >= limit) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "PENDING_ORDER_LIMIT",
                    "You already have " + limit + " open requests in this store. Wait for the seller to answer, or cancel one, before sending another.",
                    Map.<String, Object>of("limit", limit));
        }
    }

    private String newReference(UUID storeId) {
        for (int attempt = 0; attempt < 8; attempt++) {
            StringBuilder b = new StringBuilder("TC-");
            for (int i = 0; i < 8; i++) {
                b.append(REFERENCE_ALPHABET.charAt(random.nextInt(REFERENCE_ALPHABET.length())));
            }
            String candidate = b.toString();
            boolean used = jdbc.sql("SELECT EXISTS (SELECT 1 FROM customer_order WHERE store_id = :s AND reference = :r)").param("s", storeId)
                    .param("r", candidate).query(Boolean.class).single();
            if (!used) {
                return candidate;
            }
        }
        throw new IllegalStateException("Could not allocate an order reference");
    }

    private OrderViews.SavedContact savedContact(UUID storeId, UUID customerId) {
        Optional<OrderViews.SavedContact> last = jdbc.sql("""
                SELECT contact_name, contact_phone FROM customer_order WHERE store_id = :s AND customer_id = :c ORDER BY created_at DESC LIMIT 1
                """).param("s", storeId).param("c", customerId)
                .query((rs, n) -> new OrderViews.SavedContact(rs.getString(1), rs.getString(2))).optional();
        if (last.isPresent()) {
            return last.get();
        }
        String name = jdbc.sql("SELECT display_name FROM customer_identity WHERE id = :c").param("c", customerId).query(String.class)
                .optional().orElse(null);
        return name == null || name.isBlank() ? null : new OrderViews.SavedContact(name.length() > MAX_NAME ? name.substring(0, MAX_NAME) : name,
                null);
    }

    private static String text(String raw, String field, int max, boolean multiline) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String value = raw.strip();
        if (value.length() > max || value.chars().anyMatch(c -> Character.isISOControl(c) && !(multiline && c == '\n'))) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "Use at most " + max + " characters.");
        }
        return value;
    }

    private static BigDecimal amount(StoreViews.Money money, String field) {
        if (money == null || money.amount() == null || money.currency() == null || !money.amount().matches("^[0-9]{1,12}(\\.[0-9]{1,2})?$")) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "Review your order before sending it.");
        }
        return new BigDecimal(money.amount());
    }
}
