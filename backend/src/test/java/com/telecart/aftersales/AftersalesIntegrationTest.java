package com.telecart.aftersales;

import com.telecart.support.HttpClientSession.Response;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * PROMPT-017 cancellation (SM-08), missing stock (FR-INV-023), returns and inspection (SM-09, FR-INV-021/024) and the
 * OI-094 / pickup guards, on real PostgreSQL. Mandatory tests 1 to 10, 28, 29 and 30 (cancellation notices).
 */
class AftersalesIntegrationTest extends AftersalesTestSupport {

    private static final ZoneId PHNOM_PENH = ZoneId.of("Asia/Phnom_Penh");

    private Placed confirmedCod(Live live, Product p, int qty) {
        Placed o = place(customer(), live, p, qty, "DELIVERY_BY_STORE", "CASH_ON_DELIVERY");
        ok(cmd(live, o, "quotes", Map.of("deliveryFee", "1.00")));
        assertThat(o.customer().post(live.store() + "/orders/" + o.reference() + "/quote-acceptance", Map.of("quoteVersion", 1)).status())
                .isEqualTo(200);
        return o;
    }

    private Response requestCancellation(Live live, Placed o) {
        return customerPost(live, o, "cancellation-requests", Map.of("reasonCode", "CHANGED_MIND"));
    }

    private String requestId(Live live, Placed o) {
        return mine(live, o).get("cancellationRequest").get("requestId").asString();
    }

    private int notices(Placed o, String notice) {
        return count(o, "SELECT count(*) FROM outbox_event WHERE aggregate_id = :o AND event_type = 'ordering.customer_notice'"
                + " AND payload ->> 'notice' = '" + notice + "'");
    }

    // ================================================================ (1) cancellation releases once; (30) notice on success only

    @Test
    void eligibleCancellationReleasesReservationsExactlyOnce() {
        Live live = orderableStore();
        Product p = product(live, "Synthetic kettle", "10.00", 5);
        Placed o = place(customer(), live, p, 2, "PICKUP", "CASH_ON_PICKUP");
        ok(cmd(live, o, "acceptance", Map.of()));
        assertThat(balance(live, p)).containsExactly(5, 2);

        Response submitted = requestCancellation(live, o);
        assertThat(submitted.status()).as(String.valueOf(submitted.body())).isEqualTo(201);
        assertThat(submitted.body().get("cancellationRequest").get("status").asString()).isEqualTo("SUBMITTED");
        assertThat(submitted.body().get("mayRequestCancellation").asBoolean()).isFalse();
        assertThat(requestCancellation(live, o).code()).isEqualTo("CANCELLATION_REQUEST_EXISTS");
        assertThat(count(o, "SELECT count(*) FROM outbox_event WHERE aggregate_id = :o AND event_type = 'ordering.cancellation.requested'"))
                .isEqualTo(1);
        JsonNode seller = detail(live, o);
        assertThat(actions(seller)).contains("APPROVE_CANCELLATION", "DECLINE_CANCELLATION");
        assertThat(notices(o, "CANCELLED_BY_REQUEST")).isZero();

        String requestId = requestId(live, o);
        JsonNode approved = ok(storeCmd(live, o, "cancellation-requests/" + requestId + "/approval", Map.of()));
        assertThat(approved.get("status").asString()).isEqualTo("CANCELLED");
        assertThat(approved.get("endReason").asString()).isEqualTo("CANCELLATION_APPROVED");
        assertThat(approved.get("payment").get("status").asString()).isEqualTo("VOID");
        assertThat(approved.get("cancellationRequest").get("status").asString()).isEqualTo("EXECUTED");
        assertThat(balance(live, p)).containsExactly(5, 0);
        assertThat(movements(o, "RESERVATION_RELEASE")).isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o")).isZero();
        assertThat(notices(o, "CANCELLED_BY_REQUEST")).isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM order_status_history WHERE order_id = :o AND dimension = 'CANCELLATION'")).isEqualTo(3);

        // A second approval (new idempotency key) changes nothing.
        Response again = storeCmd(live, o, "cancellation-requests/" + requestId + "/approval", Map.of());
        assertThat(again.status()).isEqualTo(409);
        assertThat(balance(live, p)).containsExactly(5, 0);
        assertThat(movements(o, "RESERVATION_RELEASE")).isEqualTo(1);
        assertThat(notices(o, "CANCELLED_BY_REQUEST")).isEqualTo(1);
    }

