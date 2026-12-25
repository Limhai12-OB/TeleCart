package com.telecart.ordering;

import com.telecart.platform.calendar.BusinessCalendar;
import com.telecart.store.StoreCheckoutTerms;
import com.telecart.store.StoreViews;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * Reads of the after-sales records of an order (PROMPT-017): cancellation requests (SM-08), return requests and their lines
 * (SM-09), refund obligations (SM-10), administrator cases and the undelivered goods inspection, and the views built from
 * them. Every method runs in the caller's tenant transaction and filters by store (and, for customers, by an order the
 * caller already resolved for the authenticated customer). Return eligibility is computed here, from server time only, so
 * the views and the commands use the same rule.
 */
@Component
class AftersalesRecords {

    static final ZoneId CAMBODIA = ZoneId.of("Asia/Phnom_Penh");
    static final Set<String> STANDARD_REASONS = Set.of("DEFECTIVE", "WRONG_ITEM", "NOT_AS_DESCRIBED", "MISSING_PARTS");
    static final List<String> REASON_ORDER = List.of("CHANGED_MIND", "DEFECTIVE", "WRONG_ITEM", "NOT_AS_DESCRIBED", "MISSING_PARTS");
    /** Refund states in which the seller still owes an action before the money reaches the customer. */
    static final Set<String> REFUND_OUTSTANDING = Set.of("REQUIRED", "ACKNOWLEDGED", "INITIATED", "FAILED");

    record CancelRow(UUID id, UUID orderId, String orderReference, String status, String reasonCode, String note, String decisionNote,
                     Instant createdAt, Instant decidedAt) {
    }

    record ReturnLineRow(UUID id, UUID orderLineId, int quantity, Integer received, Integer sellable, Integer notSellable, String productName,
                         String variantLabel, UUID variantId, int lineQuantity, BigDecimal lineTotal) {
    }

    record ReturnRow(UUID id, UUID orderId, String orderReference, String kind, String status, String reasonCode, String basis, String note,
                     UUID policyVersionId, String returnPreference, Instant eligibleUntil, String decisionNote, Instant decidedAt, Instant receivedAt,
                     Instant inspectedAt, Instant resolvedAt, String resolution, UUID refundObligationId, long version, Instant createdAt,
                     List<ReturnLineRow> lines, UUID storeId) {
    }

    record RefundRow(UUID id, UUID orderId, String orderReference, String reason, String currency, BigDecimal amount, String status,
                     BigDecimal merchandise, BigDecimal fee, String fault, UUID sourceId, BigDecimal refundedAmount, String method, String reference,
                     LocalDate refundedOn, Instant createdAt, Instant acknowledgeDueAt, Instant initiateDueAt, Instant acknowledgedAt,
                     Instant initiatedAt, Instant completedAt, Instant failedAt, String failureNote, Instant disputedAt, String disputeReason,
                     String disputeNote, Instant escalatedAt, Instant closedAt, String closedByType, String closureNote, long version,
                     Long calendarVersion, UUID correctedByCorrectionId, UUID proposalReturnId) {
    }

    /** An exchange proposal (PROMPT-017.1, RD-V02) with its replacement order reference when one exists. */
    record ProposalRow(UUID id, UUID returnRequestId, UUID orderId, int number, String status, String currency, BigDecimal credit,
                       BigDecimal replacement, BigDecimal fee, BigDecimal additional, BigDecimal refundDifference, String fulfillmentMethod,
                       String note, Instant issuedAt, Instant expiresAt, Instant remindAt, Instant decidedAt, String paymentMethod,
                       UUID replacementOrderId, String replacementReference, List<ProposalLineRow> lines, UUID storeId) {

        boolean live() {
            return "OPEN".equals(status) || "ACCEPTED".equals(status);
        }
    }

    record ProposalLineRow(UUID id, UUID variantId, UUID productId, String productName, String variantLabel, int quantity, BigDecimal unitPrice,
                           BigDecimal lineTotal, int position) {
    }

    /** A financial correction (PROMPT-017.1, RD-V07). */
    record CorrectionRow(UUID id, UUID orderId, String kind, UUID refundId, String currency, BigDecimal original, BigDecimal proposed,
                         String reason, String status, long orderVersion, UUID requestedBy, Instant requestedAt, UUID decidedBy, Instant decidedAt,
                         String decisionNote) {
    }

    /** The store policy version stored with the order (immutable snapshot, RD-Q03). */
    record Policy(UUID versionId, String preference, int windowDays) {
    }

    /** An order line as returns need it. */
    record LineRow(UUID id, UUID variantId, int quantity, BigDecimal lineTotal, String productName, String variantLabel) {
    }

    /**
     * Return eligibility of a completed order (FR-RET-008, RD-Q03). Deadlines are exclusive instants: the start of the Cambodia
     * calendar day after the last allowed day. {@code standardUntil}: the 7-day in-app period for standard-rule reasons;
     * {@code voluntaryUntil}: the store's voluntary period (null when the policy version offers none).
     */
    record Eligibility(boolean completed, Policy policy, Instant standardUntil, Instant voluntaryUntil, Map<UUID, Integer> returnable,
                       boolean openRequest) {

        List<String> kinds() {
            return "EXCHANGES_7_DAYS".equals(policy == null ? null : policy.preference()) ? List.of("RETURN", "EXCHANGE") : List.of("RETURN");
        }

        List<String> reasons(Instant now) {
            List<String> out = new ArrayList<>();
            for (String r : REASON_ORDER) {
                if (deadline(r) != null && now.isBefore(deadline(r))) {
                    out.add(r);
                }
            }
            return out;
        }

        /** The exclusive deadline for a reason, or null when the policy version never allows it. */
        Instant deadline(String reason) {
            if (!completed) {
                return null;
            }
            return "CHANGED_MIND".equals(reason) ? voluntaryUntil : STANDARD_REASONS.contains(reason) ? standardUntil : null;
        }

        /** EXCHANGES_7_DAYS: changed mind only as an exchange; standard reasons as return or exchange. Others: returns only. */
        boolean combination(String kind, String reason) {
            if ("EXCHANGES_7_DAYS".equals(policy == null ? null : policy.preference())) {
                return !"CHANGED_MIND".equals(reason) || "EXCHANGE".equals(kind);
            }
            return "RETURN".equals(kind);
        }

        Instant latest() {
            if (!completed) {
                return null;
            }
            return voluntaryUntil != null && voluntaryUntil.isAfter(standardUntil) ? voluntaryUntil : standardUntil;
        }

        boolean anythingLeft() {
            return returnable.values().stream().anyMatch(q -> q > 0);
        }
    }

