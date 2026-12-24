package com.telecart.ordering;

import com.telecart.store.StoreCheckoutTerms;
import com.telecart.store.StoreViews;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Reads order requests and turns them into views (PROMPT-016A). Every method runs in the caller's tenant transaction;
 * customer reads always filter by the authenticated customer as well (BR-D018), seller reads by the owned store.
 */
@Component
class OrderRecords {

    /** The order row as stored ({@code quoted}: at least one delivery quote version exists). */
    record Row(UUID id, UUID storeId, String reference, UUID customerId, String status, String fulfillmentMethod, String paymentMethod,
               String currency, BigDecimal merchandiseTotal, BigDecimal deliveryFee, BigDecimal orderTotal, String contactName,
               String contactPhone, String deliveryAddress, String deliveryInstructions, String preferredDeliveryService, String note,
               String pickupJson, Instant confirmationDeadline, Instant endedAt, String endReason, Instant createdAt, long version,
               BigDecimal discountTotal, Instant confirmedAt, Instant quoteExpiresAt, String rejectionReason, boolean quoted) {

        boolean pickup() {
            return StoreCheckoutTerms.PICKUP.equals(fulfillmentMethod);
        }

        /** NOT_APPLICABLE for pickup; PENDING until the seller quotes the fee; QUOTED afterwards (PROMPT-016B). */
        String deliveryFeeStatus() {
            return pickup() ? "NOT_APPLICABLE" : quoted || deliveryFee != null ? "QUOTED" : "PENDING";
        }
    }

    /** One delivery quote version as stored. */
    record QuoteRow(UUID id, int version, String status, BigDecimal merchandiseTotal, BigDecimal discountTotal, BigDecimal deliveryFee,
                    BigDecimal orderTotal, String estimate, Instant issuedAt, Instant expiresAt, Instant remindAt) {

        boolean open() {
            return "OPEN".equals(status);
        }
    }

    static final String COLUMNS = """
            id, store_id, reference, customer_id, status, fulfillment_method, payment_method, currency, merchandise_total, delivery_fee,
            order_total, contact_name, contact_phone, delivery_address, delivery_instructions, preferred_delivery_service, customer_note,
            CAST(pickup_snapshot AS text), confirmation_deadline, ended_at, end_reason, created_at, version, discount_total, confirmed_at,
            quote_expires_at, rejection_reason,
            EXISTS (SELECT 1 FROM order_quote q WHERE q.store_id = customer_order.store_id AND q.order_id = customer_order.id)
            """;

    private final JdbcClient jdbc;
    private final JsonMapper json;
    private final Clock clock;

    OrderRecords(JdbcClient jdbc, JsonMapper json, Clock clock) {
        this.jdbc = jdbc;
        this.json = json;
        this.clock = clock;
    }

    /** Every quote version of the order, oldest first. Read under the order row lock when the caller changes them. */
    List<QuoteRow> quotes(UUID storeId, UUID orderId) {
        return jdbc.sql("""
                SELECT id, version, status, merchandise_total, discount_total, delivery_fee, order_total, estimate, issued_at, expires_at,
                       remind_at
                  FROM order_quote WHERE store_id = :s AND order_id = :o ORDER BY version
                """).param("s", storeId).param("o", orderId).query((rs, n) -> new QuoteRow(rs.getObject(1, UUID.class), rs.getInt(2),
                rs.getString(3), rs.getBigDecimal(4), rs.getBigDecimal(5), rs.getBigDecimal(6), rs.getBigDecimal(7), rs.getString(8),
                instant(rs, 9), instant(rs, 10), instant(rs, 11))).list();
    }

    /** The latest OPEN quote (only the latest version can be open, uq_order_quote__open). */
    Optional<QuoteRow> openQuote(UUID storeId, UUID orderId) {
        return quotes(storeId, orderId).stream().filter(QuoteRow::open).findFirst();
    }

    /** The seller's note on the rejection (FR-ORDER-006), shown only to the seller. */
    String rejectionNote(UUID storeId, UUID orderId) {
        return jdbc.sql("""
                SELECT note FROM order_status_history WHERE store_id = :s AND order_id = :o AND dimension = 'ORDER' AND to_state = 'REJECTED'
                 ORDER BY occurred_at DESC, id DESC LIMIT 1
                """).param("s", storeId).param("o", orderId).query(String.class).optional().orElse(null);
    }

