package com.telecart.aftersales;

import com.telecart.ordering.ExchangeProposalJob;
import com.telecart.support.HttpClientSession.Response;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import tools.jackson.databind.JsonNode;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * PROMPT-017.1 proportional delivery-fee refunds (RD-V01; mandatory tests 1 to 6), late faulty-product claims (RD-V03; 20 to
 * 22) and review findings A and B (36, 37) on real PostgreSQL. Synthetic data only.
 */
class FeeClaimsAndFindingsIntegrationTest extends AftersalesTestSupport {

    @Autowired
    ExchangeProposalJob proposalJob;

    private static final String ESCALATIONS = "/api/v1/admin/payment-reconciliation-escalations";

    private JsonNode resolve(Live live, Placed o, String kind, String reason, int qty) {
        String id = inspected(live, o, kind, reason, qty);
        return ok(storeCmd(live, o, "return-requests/" + id + "/resolution", Map.of()));
    }

    private List<String> fees(Placed o) {
        return platform(() -> jdbc.sql("SELECT CAST(merchandise_amount AS text) || '+' || CAST(delivery_fee_amount AS text) FROM refund_obligation"
                + " WHERE order_id = :o AND reason = 'RETURN' ORDER BY created_at, amount").param("o", o.id()).query(String.class).list());
    }

    // ================================================================ (1) sequential partial returns never exceed F