    private static final String CANCEL_COLUMNS = """
            c.id, c.order_id, o.reference, c.status, c.reason_code, c.note, c.decision_note, c.created_at, c.decided_at
            """;
    private static final String RETURN_COLUMNS = """
            r.id, r.order_id, o.reference, r.kind, r.status, r.reason_code, r.basis, r.note, r.policy_version_id, r.return_preference,
            r.eligible_until, r.decision_note, r.decided_at, r.received_at, r.inspected_at, r.resolved_at, r.resolution, r.refund_obligation_id,
            r.version, r.created_at, r.store_id
            """;
    static final String REFUND_COLUMNS = """
            f.id, f.order_id, o.reference, f.reason, f.currency, f.amount, f.status, f.merchandise_amount, f.delivery_fee_amount, f.fault,
            f.source_id, f.refunded_amount, f.refund_method, f.refund_reference, f.refunded_on, f.created_at, f.acknowledge_due_at,
            f.initiate_due_at, f.acknowledged_at, f.initiated_at, f.completed_at, f.failed_at, f.failure_note, f.disputed_at, f.dispute_reason,
            f.dispute_note, f.escalated_at, f.closed_at, f.closed_by_type, f.closure_note, f.version, f.initiate_calendar_version,
            f.corrected_by_correction_id,
            (SELECT p.return_request_id FROM exchange_proposal p WHERE p.store_id = f.store_id AND p.id = f.source_id
                AND f.reason IN ('EXCHANGE_DIFFERENCE', 'EXCHANGE_CANCELLED'))
            """;
    private static final String PROPOSAL_COLUMNS = """
            p.id, p.return_request_id, p.order_id, p.number, p.status, p.currency, p.credit_value, p.replacement_value, p.delivery_fee,
            p.additional_payment, p.refund_difference, p.fulfillment_method, p.note, p.issued_at, p.expires_at, p.remind_at, p.decided_at,
            p.payment_method, p.replacement_order_id,
            (SELECT x.reference FROM customer_order x WHERE x.store_id = p.store_id AND x.id = p.replacement_order_id), p.store_id
            """;
    private static final String CORRECTION_COLUMNS = """
            c.id, c.order_id, c.kind, c.refund_obligation_id, c.currency, c.original_amount, c.proposed_amount, c.reason, c.status,
            c.order_version, c.requested_by, c.requested_at, c.decided_by, c.decided_at, c.decision_note
            """;

    private final JdbcClient jdbc;
    private final JsonMapper json;
    private final Clock clock;
    private final BusinessCalendar calendar;
    private final StoreCheckoutTerms terms;

    AftersalesRecords(JdbcClient jdbc, JsonMapper json, Clock clock, BusinessCalendar calendar, StoreCheckoutTerms terms) {
        this.jdbc = jdbc;
        this.json = json;
        this.clock = clock;
        this.calendar = calendar;
        this.terms = terms;
    }

    // ---------------------------------------------------------------- lookups for request-scoped seller routes

    /** The order of a cancellation request, return request or refund in this store (else empty: 404). */
    Optional<UUID> orderOf(String table, UUID storeId, UUID id) {
        if (!Set.of("cancellation_request", "return_request", "refund_obligation", "exchange_proposal", "financial_correction").contains(table)) {
            throw new IllegalArgumentException("table");
        }
        return jdbc.sql("SELECT order_id FROM " + table + " WHERE store_id = :s AND id = :id").param("s", storeId).param("id", id)
                .query(UUID.class).optional();
    }

    // ---------------------------------------------------------------- cancellation requests

    List<CancelRow> cancellations(UUID storeId, UUID orderId) {
        return jdbc.sql("SELECT " + CANCEL_COLUMNS + """
                 FROM cancellation_request c JOIN customer_order o ON o.store_id = c.store_id AND o.id = c.order_id
                 WHERE c.store_id = :s AND c.order_id = :o ORDER BY c.created_at, c.id
                """).param("s", storeId).param("o", orderId).query(AftersalesRecords::cancelRow).list();
    }

    Optional<CancelRow> cancellation(UUID storeId, UUID requestId, boolean lock) {
        return jdbc.sql("SELECT " + CANCEL_COLUMNS + """
                 FROM cancellation_request c JOIN customer_order o ON o.store_id = c.store_id AND o.id = c.order_id
                 WHERE c.store_id = :s AND c.id = :id
                """ + (lock ? " FOR UPDATE OF c" : "")).param("s", storeId).param("id", requestId).query(AftersalesRecords::cancelRow).optional();
    }

    boolean cancellationPending(UUID storeId, UUID orderId) {
        return jdbc.sql("SELECT EXISTS (SELECT 1 FROM cancellation_request WHERE store_id = :s AND order_id = :o AND status = 'SUBMITTED')")
                .param("s", storeId).param("o", orderId).query(Boolean.class).single();
    }

