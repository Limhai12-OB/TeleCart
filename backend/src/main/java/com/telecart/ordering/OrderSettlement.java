package com.telecart.ordering;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.inventory.OrderReservations;
import com.telecart.platform.crypto.SecretBox;
import com.telecart.platform.web.FieldValidationException;
import com.telecart.store.StoreCheckoutTerms;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * Payment (SM-05) and fulfillment (SM-06) changes of a Confirmed order, its automatic completion (SM-04) and reservation
 * settlement (SM-07) (PROMPT-016C; FR-PAY-009 to FR-PAY-030, FR-FUL-006 to FR-FUL-019, FR-INV-008; RD-F01, RD-G01, RD-G09,
 * RD-T02, RD-T03).
 *
 * <p>Every method runs in the caller's tenant transaction with the order row already locked ({@code SELECT … FOR UPDATE}) and,
 * for seller commands, the expected version already checked. Locking order is always: order row, then the order's
 * reservation rows, then inventory balance rows in ascending variant id (OrderReservations), so dispatch, collection,
 * cancellation, expiry and seller stock adjustments never deadlock. Each state update is also conditional on the expected
 * current state as a last line of defense. History rows, payment events, refund obligations, audit events and outbox
 * events commit with the change or not at all. Nothing external (Telegram) is called here. Seller actions write no seller
 * notice (the seller made the change); customer notices go through {@link OrderJournal#customerNotice}.
 *
 * <p>Verification is always the seller's manual decision after checking their own account; nothing here is automatic and
 * a customer report is never proof of payment.
 */
@Component
class OrderSettlement {

    static final Set<String> REJECTION_REASONS = Set.of("NOT_RECEIVED", "INCORRECT_RECIPIENT", "DUPLICATE_REFERENCE");
    static final Set<String> DELIVERY_FAILURES = Set.of("FAILED_DELIVERY", "CUSTOMER_REFUSED");
    static final Set<String> CURRENCIES = Set.of("USD", "KHR");
    static final int MAX_NOTE = 500;
    static final int MAX_REFERENCE = 64;
    private static final String AMOUNT_PATTERN = "^[0-9]{1,10}(\\.[0-9]{1,2})?$";
    /** Columns a fulfillment step may stamp (never a request value). */
    private static final Set<String> STAMPS = Set.of("preparing_at", "dispatched_at", "out_for_delivery_at", "delivered_at");

    /** Outcome of a collection attempt: success, or a wrong code whose failure count must still commit. */
    record CollectionOutcome(boolean collected, int attemptsLeft, Instant lockedUntil) {
    }

    private final JdbcClient jdbc;
    private final OrderRecords records;
    private final OrderTransitions transitions;
    private final OrderJournal journal;
    private final OrderReservations reservations;
    private final OrderPaymentStart paymentStart;
    private final AuditRecorder audit;
    private final SecretBox secrets;
    private final StoreCheckoutTerms terms;
    private final JsonMapper json;
    private final OrderRefunds refunds;
    private final OrderEscalations escalations;
    private final AftersalesRecords aftersales;

    OrderSettlement(JdbcClient jdbc, OrderRecords records, OrderTransitions transitions, OrderJournal journal, OrderReservations reservations,
                    OrderPaymentStart paymentStart, AuditRecorder audit, SecretBox secrets, StoreCheckoutTerms terms, JsonMapper json,
                    OrderRefunds refunds, OrderEscalations escalations, AftersalesRecords aftersales) {
        this.refunds = refunds;
        this.escalations = escalations;
        this.aftersales = aftersales;
        this.jdbc = jdbc;
        this.records = records;
        this.transitions = transitions;
        this.journal = journal;
        this.reservations = reservations;
        this.paymentStart = paymentStart;
        this.audit = audit;
        this.secrets = secrets;
        this.terms = terms;
        this.json = json;
    }

    // ================================================================ customer

    /**
     * submitPaymentEvidence (RD-T02): "I have paid", with an optional transaction reference. Awaiting payment or Verification
     * failed → Pending verification; during reconciliation the report is recorded as evidence without a status change.
     */
    void report(OrderRecords.Row o, String reference) {
        boolean repeated = OrderGuards.confirmed(o) && o.online() && "PENDING_VERIFICATION".equals(o.paymentStatus());
        if (!OrderGuards.mayReport(o) && !repeated) {
            throw OrderErrors.invalidTransition(o.status());
        }
        // M3: at most one undecided report. A further report while the latest one is still undecided changes nothing
        // (no row, no notice, no version bump); the caller returns the current view.
        if (records.paymentFacts(o.storeId(), o.id()).undecidedReport()) {
            return;
        }
        if (repeated) {
            // Pending verification always follows a report; without an undecided one the state would be inconsistent.
            throw OrderErrors.invalidTransition(o.status());
        }
        Instant now = journal.now();
        String from = o.paymentStatus();
        boolean moves = Set.of("AWAITING_PAYMENT", "VERIFICATION_FAILED").contains(from);
        if (moves) {
            int updated = jdbc.sql("""
                    UPDATE customer_order SET payment_status = 'PENDING_VERIFICATION', version = version + 1
                     WHERE store_id = :s AND id = :id AND status = 'CONFIRMED' AND payment_status = :from
                    """).param("s", o.storeId()).param("id", o.id()).param("from", from).update();
            requireOne(updated, o);
            journal.history(o.storeId(), o.id(), "PAYMENT", from, "PENDING_VERIFICATION", "CUSTOMER", o.customerId(), "CUSTOMER_REPORTED", null, now);
        }
        // During reconciliation the report is evidence only: no status change and no version bump, so a seller acting on
        // the view they already have is not refused as stale.
        paymentEvent(o, "CUSTOMER_REPORT", reference, null, null, null, null, null, false, "CUSTOMER", o.customerId(), now);
        audit.record(new AuditEntry(AuditEntry.ActorType.CUSTOMER, o.customerId(), o.storeId(), "payment.reported", "customer_order",
                o.id().toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("reference", o.reference(), "withTransactionReference", reference != null,
                "paymentStatus", from)));
        journal.event("ordering.payment.reported", o.storeId(), o.id(), Map.of());
    }

    // ================================================================ seller: payment

    /** verifyPayment (FR-PAY-011 to FR-PAY-013, RD-T02, RD-F01 balance). The caller validated the request format. */
    void verify(OrderRecords.Row o, UUID sellerId, OrderViews.PaymentVerificationRequest body) {
        OrderRecords.PaymentFacts f = records.paymentFacts(o.storeId(), o.id());
        Instant now = journal.now();
        boolean balance = "MISMATCH_RECONCILIATION".equals(o.paymentStatus());
        if (OrderGuards.confirmed(o) && OrderGuards.stockReleased(o) && OrderGuards.UNRESOLVED.contains(o.paymentStatus())) {
            // OI-097: the reservations were released at the maximum hold; the payment is recorded as a late payment instead.
            throw OrderErrors.stockReleased();
        }
        if (balance && OrderGuards.confirmed(o) && OrderGuards.balanceOutstanding(o, f) == null) {
            throw OrderErrors.paymentMismatchUnresolved();
        }
        if (!OrderGuards.mayVerify(o, f, now)) {
            throw OrderErrors.invalidTransition(o.status());
        }
        BigDecimal received = amount(body.amountReceived(), o.currency(), "amountReceived");
        BigDecimal expected = balance ? OrderGuards.balanceOutstanding(o, f) : o.orderTotal();
        if (received.compareTo(expected) != 0) {
            throw OrderErrors.paymentAmountMismatch();
        }
        String reference = reference(body.transactionReference(), "transactionReference");
        String effective = reference != null ? reference : f.lastReport() == null ? null : f.lastReport().reference();
        List<String> duplicates = records.duplicateReferenceOrders(o.storeId(), o.id(), effective);
        boolean acknowledged = Boolean.TRUE.equals(body.acknowledgeDuplicateReference());
        if (!duplicates.isEmpty() && !acknowledged) {
            throw OrderErrors.duplicatePaymentReference(duplicates);
        }
        String note = note(body.note(), "note", false);
        String from = o.paymentStatus();
        setPayment(o, from, "VERIFIED", "SELLER", sellerId, balance ? "BALANCE_VERIFIED" : "SELLER_VERIFIED", note, now);
        int unheld = reservations.unhold(o.storeId(), o.id());
        if (unheld > 0) {
            journal.history(o.storeId(), o.id(), "RESERVATION", "RECONCILIATION_HOLD", "ACTIVE", "SELLER", sellerId, "PAYMENT_VERIFIED", null, now);
        }
        Map<String, Object> checklist = new LinkedHashMap<>();
        checklist.put("fundsInOwnAccount", true);
        checklist.put("amountMatches", true);
        checklist.put("currencyMatches", true);
        checklist.put("recipientMatches", true);
        paymentEvent(o, "VERIFIED", effective, received, o.currency(), checklist, balance ? "BALANCE" : null, note,
                !duplicates.isEmpty() && acknowledged, "SELLER", sellerId, now);
        Map<String, Object> details = new HashMap<>(Map.of("reference", o.reference(), "from", from, "manual", true, "balance", balance,
                "duplicateReferenceAcknowledged", !duplicates.isEmpty() && acknowledged));
        if (!duplicates.isEmpty()) {
            details.put("duplicateOrders", duplicates);
        }
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), "payment.verified", "customer_order", o.id().toString(),
                AuditEntry.Outcome.SUCCESS, null, details));
        journal.customerNotice(o.storeId(), o.id(), "PAYMENT_VERIFIED", Map.of());
        transitions.completeIfSettled(o.storeId(), o.id(), "SELLER", sellerId);
    }

    /**
     * rejectPaymentEvidence: before the deadline → Verification failed (the customer may still pay correctly). During
     * reconciliation only NOT_RECEIVED, which expires the payment and the order and releases the reservations once.
     */
    void rejectEvidence(OrderRecords.Row o, UUID sellerId, String reason, String rawNote) {
        if (reason == null || !REJECTION_REASONS.contains(reason)) {
            throw new FieldValidationException("reasonCode", "VALIDATION_FAILED", "Choose a reason from the list.");
        }
        String note = note(rawNote, "note", false);
        Instant now = journal.now();
        if (!OrderGuards.mayRejectEvidence(o, now)) {
            throw OrderErrors.invalidTransition(o.status());
        }
        String from = o.paymentStatus();
        if (OrderGuards.RECONCILIATION.contains(from)) {
            if (!"NOT_RECEIVED".equals(reason)) {
                throw new FieldValidationException("reasonCode", "VALIDATION_FAILED",
                        "After the payment deadline, record that the payment was not received, or record a mismatch.");
            }
            paymentEvent(o, "EVIDENCE_REJECTED", null, null, null, null, reason, note, false, "SELLER", sellerId, now);
            expirePayment(o, "SELLER", sellerId, reason, note, now);
            return;
        }
        setPayment(o, from, "VERIFICATION_FAILED", "SELLER", sellerId, reason, note, now);
        paymentEvent(o, "EVIDENCE_REJECTED", null, null, null, null, reason, note, false, "SELLER", sellerId, now);
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), "payment.evidence_rejected", "customer_order",
                o.id().toString(), AuditEntry.Outcome.SUCCESS, reason, Map.of("reference", o.reference(), "from", from)));
        journal.customerNotice(o.storeId(), o.id(), "PAYMENT_REJECTED", Map.of("reason", reason));
    }

    /** recordPaymentMismatch (RD-F01, RD-G09): money arrived with another amount or currency. Reservations keep their state. */
    void recordMismatch(OrderRecords.Row o, UUID sellerId, OrderViews.PaymentMismatchRequest body) {
        String kind = body.kind();
        if (kind == null || !Set.of("AMOUNT", "CURRENCY").contains(kind)) {
            throw new FieldValidationException("kind", "VALIDATION_FAILED", "Choose AMOUNT or CURRENCY.");
        }
        String currency = currency(body.currencyReceived(), "currencyReceived");
        String note = note(body.note(), "note", true);
        if (!OrderGuards.mayRecordMismatch(o)) {
            throw OrderErrors.invalidTransition(o.status());
        }
        BigDecimal received = positive(amount(body.amountReceived(), currency, "amountReceived"), "amountReceived");
        if ("AMOUNT".equals(kind)) {
            if (!currency.equals(o.currency())) {
                throw new FieldValidationException("currencyReceived", "VALIDATION_FAILED",
                        "The money arrived in another currency: record a currency mismatch.");
            }
            if (received.compareTo(o.orderTotal()) == 0) {
                throw OrderErrors.paymentAmountMatches();
            }
        } else if (currency.equals(o.currency())) {
            throw new FieldValidationException("currencyReceived", "VALIDATION_FAILED", "This is the order currency: record an amount mismatch.");
        }
        Instant now = journal.now();
        String from = o.paymentStatus();
        setPayment(o, from, "MISMATCH_RECONCILIATION", "SELLER", sellerId, "MISMATCH_" + kind, note, now);
        // INV-043 / SM-05: the order is held for reconciliation; its reservations stay counted but on hold (no quantity
        // change, fulfillment blocked). A verified balance payment returns them to Active.
        reservations.hold(o.storeId(), o.id());
        paymentEvent(o, "MISMATCH", null, received, currency, null, kind, note, false, "SELLER", sellerId, now);
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), "payment.mismatch_recorded", "customer_order",
                o.id().toString(), AuditEntry.Outcome.SUCCESS, kind, Map.of("reference", o.reference(), "from", from,
                "amountReceived", received.toPlainString(), "currencyReceived", currency)));
        journal.customerNotice(o.storeId(), o.id(), "PAYMENT_MISMATCH", Map.of());
    }

    /**
     * cancelOrderForPaymentMismatch (RD-F01): order Cancelled, payment Refund pending, reservations released once, refund
     * obligation for the amount received in the currency received.
     */
    void cancelForMismatch(OrderRecords.Row o, UUID sellerId, String rawNote) {
        String note = note(rawNote, "note", true);
        if (!OrderGuards.mayCancelForMismatch(o)) {
            throw OrderErrors.invalidTransition(o.status());
        }
        OrderRecords.Event m = records.paymentFacts(o.storeId(), o.id()).lastMismatch();
        if (m == null) {
            throw new IllegalStateException("Mismatch reconciliation without a recorded mismatch");
        }
        Instant now = journal.now();
        transitions.end(o, "CONFIRMED", "CANCELLED", "PAYMENT_MISMATCH_CANCELLED", "SELLER", sellerId, null, note, null, "REFUND_PENDING");
        paymentEvent(o, "MISMATCH_CANCELLED", null, m.amount(), m.currency(), null, null, note, false, "SELLER", sellerId, now);
        refunds.create(o, "MISMATCH_CANCELLED", null, m.currency(), m.amount(), null, "NOT_APPLICABLE", "SELLER", sellerId, now);
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), "order.cancelled_for_payment_mismatch", "customer_order",
                o.id().toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("reference", o.reference(), "refundAmount", m.amount().toPlainString(),
                "refundCurrency", m.currency())));
        journal.customerNotice(o.storeId(), o.id(), "CANCELLED_MISMATCH", Map.of());
    }

    /**
     * recordLatePayment (FR-PAY-028): Expired → Refund pending with an obligation; the order stays Expired. PROMPT-017: after
     * the maximum stock hold (OI-097) the payment established now cancels the order (PAYMENT_AFTER_STOCK_RELEASE) with an
     * obligation and no re-reservation; for an online order cancelled before payment (Void) the order stays Cancelled.
     */
    void latePayment(OrderRecords.Row o, UUID sellerId, OrderViews.LatePaymentRequest body) {
        String currency = currency(body.currencyReceived(), "currencyReceived");
        String note = note(body.note(), "note", true);
        String reference = reference(body.transactionReference(), "transactionReference");
        if (!OrderGuards.mayRecordLatePayment(o)) {
            throw OrderErrors.invalidTransition(o.status());
        }
        BigDecimal received = positive(amount(body.amountReceived(), currency, "amountReceived"), "amountReceived");
        Instant now = journal.now();
        String reason = "LATE_PAYMENT";
        if (OrderGuards.confirmed(o)) {
            reason = "PAYMENT_AFTER_STOCK_RELEASE";
            transitions.end(o, "CONFIRMED", "CANCELLED", reason, "SELLER", sellerId, null, note, null, "REFUND_PENDING");
        } else {
            String from = o.paymentStatus();
            int updated = jdbc.sql("""
                    UPDATE customer_order SET payment_status = 'REFUND_PENDING', version = version + 1
                     WHERE store_id = :s AND id = :id AND status = :st AND payment_status = :from
                    """).param("s", o.storeId()).param("id", o.id()).param("st", o.status()).param("from", from).update();
            requireOne(updated, o);
            journal.history(o.storeId(), o.id(), "PAYMENT", from, "REFUND_PENDING", "SELLER", sellerId, "LATE_PAYMENT", note, now);
        }
        paymentEvent(o, "LATE_PAYMENT", reference, received, currency, null, null, note, false, "SELLER", sellerId, now);
        refunds.create(o, reason, null, currency, received, null, "NOT_APPLICABLE", "SELLER", sellerId, now);
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), "payment.late_payment_recorded", "customer_order",
                o.id().toString(), AuditEntry.Outcome.SUCCESS, reason, Map.of("reference", o.reference(), "amount", received.toPlainString(),
                "currency", currency)));
    }

    /**
     * recordCashCollection (FR-PAY-018): cash on delivery at or after the delivery. A different amount is recorded and blocks
     * completion (the database completion check enforces it); its resolution is a later exception workflow.
     */
    void cashCollection(OrderRecords.Row o, UUID sellerId, OrderViews.CashCollectionRequest body) {
        String note = note(body.note(), "note", false);
        if ("CASH_ON_DELIVERY".equals(o.paymentMethod()) && "CASH_COLLECTED".equals(o.paymentStatus())) {
            throw OrderErrors.cashAlreadyRecorded();
        }
        if (!OrderGuards.mayRecordCash(o)) {
            throw OrderErrors.invalidTransition(o.status());
        }
        BigDecimal received = amount(body.amountReceived(), o.currency(), "amountReceived");
        Instant now = journal.now();
        recordCash(o, sellerId, received, note, now);
        transitions.completeIfSettled(o.storeId(), o.id(), "SELLER", sellerId);
    }

    private void recordCash(OrderRecords.Row o, UUID sellerId, BigDecimal received, String note, Instant now) {
        int updated = jdbc.sql("""
                UPDATE customer_order SET payment_status = 'CASH_COLLECTED', cash_received = :c, cash_collected_at = :now, version = version + 1
                 WHERE store_id = :s AND id = :id AND status = 'CONFIRMED' AND payment_status = 'CASH_DUE'
                """).param("c", received).param("now", Timestamp.from(now)).param("s", o.storeId()).param("id", o.id()).update();
        requireOne(updated, o);
        boolean difference = received.compareTo(o.orderTotal()) != 0;
        journal.history(o.storeId(), o.id(), "PAYMENT", "CASH_DUE", "CASH_COLLECTED", "SELLER", sellerId,
                difference ? "CASH_DIFFERENCE" : "CASH_COLLECTED", note, now);
        paymentEvent(o, "CASH_COLLECTED", null, received, o.currency(), null, difference ? "CASH_DIFFERENCE" : null, note, false, "SELLER",
                sellerId, now);
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), "payment.cash_collected", "customer_order",
                o.id().toString(), AuditEntry.Outcome.SUCCESS, difference ? "CASH_DIFFERENCE" : null, Map.of("reference", o.reference(),
                "amount", received.toPlainString(), "difference", received.subtract(o.orderTotal()).toPlainString())));
    }

    // ================================================================ seller: fulfillment

    void startPreparing(OrderRecords.Row o, UUID sellerId) {
        if (!OrderGuards.mayStartPreparing(o)) {
            throw OrderErrors.invalidTransition(o.status());
        }
        Instant now = journal.now();
        setFulfillment(o, "PREPARING", "preparing_at", sellerId, "SELLER_STARTED", null, now);
        auditFulfillment(o, sellerId, "order.preparing_started", Map.of());
    }

    /**
     * markReadyForPickup (FR-FUL-008, RD-G01, RD-T03): records the ready time, the collection deadline from the store's
     * period in force now (if any) and a new single-use 6-digit pickup code, stored only encrypted.
     */
    void markReady(OrderRecords.Row o, UUID sellerId) {
        if (!OrderGuards.mayMarkReady(o)) {
            throw OrderErrors.invalidTransition(o.status());
        }
        Instant now = journal.now();
        Optional<Integer> hours = terms.collectionPeriodHours(o.storeId());
        Instant deadline = hours.map(h -> now.plus(Duration.ofHours(h))).orElse(null);
        byte[] code = PickupCodes.seal(secrets, o.id(), PickupCodes.generate());
        int updated = jdbc.sql("""
                UPDATE customer_order SET fulfillment_status = 'READY_FOR_PICKUP', ready_at = :now, collection_deadline = :dl,
                       pickup_code_ciphertext = :code, pickup_code_failures = 0, pickup_code_locked_until = NULL, pickup_code_used_at = NULL,
                       version = version + 1
                 WHERE store_id = :s AND id = :id AND status = 'CONFIRMED' AND fulfillment_status = :from
                """).param("now", Timestamp.from(now)).param("dl", deadline == null ? null : Timestamp.from(deadline)).param("code", code)
                .param("s", o.storeId()).param("id", o.id()).param("from", o.fulfillmentStatus()).update();
        requireOne(updated, o);
        journal.history(o.storeId(), o.id(), "FULFILLMENT", o.fulfillmentStatus(), "READY_FOR_PICKUP", "SELLER", sellerId, "READY", null, now);
        auditFulfillment(o, sellerId, "order.ready_for_pickup", deadline == null ? Map.of() : Map.of("collectionDeadline", deadline.toString()));
        journal.customerNotice(o.storeId(), o.id(), "READY_FOR_PICKUP", deadline == null ? Map.of() : Map.of("deadline", deadline.toString()));
    }

    /**
     * recordCollection (FR-FUL-009, RD-T03, FR-INV-008). The caller validated the request format. A wrong code is counted and
     * returned as an outcome, not thrown, so the count commits; the fifth wrong code locks code entry for 15 minutes.
     */
    CollectionOutcome recordCollection(OrderRecords.Row o, UUID sellerId, OrderViews.CollectionRequest body, BigDecimal cash, String override) {
        if (!OrderGuards.confirmed(o) || !o.pickup() || !"READY_FOR_PICKUP".equals(o.fulfillmentStatus()) || OrderGuards.stockReleased(o)) {
            throw OrderErrors.invalidTransition(o.status());
        }
        if (aftersales.cancellationPending(o.storeId(), o.id())) {
            throw OrderErrors.cancellationRequestPending();
        }
        if (!OrderGuards.collectionPaymentReady(o)) {
            throw OrderErrors.paymentNotVerified();
        }
        // PROMPT-017.1: a replacement with nothing to pay (NOT_REQUIRED) records no cash even though its method is stored.
        boolean cashOnPickup = "CASH_ON_PICKUP".equals(o.paymentMethod()) && !"NOT_REQUIRED".equals(o.paymentStatus());
        if (cashOnPickup && cash == null) {
            throw new FieldValidationException("cashAmountReceived", "VALIDATION_FAILED", "Enter the cash received.");
        }
        if (!cashOnPickup && cash != null) {
            throw new FieldValidationException("cashAmountReceived", "VALIDATION_FAILED", "Cash is recorded only for cash on pickup.");
        }
        Instant now = journal.now();
        OrderRecords.Settlement st = o.s();
        if (body.pickupCode() != null) {
            if (st.pickupCodeLockedUntil() != null && now.isBefore(st.pickupCodeLockedUntil())) {
                throw OrderErrors.pickupCodeLocked(st.pickupCodeLockedUntil());
            }
            if (st.pickupCodeCiphertext() == null || !PickupCodes.matches(secrets, o.id(), st.pickupCodeCiphertext(), body.pickupCode())) {
                int failures = st.pickupCodeFailures() + 1;
                boolean lock = failures >= PickupCodes.MAX_FAILURES;
                Instant until = lock ? now.plus(PickupCodes.LOCK) : null;
                jdbc.sql("""
                        UPDATE customer_order SET pickup_code_failures = :f, pickup_code_locked_until = :until
                         WHERE store_id = :s AND id = :id AND fulfillment_status = 'READY_FOR_PICKUP'
                        """).param("f", lock ? 0 : failures).param("until", until == null ? null : Timestamp.from(until)).param("s", o.storeId())
                        .param("id", o.id()).update();
                audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), "order.pickup_code_failed", "customer_order",
                        o.id().toString(), AuditEntry.Outcome.REFUSED, lock ? "LOCKED" : "INVALID_CODE", Map.of("reference", o.reference(),
                        "failures", failures)));
                return new CollectionOutcome(false, lock ? 0 : PickupCodes.MAX_FAILURES - failures, until);
            }
        }
        int updated = jdbc.sql("""
                UPDATE customer_order SET fulfillment_status = 'COLLECTED', collected_at = :now, collected_by = :by, pickup_code_used_at = :now,
                       pickup_code_failures = 0, pickup_code_locked_until = NULL, collection_override_reason = :override, version = version + 1
                 WHERE store_id = :s AND id = :id AND status = 'CONFIRMED' AND fulfillment_status = 'READY_FOR_PICKUP'
                """).param("now", Timestamp.from(now)).param("by", sellerId).param("override", body.pickupCode() == null ? override : null)
                .param("s", o.storeId()).param("id", o.id()).update();
        requireOne(updated, o);
        boolean overridden = body.pickupCode() == null;
        journal.history(o.storeId(), o.id(), "FULFILLMENT", "READY_FOR_PICKUP", "COLLECTED", "SELLER", sellerId,
                overridden ? "COLLECTED_WITH_OVERRIDE" : "COLLECTED_WITH_CODE", overridden ? override : null, now);
        consume(o, sellerId, "CUSTOMER_COLLECTION", now);
        if (cashOnPickup) {
            recordCash(records.byId(o.storeId(), o.id(), false).orElseThrow(), sellerId, cash, null, now);
        }
        Map<String, Object> details = new HashMap<>(Map.of("reference", o.reference(), "override", overridden));
        if (overridden) {
            details.put("overrideReason", override);
        }
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(),
                overridden ? "order.collected_with_override" : "order.collected", "customer_order", o.id().toString(), AuditEntry.Outcome.SUCCESS,
                overridden ? "PICKUP_CODE_OVERRIDE" : null, details));
        transitions.completeIfSettled(o.storeId(), o.id(), "SELLER", sellerId);
        return new CollectionOutcome(true, 0, null);
    }

    /**
     * cancelUncollectedPickup (RD-G01): after the recorded collection deadline only. Order Cancelled (UNCOLLECTED), fulfillment
     * Cancelled, reservations released once; a verified payment becomes Refund pending with an obligation, cash due becomes Void.
     */
    void cancelUncollected(OrderRecords.Row o, UUID sellerId, String rawNote) {
        String note = note(rawNote, "note", true);
        if (!OrderGuards.uncollectedCancellable(o)) {
            throw OrderErrors.invalidTransition(o.status());
        }
        Instant now = journal.now();
        if (now.isBefore(o.s().collectionDeadline())) {
            throw OrderErrors.collectionDeadlineNotReached();
        }
        boolean paid = "VERIFIED".equals(o.paymentStatus());
        transitions.end(o, "CONFIRMED", "CANCELLED", "UNCOLLECTED", "SELLER", sellerId, null, note, null, paid ? "REFUND_PENDING" : "VOID");
        if (paid) {
            refunds.create(o, "UNCOLLECTED", null, o.currency(), o.orderTotal(), OrderRefunds.wholeOrder(o), "CUSTOMER", "SELLER", sellerId, now);
        }
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), "order.cancelled_uncollected", "customer_order",
                o.id().toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("reference", o.reference(), "refundObligation", paid)));
        journal.customerNotice(o.storeId(), o.id(), "CANCELLED_UNCOLLECTED", Map.of());
    }

    /** dispatchOrder (FR-FUL-006, FR-INV-008): consumes the reservations and deducts on-hand once, atomically. */
    void dispatch(OrderRecords.Row o, UUID sellerId) {
        if (!OrderGuards.confirmed(o) || o.pickup() || !Set.of("NOT_STARTED", "PREPARING").contains(o.fulfillmentStatus())
                || OrderGuards.stockReleased(o)) {
            throw OrderErrors.invalidTransition(o.status());
        }
        if (aftersales.cancellationPending(o.storeId(), o.id())) {
            throw OrderErrors.cancellationRequestPending();
        }
        if (!OrderGuards.dispatchPaymentReady(o)) {
            throw OrderErrors.paymentNotVerified();
        }
        Instant now = journal.now();
        setFulfillment(o, "DISPATCHED", "dispatched_at", sellerId, "DISPATCHED", null, now);
        consume(o, sellerId, "DISPATCH", now);
        auditFulfillment(o, sellerId, "order.dispatched", Map.of());
        journal.customerNotice(o.storeId(), o.id(), "DISPATCHED", Map.of());
    }

    void markOutForDelivery(OrderRecords.Row o, UUID sellerId) {
        if (!OrderGuards.mayMarkOutForDelivery(o)) {
            throw OrderErrors.invalidTransition(o.status());
        }
        setFulfillment(o, "OUT_FOR_DELIVERY", "out_for_delivery_at", sellerId, "OUT_FOR_DELIVERY", null, journal.now());
        auditFulfillment(o, sellerId, "order.out_for_delivery", Map.of());
    }

    void markDelivered(OrderRecords.Row o, UUID sellerId) {
        if (!OrderGuards.mayMarkDelivered(o)) {
            throw OrderErrors.invalidTransition(o.status());
        }
        setFulfillment(o, "DELIVERED", "delivered_at", sellerId, "DELIVERED", null, journal.now());
        auditFulfillment(o, sellerId, "order.delivered", Map.of());
        journal.customerNotice(o.storeId(), o.id(), "DELIVERED", Map.of());
        transitions.completeIfSettled(o.storeId(), o.id(), "SELLER", sellerId);
    }

    void deliveryFailure(OrderRecords.Row o, UUID sellerId, String reason, String rawNote) {
        if (reason == null || !DELIVERY_FAILURES.contains(reason)) {
            throw new FieldValidationException("reasonCode", "VALIDATION_FAILED", "Choose a reason from the list.");
        }
        String note = note(rawNote, "note", false);
        if (!OrderGuards.mayRecordDeliveryFailure(o)) {
            throw OrderErrors.invalidTransition(o.status());
        }
        Instant now = journal.now();
        int updated = jdbc.sql("""
                UPDATE customer_order SET fulfillment_status = 'DELIVERY_FAILED', delivery_failure_reason = :r, version = version + 1
                 WHERE store_id = :s AND id = :id AND status = 'CONFIRMED' AND fulfillment_status = :from
                """).param("r", reason).param("s", o.storeId()).param("id", o.id()).param("from", o.fulfillmentStatus()).update();
        requireOne(updated, o);
        journal.history(o.storeId(), o.id(), "FULFILLMENT", o.fulfillmentStatus(), "DELIVERY_FAILED", "SELLER", sellerId, reason, note, now);
        auditFulfillment(o, sellerId, "order.delivery_failed", Map.of("reason", reason));
    }

    /** recordRedeliveryAttempt (RD-F03): no stock movement (already deducted) and no second cash collection. */
    void redeliver(OrderRecords.Row o, UUID sellerId, String rawNote) {
        String note = note(rawNote, "customerAgreementNote", true);
        if (!OrderGuards.mayRedeliver(o)) {
            throw OrderErrors.invalidTransition(o.status());
        }
        Instant now = journal.now();
        int updated = jdbc.sql("""
                UPDATE customer_order SET fulfillment_status = 'OUT_FOR_DELIVERY', out_for_delivery_at = :now, delivery_failure_reason = NULL,
                       delivery_attempts = delivery_attempts + 1, version = version + 1
                 WHERE store_id = :s AND id = :id AND status = 'CONFIRMED' AND fulfillment_status = 'DELIVERY_FAILED'
                """).param("now", Timestamp.from(now)).param("s", o.storeId()).param("id", o.id()).update();
        requireOne(updated, o);
        journal.history(o.storeId(), o.id(), "FULFILLMENT", "DELIVERY_FAILED", "OUT_FOR_DELIVERY", "SELLER", sellerId, "REDELIVERY_AGREED", note, now);
        auditFulfillment(o, sellerId, "order.redelivery_attempt", Map.of("attempt", o.s().deliveryAttempts() + 1));
    }

    /**
     * recordReturnToSeller (FR-FUL-018): fulfillment Returned to seller with inspection pending, order Cancelled
     * (RETURNED_UNDELIVERED). Stock is NOT restored here: the goods wait for the inspection of the returns milestone
     * (FR-INV-021). A verified payment becomes Refund pending with an obligation for the amount paid; cash on delivery that
     * was never collected becomes Void.
     */
    void returnToSeller(OrderRecords.Row o, UUID sellerId, String rawNote) {
        String note = note(rawNote, "note", true);
        if (!OrderGuards.mayReturnToSeller(o)) {
            throw OrderErrors.invalidTransition(o.status());
        }
        Instant now = journal.now();
        int updated = jdbc.sql("""
                UPDATE customer_order SET fulfillment_status = 'RETURNED_TO_SELLER', returned_at = :now, inspection_pending = true
                 WHERE store_id = :s AND id = :id AND status = 'CONFIRMED' AND fulfillment_status = 'DELIVERY_FAILED'
                """).param("now", Timestamp.from(now)).param("s", o.storeId()).param("id", o.id()).update();
        requireOne(updated, o);
        journal.history(o.storeId(), o.id(), "FULFILLMENT", "DELIVERY_FAILED", "RETURNED_TO_SELLER", "SELLER", sellerId, "RETURNED", note, now);
        boolean paid = "VERIFIED".equals(o.paymentStatus());
        String paymentTo = paid ? "REFUND_PENDING" : "CASH_DUE".equals(o.paymentStatus()) ? "VOID" : o.paymentStatus();
        transitions.end(o, "CONFIRMED", "CANCELLED", "RETURNED_UNDELIVERED", "SELLER", sellerId, null, note, null, paymentTo);
        if (paid) {
            // RD-U03: full protection while delivery-fee deductions are not legally approved: the whole amount paid, fee included.
            String fault = "CUSTOMER_REFUSED".equals(o.s().deliveryFailureReason()) ? "CUSTOMER" : "NOT_CUSTOMER";
            refunds.create(o, "RETURNED_UNDELIVERED", null, o.currency(), o.orderTotal(), OrderRefunds.wholeOrder(o), fault, "SELLER", sellerId, now);
        }
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), "order.returned_to_seller", "customer_order",
                o.id().toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("reference", o.reference(), "refundObligation", paid,
                "inspectionPending", true)));
        journal.customerNotice(o.storeId(), o.id(), "CANCELLED_RETURNED", Map.of());
    }

    // ================================================================ system: payment deadlines

    /**
     * Payment deadline passed (FR-PAY-016): Awaiting payment, Pending verification or Verification failed → Reconciliation
     * required; reservations → Reconciliation hold (no quantity change); customer and seller notified.
     */
    boolean startReconciliation(OrderRecords.Row o, Instant now) {
        if (!OrderGuards.confirmed(o) || !OrderGuards.DUE.contains(o.paymentStatus()) || o.s().paymentDeadline() == null
                || now.isBefore(o.s().paymentDeadline())) {
            return false;
        }
        Instant at = journal.now();
        setPayment(o, o.paymentStatus(), "RECONCILIATION_REQUIRED", "SYSTEM", null, "PAYMENT_DEADLINE_PASSED", null, at);
        int held = reservations.hold(o.storeId(), o.id());
        if (held > 0) {
            journal.history(o.storeId(), o.id(), "RESERVATION", "ACTIVE", "RECONCILIATION_HOLD", "SYSTEM", null, "PAYMENT_DEADLINE_PASSED", null, at);
        }
        paymentEvent(o, "RECONCILIATION_STARTED", null, null, null, null, null, null, false, "SYSTEM", null, at);
        audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, o.storeId(), "payment.reconciliation_started", "customer_order",
                o.id().toString(), AuditEntry.Outcome.SUCCESS, "PAYMENT_DEADLINE_PASSED", Map.of("reference", o.reference(), "from", o.paymentStatus())));
        journal.event("ordering.payment.reconciliation_started", o.storeId(), o.id(), Map.of());
        journal.customerNotice(o.storeId(), o.id(), "PAYMENT_RECONCILIATION", Map.of());
        return true;
    }

    /**
     * Reconciliation window ended (FR-PAY-016, RD-G09). Without an undecided customer report: payment and order Expired,
     * reservations released once. With one: Reconciliation escalated (reservations stay on hold; the seller resolves by
     * verifying or recording Not received). A mismatch case is only flagged as escalated (no expiry, no release).
     */
    boolean endReconciliation(OrderRecords.Row o, Instant now) {
        if (!OrderGuards.confirmed(o) || o.s().reconciliationDeadline() == null || now.isBefore(o.s().reconciliationDeadline())) {
            return false;
        }
        Instant at = journal.now();
        OrderRecords.PaymentFacts f = records.paymentFacts(o.storeId(), o.id());
        if ("MISMATCH_RECONCILIATION".equals(o.paymentStatus())) {
            if (f.escalated()) {
                return false;
            }
            paymentEvent(o, "RECONCILIATION_ESCALATED", null, null, null, null, "MISMATCH_WINDOW_ENDED", null, false, "SYSTEM", null, at);
            escalationNotice(o, "MISMATCH_WINDOW_ENDED");
            escalations.open(o, "PAYMENT_MISMATCH", "MISMATCH_WINDOW_ENDED", null, AuditEntry.ActorType.SYSTEM, null);
            return true;
        }
        if (!"RECONCILIATION_REQUIRED".equals(o.paymentStatus())) {
            return false;
        }
        if (f.undecidedReport()) {
            setPayment(o, "RECONCILIATION_REQUIRED", "RECONCILIATION_ESCALATED", "SYSTEM", null, "WINDOW_ENDED_WITH_EVIDENCE", null, at);
            paymentEvent(o, "RECONCILIATION_ESCALATED", null, null, null, null, "WINDOW_ENDED_WITH_EVIDENCE", null, false, "SYSTEM", null, at);
            escalationNotice(o, "WINDOW_ENDED_WITH_EVIDENCE");
            escalations.open(o, "PAYMENT_RECONCILIATION", "WINDOW_ENDED_WITH_EVIDENCE", null, AuditEntry.ActorType.SYSTEM, null);
            return true;
        }
        expirePayment(o, "SYSTEM", null, "RECONCILIATION_WINDOW_ENDED", null, at);
        return true;
    }

    /** Legacy PROMPT-016B orders confirmed before payments existed (synthetic test data): made payable once. */
    boolean makeLegacyPayable(OrderRecords.Row o) {
        if (!OrderGuards.confirmed(o) || !"UNPAID".equals(o.paymentStatus()) || o.orderTotal() == null) {
            return false;
        }
        var destination = paymentStart.requireAvailable(o);
        return paymentStart.start(o, o.orderTotal(), destination, "SYSTEM", null, journal.now());
    }

    // ================================================================ helpers

    private void escalationNotice(OrderRecords.Row o, String reason) {
        audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, o.storeId(), "payment.reconciliation_escalated", "customer_order",
                o.id().toString(), AuditEntry.Outcome.SUCCESS, reason, Map.of("reference", o.reference())));
        journal.event("ordering.payment.reconciliation_escalated", o.storeId(), o.id(), Map.of("reason", reason));
    }

    /** Payment and order Expired (PAYMENT_EXPIRED), reservations released once (SM-05, SM-07). */
    private void expirePayment(OrderRecords.Row o, String actorType, UUID actorId, String reason, String note, Instant at) {
        transitions.end(o, "CONFIRMED", "EXPIRED", "PAYMENT_EXPIRED", actorType, actorId, reason, note, null, "EXPIRED");
        // L1: the actor is whoever ended it: the seller's NOT_RECEIVED decision, or the system job.
        paymentEvent(o, "PAYMENT_EXPIRED", null, null, null, null, reason, null, false, actorType, actorId, at);
        audit.record(new AuditEntry("SYSTEM".equals(actorType) ? AuditEntry.ActorType.SYSTEM : AuditEntry.ActorType.SELLER, actorId, o.storeId(),
                "payment.expired", "customer_order", o.id().toString(), AuditEntry.Outcome.SUCCESS, reason, Map.of("reference", o.reference())));
        if ("SYSTEM".equals(actorType)) {
            // The seller is told when the window ends without a decision; a seller's own Not received decision needs no notice.
            journal.event("ordering.payment.expired", o.storeId(), o.id(), Map.of());
        }
        journal.customerNotice(o.storeId(), o.id(), "PAYMENT_EXPIRED", Map.of());
    }

    private void consume(OrderRecords.Row o, UUID sellerId, String movement, Instant now) {
        int consumed = reservations.consume(o.storeId(), o.id(), movement, sellerId);
        if (consumed == 0) {
            throw new IllegalStateException("Order " + o.id() + " has no active reservation to consume");
        }
        journal.history(o.storeId(), o.id(), "RESERVATION", "ACTIVE", "CONSUMED", "SELLER", sellerId, movement, null, now);
    }

    private void setPayment(OrderRecords.Row o, String from, String to, String actorType, UUID actorId, String reason, String note, Instant now) {
        int updated = jdbc.sql("""
                UPDATE customer_order SET payment_status = :to, version = version + 1
                 WHERE store_id = :s AND id = :id AND status = 'CONFIRMED' AND payment_status = :from
                """).param("to", to).param("s", o.storeId()).param("id", o.id()).param("from", from).update();
        requireOne(updated, o);
        journal.history(o.storeId(), o.id(), "PAYMENT", from, to, actorType, actorId, reason, note, now);
    }

    private void setFulfillment(OrderRecords.Row o, String to, String stamp, UUID sellerId, String reason, String note, Instant now) {
        if (!STAMPS.contains(stamp)) {
            throw new IllegalArgumentException("stamp");
        }
        int updated = jdbc.sql("UPDATE customer_order SET fulfillment_status = :to, " + stamp + " = :now, version = version + 1"
                        + " WHERE store_id = :s AND id = :id AND status = 'CONFIRMED' AND fulfillment_status = :from")
                .param("to", to).param("now", Timestamp.from(now)).param("s", o.storeId()).param("id", o.id()).param("from", o.fulfillmentStatus())
                .update();
        requireOne(updated, o);
        journal.history(o.storeId(), o.id(), "FULFILLMENT", o.fulfillmentStatus(), to, "SELLER", sellerId, reason, note, now);
    }

    private void auditFulfillment(OrderRecords.Row o, UUID sellerId, String action, Map<String, Object> extra) {
        Map<String, Object> details = new HashMap<>(extra);
        details.put("reference", o.reference());
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), action, "customer_order", o.id().toString(),
                AuditEntry.Outcome.SUCCESS, null, details));
    }

    void paymentEvent(OrderRecords.Row o, String kind, String reference, BigDecimal amount, String currency, Map<String, Object> checklist,
                              String reasonCode, String note, boolean duplicateAcknowledged, String actorType, UUID actorId, Instant at) {
        jdbc.sql("""
                INSERT INTO order_payment_event (id, store_id, order_id, kind, transaction_reference, amount_received, currency_received, checklist,
                    reason_code, note, duplicate_reference_acknowledged, actor_type, actor_id, occurred_at)
                VALUES (:id, :s, :o, :k, :ref, :amt, :cur, CAST(:cl AS jsonb), :rc, :note, :dup, :at, :aid, :now)
                """).param("id", journal.newId()).param("s", o.storeId()).param("o", o.id()).param("k", kind).param("ref", reference)
                .param("amt", amount).param("cur", currency).param("cl", checklist == null ? null : json.writeValueAsString(checklist))
                .param("rc", reasonCode).param("note", note).param("dup", duplicateAcknowledged).param("at", actorType)
                .param("aid", "SYSTEM".equals(actorType) ? null : actorId).param("now", Timestamp.from(at)).update();
    }

    private static void requireOne(int updated, OrderRecords.Row o) {
        if (updated != 1) {
            throw new IllegalStateException("Order " + o.id() + " changed concurrently");
        }
    }

    // ================================================================ request values

    /** An exact decimal amount in {@code currency}: at most two decimals; whole riel for KHR. Never through floating point. */
    static BigDecimal amount(String raw, String currency, String field) {
        if (raw == null || !raw.matches(AMOUNT_PATTERN)) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "Enter the amount, for example 12.50.");
        }
        if ("KHR".equals(currency) && raw.contains(".")) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "Enter the amount in whole riel.");
        }
        return new BigDecimal(raw).setScale(2);
    }

    static boolean amountFormat(String raw) {
        return raw != null && raw.matches(AMOUNT_PATTERN);
    }

    private static BigDecimal positive(BigDecimal value, String field) {
        if (value.signum() <= 0) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "Enter the amount received.");
        }
        return value;
    }

    static String currency(String raw, String field) {
        if (raw == null || !CURRENCIES.contains(raw)) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "Choose USD or KHR.");
        }
        return raw;
    }

    static String note(String raw, String field, boolean required) {
        String value = raw == null || raw.isBlank() ? null : raw.strip();
        if (value == null) {
            if (required) {
                throw new FieldValidationException(field, "VALIDATION_FAILED", "Add a short note for your records.");
            }
            return null;
        }
        if (value.length() > MAX_NOTE || value.chars().anyMatch(c -> Character.isISOControl(c) && c != '\n')) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "Use at most " + MAX_NOTE + " characters.");
        }
        return value;
    }

    static String reference(String raw, String field) {
        String value = raw == null || raw.isBlank() ? null : raw.strip();
        if (value != null && (value.length() > MAX_REFERENCE || value.chars().anyMatch(Character::isISOControl))) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "Use at most " + MAX_REFERENCE + " characters on one line.");
        }
        return value;
    }
}
