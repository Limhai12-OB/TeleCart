package com.telecart.aftersales;

import com.telecart.ordering.OrderLockProbe;
import com.telecart.ordering.StockHoldExpiry;
import com.telecart.support.HttpClientSession.Response;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;
import org.springframework.http.HttpMethod;
import tools.jackson.databind.JsonNode;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Regression tests for the PROMPT-017.1 independent review findings 1 to 6 and 8, and the FAULT_CLAIM replacement completion,
 * on real PostgreSQL. Synthetic data only; far-future dates for calendar fixtures.
 */
class ReviewFindingsIntegrationTest extends AftersalesTestSupport {

    private static final String ESCALATIONS = "/api/v1/admin/payment-reconciliation-escalations";

    @Autowired
    StockHoldExpiry holds;

    @Autowired
    ApplicationContext context;

    @AfterEach
    void resetClock() {
        clock.reset();
    }

    // ================================================================ helpers

    private void stepUp(Admin admin) {
        admin.client().post("/api/v1/admin/auth/mfa-verification", Map.of("code", totp.codeAt(admin.secret(), clock.instant())));
    }

    private Response approve(Admin admin, Placed o) {
        String caseId = text(o, "SELECT CAST(id AS text) FROM order_escalation WHERE order_id = :o AND kind = 'FINANCIAL_CORRECTION'"
                + " AND status <> 'RESOLVED'");
        long v = admin.client().get(ESCALATIONS + "/" + caseId).body().get("version").asLong();
        return admin.client().send(HttpMethod.POST, ESCALATIONS + "/" + caseId + "/actions",
                Map.of("expectedVersion", v, "action", "APPROVE_CORRECTION", "note", "Checked"), idem());
    }

    private Placed codWithCash(Live live, Product p, String cash) {
        Placed o = place(customer(), live, p, 1, "DELIVERY_BY_STORE", "CASH_ON_DELIVERY");
        ok(cmd(live, o, "quotes", Map.of("deliveryFee", "1.00")));
        assertThat(o.customer().post(live.store() + "/orders/" + o.reference() + "/quote-acceptance", Map.of("quoteVersion", 1)).status())
                .isEqualTo(200);
        ok(cmd(live, o, "fulfillment/dispatch", Map.of()));
        ok(cmd(live, o, "fulfillment/delivery", Map.of()));
        ok(cmd(live, o, "payment/cash-collection", Map.of("amountReceived", cash)));
        return o;
    }

    private static Response adjust(Live live, Placed o, String kind, String amount, String note) {
        return note == null ? cmd(live, o, "payment/cash-adjustments", Map.of("kind", kind, "amount", amount))
                : cmd(live, o, "payment/cash-adjustments", Map.of("kind", kind, "amount", amount, "note", note));
    }

    private Placed paidCancelled(Live live, Product p, int qty, String total) {
        Placed o = confirmedOnlinePickup(live, Map.of(p, qty));
        ok(verify(live, o, total));
        assertThat(customerPost(live, o, "cancellation-requests", Map.of("reasonCode", "CHANGED_MIND")).status()).isEqualTo(201);
        String requestId = mine(live, o).get("cancellationRequest").get("requestId").asString();
        ok(storeCmd(live, o, "cancellation-requests/" + requestId + "/approval", Map.of()));
        return o;
    }

    // ================================================================ finding 1: corrections toward or across the total

