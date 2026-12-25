package com.telecart.aftersales;

import com.telecart.ordering.PaymentDeadlines;
import com.telecart.ordering.SellerOrderServiceProbe;
import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.ordering.StockHoldExpiry;
import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;
import org.springframework.http.HttpMethod;
import tools.jackson.databind.JsonNode;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * PROMPT-017 payment escalation and the maximum unverified stock hold (OI-097, RD-U04), restricted seller behavior (RD-U05),
 * the administrator case queue and tenant isolation of the new routes, on real PostgreSQL. Mandatory tests 18 to 27 and the
 * stock-release notices of 30.
 */
class EscalationAndHoldIntegrationTest extends AftersalesTestSupport {

    @Autowired
    PaymentDeadlines deadlines;

    @Autowired
    StockHoldExpiry holds;

    @Autowired
    ApplicationContext context;

    private static final String ESCALATIONS = "/api/v1/admin/payment-reconciliation-escalations";

    private void reconciliationDeadlinePassed(Placed o) {
        Instant now = clock.instant();
        platform(() -> jdbc.sql("UPDATE customer_order SET payment_deadline = :p, reconciliation_deadline = :r WHERE id = :o")
                .param("p", Timestamp.from(now.minus(Duration.ofHours(25)))).param("r", Timestamp.from(now.minusSeconds(60))).param("o", o.id())
                .update());
    }

    private void paymentDeadlinePassed(Placed o) {
        Instant now = clock.instant();
        platform(() -> jdbc.sql("UPDATE customer_order SET payment_deadline = :p, reconciliation_deadline = :r WHERE id = :o")
                .param("p", Timestamp.from(now.minusSeconds(60))).param("r", Timestamp.from(now.plus(Duration.ofHours(24)))).param("o", o.id())
                .update());
    }

    /** Moves the order's payable time 49 hours back and its hold deadline into the past (the 48-hour hold has passed). */
    private void holdPassed(Placed o) {
        Instant now = clock.instant();
        platform(() -> jdbc.sql("UPDATE customer_order SET payable_at = :pa, stock_hold_deadline = :hd WHERE id = :o")
                .param("pa", Timestamp.from(now.minus(Duration.ofHours(49)))).param("hd", Timestamp.from(now.minus(Duration.ofHours(1))))
                .param("o", o.id()).update());
    }

    private Response report(Live live, Placed o, String reference) {
        return customerPost(live, o, "payment-submissions", Map.of("transactionReference", reference));
    }

    private int escalations(Placed o, String kind) {
        return count(o, "SELECT count(*) FROM order_escalation WHERE order_id = :o AND kind = '" + kind + "' AND status <> 'RESOLVED'");
    }

    // ================================================================ (18) unresolved payments become cases

    @Test
    void unresolvedPaymentsBecomeEscalationCases() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic radio", "12.50", 10);
        Placed reported = confirmedOnlinePickup(live, Map.of(p, 2));
        assertThat(report(live, reported, "SYN-REF-0200").status()).isEqualTo(201);
        paymentDeadlinePassed(reported);
        deadlines.processOne(live.shop().storeId(), reported.id());
        reconciliationDeadlinePassed(reported);
        deadlines.processOne(live.shop().storeId(), reported.id());
        assertThat(column(reported, "payment_status")).isEqualTo("RECONCILIATION_ESCALATED");
        assertThat(escalations(reported, "PAYMENT_RECONCILIATION")).isEqualTo(1);
        assertThat(detail(live, reported).get("escalated").asBoolean()).isTrue();

        Placed mismatch = confirmedOnlinePickup(live, Map.of(p, 1));
        ok(cmd(live, mismatch, "payment/mismatch", Map.of("kind", "CURRENCY", "amountReceived", "50000", "currencyReceived", "KHR", "note", "Riel")));
        reconciliationDeadlinePassed(mismatch);
        deadlines.processOne(live.shop().storeId(), mismatch.id());
        assertThat(escalations(mismatch, "PAYMENT_MISMATCH")).isEqualTo(1);
        // A second run opens nothing more.
        deadlines.processOne(live.shop().storeId(), mismatch.id());
        assertThat(count(mismatch, "SELECT count(*) FROM order_escalation WHERE order_id = :o")).isEqualTo(1);

