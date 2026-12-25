package com.telecart.ordering;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.platform.web.FieldValidationException;
import com.telecart.seller.SellerStanding;
import com.telecart.store.StoreCheckoutTerms;
import com.telecart.store.StoreViews;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * The administrator's case queue (OI-097, FR-PAY-027, OI-095, FR-RET-020, OI-098; SCR-ADM-003). Runs in platform scope (the
 * caller wraps it in {@code TenantTransactions.inPlatformScope}); every detail view is audited. A case action never changes
 * an amount, a payment verification or stock: it acknowledges, notes, resolves (only once the underlying condition is
 * resolved) or moves a disputed refund through SM-10. The view is case-bound: no customer contact details, address or payment
 * account numbers. Lock order: the order row, then the case row, then the refund row.
 */
@Component
class AdminEscalations {

    static final Set<String> ACTIONS = Set.of("ACKNOWLEDGE", "NOTE", "RESOLVE", "ESCALATE_REFUND", "CLOSE_REFUND", "APPROVE_CORRECTION",
            "REJECT_CORRECTION");
    static final Set<String> RESOLUTIONS = Set.of("SELLER_RESOLVED", "ORDER_ENDED", "REFUND_CLOSED", "NO_FURTHER_ACTION", "REFERRED_TO_SUPPORT");

    /** An action's answer; {@code refusal} (a stale correction) is raised after the transaction committed. */
    record ActResult(AftersalesViews.OrderEscalationView view, com.telecart.platform.web.BusinessRuleViolation refusal) {
    }
    static final Set<String> STATUS_FILTERS = Set.of("ACTIVE", "OPEN", "ACKNOWLEDGED", "RESOLVED");

    record CaseRow(UUID id, UUID storeId, UUID orderId, String kind, String status, String reasonCode, UUID refundId, Instant openedAt,
                   String resolutionCode, String resolutionNote, Instant resolvedAt, long version, UUID correctionId) {
    }

    private static final String COLUMNS = """
            e.id, e.store_id, e.order_id, e.kind, e.status, e.reason_code, e.refund_obligation_id, e.opened_at, e.resolution_code,
            e.resolution_note, e.resolved_at, e.version, e.correction_id
            """;

    private final JdbcClient jdbc;
    private final OrderRecords records;
    private final AftersalesRecords aftersales;
    private final OrderRefunds refunds;
    private final OrderJournal journal;
    private final AuditRecorder audit;
    private final StoreCheckoutTerms terms;
    private final SellerStanding standing;
    private final FinancialCorrections corrections;

    AdminEscalations(JdbcClient jdbc, OrderRecords records, AftersalesRecords aftersales, OrderRefunds refunds, OrderJournal journal,
                     AuditRecorder audit, StoreCheckoutTerms terms, SellerStanding standing, FinancialCorrections corrections) {
        this.corrections = corrections;
        this.jdbc = jdbc;
        this.records = records;
        this.aftersales = aftersales;
        this.refunds = refunds;
        this.journal = journal;
        this.audit = audit;
        this.terms = terms;
        this.standing = standing;
    }

    AftersalesViews.OrderEscalationPage list(String status, String kind, int limit, int offset) {
        String st = status == null ? "ACTIVE" : status;
        List<CaseRow> rows = jdbc.sql("SELECT " + COLUMNS + """
                 FROM order_escalation e
                 WHERE ((:st = 'ACTIVE' AND e.status <> 'RESOLVED') OR e.status = :st) AND (CAST(:k AS varchar) IS NULL OR e.kind = :k)
                 ORDER BY e.opened_at, e.id LIMIT :lim OFFSET :off
                """).param("st", st).param("k", kind).param("lim", limit + 1).param("off", offset).query(AdminEscalations::caseRow).list();
        List<AftersalesViews.OrderEscalationSummary> items = new ArrayList<>();
        for (CaseRow c : rows.stream().limit(limit).toList()) {
            OrderRecords.Row o = records.byId(c.storeId(), c.orderId(), false).orElseThrow();
            Optional<StoreCheckoutTerms.Terms> t = terms.terms(c.storeId());
            items.add(new AftersalesViews.OrderEscalationSummary(c.id(), c.kind(), c.status(), c.reasonCode(), c.storeId(),
                    t.map(StoreCheckoutTerms.Terms::name).orElse(null), o.id(), o.reference(), o.status(), o.paymentStatus(),
                    t.map(x -> standing.restriction(x.sellerId())).orElse(null), c.openedAt(), o.s().stockHoldDeadline(), o.s().stockReleasedAt()));
        }
        return new AftersalesViews.OrderEscalationPage(items, rows.size() > limit ? CustomerOrderService.OrderCursor.encode(offset + limit) : null);
    }