    @Test
    void finding1_aCorrectionAcrossTheTotalNeedsApprovalSoNoMoneyVanishes() {
        Live live = orderableStore();
        Product p = product(live, "Synthetic pail", "9.00", 10);
        // Total 10.00; 11.00 received (1.00 owed to the customer); corrected across the total to 9.00.
        Placed excess = codWithCash(live, p, "11.00");
        JsonNode flipped = ok(adjust(live, excess, "CORRECTION", "9.00", "Recounted"));
        assertThat(flipped.get("status").asString()).isEqualTo("CONFIRMED");
        assertThat(column(excess, "cash_received")).isEqualTo("11.00");
        assertThat(count(excess, "SELECT count(*) FROM financial_correction WHERE order_id = :o AND status = 'PENDING'")).isEqualTo(1);
        Response additional = adjust(live, excess, "ADDITIONAL_COLLECTED", "1.00", null);
        assertThat(additional.code()).isEqualTo("CORRECTION_PENDING");
        assertThat(column(excess, "cash_received || '|' || status")).isEqualTo("11.00|CONFIRMED");

        // 9.00 received (1.00 short); corrected across the total to 11.00.
        Placed shortfall = codWithCash(live, p, "9.00");
        ok(adjust(live, shortfall, "CORRECTION", "11.00", "Recounted"));
        assertThat(column(shortfall, "cash_received")).isEqualTo("9.00");
        assertThat(adjust(live, shortfall, "EXCESS_RETURNED", "1.00", null).code()).isEqualTo("CORRECTION_PENDING");
        assertThat(column(shortfall, "cash_received || '|' || status")).isEqualTo("9.00|CONFIRMED");

        // Moving away from the total on the same side stays direct; an unchanged amount is refused.
        Placed away = codWithCash(live, p, "9.00");
        ok(adjust(live, away, "CORRECTION", "8.00", "Recounted"));
        assertThat(column(away, "cash_received")).isEqualTo("8.00");
        assertThat(count(away, "SELECT count(*) FROM financial_correction WHERE order_id = :o")).isZero();
        assertThat(adjust(live, away, "CORRECTION", "8.00", "Again").status()).isEqualTo(422);
    }

    // ================================================================ finding 2: repeated corrections of a completed order

    @Test
    void finding2_repeatedCompletedOrderCorrectionsUseTheEffectiveCash() {
        Live live = orderableStore();
        Product p = product(live, "Synthetic crate", "9.00", 10);
        Placed o = codWithCash(live, p, "10.00");
        assertThat(column(o, "status")).isEqualTo("COMPLETED");
        Admin admin = enrolledAdmin();
        stepUp(admin);
        ok(adjust(live, o, "CORRECTION", "12.00", "Two extra notes"));
        ok(approve(admin, o));
        // The effective cash is now 12.00: a second correction to 13.00 adds only 1.00, not another 3.00.
        assertThat(adjust(live, o, "CORRECTION", "12.00", "Same").status()).isEqualTo(422);
        ok(adjust(live, o, "CORRECTION", "13.00", "One more note"));
        assertThat(text(o, "SELECT CAST(original_amount AS text) FROM financial_correction WHERE order_id = :o AND status = 'PENDING'"))
                .isEqualTo("12.00");
        ok(approve(admin, o));
        assertThat(platform(() -> jdbc.sql("SELECT CAST(amount AS text) FROM refund_obligation WHERE order_id = :o AND reason = 'CASH_EXCESS'"
                + " ORDER BY amount DESC").param("o", o.id()).query(String.class).list())).containsExactly("2.00", "1.00");
        // A correction back to the total is possible and creates nothing new.
        ok(adjust(live, o, "CORRECTION", "10.00", "Notes were from another order"));
        JsonNode detail = admin.client().get(ESCALATIONS + "/" + text(o, "SELECT CAST(id AS text) FROM order_escalation WHERE order_id = :o"
                + " AND kind = 'FINANCIAL_CORRECTION' AND status <> 'RESOLVED'")).body();
        assertThat(detail.get("correction").get("originalAmount").get("amount").asString()).isEqualTo("13.00");
        ok(approve(admin, o));
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND reason = 'CASH_EXCESS'")).isEqualTo(2);
        assertThat(column(o, "status || '|' || cash_received")).isEqualTo("COMPLETED|10.00");
        assertThat(adjust(live, o, "CORRECTION", "10.00", "Again").status()).isEqualTo(422);
    }

    // ================================================================ finding 3: replacement locks its original first

