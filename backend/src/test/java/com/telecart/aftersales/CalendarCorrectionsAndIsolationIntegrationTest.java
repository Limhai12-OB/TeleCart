package com.telecart.aftersales;

import com.telecart.support.HttpClientSession;
import com.telecart.support.HttpClientSession.Response;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * PROMPT-017.1 public-holiday administration and persisted refund deadlines (RD-V06; mandatory test 26), financial correction
 * approval (RD-V07; 27 to 35) and tenant isolation of every new route (38) on real PostgreSQL. Synthetic data; holiday dates
 * are in far years so that other tests' deadlines are unaffected.
 */
class CalendarCorrectionsAndIsolationIntegrationTest extends AftersalesTestSupport {

    private static final String ESCALATIONS = "/api/v1/admin/payment-reconciliation-escalations";
    private static final String HOLIDAYS = "/api/v1/admin/public-holidays";

    @AfterEach
    void resetClock() {
        clock.reset();
    }

    private void stepUp(Admin admin) {
        admin.client().post("/api/v1/admin/auth/mfa-verification", Map.of("code", totp.codeAt(admin.secret(), clock.instant())));
    }

    private Response act(Admin admin, String caseId, Map<String, Object> body) {
        return admin.client().send(HttpMethod.POST, ESCALATIONS + "/" + caseId + "/actions", body, idem());
    }

    private long caseVersion(Admin admin, String caseId) {
        return admin.client().get(ESCALATIONS + "/" + caseId).body().get("version").asLong();
    }

    private String correctionCase(Placed o) {
        return text(o, "SELECT CAST(id AS text) FROM order_escalation WHERE order_id = :o AND kind = 'FINANCIAL_CORRECTION'"
                + " ORDER BY (status <> 'RESOLVED') DESC, opened_at DESC LIMIT 1");
    }

    private long calendarVersion() {
        return platform(() -> jdbc.sql("SELECT CAST(CAST(value AS text) AS bigint) FROM platform_setting WHERE key = 'calendar.holidays_version'")
                .query(Long.class).optional().orElse(0L));
    }

    /** Cash on delivery (fee 1.00, total 10.00), dispatched and delivered, with {@code cash} recorded. */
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

    /** A verified online pickup order cancelled at the customer's request: a REQUIRED CANCELLATION refund of the total. */
    private Placed paidCancelled(Live live, Product p, int qty, String total) {
        Placed o = confirmedOnlinePickup(live, Map.of(p, qty));
        ok(verify(live, o, total));
        assertThat(customerPost(live, o, "cancellation-requests", Map.of("reasonCode", "CHANGED_MIND")).status()).isEqualTo(201);
        String requestId = mine(live, o).get("cancellationRequest").get("requestId").asString();
        ok(storeCmd(live, o, "cancellation-requests/" + requestId + "/approval", Map.of()));
        return o;
    }

    // ================================================================ (26) holiday administration; persisted deadlines

