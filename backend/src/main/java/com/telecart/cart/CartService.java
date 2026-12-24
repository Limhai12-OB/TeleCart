package com.telecart.cart;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.telecart.catalog.StorefrontCatalog;
import com.telecart.platform.id.IdGenerator;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.FieldValidationException;
import com.telecart.store.PublicStoreService;
import com.telecart.store.StoreCheckoutTerms;
import com.telecart.store.StoreViews;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Persistent customer carts (PROMPT-015; FR-CART-001 to FR-CART-011, TD-006 {@code CartApi}).
 *
 * <ul>
 *   <li>One cart per customer per store (unique key); a customer only ever reads or changes their own cart.</li>
 *   <li>A cart never reserves stock (FR-CART-006): availability is only checked, never held.</li>
 *   <li>Prices and availability are re-read from the catalog every time (FR-CART-007, -008); the price the
 *       customer last saw is kept only to tell them it changed. It is never an order price.</li>
 *   <li>Setting a quantity is absolute (PUT), so a repeated or duplicated request has the same effect once.</li>
 *   <li>Lines can only reference SKUs of the cart's store (composite tenant keys and RLS, FR-CART-011).</li>
 * </ul>
 *
 * Every method runs inside the caller's tenant transaction for the store.
 */
@Service
public class CartService {

    /** FR-CART-003 (proposed maximum per line). */
    public static final int MAX_QUANTITY = 99;
    /** Contract Cart.items maxItems. */
    public static final int MAX_LINES = 100;
    /** RD-E07 proposal (OI-008): inactive carts are removed 90 days after their last change. */
    public static final Duration RETENTION = Duration.ofDays(90);

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record CartLine(UUID skuId, UUID productId, StoreViews.LocalizedText productName, StoreViews.LocalizedText variantLabel,
                           String thumbnailUrl, int quantity, StoreViews.Money unitPrice, StoreViews.Money previousUnitPrice,
                           StoreViews.Money lineTotal, boolean purchasable, Integer availableQuantity) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record CartWarning(UUID skuId, String code) {
    }

