package com.telecart.ordering;

import com.telecart.store.StoreCheckoutTerms;
import com.telecart.store.StoreViews;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Reads order requests and turns them into views (PROMPT-016A). Every method runs in the caller's tenant transaction;
 * customer reads always filter by the authenticated customer as well (BR-D018), seller reads by the owned store.
 */
@Component
class OrderRecords {

    /** The order row as stored. */
    record Row(UUID id, UUID storeId, String reference, UUID customerId, String status, String fulfillmentMethod, String paymentMethod,
               String currency, BigDecimal merchandiseTotal, BigDecimal deliveryFee, BigDecimal orderTotal, String contactName,
               String contactPhone, String deliveryAddress, String deliveryInstructions, String preferredDeliveryService, String note,
               String pickupJson, Instant confirmationDeadline, Instant endedAt, String endReason, Instant createdAt, long version) {

        String deliveryFeeStatus() {
            return StoreCheckoutTerms.PICKUP.equals(fulfillmentMethod) ? "NOT_APPLICABLE" : deliveryFee == null ? "PENDING" : "QUOTED";
        }
    }

    static final String COLUMNS = """
            id, store_id, reference, customer_id, status, fulfillment_method, payment_method, currency, merchandise_total, delivery_fee,
            order_total, contact_name, contact_phone, delivery_address, delivery_instructions, preferred_delivery_service, customer_note,
            CAST(pickup_snapshot AS text), confirmation_deadline, ended_at, end_reason, created_at, version
            """;

    private final JdbcClient jdbc;
    private final JsonMapper json;

    OrderRecords(JdbcClient jdbc, JsonMapper json) {
        this.jdbc = jdbc;
        this.json = json;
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
        return new OrderViews.CustomerOrder(r.id(), r.reference(), storeName, storeSlug, r.status(), r.endReason(),
                lines(r.storeId(), r.id(), r.currency()), StoreViews.Money.of(r.merchandiseTotal(), r.currency()), r.deliveryFeeStatus(),
                r.deliveryFee() == null ? null : StoreViews.Money.of(r.deliveryFee(), r.currency()),
                r.orderTotal() == null ? null : StoreViews.Money.of(r.orderTotal(), r.currency()), fulfillment(r), r.paymentMethod(),
                r.contactName(), r.contactPhone(), r.note(), r.confirmationDeadline(), r.createdAt(), r.endedAt(),
                "PENDING_CONFIRMATION".equals(r.status()), history(r.storeId(), r.id()));
    }

    OrderViews.SellerOrder sellerView(Row r) {
        return new OrderViews.SellerOrder(r.id(), r.reference(), r.status(), r.endReason(), lines(r.storeId(), r.id(), r.currency()),
                StoreViews.Money.of(r.merchandiseTotal(), r.currency()), r.deliveryFeeStatus(),
                r.deliveryFee() == null ? null : StoreViews.Money.of(r.deliveryFee(), r.currency()),
                r.orderTotal() == null ? null : StoreViews.Money.of(r.orderTotal(), r.currency()), fulfillment(r), r.paymentMethod(),
                r.contactName(), r.contactPhone(), r.note(), r.confirmationDeadline(), r.createdAt(), r.endedAt(),
                history(r.storeId(), r.id()));
    }

    private StoreViews.LocalizedText text(String value) {
        return value == null ? null : json.readValue(value, StoreViews.LocalizedText.class);
    }

    static Row row(ResultSet rs, int n) throws SQLException {
        return new Row(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), rs.getObject(4, UUID.class), rs.getString(5),
                rs.getString(6), rs.getString(7), rs.getString(8), rs.getBigDecimal(9), rs.getBigDecimal(10), rs.getBigDecimal(11),
                rs.getString(12), rs.getString(13), rs.getString(14), rs.getString(15), rs.getString(16), rs.getString(17), rs.getString(18),
                instant(rs, 19), instant(rs, 20), rs.getString(21), instant(rs, 22), rs.getLong(23));
    }

    private static Instant instant(ResultSet rs, int i) throws SQLException {
        OffsetDateTime t = rs.getObject(i, OffsetDateTime.class);
        return t == null ? null : t.toInstant();
    }
}