    @Test
    void scenario26_holidayAdministrationNeedsRecentMfaAndPersistedDeadlinesNeverChange() {
        // Synthetic far-future week: Monday 1 March 2032, 09:54 in Phnom Penh (10:00 after the 6-minute step below).
        clock.set(Instant.parse("2032-03-01T02:54:00Z"));
        Admin admin = enrolledAdmin();
        // Seller and customer sessions cannot reach the calendar.
        Live live = orderableStore();
        onlineMethod(live);
        assertThat(live.shop().seller().client().get(HOLIDAYS + "?year=2032").status()).isIn(401, 403);
        assertThat(customer().get(HOLIDAYS + "?year=2032").status()).isIn(401, 403);
        assertThat(admin.client().get(HOLIDAYS + "?year=2019").status()).isEqualTo(422);
        assertThat(admin.client().get(HOLIDAYS).status()).isEqualTo(422);
        Map<String, Object> holiday = Map.of("date", "2032-03-02", "nameEn", "Synthetic Holiday", "nameKm", "ថ្ងៃឈប់សម្រាកសាកល្បង",
                "sourceReference", "Synthetic royal decree 2032/1");

        // Mutations need a recent MFA step-up.
        clock.advance(Duration.ofMinutes(6));
        Response noMfa = admin.client().send(HttpMethod.POST, HOLIDAYS, holiday, idem());
        assertThat(noMfa.status()).isEqualTo(403);
        assertThat(noMfa.code()).isEqualTo("MFA_STEP_UP_REQUIRED");
        stepUp(admin);
        long before = calendarVersion();
        Map<String, String> key = idem();
        Response created = admin.client().send(HttpMethod.POST, HOLIDAYS, holiday, key);
        assertThat(created.status()).as(String.valueOf(created.body())).isEqualTo(201);
        assertThat(created.body().get("warning").asString()).isEqualTo("YEAR_NOT_CONFIGURED");
        assertThat(created.body().get("calendarVersion").asLong()).isEqualTo(before + 1);
        String holidayId = created.body().get("holidays").get(0).get("holidayId").asString();
        // A replay with the same key changes nothing; the same date again is refused.
        assertThat(admin.client().send(HttpMethod.POST, HOLIDAYS, holiday, key).status()).isEqualTo(201);
        assertThat(calendarVersion()).isEqualTo(before + 1);
        Response duplicate = admin.client().send(HttpMethod.POST, HOLIDAYS, holiday, idem());
        assertThat(duplicate.status()).isEqualTo(409);
        assertThat(duplicate.code()).isEqualTo("HOLIDAY_EXISTS");
        assertThat(admin.client().send(HttpMethod.POST, HOLIDAYS, Map.of("date", "2101-01-01", "nameEn", "Too late",
                "sourceReference", "Synthetic"), idem()).status()).isEqualTo(422);
        assertThat(platform(() -> jdbc.sql("SELECT count(*) FROM platform_setting_history WHERE key = 'calendar.holidays_version'")
                .query(Integer.class).single())).isGreaterThanOrEqualTo(1);

        // A refund created in that week skips the holiday and keeps the calendar version it was computed with.
        Product p = product(live, "Synthetic drum", "12.50", 10);
        Placed o = paidCancelled(live, p, 2, "25.00");
        assertThat(text(o, "SELECT CAST(initiate_due_at AT TIME ZONE 'Asia/Phnom_Penh' AS text) || '|' || CAST(initiate_calendar_version AS text)"
                + " FROM refund_obligation WHERE order_id = :o")).isEqualTo("2032-03-05 10:00:00|" + (before + 1));
        JsonNode refund = detail(live, o).get("refunds").get(0);
        assertThat(refund.get("initiateCalendarVersion").asLong()).isEqualTo(before + 1);
        assertThat(refund.get("calendarYearConfigured").asBoolean()).isFalse();

        // Removing the holiday and confirming the year never recompute the persisted deadline.
        stepUp(admin);
        JsonNode removed = ok(admin.client().send(HttpMethod.POST, HOLIDAYS + "/" + holidayId + "/removal", Map.of("note", "Entered by mistake"),
                idem()));
        assertThat(removed.get("holidays").size()).isZero();
        assertThat(removed.get("calendarVersion").asLong()).isEqualTo(before + 2);
        long yearVersion = removed.get("version").asLong();
        Response conflict = admin.client().send(HttpMethod.PUT, "/api/v1/admin/public-holiday-years/2032",
                Map.of("configured", true, "expectedVersion", yearVersion + 5), idem());
        assertThat(conflict.status()).isEqualTo(409);
        assertThat(conflict.code()).isEqualTo("VERSION_CONFLICT");
        JsonNode confirmed = ok(admin.client().send(HttpMethod.PUT, "/api/v1/admin/public-holiday-years/2032",
                Map.of("configured", true, "expectedVersion", yearVersion), idem()));
        assertThat(confirmed.get("configured").asBoolean()).isTrue();
        assertThat(confirmed.has("warning")).isFalse();
        assertThat(text(o, "SELECT CAST(initiate_due_at AT TIME ZONE 'Asia/Phnom_Penh' AS text) || '|' || CAST(initiate_calendar_version AS text)"
                + " FROM refund_obligation WHERE order_id = :o")).isEqualTo("2032-03-05 10:00:00|" + (before + 1));
        assertThat(detail(live, o).get("refunds").get(0).get("calendarYearConfigured").asBoolean()).isTrue();
        assertThat(platform(() -> jdbc.sql("SELECT count(*) FROM audit_event WHERE action IN ('admin.public_holiday_added',"
                + " 'admin.public_holiday_removed', 'admin.public_holiday_year_confirmed') AND actor_id = :a").param("a", admin.id())
                .query(Integer.class).single())).isEqualTo(3);
        // A new refund now ignores the removed holiday.
        Placed later = paidCancelled(live, p, 1, "12.50");
        assertThat(text(later, "SELECT CAST(initiate_due_at AT TIME ZONE 'Asia/Phnom_Penh' AS text) FROM refund_obligation WHERE order_id = :o"))
                .isEqualTo("2032-03-04 10:00:00");
    }