    @Test
    void finding3_lockingAReplacementLocksItsOriginalBeforeAnyStockWork() throws Exception {
        Live live = orderableStore();
        onlineMethod(live);
        policy(live, "EXCHANGES_7_DAYS");
        Product a = product(live, "Synthetic kite", "8.00", 10);
        Product b = product(live, "Synthetic kite red", "8.00", 10);
        Placed o = completedOnline(live, Map.of(a, 1, b, 1), "16.00");
        String lineA = text(o, "SELECT CAST(id AS text) FROM order_line WHERE order_id = :o AND variant_id = '" + a.variant() + "'");
        String lineB = text(o, "SELECT CAST(id AS text) FROM order_line WHERE order_id = :o AND variant_id = '" + b.variant() + "'");
        // An exchange of line A for B, accepted (replacement reserves B).
        assertThat(customerPost(live, o, "return-requests", Map.of("kind", "EXCHANGE", "reasonCode", "CHANGED_MIND",
                "items", List.of(Map.of("lineId", lineA, "quantity", 1)))).status()).isEqualTo(201);
        String ex = openReturn(o);
        ok(storeCmd(live, o, "return-requests/" + ex + "/decision", Map.of("decision", "APPROVE")));
        ok(storeCmd(live, o, "return-requests/" + ex + "/receipt", Map.of("items", List.of(Map.of("lineId", lineA, "receivedQuantity", 1)))));
        ok(storeCmd(live, o, "return-requests/" + ex + "/inspection", Map.of("items", List.of(Map.of("lineId", lineA, "sellableQuantity", 1,
                "notSellableQuantity", 0)))));
        assertThat(propose(live, o, ex, Map.of(b, 1), "PICKUP", null).status()).isEqualTo(201);
        ok(accept(live, o, ex, latestProposal(o), null));
        Placed repl = replacement(o);

        // Deterministic: while a transaction holds the replacement row lock, the original row is already locked.
        CountDownLatch locked = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        ExecutorService pool = Executors.newSingleThreadExecutor();
        try {
            Future<?> holder = pool.submit(() -> inStore(live.shop(), () -> {
                OrderLockProbe.lock(context, live.shop().storeId(), repl.id());
                locked.countDown();
                try {
                    release.await(20, TimeUnit.SECONDS);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
                return null;
            }));
            assertThat(locked.await(20, TimeUnit.SECONDS)).isTrue();
            assertThatThrownBy(() -> inStore(live.shop(), () -> jdbc.sql("SELECT id FROM customer_order WHERE store_id = :s AND id = :o FOR UPDATE NOWAIT")
                    .param("s", live.shop().storeId()).param("o", o.id()).query(UUID.class).list())).isInstanceOf(Exception.class);
            release.countDown();
            holder.get(20, TimeUnit.SECONDS);
        } finally {
            release.countDown();
            pool.shutdownNow();
        }

        // End to end, real parallel threads: the replacement's collection (consumes B) and the original's inspection of a B return
        // (restocks B) both succeed.
        assertThat(customerPost(live, o, "return-requests", Map.of("kind", "RETURN", "reasonCode", "DEFECTIVE",
                "items", List.of(Map.of("lineId", lineB, "quantity", 1)))).status()).isEqualTo(201);
        String ret = openReturn(o);
        ok(storeCmd(live, o, "return-requests/" + ret + "/decision", Map.of("decision", "APPROVE")));
        ok(storeCmd(live, o, "return-requests/" + ret + "/receipt", Map.of("items", List.of(Map.of("lineId", lineB, "receivedQuantity", 1)))));
        ok(cmd(live, repl, "fulfillment/ready-for-pickup", Map.of()));
        String code = pickupCode(live, repl);
        long ov = version(live, o);
        long rv = version(live, repl);
        List<Response> raced = concurrently(List.<Callable<Response>>of(
                () -> live.shop().seller().client().send(HttpMethod.POST, live.orders() + "/" + repl.orderId() + "/fulfillment/collection",
                        Map.of("expectedVersion", rv, "pickupCode", code), idem()),
                () -> live.shop().seller().client().send(HttpMethod.POST, live.shop().base() + "/return-requests/" + ret + "/inspection",
                        Map.of("expectedVersion", ov, "items", List.of(Map.of("lineId", lineB, "sellableQuantity", 1, "notSellableQuantity", 0))), idem())));
        assertThat(raced).allSatisfy(r -> assertThat(r.status()).as(String.valueOf(r.body())).isNotEqualTo(500));
        assertThat(column(repl, "status")).isEqualTo("COMPLETED");
        assertThat(text(o, "SELECT status FROM return_request WHERE id = '" + ex + "'")).isEqualTo("RESOLVED");
    }

    // ================================================================ finding 4: staleness follows the affected record

    @Test
    void finding4_unrelatedOrderChangesKeepARefundCorrectionValidAndItIsNeverOverdueWhilePending() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic viola", "12.50", 10);
        Placed o = paidCancelled(live, p, 2, "25.00");
        String refund = refundId(o, "CANCELLATION");
        assertThat(storeCmd(live, o, "refunds/" + refund + "/corrections", Map.of("proposedAmount", "20.00", "reason", "Strap kept")).status())
                .isEqualTo(201);
        // The refund may still be acknowledged (an unrelated order version change), and the target passes while pending.
        ok(storeCmd(live, o, "refunds/" + refund + "/progress", Map.of("action", "ACKNOWLEDGE")));
        ownerExecute("UPDATE customer_order SET version = version + 1 WHERE id = '" + o.orderId() + "'");
        ownerExecute("UPDATE refund_obligation SET initiate_due_at = TIMESTAMPTZ '2000-01-03 00:00:00+00' WHERE id = '" + refund + "'");
        holds.overdueRefunds();
        assertThat(count(o, "SELECT count(*) FROM order_escalation WHERE order_id = :o AND kind = 'REFUND_OVERDUE'")).isZero();

        Admin admin = enrolledAdmin();
        stepUp(admin);
        JsonNode approved = ok(approve(admin, o));
        assertThat(approved.get("resolutionCode").asString()).isEqualTo("CORRECTION_APPROVED");
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND reason = 'CORRECTED' AND amount = 20.00")).isEqualTo(1);

        // Finding 6: a CORRECTED obligation is not corrected again.
        String corrected = refundId(o, "CORRECTED");
        JsonNode view = null;
        for (JsonNode f : detail(live, o).get("refunds")) {
            if (f.get("refundId").asString().equals(corrected)) {
                view = f;
            }
        }
        assertThat(view).isNotNull();
        assertThat(actions(view)).contains("INITIATE").doesNotContain("PROPOSE_CORRECTION");
        Response again = storeCmd(live, o, "refunds/" + corrected + "/corrections", Map.of("proposedAmount", "10.00", "reason", "Again"));
        assertThat(again.status()).isEqualTo(409);
        assertThat(count(o, "SELECT count(*) FROM financial_correction WHERE order_id = :o")).isEqualTo(1);
    }