    @Test
    void scenario01_sequentialPartialReturnsShareTheFeeAndNeverExceedIt() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic plate", "5.00", 10);
        Placed o = completedDelivery(live, Map.of(p, 4), "1.50", "21.50");
        resolve(live, o, "RETURN", "DEFECTIVE", 3);
        // 1.50 × 15/20 = 1.125 → 1.13 (HALF_UP); the last unit brings exactly the rest.
        resolve(live, o, "RETURN", "DEFECTIVE", 1);
        assertThat(fees(o)).containsExactlyInAnyOrder("15.00+1.13", "5.00+0.37");
        assertThat(text(o, "SELECT CAST(sum(delivery_fee_amount) AS text) FROM refund_obligation WHERE order_id = :o")).isEqualTo("1.50");
        assertThat(text(o, "SELECT CAST(sum(amount) AS text) FROM refund_obligation WHERE order_id = :o")).isEqualTo("21.50");
    }

    // ================================================================ (2) USD rounding with uneven unit values

    @Test
    void scenario02_usdRoundingIsHalfUpAndCumulative() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic spoon", "3.33", 10);
        Placed o = completedDelivery(live, Map.of(p, 3), "1.00", "10.99");
        resolve(live, o, "RETURN", "DEFECTIVE", 1);
        resolve(live, o, "RETURN", "DEFECTIVE", 1);
        resolve(live, o, "RETURN", "DEFECTIVE", 1);
        // 1.00 × 3.33/9.99 = 0.33; × 6.66/9.99 = 0.67 → 0.34; the rest 0.33.
        assertThat(fees(o)).containsExactlyInAnyOrder("3.33+0.33", "3.33+0.34", "3.33+0.33");
        assertThat(text(o, "SELECT CAST(sum(amount) AS text) FROM refund_obligation WHERE order_id = :o")).isEqualTo("10.99");
    }

    // ================================================================ (3) KHR rounding at scale 0

    @Test
    void scenario03_khrFeeSharesRoundToWholeRiel() {
        Live live = orderableStore("KHR");
        onlineMethod(live);
        Product p = product(live, "Synthetic broom", "10000", 10, "KHR");
        Placed o = completedDelivery(live, Map.of(p, 3), "4000", "34000");
        resolve(live, o, "RETURN", "DEFECTIVE", 1);
        resolve(live, o, "RETURN", "DEFECTIVE", 1);
        resolve(live, o, "RETURN", "DEFECTIVE", 1);
        // 4000 × 1/3 = 1333; × 2/3 = 2667 → 1334; the rest 1333.
        List<String> amounts = platform(() -> jdbc.sql("SELECT CAST(CAST(delivery_fee_amount AS numeric(12,0)) AS text) FROM refund_obligation"
                + " WHERE order_id = :o ORDER BY created_at, delivery_fee_amount").param("o", o.id()).query(String.class).list());
        assertThat(amounts).containsExactlyInAnyOrder("1333", "1334", "1333");
        assertThat(text(o, "SELECT CAST(CAST(sum(amount) AS numeric(12,0)) AS text) FROM refund_obligation WHERE order_id = :o"))
                .isEqualTo("34000");
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND delivery_fee_amount <> round(delivery_fee_amount, 0)"))
                .isZero();
    }

    // ================================================================ (4) zero-value merchandise

    @Test
    void scenario04_zeroValueMerchandiseGetsTheWholeFeeWithTheLastUnit() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic sample", "1.00", 10);
        Placed o = place(customer(), live, p, 2, "DELIVERY_BY_STORE", "BANK_TRANSFER");
        // Synthetic fixture: fully discounted merchandise (M = merchandise − discounts = 0) before the quote.
        ownerExecute("UPDATE order_line SET discount_amount = unit_price * quantity, line_total = 0 WHERE order_id = '" + o.orderId() + "'");
        ownerExecute("UPDATE customer_order SET discount_total = merchandise_total WHERE id = '" + o.orderId() + "'");
        ok(cmd(live, o, "quotes", Map.of("deliveryFee", "1.50")));
        assertThat(o.customer().post(live.store() + "/orders/" + o.reference() + "/quote-acceptance", Map.of("quoteVersion", 1)).status())
                .isEqualTo(200);
        ok(verify(live, o, "1.50"));
        ok(cmd(live, o, "fulfillment/dispatch", Map.of()));
        assertThat(ok(cmd(live, o, "fulfillment/delivery", Map.of())).get("status").asString()).isEqualTo("COMPLETED");
        resolve(live, o, "RETURN", "DEFECTIVE", 1);
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND delivery_fee_amount > 0")).isZero();
        resolve(live, o, "RETURN", "DEFECTIVE", 1);
        assertThat(text(o, "SELECT CAST(sum(delivery_fee_amount) AS text) FROM refund_obligation WHERE order_id = :o")).isEqualTo("1.50");
        assertThat(text(o, "SELECT CAST(sum(amount) AS text) FROM refund_obligation WHERE order_id = :o")).isEqualTo("1.50");
    }

    // ================================================================ (5) customer fault still gets the full share

    @Test
    void scenario05_customerFaultIsRecordedButNothingIsDeducted() {
        Live live = orderableStore();
        onlineMethod(live);
        policy(live, "RETURNS_7_DAYS");
        Product p = product(live, "Synthetic pillow", "5.00", 10);
        Placed o = completedDelivery(live, Map.of(p, 2), "1.50", "11.50");
        resolve(live, o, "RETURN", "CHANGED_MIND", 1);
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND fault = 'CUSTOMER' AND amount = 5.75"
                + " AND delivery_fee_amount = 0.75 AND delivery_fee_deduction = 0")).isEqualTo(1);
    }

    // ================================================================ (6) earlier settled obligations never change

    @Test
    void scenario06_earlierSettledObligationsAreNeverChangedAndExchangesCarryNoFee() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic blanket", "5.00", 10);
        Placed o = completedDelivery(live, Map.of(p, 2), "1.50", "11.50");
        resolve(live, o, "RETURN", "DEFECTIVE", 1);
        String first = refundId(o, "RETURN");
        ok(storeCmd(live, o, "refunds/" + first + "/progress", Map.of("action", "ACKNOWLEDGE")));
        ok(storeCmd(live, o, "refunds/" + first + "/progress", Map.of("action", "INITIATE")));
        ok(storeCmd(live, o, "refunds/" + first + "/completion", Map.of("amount", "5.75", "method", "CASH",
                "refundedOn", LocalDate.now(clock).toString())));
        resolve(live, o, "RETURN", "DEFECTIVE", 1);
        assertThat(text(o, "SELECT CAST(amount AS text) || '|' || CAST(refunded_amount AS text) || '|' || status FROM refund_obligation"
                + " WHERE id = '" + first + "'")).isEqualTo("5.75|5.75|COMPLETED");
        assertThat(fees(o)).containsExactlyInAnyOrder("5.00+0.75", "5.00+0.75");

        // An exchange resolved as a refund refunds no original delivery fee.
        Live ex = orderableStore();
        onlineMethod(ex);
        policy(ex, "EXCHANGES_7_DAYS");
        Product q = product(ex, "Synthetic quilt", "5.00", 10);
        Placed e = completedDelivery(ex, Map.of(q, 2), "1.50", "11.50");
        resolve(ex, e, "EXCHANGE", "CHANGED_MIND", 2);
        assertThat(count(e, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND amount = 10.00 AND delivery_fee_amount = 0"))
                .isEqualTo(1);
    }

    // ================================================================ (20) late faulty-product claims: timing and reasons

    @Test
    void scenario20_faultClaimsOnlyAfterTheReturnPeriodWithFaultReasonsAndANote() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic fan", "20.00", 10);
        Placed o = completedOnline(live, Map.of(p, 1), "20.00");
        String line = lineIds(o).getFirst();
        Map<String, Object> claim = new HashMap<>(Map.of("kind", "FAULT_CLAIM", "reasonCode", "DEFECTIVE", "note", "Motor stopped",
                "items", List.of(Map.of("lineId", line, "quantity", 1))));
        JsonNode early = mine(live, o).get("returnEligibility");
        assertThat(early.get("faultClaim").get("available").asBoolean()).isFalse();
        Response tooEarly = customerPost(live, o, "return-requests", claim);
        assertThat(tooEarly.status()).isEqualTo(422);
        assertThat(tooEarly.body().toString()).contains("USE_RETURN");

        completedDaysAgo(o, 9);
        JsonNode late = mine(live, o).get("returnEligibility");
        assertThat(late.get("eligible").asBoolean()).isFalse();
        assertThat(late.get("faultClaim").get("available").asBoolean()).isTrue();
        List<String> reasons = new ArrayList<>();
        late.get("faultClaim").get("reasonCodes").forEach(r -> reasons.add(r.asString()));
        assertThat(reasons).containsExactlyInAnyOrder("DEFECTIVE", "WRONG_ITEM", "NOT_AS_DESCRIBED", "MISSING_PARTS");
        // An ordinary return is no longer possible; a change of mind is never a fault claim; the note is required.
        assertThat(customerPost(live, o, "return-requests", Map.of("kind", "RETURN", "reasonCode", "DEFECTIVE",
                "items", List.of(Map.of("lineId", line, "quantity", 1)))).code()).isEqualTo("RETURN_NOT_ELIGIBLE");
        Map<String, Object> mind = new HashMap<>(claim);
        mind.put("reasonCode", "CHANGED_MIND");
        assertThat(customerPost(live, o, "return-requests", mind).status()).isEqualTo(422);
        Map<String, Object> noNote = new HashMap<>(claim);
        noNote.remove("note");
        assertThat(customerPost(live, o, "return-requests", noNote).status()).isEqualTo(422);
        assertThat(count(o, "SELECT count(*) FROM return_request WHERE order_id = :o")).isZero();

        Response ok = customerPost(live, o, "return-requests", claim);
        assertThat(ok.status()).as(String.valueOf(ok.body())).isEqualTo(201);
        assertThat(text(o, "SELECT kind || '|' || basis || '|' || status || '|' || COALESCE(CAST(eligible_until AS text), 'none')"
                + " FROM return_request WHERE order_id = :o")).isEqualTo("FAULT_CLAIM|STANDARD_RULES|REQUESTED|none");
        assertThat(count(o, "SELECT count(*) FROM outbox_event WHERE aggregate_id = :o AND event_type = 'ordering.return.requested'")).isEqualTo(1);
    }

    // ================================================================ (21) a declined claim always reaches an administrator

    @Test
    void scenario21_aSellerDeclineOpensAnAdministratorCaseThatChangesNoMoney() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic heater", "30.00", 10);
        Placed o = completedOnline(live, Map.of(p, 1), "30.00");
        completedDaysAgo(o, 20);
        assertThat(customerPost(live, o, "return-requests", Map.of("kind", "FAULT_CLAIM", "reasonCode", "MISSING_PARTS", "note", "No power cable",
                "items", List.of(Map.of("lineId", lineIds(o).getFirst(), "quantity", 1)))).status()).isEqualTo(201);
        String id = openReturn(o);
        assertThat(storeCmd(live, o, "return-requests/" + id + "/decision", Map.of("decision", "DECLINE")).status()).isEqualTo(422);
        ok(storeCmd(live, o, "return-requests/" + id + "/decision", Map.of("decision", "DECLINE", "note", "Cable was in the box")));
        assertThat(text(o, "SELECT status FROM return_request WHERE order_id = :o")).isEqualTo("DECLINED");
        assertThat(count(o, "SELECT count(*) FROM order_escalation WHERE order_id = :o AND kind = 'FAULT_CLAIM_DECLINED'"
                + " AND reason_code = 'SELLER_DECLINED' AND status = 'OPEN'")).isEqualTo(1);
        String caseId = text(o, "SELECT CAST(id AS text) FROM order_escalation WHERE order_id = :o AND kind = 'FAULT_CLAIM_DECLINED'");

        Admin admin = enrolledAdmin();
        JsonNode view = admin.client().get(ESCALATIONS + "/" + caseId).body();
        assertThat(view.get("returnRequest").get("kind").asString()).isEqualTo("FAULT_CLAIM");
        assertThat(view.get("returnRequest").get("status").asString()).isEqualTo("DECLINED");
        assertThat(actions(view)).contains("RESOLVE").doesNotContain("APPROVE_CORRECTION", "CLOSE_REFUND");
        admin.client().post("/api/v1/admin/auth/mfa-verification", Map.of("code", totp.codeAt(admin.secret(), clock.instant())));
        long v = view.get("version").asLong();
        Response wrong = admin.client().send(HttpMethod.POST, ESCALATIONS + "/" + caseId + "/actions", Map.of("expectedVersion", v,
                "action", "RESOLVE", "note", "Seller fixed it", "resolutionCode", "SELLER_RESOLVED"), idem());
        assertThat(wrong.code()).isEqualTo("ESCALATION_NOT_RESOLVABLE");
        JsonNode resolved = ok(admin.client().send(HttpMethod.POST, ESCALATIONS + "/" + caseId + "/actions", Map.of("expectedVersion", v,
                "action", "RESOLVE", "note", "Customer referred to consumer support", "resolutionCode", "REFERRED_TO_SUPPORT"), idem()));
        assertThat(resolved.get("status").asString()).isEqualTo("RESOLVED");
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o")).isZero();
        assertThat(balance(live, p)).containsExactly(9, 0);
    }

    // ================================================================ (22) approved claim follows the return flow; never automatic

    @Test
    void scenario22_anApprovedClaimIsRefundedLikeAReturnAndIsNeverApprovedAutomatically() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic toaster", "5.00", 10);
        Placed o = completedDelivery(live, Map.of(p, 2), "1.50", "11.50");
        completedDaysAgo(o, 30);
        assertThat(customerPost(live, o, "return-requests", Map.of("kind", "FAULT_CLAIM", "reasonCode", "DEFECTIVE", "note", "Burns bread",
                "items", List.of(Map.of("lineId", lineIds(o).getFirst(), "quantity", 1)))).status()).isEqualTo(201);
        proposalJob.run();
        assertThat(text(o, "SELECT status FROM return_request WHERE order_id = :o")).isEqualTo("REQUESTED");
        assertThat(count(o, "SELECT count(*) FROM order_status_history WHERE order_id = :o AND dimension = 'RETURN' AND actor_type = 'SYSTEM'"))
                .isZero();
        String id = openReturn(o);
        String line = lineIds(o).getFirst();
        ok(storeCmd(live, o, "return-requests/" + id + "/decision", Map.of("decision", "APPROVE")));
        ok(storeCmd(live, o, "return-requests/" + id + "/receipt", Map.of("items", List.of(Map.of("lineId", line, "receivedQuantity", 1)))));
        ok(storeCmd(live, o, "return-requests/" + id + "/inspection", Map.of("items", List.of(Map.of("lineId", line, "sellableQuantity", 0,
                "notSellableQuantity", 1)))));
        ok(storeCmd(live, o, "return-requests/" + id + "/resolution", Map.of()));
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND reason = 'RETURN' AND amount = 5.75"
                + " AND delivery_fee_amount = 0.75 AND fault = 'SELLER'")).isEqualTo(1);
        assertThat(text(o, "SELECT status || '|' || resolution FROM return_request WHERE order_id = :o")).isEqualTo("RESOLVED|REFUND");
    }

    // ================================================================ (36) finding A: missing-stock feedback

    @Test
    void scenario36_missingStockCancellationRecordsRequestedAndAppliedUnits() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic jar", "5.00", 6);
        Placed o = confirmedOnlinePickup(live, Map.of(p, 3));
        String line = lineIds(o).getFirst();
        JsonNode cancelled = ok(cmd(live, o, "missing-stock-cancellation", Map.of("lines", List.of(Map.of("lineId", line, "missingQuantity", 2)),
                "note", "Broken jars")));
        JsonNode result = cancelled.get("missingStockCorrections").get(0);
        assertThat(result.get("lineId").asString()).isEqualTo(line);
        assertThat(result.get("requestedQuantity").asInt()).isEqualTo(2);
        assertThat(result.get("appliedQuantity").asInt()).isEqualTo(2);
        assertThat(result.get("unappliedQuantity").asInt()).isZero();
        assertThat(result.has("reason")).isFalse();
        assertThat(count(o, "SELECT count(*) FROM missing_stock_correction WHERE order_id = :o AND requested_quantity = 2 AND applied_quantity = 2"))
                .isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM audit_event WHERE action = 'order.cancelled_missing_stock' AND target_id = CAST(:o AS text)"
                + " AND details ->> 'requestedUnits' = '2' AND details ->> 'appliedUnits' = '2' AND details ->> 'unappliedUnits' = '0'"))
                .isEqualTo(1);
        assertThat(balance(live, p)).containsExactly(4, 0);
    }

    // ================================================================ (37) finding B: cash excess owed

    @Test
    void scenario37_cashExcessOwedIsShownNextToTheCashReceived() {
        Live live = orderableStore();
        Product p = product(live, "Synthetic hoe", "9.00", 10);
        Placed o = place(customer(), live, p, 1, "DELIVERY_BY_STORE", "CASH_ON_DELIVERY");
        ok(cmd(live, o, "quotes", Map.of("deliveryFee", "1.00")));
        assertThat(o.customer().post(live.store() + "/orders/" + o.reference() + "/quote-acceptance", Map.of("quoteVersion", 1)).status())
                .isEqualTo(200);
        ok(cmd(live, o, "fulfillment/dispatch", Map.of()));
        ok(cmd(live, o, "fulfillment/delivery", Map.of()));
        ok(cmd(live, o, "payment/cash-collection", Map.of("amountReceived", "11.50")));
        assertThat(detail(live, o).get("payment").has("cashExcessOwed")).isFalse();
        JsonNode owed = ok(cmd(live, o, "payment/cash-adjustments", Map.of("kind", "EXCESS_OWED", "amount", "1.50")));
        assertThat(owed.get("payment").get("cashExcessOwed").get("amount").asString()).isEqualTo("1.50");
        assertThat(owed.get("payment").get("status").asString()).isEqualTo("CASH_COLLECTED");
        assertThat(mine(live, o).get("payment").get("cashExcessOwed").get("amount").asString()).isEqualTo("1.50");
    }
}