    /** getOrderEscalation: audited (admin.order_escalation_viewed). */
    AftersalesViews.OrderEscalationView view(UUID adminId, UUID escalationId) {
        CaseRow c = find(escalationId, false).orElseThrow(OrderErrors::notFound);
        audit.record(new AuditEntry(AuditEntry.ActorType.ADMIN, adminId, c.storeId(), "admin.order_escalation_viewed", "order_escalation",
                c.id().toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("kind", c.kind())));
        return detail(c);
    }

    /** actOnOrderEscalation: version-checked; the order row is locked first, then the case. */
    ActResult act(UUID adminId, UUID escalationId, AftersalesViews.OrderEscalationAction body) {
        if (body == null || body.expectedVersion() == null || body.expectedVersion() < 0) {
            throw new FieldValidationException("expectedVersion", "VALIDATION_FAILED", "Refresh the case and try again.");
        }
        if (body.action() == null || !ACTIONS.contains(body.action())) {
            throw new FieldValidationException("action", "VALIDATION_FAILED", "Choose an action from the list.");
        }
        String note = OrderSettlement.note(body.note(), "note", true);
        if ("RESOLVE".equals(body.action()) && (body.resolutionCode() == null || !RESOLUTIONS.contains(body.resolutionCode()))) {
            throw new FieldValidationException("resolutionCode", "VALIDATION_FAILED", "Choose how the case was resolved.");
        }
        CaseRow peek = find(escalationId, false).orElseThrow(OrderErrors::notFound);
        OrderRecords.Row o = records.byId(peek.storeId(), peek.orderId(), true).orElseThrow(OrderErrors::notFound);
        CaseRow c = find(escalationId, true).orElseThrow(OrderErrors::notFound);
        if (c.version() != body.expectedVersion()) {
            throw OrderErrors.escalationChanged(c.version());
        }
        if ("RESOLVED".equals(c.status())) {
            throw OrderErrors.invalidTransition(c.status());
        }
        Instant now = journal.now();
        com.telecart.platform.web.BusinessRuleViolation refusal = null;
        switch (body.action()) {
            case "ACKNOWLEDGE" -> {
                if (!"OPEN".equals(c.status())) {
                    throw OrderErrors.invalidTransition(c.status());
                }
                update(c, "status = 'ACKNOWLEDGED', acknowledged_by = :by, acknowledged_at = :now", adminId, now, null, null);
            }
            case "NOTE" -> update(c, "status = status", adminId, now, null, null);
            case "RESOLVE" -> {
                if (!resolvable(c, o, body.resolutionCode())) {
                    throw OrderErrors.escalationNotResolvable();
                }
                update(c, "status = 'RESOLVED', resolved_by = :by, resolved_at = :now, resolution_code = :code, resolution_note = :note",
                        adminId, now, body.resolutionCode(), note);
            }
            case "APPROVE_CORRECTION", "REJECT_CORRECTION" -> {
                // RD-V07: lock order (above) → correction → case (above, the case row lock was taken after the order).
                if (!"FINANCIAL_CORRECTION".equals(c.kind()) || c.correctionId() == null) {
                    throw OrderErrors.invalidTransition(c.kind());
                }
                boolean approve = "APPROVE_CORRECTION".equals(body.action());
                FinancialCorrections.Decision d = corrections.decide(o, c.correctionId(), approve, adminId, note);
                refusal = d.refusal();
                if (refusal == null) {
                    update(c, "status = 'RESOLVED', resolved_by = :by, resolved_at = :now, resolution_code = :code, resolution_note = :note",
                            adminId, now, approve ? "CORRECTION_APPROVED" : "CORRECTION_REJECTED", note);
                } else {
                    update(c, "status = status", adminId, now, null, null);
                }
            }
            default -> {
                if (!"REFUND_DISPUTE".equals(c.kind()) || c.refundId() == null) {
                    throw OrderErrors.invalidTransition(c.kind());
                }
                AftersalesRecords.RefundRow f = aftersales.refund(c.storeId(), c.refundId(), true).orElseThrow(OrderErrors::notFound);
                if ("ESCALATE_REFUND".equals(body.action())) {
                    refunds.adminEscalate(o, f, adminId, note);
                } else {
                    refunds.adminClose(o, f, adminId, note);
                }
                update(c, "status = status", adminId, now, null, null);
            }
        }
        jdbc.sql("""
                INSERT INTO order_escalation_note (id, store_id, escalation_id, admin_id, action, note, created_at)
                VALUES (:id, :s, :e, :a, :act, :note, :now)
                """).param("id", journal.newId()).param("s", c.storeId()).param("e", c.id()).param("a", adminId).param("act", body.action())
                .param("note", note).param("now", Timestamp.from(now)).update();
        audit.record(new AuditEntry(AuditEntry.ActorType.ADMIN, adminId, c.storeId(), "admin.order_escalation_" + body.action().toLowerCase(),
                "order_escalation", c.id().toString(), refusal == null ? AuditEntry.Outcome.SUCCESS : AuditEntry.Outcome.REFUSED,
                body.resolutionCode(), Map.of("kind", c.kind(), "reference", o.reference())));
        return new ActResult(detail(find(escalationId, false).orElseThrow()), refusal);
    }

