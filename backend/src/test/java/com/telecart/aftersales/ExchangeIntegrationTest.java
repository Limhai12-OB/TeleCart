package com.telecart.aftersales;

import com.telecart.ordering.ExchangeProposalJob;
import com.telecart.ordering.PaymentDeadlines;
import com.telecart.support.HttpClientSession.Response;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import tools.jackson.databind.JsonNode;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * PROMPT-017.1 exchanges with linked replacement orders (RD-V02, RD-V04, RD-V05) on real PostgreSQL: mandatory tests 7 to 19
 * plus the 2-hour proposal window and its single reminder. Synthetic stores, products and customers only.
 */
class ExchangeIntegrationTest extends AftersalesTestSupport {

    @Autowired
    ExchangeProposalJob proposalJob;

    @Autowired
    PaymentDeadlines deadlines;

    private Live exchangeStore() {
        Live live = orderableStore();
        onlineMethod(live);
        policy(live, "EXCHANGES_7_DAYS");
        return live;
    }

    private int notices(Placed o, String notice) {
        return count(o, "SELECT count(*) FROM outbox_event WHERE aggregate_id = :o AND event_type = 'ordering.customer_notice'"
                + " AND payload ->> 'notice' = '" + notice + "'");
    }

    private int events(Placed o, String type) {
        return count(o, "SELECT count(*) FROM outbox_event WHERE aggregate_id = :o AND event_type = '" + type + "'");
    }

    private static JsonNode request(JsonNode order) {
        return order.get("returnRequests").get(0);
    }

    // ================================================================ (7)(11) one linked replacement; equal value

