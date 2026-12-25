package com.telecart.aftersales;

import com.telecart.support.HttpClientSession.Response;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import tools.jackson.databind.JsonNode;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * PROMPT-017 refunds (SM-10; FR-RET-012 to FR-RET-014, RD-U03) and cash differences (OI-095) on real PostgreSQL. Mandatory
 * tests 11 to 17 and the refund notices of 30.
 */
class RefundsAndCashIntegrationTest extends AftersalesTestSupport {

    /** Online delivery order (fee 1.50), verified, dispatched and delivered: Completed. */
    private Placed completedDelivery(Live live, Product p, int qty, String total) {
        Placed o = place(customer(), live, p, qty, "DELIVERY_BY_STORE", "BANK_TRANSFER");
        ok(cmd(live, o, "quotes", Map.of("deliveryFee", "1.50")));
        assertThat(o.customer().post(live.store() + "/orders/" + o.reference() + "/quote-acceptance", Map.of("quoteVersion", 1)).status())
                .isEqualTo(200);
        ok(verify(live, o, total));
        ok(cmd(live, o, "fulfillment/dispatch", Map.of()));
        JsonNode done = ok(cmd(live, o, "fulfillment/delivery", Map.of()));
        assertThat(done.get("status").asString()).isEqualTo("COMPLETED");
        return o;
    }

    /** Cash on delivery (fee 1.00), dispatched and delivered; cash not yet recorded. */
    private Placed deliveredCod(Live live, Product p, int qty) {
        Placed o = place(customer(), live, p, qty, "DELIVERY_BY_STORE", "CASH_ON_DELIVERY");
        ok(cmd(live, o, "quotes", Map.of("deliveryFee", "1.00")));
        assertThat(o.customer().post(live.store() + "/orders/" + o.reference() + "/quote-acceptance", Map.of("quoteVersion", 1)).status())
                .isEqualTo(200);
        ok(cmd(live, o, "fulfillment/dispatch", Map.of()));
        ok(cmd(live, o, "fulfillment/delivery", Map.of()));
        return o;
    }

    /** A full return cycle of {@code qty} units of the first line, resolved; returns the resolved order view. */
    private JsonNode returnAndResolve(Live live, Placed o, String reason, int qty) {
        String line = lineIds(o).getFirst();
        Response r = customerPost(live, o, "return-requests", Map.of("kind", "RETURN", "reasonCode", reason,
                "items", List.of(Map.of("lineId", line, "quantity", qty))));
        assertThat(r.status()).as(String.valueOf(r.body())).isEqualTo(201);
        String id = text(o, "SELECT CAST(id AS text) FROM return_request WHERE order_id = :o ORDER BY (status <> 'RESOLVED' AND status <> 'DECLINED') DESC, created_at DESC LIMIT 1");
        ok(storeCmd(live, o, "return-requests/" + id + "/decision", Map.of("decision", "APPROVE")));
        ok(storeCmd(live, o, "return-requests/" + id + "/receipt", Map.of("items", List.of(Map.of("lineId", line, "receivedQuantity", qty)))));
        ok(storeCmd(live, o, "return-requests/" + id + "/inspection", Map.of("items", List.of(Map.of("lineId", line, "sellableQuantity", qty,
                "notSellableQuantity", 0)))));
        return ok(storeCmd(live, o, "return-requests/" + id + "/resolution", Map.of()));
    }

    /** The refund of the most recently resolved return. */
    private String latestRefund(Placed o) {
        return text(o, "SELECT CAST(refund_obligation_id AS text) FROM return_request WHERE order_id = :o AND status = 'RESOLVED'"
                + " ORDER BY resolved_at DESC, (SELECT f.amount FROM refund_obligation f WHERE f.id = refund_obligation_id) DESC LIMIT 1");
    }

    private Response complete(Live live, Placed o, String refundId, String amount) {
        return storeCmd(live, o, "refunds/" + refundId + "/completion", Map.of("amount", amount, "method", "BANK_TRANSFER",
                "refundedOn", LocalDate.now(clock).toString(), "reference", "SYN-RF-1"));
    }

    private int notices(Placed o, String notice) {
        return count(o, "SELECT count(*) FROM outbox_event WHERE aggregate_id = :o AND event_type = 'ordering.customer_notice'"
                + " AND payload ->> 'notice' = '" + notice + "'");
    }

    // ================================================================ (11) refunds never exceed the entitlement

