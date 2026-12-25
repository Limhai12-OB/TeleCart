package com.telecart.ordering;

import com.telecart.platform.web.FieldValidationException;
import com.telecart.seller.SellerStanding;
import com.telecart.store.StoreCheckoutTerms;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Seller order actions (PROMPT-016B; FR-ORDER-005, FR-ORDER-006, FR-ORDER-020 to FR-ORDER-023, RD-G06, RD-O04 to RD-O06,
 * RD-P02, RD-Q01, RD-R01). Every method runs in the owned store's tenant transaction (StoreAccess) and locks the order row
 * before checking anything that depends on its state, so a concurrent customer cancellation, quote decision or expiry
 * serializes with the action and exactly one outcome wins.
 *
 * <p>Check order: the order exists in this store (else 404); the seller's standing; the state; the caller's
 * {@code expectedVersion} (stale views are refused with ORDER_CHANGED); then the action's own rules.
 */
@Service
class SellerOrderService {

    static final Set<String> REJECTION_REASONS = Set.of("OUT_OF_STOCK", "CANNOT_DELIVER_TO_AREA", "OTHER");
    static final int MAX_NOTE = 500;

    private final OrderRecords records;
    private final OrderTransitions transitions;
    private final StoreCheckoutTerms terms;
    private final SellerStanding standing;
    private final OrderSettlement settlement;
    private final AftersalesRecords aftersales;
    private final OrderCancellations cancellations;
    private final OrderReturns returns;
    private final OrderRefunds refunds;
    private final CashDifferences cash;
    private final ExchangeProposals exchanges;
    private final FinancialCorrections corrections;

    SellerOrderService(OrderRecords records, OrderTransitions transitions, StoreCheckoutTerms terms, SellerStanding standing,
                       OrderSettlement settlement, AftersalesRecords aftersales, OrderCancellations cancellations, OrderReturns returns,
                       OrderRefunds refunds, CashDifferences cash, ExchangeProposals exchanges, FinancialCorrections corrections) {
        this.exchanges = exchanges;
        this.corrections = corrections;
        this.records = records;
        this.transitions = transitions;
        this.terms = terms;
        this.standing = standing;
        this.settlement = settlement;
        this.aftersales = aftersales;
        this.cancellations = cancellations;
        this.returns = returns;
        this.refunds = refunds;
        this.cash = cash;
    }

    /** getOrder. */
    OrderViews.SellerOrder view(UUID sellerId, UUID storeId, UUID orderId) {
        OrderRecords.Row row = records.byId(storeId, orderId, false).orElseThrow(OrderErrors::notFound);
        return records.sellerView(row, mayConfirmOrQuote(sellerId, storeId), mayReject(sellerId));
    }

    /** acceptOrder: a pending pickup request becomes Confirmed (delivery requests need a quote). */
    OrderViews.SellerOrder confirm(UUID sellerId, UUID storeId, UUID orderId, OrderViews.OrderActionRequest body) {
        long expected = expectedVersion(body == null ? null : body.expectedVersion());
        OrderRecords.Row order = records.byId(storeId, orderId, true).orElseThrow(OrderErrors::notFound);
        requireConfirmOrQuoteStanding(sellerId, storeId);
        requireState(order, OrderTransitions.PENDING);
        requireVersion(order, expected);
        if (!order.pickup()) {
            throw OrderErrors.quoteRequired();
        }
        requireBeforeConfirmationDeadline(order);
        transitions.confirm(order, sellerId);
        return reread(sellerId, storeId, orderId);
    }