    @Test
    void scenario07and11_acceptanceCreatesOneLinkedReplacementAndLeavesTheOriginalUnchanged() {
        Live live = exchangeStore();
        Product a = product(live, "Synthetic shirt S", "10.00", 10);
        Product b = product(live, "Synthetic shirt M", "10.00", 5);
        Placed o = completedOnline(live, Map.of(a, 1), "10.00");
        String rid = inspected(live, o, "EXCHANGE", "CHANGED_MIND", 1);
        assertThat(actions(request(detail(live, o)))).containsExactlyInAnyOrder("RESOLVE", "PROPOSE_EXCHANGE");

        Response proposed = propose(live, o, rid, Map.of(b, 1), "PICKUP", null);
        assertThat(proposed.status()).as(String.valueOf(proposed.body())).isEqualTo(201);
        JsonNode proposal = request(proposed.body()).get("proposals").get(0);
        assertThat(proposal.get("status").asString()).isEqualTo("OPEN");
        assertThat(proposal.get("creditValue").get("amount").asString()).isEqualTo("10.00");
        assertThat(proposal.get("replacementValue").get("amount").asString()).isEqualTo("10.00");
        assertThat(proposal.get("additionalPayment").get("amount").asString()).isEqualTo("0.00");
        assertThat(proposal.get("refundDifference").get("amount").asString()).isEqualTo("0.00");
        assertThat(proposal.get("items").get(0).get("available").asInt()).isEqualTo(5);
        assertThat(actions(request(proposed.body()))).isEmpty();
        // Nothing is reserved by a proposal; one open proposal at a time.
        assertThat(balance(live, b)).containsExactly(5, 0);
        assertThat(propose(live, o, rid, Map.of(b, 1), "PICKUP", null).code()).isEqualTo("EXCHANGE_IN_PROGRESS");
        assertThat(notices(o, "EXCHANGE_PROPOSED")).isEqualTo(1);

        JsonNode customerView = request(mine(live, o)).get("proposals").get(0);
        assertThat(actions(customerView)).containsExactly("ACCEPT", "DECLINE");
        assertThat(customerView.has("available")).isFalse();
        String pid = latestProposal(o);
        String totalsBefore = column(o, "merchandise_total || '|' || order_total || '|' || status");

        JsonNode accepted = ok(o.customer().send(HttpMethod.POST, acceptance(live, o, rid, pid), null, idem()));
        assertThat(request(accepted).get("replacementOrder").hasNonNull("orderReference")).isTrue();
        assertThat(accepted.get("replacementOrders").size()).isEqualTo(1);
        Placed repl = replacement(o);
        assertThat(column(repl, "order_kind || '|' || status || '|' || payment_status || '|' || order_total || '|' || exchange_credit"))
                .isEqualTo("REPLACEMENT|CONFIRMED|NOT_REQUIRED|0.00|10.00");
        assertThat(column(repl, "origin_order_id")).isEqualTo(o.orderId());
        assertThat(count(o, "SELECT count(*) FROM customer_order WHERE origin_order_id = :o")).isEqualTo(1);
        // The original order never changes; equal value creates no obligation.
        assertThat(column(o, "merchandise_total || '|' || order_total || '|' || status")).isEqualTo(totalsBefore);
        assertThat(count(o, "SELECT count(*) FROM order_line WHERE order_id = :o")).isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o")).isZero();
        assertThat(balance(live, b)).containsExactly(5, 1);
        assertThat(text(o, "SELECT status FROM exchange_proposal WHERE order_id = :o")).isEqualTo("ACCEPTED");
        assertThat(events(o, "ordering.exchange.accepted")).isEqualTo(1);

        // Views and lists identify the replacement and its origin.
        JsonNode sellerRepl = detail(live, repl);
        assertThat(sellerRepl.get("orderKind").asString()).isEqualTo("REPLACEMENT");
        assertThat(sellerRepl.get("originOrderReference").asString()).isEqualTo(o.reference());
        assertThat(sellerRepl.get("originOrderId").asString()).isEqualTo(o.orderId());
        assertThat(sellerRepl.get("exchangeCredit").get("amount").asString()).isEqualTo("10.00");
        assertThat(sellerRepl.get("payment").get("status").asString()).isEqualTo("NOT_REQUIRED");
        boolean listed = false;
        for (JsonNode item : live.shop().seller().client().get(live.orders()).body().get("items")) {
            if (item.get("reference").asString().equals(repl.reference())) {
                listed = "REPLACEMENT".equals(item.get("orderKind").asString()) && o.reference().equals(item.get("originOrderReference").asString());
            }
        }
        assertThat(listed).isTrue();
        JsonNode mineRepl = mine(live, repl);
        assertThat(mineRepl.get("orderKind").asString()).isEqualTo("REPLACEMENT");
        assertThat(mineRepl.get("returnEligibility").get("eligible").asBoolean()).isFalse();
        assertThat(mineRepl.get("returnEligibility").get("notEligibleReason").asString()).isEqualTo("REPLACEMENT_ORDER");
        // No cancellation requests and no returns of a replacement order.
        assertThat(customerPost(live, repl, "cancellation-requests", Map.of("reasonCode", "CHANGED_MIND")).status()).isNotEqualTo(201);
        assertThat(customerPost(live, repl, "return-requests", Map.of("kind", "RETURN", "reasonCode", "DEFECTIVE",
                "items", List.of(Map.of("lineId", lineIds(repl).getFirst(), "quantity", 1)))).status()).isNotEqualTo(201);
    }

    // ================================================================ (8) concurrent acceptance for the last unit

    @Test
    void scenario08_concurrentAcceptanceOfTwoExchangesForTheLastUnitHasOneWinner() throws Exception {
        Live live = exchangeStore();
        Product a = product(live, "Synthetic cap", "8.00", 10);
        Product last = product(live, "Synthetic cap red", "8.00", 1);
        Placed first = completedOnline(live, Map.of(a, 1), "8.00");
        Placed second = completedOnline(live, Map.of(a, 1), "8.00");
        String r1 = inspected(live, first, "EXCHANGE", "CHANGED_MIND", 1);
        String r2 = inspected(live, second, "EXCHANGE", "CHANGED_MIND", 1);
        assertThat(propose(live, first, r1, Map.of(last, 1), "PICKUP", null).status()).isEqualTo(201);
        assertThat(propose(live, second, r2, Map.of(last, 1), "PICKUP", null).status()).isEqualTo(201);
        String p1 = latestProposal(first);
        String p2 = latestProposal(second);

        List<Response> raced = concurrently(List.<Callable<Response>>of(() -> accept(live, first, r1, p1, null),
                () -> accept(live, second, r2, p2, null)));
        assertThat(raced.stream().filter(r -> r.status() == 200).count()).as(raced.get(0).body() + " / " + raced.get(1).body()).isEqualTo(1);
        Response loser = raced.stream().filter(r -> r.status() != 200).findFirst().orElseThrow();
        assertThat(loser.status()).isEqualTo(409);
        assertThat(loser.code()).isEqualTo("REPLACEMENT_UNAVAILABLE");
        assertThat(balance(live, last)).containsExactly(1, 1);
        assertThat(platform(() -> jdbc.sql("SELECT count(*) FROM customer_order WHERE origin_order_id IN (:a, :b)")
                .param("a", first.id()).param("b", second.id()).query(Integer.class).single())).isEqualTo(1);
        // The losing proposal stays open: nothing changed for that claim.
        assertThat(platform(() -> jdbc.sql("SELECT count(*) FROM exchange_proposal WHERE order_id IN (:a, :b) AND status = 'OPEN'")
                .param("a", first.id()).param("b", second.id()).query(Integer.class).single())).isEqualTo(1);
    }

