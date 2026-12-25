package com.telecart.ordering;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.platform.config.PlatformSettings;
import com.telecart.platform.crypto.SecretBox;
import com.telecart.platform.id.IdGenerator;
import com.telecart.store.PaymentSettingsService;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * The order becomes payable (SM-05 Unpaid → Awaiting payment or Cash due; FR-PAY-006, FR-PAY-007, FR-PAY-016, FR-PAY-029;
 * PROMPT-016C). Runs in the transaction of the transition that confirms the order (seller confirmation of a pickup order,
 * customer acceptance of the latest quote) with the order row locked, so the snapshot, the deadlines and the confirmation
 * commit together or not at all.
 *
 * <ul>
 *   <li>Online methods (KHQR, bank transfer) need the store's method enabled, ACTIVE and verified now; otherwise
 *       {@link #requireAvailable} refuses the confirmation with PAYMENT_METHOD_UNAVAILABLE before anything changes.</li>
 *   <li>The immutable snapshot copies the verified destination. The account number is re-sealed under the snapshot's own
 *       associated data and never stored in plain text; later payment-setting changes never alter it.</li>
 *   <li>Deadlines: payment = payable time + {@code payments.online_window_minutes} (default 30); reconciliation = payment
 *       deadline + {@code payments.reconciliation_window_hours} (default 24). Cash methods have none.</li>
 *   <li>Maximum unverified stock hold (OI-097, RD-U04): payable time + {@code payments.max_unverified_hold_hours} (default 48),
 *       online methods only. Fixed here and never moved afterwards (reports, retries, seller actions and escalation leave it
 *       unchanged); {@link StockHoldExpiry} releases the reservations once when it passes with the payment unresolved.</li>
 * </ul>
 */
@Component
class OrderPaymentStart {

    static final String INSTRUCTIONS_AAD = "order_payment_instruction:";
    static final String MAX_HOLD_SETTING = "payments.max_unverified_hold_hours";
    static final int DEFAULT_MAX_HOLD_HOURS = 48;

    private final JdbcClient jdbc;
    private final PaymentSettingsService payments;
    private final SecretBox secrets;
    private final PlatformSettings settings;
    private final OrderJournal journal;
    private final AuditRecorder audit;
    private final IdGenerator ids;

    OrderPaymentStart(JdbcClient jdbc, PaymentSettingsService payments, SecretBox secrets, PlatformSettings settings, OrderJournal journal,
                      AuditRecorder audit, IdGenerator ids) {
        this.jdbc = jdbc;
        this.payments = payments;
        this.secrets = secrets;
        this.settings = settings;
        this.journal = journal;
        this.audit = audit;
        this.ids = ids;
    }

    /** Refuses before any change when the order's online method cannot be paid now (PAYMENT_METHOD_UNAVAILABLE). */
    Optional<PaymentSettingsService.PaymentDestination> requireAvailable(OrderRecords.Row order) {
        if (!order.online()) {
            return Optional.empty();
        }
        return Optional.of(payments.verifiedDestination(order.storeId(), order.paymentMethod())
                .orElseThrow(OrderErrors::paymentMethodUnavailable));
    }

    /**
     * Writes the snapshot and makes the order payable. The order row must be locked, Confirmed in this transaction and still
     * UNPAID; {@code total} is the fixed order total. Returns false when it was already payable (idempotent sweep).
     */
    boolean start(OrderRecords.Row order, BigDecimal total, Optional<PaymentSettingsService.PaymentDestination> destination, String actorType,
                  UUID actorId, Instant now) {
        if (!"UNPAID".equals(order.paymentStatus())) {
            return false;
        }
        UUID instructionId = ids.newId();
        PaymentSettingsService.PaymentDestination d = destination.orElse(null);
        byte[] sealed = d == null || d.accountNumber() == null ? null
                : secrets.seal(d.accountNumber().getBytes(StandardCharsets.UTF_8), INSTRUCTIONS_AAD + instructionId);
        jdbc.sql("""
                INSERT INTO order_payment_instruction (id, store_id, order_id, method, config_history_id, account_name, bank_name,
                    account_number_ciphertext, account_number_last4, khqr_object_id, currency, amount, reference, created_at)
                VALUES (:id, :s, :o, :m, :h, :an, :bn, :ac, :l4, :kq, :cur, :amt, :ref, :now)
                """).param("id", instructionId).param("s", order.storeId()).param("o", order.id()).param("m", order.paymentMethod())
                .param("h", d == null ? null : d.verifiedHistoryId()).param("an", d == null ? null : d.accountName())
                .param("bn", d == null ? null : d.bankName()).param("ac", sealed).param("l4", d == null ? null : d.last4())
                .param("kq", d == null ? null : d.khqrObjectId()).param("cur", order.currency()).param("amt", total)
                .param("ref", order.reference()).param("now", Timestamp.from(now)).update();
        String status = d == null ? "CASH_DUE" : "AWAITING_PAYMENT";
        Instant deadline = null;
        Instant reconciliation = null;
        Instant holdDeadline = null;
        if (d != null) {
            deadline = now.plus(Duration.ofMinutes(settings.intValue("payments.online_window_minutes", 30)));
            reconciliation = deadline.plus(Duration.ofHours(settings.intValue("payments.reconciliation_window_hours", 24)));
            holdDeadline = now.plus(Duration.ofHours(Math.max(1, settings.intValue(MAX_HOLD_SETTING, DEFAULT_MAX_HOLD_HOURS))));
        }
        int updated = jdbc.sql("""
                UPDATE customer_order SET payment_status = :st, payable_at = :now, payment_deadline = :dl, reconciliation_deadline = :rd,
                       stock_hold_deadline = :hd
                 WHERE store_id = :s AND id = :id AND payment_status = 'UNPAID' AND status = 'CONFIRMED'
                """).param("st", status).param("now", Timestamp.from(now)).param("dl", deadline == null ? null : Timestamp.from(deadline))
                .param("rd", reconciliation == null ? null : Timestamp.from(reconciliation))
                .param("hd", holdDeadline == null ? null : Timestamp.from(holdDeadline)).param("s", order.storeId()).param("id", order.id())
                .update();
        if (updated != 1) {
            throw new IllegalStateException("Order " + order.id() + " changed concurrently");
        }
        journal.history(order.storeId(), order.id(), "PAYMENT", "UNPAID", status, actorType, actorId, "ORDER_CONFIRMED", null, now);
        audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, order.storeId(), "payment.instructions_created", "customer_order",
                order.id().toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("reference", order.reference(), "method", order.paymentMethod(),
                "snapshotId", instructionId.toString())));
        if (d != null) {
            journal.customerNotice(order.storeId(), order.id(), "PAYMENT_INSTRUCTIONS", Map.of("deadline", deadline.toString()));
        }
        return true;
    }
}