    /**
     * rejectOrder: a pending request, or an awaiting-acceptance order whose quote the seller withdraws, becomes Rejected.
     * Allowed for Restricted sellers (RD-G06); refused under security lockdown.
     */
    OrderViews.SellerOrder reject(UUID sellerId, UUID storeId, UUID orderId, OrderViews.OrderRejectionRequest body) {
        long expected = expectedVersion(body == null ? null : body.expectedVersion());
        String reason = body.reason();
        if (reason == null || !REJECTION_REASONS.contains(reason)) {
            throw new FieldValidationException("reason", "VALIDATION_FAILED", "Choose a reason from the list.");
        }
        String note = body.note() == null || body.note().isBlank() ? null : body.note().strip();
        if (note != null && (note.length() > MAX_NOTE || note.chars().anyMatch(c -> Character.isISOControl(c) && c != '\n'))) {
            throw new FieldValidationException("note", "VALIDATION_FAILED", "Use at most " + MAX_NOTE + " characters.");
        }
        if ("OTHER".equals(reason) && note == null) {
            throw new FieldValidationException("note", "VALIDATION_FAILED", "Add a short note for your records.");
        }
        OrderRecords.Row order = records.byId(storeId, orderId, true).orElseThrow(OrderErrors::notFound);
        if (!mayReject(sellerId)) {
            throw OrderErrors.accountLockedDown();
        }
        if (!OrderTransitions.PENDING.equals(order.status()) && !OrderTransitions.AWAITING.equals(order.status())) {
            throw OrderErrors.invalidTransition(order.status());
        }
        requireVersion(order, expected);
        // A passed deadline ends the order by expiry, not by rejection (review finding 5): the end reason stays
        // CONFIRMATION_DEADLINE_PASSED or QUOTE_EXPIRED when the expiry job has not run yet.
        if (OrderTransitions.PENDING.equals(order.status())) {
            requireBeforeConfirmationDeadline(order);
        } else {
            Instant now = transitions.now();
            boolean live = records.quotes(storeId, orderId).stream()
                    .anyMatch(q -> q.open() && now.isBefore(q.expiresAt()));
            if (!live) {
                throw OrderErrors.quoteExpired();
            }
        }
        transitions.reject(order, sellerId, reason, note);
        return reread(sellerId, storeId, orderId);
    }

    /**
     * createOrderQuote: version 1 from Pending confirmation within the confirmation deadline; versions 2 and 3 from Awaiting
     * acceptance while the current version has not expired. Delivery orders only.
     */
    OrderViews.SellerOrder quote(UUID sellerId, UUID storeId, UUID orderId, OrderViews.OrderQuoteRequest body) {
        long expected = expectedVersion(body == null ? null : body.expectedVersion());
        String estimate = OrderQuotes.estimate(body.estimate());
        OrderRecords.Row order = records.byId(storeId, orderId, true).orElseThrow(OrderErrors::notFound);
        // The currency comes from the order, so the amount is validated once the order is known.
        BigDecimal fee = OrderQuotes.fee(body.deliveryFee(), order.currency());
        requireConfirmOrQuoteStanding(sellerId, storeId);
        if (order.pickup()) {
            throw OrderErrors.quoteNotApplicable();
        }
        Instant now = transitions.now();
        List<OrderRecords.QuoteRow> quotes = records.quotes(storeId, orderId);
        switch (order.status()) {
            case OrderTransitions.PENDING -> {
                requireVersion(order, expected);
                requireBeforeConfirmationDeadline(order);
            }
            case OrderTransitions.AWAITING -> {
                requireVersion(order, expected);
                OrderRecords.QuoteRow open = quotes.stream().filter(OrderRecords.QuoteRow::open).findFirst()
                        .orElseThrow(() -> new IllegalStateException("Awaiting acceptance without an open quote"));
                if (open.version() >= OrderQuotes.MAX_VERSION) {
                    throw OrderErrors.quoteRevisionLimit();
                }
                if (!now.isBefore(open.expiresAt())) {
                    throw OrderErrors.quoteExpired();
                }
            }
            default -> throw OrderErrors.invalidTransition(order.status());
        }
        transitions.issueQuote(order, quotes, sellerId, fee, estimate);
        return reread(sellerId, storeId, orderId);
    }

    // ---------------------------------------------------------------- PROMPT-016C: payment and fulfillment