    @Test
    void partialReturnsAddUpToTheEntitlementAndNeverMore() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic towel", "5.00", 10);
        Placed o = completedDelivery(live, p, 2, "11.50");

        JsonNode first = returnAndResolve(live, o, "DEFECTIVE", 1);
        assertThat(first.get("payment").get("status").asString()).isEqualTo("REFUND_PENDING");
        assertThat(first.get("status").asString()).isEqualTo("COMPLETED");
        // PROMPT-017.1 RD-V01 (changed from PROMPT-017's "no fee on a partial return"): the fee is refunded in proportion to the
        // merchandise value returned, cumulatively: 1.50 × 5/10 = 0.75 now, the remaining 0.75 with the last unit.
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND reason = 'RETURN' AND amount = 5.75"
                + " AND merchandise_amount = 5.00 AND delivery_fee_amount = 0.75 AND fault = 'SELLER'")).isEqualTo(1);
        returnAndResolve(live, o, "DEFECTIVE", 1);
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND reason = 'RETURN' AND amount = 5.75"
                + " AND merchandise_amount = 5.00 AND delivery_fee_amount = 0.75")).isEqualTo(2);
        assertThat(text(o, "SELECT CAST(sum(amount) AS text) FROM refund_obligation WHERE order_id = :o")).isEqualTo("11.50");
        // Nothing is left to return.
        Response more = customerPost(live, o, "return-requests", Map.of("kind", "RETURN", "reasonCode", "DEFECTIVE",
                "items", List.of(Map.of("lineId", lineIds(o).getFirst(), "quantity", 1))));
        assertThat(more.code()).isEqualTo("RETURN_QUANTITY_EXCEEDED");

        // Completion records exactly the obligation: more is refused, less is refused.
        String refund = latestRefund(o);
        ok(storeCmd(live, o, "refunds/" + refund + "/progress", Map.of("action", "INITIATE")));
        Response over = complete(live, o, refund, "11.50");
        assertThat(over.status()).isEqualTo(422);
        assertThat(over.code()).isEqualTo("REFUND_EXCEEDS_REFUNDABLE");
        Response under = complete(live, o, refund, "5.00");
        assertThat(under.status()).isEqualTo(422);
        assertThat(under.code()).isEqualTo("REFUND_AMOUNT_MISMATCH");
        assertThat(text(o, "SELECT status FROM refund_obligation WHERE id = '" + refund + "' AND order_id = :o")).isEqualTo("INITIATED");
        // The database refuses a recorded refund different from the obligation.
        ok(complete(live, o, refund, "5.75"));
        assertThatThrownBy(() -> ownerExecute("UPDATE refund_obligation SET refunded_amount = refunded_amount + 1 WHERE id = '" + refund + "'"))
                .isInstanceOf(Exception.class);
    }

    // ================================================================ (12) duplicate completion; payment settles

    @Test
    void duplicateRefundCompletionCannotIncreaseTheRefundedAmount() throws Exception {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic sheet", "5.00", 10);
        Placed o = completedDelivery(live, p, 2, "11.50");
        returnAndResolve(live, o, "DEFECTIVE", 1);
        String refund = latestRefund(o);
        assertThat(complete(live, o, refund, "5.75").code()).isEqualTo("INVALID_STATE_TRANSITION");
        ok(storeCmd(live, o, "refunds/" + refund + "/progress", Map.of("action", "ACKNOWLEDGE")));
        ok(storeCmd(live, o, "refunds/" + refund + "/progress", Map.of("action", "INITIATE")));
        assertThat(notices(o, "REFUND_RECORDED")).isZero();

        long v = version(live, o);
        String day = LocalDate.now(clock).toString();
        // PROMPT-017.1 RD-V01: the partial return includes its proportional fee share (5.00 + 0.75).
        Map<String, Object> body = Map.of("expectedVersion", v, "amount", "5.75", "method", "CASH", "refundedOn", day);
        List<Response> raced = concurrently(List.<Callable<Response>>of(
                () -> live.shop().seller().client().send(HttpMethod.POST, live.shop().base() + "/refunds/" + refund + "/completion", body, idem()),
                () -> live.shop().seller().client().send(HttpMethod.POST, live.shop().base() + "/refunds/" + refund + "/completion", body, idem())));
        assertThat(raced.stream().filter(r -> r.status() == 200).count()).as(raced.get(0).body() + " / " + raced.get(1).body()).isEqualTo(1);
        assertThat(raced.stream().filter(r -> r.status() == 409).count()).isEqualTo(1);
        assertThat(complete(live, o, refund, "5.75").status()).isEqualTo(409);
        assertThat(text(o, "SELECT CAST(refunded_amount AS text) || '|' || status FROM refund_obligation WHERE order_id = :o AND id = '" + refund + "'"))
                .isEqualTo("5.75|COMPLETED");
        assertThat(count(o, "SELECT count(*) FROM order_status_history WHERE order_id = :o AND dimension = 'REFUND' AND to_state = 'COMPLETED'"))
                .isEqualTo(1);
        assertThat(notices(o, "REFUND_RECORDED")).isEqualTo(1);
        // A partial return refunded: Partially refunded.
        assertThat(column(o, "payment_status")).isEqualTo("PARTIALLY_REFUNDED");

        // The same idempotency key replays the stored answer without recording anything again.
        returnAndResolve(live, o, "DEFECTIVE", 1);
        // Both partial returns now owe 5.75 (RD-V01) and share the test clock instant: pick the one not yet refunded.
        String second = text(o, "SELECT CAST(id AS text) FROM refund_obligation WHERE order_id = :o AND status = 'REQUIRED'");
        ok(storeCmd(live, o, "refunds/" + second + "/progress", Map.of("action", "INITIATE")));
        Map<String, String> key = idem();
        Map<String, Object> b2 = Map.of("expectedVersion", version(live, o), "amount", "5.75", "method", "KHQR", "refundedOn", day);
        Response once = live.shop().seller().client().send(HttpMethod.POST, live.shop().base() + "/refunds/" + second + "/completion", b2, key);
        Response replay = live.shop().seller().client().send(HttpMethod.POST, live.shop().base() + "/refunds/" + second + "/completion", b2, key);
        assertThat(once.status()).isEqualTo(200);
        assertThat(replay.status()).isEqualTo(200);
        assertThat(replay.body().get("version").asLong()).isEqualTo(once.body().get("version").asLong());
        assertThat(column(o, "payment_status")).isEqualTo("REFUNDED");
        assertThat(text(o, "SELECT CAST(sum(refunded_amount) AS text) FROM refund_obligation WHERE order_id = :o")).isEqualTo("11.50");

        // The customer confirms one refund and disputes the other; the seller resolves the dispute and its case closes.
        String first = refund;
        JsonNode refunds = o.customer().get(live.store() + "/orders/" + o.reference() + "/refunds").body();
        assertThat(refunds.get("items").size()).isEqualTo(2);
        assertThat(actions(refunds.get("items").get(0))).containsExactly("ACKNOWLEDGE_RECEIPT", "DISPUTE");
        assertThat(customerPost(live, o, "refunds/" + first + "/acknowledgement", Map.of()).status()).isEqualTo(200);
        assertThat(text(o, "SELECT status || '|' || closed_by_type FROM refund_obligation WHERE order_id = :o AND id = '" + first + "'"))
                .isEqualTo("CLOSED|CUSTOMER");
        assertThat(customerPost(live, o, "refunds/" + second + "/disputes", Map.of("reasonCode", "OTHER")).status()).isEqualTo(422);
        assertThat(customerPost(live, o, "refunds/" + second + "/disputes", Map.of("reasonCode", "NOT_RECEIVED")).status()).isEqualTo(200);
        assertThat(count(o, "SELECT count(*) FROM order_escalation WHERE order_id = :o AND kind = 'REFUND_DISPUTE' AND status = 'OPEN'"))
                .isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM outbox_event WHERE aggregate_id = :o AND event_type = 'ordering.refund.disputed'")).isEqualTo(1);
        assertThat(storeCmd(live, o, "refunds/" + second + "/dispute-resolution", Map.of()).status()).isEqualTo(422);
        ok(storeCmd(live, o, "refunds/" + second + "/dispute-resolution", Map.of("note", "Bank statement shared with the customer")));
        assertThat(count(o, "SELECT count(*) FROM order_escalation WHERE order_id = :o AND kind = 'REFUND_DISPUTE' AND status = 'RESOLVED'"
                + " AND resolution_code = 'SELLER_RESOLVED'")).isEqualTo(1);
        assertThat(text(o, "SELECT CAST(sum(refunded_amount) AS text) FROM refund_obligation WHERE order_id = :o")).isEqualTo("11.50");
    }

    // ================================================================ (13) delivery-fee deductions stay disabled

    @Test
    void deliveryFeeDeductionsStayDisabled() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic pillow", "5.00", 10);
        Placed o = completedDelivery(live, p, 2, "11.50");
        ownerExecute("UPDATE platform_setting SET value = '{\"value\": true}' WHERE key = 'refunds.delivery_fee_deductions_enabled'");
        try {
            returnAndResolve(live, o, "CHANGED_MIND", 2);
        } finally {
            ownerExecute("UPDATE platform_setting SET value = '{\"value\": false}' WHERE key = 'refunds.delivery_fee_deductions_enabled'");
        }
        // Customer fault (changed mind) with the flag on: the full fee is still refunded, the deduction stays zero.
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND reason = 'RETURN' AND amount = 11.50"
                + " AND delivery_fee_amount = 1.50 AND fault = 'CUSTOMER' AND delivery_fee_deduction = 0")).isEqualTo(1);
        assertThatThrownBy(() -> ownerExecute("UPDATE refund_obligation SET delivery_fee_deduction = 1.50 WHERE order_id = '" + o.orderId() + "'"))
                .isInstanceOf(Exception.class);
    }

    // ================================================================ (14)(15) shortfall blocks completion until collected

    @Test
    void cashShortfallBlocksCompletionUntilTheRestIsCollected() {
        Live live = orderableStore();
        Product p = product(live, "Synthetic broom", "8.00", 10);
        Placed o = deliveredCod(live, p, 1);
        JsonNode short_ = ok(cmd(live, o, "payment/cash-collection", Map.of("amountReceived", "8.00")));
        assertThat(short_.get("status").asString()).isEqualTo("CONFIRMED");
        assertThat(short_.get("payment").get("cashOutstanding").get("amount").asString()).isEqualTo("1.00");
        assertThat(actions(short_)).contains("RECORD_CASH_ADJUSTMENT");
        assertThat(column(o, "completed_at")).isNull();

        assertThat(cmd(live, o, "payment/cash-adjustments", Map.of("kind", "ADDITIONAL_COLLECTED", "amount", "2.00")).status()).isEqualTo(422);
        assertThat(cmd(live, o, "payment/cash-adjustments", Map.of("kind", "EXCESS_OWED")).status()).isEqualTo(409);
        assertThat(column(o, "completed_at")).isNull();
        JsonNode done = ok(cmd(live, o, "payment/cash-adjustments", Map.of("kind", "ADDITIONAL_COLLECTED", "amount", "1.00")));
        assertThat(done.get("status").asString()).isEqualTo("COMPLETED");
        assertThat(column(o, "cash_received")).isEqualTo("9.00");
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'CASH_ADDITIONAL_COLLECTED' AND amount_received = 1.00"))
                .isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM audit_event WHERE action = 'payment.cash_adjusted' AND target_id = CAST(:o AS text)")).isEqualTo(1);
    }

    // ================================================================ (16) overpayment needs a resolution

    @Test
    void overpaymentRequiresAnExcessResolution() {
        Live live = orderableStore();
        Product p = product(live, "Synthetic bucket", "8.00", 10);
        Placed o = deliveredCod(live, p, 1);
        JsonNode over = ok(cmd(live, o, "payment/cash-collection", Map.of("amountReceived", "10.00")));
        assertThat(over.get("status").asString()).isEqualTo("CONFIRMED");
        assertThat(over.get("payment").get("cashExcess").get("amount").asString()).isEqualTo("1.00");
        assertThat(cmd(live, o, "payment/cash-adjustments", Map.of("kind", "ADDITIONAL_COLLECTED", "amount", "1.00")).status()).isEqualTo(409);
        JsonNode partly = ok(cmd(live, o, "payment/cash-adjustments", Map.of("kind", "EXCESS_RETURNED", "amount", "0.40")));
        assertThat(partly.get("status").asString()).isEqualTo("CONFIRMED");
        assertThat(partly.get("payment").get("cashExcess").get("amount").asString()).isEqualTo("0.60");
        JsonNode owed = ok(cmd(live, o, "payment/cash-adjustments", Map.of("kind", "EXCESS_OWED")));
        assertThat(owed.get("status").asString()).isEqualTo("COMPLETED");
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND reason = 'CASH_EXCESS' AND amount = 0.60"
                + " AND status = 'REQUIRED'")).isEqualTo(1);
        assertThat(column(o, "payment_status")).isEqualTo("CASH_COLLECTED");

        // Returned in full: completion without an obligation.
        Placed full = deliveredCod(live, p, 1);
        ok(cmd(live, full, "payment/cash-collection", Map.of("amountReceived", "10.00")));
        assertThat(ok(cmd(live, full, "payment/cash-adjustments", Map.of("kind", "EXCESS_RETURNED", "amount", "1.00"))).get("status").asString())
                .isEqualTo("COMPLETED");
        assertThat(count(full, "SELECT count(*) FROM refund_obligation WHERE order_id = :o")).isZero();
    }

    // ================================================================ (17) correction keeps the original record

    @Test
    void correctionPreservesTheOriginalRecord() {
        Live live = orderableStore();
        Product p = product(live, "Synthetic mop", "8.00", 10);
        Placed o = deliveredCod(live, p, 1);
        ok(cmd(live, o, "payment/cash-collection", Map.of("amountReceived", "8.00", "note", "Counted 8")));
        assertThat(cmd(live, o, "payment/cash-adjustments", Map.of("kind", "CORRECTION", "amount", "9.00")).status()).isEqualTo(422);
        JsonNode corrected = ok(cmd(live, o, "payment/cash-adjustments", Map.of("kind", "CORRECTION", "amount", "9.00", "note", "Miscounted")));
        // PROMPT-017.1 RD-V07 (replaces the after-the-fact CORRECTION_REVIEW case): removing the shortfall is a proposal that an
        // administrator approves; nothing is applied and the order cannot complete meanwhile.
        assertThat(corrected.get("status").asString()).isEqualTo("CONFIRMED");
        assertThat(corrected.get("pendingCorrection").get("proposedAmount").get("amount").asString()).isEqualTo("9.00");
        assertThat(column(o, "cash_received")).isEqualTo("8.00");
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'CASH_COLLECTED' AND amount_received = 8.00"))
                .isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'CASH_CORRECTED'")).isZero();
        assertThat(count(o, "SELECT count(*) FROM financial_correction WHERE order_id = :o AND kind = 'CASH_AMOUNT' AND status = 'PENDING'"
                + " AND original_amount = 8.00 AND proposed_amount = 9.00")).isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM order_escalation WHERE order_id = :o AND kind = 'FINANCIAL_CORRECTION' AND status = 'OPEN'"
                + " AND correction_id IS NOT NULL")).isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM order_escalation WHERE order_id = :o AND reason_code = 'CORRECTION_REVIEW'")).isZero();
    }

    // ================================================================ review finding 2: corrections that erase a difference

    @Test
    void correctionsThatReduceADifferenceGoToAnAdministrator() {
        Live live = orderableStore();
        Product p = product(live, "Synthetic rake", "9.00", 10);
        // Total 10.00 (9.00 + 1.00 delivery); 11.00 received: 1.00 owed to the customer, then corrected to 10.00.
        Placed o = deliveredCod(live, p, 1);
        ok(cmd(live, o, "payment/cash-collection", Map.of("amountReceived", "11.00")));
        JsonNode corrected = ok(cmd(live, o, "payment/cash-adjustments", Map.of("kind", "CORRECTION", "amount", "10.00", "note", "Recounted")));
        // PROMPT-017.1 RD-V07: a proposal for an administrator, not applied.
        assertThat(corrected.get("status").asString()).isEqualTo("CONFIRMED");
        assertThat(column(o, "cash_received")).isEqualTo("11.00");
        assertThat(count(o, "SELECT count(*) FROM order_escalation WHERE order_id = :o AND kind = 'FINANCIAL_CORRECTION' AND status = 'OPEN'"))
                .isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'CASH_COLLECTED' AND amount_received = 11.00"))
                .isEqualTo(1);

        // A correction that increases the difference opens no case (the excess must still be resolved).
        Placed more = deliveredCod(live, p, 1);
        ok(cmd(live, more, "payment/cash-collection", Map.of("amountReceived", "11.00")));
        JsonNode larger = ok(cmd(live, more, "payment/cash-adjustments", Map.of("kind", "CORRECTION", "amount", "12.00", "note", "Recounted")));
        assertThat(larger.get("status").asString()).isEqualTo("CONFIRMED");
        assertThat(larger.get("payment").get("cashExcess").get("amount").asString()).isEqualTo("2.00");
        assertThat(count(more, "SELECT count(*) FROM order_escalation WHERE order_id = :o")).isZero();
    }
}