    // ================================================================ (9) duplicate acceptance

    @Test
    void scenario09_duplicateAcceptanceWithTheSameOrDifferentKeysReservesOnce() throws Exception {
        Live live = exchangeStore();
        Product a = product(live, "Synthetic belt", "6.00", 10);
        Product b = product(live, "Synthetic belt black", "6.00", 4);
        Placed o = completedOnline(live, Map.of(a, 1), "6.00");
        String rid = inspected(live, o, "EXCHANGE", "CHANGED_MIND", 1);
        assertThat(propose(live, o, rid, Map.of(b, 1), "PICKUP", null).status()).isEqualTo(201);
        String pid = latestProposal(o);
        String path = acceptance(live, o, rid, pid);
        Map<String, String> key = idem();

        List<Response> raced = concurrently(List.<Callable<Response>>of(
                () -> o.customer().send(HttpMethod.POST, path, Map.of(), key),
                () -> o.customer().send(HttpMethod.POST, path, Map.of(), key),
                () -> o.customer().send(HttpMethod.POST, path, Map.of(), idem())));
        assertThat(raced).allSatisfy(r -> assertThat(r.status()).as(String.valueOf(r.body())).isIn(200, 409));
        assertThat(raced.stream().filter(r -> r.status() == 200).count()).isGreaterThanOrEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM customer_order WHERE origin_order_id = :o")).isEqualTo(1);
        assertThat(balance(live, b)).containsExactly(4, 1);
        Placed repl = replacement(o);
        assertThat(movements(repl, "ORDER_RESERVATION")).isEqualTo(1);

        // Later retries: the shared key replays its stored answer when it won (a refused key is released and is refused again);
        // a new key is refused; nothing is reserved again.
        boolean keyWon = raced.get(0).status() == 200 || raced.get(1).status() == 200;
        Response replay = o.customer().send(HttpMethod.POST, path, Map.of(), key);
        if (keyWon) {
            assertThat(replay.status()).isEqualTo(200);
            assertThat(replay.body().get("replacementOrders").get(0).get("orderReference").asString()).isEqualTo(repl.reference());
        } else {
            assertThat(replay.code()).isEqualTo("PROPOSAL_NOT_OPEN");
        }
        Response fresh = o.customer().send(HttpMethod.POST, path, Map.of(), idem());
        assertThat(fresh.status()).isEqualTo(409);
        assertThat(fresh.code()).isEqualTo("PROPOSAL_NOT_OPEN");
        assertThat(balance(live, b)).containsExactly(4, 1);
        assertThat(movements(repl, "ORDER_RESERVATION")).isEqualTo(1);
    }

    // ================================================================ (10) unavailable replacement leaves the claim intact