    @Test
    void declineNeedsAReasonAndLeavesTheOrderUnchanged() {
        Live live = orderableStore();
        Product p = product(live, "Synthetic mug", "10.00", 5);
        Placed o = place(customer(), live, p, 1, "PICKUP", "CASH_ON_PICKUP");
        ok(cmd(live, o, "acceptance", Map.of()));
        assertThat(requestCancellation(live, o).status()).isEqualTo(201);
        String requestId = requestId(live, o);
        Response noNote = storeCmd(live, o, "cancellation-requests/" + requestId + "/decline", Map.of());
        assertThat(noNote.status()).isEqualTo(422);
        assertThat(notices(o, "CANCELLATION_DECLINED")).isZero();
        JsonNode declined = ok(storeCmd(live, o, "cancellation-requests/" + requestId + "/decline", Map.of("note", "Already packed")));
        assertThat(declined.get("status").asString()).isEqualTo("CONFIRMED");
        assertThat(declined.get("cancellationRequest").get("status").asString()).isEqualTo("DECLINED");
        assertThat(balance(live, p)).containsExactly(5, 1);
        assertThat(notices(o, "CANCELLATION_DECLINED")).isEqualTo(1);
        // Telegram notice payloads carry no amounts, notes or account details.
        assertThat(text(o, "SELECT string_agg(CAST(payload AS text), ' ') FROM outbox_event WHERE aggregate_id = :o"
                + " AND event_type = 'ordering.customer_notice'")).doesNotContain("Already packed").doesNotContain("10.00").doesNotContain(ACCOUNT);
    }

    // ================================================================ (2) paid cancellation creates the refund obligation

    @Test
    void paidCancellationCreatesTheCorrectRefundObligation() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic lamp", "12.50", 5);
        Placed o = confirmedOnlinePickup(live, Map.of(p, 2));
        ok(verify(live, o, "25.00"));
        assertThat(requestCancellation(live, o).status()).isEqualTo(201);
        JsonNode approved = ok(storeCmd(live, o, "cancellation-requests/" + requestId(live, o) + "/approval", Map.of()));
        assertThat(approved.get("payment").get("status").asString()).isEqualTo("REFUND_PENDING");
        assertThat(count(o, """
                SELECT count(*) FROM refund_obligation WHERE order_id = :o AND reason = 'CANCELLATION' AND status = 'REQUIRED'
                   AND amount = 25.00 AND merchandise_amount = 25.00 AND delivery_fee_amount = 0 AND delivery_fee_deduction = 0
                   AND fault = 'NOT_APPLICABLE' AND acknowledge_due_at = created_at + interval '24 hours' AND initiate_due_at > created_at
                """)).isEqualTo(1);
        JsonNode refund = approved.get("refunds").get(0);
        assertThat(refund.get("amount").get("amount").asString()).isEqualTo("25.00");
        // PROMPT-017.1 RD-V07 adds PROPOSE_CORRECTION while the refund is REQUIRED or ACKNOWLEDGED.
        assertThat(actions(refund)).containsExactlyInAnyOrder("ACKNOWLEDGE", "INITIATE", "PROPOSE_CORRECTION");
        assertThat(balance(live, p)).containsExactly(5, 0);

