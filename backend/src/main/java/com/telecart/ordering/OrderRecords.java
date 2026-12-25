package com.telecart.ordering;

import com.telecart.store.StoreCheckoutTerms;
import com.telecart.store.StoreViews;
import com.telecart.platform.crypto.SecretBox;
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
               BigDecimal discountTotal, Instant confirmedAt, Instant quoteExpiresAt, String rejectionReason, boolean quoted,
               Settlement s, String orderKind, UUID originOrderId, UUID exchangeProposalId, BigDecimal exchangeCredit,
               String originReference) {

        /** PROMPT-017.1 (RD-V02): a replacement order created by an accepted exchange proposal. */
        boolean replacement() {
            return "REPLACEMENT".equals(orderKind);
        }

        boolean pickup() {
            return StoreCheckoutTerms.PICKUP.equals(fulfillmentMethod);
        }

        /** KHQR or bank transfer (PROMPT-016C): the customer pays before handover and the seller verifies receipt. */
        boolean online() {
            return OrderGuards.ONLINE.contains(paymentMethod);
        }

        String paymentStatus() {
            return s.paymentStatus();
        }

        String fulfillmentStatus() {
            return s.fulfillmentStatus();
        }

        /** NOT_APPLICABLE for pickup; PENDING until the seller quotes the fee; QUOTED afterwards (PROMPT-016B). */
        String deliveryFeeStatus() {
            return pickup() ? "NOT_APPLICABLE" : quoted || deliveryFee != null ? "QUOTED" : "PENDING";
        }
    }

    /**
     * Payment (SM-05) and fulfillment (SM-06) columns of the order row (PROMPT-016C). The pickup code is kept only as
     * SecretBox ciphertext (RD-T03).
     */
    record Settlement(String paymentStatus, String fulfillmentStatus, Instant payableAt, Instant paymentDeadline, Instant reconciliationDeadline,
                      Instant completedAt, Instant preparingAt, Instant readyAt, Instant collectionDeadline, Instant dispatchedAt,
                      Instant outForDeliveryAt, Instant deliveredAt, Instant collectedAt, UUID collectedBy, Instant returnedAt,
                      String deliveryFailureReason, int deliveryAttempts, boolean inspectionPending, byte[] pickupCodeCiphertext,
                      int pickupCodeFailures, Instant pickupCodeLockedUntil, Instant pickupCodeUsedAt, String collectionOverrideReason,
                      BigDecimal cashReceived, Instant cashCollectedAt, Instant stockHoldDeadline, Instant stockReleasedAt) {

        @Override
        public String toString() {
            return "Settlement[" + paymentStatus + ", " + fulfillmentStatus + ", <redacted>]";
        }
    }

    /** The payment evidence trail of one order, reduced to what views and guards need (order_payment_event). */
    record PaymentFacts(Event lastReport, Event verified, Event lastRejection, Event lastMismatch, boolean escalated, boolean undecidedReport,
                        Obligation obligation, boolean cancellationPending) {

        static final PaymentFacts NONE = new PaymentFacts(null, null, null, null, false, false, null, false);
    }

    record Event(String kind, String reference, BigDecimal amount, String currency, String reasonCode, Instant at) {
    }

    record Obligation(String reason, String currency, BigDecimal amount, Instant createdAt) {
    }

    /** The immutable instruction snapshot (FR-PAY-029). */
    record Instruction(UUID id, String method, String accountName, String bankName, byte[] accountNumberCiphertext, String last4,
                       UUID khqrObjectId, String currency, BigDecimal amount, String reference) {

        @Override
        public String toString() {
            return "Instruction[" + id + ", " + method + ", <redacted>]";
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
            EXISTS (SELECT 1 FROM order_quote q WHERE q.store_id = customer_order.store_id AND q.order_id = customer_order.id),
            payment_status, fulfillment_status, payable_at, payment_deadline, reconciliation_deadline, completed_at, preparing_at, ready_at,
            collection_deadline, dispatched_at, out_for_delivery_at, delivered_at, collected_at, collected_by, returned_at,
            delivery_failure_reason, delivery_attempts, inspection_pending, pickup_code_ciphertext, pickup_code_failures,
            pickup_code_locked_until, pickup_code_used_at, collection_override_reason, cash_received, cash_collected_at,
            stock_hold_deadline, stock_released_at, order_kind, origin_order_id, exchange_proposal_id, exchange_credit,
            (SELECT x.reference FROM customer_order x WHERE x.store_id = customer_order.store_id AND x.id = customer_order.origin_order_id)
            """;

    private final JdbcClient jdbc;
    private final JsonMapper json;
    private final Clock clock;
    private final SecretBox secrets;
    private final AftersalesRecords aftersales;

    OrderRecords(JdbcClient jdbc, JsonMapper json, Clock clock, SecretBox secrets, AftersalesRecords aftersales) {
        this.jdbc = jdbc;
        this.json = json;
        this.clock = clock;
        this.secrets = secrets;
        this.aftersales = aftersales;
    }

    // ---------------------------------------------------------------- PROMPT-016C reads

    PaymentFacts paymentFacts(UUID storeId, UUID orderId) {
        List<Event> events = jdbc.sql("""
                SELECT kind, transaction_reference, amount_received, currency_received, reason_code, occurred_at FROM order_payment_event
                 WHERE store_id = :s AND order_id = :o ORDER BY occurred_at, id
                """).param("s", storeId).param("o", orderId).query((rs, n) -> new Event(rs.getString(1), rs.getString(2), rs.getBigDecimal(3),
                rs.getString(4), rs.getString(5), instant(rs, 6))).list();
        Event report = null;
        Event verified = null;
        Event rejection = null;
        Event mismatch = null;
        boolean escalated = false;
        boolean undecided = false;
        for (Event e : events) {
            switch (e.kind()) {
                case "CUSTOMER_REPORT" -> {
                    report = e;
                    undecided = true;
                }
                case "VERIFIED" -> {
                    verified = e;
                    undecided = false;
                }
                case "EVIDENCE_REJECTED" -> {
                    rejection = e;
                    undecided = false;
                }
                case "MISMATCH" -> {
                    mismatch = e;
                    undecided = false;
                }
                case "RECONCILIATION_ESCALATED" -> escalated = true;
                default -> {
                }
            }
        }
        // What is still owed (PROMPT-017): open obligations only, summed; a completed or closed refund is no longer owed.
        Obligation obligation = jdbc.sql("""
                SELECT (array_agg(reason ORDER BY created_at DESC, id DESC))[1], currency, sum(amount), max(created_at)
                  FROM refund_obligation WHERE store_id = :s AND order_id = :o AND status NOT IN ('COMPLETED', 'CLOSED')
                 GROUP BY currency
                """).param("s", storeId).param("o", orderId).query((rs, n) -> new Obligation(rs.getString(1), rs.getString(2),
                rs.getBigDecimal(3), instant(rs, 4))).optional().orElse(null);
        return new PaymentFacts(report, verified, rejection, mismatch, escalated, undecided, obligation,
                aftersales.cancellationPending(storeId, orderId));
    }

    Optional<Instruction> instruction(UUID storeId, UUID orderId) {
        return jdbc.sql("""
                SELECT id, method, account_name, bank_name, account_number_ciphertext, account_number_last4, khqr_object_id, currency, amount,
                       reference FROM order_payment_instruction WHERE store_id = :s AND order_id = :o
                """).param("s", storeId).param("o", orderId).query((rs, n) -> new Instruction(rs.getObject(1, UUID.class), rs.getString(2),
                rs.getString(3), rs.getString(4), rs.getBytes(5), rs.getString(6), rs.getObject(7, UUID.class), rs.getString(8),
                rs.getBigDecimal(9), rs.getString(10))).optional();
    }

    /**
     * FR-PAY-013: other orders of the store whose VERIFIED payment used {@code reference} (case and surrounding spaces
     * ignored). At most 20.
     */
    List<String> duplicateReferenceOrders(UUID storeId, UUID orderId, String reference) {
        if (reference == null || reference.isBlank()) {
            return List.of();
        }
        return jdbc.sql("""
                SELECT DISTINCT o.reference FROM order_payment_event e JOIN customer_order o ON o.store_id = e.store_id AND o.id = e.order_id
                 WHERE e.store_id = :s AND e.kind = 'VERIFIED' AND e.order_id <> :o AND e.transaction_reference IS NOT NULL
                   AND upper(btrim(e.transaction_reference)) = upper(btrim(:r))
                 ORDER BY o.reference LIMIT 20
                """).param("s", storeId).param("o", orderId).param("r", reference).query(String.class).list();
    }

    /** The order's amount due: the fixed order total (payable orders always have one). */
    static StoreViews.Money due(Row r) {
        return StoreViews.Money.of(r.orderTotal(), r.currency());
    }

    OrderViews.OrderPayment payment(Row r, PaymentFacts f) {
        if (r.s().payableAt() == null || r.orderTotal() == null) {
            return null;
        }
        OrderRecords.Settlement s = r.s();
        StoreViews.Money cash = s.cashReceived() == null ? null : StoreViews.Money.of(s.cashReceived(), r.currency());
        StoreViews.Money difference = s.cashReceived() == null || s.cashReceived().compareTo(r.orderTotal()) == 0 ? null
                : StoreViews.Money.of(s.cashReceived().subtract(r.orderTotal()), r.currency());
        // OI-095: the shortfall still to collect, or the excess to return or owe.
        StoreViews.Money outstanding = s.cashReceived() == null || s.cashReceived().compareTo(r.orderTotal()) >= 0 ? null
                : StoreViews.Money.of(r.orderTotal().subtract(s.cashReceived()), r.currency());
        StoreViews.Money excess = s.cashReceived() == null || s.cashReceived().compareTo(r.orderTotal()) <= 0 ? null
                : StoreViews.Money.of(s.cashReceived().subtract(r.orderTotal()), r.currency());
        boolean showRejection = f.lastRejection() != null && List.of("VERIFICATION_FAILED", "EXPIRED").contains(s.paymentStatus());
        boolean showMismatch = f.lastMismatch() != null && f.verified() == null;
        return new OrderViews.OrderPayment(s.paymentStatus(), r.paymentMethod(), due(r), s.paymentDeadline(), s.reconciliationDeadline(),
                f.lastReport() == null ? null : f.lastReport().at(), f.lastReport() == null ? null : f.lastReport().reference(),
                f.verified() == null ? null : f.verified().at(), f.verified() == null ? null : f.verified().reference(),
                showRejection ? f.lastRejection().reasonCode() : null,
                showMismatch ? new OrderViews.PaymentMismatchView(f.lastMismatch().reasonCode(), StoreViews.Money.of(f.lastMismatch().amount(),
                        f.lastMismatch().currency()), f.lastMismatch().at()) : null,
                cash, difference,
                f.obligation() == null ? null : new OrderViews.RefundObligationView(StoreViews.Money.of(f.obligation().amount(),
                        f.obligation().currency()), f.obligation().reason(), f.obligation().createdAt()), outstanding, excess,
                money(aftersales.cashExcessOwed(r.storeId(), r.id()), r.currency()));
    }

    private static StoreViews.Money money(BigDecimal amount, String currency) {
        return amount == null ? null : StoreViews.Money.of(amount, currency);
    }

    static OrderViews.FulfillmentProgress progress(Row r, boolean seller) {
        if (r.confirmedAt() == null) {
            return null;
        }
        OrderRecords.Settlement s = r.s();
        return new OrderViews.FulfillmentProgress(s.fulfillmentStatus(), s.preparingAt(), s.readyAt(), s.collectionDeadline(), s.dispatchedAt(),
                s.outForDeliveryAt(), s.deliveredAt(), s.collectedAt(), s.collectedAt() == null ? null : s.collectionOverrideReason() != null,
                s.deliveryFailureReason(), r.pickup() ? null : s.deliveryAttempts(), s.returnedAt(),
                seller ? s.pickupCodeLockedUntil() : null);
    }

    /** RD-Q03, OI-089: end of the 7th Asia/Phnom_Penh calendar day after completion (information only). */
    static Instant returnWindowEndsAt(Instant completedAt) {
        if (completedAt == null) {
            return null;
        }
        java.time.ZoneId zone = java.time.ZoneId.of("Asia/Phnom_Penh");
        return completedAt.atZone(zone).toLocalDate().plusDays(8).atStartOfDay(zone).toInstant().minusSeconds(1);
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
        Optional<Row> row = jdbc.sql("SELECT " + COLUMNS + " FROM customer_order WHERE store_id = :s AND customer_id = :c AND reference = :r"
                        + (lock ? " FOR UPDATE" : "")).param("s", storeId).param("c", customerId).param("r", reference)
                .query(OrderRecords::row).optional();
        return lock ? row.map(this::lockOrigin) : row;
    }

    /**
     * PROMPT-017.1 lock order: a locked replacement order locks its original order row immediately, before any reservation, stock
     * or request work (replacement → original → proposal/request → balances). Paths on the original lock original → balances and
     * never lock a replacement row, so the two can never wait on each other in opposite orders.
     */
    private Row lockOrigin(Row r) {
        if (r.replacement() && r.originOrderId() != null) {
            jdbc.sql("SELECT id FROM customer_order WHERE store_id = :s AND id = :id FOR UPDATE").param("s", r.storeId())
                    .param("id", r.originOrderId()).query(UUID.class).optional();
        }
        return r;
    }

    Optional<Row> byId(UUID storeId, UUID orderId, boolean lock) {
        Optional<Row> row = jdbc.sql("SELECT " + COLUMNS + " FROM customer_order WHERE store_id = :s AND id = :id" + (lock ? " FOR UPDATE" : ""))
                .param("s", storeId).param("id", orderId).query(OrderRecords::row).optional();
        return lock ? row.map(this::lockOrigin) : row;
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
        PaymentFacts f = r.s().payableAt() == null ? PaymentFacts.NONE : paymentFacts(r.storeId(), r.id());
        return new OrderViews.CustomerOrder(r.id(), r.reference(), storeName, storeSlug, r.status(), r.endReason(),
                lines(r.storeId(), r.id(), r.currency()), StoreViews.Money.of(r.merchandiseTotal(), r.currency()), r.deliveryFeeStatus(),
                a.fee(), a.total(), fulfillment(r), r.paymentMethod(), r.contactName(), r.contactPhone(), r.note(), r.confirmationDeadline(),
                r.createdAt(), r.endedAt(), quoteViews(r, quotes), r.quoteExpiresAt(), r.confirmedAt(), r.rejectionReason(),
                "PENDING_CONFIRMATION".equals(r.status()), history(r.storeId(), r.id()), payment(r, f), progress(r, false),
                r.s().payableAt() == null || !r.online() ? null : OrderGuards.mayReport(r), pickupCode(r), r.s().completedAt(),
                returnWindowEndsAt(r.s().completedAt()), cancellation(r), r.confirmedAt() == null ? null : OrderGuards.mayRequestCancellation(r,
                f.cancellationPending() || aftersales.cancellationPending(r.storeId(), r.id())),
                "COMPLETED".equals(r.status()) || r.replacement() ? aftersales.eligibilityView(r) : null, returnViews(r, false),
                refundViews(r, false), r.s().stockReleasedAt(), r.orderKind(), r.originReference(), r.originOrderId(),
                r.replacement() ? StoreViews.Money.of(r.exchangeCredit(), r.currency()) : null, replacementOrders(r));
    }

    /** PROMPT-017: the latest cancellation request of the order (SM-08), if any. */
    private AftersalesViews.CancellationRequestView cancellation(Row r) {
        if (r.confirmedAt() == null) {
            return null;
        }
        List<AftersalesRecords.CancelRow> all = aftersales.cancellations(r.storeId(), r.id());
        return all.isEmpty() ? null : AftersalesRecords.view(all.getLast());
    }

    private List<AftersalesViews.ReturnRequestView> returnViews(Row r, boolean seller) {
        if (r.s().completedAt() == null) {
            return null;
        }
        List<AftersalesViews.ReturnRequestView> views = aftersales.returns(r.storeId(), r.id()).stream()
                .map(x -> aftersales.view(x, seller ? aftersales.sellerReturnActions(x) : null, seller)).toList();
        return views.isEmpty() ? null : views;
    }

    private List<AftersalesViews.RefundView> refundViews(Row r, boolean seller) {
        if (r.s().payableAt() == null) {
            return null;
        }
        List<AftersalesViews.RefundView> views = aftersales.refunds(r.storeId(), r.id()).stream()
                .map(x -> aftersales.view(x, seller ? aftersales.sellerRefundActions(x) : AftersalesRecords.customerRefundActions(x), seller))
                .toList();
        return views.isEmpty() ? null : views;
    }

    /** RD-V02: the replacement orders of an original order (null when none, or for a replacement order). */
    private List<AftersalesViews.ReplacementOrderSummary> replacementOrders(Row r) {
        if (r.replacement() || r.s().completedAt() == null) {
            return null;
        }
        return emptyToNull(aftersales.replacementOrders(r.storeId(), r.id()));
    }

    /** RD-T03: the 6-digit code, shown only to the order's customer while the order is Ready for pickup and the code unused. */
    private String pickupCode(Row r) {
        OrderRecords.Settlement s = r.s();
        if (!"CONFIRMED".equals(r.status()) || !"READY_FOR_PICKUP".equals(s.fulfillmentStatus()) || s.pickupCodeCiphertext() == null
                || s.pickupCodeUsedAt() != null) {
            return null;
        }
        return PickupCodes.open(secrets, r.id(), s.pickupCodeCiphertext());
    }

    /**
     * {@code sellerActive}: the seller account is Active and the store is not Suspended, so confirming and quoting are
     * offered (RD-G06). The server checks every action again.
     */
    OrderViews.SellerOrder sellerView(Row r, boolean sellerActive, boolean mayReject) {
        List<QuoteRow> quotes = r.pickup() ? List.of() : quotes(r.storeId(), r.id());
        Amounts a = amounts(r, quotes);
        PaymentFacts f = r.s().payableAt() == null ? PaymentFacts.NONE : paymentFacts(r.storeId(), r.id());
        String reported = f.lastReport() == null ? null : f.lastReport().reference();
        return new OrderViews.SellerOrder(r.id(), r.reference(), r.status(), r.endReason(), lines(r.storeId(), r.id(), r.currency()),
                StoreViews.Money.of(r.merchandiseTotal(), r.currency()), r.deliveryFeeStatus(), a.fee(), a.total(), fulfillment(r),
                r.paymentMethod(), r.contactName(), r.contactPhone(), r.note(), r.confirmationDeadline(), r.createdAt(), r.endedAt(),
                quoteViews(r, quotes), r.quoteExpiresAt(), r.confirmedAt(), r.rejectionReason(),
                "REJECTED".equals(r.status()) ? rejectionNote(r.storeId(), r.id()) : null, allowedActions(r, quotes, f, sellerActive, mayReject),
                r.version(), history(r.storeId(), r.id()), payment(r, f), progress(r, true), r.s().completedAt(),
                reported == null || f.verified() != null ? null : duplicateReferenceOrders(r.storeId(), r.id(), reported),
                cancellation(r), returnViews(r, true), refundViews(r, true), aftersales.escalationOpen(r.storeId(), r.id()),
                r.s().stockHoldDeadline(), r.s().stockReleasedAt(), r.s().inspectionPending() ? Boolean.TRUE : null,
                "RETURNED_UNDELIVERED".equals(r.endReason()) ? emptyToNull(aftersales.undeliveredInspection(r.storeId(), r.id())) : null,
                r.orderKind(), r.originReference(), r.originOrderId(),
                r.replacement() ? StoreViews.Money.of(r.exchangeCredit(), r.currency()) : null,
                replacementOrders(r), aftersales.pendingCorrection(r.storeId(), r.id()).map(AftersalesRecords::summary).orElse(null),
                "MISSING_STOCK".equals(r.endReason()) ? emptyToNull(aftersales.missingStockCorrections(r.storeId(), r.id())) : null);
    }

    /**
     * SCR-SEL-028 actions the server would accept now (PROMPT-016B §9; PROMPT-016C payment and fulfillment actions from
     * {@link OrderGuards}, the same predicates the commands check). The contract allows at most 4: payment actions come
     * first, then handover, then the optional Preparing step.
     */
    List<String> allowedActions(Row r, List<QuoteRow> quotes, PaymentFacts f, boolean sellerActive, boolean mayReject) {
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
                // RD-U05: a locked-down (or deactivated) seller is offered nothing; the server refuses every mutation anyway.
                if (mayReject) {
                    actions.addAll(OrderGuards.settlementActions(r, f, now));
                    actions.addAll(OrderGuards.aftersalesActions(r, f, aftersales.pendingCorrection(r.storeId(), r.id()).isPresent()));
                }
            }
        }
        return actions.size() > OrderGuards.MAX_ACTIONS ? List.copyOf(actions.subList(0, OrderGuards.MAX_ACTIONS)) : actions;
    }

    private static <T> List<T> emptyToNull(List<T> list) {
        return list.isEmpty() ? null : list;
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
                instant(rs, 26), rs.getString(27), rs.getBoolean(28), new Settlement(rs.getString(29), rs.getString(30), instant(rs, 31),
                instant(rs, 32), instant(rs, 33), instant(rs, 34), instant(rs, 35), instant(rs, 36), instant(rs, 37), instant(rs, 38),
                instant(rs, 39), instant(rs, 40), instant(rs, 41), rs.getObject(42, UUID.class), instant(rs, 43), rs.getString(44), rs.getInt(45),
                rs.getBoolean(46), rs.getBytes(47), rs.getInt(48), instant(rs, 49), instant(rs, 50), rs.getString(51), rs.getBigDecimal(52),
                instant(rs, 53), instant(rs, 54), instant(rs, 55)), rs.getString(56), rs.getObject(57, UUID.class),
                rs.getObject(58, UUID.class), rs.getBigDecimal(59), rs.getString(60));
    }

    static Instant instant(ResultSet rs, int i) throws SQLException {
        OffsetDateTime t = rs.getObject(i, OffsetDateTime.class);
        return t == null ? null : t.toInstant();
    }
}