    /**
     * The common frame of the payment and fulfillment actions: the order exists in this store (else 404) and is locked, the
     * caller saw its current version (else ORDER_CHANGED), then the action checks its own state guards (OrderGuards) and
     * rules inside {@link OrderSettlement}. Returns the re-read seller view.
     */
    private OrderViews.SellerOrder act(UUID sellerId, UUID storeId, UUID orderId, Long expectedVersion,
                                       java.util.function.Consumer<OrderRecords.Row> action) {
        long expected = expectedVersion(expectedVersion);
        OrderRecords.Row order = records.byId(storeId, orderId, true).orElseThrow(OrderErrors::notFound);
        requireNotLockedDown(sellerId);
        requireVersion(order, expected);
        action.accept(order);
        return reread(sellerId, storeId, orderId);
    }

    /**
     * The frame of the request-scoped after-sales actions (PROMPT-017): the record ({@code table}) exists in this store (else
     * 404); its order is locked first, then the record; standing and version are checked as for every order action.
     */
    private <T> OrderViews.SellerOrder actOn(UUID sellerId, UUID storeId, String table, UUID recordId, Long expectedVersion,
                                             java.util.function.Function<OrderRecords.Row, T> load,
                                             java.util.function.BiConsumer<OrderRecords.Row, T> action) {
        long expected = expectedVersion(expectedVersion);
        UUID orderId = aftersales.orderOf(table, storeId, recordId).orElseThrow(OrderErrors::notFound);
        OrderRecords.Row order = records.byId(storeId, orderId, true).orElseThrow(OrderErrors::notFound);
        requireNotLockedDown(sellerId);
        requireVersion(order, expected);
        T record = load.apply(order);
        action.accept(order, record);
        return reread(sellerId, storeId, orderId);
    }

    OrderViews.SellerOrder verifyPayment(UUID sellerId, UUID storeId, UUID orderId, OrderViews.PaymentVerificationRequest body) {
        OrderViews.PaymentVerificationRequest b = body == null ? new OrderViews.PaymentVerificationRequest(null, null, null, null, null, null) : body;
        if (!OrderSettlement.amountFormat(b.amountReceived())) {
            throw new FieldValidationException("amountReceived", "VALIDATION_FAILED", "Enter the amount received, for example 12.50.");
        }
        OrderViews.PaymentChecklist c = b.checklist();
        if (c == null || !Boolean.TRUE.equals(c.fundsInOwnAccount()) || !Boolean.TRUE.equals(c.amountMatches())
                || !Boolean.TRUE.equals(c.currencyMatches()) || !Boolean.TRUE.equals(c.recipientMatches())) {
            throw new FieldValidationException("checklist", "VALIDATION_FAILED",
                    "Check your own account: the money must be there, in full, in the order currency, to the account shown to the customer.");
        }
        OrderSettlement.reference(b.transactionReference(), "transactionReference");
        OrderSettlement.note(b.note(), "note", false);
        return act(sellerId, storeId, orderId, b.expectedVersion(), o -> settlement.verify(o, sellerId, b));
    }

    OrderViews.SellerOrder rejectPayment(UUID sellerId, UUID storeId, UUID orderId, OrderViews.PaymentEvidenceRejectionRequest body) {
        if (body == null) {
            throw new FieldValidationException("expectedVersion", "VALIDATION_FAILED", "Refresh the order and try again.");
        }
        return act(sellerId, storeId, orderId, body.expectedVersion(), o -> settlement.rejectEvidence(o, sellerId, body.reasonCode(), body.note()));
    }

    OrderViews.SellerOrder recordMismatch(UUID sellerId, UUID storeId, UUID orderId, OrderViews.PaymentMismatchRequest body) {
        if (body == null) {
            throw new FieldValidationException("expectedVersion", "VALIDATION_FAILED", "Refresh the order and try again.");
        }
        if (!OrderSettlement.amountFormat(body.amountReceived())) {
            throw new FieldValidationException("amountReceived", "VALIDATION_FAILED", "Enter the amount received, for example 12.50.");
        }
        return act(sellerId, storeId, orderId, body.expectedVersion(), o -> settlement.recordMismatch(o, sellerId, body));
    }