    // ================================================================ (27) normal cash events need no approval

    @Test
    void scenario27_additionalCashAndExcessReturnNeedNoApproval() {
        Live live = orderableStore();
        Product p = product(live, "Synthetic spade", "9.00", 10);
        Placed short1 = codWithCash(live, p, "9.00");
        assertThat(ok(adjust(live, short1, "ADDITIONAL_COLLECTED", "1.00", null)).get("status").asString()).isEqualTo("COMPLETED");
        Placed over = codWithCash(live, p, "11.00");
        assertThat(ok(adjust(live, over, "EXCESS_RETURNED", "1.00", null)).get("status").asString()).isEqualTo("COMPLETED");
        assertThat(count(short1, "SELECT count(*) FROM financial_correction WHERE order_id = :o")
                + count(over, "SELECT count(*) FROM financial_correction WHERE order_id = :o")).isZero();
        // A correction that increases the difference stays a direct, audited correction.
        Placed more = codWithCash(live, p, "11.00");
        JsonNode larger = ok(adjust(live, more, "CORRECTION", "12.00", "Recounted"));
        assertThat(larger.get("status").asString()).isEqualTo("CONFIRMED");
        assertThat(column(more, "cash_received")).isEqualTo("12.00");
        assertThat(count(more, "SELECT count(*) FROM financial_correction WHERE order_id = :o")).isZero();
    }

    // ================================================================ (28)(29)(35) proposal unapplied; completion blocked; approval

