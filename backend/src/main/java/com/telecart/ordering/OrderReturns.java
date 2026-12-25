package com.telecart.ordering;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.inventory.OrderReservations;
import com.telecart.platform.web.FieldValidationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Returns and exchanges of completed orders (SM-09; FR-RET-007 to FR-RET-011, RD-Q03, OI-100) and the inspection of goods
 * returned undelivered (FR-FUL-018, FR-INV-021, FR-INV-024). Every method runs in the caller's tenant transaction with the
 * order row locked first, the return row after it, then the inventory balances (ascending variant id).
 *
 * <p>Eligibility comes only from the server clock and the policy version stored with the order (immutable snapshot); a later
 * store policy change never alters it. Sellable units are restocked once per return line, at inspection, through a
 * SELLABLE_RETURN movement (unique per source line). Damaged, not-sellable and unreceived units never restock. An inspected
 * exchange (or faulty-product claim) is settled by a linked replacement order (RD-V02, {@link ExchangeProposals}) or resolved
 * as a refund while no proposal is open or accepted.
 *
 * <p>Refund value of a return (resolution): per line, cumulative allocation
 * {@code value(n) = round_half_up(line_total × n / quantity)} at the currency scale, so partial returns of one line add up to
 * exactly the line total and never more. The delivery fee is refunded proportionally (RD-V01): cumulative
 * {@code round_half_up(fee × returned merchandise value ÷ merchandise value)}, capped at the fee, never reduced for fault
 * (RD-U03). Order-level discounts are always
 * zero in the MVP (checkout writes discount_total = 0), so no discount allocation applies.
 */
@Component
class OrderReturns {

    static final Set<String> KINDS = Set.of("RETURN", "EXCHANGE", "FAULT_CLAIM");
    /** Kinds that refund the proportional delivery fee (RD-V01): an exchange never refunds the original fee. */
    static final Set<String> FEE_KINDS = Set.of("RETURN", "FAULT_CLAIM");
    /** SM-05 payment states in which the customer's money was received. */
    static final Set<String> MONEY_RECEIVED = Set.of("VERIFIED", "CASH_COLLECTED", "REFUND_PENDING", "PARTIALLY_REFUNDED", "REFUNDED");

    private final JdbcClient jdbc;
    private final OrderJournal journal;
    private final OrderRefunds refunds;
    private final OrderReservations reservations;
    private final AftersalesRecords aftersales;
    private final AuditRecorder audit;
    private final OrderEscalations escalations;

    OrderReturns(JdbcClient jdbc, OrderJournal journal, OrderRefunds refunds, OrderReservations reservations, AftersalesRecords aftersales,
                 AuditRecorder audit, OrderEscalations escalations) {
        this.escalations = escalations;
        this.jdbc = jdbc;
        this.journal = journal;
        this.refunds = refunds;
        this.reservations = reservations;
        this.aftersales = aftersales;
        this.audit = audit;
    }

    // ================================================================ customer