    OrderViews.SellerOrder cancelForMismatch(UUID sellerId, UUID storeId, UUID orderId, OrderViews.OrderNoteRequest body) {
        OrderViews.OrderNoteRequest b = body == null ? new OrderViews.OrderNoteRequest(null, null) : body;
        OrderSettlement.note(b.note(), "note", true);
        return act(sellerId, storeId, orderId, b.expectedVersion(), o -> settlement.cancelForMismatch(o, sellerId, b.note()));
    }

    OrderViews.SellerOrder latePayment(UUID sellerId, UUID storeId, UUID orderId, OrderViews.LatePaymentRequest body) {
        if (body == null) {
            throw new FieldValidationException("expectedVersion", "VALIDATION_FAILED", "Refresh the order and try again.");
        }
        if (!OrderSettlement.amountFormat(body.amountReceived())) {
            throw new FieldValidationException("amountReceived", "VALIDATION_FAILED", "Enter the amount received, for example 12.50.");
        }
        return act(sellerId, storeId, orderId, body.expectedVersion(), o -> settlement.latePayment(o, sellerId, body));
    }

    OrderViews.SellerOrder cashCollection(UUID sellerId, UUID storeId, UUID orderId, OrderViews.CashCollectionRequest body) {
        if (body == null) {
            throw new FieldValidationException("expectedVersion", "VALIDATION_FAILED", "Refresh the order and try again.");
        }
        if (!OrderSettlement.amountFormat(body.amountReceived())) {
            throw new FieldValidationException("amountReceived", "VALIDATION_FAILED", "Enter the cash received, for example 12.50.");
        }
        return act(sellerId, storeId, orderId, body.expectedVersion(), o -> settlement.cashCollection(o, sellerId, body));
    }

    OrderViews.SellerOrder startPreparing(UUID sellerId, UUID storeId, UUID orderId, OrderViews.OrderActionRequest body) {
        return act(sellerId, storeId, orderId, body == null ? null : body.expectedVersion(), o -> settlement.startPreparing(o, sellerId));
    }

    OrderViews.SellerOrder markReady(UUID sellerId, UUID storeId, UUID orderId, OrderViews.OrderActionRequest body) {
        return act(sellerId, storeId, orderId, body == null ? null : body.expectedVersion(), o -> settlement.markReady(o, sellerId));
    }

    /** recordCollection result: the view, or a pickup-code refusal raised after its failure count committed. */
    record CollectionResult(OrderViews.SellerOrder view, com.telecart.platform.web.BusinessRuleViolation refusal) {
    }

    CollectionResult recordCollection(UUID sellerId, UUID storeId, UUID orderId, OrderViews.CollectionRequest body) {
        OrderViews.CollectionRequest b = body == null ? new OrderViews.CollectionRequest(null, null, null, null) : body;
        long expected = expectedVersion(b.expectedVersion());
        // The order must exist in this store before anything about the request is answered.
        OrderRecords.Row order = records.byId(storeId, orderId, true).orElseThrow(OrderErrors::notFound);
        requireNotLockedDown(sellerId);
        if (b.pickupCode() != null && !b.pickupCode().matches("^[0-9]{6}$")) {
            throw new FieldValidationException("pickupCode", "VALIDATION_FAILED", "Enter the customer's 6-digit pickup code.");
        }
        String override = b.overrideReason() == null || b.overrideReason().isBlank() ? null : b.overrideReason().strip();
        if (override != null && (override.length() < 5 || override.length() > MAX_NOTE
                || override.chars().anyMatch(ch -> Character.isISOControl(ch) && ch != '\n'))) {
            throw new FieldValidationException("overrideReason", "VALIDATION_FAILED", "Write why the code could not be checked (5 to 500 characters).");
        }
        if (b.pickupCode() == null && override == null) {
            throw new FieldValidationException("pickupCode", "VALIDATION_FAILED",
                    "Enter the customer's pickup code, or write why you hand over the order without it.");
        }
        if (b.cashAmountReceived() != null && !OrderSettlement.amountFormat(b.cashAmountReceived())) {
            throw new FieldValidationException("cashAmountReceived", "VALIDATION_FAILED", "Enter the cash received, for example 12.50.");
        }
        requireVersion(order, expected);
        java.math.BigDecimal cash = b.cashAmountReceived() == null ? null
                : OrderSettlement.amount(b.cashAmountReceived(), order.currency(), "cashAmountReceived");
        OrderSettlement.CollectionOutcome outcome = settlement.recordCollection(order, sellerId, b, cash, override);
        if (!outcome.collected()) {
            return new CollectionResult(null, outcome.lockedUntil() != null ? OrderErrors.pickupCodeLocked(outcome.lockedUntil())
                    : OrderErrors.pickupCodeInvalid(outcome.attemptsLeft()));
        }
        return new CollectionResult(reread(sellerId, storeId, orderId), null);
    }