    Optional<Row> byReference(UUID storeId, UUID customerId, String reference, boolean lock) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM customer_order WHERE store_id = :s AND customer_id = :c AND reference = :r"
                        + (lock ? " FOR UPDATE" : "")).param("s", storeId).param("c", customerId).param("r", reference)
                .query(OrderRecords::row).optional();
    }

    Optional<Row> byId(UUID storeId, UUID orderId, boolean lock) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM customer_order WHERE store_id = :s AND id = :id" + (lock ? " FOR UPDATE" : ""))
                .param("s", storeId).param("id", orderId).query(OrderRecords::row).optional();
    }

    Optional<Row> bySubmission(UUID storeId, UUID customerId, UUID submissionKey) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM customer_order WHERE store_id = :s AND customer_id = :c AND submission_key = :k")
                .param("s", storeId).param("c", customerId).param("k", submissionKey).query(OrderRecords::row).optional();
    }

    List<OrderViews.OrderLine> lines(UUID storeId, UUID orderId, String currency) {
        return jdbc.sql("""
                SELECT id, variant_id, product_id, CAST(product_name AS text), CAST(variant_label AS text), quantity, unit_price, line_total
                  FROM order_line WHERE store_id = :s AND order_id = :o ORDER BY position
                """).param("s", storeId).param("o", orderId).query((rs, n) -> new OrderViews.OrderLine(rs.getObject(1, UUID.class),
                rs.getObject(2, UUID.class), rs.getObject(3, UUID.class), text(rs.getString(4)), text(rs.getString(5)), rs.getInt(6),
                StoreViews.Money.of(rs.getBigDecimal(7), currency), StoreViews.Money.of(rs.getBigDecimal(8), currency))).list();
    }

    int itemCount(UUID storeId, UUID orderId) {
        return jdbc.sql("SELECT COALESCE(sum(quantity), 0) FROM order_line WHERE store_id = :s AND order_id = :o").param("s", storeId)
                .param("o", orderId).query(Integer.class).single();
    }

    List<OrderViews.StatusEvent> history(UUID storeId, UUID orderId) {
        return jdbc.sql("""
                SELECT dimension, from_state, to_state, occurred_at, actor_type, reason_code FROM order_status_history
                 WHERE store_id = :s AND order_id = :o AND dimension = 'ORDER' ORDER BY occurred_at, id LIMIT 100
                """).param("s", storeId).param("o", orderId).query((rs, n) -> new OrderViews.StatusEvent(rs.getString(1), rs.getString(2),
                rs.getString(3), rs.getObject(4, OffsetDateTime.class).toInstant(), rs.getString(5), rs.getString(6))).list();
    }

    OrderViews.Fulfillment fulfillment(Row r) {
        StoreCheckoutTerms.Pickup pickup = r.pickupJson() == null ? null : json.readValue(r.pickupJson(), StoreCheckoutTerms.Pickup.class);
        return new OrderViews.Fulfillment(r.fulfillmentMethod(), r.deliveryAddress(), r.deliveryInstructions(), r.preferredDeliveryService(),
                pickup);
    }

    OrderViews.CustomerOrder customerView(Row r, String storeName, String storeSlug) {
        List<QuoteRow> quotes = r.pickup() ? List.of() : quotes(r.storeId(), r.id());
        Amounts a = amounts(r, quotes);
        return new OrderViews.CustomerOrder(r.id(), r.reference(), storeName, storeSlug, r.status(), r.endReason(),
                lines(r.storeId(), r.id(), r.currency()), StoreViews.Money.of(r.merchandiseTotal(), r.currency()), r.deliveryFeeStatus(),
                a.fee(), a.total(), fulfillment(r), r.paymentMethod(), r.contactName(), r.contactPhone(), r.note(), r.confirmationDeadline(),
                r.createdAt(), r.endedAt(), quoteViews(r, quotes), r.quoteExpiresAt(), r.confirmedAt(), r.rejectionReason(),
                "PENDING_CONFIRMATION".equals(r.status()), history(r.storeId(), r.id()));
    }

    /**
     * {@code sellerActive}: the seller account is Active and the store is not Suspended, so confirming and quoting are
     * offered (RD-G06). The server checks every action again.
     */
    OrderViews.SellerOrder sellerView(Row r, boolean sellerActive, boolean mayReject) {
        List<QuoteRow> quotes = r.pickup() ? List.of() : quotes(r.storeId(), r.id());
        Amounts a = amounts(r, quotes);
        return new OrderViews.SellerOrder(r.id(), r.reference(), r.status(), r.endReason(), lines(r.storeId(), r.id(), r.currency()),
                StoreViews.Money.of(r.merchandiseTotal(), r.currency()), r.deliveryFeeStatus(), a.fee(), a.total(), fulfillment(r),
                r.paymentMethod(), r.contactName(), r.contactPhone(), r.note(), r.confirmationDeadline(), r.createdAt(), r.endedAt(),
                quoteViews(r, quotes), r.quoteExpiresAt(), r.confirmedAt(), r.rejectionReason(),
                "REJECTED".equals(r.status()) ? rejectionNote(r.storeId(), r.id()) : null, allowedActions(r, quotes, sellerActive, mayReject),
                r.version(), history(r.storeId(), r.id()));
    }

    /** SCR-SEL-028 actions the server would accept now (PROMPT-016B §9). */
    List<String> allowedActions(Row r, List<QuoteRow> quotes, boolean sellerActive, boolean mayReject) {
        Instant now = clock.instant();
        List<String> actions = new ArrayList<>();
        switch (r.status()) {
            case "PENDING_CONFIRMATION" -> {
                if (r.confirmationDeadline().isAfter(now)) {
                    if (sellerActive) {
                        actions.add(r.pickup() ? "CONFIRM" : "QUOTE");
                    }
                    if (mayReject) {
                        actions.add("REJECT");
                    }
                }
            }
            case "AWAITING_ACCEPTANCE" -> {
                QuoteRow open = quotes.stream().filter(QuoteRow::open).findFirst().orElse(null);
                boolean live = open != null && open.expiresAt().isAfter(now);
                if (sellerActive && live && open.version() < OrderQuotes.MAX_VERSION) {
                    actions.add("REVISE_QUOTE");
                }
                if (mayReject && live) {
                    actions.add("REJECT");
                }
            }
            default -> {
            }
        }
        return actions;
    }

    private record Amounts(StoreViews.Money fee, StoreViews.Money total) {
    }

    /** The fixed fee and total when known; while a quote is open, the open quote's (FR-CHK-021: never a guessed zero). */
    private static Amounts amounts(Row r, List<QuoteRow> quotes) {
        if (r.orderTotal() != null) {
            return new Amounts(r.deliveryFee() == null ? null : StoreViews.Money.of(r.deliveryFee(), r.currency()),
                    StoreViews.Money.of(r.orderTotal(), r.currency()));
        }
        return quotes.stream().filter(QuoteRow::open).findFirst()
                .map(q -> new Amounts(StoreViews.Money.of(q.deliveryFee(), r.currency()), StoreViews.Money.of(q.orderTotal(), r.currency())))
                .orElse(new Amounts(null, null));
    }

    private static List<OrderViews.OrderQuote> quoteViews(Row r, List<QuoteRow> quotes) {
        if (r.pickup()) {
            return null;
        }
        return quotes.stream().map(q -> new OrderViews.OrderQuote(q.version(), q.status(), StoreViews.Money.of(q.merchandiseTotal(), r.currency()),
                StoreViews.Money.of(q.deliveryFee(), r.currency()), StoreViews.Money.of(q.orderTotal(), r.currency()), q.estimate(), q.issuedAt(),
                q.expiresAt())).toList();
    }

    private StoreViews.LocalizedText text(String value) {
        return value == null ? null : json.readValue(value, StoreViews.LocalizedText.class);
    }

    static Row row(ResultSet rs, int n) throws SQLException {
        return new Row(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), rs.getObject(4, UUID.class), rs.getString(5),
                rs.getString(6), rs.getString(7), rs.getString(8), rs.getBigDecimal(9), rs.getBigDecimal(10), rs.getBigDecimal(11),
                rs.getString(12), rs.getString(13), rs.getString(14), rs.getString(15), rs.getString(16), rs.getString(17), rs.getString(18),
                instant(rs, 19), instant(rs, 20), rs.getString(21), instant(rs, 22), rs.getLong(23), rs.getBigDecimal(24), instant(rs, 25),
                instant(rs, 26), rs.getString(27), rs.getBoolean(28));
    }

    static Instant instant(ResultSet rs, int i) throws SQLException {
        OffsetDateTime t = rs.getObject(i, OffsetDateTime.class);
        return t == null ? null : t.toInstant();
    }
}