    /** submitReturnRequest (FR-RET-007, FR-RET-008): the customer's own completed order, within the period, one open request. */
    void submit(OrderRecords.Row o, AftersalesViews.ReturnRequestCreate body) {
        if (body == null || body.kind() == null || !KINDS.contains(body.kind())) {
            throw new FieldValidationException("kind", "VALIDATION_FAILED", "Choose return or exchange.");
        }
        boolean claim = "FAULT_CLAIM".equals(body.kind());
        if (body.reasonCode() == null || !(claim ? AftersalesRecords.FAULT_CLAIM_REASONS : AftersalesRecords.REASON_ORDER).contains(body.reasonCode())) {
            throw new FieldValidationException("reasonCode", "VALIDATION_FAILED", "Choose a reason from the list.");
        }
        // RD-V03: a faulty-product claim needs the description of the fault.
        String note = OrderSettlement.note(body.note(), "note", claim);
        if (body.items() == null || body.items().isEmpty() || body.items().size() > 100) {
            throw new FieldValidationException("items", "VALIDATION_FAILED", "Choose the items to return.");
        }
        if (o.replacement()) {
            throw OrderErrors.returnNotEligible(HttpStatus.CONFLICT, "REPLACEMENT_ORDER");
        }
        AftersalesRecords.Eligibility e = aftersales.eligibility(o);
        if (!e.completed()) {
            throw OrderErrors.returnNotEligible(HttpStatus.CONFLICT, "NOT_COMPLETED");
        }
        Instant now = journal.now();
        Instant deadline = claim ? null : e.deadline(body.reasonCode());
        if (claim) {
            // RD-V03: only after the 7-day period; within it the ordinary return with a standard-rule reason is the path.
            if (now.isBefore(e.standardUntil())) {
                throw OrderErrors.returnNotEligible(HttpStatus.UNPROCESSABLE_CONTENT, "USE_RETURN");
            }
        } else {
            if (deadline == null) {
                throw OrderErrors.returnNotEligible(HttpStatus.UNPROCESSABLE_CONTENT, "REASON_NOT_OFFERED");
            }
            if (!now.isBefore(deadline)) {
                throw OrderErrors.returnNotEligible(HttpStatus.CONFLICT, "WINDOW_ENDED");
            }
            if (!e.combination(body.kind(), body.reasonCode())) {
                throw OrderErrors.returnNotEligible(HttpStatus.UNPROCESSABLE_CONTENT, "KIND_NOT_OFFERED");
            }
        }
        if (e.openRequest()) {
            throw OrderErrors.returnRequestExists();
        }
        Set<UUID> seen = new HashSet<>();
        for (AftersalesViews.ReturnItemInput item : body.items()) {
            if (item == null || item.lineId() == null || !e.returnable().containsKey(item.lineId()) || !seen.add(item.lineId())) {
                throw new FieldValidationException("items", "VALIDATION_FAILED", "Choose items of this order, each once.");
            }
            if (item.quantity() == null || item.quantity() < 1) {
                throw new FieldValidationException("items", "VALIDATION_FAILED", "Enter how many units to return.");
            }
            int left = e.returnable().get(item.lineId());
            if (item.quantity() > left) {
                throw OrderErrors.returnQuantityExceeded(item.lineId(), left);
            }
        }
        UUID id = journal.newId();
        String basis = "CHANGED_MIND".equals(body.reasonCode()) ? "VOLUNTARY" : "STANDARD_RULES";
        jdbc.sql("""
                INSERT INTO return_request (id, store_id, order_id, customer_id, kind, status, reason_code, basis, note, policy_version_id,
                    return_preference, eligible_until, created_at)
                VALUES (:id, :s, :o, :c, :k, 'REQUESTED', :r, :b, :note, :p, :pref, :until, :now)
                """).param("id", id).param("s", o.storeId()).param("o", o.id()).param("c", o.customerId()).param("k", body.kind())
                .param("r", body.reasonCode()).param("b", basis).param("note", note).param("p", e.policy().versionId())
                .param("pref", e.policy().preference()).param("until", claim ? null : Timestamp.from(AftersalesRecords.lastMoment(deadline)))
                .param("now", Timestamp.from(now)).update();
        for (AftersalesViews.ReturnItemInput item : body.items()) {
            jdbc.sql("""
                    INSERT INTO return_request_line (id, store_id, return_id, order_line_id, quantity) VALUES (:id, :s, :r, :l, :q)
                    """).param("id", journal.newId()).param("s", o.storeId()).param("r", id).param("l", item.lineId()).param("q", item.quantity())
                    .update();
        }
        journal.bumpVersion(o.storeId(), o.id());
        journal.history(o.storeId(), o.id(), "RETURN", null, "REQUESTED", "CUSTOMER", o.customerId(), body.reasonCode(), null, now);
        audit.record(new AuditEntry(AuditEntry.ActorType.CUSTOMER, o.customerId(), o.storeId(), "order.return_requested", "return_request",
                id.toString(), AuditEntry.Outcome.SUCCESS, body.reasonCode(), Map.of("reference", o.reference(), "kind", body.kind(),
                "basis", basis)));
        journal.event("ordering.return.requested", o.storeId(), o.id(), Map.of());
    }

    // ================================================================ seller