    OrderViews.SellerOrder cancelUncollected(UUID sellerId, UUID storeId, UUID orderId, OrderViews.OrderNoteRequest body) {
        OrderViews.OrderNoteRequest b = body == null ? new OrderViews.OrderNoteRequest(null, null) : body;
        OrderSettlement.note(b.note(), "note", true);
        return act(sellerId, storeId, orderId, b.expectedVersion(), o -> settlement.cancelUncollected(o, sellerId, b.note()));
    }

    OrderViews.SellerOrder dispatch(UUID sellerId, UUID storeId, UUID orderId, OrderViews.OrderActionRequest body) {
        return act(sellerId, storeId, orderId, body == null ? null : body.expectedVersion(), o -> settlement.dispatch(o, sellerId));
    }

    OrderViews.SellerOrder outForDelivery(UUID sellerId, UUID storeId, UUID orderId, OrderViews.OrderActionRequest body) {
        return act(sellerId, storeId, orderId, body == null ? null : body.expectedVersion(), o -> settlement.markOutForDelivery(o, sellerId));
    }

    OrderViews.SellerOrder delivered(UUID sellerId, UUID storeId, UUID orderId, OrderViews.OrderActionRequest body) {
        return act(sellerId, storeId, orderId, body == null ? null : body.expectedVersion(), o -> settlement.markDelivered(o, sellerId));
    }

    OrderViews.SellerOrder deliveryFailure(UUID sellerId, UUID storeId, UUID orderId, OrderViews.DeliveryFailureRequest body) {
        OrderViews.DeliveryFailureRequest b = body == null ? new OrderViews.DeliveryFailureRequest(null, null, null) : body;
        return act(sellerId, storeId, orderId, b.expectedVersion(), o -> settlement.deliveryFailure(o, sellerId, b.reasonCode(), b.note()));
    }

    OrderViews.SellerOrder redelivery(UUID sellerId, UUID storeId, UUID orderId, OrderViews.RedeliveryAttemptRequest body) {
        OrderViews.RedeliveryAttemptRequest b = body == null ? new OrderViews.RedeliveryAttemptRequest(null, null) : body;
        OrderSettlement.note(b.customerAgreementNote(), "customerAgreementNote", true);
        return act(sellerId, storeId, orderId, b.expectedVersion(), o -> settlement.redeliver(o, sellerId, b.customerAgreementNote()));
    }

    OrderViews.SellerOrder returnToSeller(UUID sellerId, UUID storeId, UUID orderId, OrderViews.OrderNoteRequest body) {
        OrderViews.OrderNoteRequest b = body == null ? new OrderViews.OrderNoteRequest(null, null) : body;
        OrderSettlement.note(b.note(), "note", true);
        return act(sellerId, storeId, orderId, b.expectedVersion(), o -> settlement.returnToSeller(o, sellerId, b.note()));
    }

    // ---------------------------------------------------------------- PROMPT-017: after-sales exceptions