        // A payment claim not yet decided blocks approval: claims are never discarded.
        Placed claimed = confirmedOnlinePickup(live, Map.of(p, 1));
        assertThat(customerPost(live, claimed, "payment-submissions", Map.of("transactionReference", "SYN-REF-1")).status()).isEqualTo(201);
        assertThat(requestCancellation(live, claimed).status()).isEqualTo(201);
        Response blocked = storeCmd(live, claimed, "cancellation-requests/" + requestId(live, claimed) + "/approval", Map.of());
        assertThat(blocked.status()).isEqualTo(409);
        assertThat(blocked.code()).isEqualTo("PAYMENT_DECISION_REQUIRED");
        assertThat(column(claimed, "status")).isEqualTo("CONFIRMED");
        assertThat(mine(live, claimed).get("cancellationRequest").get("status").asString()).isEqualTo("SUBMITTED");
    }

    // ================================================================ (3) concurrent approval and dispatch

    @Test
    void concurrentCancellationAndDispatchHaveOneValidOutcome() throws Exception {
        Live live = orderableStore();
        Product p = product(live, "Synthetic stool", "8.00", 10);

        // A: approval races dispatch with the same order version; dispatch is refused while the request is open.
        Placed a = confirmedCod(live, p, 1);
        assertThat(requestCancellation(live, a).status()).isEqualTo(201);
        long v = version(live, a);
        String requestId = requestId(live, a);
        List<Response> raced = concurrently(List.<Callable<Response>>of(
                () -> storeCmd(live, a, "cancellation-requests/" + requestId + "/approval", Map.of("expectedVersion", v)),
                () -> cmd(live, a, "fulfillment/dispatch", Map.of("expectedVersion", v))));
        assertThat(raced.get(0).status()).as(String.valueOf(raced.get(0).body())).isEqualTo(200);
        assertThat(raced.get(1).status()).isEqualTo(409);
        assertThat(column(a, "status")).isEqualTo("CANCELLED");
        assertThat(movements(a, "DISPATCH")).isZero();
        assertThat(movements(a, "RESERVATION_RELEASE")).isEqualTo(1);

        // B: the customer's request races dispatch: exactly one wins, and the state matches the winner.
        Placed b = confirmedCod(live, p, 1);
        long vb = version(live, b);
        List<Response> second = concurrently(List.<Callable<Response>>of(() -> requestCancellation(live, b),
                () -> cmd(live, b, "fulfillment/dispatch", Map.of("expectedVersion", vb))));
        boolean requested = second.get(0).status() == 201;
        boolean dispatched = second.get(1).status() == 200;
        assertThat(requested ^ dispatched).as(second.get(0).body() + " / " + second.get(1).body()).isTrue();
        if (dispatched) {
            assertThat(second.get(0).code()).isEqualTo("CANCELLATION_NOT_ALLOWED_AFTER_HANDOVER");
            assertThat(count(b, "SELECT count(*) FROM cancellation_request WHERE order_id = :o")).isZero();
            assertThat(movements(b, "DISPATCH")).isEqualTo(1);
        } else {
            assertThat(second.get(1).code()).isIn("CANCELLATION_REQUEST_PENDING", "ORDER_CHANGED");
            assertThat(movements(b, "DISPATCH")).isZero();
            assertThat(column(b, "fulfillment_status")).isEqualTo("NOT_STARTED");
        }
        assertThat(balance(live, p)).containsExactly(dispatched ? 9 : 10, dispatched ? 0 : 1);
    }

    // ================================================================ (4) post-dispatch cancellation refused

    @Test
    void postDispatchCancellationIsRefusedAndStockIsNotRestored() {
        Live live = orderableStore();
        Product p = product(live, "Synthetic crate", "8.00", 10);
        Placed o = confirmedCod(live, p, 2);
        ok(cmd(live, o, "fulfillment/dispatch", Map.of()));
        assertThat(balance(live, p)).containsExactly(8, 0);
        assertThat(mine(live, o).get("mayRequestCancellation").asBoolean()).isFalse();
        Response refused = requestCancellation(live, o);
        assertThat(refused.status()).isEqualTo(409);
        assertThat(refused.code()).isEqualTo("CANCELLATION_NOT_ALLOWED_AFTER_HANDOVER");
        assertThat(count(o, "SELECT count(*) FROM cancellation_request WHERE order_id = :o")).isZero();
        assertThat(cmd(live, o, "missing-stock-cancellation", Map.of("lines", List.of(Map.of("lineId", lineIds(o).getFirst(),
                "missingQuantity", 1)), "note", "Lost")).status()).isEqualTo(409);
        assertThat(balance(live, p)).containsExactly(8, 0);
        assertThat(movements(o, "RESERVATION_RELEASE")).isZero();
    }

    // ================================================================ missing stock (FR-INV-023)

    @Test
    void missingStockCancellationReleasesOnceAndCorrectsOnHand() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic tray", "5.00", 6);
        Placed o = confirmedOnlinePickup(live, Map.of(p, 3));
        ok(verify(live, o, "15.00"));
        String line = lineIds(o).getFirst();
        Response tooMany = cmd(live, o, "missing-stock-cancellation", Map.of("lines", List.of(Map.of("lineId", line, "missingQuantity", 4)),
                "note", "Damaged in storage"));
        assertThat(tooMany.status()).isEqualTo(422);
        assertThat(tooMany.code()).isEqualTo("MISSING_QUANTITY_EXCEEDED");
        JsonNode cancelled = ok(cmd(live, o, "missing-stock-cancellation", Map.of("lines", List.of(Map.of("lineId", line, "missingQuantity", 2)),
                "note", "Damaged in storage")));
        assertThat(cancelled.get("endReason").asString()).isEqualTo("MISSING_STOCK");
        assertThat(cancelled.get("payment").get("status").asString()).isEqualTo("REFUND_PENDING");
        assertThat(balance(live, p)).containsExactly(4, 0);
        assertThat(movements(o, "RESERVATION_RELEASE")).isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM inventory_movement WHERE order_id = :o AND type = 'MISSING_STOCK_CORRECTION' AND on_hand_delta = -2"))
                .isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND reason = 'MISSING_STOCK' AND amount = 15.00"
                + " AND fault = 'SELLER'")).isEqualTo(1);
        assertThat(notices(o, "CANCELLED_MISSING_STOCK")).isEqualTo(1);
    }

    // ================================================================ (5) immutable policy snapshot

    @Test
    void returnEligibilityUsesTheOrdersPolicySnapshot() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic cup", "12.50", 10);
        Placed o = completedOnline(live, Map.of(p, 2), "25.00");
        String policyAtOrder = column(o, "policy_version_id");

        // The store narrows its preference after the order: the order keeps "Returns within 7 days".
        assertThat(live.shop().seller().client().send(org.springframework.http.HttpMethod.POST, live.shop().base() + "/policies",
                Map.of("returnPreference", "STANDARD_ONLY"), idem()).status()).isEqualTo(200);
        JsonNode eligibility = mine(live, o).get("returnEligibility");
        assertThat(eligibility.get("eligible").asBoolean()).isTrue();
        assertThat(eligibility.get("reasonCodes").toString()).contains("CHANGED_MIND");
        Response r = customerPost(live, o, "return-requests", Map.of("kind", "RETURN", "reasonCode", "CHANGED_MIND",
                "items", List.of(Map.of("lineId", lineIds(o).getFirst(), "quantity", 1))));
        assertThat(r.status()).as(String.valueOf(r.body())).isEqualTo(201);
        assertThat(text(o, "SELECT return_preference || '|' || CAST(policy_version_id AS text) || '|' || basis FROM return_request WHERE order_id = :o"))
                .isEqualTo("RETURNS_7_DAYS|" + policyAtOrder + "|VOLUNTARY");

        // An order placed under the new version gets standard-rule reasons only.
        Placed later = completedOnline(live, Map.of(p, 1), "12.50");
        Response refused = customerPost(live, later, "return-requests", Map.of("kind", "RETURN", "reasonCode", "CHANGED_MIND",
                "items", List.of(Map.of("lineId", lineIds(later).getFirst(), "quantity", 1))));
        assertThat(refused.status()).isEqualTo(422);
        assertThat(refused.code()).isEqualTo("RETURN_NOT_ELIGIBLE");
        assertThat(customerPost(live, later, "return-requests", Map.of("kind", "RETURN", "reasonCode", "DEFECTIVE",
                "items", List.of(Map.of("lineId", lineIds(later).getFirst(), "quantity", 1)))).status()).isEqualTo(201);
    }

    // ================================================================ (6) exact Cambodia calendar boundary

    @Test
    void returnPeriodEndsAtTheStartOfTheEighthCambodiaDay() {
        // The deadline D: the next Phnom Penh midnight; completion on the Phnom Penh date 8 days before it.
        LocalDate today = clock.instant().atZone(PHNOM_PENH).toLocalDate();
        Instant deadline = today.plusDays(1).atStartOfDay(PHNOM_PENH).toInstant();
        Instant completedAt = today.minusDays(7).atTime(23, 30).atZone(PHNOM_PENH).toInstant();
        clock.set(deadline.minus(1, ChronoUnit.MICROS));

        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic bowl", "12.50", 10);
        Placed before = completedOnline(live, Map.of(p, 1), "12.50");
        Placed at = completedOnline(live, Map.of(p, 1), "12.50");
        for (Placed o : List.of(before, at)) {
            platform(() -> jdbc.sql("UPDATE customer_order SET completed_at = :c WHERE id = :o").param("c", Timestamp.from(completedAt))
                    .param("o", o.id()).update());
        }

        JsonNode open = mine(live, before).get("returnEligibility");
        assertThat(open.get("eligible").asBoolean()).isTrue();
        assertThat(Instant.parse(open.get("eligibleUntil").asString())).isEqualTo(deadline.minus(1, ChronoUnit.MICROS));
        Response last = customerPost(live, before, "return-requests", Map.of("kind", "RETURN", "reasonCode", "DEFECTIVE",
                "items", List.of(Map.of("lineId", lineIds(before).getFirst(), "quantity", 1))));
        assertThat(last.status()).as(String.valueOf(last.body())).isEqualTo(201);

        clock.set(deadline);
        assertThat(mine(live, at).get("returnEligibility").get("eligible").asBoolean()).isFalse();
        Response late = customerPost(live, at, "return-requests", Map.of("kind", "RETURN", "reasonCode", "DEFECTIVE",
                "items", List.of(Map.of("lineId", lineIds(at).getFirst(), "quantity", 1))));
        assertThat(late.status()).isEqualTo(409);
        assertThat(late.code()).isEqualTo("RETURN_NOT_ELIGIBLE");
        assertThat(count(at, "SELECT count(*) FROM return_request WHERE order_id = :o")).isZero();
    }

    // ================================================================ (7) quantities; (8)(9)(10) inspection and restock

    private Response returnRequest(Live live, Placed o, int qty) {
        return customerPost(live, o, "return-requests", Map.of("kind", "RETURN", "reasonCode", "DEFECTIVE",
                "items", List.of(Map.of("lineId", lineIds(o).getFirst(), "quantity", qty))));
    }

    private String returnId(Placed o) {
        return text(o, "SELECT CAST(id AS text) FROM return_request WHERE order_id = :o ORDER BY (status <> 'RESOLVED' AND status <> 'DECLINED') DESC, created_at DESC LIMIT 1");
    }

    /** Approve, receive {@code received}, inspect {@code sellable}/{@code notSellable}; returns the inspection response. */
    private Response approveReceiveInspect(Live live, Placed o, int received, int sellable, int notSellable) {
        String id = returnId(o);
        String line = lineIds(o).getFirst();
        ok(storeCmd(live, o, "return-requests/" + id + "/decision", Map.of("decision", "APPROVE")));
        ok(storeCmd(live, o, "return-requests/" + id + "/receipt", Map.of("items", List.of(Map.of("lineId", line, "receivedQuantity", received)))));
        return storeCmd(live, o, "return-requests/" + id + "/inspection", Map.of("items", List.of(Map.of("lineId", line,
                "sellableQuantity", sellable, "notSellableQuantity", notSellable))));
    }

    @Test
    void returnQuantitiesCannotExceedPurchasedOrRemainingUnits() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic plate", "4.00", 10);
        Placed o = completedOnline(live, Map.of(p, 3), "12.00");
        Response tooMany = returnRequest(live, o, 4);
        assertThat(tooMany.status()).isEqualTo(422);
        assertThat(tooMany.code()).isEqualTo("RETURN_QUANTITY_EXCEEDED");
        assertThat(returnRequest(live, o, 2).status()).isEqualTo(201);
        assertThat(returnRequest(live, o, 1).code()).isEqualTo("RETURN_REQUEST_EXISTS");
        ok(approveReceiveInspect(live, o, 2, 2, 0));
        ok(storeCmd(live, o, "return-requests/" + returnId(o) + "/resolution", Map.of()));
        Response over = returnRequest(live, o, 2);
        assertThat(over.status()).isEqualTo(422);
        assertThat(over.code()).isEqualTo("RETURN_QUANTITY_EXCEEDED");
        assertThat(returnRequest(live, o, 1).status()).isEqualTo(201);
    }

    @Test
    void sellableUnitsRestockOnceAndDamagedOrUnreceivedNever() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic pot", "5.00", 10);
        Placed o = completedOnline(live, Map.of(p, 3), "15.00");
        assertThat(balance(live, p)).containsExactly(7, 0);
        assertThat(returnRequest(live, o, 3).status()).isEqualTo(201);
        String id = returnId(o);
        String line = lineIds(o).getFirst();
        ok(storeCmd(live, o, "return-requests/" + id + "/decision", Map.of("decision", "APPROVE")));
        // Nothing restocks before inspection.
        ok(storeCmd(live, o, "return-requests/" + id + "/receipt", Map.of("items", List.of(Map.of("lineId", line, "receivedQuantity", 2)))));
        assertThat(balance(live, p)).containsExactly(7, 0);
        Response wrongSplit = storeCmd(live, o, "return-requests/" + id + "/inspection", Map.of("items", List.of(Map.of("lineId", line,
                "sellableQuantity", 2, "notSellableQuantity", 1))));
        assertThat(wrongSplit.status()).isEqualTo(422);

        // (8)(9): 3 requested, 2 received (1 never arrived), 1 sellable and 1 damaged → exactly +1.
        ok(storeCmd(live, o, "return-requests/" + id + "/inspection", Map.of("items", List.of(Map.of("lineId", line, "sellableQuantity", 1,
                "notSellableQuantity", 1)))));
        assertThat(balance(live, p)).containsExactly(8, 0);
        assertThat(count(o, "SELECT count(*) FROM inventory_movement WHERE order_id = :o AND type = 'SELLABLE_RETURN' AND on_hand_delta = 1"))
                .isEqualTo(1);

        // (10): a repeated inspection (new idempotency key) is refused and cannot restock twice.
        Response again = storeCmd(live, o, "return-requests/" + id + "/inspection", Map.of("items", List.of(Map.of("lineId", line,
                "sellableQuantity", 1, "notSellableQuantity", 1))));
        assertThat(again.status()).isEqualTo(409);
        assertThat(balance(live, p)).containsExactly(8, 0);
        assertThat(movements(o, "SELLABLE_RETURN")).isEqualTo(1);
        // The database also refuses a second sellable-return movement for the same return line.
        assertThatThrownBy(() -> ownerExecute("""
                INSERT INTO inventory_movement (id, store_id, variant_id, type, on_hand_delta, reserved_delta, on_hand_after, reserved_after,
                    actor_type, source_line_id)
                SELECT gen_random_uuid(), store_id, variant_id, 'SELLABLE_RETURN', 1, 0, 9, 0, 'SYSTEM', source_line_id
                  FROM inventory_movement WHERE order_id = '%s' AND type = 'SELLABLE_RETURN'
                """.formatted(o.orderId()))).isInstanceOf(Exception.class);

        // Undelivered goods: inspected once per line; the sellable unit restocks once.
        Placed cod = place(customer(), live, p, 2, "DELIVERY_BY_STORE", "CASH_ON_DELIVERY");
        ok(cmd(live, cod, "quotes", Map.of("deliveryFee", "1.00")));
        assertThat(cod.customer().post(live.store() + "/orders/" + cod.reference() + "/quote-acceptance", Map.of("quoteVersion", 1)).status())
                .isEqualTo(200);
        ok(cmd(live, cod, "fulfillment/dispatch", Map.of()));
        ok(cmd(live, cod, "fulfillment/delivery-failure", Map.of("reasonCode", "FAILED_DELIVERY")));
        JsonNode returned = ok(cmd(live, cod, "fulfillment/return-to-seller", Map.of("note", "Nobody home")));
        assertThat(actions(returned)).contains("RECORD_UNDELIVERED_INSPECTION");
        assertThat(balance(live, p)).containsExactly(6, 0);
        String codLine = lineIds(cod).getFirst();
        JsonNode inspected = ok(cmd(live, cod, "undelivered-goods-inspection", Map.of("items", List.of(Map.of("lineId", codLine,
                "sellableQuantity", 1, "notSellableQuantity", 1)))));
        assertThat(inspected.hasNonNull("inspectionPending")).isFalse();
        assertThat(balance(live, p)).containsExactly(7, 0);
        assertThat(cmd(live, cod, "undelivered-goods-inspection", Map.of("items", List.of(Map.of("lineId", codLine, "sellableQuantity", 2,
                "notSellableQuantity", 0)))).status()).isEqualTo(409);
        assertThat(balance(live, p)).containsExactly(7, 0);
    }

    @Test
    void paidReturnWithNothingReceivedResolvesWithoutAnObligation() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic jug", "6.00", 10);
        Placed o = completedOnline(live, Map.of(p, 1), "6.00");
        assertThat(returnRequest(live, o, 1).status()).isEqualTo(201);
        ok(approveReceiveInspect(live, o, 0, 0, 0));
        JsonNode resolved = ok(storeCmd(live, o, "return-requests/" + returnId(o) + "/resolution", Map.of()));
        assertThat(resolved.get("returnRequests").get(0).get("resolution").asString()).isEqualTo("NOTHING_RECEIVED");
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o")).isZero();
        assertThat(column(o, "payment_status")).isEqualTo("VERIFIED");
        assertThat(balance(live, p)).containsExactly(9, 0);
    }

    // ================================================================ PROMPT-017.1 §2.4: an exchange with no proposal resolves as a refund

    @Test
    void exchangeWithoutAProposalResolvesAsARefund() {
        Live live = orderableStore();
        onlineMethod(live);
        assertThat(live.shop().seller().client().send(org.springframework.http.HttpMethod.POST, live.shop().base() + "/policies",
                Map.of("returnPreference", "EXCHANGES_7_DAYS"), idem()).status()).isEqualTo(200);
        Product p = product(live, "Synthetic shirt", "9.00", 10);
        Placed o = completedOnline(live, Map.of(p, 1), "9.00");
        assertThat(customerPost(live, o, "return-requests", Map.of("kind", "RETURN", "reasonCode", "CHANGED_MIND",
                "items", List.of(Map.of("lineId", lineIds(o).getFirst(), "quantity", 1)))).code()).isEqualTo("RETURN_NOT_ELIGIBLE");
        assertThat(customerPost(live, o, "return-requests", Map.of("kind", "EXCHANGE", "reasonCode", "CHANGED_MIND",
                "items", List.of(Map.of("lineId", lineIds(o).getFirst(), "quantity", 1)))).status()).isEqualTo(201);
        ok(approveReceiveInspect(live, o, 1, 1, 0));
        // Changed in PROMPT-017.1 (EXCHANGE_SETTLEMENT_PENDING retired): with no open or accepted proposal the seller may resolve
        // the exchange as a refund of the received units' merchandise value (no delivery fee for an exchange).
        ok(storeCmd(live, o, "return-requests/" + returnId(o) + "/resolution", Map.of()));
        assertThat(text(o, "SELECT status || '|' || resolution FROM return_request WHERE order_id = :o")).isEqualTo("RESOLVED|REFUND");
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND reason = 'RETURN' AND amount = 9.00"
                + " AND delivery_fee_amount = 0")).isEqualTo(1);
    }

    @Test
    void anInspectedExchangeDoesNotBlockLaterReturns() {
        Live live = orderableStore();
        onlineMethod(live);
        assertThat(live.shop().seller().client().send(org.springframework.http.HttpMethod.POST, live.shop().base() + "/policies",
                Map.of("returnPreference", "EXCHANGES_7_DAYS"), idem()).status()).isEqualTo(200);
        Product p = product(live, "Synthetic scarf", "4.00", 10);
        Placed o = completedOnline(live, Map.of(p, 3), "12.00");
        String line = lineIds(o).getFirst();
        assertThat(customerPost(live, o, "return-requests", Map.of("kind", "EXCHANGE", "reasonCode", "CHANGED_MIND",
                "items", List.of(Map.of("lineId", line, "quantity", 1)))).status()).isEqualTo(201);
        // While the exchange is open, no other request.
        assertThat(customerPost(live, o, "return-requests", Map.of("kind", "RETURN", "reasonCode", "DEFECTIVE",
                "items", List.of(Map.of("lineId", line, "quantity", 1)))).code()).isEqualTo("RETURN_REQUEST_EXISTS");
        ok(approveReceiveInspect(live, o, 1, 1, 0));
        assertThat(text(o, "SELECT status FROM return_request WHERE order_id = :o")).isEqualTo("INSPECTED");

        // Inspected and waiting for exchange settlement: a defect return of the remaining units is accepted, but the exchanged
        // unit still counts as used.
        Response tooMany = customerPost(live, o, "return-requests", Map.of("kind", "RETURN", "reasonCode", "DEFECTIVE",
                "items", List.of(Map.of("lineId", line, "quantity", 3))));
        assertThat(tooMany.status()).isEqualTo(422);
        assertThat(tooMany.code()).isEqualTo("RETURN_QUANTITY_EXCEEDED");
        assertThat(customerPost(live, o, "return-requests", Map.of("kind", "RETURN", "reasonCode", "DEFECTIVE",
                "items", List.of(Map.of("lineId", line, "quantity", 2)))).status()).isEqualTo(201);
        assertThat(count(o, "SELECT count(*) FROM return_request WHERE order_id = :o")).isEqualTo(2);
    }

    // ================================================================ (28) OI-094 unpaid pickup; (29) exceptions block ready

    @Test
    void unpaidPickupCanBePreparedAndMadeReadyButNotCollected() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic fan", "12.50", 10);
        Placed o = confirmedOnlinePickup(live, Map.of(p, 1));
        assertThat(column(o, "payment_status")).isEqualTo("AWAITING_PAYMENT");
        ok(cmd(live, o, "fulfillment/preparation", Map.of()));
        JsonNode ready = ok(cmd(live, o, "fulfillment/ready-for-pickup", Map.of()));
        assertThat(actions(ready)).doesNotContain("RECORD_COLLECTION");
        Response collect = cmd(live, o, "fulfillment/collection", Map.of("pickupCode", pickupCode(live, o)));
        assertThat(collect.status()).isEqualTo(409);
        assertThat(collect.code()).isEqualTo("PAYMENT_NOT_VERIFIED");
        assertThat(column(o, "fulfillment_status")).isEqualTo("READY_FOR_PICKUP");
        assertThat(movements(o, "CUSTOMER_COLLECTION")).isZero();
    }

    @Test
    void unresolvedPaymentExceptionsBlockReadyForPickup() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic clock", "25.00", 10);
        Placed o = confirmedOnlinePickup(live, Map.of(p, 1));
        ok(cmd(live, o, "payment/mismatch", Map.of("kind", "CURRENCY", "amountReceived", "100000", "currencyReceived", "KHR", "note", "Riel")));
        JsonNode view = detail(live, o);
        assertThat(actions(view)).doesNotContain("MARK_READY_FOR_PICKUP", "START_PREPARING");
        Response ready = cmd(live, o, "fulfillment/ready-for-pickup", Map.of());
        assertThat(ready.status()).isEqualTo(409);
        assertThat(column(o, "fulfillment_status")).isEqualTo("NOT_STARTED");
    }
}