    /** decideReturnRequest (FR-RET-009): Requested → Approved or Declined (reason required). */
    void decide(OrderRecords.Row o, AftersalesRecords.ReturnRow r, UUID sellerId, AftersalesViews.ReturnDecisionRequest body) {
        String decision = body.decision();
        if (!"APPROVE".equals(decision) && !"DECLINE".equals(decision)) {
            throw new FieldValidationException("decision", "VALIDATION_FAILED", "Approve or decline the request.");
        }
        String note = OrderSettlement.note(body.note(), "note", "DECLINE".equals(decision));
        require(r, "REQUESTED");
        String to = "APPROVE".equals(decision) ? "APPROVED" : "DECLINED";
        Instant now = journal.now();
        update(o, r, "REQUESTED", to, "decision_note = :note, decided_by = :by, decided_at = :now", Map.of("now", Timestamp.from(now), "by",
                sellerId), note);
        finish(o, r, "REQUESTED", to, sellerId, decision, note, now);
        if ("FAULT_CLAIM".equals(r.kind()) && "DECLINED".equals(to)) {
            // RD-V03: every declined faulty-product claim goes to an administrator (same transaction).
            escalations.open(o, "FAULT_CLAIM_DECLINED", "SELLER_DECLINED", null, AuditEntry.ActorType.SELLER, sellerId);
        }
        journal.customerNotice(o.storeId(), o.id(), "APPROVED".equals(to) ? "RETURN_APPROVED" : "RETURN_DECLINED", Map.of());
    }

    /** recordReturnReceipt (FR-RET-010): Approved → Goods received with the units received per line (0 to requested, each line once). */
    void receipt(OrderRecords.Row o, AftersalesRecords.ReturnRow r, UUID sellerId, AftersalesViews.ReturnReceiptRequest body) {
        require(r, "APPROVED");
        Map<UUID, AftersalesRecords.ReturnLineRow> lines = byOrderLine(r);
        Map<UUID, Integer> received = new HashMap<>();
        for (AftersalesViews.ReceivedItem item : body.items() == null ? List.<AftersalesViews.ReceivedItem>of() : body.items()) {
            AftersalesRecords.ReturnLineRow line = item == null || item.lineId() == null ? null : lines.get(item.lineId());
            if (line == null || received.containsKey(line.orderLineId())) {
                throw new FieldValidationException("items", "VALIDATION_FAILED", "Give every returned item once.");
            }
            if (item.receivedQuantity() == null || item.receivedQuantity() < 0 || item.receivedQuantity() > line.quantity()) {
                throw new FieldValidationException("items", "VALIDATION_FAILED", "Enter between 0 and the units requested.");
            }
            received.put(line.orderLineId(), item.receivedQuantity());
        }
        if (received.size() != lines.size()) {
            throw new FieldValidationException("items", "VALIDATION_FAILED", "Give every returned item once.");
        }
        Instant now = journal.now();
        update(o, r, "APPROVED", "GOODS_RECEIVED", "received_at = :now", Map.of("now", Timestamp.from(now)), null);
        for (AftersalesRecords.ReturnLineRow line : lines.values()) {
            jdbc.sql("UPDATE return_request_line SET received_quantity = :q WHERE store_id = :s AND id = :id AND received_quantity IS NULL")
                    .param("q", received.get(line.orderLineId())).param("s", o.storeId()).param("id", line.id()).update();
        }
        finish(o, r, "APPROVED", "GOODS_RECEIVED", sellerId, "RECORD_RECEIPT", null, now);
    }