    OrderViews.SellerOrder approveCancellation(UUID sellerId, UUID storeId, UUID requestId, OrderViews.OrderActionRequest body) {
        return actOn(sellerId, storeId, "cancellation_request", requestId, body == null ? null : body.expectedVersion(),
                o -> aftersales.cancellation(storeId, requestId, true).orElseThrow(OrderErrors::notFound),
                (o, r) -> cancellations.approve(o, r, sellerId));
    }

    OrderViews.SellerOrder declineCancellation(UUID sellerId, UUID storeId, UUID requestId, OrderViews.OrderNoteRequest body) {
        OrderViews.OrderNoteRequest b = body == null ? new OrderViews.OrderNoteRequest(null, null) : body;
        OrderSettlement.note(b.note(), "note", true);
        return actOn(sellerId, storeId, "cancellation_request", requestId, b.expectedVersion(),
                o -> aftersales.cancellation(storeId, requestId, true).orElseThrow(OrderErrors::notFound),
                (o, r) -> cancellations.decline(o, r, sellerId, b.note()));
    }

    OrderViews.SellerOrder missingStock(UUID sellerId, UUID storeId, UUID orderId, AftersalesViews.MissingStockCancellation body) {
        AftersalesViews.MissingStockCancellation b = body == null ? new AftersalesViews.MissingStockCancellation(null, null, null) : body;
        OrderSettlement.note(b.note(), "note", true);
        return act(sellerId, storeId, orderId, b.expectedVersion(), o -> cancellations.missingStock(o, sellerId, b));
    }

    OrderViews.SellerOrder decideReturn(UUID sellerId, UUID storeId, UUID returnId, AftersalesViews.ReturnDecisionRequest body) {
        AftersalesViews.ReturnDecisionRequest b = body == null ? new AftersalesViews.ReturnDecisionRequest(null, null, null) : body;
        return actOn(sellerId, storeId, "return_request", returnId, b.expectedVersion(), o -> returnRow(storeId, returnId),
                (o, r) -> returns.decide(o, r, sellerId, b));
    }

    OrderViews.SellerOrder returnReceipt(UUID sellerId, UUID storeId, UUID returnId, AftersalesViews.ReturnReceiptRequest body) {
        AftersalesViews.ReturnReceiptRequest b = body == null ? new AftersalesViews.ReturnReceiptRequest(null, null) : body;
        return actOn(sellerId, storeId, "return_request", returnId, b.expectedVersion(), o -> returnRow(storeId, returnId),
                (o, r) -> returns.receipt(o, r, sellerId, b));
    }

    OrderViews.SellerOrder returnInspection(UUID sellerId, UUID storeId, UUID returnId, AftersalesViews.ReturnInspection body) {
        AftersalesViews.ReturnInspection b = body == null ? new AftersalesViews.ReturnInspection(null, null) : body;
        return actOn(sellerId, storeId, "return_request", returnId, b.expectedVersion(), o -> returnRow(storeId, returnId),
                (o, r) -> returns.inspect(o, r, sellerId, b));
    }

    OrderViews.SellerOrder resolveReturn(UUID sellerId, UUID storeId, UUID returnId, AftersalesViews.ReturnResolution body) {
        AftersalesViews.ReturnResolution b = body == null ? new AftersalesViews.ReturnResolution(null, null) : body;
        return actOn(sellerId, storeId, "return_request", returnId, b.expectedVersion(), o -> returnRow(storeId, returnId),
                (o, r) -> returns.resolve(o, r, sellerId, b.note()));
    }

    OrderViews.SellerOrder undeliveredInspection(UUID sellerId, UUID storeId, UUID orderId, AftersalesViews.ReturnInspection body) {
        AftersalesViews.ReturnInspection b = body == null ? new AftersalesViews.ReturnInspection(null, null) : body;
        return act(sellerId, storeId, orderId, b.expectedVersion(), o -> returns.inspectUndelivered(o, sellerId, b));
    }