        // A customer refusing to settle a cash difference becomes a case; amounts stay unchanged.
        Placed cod = place(customer(), live, p, 1, "DELIVERY_BY_STORE", "CASH_ON_DELIVERY");
        ok(cmd(live, cod, "quotes", Map.of("deliveryFee", "1.00")));
        assertThat(cod.customer().post(live.store() + "/orders/" + cod.reference() + "/quote-acceptance", Map.of("quoteVersion", 1)).status())
                .isEqualTo(200);
        ok(cmd(live, cod, "fulfillment/dispatch", Map.of()));
        ok(cmd(live, cod, "fulfillment/delivery", Map.of()));
        ok(cmd(live, cod, "payment/cash-collection", Map.of("amountReceived", "12.00")));
        ok(cmd(live, cod, "payment/cash-adjustments", Map.of("kind", "CUSTOMER_REFUSED", "note", "Customer will not pay the rest")));
        assertThat(escalations(cod, "CASH_DIFFERENCE")).isEqualTo(1);
        assertThat(column(cod, "cash_received")).isEqualTo("12.00");
        assertThat(column(cod, "status")).isEqualTo("CONFIRMED");
    }

    // ================================================================ (19) the hold deadline never moves

    @Test
    void maximumHoldUsesTheOriginalPayableTime() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic speaker", "12.50", 10);
        Placed o = confirmedOnlinePickup(live, Map.of(p, 1));
        assertThat(column(o, "stock_hold_deadline = payable_at + interval '48 hours'")).isEqualTo("true");
        String deadline = column(o, "stock_hold_deadline");
        assertThat(detail(live, o).get("stockHoldDeadline").isNull()).isFalse();

        assertThat(report(live, o, "SYN-REF-0300").status()).isEqualTo(201);
        ok(cmd(live, o, "payment/evidence-rejection", Map.of("reasonCode", "INCORRECT_RECIPIENT")));
        assertThat(report(live, o, "SYN-REF-0301").status()).isEqualTo(201);
        ok(cmd(live, o, "fulfillment/preparation", Map.of()));
        paymentDeadlinePassed(o);
        deadlines.processOne(live.shop().storeId(), o.id());
        assertThat(column(o, "payment_status")).isEqualTo("RECONCILIATION_REQUIRED");
        assertThat(column(o, "stock_hold_deadline")).isEqualTo(deadline);
    }

    // ================================================================ (20) release once; (21) obligations survive; (30) notices

    @Test
    void maximumHoldExpiryReleasesOnceAndKeepsTheClaim() throws Exception {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic camera", "12.50", 10);
        Placed o = confirmedOnlinePickup(live, Map.of(p, 2));
        assertThat(report(live, o, "SYN-REF-0400").status()).isEqualTo(201);
        assertThat(balance(live, p)).containsExactly(10, 2);
        holdPassed(o);

        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            CountDownLatch start = new CountDownLatch(1);
            List<Future<Boolean>> runs = new ArrayList<>();
            for (int i = 0; i < 2; i++) {
                runs.add(pool.submit(() -> {
                    start.await();
                    return holds.releaseOne(live.shop().storeId(), o.id());
                }));
            }
            start.countDown();
            for (Future<Boolean> f : runs) {
                f.get();
            }
        } finally {
            pool.shutdownNow();
        }
        holds.processDue();
        assertThat(column(o, "stock_released_at IS NOT NULL")).isEqualTo("true");
        assertThat(column(o, "payment_status")).isEqualTo("PENDING_VERIFICATION");
        assertThat(column(o, "status")).isEqualTo("CONFIRMED");
        assertThat(balance(live, p)).containsExactly(10, 0);
        assertThat(movements(o, "RESERVATION_RELEASE")).isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'STOCK_HOLD_RELEASED'")).isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'CUSTOMER_REPORT'")).isEqualTo(1);
        assertThat(escalations(o, "PAYMENT_RECONCILIATION")).isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM outbox_event WHERE aggregate_id = :o AND event_type = 'ordering.stock_hold.released'")).isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM outbox_event WHERE aggregate_id = :o AND event_type = 'ordering.customer_notice'"
                + " AND payload ->> 'notice' = 'STOCK_RELEASED'")).isEqualTo(1);
        assertThat(mine(live, o).hasNonNull("stockReleasedAt")).isTrue();

        // Fulfillment and verification are refused; the payment becomes a late payment with a refund obligation.
        JsonNode view = detail(live, o);
        assertThat(actions(view)).contains("RECORD_LATE_PAYMENT").doesNotContain("VERIFY_PAYMENT", "MARK_READY_FOR_PICKUP", "START_PREPARING");
        Response verify = verify(live, o, "25.00");
        assertThat(verify.status()).isEqualTo(409);
        assertThat(verify.code()).isEqualTo("STOCK_RELEASED");
        assertThat(cmd(live, o, "fulfillment/ready-for-pickup", Map.of()).status()).isEqualTo(409);
        JsonNode late = ok(cmd(live, o, "payment/late-payment", Map.of("amountReceived", "25.00", "currencyReceived", "USD",
                "transactionReference", "SYN-REF-0400", "note", "Arrived after the hold")));
        assertThat(late.get("status").asString()).isEqualTo("CANCELLED");
        assertThat(late.get("endReason").asString()).isEqualTo("PAYMENT_AFTER_STOCK_RELEASE");
        assertThat(late.get("payment").get("status").asString()).isEqualTo("REFUND_PENDING");
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND reason = 'PAYMENT_AFTER_STOCK_RELEASE'"
                + " AND amount = 25.00 AND status = 'REQUIRED'")).isEqualTo(1);
        assertThat(balance(live, p)).containsExactly(10, 0);
        assertThat(movements(o, "RESERVATION_RELEASE")).isEqualTo(1);
    }

    // ================================================================ (22) verified paid orders are excluded

    @Test
    void verifiedPaidOrdersAreNeverReleased() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic tripod", "12.50", 10);
        Placed o = confirmedOnlinePickup(live, Map.of(p, 1));
        ok(verify(live, o, "12.50"));
        holdPassed(o);
        assertThat(holds.releaseOne(live.shop().storeId(), o.id())).isFalse();
        holds.processDue();
        assertThat(column(o, "stock_released_at")).isNull();
        assertThat(balance(live, p)).containsExactly(10, 1);
        assertThat(movements(o, "RESERVATION_RELEASE")).isZero();
    }

    // ================================================================ (23) verification races hold expiry

    @Test
    void concurrentVerificationAndHoldExpiryHaveOneOutcome() throws Exception {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic lens", "12.50", 10);
        Placed o = confirmedOnlinePickup(live, Map.of(p, 1));
        holdPassed(o);
        long v = version(live, o);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        Future<Response> verified;
        Future<Boolean> released;
        try {
            CountDownLatch start = new CountDownLatch(1);
            verified = pool.submit(() -> {
                start.await();
                return cmd(live, o, "payment/verification", Map.of("expectedVersion", v, "amountReceived", "12.50", "checklist", checklist()));
            });
            released = pool.submit(() -> {
                start.await();
                return holds.releaseOne(live.shop().storeId(), o.id());
            });
            start.countDown();
            verified.get();
            released.get();
        } finally {
            pool.shutdownNow();
        }
        boolean isVerified = "VERIFIED".equals(column(o, "payment_status"));
        boolean isReleased = "true".equals(column(o, "stock_released_at IS NOT NULL"));
        assertThat(isVerified ^ isReleased).isTrue();
        if (isVerified) {
            assertThat(verified.get().status()).isEqualTo(200);
            assertThat(balance(live, p)).containsExactly(10, 1);
            assertThat(movements(o, "RESERVATION_RELEASE")).isZero();
        } else {
            assertThat(verified.get().code()).isIn("STOCK_RELEASED", "ORDER_CHANGED");
            assertThat(balance(live, p)).containsExactly(10, 0);
            assertThat(movements(o, "RESERVATION_RELEASE")).isEqualTo(1);
        }
    }

    // ================================================================ (24) ordinary restriction; (25) strict lockdown

    @Test
    void restrictedSellersMaySettleExistingObligationsOnly() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic drum", "10.00", 10);
        Placed paid = confirmedOnlinePickup(live, Map.of(p, 1));
        ok(verify(live, paid, "10.00"));
        assertThat(customerPost(live, paid, "cancellation-requests", Map.of("reasonCode", "CHANGED_MIND")).status()).isEqualTo(201);
        Placed pending = place(customer(), live, p, 1, "PICKUP", "CASH_ON_PICKUP");
        Placed other = confirmedOnlinePickup(live, Map.of(p, 1));

        ownerExecute("UPDATE seller_account SET restriction_status = 'RESTRICTED' WHERE id = '" + live.shop().seller().id() + "'");
        assertThat(cmd(live, pending, "acceptance", Map.of()).code()).isEqualTo("SELLER_RESTRICTED");
        String requestId = mine(live, paid).get("cancellationRequest").get("requestId").asString();
        ok(storeCmd(live, paid, "cancellation-requests/" + requestId + "/approval", Map.of()));
        String refund = refundId(paid, "CANCELLATION");
        ok(storeCmd(live, paid, "refunds/" + refund + "/progress", Map.of("action", "ACKNOWLEDGE")));

        // A suspended store: obligations continue, new confirmations stay refused.
        ownerExecute("UPDATE seller_account SET restriction_status = 'ACTIVE' WHERE id = '" + live.shop().seller().id() + "'");
        ownerExecute("UPDATE store SET status = 'SUSPENDED' WHERE id = '" + live.shop().storeId() + "'");
        assertThat(cmd(live, pending, "acceptance", Map.of()).code()).isEqualTo("STORE_SUSPENDED");
        ok(cmd(live, other, "missing-stock-cancellation", Map.of("lines", List.of(Map.of("lineId", lineIds(other).getFirst(), "missingQuantity", 1)),
                "note", "Broken")));
        ok(storeCmd(live, paid, "refunds/" + refund + "/progress", Map.of("action", "INITIATE")));
    }

    @Test
    void strictLockdownRefusesSellerMutations() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic flute", "10.00", 10);
        Placed o = confirmedOnlinePickup(live, Map.of(p, 1));
        assertThat(customerPost(live, o, "cancellation-requests", Map.of("reasonCode", "CHANGED_MIND")).status()).isEqualTo(201);
        String requestId = mine(live, o).get("cancellationRequest").get("requestId").asString();
        long v = version(live, o);

        ownerExecute("UPDATE seller_account SET restriction_status = 'SECURITY_LOCKDOWN' WHERE id = '" + live.shop().seller().id() + "'");
        HttpClientSession seller = live.shop().seller().client();
        Response approve = seller.send(HttpMethod.POST, live.shop().base() + "/cancellation-requests/" + requestId + "/approval",
                Map.of("expectedVersion", v), idem());
        Response verify = seller.send(HttpMethod.POST, live.orders() + "/" + o.orderId() + "/payment/verification",
                Map.of("expectedVersion", v, "amountReceived", "10.00", "checklist", checklist()), idem());
        Response prepare = seller.send(HttpMethod.POST, live.orders() + "/" + o.orderId() + "/fulfillment/preparation", Map.of("expectedVersion", v),
                idem());
        // The session layer already ends a locked-down seller's session ...
        for (Response r : List.of(approve, verify, prepare)) {
            assertThat(r.status()).as(String.valueOf(r.body())).isEqualTo(401);
        }
        // ... and the order service refuses on its own (defense in depth, RD-U05).
        UUID sellerId = live.shop().seller().id();
        UUID storeId = live.shop().storeId();
        for (Runnable call : List.<Runnable>of(
                () -> SellerOrderServiceProbe.approveCancellation(context, sellerId, storeId, UUID.fromString(requestId), v),
                () -> SellerOrderServiceProbe.startPreparing(context, sellerId, storeId, o.id(), v))) {
            assertThatThrownBy(() -> inStore(live.shop(), () -> {
                call.run();
                return null;
            })).isInstanceOfSatisfying(BusinessRuleViolation.class, e -> assertThat(e.code()).isEqualTo("SELLER_LOCKED_DOWN"));
        }
        assertThat(column(o, "status")).isEqualTo("CONFIRMED");
        assertThat(column(o, "payment_status")).isEqualTo("AWAITING_PAYMENT");
        assertThat(count(o, "SELECT count(*) FROM cancellation_request WHERE order_id = :o AND status = 'SUBMITTED'")).isEqualTo(1);

        // The sweep opens a SELLER_LOCKDOWN case for the unresolved order, once.
        holds.lockdownSweep();
        holds.lockdownSweep();
        assertThat(count(o, "SELECT count(*) FROM order_escalation WHERE order_id = :o AND kind = 'SELLER_LOCKDOWN'")).isEqualTo(1);

        // Once an administrator resolves it (NO_FURTHER_ACTION), the sweep never reopens it.
        ownerExecute("UPDATE order_escalation SET status = 'RESOLVED', resolved_at = now(), resolution_code = 'NO_FURTHER_ACTION',"
                + " resolution_note = 'Reviewed' WHERE order_id = '" + o.orderId() + "' AND kind = 'SELLER_LOCKDOWN'");
        holds.lockdownSweep();
        assertThat(count(o, "SELECT count(*) FROM order_escalation WHERE order_id = :o AND kind = 'SELLER_LOCKDOWN'")).isEqualTo(1);
        assertThat(escalations(o, "SELLER_LOCKDOWN")).isZero();
    }

    // ================================================================ overdue refunds; refund disputes through the case queue

    @Test
    void resolvedOverdueCasesStayResolvedAndAdministratorsSettleRefundDisputes() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic lute", "10.00", 10);
        Placed o = confirmedOnlinePickup(live, Map.of(p, 1));
        ok(verify(live, o, "10.00"));
        assertThat(customerPost(live, o, "cancellation-requests", Map.of("reasonCode", "CHANGED_MIND")).status()).isEqualTo(201);
        String requestId = mine(live, o).get("cancellationRequest").get("requestId").asString();
        ok(storeCmd(live, o, "cancellation-requests/" + requestId + "/approval", Map.of()));
        String refund = refundId(o, "CANCELLATION");

        // The provisional initiation target has passed: one REFUND_OVERDUE case, however often the sweep runs.
        ownerExecute("UPDATE refund_obligation SET initiate_due_at = TIMESTAMPTZ '2000-01-03 00:00:00+00' WHERE id = '" + refund + "'");
        holds.overdueRefunds();
        holds.overdueRefunds();
        String overdueCase = "SELECT count(*) FROM order_escalation WHERE order_id = :o AND kind = 'REFUND_OVERDUE' AND refund_obligation_id = '"
                + refund + "'";
        assertThat(count(o, overdueCase)).isEqualTo(1);
        String caseId = text(o, "SELECT CAST(id AS text) FROM order_escalation WHERE order_id = :o AND kind = 'REFUND_OVERDUE'");

        // An administrator resolves it with NO_FURTHER_ACTION; a retry with the same key replays the original answer.
        Admin admin = enrolledAdmin();
        stepUp(admin);
        long version = admin.client().get(ESCALATIONS + "/" + caseId).body().get("version").asLong();
        Map<String, String> key = idem();
        Map<String, Object> resolve = Map.of("expectedVersion", version, "action", "RESOLVE", "note", "Seller contacted",
                "resolutionCode", "NO_FURTHER_ACTION");
        Response first = admin.client().send(HttpMethod.POST, ESCALATIONS + "/" + caseId + "/actions", resolve, key);
        Response replay = admin.client().send(HttpMethod.POST, ESCALATIONS + "/" + caseId + "/actions", resolve, key);
        assertThat(ok(first).get("status").asString()).isEqualTo("RESOLVED");
        assertThat(ok(replay).get("version").asLong()).isEqualTo(first.body().get("version").asLong());
        assertThat(count(o, "SELECT count(*) FROM order_escalation_note WHERE escalation_id = '" + caseId + "'")).isEqualTo(1);
        // The sweep never reopens a resolved case.
        holds.overdueRefunds();
        assertThat(count(o, overdueCase)).isEqualTo(1);
        assertThat(escalations(o, "REFUND_OVERDUE")).isZero();

        // The seller refunds; the customer disputes; the administrator escalates and then closes the refund, and the case resolves.
        ok(storeCmd(live, o, "refunds/" + refund + "/progress", Map.of("action", "INITIATE")));
        ok(storeCmd(live, o, "refunds/" + refund + "/completion", Map.of("amount", "10.00", "method", "CASH",
                "refundedOn", java.time.LocalDate.now(clock).toString())));
        assertThat(column(o, "payment_status")).isEqualTo("REFUNDED");
        assertThat(customerPost(live, o, "refunds/" + refund + "/disputes", Map.of("reasonCode", "NOT_RECEIVED")).status()).isEqualTo(200);
        String disputeCase = text(o, "SELECT CAST(id AS text) FROM order_escalation WHERE order_id = :o AND kind = 'REFUND_DISPUTE'");
        JsonNode dispute = admin.client().get(ESCALATIONS + "/" + disputeCase).body();
        assertThat(actions(dispute)).contains("ESCALATE_REFUND", "CLOSE_REFUND").doesNotContain("RESOLVE");
        long dv = dispute.get("version").asLong();
        Response early = act(admin, disputeCase, Map.of("expectedVersion", dv, "action", "RESOLVE", "note", "Too early",
                "resolutionCode", "REFUND_CLOSED"));
        assertThat(early.code()).isEqualTo("ESCALATION_NOT_RESOLVABLE");
        ok(act(admin, disputeCase, Map.of("expectedVersion", dv, "action", "ESCALATE_REFUND", "note", "Asked the seller for proof")));
        assertThat(text(o, "SELECT status FROM refund_obligation WHERE id = '" + refund + "'")).isEqualTo("ESCALATED");
        ok(act(admin, disputeCase, Map.of("expectedVersion", dv + 1, "action", "CLOSE_REFUND", "note", "Proof received")));
        assertThat(text(o, "SELECT status || '|' || closed_by_type FROM refund_obligation WHERE id = '" + refund + "'")).isEqualTo("CLOSED|ADMIN");
        JsonNode closed = ok(act(admin, disputeCase, Map.of("expectedVersion", dv + 2, "action", "RESOLVE", "note", "Refund closed",
                "resolutionCode", "REFUND_CLOSED")));
        assertThat(closed.get("status").asString()).isEqualTo("RESOLVED");
        // Administrator actions never change the refunded amount.
        assertThat(text(o, "SELECT CAST(refunded_amount AS text) FROM refund_obligation WHERE id = '" + refund + "'")).isEqualTo("10.00");
        assertThat(count(o, "SELECT count(*) FROM audit_event WHERE action = 'admin.order_escalation_close_refund' AND target_id = '"
                + disputeCase + "'")).isEqualTo(1);
    }

    // ================================================================ (26) administrator actions

    private Response act(Admin admin, String id, Map<String, Object> body) {
        return admin.client().send(HttpMethod.POST, ESCALATIONS + "/" + id + "/actions", body, idem());
    }

    private void stepUp(Admin admin) {
        admin.client().post("/api/v1/admin/auth/mfa-verification", Map.of("code", totp.codeAt(admin.secret(), clock.instant())));
    }

    @Test
    void administratorActionsNeedRecentMfaAndCannotResolveUnresolvedCases() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic harp", "12.50", 10);
        Placed o = confirmedOnlinePickup(live, Map.of(p, 1));
        assertThat(report(live, o, "SYN-REF-0500").status()).isEqualTo(201);
        paymentDeadlinePassed(o);
        deadlines.processOne(live.shop().storeId(), o.id());
        reconciliationDeadlinePassed(o);
        deadlines.processOne(live.shop().storeId(), o.id());
        String id = text(o, "SELECT CAST(id AS text) FROM order_escalation WHERE order_id = :o AND kind = 'PAYMENT_RECONCILIATION'");

        // Sellers and customers cannot reach the queue.
        assertThat(live.shop().seller().client().get(ESCALATIONS).status()).isIn(401, 403);
        assertThat(o.customer().get(ESCALATIONS).status()).isIn(401, 403);

        Admin admin = enrolledAdmin();
        JsonNode page = admin.client().get(ESCALATIONS + "?kind=PAYMENT_RECONCILIATION&limit=100").body();
        List<String> ids = new ArrayList<>();
        page.get("items").forEach(i -> ids.add(i.get("escalationId").asString()));
        assertThat(ids).contains(id);
        JsonNode view = admin.client().get(ESCALATIONS + "/" + id).body();
        assertThat(view.get("orderReference").asString()).isEqualTo(o.reference());
        assertThat(view.toString()).doesNotContain(ACCOUNT).doesNotContain("012 345 678").doesNotContain("Dara Synthetic");
        assertThat(count(o, "SELECT count(*) FROM audit_event WHERE action = 'admin.order_escalation_viewed' AND target_id = '" + id + "'"))
                .isEqualTo(1);
        long version = view.get("version").asLong();

        stepUp(admin);
        JsonNode acknowledged = ok(act(admin, id, Map.of("expectedVersion", version, "action", "ACKNOWLEDGE", "note", "Looking into it")));
        assertThat(acknowledged.get("status").asString()).isEqualTo("ACKNOWLEDGED");
        Response stale = act(admin, id, Map.of("expectedVersion", version, "action", "NOTE", "note", "Stale view"));
        assertThat(stale.code()).isEqualTo("ESCALATION_CHANGED");
        Response unresolved = act(admin, id, Map.of("expectedVersion", version + 1, "action", "RESOLVE", "note", "Done",
                "resolutionCode", "SELLER_RESOLVED"));
        assertThat(unresolved.status()).isEqualTo(409);
        assertThat(unresolved.code()).isEqualTo("ESCALATION_NOT_RESOLVABLE");
        assertThat(column(o, "payment_status")).isEqualTo("RECONCILIATION_ESCALATED");

        // The seller decides (money not received): the order expires and the case becomes resolvable.
        ok(cmd(live, o, "payment/evidence-rejection", Map.of("reasonCode", "NOT_RECEIVED")));
        clock.advance(Duration.ofMinutes(6));
        Response staleMfa = act(admin, id, Map.of("expectedVersion", version + 1, "action", "RESOLVE", "note", "Order ended",
                "resolutionCode", "ORDER_ENDED"));
        assertThat(staleMfa.status()).isEqualTo(403);
        assertThat(staleMfa.code()).isEqualTo("MFA_STEP_UP_REQUIRED");
        stepUp(admin);
        JsonNode resolved = ok(act(admin, id, Map.of("expectedVersion", version + 1, "action", "RESOLVE", "note", "Order ended",
                "resolutionCode", "ORDER_ENDED")));
        assertThat(resolved.get("status").asString()).isEqualTo("RESOLVED");
        assertThat(count(o, "SELECT count(*) FROM order_escalation_note WHERE escalation_id = '" + id + "'")).isEqualTo(2);
        assertThat(count(o, "SELECT count(*) FROM audit_event WHERE action = 'admin.order_escalation_resolve' AND target_id = '" + id + "'"))
                .isEqualTo(1);
        // No admin action changed money or stock.
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o")).isZero();
    }

    // ================================================================ (27) cross-customer and cross-store access

    @Test
    void otherCustomersAndStoresCannotReachAftersalesRecords() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic cello", "10.00", 10);
        Placed a = completedOnline(live, Map.of(p, 1), "10.00");
        String line = lineIds(a).getFirst();
        assertThat(customerPost(live, a, "return-requests", Map.of("kind", "RETURN", "reasonCode", "DEFECTIVE",
                "items", List.of(Map.of("lineId", line, "quantity", 1)))).status()).isEqualTo(201);
        String returnId = text(a, "SELECT CAST(id AS text) FROM return_request WHERE order_id = :o");
        ok(storeCmd(live, a, "return-requests/" + returnId + "/decision", Map.of("decision", "APPROVE")));
        ok(storeCmd(live, a, "return-requests/" + returnId + "/receipt", Map.of("items", List.of(Map.of("lineId", line, "receivedQuantity", 1)))));
        ok(storeCmd(live, a, "return-requests/" + returnId + "/inspection", Map.of("items", List.of(Map.of("lineId", line, "sellableQuantity", 1,
                "notSellableQuantity", 0)))));
        ok(storeCmd(live, a, "return-requests/" + returnId + "/resolution", Map.of()));
        String refund = refundId(a, "RETURN");
        Placed c = confirmedOnlinePickup(live, Map.of(p, 1));
        assertThat(customerPost(live, c, "cancellation-requests", Map.of("reasonCode", "CHANGED_MIND")).status()).isEqualTo(201);
        String requestId = mine(live, c).get("cancellationRequest").get("requestId").asString();

        // Another customer of the same store.
        Placed b = completedOnline(live, Map.of(p, 1), "10.00");
        HttpClientSession stranger = b.customer();
        String aOrder = live.store() + "/orders/" + a.reference();
        assertThat(stranger.get(aOrder + "/refunds").status()).isEqualTo(404);
        assertThat(stranger.send(HttpMethod.POST, aOrder + "/return-requests", Map.of("kind", "RETURN", "reasonCode", "DEFECTIVE",
                "items", List.of(Map.of("lineId", line, "quantity", 1))), idem()).status()).isEqualTo(404);
        assertThat(stranger.send(HttpMethod.POST, live.store() + "/orders/" + c.reference() + "/cancellation-requests",
                Map.of("reasonCode", "CHANGED_MIND"), idem()).status()).isEqualTo(404);
        assertThat(stranger.send(HttpMethod.POST, aOrder + "/refunds/" + refund + "/acknowledgement", Map.of(), idem()).status()).isEqualTo(404);
        // Own order reference with someone else's refund id.
        assertThat(customerPost(live, b, "refunds/" + refund + "/disputes", Map.of("reasonCode", "NOT_RECEIVED")).status()).isEqualTo(404);

        // Another store's seller, through its own store path and through this store's path.
        Live otherStore = orderableStore();
        HttpClientSession otherSeller = otherStore.shop().seller().client();
        Map<String, Object> body = Map.of("expectedVersion", version(live, a));
        for (String path : List.of("/cancellation-requests/" + requestId + "/approval", "/return-requests/" + returnId + "/resolution",
                "/refunds/" + refund + "/progress")) {
            assertThat(otherSeller.send(HttpMethod.POST, otherStore.shop().base() + path, Map.of("expectedVersion", 0, "action", "ACKNOWLEDGE"),
                    idem()).status()).as(path).isEqualTo(404);
            assertThat(otherSeller.send(HttpMethod.POST, live.shop().base() + path, body, idem()).status()).as(path).isEqualTo(404);
        }
        assertThat(otherSeller.get(otherStore.shop().base() + "/refunds").body().get("items").size()).isZero();
        assertThat(otherSeller.get(otherStore.shop().base() + "/cancellation-requests?status=OPEN").body().get("items").size()).isZero();
        assertThat(otherSeller.get(live.shop().base() + "/return-requests").status()).isEqualTo(404);
        assertThat(text(a, "SELECT status FROM refund_obligation WHERE order_id = :o")).isEqualTo("REQUIRED");

        // The owner sees them.
        assertThat(live.shop().seller().client().get(live.shop().base() + "/refunds?status=OPEN").body().get("items").size()).isEqualTo(1);
        assertThat(live.shop().seller().client().get(live.shop().base() + "/cancellation-requests?status=OPEN").body().get("items").size())
                .isEqualTo(1);
    }
}