    @Test
    void scenario10_unavailableReplacementLeavesTheClaimAndProposalIntact() {
        Live live = exchangeStore();
        Product a = product(live, "Synthetic sock", "3.00", 10);
        Product b = product(live, "Synthetic sock blue", "3.00", 1);
        Placed o = completedOnline(live, Map.of(a, 1), "3.00");
        String rid = inspected(live, o, "EXCHANGE", "CHANGED_MIND", 1);
        assertThat(propose(live, o, rid, Map.of(b, 1), "PICKUP", null).status()).isEqualTo(201);
        String pid = latestProposal(o);
        // Another customer's order reserves the last unit after the proposal.
        place(customer(), live, b, 1, "PICKUP", "BANK_TRANSFER");
        assertThat(balance(live, b)).containsExactly(1, 1);

        Response refused = accept(live, o, rid, pid, null);
        assertThat(refused.status()).isEqualTo(409);
        assertThat(refused.code()).isEqualTo("REPLACEMENT_UNAVAILABLE");
        assertThat(text(o, "SELECT status FROM exchange_proposal WHERE order_id = :o")).isEqualTo("OPEN");
        assertThat(text(o, "SELECT status FROM return_request WHERE order_id = :o")).isEqualTo("INSPECTED");
        assertThat(count(o, "SELECT count(*) FROM customer_order WHERE origin_order_id = :o")).isZero();
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o")).isZero();
        assertThat(balance(live, b)).containsExactly(1, 1);
        // A proposal for an unavailable item is refused early.
        Response early = storeCmd(live, o, "return-requests/" + rid + "/proposals", Map.of("items", List.of(Map.of("skuId", b.sku(), "quantity", 1)),
                "fulfillmentMethod", "PICKUP"));
        assertThat(early.code()).isIn("REPLACEMENT_UNAVAILABLE", "EXCHANGE_IN_PROGRESS");
    }

    // ================================================================ (12)(18) higher value; handover only after payment

    @Test
    void scenario12and18_higherValueNeedsTheDifferencePaidBeforeHandover() {
        Live live = exchangeStore();
        Product a = product(live, "Synthetic kettle", "10.00", 10);
        Product b = product(live, "Synthetic kettle deluxe", "15.00", 3);
        Placed o = completedOnline(live, Map.of(a, 1), "10.00");
        String rid = inspected(live, o, "EXCHANGE", "CHANGED_MIND", 1);
        JsonNode proposal = request(ok201(propose(live, o, rid, Map.of(b, 1), "PICKUP", null))).get("proposals").get(0);
        assertThat(proposal.get("additionalPayment").get("amount").asString()).isEqualTo("5.00");
        assertThat(request(mine(live, o)).get("proposals").get(0).get("paymentMethods").toString()).contains("BANK_TRANSFER");
        String pid = latestProposal(o);

        Response noMethod = accept(live, o, rid, pid, null);
        assertThat(noMethod.status()).isEqualTo(422);
        ok(accept(live, o, rid, pid, "BANK_TRANSFER"));
        Placed repl = replacement(o);
        assertThat(column(repl, "payment_status || '|' || order_total || '|' || exchange_credit || '|' || merchandise_total"))
                .isEqualTo("AWAITING_PAYMENT|5.00|10.00|15.00");
        assertThat(column(repl, "payment_deadline")).isNotNull();
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o")).isZero();

        // (18) Handover is blocked until the difference is verified.
        ok(cmd(live, repl, "fulfillment/ready-for-pickup", Map.of()));
        Response blocked = cmd(live, repl, "fulfillment/collection", Map.of("pickupCode", pickupCode(live, repl)));
        assertThat(blocked.status()).isIn(409, 422);
        assertThat(balance(live, b)).containsExactly(3, 1);
        ok(verify(live, repl, "5.00"));
        JsonNode done = ok(cmd(live, repl, "fulfillment/collection", Map.of("pickupCode", pickupCode(live, repl))));
        assertThat(done.get("status").asString()).isEqualTo("COMPLETED");
        assertThat(balance(live, b)).containsExactly(2, 0);
        assertThat(text(o, "SELECT status || '|' || resolution FROM return_request WHERE order_id = :o")).isEqualTo("RESOLVED|EXCHANGED");
    }

    private static JsonNode ok201(Response r) {
        assertThat(r.status()).as(String.valueOf(r.body())).isEqualTo(201);
        return r.body();
    }

    // ================================================================ (13)(14) lower value; credit never refunded twice