    /** ESCALATION_NOT_RESOLVABLE unless the underlying condition is resolved (NO_FURTHER_ACTION only for lockdown and overdue). */
    boolean resolvable(CaseRow c, OrderRecords.Row o, String code) {
        if ("NO_FURTHER_ACTION".equals(code) && Set.of("SELLER_LOCKDOWN", "REFUND_OVERDUE").contains(c.kind())) {
            return true;
        }
        // RD-V03: a declined faulty-product claim is referred to support or closed; the administrator changes no money or stock.
        if ("FAULT_CLAIM_DECLINED".equals(c.kind())) {
            return "REFERRED_TO_SUPPORT".equals(code) || "NO_FURTHER_ACTION".equals(code);
        }
        // RD-V07: a correction case is decided by APPROVE_CORRECTION or REJECT_CORRECTION; RESOLVE only once it is stale.
        if ("FINANCIAL_CORRECTION".equals(c.kind())) {
            return "NO_FURTHER_ACTION".equals(code) && c.correctionId() != null && aftersales.correction(c.storeId(), c.correctionId(), false)
                    .map(x -> "STALE".equals(x.status())).orElse(false);
        }
        if ("REFERRED_TO_SUPPORT".equals(code)) {
            return false;
        }
        return switch (c.kind()) {
            case "PAYMENT_RECONCILIATION", "PAYMENT_MISMATCH" -> !OrderGuards.UNRESOLVED.contains(o.paymentStatus());
            case "CASH_DIFFERENCE" -> o.s().cashReceived() == null || o.s().cashReceived().compareTo(o.orderTotal()) == 0;
            case "REFUND_DISPUTE" -> c.refundId() != null && aftersales.refund(c.storeId(), c.refundId(), false)
                    .map(f -> "CLOSED".equals(f.status())).orElse(false);
            case "REFUND_OVERDUE" -> c.refundId() != null && aftersales.refund(c.storeId(), c.refundId(), false)
                    .map(f -> !Set.of("REQUIRED", "ACKNOWLEDGED").contains(f.status())).orElse(false);
            case "SELLER_LOCKDOWN" -> true;
            default -> false;
        };
    }

    private void update(CaseRow c, String set, UUID adminId, Instant now, String code, String note) {
        int updated = jdbc.sql("UPDATE order_escalation SET " + set + ", version = version + 1 WHERE store_id = :s AND id = :id AND version = :v")
                .param("by", adminId).param("now", Timestamp.from(now)).param("code", code).param("note", note).param("s", c.storeId())
                .param("id", c.id()).param("v", c.version()).update();
        if (updated != 1) {
            throw OrderErrors.escalationChanged(c.version());
        }
    }