    List<CancelRow> cancellationPage(UUID storeId, String status, int limit, int offset) {
        return jdbc.sql("SELECT " + CANCEL_COLUMNS + """
                 FROM cancellation_request c JOIN customer_order o ON o.store_id = c.store_id AND o.id = c.order_id
                 WHERE c.store_id = :s AND (CAST(:st AS varchar) IS NULL OR c.status = :st OR (:st = 'OPEN' AND c.status = 'SUBMITTED'))
                 ORDER BY c.created_at DESC, c.id DESC LIMIT :lim OFFSET :off
                """).param("s", storeId).param("st", status).param("lim", limit).param("off", offset).query(AftersalesRecords::cancelRow).list();
    }

    static AftersalesViews.CancellationRequestView view(CancelRow c) {
        return new AftersalesViews.CancellationRequestView(c.id(), c.orderId(), c.orderReference(), c.status(), c.reasonCode(), c.note(),
                c.decisionNote(), c.createdAt(), c.decidedAt());
    }

    // ---------------------------------------------------------------- order lines and policy

    List<LineRow> lines(UUID storeId, UUID orderId) {
        return jdbc.sql("""
                SELECT id, variant_id, quantity, line_total, CAST(product_name AS text), CAST(variant_label AS text) FROM order_line
                 WHERE store_id = :s AND order_id = :o ORDER BY position
                """).param("s", storeId).param("o", orderId).query((rs, n) -> new LineRow(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class),
                rs.getInt(3), rs.getBigDecimal(4), rs.getString(5), rs.getString(6))).list();
    }

    Policy policy(UUID storeId, UUID orderId) {
        return jdbc.sql("""
                SELECT p.id, p.return_preference, p.return_window_days FROM customer_order o
                  JOIN store_policy_version p ON p.store_id = o.store_id AND p.id = o.policy_version_id
                 WHERE o.store_id = :s AND o.id = :o
                """).param("s", storeId).param("o", orderId).query((rs, n) -> new Policy(rs.getObject(1, UUID.class), rs.getString(2),
                rs.getInt(3))).single();
    }

    // ---------------------------------------------------------------- returns

    List<ReturnRow> returns(UUID storeId, UUID orderId) {
        List<ReturnRow> heads = jdbc.sql("SELECT " + RETURN_COLUMNS + """
                 FROM return_request r JOIN customer_order o ON o.store_id = r.store_id AND o.id = r.order_id
                 WHERE r.store_id = :s AND r.order_id = :o ORDER BY r.created_at, r.id
                """).param("s", storeId).param("o", orderId).query((rs, n) -> returnRow(rs, List.of())).list();
        return withLines(storeId, heads);
    }

    Optional<ReturnRow> returnRequest(UUID storeId, UUID returnId, boolean lock) {
        List<ReturnRow> heads = jdbc.sql("SELECT " + RETURN_COLUMNS + """
                 FROM return_request r JOIN customer_order o ON o.store_id = r.store_id AND o.id = r.order_id
                 WHERE r.store_id = :s AND r.id = :id
                """ + (lock ? " FOR UPDATE OF r" : "")).param("s", storeId).param("id", returnId).query((rs, n) -> returnRow(rs, List.of())).list();
        return withLines(storeId, heads).stream().findFirst();
    }

    List<ReturnRow> returnPage(UUID storeId, String status, int limit, int offset) {
        List<ReturnRow> heads = jdbc.sql("SELECT " + RETURN_COLUMNS + """
                 FROM return_request r JOIN customer_order o ON o.store_id = r.store_id AND o.id = r.order_id
                 WHERE r.store_id = :s AND (CAST(:st AS varchar) IS NULL OR (:st = 'OPEN' AND r.status IN ('REQUESTED', 'APPROVED', 'GOODS_RECEIVED',
                       'INSPECTED')) OR r.status = :st)
                 ORDER BY r.created_at DESC, r.id DESC LIMIT :lim OFFSET :off
                """).param("s", storeId).param("st", status).param("lim", limit).param("off", offset)
                .query((rs, n) -> returnRow(rs, List.of())).list();
        return withLines(storeId, heads);
    }

    private List<ReturnRow> withLines(UUID storeId, List<ReturnRow> heads) {
        if (heads.isEmpty()) {
            return heads;
        }
        Map<UUID, List<ReturnLineRow>> byReturn = new LinkedHashMap<>();
        jdbc.sql("""
                SELECT l.return_id, l.id, l.order_line_id, l.quantity, l.received_quantity, l.sellable_quantity, l.not_sellable_quantity,
                       CAST(ol.product_name AS text), CAST(ol.variant_label AS text), ol.variant_id, ol.quantity, ol.line_total
                  FROM return_request_line l JOIN order_line ol ON ol.store_id = l.store_id AND ol.id = l.order_line_id
                 WHERE l.store_id = :s AND l.return_id IN (:ids) ORDER BY ol.position
                """).param("s", storeId).param("ids", heads.stream().map(ReturnRow::id).toList()).query((rs, n) -> {
            byReturn.computeIfAbsent(rs.getObject(1, UUID.class), k -> new ArrayList<>()).add(new ReturnLineRow(rs.getObject(2, UUID.class),
                    rs.getObject(3, UUID.class), rs.getInt(4), integer(rs, 5), integer(rs, 6), integer(rs, 7), rs.getString(8), rs.getString(9),
                    rs.getObject(10, UUID.class), rs.getInt(11), rs.getBigDecimal(12)));
            return null;
        }).list();
        return heads.stream().map(h -> new ReturnRow(h.id(), h.orderId(), h.orderReference(), h.kind(), h.status(), h.reasonCode(), h.basis(),
                h.note(), h.policyVersionId(), h.returnPreference(), h.eligibleUntil(), h.decisionNote(), h.decidedAt(), h.receivedAt(),
                h.inspectedAt(), h.resolvedAt(), h.resolution(), h.refundObligationId(), h.version(), h.createdAt(),
                List.copyOf(byReturn.getOrDefault(h.id(), List.of())), h.storeId())).toList();
    }

    /**
     * A request that blocks a new one (matches uq_return_request__open): every open stage, except an inspected exchange, which
     * waits for exchange settlement (OI-100) and must not block later returns. Its received units still count as used.
     */
    static boolean blocksNewReturn(ReturnRow r) {
        return Set.of("REQUESTED", "APPROVED", "GOODS_RECEIVED").contains(r.status())
                || "INSPECTED".equals(r.status()) && Set.of("RETURN", "FAULT_CLAIM").contains(r.kind());
    }

    /** Units of each order line still returnable: requested units of open requests and received units of later stages count. */
    static Map<UUID, Integer> returnable(List<LineRow> lines, List<ReturnRow> returns) {
        Map<UUID, Integer> left = new LinkedHashMap<>();
        lines.forEach(l -> left.put(l.id(), l.quantity()));
        for (ReturnRow r : returns) {
            for (ReturnLineRow l : r.lines()) {
                int used = switch (r.status()) {
                    case "REQUESTED", "APPROVED" -> l.quantity();
                    case "GOODS_RECEIVED", "INSPECTED", "RESOLVED" -> l.received() == null ? 0 : l.received();
                    default -> 0;
                };
                left.merge(l.orderLineId(), -used, Integer::sum);
            }
        }
        left.replaceAll((k, v) -> Math.max(v, 0));
        return left;
    }

    /** RD-Q03: the exclusive end of the period: the start of the Cambodia calendar day {@code days + 1} after completion. */
    static Instant periodEnd(Instant completedAt, int days) {
        return completedAt.atZone(CAMBODIA).toLocalDate().plusDays(days + 1L).atStartOfDay(CAMBODIA).toInstant();
    }

    /** The last microsecond of the period, as shown and stored (eligible_until). */
    static Instant lastMoment(Instant exclusiveEnd) {
        return exclusiveEnd == null ? null : exclusiveEnd.minus(1, ChronoUnit.MICROS);
    }

    Eligibility eligibility(OrderRecords.Row o) {
        boolean completed = "COMPLETED".equals(o.status()) && Set.of("DELIVERED", "COLLECTED").contains(o.fulfillmentStatus())
                && o.s().completedAt() != null && !o.replacement();
        if (!completed) {
            return new Eligibility(false, null, null, null, Map.of(), false);
        }
        Policy policy = policy(o.storeId(), o.id());
        Instant completedAt = o.s().completedAt();
        Instant standard = periodEnd(completedAt, 7);
        Instant voluntary = switch (policy.preference() == null ? "LEGACY" : policy.preference()) {
            case "RETURNS_7_DAYS", "EXCHANGES_7_DAYS" -> standard;
            case "STANDARD_ONLY" -> null;
            default -> policy.windowDays() > 0 ? periodEnd(completedAt, policy.windowDays()) : null;
        };
        List<ReturnRow> returns = returns(o.storeId(), o.id());
        boolean open = returns.stream().anyMatch(AftersalesRecords::blocksNewReturn);
        return new Eligibility(true, policy, standard, voluntary, returnable(lines(o.storeId(), o.id()), returns), open);
    }

    AftersalesViews.ReturnEligibilityView eligibilityView(OrderRecords.Row o) {
        if (o.replacement()) {
            // RD-V02: a replacement order is not returned or exchanged itself (out of scope).
            return new AftersalesViews.ReturnEligibilityView(false, null, null, null, null, "REPLACEMENT_ORDER",
                    new AftersalesViews.FaultClaimEligibility(false, List.of()));
        }
        Eligibility e = eligibility(o);
        if (!e.completed()) {
            return new AftersalesViews.ReturnEligibilityView(false, null, null, null, null, "NOT_COMPLETED", null);
        }
        Instant now = clock.instant();
        List<String> reasons = e.reasons(now);
        List<AftersalesViews.ReturnableLine> lines = e.returnable().entrySet().stream()
                .map(x -> new AftersalesViews.ReturnableLine(x.getKey(), x.getValue())).toList();
        String why = reasons.isEmpty() ? "WINDOW_ENDED" : e.openRequest() ? "OPEN_REQUEST" : !e.anythingLeft() ? "NOTHING_LEFT_TO_RETURN" : null;
        boolean claim = faultClaimAvailable(e, now);
        return new AftersalesViews.ReturnEligibilityView(why == null, lastMoment(e.latest()), why == null ? e.kinds() : List.of(),
                why == null ? reasons : List.of(), lines, why,
                new AftersalesViews.FaultClaimEligibility(claim, claim ? FAULT_CLAIM_REASONS : List.of()));
    }

    /** RD-V03 reason codes of a late faulty-product claim (never CHANGED_MIND). */
    static final List<String> FAULT_CLAIM_REASONS = List.of("DEFECTIVE", "WRONG_ITEM", "NOT_AS_DESCRIBED", "MISSING_PARTS");

    /** RD-V03: after the 7-day standard period of a completed (non-replacement) order, no open request, something left. */
    static boolean faultClaimAvailable(Eligibility e, Instant now) {
        return e.completed() && !now.isBefore(e.standardUntil()) && !e.openRequest() && e.anythingLeft();
    }

    /** Customer view (seller = false: proposal ACCEPT/DECLINE and payment methods) or seller view (actions given). */
    AftersalesViews.ReturnRequestView view(ReturnRow r, List<String> allowedActions) {
        return view(r, allowedActions, allowedActions != null);
    }

    AftersalesViews.ReturnRequestView view(ReturnRow r, List<String> allowedActions, boolean seller) {
        List<AftersalesViews.ReturnItemView> items = r.lines().stream().map(l -> new AftersalesViews.ReturnItemView(l.orderLineId(),
                text(l.productName()), text(l.variantLabel()), l.quantity(), l.received(), l.sellable(), l.notSellable())).toList();
        List<ProposalRow> proposals = Set.of("EXCHANGE", "FAULT_CLAIM").contains(r.kind()) ? proposals(r.storeId(), r.id()) : List.of();
        List<AftersalesViews.ExchangeProposalView> proposalViews = proposals.isEmpty() ? null : proposalViews(proposals, seller);
        AftersalesViews.ReplacementOrderSummary replacement = proposals.stream().filter(p -> p.replacementOrderId() != null)
                .reduce((a, b) -> b).flatMap(p -> replacementSummary(r.storeId(), p.replacementOrderId(), r.id())).orElse(null);
        return new AftersalesViews.ReturnRequestView(r.id(), r.orderId(), r.orderReference(), r.kind(), r.status(), r.reasonCode(), r.basis(),
                r.note(), r.eligibleUntil(), r.decisionNote(), items, r.createdAt(), r.decidedAt(), r.receivedAt(), r.inspectedAt(), r.resolvedAt(),
                r.resolution(), r.refundObligationId(), allowedActions, proposalViews, replacement);
    }

    /**
     * Seller actions on a return the server would accept now. An inspected EXCHANGE or FAULT_CLAIM may be resolved as a refund
     * or offered an exchange while no proposal is OPEN or ACCEPTED (PROMPT-017.1 §2.4); a completed exchange ends it.
     */
    List<String> sellerReturnActions(ReturnRow r) {
        return switch (r.status()) {
            case "REQUESTED" -> List.of("APPROVE", "DECLINE");
            case "APPROVED" -> List.of("RECORD_RECEIPT");
            case "GOODS_RECEIVED" -> List.of("RECORD_INSPECTION");
            case "INSPECTED" -> {
                if ("RETURN".equals(r.kind())) {
                    yield List.of("RESOLVE");
                }
                List<ProposalRow> proposals = proposals(r.storeId(), r.id());
                if (proposals.stream().anyMatch(p -> p.live() || "COMPLETED".equals(p.status()))) {
                    yield List.of();
                }
                int received = r.lines().stream().mapToInt(l -> l.received() == null ? 0 : l.received()).sum();
                yield received > 0 ? List.of("RESOLVE", "PROPOSE_EXCHANGE") : List.of("RESOLVE");
            }
            default -> List.of();
        };
    }

    // ---------------------------------------------------------------- exchange proposals (PROMPT-017.1)

    List<ProposalRow> proposals(UUID storeId, UUID returnId) {
        List<ProposalRow> heads = jdbc.sql("SELECT " + PROPOSAL_COLUMNS + """
                 FROM exchange_proposal p WHERE p.store_id = :s AND p.return_request_id = :r ORDER BY p.number
                """).param("s", storeId).param("r", returnId).query((rs, n) -> proposalRow(rs, List.of())).list();
        return withProposalLines(storeId, heads);
    }

    Optional<ProposalRow> proposal(UUID storeId, UUID proposalId, boolean lock) {
        List<ProposalRow> heads = jdbc.sql("SELECT " + PROPOSAL_COLUMNS + " FROM exchange_proposal p WHERE p.store_id = :s AND p.id = :id"
                + (lock ? " FOR UPDATE OF p" : "")).param("s", storeId).param("id", proposalId).query((rs, n) -> proposalRow(rs, List.of())).list();
        return withProposalLines(storeId, heads).stream().findFirst();
    }

    private List<ProposalRow> withProposalLines(UUID storeId, List<ProposalRow> heads) {
        if (heads.isEmpty()) {
            return heads;
        }
        Map<UUID, List<ProposalLineRow>> byProposal = new LinkedHashMap<>();
        jdbc.sql("""
                SELECT proposal_id, id, variant_id, product_id, CAST(product_name AS text), CAST(variant_label AS text), quantity, unit_price,
                       line_total, position
                  FROM exchange_proposal_line WHERE store_id = :s AND proposal_id IN (:ids) ORDER BY position
                """).param("s", storeId).param("ids", heads.stream().map(ProposalRow::id).toList()).query((rs, n) -> {
            byProposal.computeIfAbsent(rs.getObject(1, UUID.class), k -> new ArrayList<>()).add(new ProposalLineRow(rs.getObject(2, UUID.class),
                    rs.getObject(3, UUID.class), rs.getObject(4, UUID.class), rs.getString(5), rs.getString(6), rs.getInt(7), rs.getBigDecimal(8),
                    rs.getBigDecimal(9), rs.getInt(10)));
            return null;
        }).list();
        return heads.stream().map(h -> new ProposalRow(h.id(), h.returnRequestId(), h.orderId(), h.number(), h.status(), h.currency(), h.credit(),
                h.replacement(), h.fee(), h.additional(), h.refundDifference(), h.fulfillmentMethod(), h.note(), h.issuedAt(), h.expiresAt(),
                h.remindAt(), h.decidedAt(), h.paymentMethod(), h.replacementOrderId(), h.replacementReference(),
                List.copyOf(byProposal.getOrDefault(h.id(), List.of())), h.storeId())).toList();
    }

    private List<AftersalesViews.ExchangeProposalView> proposalViews(List<ProposalRow> proposals, boolean seller) {
        Instant now = clock.instant();
        List<AftersalesViews.ExchangeProposalView> out = new ArrayList<>();
        for (ProposalRow p : proposals) {
            UUID storeId = p.storeId();
            boolean open = "OPEN".equals(p.status()) && now.isBefore(p.expiresAt());
            Map<UUID, Integer> available = seller && open ? available(storeId, p.lines().stream().map(ProposalLineRow::variantId).toList()) : Map.of();
            String cur = p.currency();
            List<AftersalesViews.ExchangeProposalItemView> items = p.lines().stream().map(l -> new AftersalesViews.ExchangeProposalItemView(
                    l.variantId(), text(l.productName()), text(l.variantLabel()), l.quantity(), StoreViews.Money.of(l.unitPrice(), cur),
                    StoreViews.Money.of(l.lineTotal(), cur), seller && open ? available.getOrDefault(l.variantId(), 0) : null)).toList();
            List<String> methods = null;
            List<String> actions = null;
            if (!seller) {
                actions = open ? List.of("ACCEPT", "DECLINE") : List.of();
                if (open && p.additional().signum() > 0) {
                    methods = terms.terms(storeId).map(t -> t.paymentMethodsFor(p.fulfillmentMethod())).orElse(List.of());
                }
            }
            out.add(new AftersalesViews.ExchangeProposalView(p.id(), p.number(), p.status(), items, StoreViews.Money.of(p.credit(), cur),
                    StoreViews.Money.of(p.replacement(), cur), StoreViews.Money.of(p.fee(), cur), StoreViews.Money.of(p.additional(), cur),
                    StoreViews.Money.of(p.refundDifference(), cur), p.fulfillmentMethod(), methods, p.note(), p.issuedAt(), p.expiresAt(),
                    p.decidedAt(), p.replacementReference(), actions));
        }
        return out;
    }

    /** Units available now (on hand − reserved) per variant; shown, never reserved. */
    Map<UUID, Integer> available(UUID storeId, List<UUID> variantIds) {
        Map<UUID, Integer> out = new LinkedHashMap<>();
        if (variantIds.isEmpty()) {
            return out;
        }
        jdbc.sql("SELECT variant_id, on_hand - reserved FROM inventory_balance WHERE store_id = :s AND variant_id IN (:v)").param("s", storeId)
                .param("v", variantIds).query((rs, n) -> out.put(rs.getObject(1, UUID.class), Math.max(0, rs.getInt(2)))).list();
        return out;
    }

    Optional<AftersalesViews.ReplacementOrderSummary> replacementSummary(UUID storeId, UUID replacementOrderId, UUID returnId) {
        return jdbc.sql("""
                SELECT id, reference, status, payment_status, fulfillment_status, order_total, currency FROM customer_order
                 WHERE store_id = :s AND id = :id
                """).param("s", storeId).param("id", replacementOrderId).query((rs, n) -> new AftersalesViews.ReplacementOrderSummary(
                rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5),
                rs.getBigDecimal(6) == null ? null : StoreViews.Money.of(rs.getBigDecimal(6), rs.getString(7)), returnId)).optional();
    }

    /** Replacement orders of an original order (oldest first), with the return request each settles. */
    List<AftersalesViews.ReplacementOrderSummary> replacementOrders(UUID storeId, UUID originOrderId) {
        return jdbc.sql("""
                SELECT o.id, o.reference, o.status, o.payment_status, o.fulfillment_status, o.order_total, o.currency, p.return_request_id
                  FROM customer_order o JOIN exchange_proposal p ON p.store_id = o.store_id AND p.id = o.exchange_proposal_id
                 WHERE o.store_id = :s AND o.origin_order_id = :o ORDER BY o.created_at, o.id
                """).param("s", storeId).param("o", originOrderId).query((rs, n) -> new AftersalesViews.ReplacementOrderSummary(
                rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5),
                rs.getBigDecimal(6) == null ? null : StoreViews.Money.of(rs.getBigDecimal(6), rs.getString(7)), rs.getObject(8, UUID.class))).list();
    }

    // ---------------------------------------------------------------- financial corrections (PROMPT-017.1)

    Optional<CorrectionRow> pendingCorrection(UUID storeId, UUID orderId) {
        return jdbc.sql("SELECT " + CORRECTION_COLUMNS + " FROM financial_correction c WHERE c.store_id = :s AND c.order_id = :o AND c.status = 'PENDING'")
                .param("s", storeId).param("o", orderId).query(AftersalesRecords::correctionRow).optional();
    }

    Optional<CorrectionRow> correction(UUID storeId, UUID correctionId, boolean lock) {
        return jdbc.sql("SELECT " + CORRECTION_COLUMNS + " FROM financial_correction c WHERE c.store_id = :s AND c.id = :id"
                + (lock ? " FOR UPDATE OF c" : "")).param("s", storeId).param("id", correctionId).query(AftersalesRecords::correctionRow).optional();
    }

    static AftersalesViews.CorrectionSummary summary(CorrectionRow c) {
        return new AftersalesViews.CorrectionSummary(c.id(), c.kind(), c.status(), c.refundId(), StoreViews.Money.of(c.original(), c.currency()),
                StoreViews.Money.of(c.proposed(), c.currency()), c.reason(), c.requestedAt(), c.decidedAt(), c.decisionNote());
    }

    /** Finding A: the persisted requested and applied units per line of a missing-stock cancellation. */
    List<AftersalesViews.MissingStockCorrectionResult> missingStockCorrections(UUID storeId, UUID orderId) {
        return jdbc.sql("""
                SELECT m.order_line_id, m.requested_quantity, m.applied_quantity FROM missing_stock_correction m
                  JOIN order_line ol ON ol.store_id = m.store_id AND ol.id = m.order_line_id
                 WHERE m.store_id = :s AND m.order_id = :o ORDER BY ol.position
                """).param("s", storeId).param("o", orderId).query((rs, n) -> {
            int requested = rs.getInt(2);
            int applied = rs.getInt(3);
            return new AftersalesViews.MissingStockCorrectionResult(rs.getObject(1, UUID.class), requested, applied, requested - applied,
                    requested > applied ? "RESERVED_BY_OTHER_ORDERS" : null);
        }).list();
    }

    /** Finding B: the sum of open CASH_EXCESS obligations of the order (null when none). */
    BigDecimal cashExcessOwed(UUID storeId, UUID orderId) {
        return jdbc.sql("""
                SELECT sum(amount) FROM refund_obligation WHERE store_id = :s AND order_id = :o AND reason = 'CASH_EXCESS'
                   AND status NOT IN ('COMPLETED', 'CLOSED')
                """).param("s", storeId).param("o", orderId).query(BigDecimal.class).optional().orElse(null);
    }

    // ---------------------------------------------------------------- refunds

    List<RefundRow> refunds(UUID storeId, UUID orderId) {
        return jdbc.sql("SELECT " + REFUND_COLUMNS + """
                 FROM refund_obligation f JOIN customer_order o ON o.store_id = f.store_id AND o.id = f.order_id
                 WHERE f.store_id = :s AND f.order_id = :o ORDER BY f.created_at, f.id LIMIT 20
                """).param("s", storeId).param("o", orderId).query(AftersalesRecords::refundRow).list();
    }

    Optional<RefundRow> refund(UUID storeId, UUID refundId, boolean lock) {
        return jdbc.sql("SELECT " + REFUND_COLUMNS + """
                 FROM refund_obligation f JOIN customer_order o ON o.store_id = f.store_id AND o.id = f.order_id
                 WHERE f.store_id = :s AND f.id = :id
                """ + (lock ? " FOR UPDATE OF f" : "")).param("s", storeId).param("id", refundId).query(AftersalesRecords::refundRow).optional();
    }

    List<RefundRow> refundPage(UUID storeId, String status, int limit, int offset) {
        return jdbc.sql("SELECT " + REFUND_COLUMNS + """
                 FROM refund_obligation f JOIN customer_order o ON o.store_id = f.store_id AND o.id = f.order_id
                 WHERE f.store_id = :s AND (CAST(:st AS varchar) IS NULL
                       OR (:st = 'OPEN' AND f.status IN ('REQUIRED', 'ACKNOWLEDGED', 'INITIATED', 'FAILED', 'DISPUTED', 'ESCALATED'))
                       OR f.status = :st)
                 ORDER BY f.created_at DESC, f.id DESC LIMIT :lim OFFSET :off
                """).param("s", storeId).param("st", status).param("lim", limit).param("off", offset).query(AftersalesRecords::refundRow).list();
    }

    /** FR-RET-019 provisional targets (OI-017): acknowledgement within 24 hours, initiation within 3 business days. */
    static boolean overdue(RefundRow f, Instant now) {
        boolean ackLate = "REQUIRED".equals(f.status()) && now.isAfter(f.acknowledgeDueAt());
        boolean initLate = f.initiateDueAt() != null && Set.of("REQUIRED", "ACKNOWLEDGED").contains(f.status()) && now.isAfter(f.initiateDueAt());
        return ackLate || initLate;
    }

    /** Seller actions; while a correction is pending for the order, INITIATE and PROPOSE_CORRECTION are not offered (RD-V07). */
    List<String> sellerRefundActions(RefundRow f) {
        if (Set.of("REQUIRED", "ACKNOWLEDGED").contains(f.status())) {
            boolean pending = jdbc.sql("""
                    SELECT EXISTS (SELECT 1 FROM financial_correction c JOIN refund_obligation x ON x.store_id = c.store_id AND x.id = :f
                                    WHERE c.store_id = x.store_id AND c.order_id = x.order_id AND c.status = 'PENDING')
                    """).param("f", f.id()).query(Boolean.class).single();
            if (pending) {
                return "REQUIRED".equals(f.status()) ? List.of("ACKNOWLEDGE") : List.of();
            }
            // Review finding 6: a CORRECTED obligation (already an administrator-approved amount) is not corrected again.
            if ("CORRECTED".equals(f.reason())) {
                return "REQUIRED".equals(f.status()) ? List.of("ACKNOWLEDGE", "INITIATE") : List.of("INITIATE");
            }
            return "REQUIRED".equals(f.status()) ? List.of("ACKNOWLEDGE", "INITIATE", "PROPOSE_CORRECTION") : List.of("INITIATE", "PROPOSE_CORRECTION");
        }
        return staticSellerRefundActions(f);
    }

    static List<String> staticSellerRefundActions(RefundRow f) {
        return switch (f.status()) {
            case "REQUIRED" -> List.of("ACKNOWLEDGE", "INITIATE");
            case "ACKNOWLEDGED" -> List.of("INITIATE");
            case "INITIATED" -> List.of("RECORD_COMPLETION", "RECORD_FAILURE");
            case "FAILED" -> List.of("RETRY");
            case "DISPUTED" -> List.of("RESOLVE_DISPUTE");
            default -> List.of();
        };
    }

    static List<String> customerRefundActions(RefundRow f) {
        return "COMPLETED".equals(f.status()) ? List.of("ACKNOWLEDGE_RECEIPT", "DISPUTE") : List.of();
    }

    AftersalesViews.RefundView view(RefundRow f, List<String> actions) {
        return view(f, actions, false);
    }

    /** {@code seller}: the pending correction of this refund is shown (seller view only). */
    AftersalesViews.RefundView view(RefundRow f, List<String> actions, boolean seller) {
        String cur = f.currency();
        AftersalesViews.CorrectionSummary pending = !seller ? null : jdbc.sql("SELECT " + CORRECTION_COLUMNS + """
                 FROM financial_correction c WHERE c.refund_obligation_id = :f AND c.status = 'PENDING'
                """).param("f", f.id()).query(AftersalesRecords::correctionRow).optional().map(AftersalesRecords::summary).orElse(null);
        // Review finding 8: every Cambodian calendar year from creation to the deadline must be configured.
        Boolean yearConfigured = f.initiateDueAt() == null ? null
                : java.util.stream.IntStream.rangeClosed(f.createdAt().atZone(CAMBODIA).getYear(), f.initiateDueAt().atZone(CAMBODIA).getYear())
                        .allMatch(calendar::yearConfigured);
        return new AftersalesViews.RefundView(f.id(), f.orderId(), f.orderReference(), f.reason(), f.status(), StoreViews.Money.of(f.amount(), cur),
                f.merchandise() == null ? null : StoreViews.Money.of(f.merchandise(), cur), f.fee() == null ? null : StoreViews.Money.of(f.fee(), cur),
                f.fault(), "RETURN".equals(f.reason()) ? f.sourceId() : f.proposalReturnId(),
                f.refundedAmount() == null ? null : StoreViews.Money.of(f.refundedAmount(), cur), f.method(), f.reference(), f.refundedOn(),
                f.createdAt(), f.acknowledgeDueAt(), f.initiateDueAt(), overdue(f, clock.instant()), f.acknowledgedAt(), f.initiatedAt(),
                f.completedAt(), f.failedAt(), f.failureNote(), f.disputedAt(), f.disputeReason(), f.disputeNote(), f.closedAt(), f.closureNote(),
                Set.of("DISPUTED", "ESCALATED").contains(f.status()), f.completedAt() == null ? null : true, actions, f.calendarVersion(),
                yearConfigured, pending, Set.of("EXCHANGE_DIFFERENCE", "EXCHANGE_CANCELLED").contains(f.reason()) ? f.sourceId() : null);
    }

    // ---------------------------------------------------------------- escalation and inspection

    boolean escalationOpen(UUID storeId, UUID orderId) {
        return jdbc.sql("SELECT EXISTS (SELECT 1 FROM order_escalation WHERE store_id = :s AND order_id = :o AND status <> 'RESOLVED')")
                .param("s", storeId).param("o", orderId).query(Boolean.class).single();
    }

    List<AftersalesViews.InspectionItem> undeliveredInspection(UUID storeId, UUID orderId) {
        return jdbc.sql("""
                SELECT i.order_line_id, i.sellable_quantity, i.not_sellable_quantity FROM undelivered_goods_inspection i
                  JOIN order_line ol ON ol.store_id = i.store_id AND ol.id = i.order_line_id
                 WHERE i.store_id = :s AND i.order_id = :o ORDER BY ol.position
                """).param("s", storeId).param("o", orderId).query((rs, n) -> new AftersalesViews.InspectionItem(rs.getObject(1, UUID.class),
                rs.getInt(2), rs.getInt(3))).list();
    }

    // ---------------------------------------------------------------- mapping

    StoreViews.LocalizedText text(String value) {
        return value == null ? null : json.readValue(value, StoreViews.LocalizedText.class);
    }

    private static Integer integer(ResultSet rs, int i) throws SQLException {
        int v = rs.getInt(i);
        return rs.wasNull() ? null : v;
    }

    static CancelRow cancelRow(ResultSet rs, int n) throws SQLException {
        return new CancelRow(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), rs.getString(4), rs.getString(5),
                rs.getString(6), rs.getString(7), OrderRecords.instant(rs, 8), OrderRecords.instant(rs, 9));
    }

    private static ReturnRow returnRow(ResultSet rs, List<ReturnLineRow> lines) throws SQLException {
        return new ReturnRow(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), rs.getString(4), rs.getString(5),
                rs.getString(6), rs.getString(7), rs.getString(8), rs.getObject(9, UUID.class), rs.getString(10), OrderRecords.instant(rs, 11),
                rs.getString(12), OrderRecords.instant(rs, 13), OrderRecords.instant(rs, 14), OrderRecords.instant(rs, 15),
                OrderRecords.instant(rs, 16), rs.getString(17), rs.getObject(18, UUID.class), rs.getLong(19), OrderRecords.instant(rs, 20), lines,
                rs.getObject(21, UUID.class));
    }

    static RefundRow refundRow(ResultSet rs, int n) throws SQLException {
        return new RefundRow(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), rs.getString(4), rs.getString(5),
                rs.getBigDecimal(6), rs.getString(7), rs.getBigDecimal(8), rs.getBigDecimal(9), rs.getString(10), rs.getObject(11, UUID.class),
                rs.getBigDecimal(12), rs.getString(13), rs.getString(14), rs.getObject(15, LocalDate.class),
                OrderRecords.instant(rs, 16), OrderRecords.instant(rs, 17), OrderRecords.instant(rs, 18), OrderRecords.instant(rs, 19),
                OrderRecords.instant(rs, 20), OrderRecords.instant(rs, 21), OrderRecords.instant(rs, 22), rs.getString(23),
                OrderRecords.instant(rs, 24), rs.getString(25), rs.getString(26), OrderRecords.instant(rs, 27), OrderRecords.instant(rs, 28),
                rs.getString(29), rs.getString(30), rs.getLong(31), longOrNull(rs, 32), rs.getObject(33, UUID.class), rs.getObject(34, UUID.class));
    }

    private static Long longOrNull(ResultSet rs, int i) throws SQLException {
        long v = rs.getLong(i);
        return rs.wasNull() ? null : v;
    }

    private static ProposalRow proposalRow(ResultSet rs, List<ProposalLineRow> lines) throws SQLException {
        return new ProposalRow(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getObject(3, UUID.class), rs.getInt(4), rs.getString(5),
                rs.getString(6), rs.getBigDecimal(7), rs.getBigDecimal(8), rs.getBigDecimal(9), rs.getBigDecimal(10), rs.getBigDecimal(11),
                rs.getString(12), rs.getString(13), OrderRecords.instant(rs, 14), OrderRecords.instant(rs, 15), OrderRecords.instant(rs, 16),
                OrderRecords.instant(rs, 17), rs.getString(18), rs.getObject(19, UUID.class), rs.getString(20), lines, rs.getObject(21, UUID.class));
    }

    static CorrectionRow correctionRow(ResultSet rs, int n) throws SQLException {
        return new CorrectionRow(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), rs.getObject(4, UUID.class),
                rs.getString(5), rs.getBigDecimal(6), rs.getBigDecimal(7), rs.getString(8), rs.getString(9), rs.getLong(10),
                rs.getObject(11, UUID.class), OrderRecords.instant(rs, 12), rs.getObject(13, UUID.class), OrderRecords.instant(rs, 14),
                rs.getString(15));
    }
}
