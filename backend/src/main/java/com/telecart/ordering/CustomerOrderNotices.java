package com.telecart.ordering;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.platform.outbox.ClaimedOutboxEvent;
import com.telecart.platform.outbox.OutboxStore;
import com.telecart.platform.tenant.TenantTransactions;
import com.telecart.store.StoreCheckoutTerms;
import org.springframework.beans.factory.ObjectProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Customer-facing order notices (PROMPT-016B; PROMPT-016C, RD-T01): order submitted, confirmed, rejected, quote issued or
 * revised (with the exact expiry), the quote reminder, quote expired, payment instructions available, payment verified,
 * evidence rejected, mismatch recorded, payment deadline passed, payment expired, ready for pickup, dispatched, delivered,
 * completed and the seller's cancellations (mismatch, returned, uncollected).
 *
 * <p>Each outbox event is one logical notice. It is handled once: under the order's tenant the notice is handed to the
 * {@link CustomerNoticeSender} (the {@code telegram} module), which queues a Telegram message only for a customer who allowed
 * messages and has a validated Telegram identity, and the outcome is audited ({@code order.customer_notice}, SUCCESS when
 * queued, otherwise REFUSED with NO_CUSTOMER_DESTINATION or MESSAGING_NOT_ALLOWED) in the transaction that completes the
 * event. Sending happens later through the Telegram dispatcher, outside every business transaction, so a provider failure
 * never rolls back an order or payment; delivery is not claimed to be exactly once. The Customer Mini App remains the
 * authoritative record (FR-NOTIF-015 fallback).
 *
 * <p>The quote reminder ({@code ordering.quote.reminder_due}, RD-R01 as corrected by RD-T04) is a scheduled outbox event due
 * 30 minutes before the quote expires (at once when exactly 30 minutes were left). It is claimed only when due
 * (application clock). Under the order row lock it takes effect only if that version is still the latest OPEN quote, the
 * order is still Awaiting acceptance and the quote has not expired; otherwise it completes without effect. A reminder that
 * takes effect is recorded once (audit {@code order.quote_reminder_due}) in the same transaction that completes the event.
 * Obsolete reminders are normally cancelled by the transition that made them obsolete (OrderTransitions).
 */
@Component
public class CustomerOrderNotices {

    static final List<String> EVENT_TYPES = List.of(OrderTransitions.CONFIRMED_EVENT, OrderTransitions.REJECTED_EVENT,
            OrderTransitions.QUOTE_ISSUED_EVENT, OrderTransitions.QUOTE_REMINDER_EVENT, OrderJournal.CUSTOMER_NOTICE_EVENT);
    /** Ordinary events, due at the database time they were written. */
    private static final List<String> NOTICE_TYPES = List.of(OrderTransitions.CONFIRMED_EVENT, OrderTransitions.REJECTED_EVENT,
            OrderTransitions.QUOTE_ISSUED_EVENT, OrderJournal.CUSTOMER_NOTICE_EVENT);
    private static final Logger log = LoggerFactory.getLogger(CustomerOrderNotices.class);
    private static final int MAX_ATTEMPTS = 6;

    private final OutboxStore outbox;
    private final TenantTransactions tenants;
    private final OrderRecords records;
    private final AuditRecorder audit;
    private final JsonMapper json;
    private final java.time.Clock clock;
    private final TransactionTemplate transactions;
    private final StoreCheckoutTerms terms;
    private final ObjectProvider<CustomerNoticeSender> senders;
    private final String workerId = "order-customer-" + UUID.randomUUID();

    public CustomerOrderNotices(OutboxStore outbox, TenantTransactions tenants, OrderRecords records, AuditRecorder audit, JsonMapper json,
                                java.time.Clock clock, PlatformTransactionManager tm, StoreCheckoutTerms terms,
                                ObjectProvider<CustomerNoticeSender> senders) {
        this.outbox = outbox;
        this.tenants = tenants;
        this.records = records;
        this.audit = audit;
        this.json = json;
        this.clock = clock;
        this.transactions = new TransactionTemplate(tm);
        this.terms = terms;
        this.senders = senders;
    }

    @Scheduled(fixedDelayString = "${telecart.orders.customer-notice-interval:15s}", initialDelayString = "${telecart.orders.customer-notice-interval:15s}")
    public void run() {
        process();
    }

    /** Handles every customer-facing event due now; returns how many were completed. */
    public int process() {
        int done = 0;
        // Ordinary notices by the database clock; scheduled reminders by the application clock that set their due time,
        // so a reminder is never claimed before it is due (RD-R01).
        List<ClaimedOutboxEvent> claimed = new java.util.ArrayList<>(outbox.claimDue(workerId, 50, Duration.ofMinutes(2), NOTICE_TYPES, null));
        claimed.addAll(outbox.claimDue(workerId, 50, Duration.ofMinutes(2), List.of(OrderTransitions.QUOTE_REMINDER_EVENT), clock.instant()));
        for (ClaimedOutboxEvent event : claimed) {
            try {
                Boolean completed = transactions.execute(status -> {
                    handle(event);
                    return outbox.markDone(event.id(), workerId);
                });
                done += Boolean.TRUE.equals(completed) ? 1 : 0;
            } catch (RuntimeException e) {
                log.warn("Customer order event {} failed (attempt {}): {}", event.id(), event.attempts(), e.getClass().getSimpleName());
                outbox.markAttemptFailed(event.id(), workerId, e.getClass().getSimpleName(),
                        Duration.ofSeconds(15L * (1L << Math.min(event.attempts(), 6))), MAX_ATTEMPTS);
            }
        }
        return done;
    }