    // ================================================================ finding 5: credited exchange units in the allocation

    @Test
    void finding5_creditedExchangeUnitsCountInTheCumulativeAllocation() {
        Live live = orderableStore("KHR");
        onlineMethod(live);
        policy(live, "EXCHANGES_7_DAYS");
        Product a = product(live, "Synthetic pot", "10000", 10, "KHR");
        Product c = product(live, "Synthetic pan", "6000", 10, "KHR");
        Placed o = place(customer(), live, a, 3, "PICKUP", "BANK_TRANSFER");
        // Synthetic fixture: a 10000 discount makes the line worth 20000 for 3 units (6666.67 each).
        ownerExecute("UPDATE order_line SET discount_amount = 10000, line_total = 20000 WHERE order_id = '" + o.orderId() + "'");
        ownerExecute("UPDATE customer_order SET discount_total = 10000, order_total = 20000 WHERE id = '" + o.orderId() + "'");
        ok(cmd(live, o, "acceptance", Map.of()));
        ok(verify(live, o, "20000"));
        ok(cmd(live, o, "fulfillment/ready-for-pickup", Map.of()));
        assertThat(ok(cmd(live, o, "fulfillment/collection", Map.of("pickupCode", pickupCode(live, o)))).get("status").asString())
                .isEqualTo("COMPLETED");

        String first = inspected(live, o, "RETURN", "DEFECTIVE", 1);
        ok(storeCmd(live, o, "return-requests/" + first + "/resolution", Map.of()));
        String ex = inspected(live, o, "EXCHANGE", "DEFECTIVE", 1);
        assertThat(propose(live, o, ex, Map.of(c, 1), "PICKUP", null).status()).isEqualTo(201);
        ok(accept(live, o, ex, latestProposal(o), null));
        String last = inspected(live, o, "RETURN", "DEFECTIVE", 1);
        ok(storeCmd(live, o, "return-requests/" + last + "/resolution", Map.of()));

        String credit = text(o, "SELECT CAST(CAST(credit_value AS numeric(12,0)) AS text) FROM exchange_proposal WHERE order_id = :o");
        List<String> returns = platform(() -> jdbc.sql("SELECT CAST(CAST(merchandise_amount AS numeric(12,0)) AS text) FROM refund_obligation"
                + " WHERE order_id = :o AND reason = 'RETURN' ORDER BY merchandise_amount").param("o", o.id()).query(String.class).list());
        assertThat(credit).isEqualTo("6666");
        assertThat(returns).containsExactly("6667", "6667");
        // Every unit of the line is allocated exactly once: 6667 + 6666 + 6667 = 20000.
    }