    /**
     * recordReturnInspection (FR-RET-011, FR-INV-024): Goods received → Inspected; per line sellable + not sellable = received.
     * Sellable units restock once (SELLABLE_RETURN, unique per return line); the line record is the not-sellable record.
     */
    void inspect(OrderRecords.Row o, AftersalesRecords.ReturnRow r, UUID sellerId, AftersalesViews.ReturnInspection body) {
        require(r, "GOODS_RECEIVED");
        Map<UUID, AftersalesRecords.ReturnLineRow> lines = byOrderLine(r);
        Map<UUID, int[]> split = new HashMap<>();
        for (AftersalesViews.InspectionItem item : body.items() == null ? List.<AftersalesViews.InspectionItem>of() : body.items()) {
            AftersalesRecords.ReturnLineRow line = item == null || item.lineId() == null ? null : lines.get(item.lineId());
            if (line == null || split.containsKey(line.orderLineId())) {
                throw new FieldValidationException("items", "VALIDATION_FAILED", "Give every returned item once.");
            }
            if (item.sellableQuantity() == null || item.notSellableQuantity() == null || item.sellableQuantity() < 0
                    || item.notSellableQuantity() < 0 || item.sellableQuantity() + item.notSellableQuantity() != line.received()) {
                throw new FieldValidationException("items", "VALIDATION_FAILED", "Sellable and not sellable units must add up to the units received.");
            }
            split.put(line.orderLineId(), new int[]{item.sellableQuantity(), item.notSellableQuantity()});
        }
        if (split.size() != lines.size()) {
            throw new FieldValidationException("items", "VALIDATION_FAILED", "Give every returned item once.");
        }
        Instant now = journal.now();
        update(o, r, "GOODS_RECEIVED", "INSPECTED", "inspected_at = :now", Map.of("now", Timestamp.from(now)), null);
        int restocked = 0;
        // Ascending variant id: the inventory lock order.
        List<AftersalesRecords.ReturnLineRow> ordered = lines.values().stream()
                .sorted((a, b) -> a.variantId().compareTo(b.variantId())).toList();
        for (AftersalesRecords.ReturnLineRow line : ordered) {
            int[] q = split.get(line.orderLineId());
            int updated = jdbc.sql("""
                    UPDATE return_request_line SET sellable_quantity = :sq, not_sellable_quantity = :nq
                     WHERE store_id = :s AND id = :id AND sellable_quantity IS NULL
                    """).param("sq", q[0]).param("nq", q[1]).param("s", o.storeId()).param("id", line.id()).update();
            if (updated == 1 && reservations.restockSellableReturn(o.storeId(), o.id(), line.id(), r.id(), line.variantId(), q[0], sellerId)) {
                restocked += q[0];
            }
        }
        finish(o, r, "GOODS_RECEIVED", "INSPECTED", sellerId, "RECORD_INSPECTION", null, now);
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), "inventory.return_restocked", "return_request",
                r.id().toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("reference", o.reference(), "units", restocked)));
    }

    /**
     * resolveReturnRequest: Inspected → Resolved. With money received: a RETURN obligation for the received units' value plus,
     * for RETURN and FAULT_CLAIM, the proportional delivery fee (RD-V01); payment → Refund pending. Without money received:
     * NO_PAYMENT_RECEIVED. An EXCHANGE or FAULT_CLAIM may be resolved this way only while no proposal is OPEN or ACCEPTED
     * (EXCHANGE_IN_PROGRESS) and none completed; the refund then deducts any EXCHANGE_DIFFERENCE already created for the request,
     * so the credit is never refunded twice (PROMPT-017.1 §2.4).
     */
    void resolve(OrderRecords.Row o, AftersalesRecords.ReturnRow r, UUID sellerId, String rawNote) {
        String note = OrderSettlement.note(rawNote, "note", false);
        require(r, "INSPECTED");
        BigDecimal alreadyDifference = BigDecimal.ZERO;
        if (!"RETURN".equals(r.kind())) {
            List<AftersalesRecords.ProposalRow> proposals = aftersales.proposals(o.storeId(), r.id());
            if (proposals.stream().anyMatch(AftersalesRecords.ProposalRow::live)) {
                throw OrderErrors.exchangeInProgress();
            }
            if (proposals.stream().anyMatch(p -> "COMPLETED".equals(p.status()))) {
                throw OrderErrors.invalidTransition("EXCHANGED");
            }
            alreadyDifference = exchangeDifferences(o, r.id());
        }
        Instant now = journal.now();
        UUID refundId = null;
        String resolution;
        if (!MONEY_RECEIVED.contains(o.paymentStatus())) {
            resolution = "NO_PAYMENT_RECEIVED";
        } else {
            OrderRefunds.Breakdown full = value(o, r);
            BigDecimal merchandise = full.merchandise().subtract(alreadyDifference).max(BigDecimal.ZERO).setScale(2, RoundingMode.UNNECESSARY);
            OrderRefunds.Breakdown value = new OrderRefunds.Breakdown(merchandise, full.deliveryFee());
            BigDecimal amount = value.merchandise().add(value.deliveryFee());
            // Nothing received (or nothing of value): no obligation, said plainly rather than as a refund.
            resolution = amount.signum() > 0 ? "REFUND" : "NOTHING_RECEIVED";
            if (amount.signum() > 0) {
                refundId = refunds.create(o, "RETURN", r.id(), o.currency(), amount, value, fault(r), "SELLER", sellerId, now);
                String from = o.paymentStatus();
                if (Set.of("VERIFIED", "CASH_COLLECTED", "PARTIALLY_REFUNDED", "REFUNDED").contains(from)) {
                    int updated = jdbc.sql("""
                            UPDATE customer_order SET payment_status = 'REFUND_PENDING', version = version + 1
                             WHERE store_id = :s AND id = :id AND payment_status = :from
                            """).param("s", o.storeId()).param("id", o.id()).param("from", from).update();
                    if (updated != 1) {
                        throw new IllegalStateException("Order " + o.id() + " changed concurrently");
                    }
                    journal.history(o.storeId(), o.id(), "PAYMENT", from, "REFUND_PENDING", "SELLER", sellerId, "RETURN", null, now);
                }
            }
        }
        Map<String, Object> p = new HashMap<>();
        p.put("now", Timestamp.from(now));
        p.put("res", resolution);
        p.put("f", refundId);
        update(o, r, "INSPECTED", "RESOLVED", "resolved_at = :now, resolution = :res, refund_obligation_id = :f", p, null);
        finish(o, r, "INSPECTED", "RESOLVED", sellerId, resolution, note, now);
        journal.customerNotice(o.storeId(), o.id(), "RETURN_RESOLVED", Map.of());
    }

    /**
     * recordUndeliveredInspection (FR-FUL-018, FR-INV-021, FR-INV-024): goods returned undelivered are inspected once per order
     * line (sellable + not sellable = line quantity, deducted at dispatch); sellable units restock once. The RETURNED_UNDELIVERED
     * obligation is unchanged.
     */
    void inspectUndelivered(OrderRecords.Row o, UUID sellerId, AftersalesViews.ReturnInspection body) {
        if (!OrderGuards.mayInspectUndelivered(o)) {
            throw OrderErrors.invalidTransition(o.status());
        }
        Map<UUID, AftersalesRecords.LineRow> lines = new HashMap<>();
        aftersales.lines(o.storeId(), o.id()).forEach(l -> lines.put(l.id(), l));
        Map<UUID, int[]> split = new HashMap<>();
        for (AftersalesViews.InspectionItem item : body.items() == null ? List.<AftersalesViews.InspectionItem>of() : body.items()) {
            AftersalesRecords.LineRow line = item == null || item.lineId() == null ? null : lines.get(item.lineId());
            if (line == null || split.containsKey(line.id())) {
                throw new FieldValidationException("items", "VALIDATION_FAILED", "Give every item of the order once.");
            }
            if (item.sellableQuantity() == null || item.notSellableQuantity() == null || item.sellableQuantity() < 0
                    || item.notSellableQuantity() < 0 || item.sellableQuantity() + item.notSellableQuantity() != line.quantity()) {
                throw new FieldValidationException("items", "VALIDATION_FAILED", "Sellable and not sellable units must add up to the units sent.");
            }
            split.put(line.id(), new int[]{item.sellableQuantity(), item.notSellableQuantity()});
        }
        if (split.size() != lines.size()) {
            throw new FieldValidationException("items", "VALIDATION_FAILED", "Give every item of the order once.");
        }
        Instant now = journal.now();
        int updated = jdbc.sql("""
                UPDATE customer_order SET inspection_pending = false, version = version + 1
                 WHERE store_id = :s AND id = :id AND inspection_pending = true AND end_reason = 'RETURNED_UNDELIVERED'
                """).param("s", o.storeId()).param("id", o.id()).update();
        if (updated != 1) {
            throw OrderErrors.invalidTransition(o.status());
        }
        int restocked = 0;
        for (AftersalesRecords.LineRow line : lines.values().stream().sorted((a, b) -> a.variantId().compareTo(b.variantId())).toList()) {
            int[] q = split.get(line.id());
            UUID inspectionId = journal.newId();
            jdbc.sql("""
                    INSERT INTO undelivered_goods_inspection (id, store_id, order_id, order_line_id, sellable_quantity, not_sellable_quantity,
                        inspected_by, inspected_at)
                    VALUES (:id, :s, :o, :l, :sq, :nq, :by, :now)
                    """).param("id", inspectionId).param("s", o.storeId()).param("o", o.id()).param("l", line.id()).param("sq", q[0])
                    .param("nq", q[1]).param("by", sellerId).param("now", Timestamp.from(now)).update();
            if (reservations.restockSellableReturn(o.storeId(), o.id(), inspectionId, null, line.variantId(), q[0], sellerId)) {
                restocked += q[0];
            }
        }
        journal.history(o.storeId(), o.id(), "FULFILLMENT", "RETURNED_TO_SELLER", "RETURNED_TO_SELLER", "SELLER", sellerId, "INSPECTED", null, now);
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), "fulfillment.undelivered_inspected", "customer_order",
                o.id().toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("reference", o.reference(), "units", restocked)));
    }

    // ================================================================ value

    /**
     * The merchandise value of this request's received units (cumulative allocation over the earlier resolved requests) and,
     * for RETURN and FAULT_CLAIM, the proportional delivery fee (RD-V01): F = the order's delivery fee, M = merchandise total −
     * discounts, V = cumulative merchandise value of the units returned for refund (RETURN/FAULT_CLAIM resolutions with REFUND,
     * plus this one). fee_after = round_half_up(F × V_after / M) at the currency scale, capped at F (exactly F once every unit is
     * back); this fee = max(0, fee_after − fee already allocated on earlier RETURN obligations). With M = 0 the whole fee goes
     * with the last unit. Exchanged units are never part of V, and an exchange carries no fee. Settled obligations never change.
     */
    OrderRefunds.Breakdown value(OrderRecords.Row o, AftersalesRecords.ReturnRow r) {
        int scale = "KHR".equals(o.currency()) ? 0 : 2;
        List<AftersalesRecords.ReturnRow> all = aftersales.returns(o.storeId(), o.id());
        Map<UUID, Integer> before = new HashMap<>();
        Map<UUID, Integer> refundedBefore = new HashMap<>();
        for (AftersalesRecords.ReturnRow other : all) {
            if (other.id().equals(r.id()) || !(("RESOLVED".equals(other.status())) || credited(o, other))) {
                continue;
            }
            // Units of zero value resolved with nothing to refund still count as returned (M = 0: the fee goes with the last unit).
            boolean forRefund = FEE_KINDS.contains(other.kind()) && Set.of("REFUND", "NOTHING_RECEIVED").contains(other.resolution());
            for (AftersalesRecords.ReturnLineRow l : other.lines()) {
                int units = l.received() == null ? 0 : l.received();
                before.merge(l.orderLineId(), units, Integer::sum);
                if (forRefund) {
                    refundedBefore.merge(l.orderLineId(), units, Integer::sum);
                }
            }
        }
        BigDecimal merchandise = BigDecimal.ZERO;
        for (AftersalesRecords.ReturnLineRow l : r.lines()) {
            int b = before.getOrDefault(l.orderLineId(), 0);
            int a = b + (l.received() == null ? 0 : l.received());
            merchandise = merchandise.add(cumulative(l.lineTotal(), a, l.lineQuantity(), scale)).subtract(cumulative(l.lineTotal(), b,
                    l.lineQuantity(), scale));
        }
        BigDecimal fee = BigDecimal.ZERO;
        BigDecimal f = o.deliveryFee() == null ? BigDecimal.ZERO : o.deliveryFee();
        if (FEE_KINDS.contains(r.kind()) && f.signum() > 0) {
            Map<UUID, Integer> refundedAfter = new HashMap<>(refundedBefore);
            r.lines().forEach(l -> refundedAfter.merge(l.orderLineId(), l.received() == null ? 0 : l.received(), Integer::sum));
            List<AftersalesRecords.LineRow> lines = aftersales.lines(o.storeId(), o.id());
            boolean allBack = lines.stream().allMatch(line -> refundedAfter.getOrDefault(line.id(), 0) >= line.quantity());
            BigDecimal m = o.merchandiseTotal().subtract(o.discountTotal());
            BigDecimal feeAfter;
            if (allBack) {
                feeAfter = f;
            } else if (m.signum() > 0) {
                BigDecimal v = BigDecimal.ZERO;
                for (AftersalesRecords.LineRow line : lines) {
                    v = v.add(cumulative(line.lineTotal(), refundedAfter.getOrDefault(line.id(), 0), line.quantity(), scale));
                }
                feeAfter = f.multiply(v).divide(m, scale, RoundingMode.HALF_UP).min(f);
            } else {
                feeAfter = BigDecimal.ZERO;
            }
            BigDecimal feeBefore = jdbc.sql("""
                    SELECT COALESCE(sum(delivery_fee_amount), 0) FROM refund_obligation
                     WHERE store_id = :s AND order_id = :o AND reason = 'RETURN' AND delivery_fee_amount IS NOT NULL
                    """).param("s", o.storeId()).param("o", o.id()).query(BigDecimal.class).single();
            fee = feeAfter.min(f).subtract(feeBefore).max(BigDecimal.ZERO);
        }
        return new OrderRefunds.Breakdown(merchandise.setScale(2, RoundingMode.UNNECESSARY), fee.setScale(2, RoundingMode.HALF_UP));
    }

    /**
     * Review finding 5: an INSPECTED exchange (or fault claim) whose proposal was ACCEPTED or COMPLETED has already credited its
     * received units, so those units count in the cumulative allocation of later requests (no line over- or under-allocated by a
     * rounding unit).
     */
    private boolean credited(OrderRecords.Row o, AftersalesRecords.ReturnRow other) {
        return "INSPECTED".equals(other.status()) && Set.of("EXCHANGE", "FAULT_CLAIM").contains(other.kind())
                && aftersales.proposals(o.storeId(), other.id()).stream().anyMatch(p -> Set.of("ACCEPTED", "COMPLETED").contains(p.status()));
    }

    /** EXCHANGE_DIFFERENCE already owed for the request's proposals (an approved correction's amount replaces a corrected one). */
    BigDecimal exchangeDifferences(OrderRecords.Row o, UUID returnId) {
        return jdbc.sql("""
                SELECT COALESCE(sum(CASE WHEN f.corrected_by_correction_id IS NULL THEN f.amount
                                         ELSE (SELECT c.proposed_amount FROM financial_correction c
                                                WHERE c.store_id = f.store_id AND c.id = f.corrected_by_correction_id) END), 0)
                  FROM refund_obligation f JOIN exchange_proposal p ON p.store_id = f.store_id AND p.id = f.source_id
                 WHERE f.store_id = :s AND f.order_id = :o AND f.reason = 'EXCHANGE_DIFFERENCE' AND p.return_request_id = :r
                """).param("s", o.storeId()).param("o", o.id()).param("r", returnId).query(BigDecimal.class).single();
    }

    static BigDecimal cumulative(BigDecimal lineTotal, int units, int quantity, int scale) {
        if (units <= 0) {
            return BigDecimal.ZERO.setScale(scale, RoundingMode.UNNECESSARY);
        }
        return lineTotal.multiply(BigDecimal.valueOf(Math.min(units, quantity))).divide(BigDecimal.valueOf(quantity), scale, RoundingMode.HALF_UP);
    }

    // ================================================================ shared

    private static String fault(AftersalesRecords.ReturnRow r) {
        return "CHANGED_MIND".equals(r.reasonCode()) ? "CUSTOMER" : "SELLER";
    }

    private static Map<UUID, AftersalesRecords.ReturnLineRow> byOrderLine(AftersalesRecords.ReturnRow r) {
        Map<UUID, AftersalesRecords.ReturnLineRow> m = new HashMap<>();
        r.lines().forEach(l -> m.put(l.orderLineId(), l));
        return m;
    }

    private static void require(AftersalesRecords.ReturnRow r, String state) {
        if (!state.equals(r.status())) {
            throw OrderErrors.invalidTransition(r.status());
        }
    }

    private void update(OrderRecords.Row o, AftersalesRecords.ReturnRow r, String from, String to, String set, Map<String, Object> params,
                        String note) {
        var spec = jdbc.sql("UPDATE return_request SET status = :to, " + set + ", version = version + 1"
                + " WHERE store_id = :s AND order_id = :o AND id = :id AND status = :from").param("to", to).param("s", o.storeId())
                .param("o", o.id()).param("id", r.id()).param("from", from);
        if (set.contains(":note")) {
            spec = spec.param("note", note);
        }
        for (Map.Entry<String, Object> e : params.entrySet()) {
            spec = spec.param(e.getKey(), e.getValue());
        }
        if (spec.update() != 1) {
            throw new IllegalStateException("Return " + r.id() + " changed concurrently");
        }
    }

    private void finish(OrderRecords.Row o, AftersalesRecords.ReturnRow r, String from, String to, UUID sellerId, String reason, String note,
                        Instant now) {
        journal.bumpVersion(o.storeId(), o.id());
        journal.history(o.storeId(), o.id(), "RETURN", from, to, "SELLER", sellerId, reason, note, now);
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), "order.return_" + to.toLowerCase(), "return_request",
                r.id().toString(), AuditEntry.Outcome.SUCCESS, reason, Map.of("reference", o.reference(), "from", from)));
    }
}