    /**
     * cartId is absent until the first item is added. subtotal is the sum of the purchasable lines only;
     * it is not a payable total (delivery is agreed per order, RD-O04). itemCount and acceptingOrders are
     * contract additions.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Cart(UUID cartId, UUID storeId, List<CartLine> items, StoreViews.Money subtotal, List<CartWarning> warnings,
                       int itemCount, boolean acceptingOrders) {
    }

    private record Line(UUID skuId, int quantity, BigDecimal seenPrice) {
    }

    private final JdbcClient jdbc;
    private final StorefrontCatalog catalog;
    private final StoreCheckoutTerms checkoutTerms;
    private final IdGenerator ids;
    private final Clock clock;

    public CartService(JdbcClient jdbc, StorefrontCatalog catalog, StoreCheckoutTerms checkoutTerms, IdGenerator ids, Clock clock) {
        this.jdbc = jdbc;
        this.catalog = catalog;
        this.checkoutTerms = checkoutTerms;
        this.ids = ids;
        this.clock = clock;
    }

    public Cart get(UUID customerId, PublicStoreService.Shop shop) {
        Optional<UUID> cartId = cartId(shop.storeId(), customerId);
        List<Line> lines = cartId.map(id -> lines(shop.storeId(), id)).orElse(List.of());
        Map<UUID, StorefrontCatalog.Sku> skus = catalog.skus(shop.storeId(), lines.stream().map(Line::skuId).toList());
        boolean exact = !lines.isEmpty() && catalog.showsExactQuantity(shop.storeId());
        List<CartLine> items = new ArrayList<>();
        List<CartWarning> warnings = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO;
        int count = 0;
        for (Line l : lines) {
            StorefrontCatalog.Sku sku = skus.get(l.skuId());
            if (sku == null) {
                continue; // cannot happen while the foreign key cascades; never show a line without a SKU
            }
            String currency = sku.currency();
            boolean changed = sku.unitPrice().compareTo(l.seenPrice()) != 0;
            BigDecimal lineTotal = sku.unitPrice().multiply(BigDecimal.valueOf(l.quantity()));
            items.add(new CartLine(sku.skuId(), sku.productId(), sku.productName(), sku.variantLabel(), sku.thumbnailUrl(), l.quantity(),
                    StoreViews.Money.of(sku.unitPrice(), currency), changed ? StoreViews.Money.of(l.seenPrice(), currency) : null,
                    StoreViews.Money.of(lineTotal, currency), sku.purchasable(), exact ? sku.available() : null));
            if (!sku.purchasable()) {
                warnings.add(new CartWarning(sku.skuId(), "NOT_PURCHASABLE"));
                continue;
            }
            if (sku.available() < l.quantity()) {
                warnings.add(new CartWarning(sku.skuId(), "INSUFFICIENT_STOCK"));
            }
            if (changed) {
                warnings.add(new CartWarning(sku.skuId(), "PRICE_CHANGED"));
            }
            subtotal = subtotal.add(lineTotal);
            count += l.quantity();
        }
        // The same rule as the storefront and checkout (StoreCheckoutTerms.refusal): published, the seller in good
        // standing, a way to receive the order with an eligible payment method and a current policy version.
        boolean accepting = shop.acceptsOrders()
                && checkoutTerms.terms(shop.storeId()).map(t -> t.refusal().isEmpty()).orElse(false);
        if (!accepting) {
            warnings.add(new CartWarning(null, "STORE_NOT_ACCEPTING_ORDERS"));
        }
        return new Cart(cartId.orElse(null), shop.storeId(), items, StoreViews.Money.of(subtotal, shop.currency()), warnings, count,
                accepting);
    }

    /** putCartItem: sets the quantity of one SKU (0 removes it). Refused, with the cart unchanged, when it cannot be bought now. */
    public Cart setQuantity(UUID customerId, PublicStoreService.Shop shop, UUID skuId, int quantity) {
        if (quantity < 0 || quantity > MAX_QUANTITY) {
            throw new FieldValidationException("quantity", "VALIDATION_FAILED", "Choose a quantity from 1 to " + MAX_QUANTITY + ".");
        }
        if (quantity == 0) {
            return remove(customerId, shop, skuId);
        }
        if (!shop.acceptsOrders()) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "STORE_NOT_ACCEPTING_ORDERS", "This store is not taking orders right now.");
        }
        StorefrontCatalog.Sku sku = catalog.skus(shop.storeId(), List.of(skuId)).get(skuId);
        if (sku == null) {
            throw notFound();
        }
        if (!sku.purchasable()) {
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "PRODUCT_NOT_PURCHASABLE", "This item can no longer be bought.");
        }
        if (quantity > sku.available()) {
            // The number is shown only where the store shows exact stock (FR-SHOP-009).
            String message = catalog.showsExactQuantity(shop.storeId()) && sku.available() > 0
                    ? "Only " + sku.available() + " available." : sku.available() == 0 ? "This item is sold out." : "Not enough in stock.";
            throw new BusinessRuleViolation(HttpStatus.CONFLICT, "INSUFFICIENT_STOCK", message);
        }
        // The upsert locks the cart row, so concurrent changes to one cart are applied one after another.
        UUID cartId = touch(shop.storeId(), customerId);
        boolean present = jdbc.sql("SELECT EXISTS (SELECT 1 FROM cart_item WHERE store_id = :s AND cart_id = :c AND variant_id = :v)")
                .param("s", shop.storeId()).param("c", cartId).param("v", skuId).query(Boolean.class).single();
        if (!present) {
            int lines = jdbc.sql("SELECT count(*) FROM cart_item WHERE store_id = :s AND cart_id = :c").param("s", shop.storeId())
                    .param("c", cartId).query(Integer.class).single();
            if (lines >= MAX_LINES) {
                throw new BusinessRuleViolation(HttpStatus.CONFLICT, "CART_LIMIT_REACHED",
                        "Your cart can hold up to " + MAX_LINES + " different items.");
            }
        }
        jdbc.sql("""
                INSERT INTO cart_item (store_id, cart_id, variant_id, quantity, seen_unit_price, added_at)
                VALUES (:s, :c, :v, :q, :p, :now)
                ON CONFLICT (cart_id, variant_id) DO UPDATE SET quantity = EXCLUDED.quantity, seen_unit_price = EXCLUDED.seen_unit_price
                """).param("s", shop.storeId()).param("c", cartId).param("v", skuId).param("q", quantity).param("p", sku.unitPrice())
                .param("now", Timestamp.from(clock.instant())).update();
        return get(customerId, shop);
    }

    /** deleteCartItem: removing a line that is not there changes nothing. Allowed whatever the store's state. */
    public Cart remove(UUID customerId, PublicStoreService.Shop shop, UUID skuId) {
        cartId(shop.storeId(), customerId).ifPresent(cartId -> {
            int removed = jdbc.sql("DELETE FROM cart_item WHERE store_id = :s AND cart_id = :c AND variant_id = :v").param("s", shop.storeId())
                    .param("c", cartId).param("v", skuId).update();
            if (removed > 0) {
                touch(shop.storeId(), customerId);
            }
        });
        return get(customerId, shop);
    }

    /** clearCart (contract addition): empties the customer's cart of this store only. */
    public Cart clear(UUID customerId, PublicStoreService.Shop shop) {
        cartId(shop.storeId(), customerId).ifPresent(cartId -> {
            jdbc.sql("DELETE FROM cart_item WHERE store_id = :s AND cart_id = :c").param("s", shop.storeId()).param("c", cartId).update();
            touch(shop.storeId(), customerId);
        });
        return get(customerId, shop);
    }

    /** A cart line as ordering reads it (SKU and quantity only; prices are always re-read from the catalog). */
    public record SubmittedLine(UUID skuId, int quantity) {
    }

    /**
     * For order submission (PROMPT-016A): locks the customer's cart row for the rest of the caller's transaction, so a
     * concurrent cart change or a second submission waits, and returns its lines in the order they were added.
     */
    public List<SubmittedLine> lockForSubmission(UUID customerId, UUID storeId) {
        Optional<UUID> cartId = jdbc.sql("SELECT id FROM cart WHERE store_id = :s AND customer_id = :c FOR UPDATE").param("s", storeId)
                .param("c", customerId).query(UUID.class).optional();
        return cartId.map(id -> lines(storeId, id).stream().map(l -> new SubmittedLine(l.skuId(), l.quantity())).toList()).orElse(List.of());
    }

    /** Removes the submitted lines in the same transaction as the order; rolled back with it if the order fails. */
    public void removeSubmitted(UUID customerId, UUID storeId, List<UUID> skuIds) {
        cartId(storeId, customerId).ifPresent(cartId -> {
            if (!skuIds.isEmpty()) {
                jdbc.sql("DELETE FROM cart_item WHERE store_id = :s AND cart_id = :c AND variant_id IN (:v)").param("s", storeId)
                        .param("c", cartId).param("v", skuIds).update();
            }
            touch(storeId, customerId);
        });
    }

    private Optional<UUID> cartId(UUID storeId, UUID customerId) {
        return jdbc.sql("SELECT id FROM cart WHERE store_id = :s AND customer_id = :c").param("s", storeId).param("c", customerId)
                .query(UUID.class).optional();
    }

    /** Creates the cart on first use or refreshes its retention; returns its id. */
    private UUID touch(UUID storeId, UUID customerId) {
        Instant now = clock.instant();
        return jdbc.sql("""
                INSERT INTO cart (id, store_id, customer_id, updated_at, expires_at) VALUES (:id, :s, :c, :now, :exp)
                ON CONFLICT (store_id, customer_id) DO UPDATE SET updated_at = EXCLUDED.updated_at, expires_at = EXCLUDED.expires_at
                RETURNING id
                """).param("id", ids.newId()).param("s", storeId).param("c", customerId).param("now", Timestamp.from(now))
                .param("exp", Timestamp.from(now.plus(RETENTION))).query(UUID.class).single();
    }

    private List<Line> lines(UUID storeId, UUID cartId) {
        return jdbc.sql("SELECT variant_id, quantity, seen_unit_price FROM cart_item WHERE store_id = :s AND cart_id = :c ORDER BY added_at, variant_id")
                .param("s", storeId).param("c", cartId)
                .query((rs, n) -> new Line(rs.getObject(1, UUID.class), rs.getInt(2), rs.getBigDecimal(3))).list();
    }

    static BusinessRuleViolation notFound() {
        return new BusinessRuleViolation(HttpStatus.NOT_FOUND, "NOT_FOUND", "The requested resource was not found.");
    }
}