    OrderViews.SellerOrder cashAdjustment(UUID sellerId, UUID storeId, UUID orderId, AftersalesViews.CashAdjustmentRequest body) {
        AftersalesViews.CashAdjustmentRequest b = body == null ? new AftersalesViews.CashAdjustmentRequest(null, null, null, null) : body;
        if (b.amount() != null && !OrderSettlement.amountFormat(b.amount())) {
            throw new FieldValidationException("amount", "VALIDATION_FAILED", "Enter the amount, for example 12.50.");
        }
        return act(sellerId, storeId, orderId, b.expectedVersion(), o -> cash.adjust(o, sellerId, b));
    }

    OrderViews.SellerOrder refundProgress(UUID sellerId, UUID storeId, UUID refundId, AftersalesViews.RefundProgress body) {
        AftersalesViews.RefundProgress b = body == null ? new AftersalesViews.RefundProgress(null, null, null) : body;
        return actOn(sellerId, storeId, "refund_obligation", refundId, b.expectedVersion(), o -> refundRow(storeId, refundId),
                (o, f) -> refunds.progress(o, f, sellerId, b.action(), b.note()));
    }

    OrderViews.SellerOrder refundCompletion(UUID sellerId, UUID storeId, UUID refundId, AftersalesViews.RefundCompletion body) {
        AftersalesViews.RefundCompletion b = body == null ? new AftersalesViews.RefundCompletion(null, null, null, null, null, null) : body;
        if (!OrderSettlement.amountFormat(b.amount())) {
            throw new FieldValidationException("amount", "VALIDATION_FAILED", "Enter the amount refunded, for example 12.50.");
        }
        return actOn(sellerId, storeId, "refund_obligation", refundId, b.expectedVersion(), o -> refundRow(storeId, refundId),
                (o, f) -> refunds.complete(o, f, sellerId, b));
    }

    OrderViews.SellerOrder refundDisputeResolution(UUID sellerId, UUID storeId, UUID refundId, OrderViews.OrderNoteRequest body) {
        OrderViews.OrderNoteRequest b = body == null ? new OrderViews.OrderNoteRequest(null, null) : body;
        OrderSettlement.note(b.note(), "note", true);
        return actOn(sellerId, storeId, "refund_obligation", refundId, b.expectedVersion(), o -> refundRow(storeId, refundId),
                (o, f) -> refunds.resolveDispute(o, f, sellerId, b.note()));
    }

    // ---------------------------------------------------------------- PROMPT-017.1

    /** proposeExchange (§2.1): RESTRICTED and SUSPENDED sellers may still settle an existing obligation; lockdown refuses. */
    OrderViews.SellerOrder proposeExchange(UUID sellerId, UUID storeId, UUID returnId, AftersalesViews.ExchangeProposalCreate body) {
        AftersalesViews.ExchangeProposalCreate b = body == null ? new AftersalesViews.ExchangeProposalCreate(null, null, null, null, null) : body;
        return actOn(sellerId, storeId, "return_request", returnId, b.expectedVersion(), o -> returnRow(storeId, returnId),
                (o, r) -> exchanges.propose(o, r, sellerId, b));
    }

    /** proposeRefundCorrection (§5.2). */
    OrderViews.SellerOrder proposeRefundCorrection(UUID sellerId, UUID storeId, UUID refundId, AftersalesViews.RefundCorrectionCreate body) {
        AftersalesViews.RefundCorrectionCreate b = body == null ? new AftersalesViews.RefundCorrectionCreate(null, null, null) : body;
        return actOn(sellerId, storeId, "refund_obligation", refundId, b.expectedVersion(), o -> refundRow(storeId, refundId),
                (o, f) -> corrections.proposeRefund(o, f, sellerId, b));
    }

    AftersalesViews.CancellationRequestPage cancellationPage(UUID storeId, String status, int limit, int offset) {
        List<AftersalesRecords.CancelRow> rows = aftersales.cancellationPage(storeId, status, limit + 1, offset);
        List<AftersalesViews.CancellationRequestView> items = rows.stream().limit(limit).map(AftersalesRecords::view).toList();
        return new AftersalesViews.CancellationRequestPage(items, rows.size() > limit ? CustomerOrderService.OrderCursor.encode(offset + limit) : null);
    }