    @Test
    void scenario13and14_lowerValueRefundsTheDifferenceAndTheCreditIsNeverRefundedTwice() {
        Live live = exchangeStore();
        Product a = product(live, "Synthetic jacket", "10.00", 10);
        Product b = product(live, "Synthetic vest", "6.00", 5);
        Placed o = completedOnline(live, Map.of(a, 1), "10.00");
        String rid = inspected(live, o, "EXCHANGE", "CHANGED_MIND", 1);
        assertThat(propose(live, o, rid, Map.of(b, 1), "PICKUP", null).status()).isEqualTo(201);
        ok(accept(live, o, rid, latestProposal(o), "BANK_TRANSFER"));
        Placed repl = replacement(o);
        assertThat(column(repl, "payment_status || '|' || order_total || '|' || exchange_credit")).isEqualTo("NOT_REQUIRED|0.00|6.00");
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND reason = 'EXCHANGE_DIFFERENCE' AND amount = 4.00"
                + " AND merchandise_amount = 4.00 AND delivery_fee_amount = 0 AND source_id = (SELECT id FROM exchange_proposal WHERE order_id = :o)"))
                .isEqualTo(1);
        assertThat(column(o, "payment_status")).isEqualTo("REFUND_PENDING");
        // While the replacement is live the exchange cannot be resolved as a refund.
        assertThat(storeCmd(live, o, "return-requests/" + rid + "/resolution", Map.of()).code()).isEqualTo("EXCHANGE_IN_PROGRESS");

        // (14) The replacement ends before handover: the proposal is cancelled, the reservation released once.
        ok(cmd(live, repl, "missing-stock-cancellation", Map.of("lines", List.of(Map.of("lineId", lineIds(repl).getFirst(), "missingQuantity", 1)),
                "note", "Damaged in storage")));
        assertThat(text(o, "SELECT status FROM exchange_proposal WHERE order_id = :o")).isEqualTo("CANCELLED");
        assertThat(movements(repl, "RESERVATION_RELEASE")).isEqualTo(1);
        assertThat(text(o, "SELECT status FROM return_request WHERE order_id = :o")).isEqualTo("INSPECTED");
        assertThat(actions(request(detail(live, o)))).contains("RESOLVE");
        // The refund resolution deducts the difference already owed: 10.00 − 4.00.
        ok(storeCmd(live, o, "return-requests/" + rid + "/resolution", Map.of()));
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND reason = 'RETURN' AND amount = 6.00")).isEqualTo(1);
        assertThat(text(o, "SELECT CAST(sum(amount) AS text) FROM refund_obligation WHERE order_id = :o")).isEqualTo("10.00");
    }

    // ================================================================ (15) overlapping claims; proposal validation

    @Test
    void scenario15_overlappingClaimsCannotExceedPurchasedAndProposalsAreValidated() {
        Live live = exchangeStore();
        Product a = product(live, "Synthetic glove", "4.00", 10);
        Product b = product(live, "Synthetic glove grey", "4.00", 10);
        Placed o = completedOnline(live, Map.of(a, 3), "12.00");
        String line = lineIds(o).getFirst();
        String rid = inspected(live, o, "EXCHANGE", "DEFECTIVE", 2);
        Response tooMany = customerPost(live, o, "return-requests", Map.of("kind", "RETURN", "reasonCode", "DEFECTIVE",
                "items", List.of(Map.of("lineId", line, "quantity", 2))));
        assertThat(tooMany.code()).isEqualTo("RETURN_QUANTITY_EXCEEDED");

        assertThat(propose(live, o, rid, Map.of(b, 3), "PICKUP", null).code()).isEqualTo("EXCHANGE_QUANTITY_EXCEEDED");
        // Standard-rule exchange (defect): the replacement delivery is free (RD-V05).
        Response fee = propose(live, o, rid, Map.of(b, 2), "PICKUP", "1.00");
        assertThat(fee.status()).isEqualTo(422);
        assertThat(fee.body().toString()).contains("deliveryFee");
        // The original was a pickup order: delivery is not offered for its replacement.
        assertThat(propose(live, o, rid, Map.of(b, 2), "DELIVERY_BY_STORE", null).status()).isEqualTo(422);
        assertThat(count(o, "SELECT count(*) FROM exchange_proposal WHERE order_id = :o")).isZero();
        assertThat(propose(live, o, rid, Map.of(b, 2), "PICKUP", null).status()).isEqualTo(201);
        assertThat(customerPost(live, o, "return-requests", Map.of("kind", "RETURN", "reasonCode", "DEFECTIVE",
                "items", List.of(Map.of("lineId", line, "quantity", 1)))).status()).isEqualTo(201);
    }

    // ================================================================ (16)(17) inspection restock once; replacement handover deducts once

    @Test
    void scenario16and17_inspectionRestocksOnceAndTheReplacementHandoverDeductsOnce() {
        Live live = exchangeStore();
        Product a = product(live, "Synthetic towel", "5.00", 10);
        Product b = product(live, "Synthetic towel green", "5.00", 10);
        Placed o = completedOnline(live, Map.of(a, 2), "10.00");
        assertThat(balance(live, a)).containsExactly(8, 0);
        String rid = inspected(live, o, "EXCHANGE", "CHANGED_MIND", 2);
        assertThat(balance(live, a)).containsExactly(10, 0);
        assertThat(movements(o, "SELLABLE_RETURN")).isEqualTo(1);
        assertThat(propose(live, o, rid, Map.of(b, 2), "PICKUP", null).status()).isEqualTo(201);
        ok(accept(live, o, rid, latestProposal(o), null));
        Placed repl = replacement(o);
        ok(cmd(live, repl, "fulfillment/ready-for-pickup", Map.of()));
        String code = pickupCode(live, repl);
        JsonNode done = ok(cmd(live, repl, "fulfillment/collection", Map.of("pickupCode", code)));
        assertThat(done.get("status").asString()).isEqualTo("COMPLETED");
        assertThat(balance(live, b)).containsExactly(8, 0);
        assertThat(movements(repl, "CUSTOMER_COLLECTION")).isEqualTo(1);
        assertThat(cmd(live, repl, "fulfillment/collection", Map.of("pickupCode", code)).status()).isIn(409, 422);
        assertThat(balance(live, b)).containsExactly(8, 0);
        // The original stock was restocked once only; completion resolves the exchange.
        assertThat(balance(live, a)).containsExactly(10, 0);
        assertThat(movements(o, "SELLABLE_RETURN")).isEqualTo(1);
        assertThat(text(o, "SELECT status || '|' || resolution FROM return_request WHERE order_id = :o")).isEqualTo("RESOLVED|EXCHANGED");
        assertThat(text(o, "SELECT status FROM exchange_proposal WHERE order_id = :o")).isEqualTo("COMPLETED");
        assertThat(notices(o, "RETURN_RESOLVED")).isEqualTo(1);
        assertThat(propose(live, o, rid, Map.of(b, 1), "PICKUP", null).status()).isEqualTo(409);
    }

    // ================================================================ (19) replacement end releases once

    @Test
    void scenario19_replacementPaymentExpiryReleasesTheReservationOnce() {
        Live live = exchangeStore();
        Product a = product(live, "Synthetic lamp", "10.00", 10);
        Product b = product(live, "Synthetic lamp large", "14.00", 2);
        Placed o = completedOnline(live, Map.of(a, 1), "10.00");
        String rid = inspected(live, o, "EXCHANGE", "CHANGED_MIND", 1);
        assertThat(propose(live, o, rid, Map.of(b, 1), "PICKUP", null).status()).isEqualTo(201);
        ok(accept(live, o, rid, latestProposal(o), "BANK_TRANSFER"));
        Placed repl = replacement(o);
        assertThat(balance(live, b)).containsExactly(2, 1);
        Instant now = clock.instant();
        platform(() -> jdbc.sql("UPDATE customer_order SET payment_deadline = :p, reconciliation_deadline = :r WHERE id = :o")
                .param("p", Timestamp.from(now.minus(Duration.ofHours(25)))).param("r", Timestamp.from(now.minusSeconds(60))).param("o", repl.id())
                .update());
        deadlines.processOne(live.shop().storeId(), repl.id());
        deadlines.processOne(live.shop().storeId(), repl.id());
        assertThat(column(repl, "status")).isNotEqualTo("CONFIRMED");
        assertThat(balance(live, b)).containsExactly(2, 0);
        assertThat(movements(repl, "RESERVATION_RELEASE")).isEqualTo(1);
        assertThat(text(o, "SELECT status FROM exchange_proposal WHERE order_id = :o")).isEqualTo("CANCELLED");
        assertThat(text(o, "SELECT status FROM return_request WHERE order_id = :o")).isEqualTo("INSPECTED");
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o")).isZero();
        // The seller may propose again (number 2).
        assertThat(propose(live, o, rid, Map.of(b, 1), "PICKUP", null).status()).isEqualTo(201);
        assertThat(count(o, "SELECT max(number) FROM exchange_proposal WHERE order_id = :o")).isEqualTo(2);
    }

    // ================================================================ RD-V04: 2-hour window, one reminder, decline

    @Test
    void proposalsExpireAfterTwoHoursWithOneReminderAndCanBeDeclined() {
        Live live = exchangeStore();
        Product a = product(live, "Synthetic mug", "4.00", 10);
        Product b = product(live, "Synthetic mug blue", "4.00", 10);
        Placed o = completedOnline(live, Map.of(a, 1), "4.00");
        String rid = inspected(live, o, "EXCHANGE", "CHANGED_MIND", 1);
        assertThat(propose(live, o, rid, Map.of(b, 1), "PICKUP", null).status()).isEqualTo(201);
        String pid = latestProposal(o);
        assertThat(text(o, "SELECT CAST(expires_at - issued_at AS text) || '|' || CAST(expires_at - remind_at AS text) FROM exchange_proposal"
                + " WHERE order_id = :o")).isEqualTo("02:00:00|00:30:00");

        // Reminder due: sent once however often the job runs.
        Instant now = clock.instant();
        platform(() -> jdbc.sql("""
                UPDATE exchange_proposal SET issued_at = :i, expires_at = :e, remind_at = :r WHERE id = CAST(:p AS uuid)
                """).param("i", Timestamp.from(now.minus(Duration.ofMinutes(91)))).param("e", Timestamp.from(now.plus(Duration.ofMinutes(29))))
                .param("r", Timestamp.from(now.minus(Duration.ofMinutes(1)))).param("p", pid).update());
        proposalJob.remindDue();
        proposalJob.remindDue();
        assertThat(notices(o, "EXCHANGE_EXPIRING")).isEqualTo(1);

        // Expired: the job lapses it once; acceptance is refused; nothing was reserved.
        platform(() -> jdbc.sql("""
                UPDATE exchange_proposal SET issued_at = :i, expires_at = :e, remind_at = :r WHERE id = CAST(:p AS uuid)
                """).param("i", Timestamp.from(now.minus(Duration.ofMinutes(121)))).param("e", Timestamp.from(now.minus(Duration.ofMinutes(1))))
                .param("r", Timestamp.from(now.minus(Duration.ofMinutes(31)))).param("p", pid).update());
        assertThat(accept(live, o, rid, pid, null).code()).isEqualTo("PROPOSAL_EXPIRED");
        proposalJob.expireDue();
        proposalJob.expireDue();
        assertThat(text(o, "SELECT status FROM exchange_proposal WHERE order_id = :o")).isEqualTo("EXPIRED");
        assertThat(count(o, "SELECT count(*) FROM audit_event WHERE action = 'order.exchange_expired' AND target_id = '" + pid + "'"))
                .isEqualTo(1);
        assertThat(accept(live, o, rid, pid, null).code()).isEqualTo("PROPOSAL_EXPIRED");
        assertThat(balance(live, b)).containsExactly(10, 0);

        // A new proposal, declined by the customer: no stock, no money; the seller can propose again or resolve.
        assertThat(propose(live, o, rid, Map.of(b, 1), "PICKUP", null).status()).isEqualTo(201);
        String second = latestProposal(o);
        JsonNode declined = ok(o.customer().send(HttpMethod.POST, live.store() + "/orders/" + o.reference() + "/return-requests/" + rid
                + "/proposals/" + second + "/decline", Map.of(), idem()));
        List<String> statuses = new ArrayList<>();
        request(declined).get("proposals").forEach(p -> statuses.add(p.get("status").asString()));
        assertThat(statuses).containsExactlyInAnyOrder("EXPIRED", "DECLINED");
        assertThat(events(o, "ordering.exchange.declined")).isEqualTo(1);
        assertThat(accept(live, o, rid, second, null).code()).isEqualTo("PROPOSAL_NOT_OPEN");
        assertThat(balance(live, b)).containsExactly(10, 0);
        assertThat(actions(request(detail(live, o)))).containsExactlyInAnyOrder("RESOLVE", "PROPOSE_EXCHANGE");
    }
}