    private Optional<CaseRow> find(UUID id, boolean lock) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM order_escalation e WHERE e.id = :id" + (lock ? " FOR UPDATE" : "")).param("id", id)
                .query(AdminEscalations::caseRow).optional();
    }

    private AftersalesViews.OrderEscalationView detail(CaseRow c) {
        OrderRecords.Row o = records.byId(c.storeId(), c.orderId(), false).orElseThrow();
        OrderRecords.PaymentFacts f = records.paymentFacts(c.storeId(), c.orderId());
        Optional<StoreCheckoutTerms.Terms> t = terms.terms(c.storeId());
        String cur = o.currency();
        record Reservation(String status, int units) {
        }
        Reservation res = jdbc.sql("""
                SELECT CASE WHEN bool_or(status = 'RECONCILIATION_HOLD') THEN 'RECONCILIATION_HOLD'
                            WHEN bool_or(status = 'ACTIVE') THEN 'ACTIVE' WHEN bool_or(status = 'CONSUMED') THEN 'CONSUMED'
                            WHEN count(*) > 0 THEN 'RELEASED' END,
                       COALESCE(sum(quantity) FILTER (WHERE status IN ('ACTIVE', 'RECONCILIATION_HOLD')), 0)
                  FROM inventory_reservation WHERE store_id = :s AND order_id = :o
                """).param("s", c.storeId()).param("o", c.orderId()).query((rs, n) -> new Reservation(rs.getString(1), rs.getInt(2))).single();
        List<AftersalesRecords.RefundRow> refundRows = aftersales.refunds(c.storeId(), c.orderId());
        int open = (int) refundRows.stream().filter(x -> !"CLOSED".equals(x.status()) && !"COMPLETED".equals(x.status())).count();
        List<AftersalesViews.EscalationNote> notes = jdbc.sql("""
                SELECT action, note, created_at FROM order_escalation_note WHERE store_id = :s AND escalation_id = :e ORDER BY created_at, id
                """).param("s", c.storeId()).param("e", c.id()).query((rs, n) -> new AftersalesViews.EscalationNote(rs.getString(1),
                rs.getString(2), OrderRecords.instant(rs, 3))).list();
        BigDecimal cash = o.s().cashReceived();
        List<String> allowed = new ArrayList<>();
        if (!"RESOLVED".equals(c.status())) {
            if ("OPEN".equals(c.status())) {
                allowed.add("ACKNOWLEDGE");
            }
            allowed.add("NOTE");
            if (resolvable(c, o, "SELLER_RESOLVED") || resolvable(c, o, "NO_FURTHER_ACTION")
                    || Set.of("SELLER_LOCKDOWN", "REFUND_OVERDUE").contains(c.kind())) {
                allowed.add("RESOLVE");
            }
            if ("FINANCIAL_CORRECTION".equals(c.kind()) && c.correctionId() != null && aftersales.correction(c.storeId(), c.correctionId(), false)
                    .map(x -> "PENDING".equals(x.status())).orElse(false)) {
                allowed.add("APPROVE_CORRECTION");
                allowed.add("REJECT_CORRECTION");
            }
            if ("REFUND_DISPUTE".equals(c.kind()) && c.refundId() != null) {
                String rs = refundRows.stream().filter(x -> x.id().equals(c.refundId())).map(AftersalesRecords.RefundRow::status).findFirst()
                        .orElse(null);
                if ("DISPUTED".equals(rs)) {
                    allowed.add("ESCALATE_REFUND");
                }
                if ("DISPUTED".equals(rs) || "ESCALATED".equals(rs)) {
                    allowed.add("CLOSE_REFUND");
                }
            }
        }
        return new AftersalesViews.OrderEscalationView(c.id(), c.kind(), c.status(), c.reasonCode(), c.storeId(),
                t.map(StoreCheckoutTerms.Terms::name).orElse(null), o.id(), o.reference(), o.status(), o.paymentStatus(),
                t.map(x -> standing.restriction(x.sellerId())).orElse(null), c.openedAt(), o.s().stockHoldDeadline(), o.s().stockReleasedAt(),
                c.version(), o.paymentMethod(), o.orderTotal() == null ? null : StoreViews.Money.of(o.orderTotal(), cur), o.s().payableAt(),
                o.s().paymentDeadline(), o.s().reconciliationDeadline(), res.status(), res.units(),
                f.lastReport() == null ? null : f.lastReport().reference(),
                f.verified() == null || f.verified().amount() == null ? null : StoreViews.Money.of(f.verified().amount(), f.verified().currency()),
                f.lastMismatch() == null || f.lastMismatch().amount() == null ? null
                        : StoreViews.Money.of(f.lastMismatch().amount(), f.lastMismatch().currency()),
                cash == null ? null : StoreViews.Money.of(cash, cur),
                cash == null || o.orderTotal() == null || cash.compareTo(o.orderTotal()) == 0 ? null
                        : StoreViews.Money.of(cash.subtract(o.orderTotal()), cur),
                refundRows.stream().map(x -> aftersales.view(x, List.of())).toList(), open, records.history(c.storeId(), c.orderId()), notes,
                c.resolutionCode(), c.resolutionNote(), c.resolvedAt(), allowed,
                c.correctionId() == null ? null : corrections.detail(o, c.correctionId()), returnRequest(c));
    }

    /** FAULT_CLAIM_DECLINED: the latest declined faulty-product claim of the order (case-bound, no contact details). */
    private AftersalesViews.ReturnRequestView returnRequest(CaseRow c) {
        if (!"FAULT_CLAIM_DECLINED".equals(c.kind())) {
            return null;
        }
        return aftersales.returns(c.storeId(), c.orderId()).stream().filter(r -> "FAULT_CLAIM".equals(r.kind()) && "DECLINED".equals(r.status()))
                .reduce((a, b) -> b).map(r -> aftersales.view(r, List.of(), true)).orElse(null);
    }

    private static CaseRow caseRow(ResultSet rs, int n) throws SQLException {
        return new CaseRow(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getObject(3, UUID.class), rs.getString(4),
                rs.getString(5), rs.getString(6), rs.getObject(7, UUID.class), OrderRecords.instant(rs, 8), rs.getString(9), rs.getString(10),
                OrderRecords.instant(rs, 11), rs.getLong(12), rs.getObject(13, UUID.class));
    }
}