    AftersalesViews.ReturnRequestPage returnPage(UUID storeId, String status, int limit, int offset) {
        List<AftersalesRecords.ReturnRow> rows = aftersales.returnPage(storeId, status, limit + 1, offset);
        List<AftersalesViews.ReturnRequestView> items = rows.stream().limit(limit)
                .map(r -> aftersales.view(r, aftersales.sellerReturnActions(r), true)).toList();
        return new AftersalesViews.ReturnRequestPage(items, rows.size() > limit ? CustomerOrderService.OrderCursor.encode(offset + limit) : null);
    }

    AftersalesViews.RefundPage refundPage(UUID storeId, String status, int limit, int offset) {
        List<AftersalesRecords.RefundRow> rows = aftersales.refundPage(storeId, status, limit + 1, offset);
        List<AftersalesViews.RefundView> items = rows.stream().limit(limit)
                .map(f -> aftersales.view(f, aftersales.sellerRefundActions(f), true)).toList();
        return new AftersalesViews.RefundPage(items, rows.size() > limit ? CustomerOrderService.OrderCursor.encode(offset + limit) : null);
    }

    private AftersalesRecords.ReturnRow returnRow(UUID storeId, UUID returnId) {
        return aftersales.returnRequest(storeId, returnId, true).orElseThrow(OrderErrors::notFound);
    }

    private AftersalesRecords.RefundRow refundRow(UUID storeId, UUID refundId) {
        return aftersales.refund(storeId, refundId, true).orElseThrow(OrderErrors::notFound);
    }

    // ---------------------------------------------------------------- guards

    /** RD-U05: strict lockdown refuses every seller order mutation (defense in depth; lockdown also revokes sessions). */
    private void requireNotLockedDown(UUID sellerId) {
        if (!mayReject(sellerId)) {
            throw OrderErrors.sellerLockedDown();
        }
    }

    /** Rejection is allowed for Restricted sellers (RD-G06) and refused under lockdown or deactivation. */
    private boolean mayReject(UUID sellerId) {
        String restriction = standing.restriction(sellerId);
        return !"SECURITY_LOCKDOWN".equals(restriction) && !"DEACTIVATED".equals(restriction);
    }

    private boolean mayConfirmOrQuote(UUID sellerId, UUID storeId) {
        return "ACTIVE".equals(standing.restriction(sellerId))
                && !terms.terms(storeId).map(t -> "SUSPENDED".equals(t.status())).orElse(true);
    }

    private void requireConfirmOrQuoteStanding(UUID sellerId, UUID storeId) {
        if (terms.terms(storeId).map(t -> "SUSPENDED".equals(t.status())).orElse(true)) {
            throw OrderErrors.storeSuspended();
        }
        // Any standing other than Active (Restricted, and also lockdown, whose sessions are revoked anyway) refuses.
        if (!"ACTIVE".equals(standing.restriction(sellerId))) {
            throw OrderErrors.sellerRestricted();
        }
    }

    private static void requireState(OrderRecords.Row order, String state) {
        if (!state.equals(order.status())) {
            throw OrderErrors.invalidTransition(order.status());
        }
    }

    private static void requireVersion(OrderRecords.Row order, long expected) {
        if (order.version() != expected) {
            throw OrderErrors.orderChanged(order.version());
        }
    }

    private void requireBeforeConfirmationDeadline(OrderRecords.Row order) {
        if (!order.confirmationDeadline().isAfter(transitions.now())) {
            throw OrderErrors.confirmationDeadlinePassed();
        }
    }

    private static long expectedVersion(Long value) {
        if (value == null || value < 0) {
            throw new FieldValidationException("expectedVersion", "VALIDATION_FAILED", "Refresh the order and try again.");
        }
        return value;
    }

    private OrderViews.SellerOrder reread(UUID sellerId, UUID storeId, UUID orderId) {
        return view(sellerId, storeId, orderId);
    }
}