    @Test
    void scenario28_29_35_aCashCorrectionWaitsForApprovalBlocksCompletionAndIsAudited() {
        Live live = orderableStore();
        Product p = product(live, "Synthetic rake", "9.00", 10);
        Placed o = codWithCash(live, p, "9.00");
        JsonNode pending = ok(adjust(live, o, "CORRECTION", "10.00", "Found the missing note"));
        assertThat(pending.get("status").asString()).isEqualTo("CONFIRMED");
        assertThat(pending.get("pendingCorrection").get("status").asString()).isEqualTo("PENDING");
        assertThat(actions(pending)).doesNotContain("RECORD_CASH_ADJUSTMENT");
        assertThat(column(o, "cash_received")).isEqualTo("9.00");
        // (29) Nothing else changes the cash and the order cannot complete while the correction waits.
        Response blocked = adjust(live, o, "ADDITIONAL_COLLECTED", "1.00", null);
        assertThat(blocked.status()).isEqualTo(409);
        assertThat(blocked.code()).isEqualTo("CORRECTION_PENDING");
        assertThat(adjust(live, o, "CORRECTION", "9.50", "Again").code()).isEqualTo("CORRECTION_PENDING");
        assertThat(column(o, "status")).isEqualTo("CONFIRMED");

        Admin admin = enrolledAdmin();
        String caseId = correctionCase(o);
        JsonNode view = admin.client().get(ESCALATIONS + "/" + caseId).body();
        assertThat(view.get("correction").get("kind").asString()).isEqualTo("CASH_AMOUNT");
        assertThat(view.get("correction").get("originalAmount").get("amount").asString()).isEqualTo("9.00");
        assertThat(view.get("correction").get("proposedAmount").get("amount").asString()).isEqualTo("10.00");
        assertThat(view.get("correction").get("differenceBefore").get("amount").asString()).isEqualTo("-1.00");
        assertThat(view.get("correction").get("differenceAfter").get("amount").asString()).isEqualTo("0.00");
        assertThat(actions(view)).contains("APPROVE_CORRECTION", "REJECT_CORRECTION").doesNotContain("RESOLVE");
        stepUp(admin);
        long v = view.get("version").asLong();
        Response generic = act(admin, caseId, Map.of("expectedVersion", v, "action", "RESOLVE", "note", "Done", "resolutionCode", "NO_FURTHER_ACTION"));
        assertThat(generic.code()).isEqualTo("ESCALATION_NOT_RESOLVABLE");
        assertThat(act(admin, caseId, Map.of("expectedVersion", v, "action", "APPROVE_CORRECTION")).status()).isEqualTo(422);
        JsonNode approved = ok(act(admin, caseId, Map.of("expectedVersion", v, "action", "APPROVE_CORRECTION", "note", "Bank slip checked")));
        assertThat(approved.get("status").asString()).isEqualTo("RESOLVED");
        assertThat(approved.get("resolutionCode").asString()).isEqualTo("CORRECTION_APPROVED");
        assertThat(column(o, "cash_received || '|' || status")).isEqualTo("10.00|COMPLETED");
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'CASH_CORRECTED' AND previous_amount = 9.00"
                + " AND amount_received = 10.00")).isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'CASH_COLLECTED' AND amount_received = 9.00"))
                .isEqualTo(1);
        // (35) Every step is recorded.
        assertThat(count(o, "SELECT count(*) FROM audit_event WHERE action = 'payment.correction_proposed' AND details ->> 'reference' = (SELECT reference FROM customer_order WHERE id = :o)"))
                .isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM audit_event WHERE action = 'payment.correction_approved' AND actor_id = '" + admin.id()
                + "' AND details ->> 'reference' = (SELECT reference FROM customer_order WHERE id = :o)")).isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM audit_event WHERE action = 'admin.order_escalation_approve_correction' AND target_id = '"
                + caseId + "'")).isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM order_status_history WHERE order_id = :o AND reason_code = 'CASH_CORRECTED' AND actor_type = 'ADMIN'"))
                .isEqualTo(1);
        assertThat(text(o, "SELECT status FROM financial_correction WHERE order_id = :o")).isEqualTo("APPROVED");
    }

    // ================================================================ (28) refund obligation reduction; rejection

    @Test
    void scenario28_refundReductionWaitsForApprovalAndARejectionAppliesNothing() {
        Live live = orderableStore();
        onlineMethod(live);
        Product p = product(live, "Synthetic lute", "12.50", 10);
        Placed o = paidCancelled(live, p, 2, "25.00");
        String refund = refundId(o, "CANCELLATION");
        assertThat(actions(detail(live, o).get("refunds").get(0))).contains("PROPOSE_CORRECTION");
        Response tooHigh = storeCmd(live, o, "refunds/" + refund + "/corrections", Map.of("proposedAmount", "25.00", "reason", "Shipping kept"));
        assertThat(tooHigh.status()).isEqualTo(422);
        assertThat(storeCmd(live, o, "refunds/" + refund + "/corrections", Map.of("proposedAmount", "20.00")).status()).isEqualTo(422);
        Response proposed = storeCmd(live, o, "refunds/" + refund + "/corrections", Map.of("proposedAmount", "20.00", "reason", "Customer kept one strap"));
        assertThat(proposed.status()).as(String.valueOf(proposed.body())).isEqualTo(201);
        assertThat(proposed.body().get("refunds").get(0).get("pendingCorrection").get("proposedAmount").get("amount").asString()).isEqualTo("20.00");
        Response initiate = storeCmd(live, o, "refunds/" + refund + "/progress", Map.of("action", "INITIATE"));
        assertThat(initiate.status()).isEqualTo(409);
        assertThat(initiate.code()).isEqualTo("CORRECTION_PENDING");
        assertThat(storeCmd(live, o, "refunds/" + refund + "/corrections", Map.of("proposedAmount", "10.00", "reason", "Again")).code())
                .isEqualTo("CORRECTION_PENDING");

        Admin admin = enrolledAdmin();
        stepUp(admin);
        String caseId = correctionCase(o);
        JsonNode rejected = ok(act(admin, caseId, Map.of("expectedVersion", caseVersion(admin, caseId), "action", "REJECT_CORRECTION",
                "note", "Customer returned everything")));
        assertThat(rejected.get("resolutionCode").asString()).isEqualTo("CORRECTION_REJECTED");
        assertThat(text(o, "SELECT CAST(amount AS text) || '|' || status FROM refund_obligation WHERE id = '" + refund + "'")).isEqualTo("25.00|REQUIRED");
        assertThat(text(o, "SELECT status FROM financial_correction WHERE order_id = :o")).isEqualTo("REJECTED");

        // A second proposal, approved: the original is closed and a CORRECTED obligation replaces it.
        assertThat(storeCmd(live, o, "refunds/" + refund + "/corrections", Map.of("proposedAmount", "20.00", "reason", "Customer kept one strap"))
                .status()).isEqualTo(201);
        String second = correctionCase(o);
        ok(act(admin, second, Map.of("expectedVersion", caseVersion(admin, second), "action", "APPROVE_CORRECTION", "note", "Agreed with customer")));
        assertThat(text(o, "SELECT status || '|' || closed_by_type || '|' || CAST(corrected_by_correction_id IS NOT NULL AS text)"
                + " FROM refund_obligation WHERE id = '" + refund + "'")).isEqualTo("CLOSED|ADMIN|true");
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND reason = 'CORRECTED' AND amount = 20.00 AND status = 'REQUIRED'"))
                .isEqualTo(1);
        String corrected = refundId(o, "CORRECTED");
        ok(storeCmd(live, o, "refunds/" + corrected + "/progress", Map.of("action", "INITIATE")));
    }

    // ================================================================ (30)(31) non-administrators and stale MFA are refused

    @Test
    void scenario30_31_onlyAnAdministratorWithRecentMfaMayDecide() {
        Live live = orderableStore();
        Product p = product(live, "Synthetic hoe", "9.00", 10);
        Placed o = codWithCash(live, p, "11.00");
        ok(adjust(live, o, "CORRECTION", "10.00", "Recounted"));
        String caseId = correctionCase(o);
        Map<String, Object> approve = Map.of("expectedVersion", 0, "action", "APPROVE_CORRECTION", "note", "Approve");
        // (30) Sellers and customers cannot act.
        assertThat(live.shop().seller().client().send(HttpMethod.POST, ESCALATIONS + "/" + caseId + "/actions", approve, idem()).status()).isIn(401, 403);
        assertThat(o.customer().send(HttpMethod.POST, ESCALATIONS + "/" + caseId + "/actions", approve, idem()).status()).isIn(401, 403);
        // (31) An administrator whose step-up is older than allowed is refused.
        Admin admin = enrolledAdmin();
        long v = caseVersion(admin, caseId);
        stepUp(admin);
        clock.advance(Duration.ofMinutes(6));
        Response stale = act(admin, caseId, Map.of("expectedVersion", v, "action", "APPROVE_CORRECTION", "note", "Approve"));
        assertThat(stale.status()).isEqualTo(403);
        assertThat(stale.code()).isEqualTo("MFA_STEP_UP_REQUIRED");
        assertThat(column(o, "cash_received")).isEqualTo("11.00");
        assertThat(text(o, "SELECT status FROM financial_correction WHERE order_id = :o")).isEqualTo("PENDING");
    }

    // ================================================================ (32) a stale proposal is refused

    @Test
    void scenario32_aCorrectionIsStaleOnceTheOrderChanged() {
        Live live = orderableStore();
        Product p = product(live, "Synthetic trowel", "9.00", 10);
        Placed o = codWithCash(live, p, "9.00");
        ok(adjust(live, o, "CORRECTION", "10.00", "Recounted"));
        // Synthetic fixture: the recorded cash itself changed after the proposal (review finding 4: staleness follows the affected
        // record, not unrelated order changes).
        ownerExecute("UPDATE customer_order SET cash_received = 9.50, version = version + 1 WHERE id = '" + o.orderId() + "'");
        Admin admin = enrolledAdmin();
        stepUp(admin);
        String caseId = correctionCase(o);
        Map<String, String> key = idem();
        Map<String, Object> body = Map.of("expectedVersion", caseVersion(admin, caseId), "action", "APPROVE_CORRECTION", "note", "Approve");
        Response stale = admin.client().send(HttpMethod.POST, ESCALATIONS + "/" + caseId + "/actions", body, key);
        assertThat(stale.status()).isEqualTo(409);
        assertThat(stale.code()).isEqualTo("CORRECTION_STALE");
        assertThat(text(o, "SELECT status FROM financial_correction WHERE order_id = :o")).isEqualTo("STALE");
        assertThat(column(o, "cash_received || '|' || status")).isEqualTo("9.50|CONFIRMED");
        assertThat(text(o, "SELECT status FROM order_escalation WHERE id = '" + caseId + "'")).isNotEqualTo("RESOLVED");
        // The refusal was not stored as a success: retrying cannot apply it.
        assertThat(admin.client().send(HttpMethod.POST, ESCALATIONS + "/" + caseId + "/actions", body, key).status()).isEqualTo(409);
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'CASH_CORRECTED'")).isZero();
        // The case can now be closed, and the seller may propose again.
        JsonNode closed = ok(act(admin, caseId, Map.of("expectedVersion", caseVersion(admin, caseId), "action", "RESOLVE", "note", "Stale",
                "resolutionCode", "NO_FURTHER_ACTION")));
        assertThat(closed.get("status").asString()).isEqualTo("RESOLVED");
        assertThat(adjust(live, o, "CORRECTION", "10.00", "Recounted again").status()).isEqualTo(200);
        assertThat(count(o, "SELECT count(*) FROM financial_correction WHERE order_id = :o AND status = 'PENDING'")).isEqualTo(1);
    }

    // ================================================================ (33) double approval applies once (real parallel threads)

    @Test
    void scenario33_concurrentApprovalsApplyTheCorrectionOnce() throws Exception {
        Live live = orderableStore();
        Product p = product(live, "Synthetic sieve", "9.00", 10);
        Placed o = codWithCash(live, p, "9.00");
        ok(adjust(live, o, "CORRECTION", "10.00", "Recounted"));
        Admin admin = enrolledAdmin();
        stepUp(admin);
        String caseId = correctionCase(o);
        long v = caseVersion(admin, caseId);
        Map<String, Object> body = Map.of("expectedVersion", v, "action", "APPROVE_CORRECTION", "note", "Approve");
        HttpClientSession c = admin.client();
        String path = ESCALATIONS + "/" + caseId + "/actions";
        List<Response> raced = concurrently(List.<Callable<Response>>of(() -> c.send(HttpMethod.POST, path, body, idem()),
                () -> c.send(HttpMethod.POST, path, body, idem()), () -> c.send(HttpMethod.POST, path, body, idem())));
        assertThat(raced.stream().filter(r -> r.status() == 200).count()).as(raced.toString()).isEqualTo(1);
        assertThat(raced.stream().filter(r -> r.status() == 409).count()).isEqualTo(2);
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'CASH_CORRECTED'")).isEqualTo(1);
        assertThat(column(o, "cash_received || '|' || status")).isEqualTo("10.00|COMPLETED");
        // A later approval of the decided correction is refused.
        assertThat(act(admin, caseId, Map.of("expectedVersion", caseVersion(admin, caseId), "action", "APPROVE_CORRECTION", "note", "Again"))
                .status()).isEqualTo(409);
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'CASH_CORRECTED'")).isEqualTo(1);
    }

    // ================================================================ (34) completed-order corrections keep COMPLETED and the records

    @Test
    void scenario34_correctionsOfCompletedOrdersKeepTheOrderCompletedAndTheOriginalRecords() {
        Live live = orderableStore();
        Product p = product(live, "Synthetic bucket", "9.00", 10);
        Placed o = codWithCash(live, p, "10.00");
        assertThat(column(o, "status")).isEqualTo("COMPLETED");
        assertThat(actions(detail(live, o))).contains("RECORD_CASH_ADJUSTMENT");
        // Any correction of a completed order is a proposal, even one that creates a difference.
        JsonNode pending = ok(adjust(live, o, "CORRECTION", "12.00", "Two extra notes found"));
        assertThat(pending.get("status").asString()).isEqualTo("COMPLETED");
        assertThat(column(o, "cash_received")).isEqualTo("10.00");
        Admin admin = enrolledAdmin();
        stepUp(admin);
        String caseId = correctionCase(o);
        ok(act(admin, caseId, Map.of("expectedVersion", caseVersion(admin, caseId), "action", "APPROVE_CORRECTION", "note", "Counted twice")));
        // The completion guard keeps cash_received = total; the corrected count is in the CASH_CORRECTED event.
        assertThat(column(o, "status || '|' || cash_received")).isEqualTo("COMPLETED|10.00");
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'CASH_CORRECTED' AND amount_received = 12.00"
                + " AND previous_amount = 10.00")).isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM order_payment_event WHERE order_id = :o AND kind = 'CASH_COLLECTED' AND amount_received = 10.00"))
                .isEqualTo(1);
        assertThat(count(o, "SELECT count(*) FROM refund_obligation WHERE order_id = :o AND reason = 'CASH_EXCESS' AND amount = 2.00"
                + " AND source_id = (SELECT id FROM order_payment_event WHERE order_id = :o AND kind = 'CASH_CORRECTED')")).isEqualTo(1);
        assertThat(detail(live, o).get("payment").get("cashExcessOwed").get("amount").asString()).isEqualTo("2.00");

        // A shortfall found after completion goes to an administrator case.
        Placed s = codWithCash(live, p, "10.00");
        ok(adjust(live, s, "CORRECTION", "8.00", "One note was fake"));
        String sCase = correctionCase(s);
        ok(act(admin, sCase, Map.of("expectedVersion", caseVersion(admin, sCase), "action", "APPROVE_CORRECTION", "note", "Confirmed")));
        assertThat(column(s, "status || '|' || cash_received")).isEqualTo("COMPLETED|10.00");
        assertThat(count(s, "SELECT count(*) FROM order_escalation WHERE order_id = :o AND kind = 'CASH_DIFFERENCE'"
                + " AND reason_code = 'POST_COMPLETION_SHORTFALL' AND status = 'OPEN'")).isEqualTo(1);
    }

    // ================================================================ (38) every new route is store- and customer-isolated

    @Test
    void scenario38_otherStoresAndCustomersCannotReachTheNewRoutes() {
        Live live = orderableStore();
        onlineMethod(live);
        policy(live, "EXCHANGES_7_DAYS");
        Product a = product(live, "Synthetic oboe", "10.00", 10);
        Product b = product(live, "Synthetic oboe case", "10.00", 10);
        Placed o = completedOnline(live, Map.of(a, 1), "10.00");
        String rid = inspected(live, o, "EXCHANGE", "CHANGED_MIND", 1);
        assertThat(propose(live, o, rid, Map.of(b, 1), "PICKUP", null).status()).isEqualTo(201);
        String pid = latestProposal(o);
        Placed paid = paidCancelled(live, a, 1, "10.00");
        String refund = refundId(paid, "CANCELLATION");

        // Another store's seller, through its own store path and through this store's path.
        Live other = orderableStore();
        HttpClientSession otherSeller = other.shop().seller().client();
        Map<String, Object> proposal = Map.of("expectedVersion", version(live, o), "items", List.of(Map.of("skuId", b.sku(), "quantity", 1)),
                "fulfillmentMethod", "PICKUP");
        Map<String, Object> correction = Map.of("expectedVersion", version(live, paid), "proposedAmount", "5.00", "reason", "Synthetic");
        for (String base : List.of(other.shop().base(), live.shop().base())) {
            assertThat(otherSeller.send(HttpMethod.POST, base + "/return-requests/" + rid + "/proposals", proposal, idem()).status()).as(base)
                    .isEqualTo(404);
            assertThat(otherSeller.send(HttpMethod.POST, base + "/refunds/" + refund + "/corrections", correction, idem()).status()).as(base)
                    .isEqualTo(404);
        }
        // Another customer of the same store, by this order's reference and with their own order's reference.
        Placed mineToo = completedOnline(live, Map.of(a, 1), "10.00");
        HttpClientSession stranger = mineToo.customer();
        for (String ref : List.of(o.reference(), mineToo.reference())) {
            String base = live.store() + "/orders/" + ref + "/return-requests/" + rid + "/proposals/" + pid;
            assertThat(stranger.send(HttpMethod.POST, base + "/acceptance", Map.of(), idem()).status()).as(ref).isEqualTo(404);
            assertThat(stranger.send(HttpMethod.POST, base + "/decline", Map.of(), idem()).status()).as(ref).isEqualTo(404);
        }
        // The same customer through another store's path.
        assertThat(o.customer().send(HttpMethod.POST, other.store() + "/orders/" + o.reference() + "/return-requests/" + rid + "/proposals/" + pid
                + "/acceptance", Map.of(), idem()).status()).isEqualTo(404);
        // Holiday administration is for administrators only.
        assertThat(otherSeller.send(HttpMethod.POST, HOLIDAYS, Map.of("date", "2033-01-01", "nameEn", "X", "sourceReference", "Y"), idem()).status())
                .isIn(401, 403);
        assertThat(stranger.send(HttpMethod.PUT, "/api/v1/admin/public-holiday-years/2033", Map.of("configured", true, "expectedVersion", 0),
                idem()).status()).isIn(401, 403);

        // Nothing changed.
        assertThat(text(o, "SELECT status FROM exchange_proposal WHERE order_id = :o")).isEqualTo("OPEN");
        assertThat(count(o, "SELECT count(*) FROM exchange_proposal WHERE order_id = :o")).isEqualTo(1);
        assertThat(count(paid, "SELECT count(*) FROM financial_correction WHERE order_id = :o")).isZero();
        assertThat(balance(live, b)).containsExactly(10, 0);
        // The owner and the customer can.
        assertThat(ok(accept(live, o, rid, pid, null)).get("replacementOrders").size()).isEqualTo(1);
    }
}