    // ================================================================ finding 8: every year up to the deadline must be configured

    @Test
    void finding8_calendarYearConfiguredChecksEveryYearFromCreationToDeadline() {
        // Thursday 28 December 2034, 10:00 in Phnom Penh: the 3-business-day target falls on Tuesday 2 January 2035.
        clock.set(Instant.parse("2034-12-28T03:00:00Z"));
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic gong", "12.50", 10);
        Placed o = paidCancelled(live, p, 1, "12.50");
        assertThat(text(o, "SELECT CAST(initiate_due_at AT TIME ZONE 'Asia/Phnom_Penh' AS text) FROM refund_obligation WHERE order_id = :o"))
                .isEqualTo("2035-01-02 10:00:00");
        Admin admin = enrolledAdmin();
        stepUp(admin);
        ok(admin.client().send(HttpMethod.PUT, "/api/v1/admin/public-holiday-years/2035", Map.of("configured", true, "expectedVersion", 0), idem()));
        assertThat(detail(live, o).get("refunds").get(0).get("calendarYearConfigured").asBoolean()).isFalse();
        ok(admin.client().send(HttpMethod.PUT, "/api/v1/admin/public-holiday-years/2034", Map.of("configured", true, "expectedVersion", 0), idem()));
        assertThat(detail(live, o).get("refunds").get(0).get("calendarYearConfigured").asBoolean()).isTrue();
    }

    // ================================================================ Lead change: a FAULT_CLAIM exchange completes as EXCHANGED

    @Test
    void faultClaimWhoseReplacementCompletesIsResolvedAsExchanged() {
        Live live = orderableStore();
        onlineMethod(live);
        Product a = product(live, "Synthetic blender", "20.00", 10);
        Product b = product(live, "Synthetic blender new", "20.00", 10);
        Placed o = completedOnline(live, Map.of(a, 1), "20.00");
        completedDaysAgo(o, 15);
        String claim = inspected(live, o, "FAULT_CLAIM", "DEFECTIVE", 1);
        assertThat(propose(live, o, claim, Map.of(b, 1), "PICKUP", null).status()).isEqualTo(201);
        ok(accept(live, o, claim, latestProposal(o), null));
        Placed repl = replacement(o);
        ok(cmd(live, repl, "fulfillment/ready-for-pickup", Map.of()));
        assertThat(ok(cmd(live, repl, "fulfillment/collection", Map.of("pickupCode", pickupCode(live, repl)))).get("status").asString())
                .isEqualTo("COMPLETED");
        assertThat(text(o, "SELECT kind || '|' || status || '|' || resolution FROM return_request WHERE order_id = :o"))
                .isEqualTo("FAULT_CLAIM|RESOLVED|EXCHANGED");
        assertThat(text(o, "SELECT status FROM exchange_proposal WHERE order_id = :o")).isEqualTo("COMPLETED");
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o")).isZero();
    }
}