    void handle(ClaimedOutboxEvent event) {
        JsonNode payload = json.readTree(event.payloadJson());
        UUID storeId = UUID.fromString(payload.get("storeId").asString());
        UUID orderId = UUID.fromString(payload.get("orderId").asString());
        if (OrderTransitions.QUOTE_REMINDER_EVENT.equals(event.eventType())) {
            reminder(storeId, orderId, payload.get("version").asInt());
            return;
        }
        String notice = switch (event.eventType()) {
            case OrderTransitions.CONFIRMED_EVENT -> "CONFIRMED";
            case OrderTransitions.REJECTED_EVENT -> "REJECTED";
            case OrderTransitions.QUOTE_ISSUED_EVENT -> payload.path("revision").asBoolean(false) ? "QUOTE_REVISED" : "QUOTE_ISSUED";
            default -> payload.get("notice").asString();
        };
        Instant expiresAt = payload.hasNonNull("expiresAt") ? Instant.parse(payload.get("expiresAt").asString()) : null;
        Instant deadline = payload.hasNonNull("deadline") ? Instant.parse(payload.get("deadline").asString()) : null;
        tenants.inTenant(storeId, () -> {
            OrderRecords.Row order = records.byId(storeId, orderId, false).orElse(null);
            if (order == null) {
                return null;
            }
            CustomerNoticeSender.Result result = stillHolds(order, notice) ? send(order, notice, expiresAt, deadline)
                    : CustomerNoticeSender.Result.refused("SKIPPED_STALE");
            audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, storeId, "order.customer_notice", "customer_order", orderId.toString(),
                    result.queued() ? AuditEntry.Outcome.SUCCESS : AuditEntry.Outcome.REFUSED, result.refusal(), Map.of("notice", notice,
                    "queued", result.queued())));
            return null;
        });
    }

    /**
     * L10: a notice about a state that is already over is not queued (audited as SKIPPED_STALE): payment instructions once
     * the payment is no longer awaited, a reconciliation notice once it was resolved, a quote once it is no longer awaiting
     * acceptance, ready for pickup once collected or cancelled, dispatched once delivered or failed. Notices about facts
     * that stay true (submitted, confirmed, verified, completed, ended) are always sent.
     */
    static boolean stillHolds(OrderRecords.Row o, String notice) {
        return switch (notice) {
            case "PAYMENT_INSTRUCTIONS" -> "CONFIRMED".equals(o.status()) && "AWAITING_PAYMENT".equals(o.paymentStatus());
            case "PAYMENT_RECONCILIATION" -> "CONFIRMED".equals(o.status()) && OrderGuards.RECONCILIATION.contains(o.paymentStatus());
            case "PAYMENT_REJECTED" -> "CONFIRMED".equals(o.status()) && "VERIFICATION_FAILED".equals(o.paymentStatus());
            case "QUOTE_ISSUED", "QUOTE_REVISED" -> OrderTransitions.AWAITING.equals(o.status());
            case "READY_FOR_PICKUP" -> "CONFIRMED".equals(o.status()) && "READY_FOR_PICKUP".equals(o.fulfillmentStatus());
            case "DISPATCHED" -> "CONFIRMED".equals(o.status()) && java.util.Set.of("DISPATCHED", "OUT_FOR_DELIVERY").contains(o.fulfillmentStatus());
            // PROMPT-017.1: exchange proposals concern a completed original order (no amounts in the text).
            case "EXCHANGE_PROPOSED", "EXCHANGE_EXPIRING" -> "COMPLETED".equals(o.status());
            default -> true;
        };
    }

    private CustomerNoticeSender.Result send(OrderRecords.Row order, String notice, Instant expiresAt, Instant deadline) {
        CustomerNoticeSender sender = senders.getIfAvailable();
        if (sender == null) {
            return CustomerNoticeSender.Result.refused("NO_CUSTOMER_DESTINATION");
        }
        var t = terms.terms(order.storeId()).orElse(null);
        return sender.send(new CustomerNoticeSender.CustomerNotice(order.storeId(), order.id(), order.customerId(), t == null ? null : t.name(),
                t == null ? null : t.slug(), order.reference(), notice, expiresAt, deadline));
    }

    /** RD-R01, RD-T04: acts only while the reminded version is still the open, unexpired quote of an awaiting order. */
    private void reminder(UUID storeId, UUID orderId, int version) {
        tenants.inTenant(storeId, () -> {
            OrderRecords.Row order = records.byId(storeId, orderId, true).orElse(null);
            if (order == null || !OrderTransitions.AWAITING.equals(order.status())) {
                return null;
            }
            OrderRecords.QuoteRow open = records.openQuote(storeId, orderId).orElse(null);
            Instant now = clock.instant();
            if (open == null || open.version() != version || !now.isBefore(open.expiresAt())) {
                return null;
            }
            CustomerNoticeSender.Result result = send(order, "QUOTE_REMINDER", open.expiresAt(), null);
            audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, storeId, "order.quote_reminder_due", "customer_order",
                    orderId.toString(), result.queued() ? AuditEntry.Outcome.SUCCESS : AuditEntry.Outcome.REFUSED, result.refusal(),
                    Map.of("reference", order.reference(), "version", version, "expiresAt", open.expiresAt().toString(), "queued", result.queued())));
            return null;
        });
    }
}
