package com.telecart.ordering;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.platform.outbox.ClaimedOutboxEvent;
import com.telecart.platform.outbox.OutboxStore;
import com.telecart.platform.tenant.TenantTransactions;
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
 * Customer-facing order events (PROMPT-016B): confirmation, rejection, quote issued or revised, and the quote reminder.
 *
 * <p>TeleCart has no customer Telegram messaging permission or destination yet, so nothing is sent to the customer and
 * nothing here claims delivery. Each event is completed as suppressed (audit {@code order.customer_notice}, outcome REFUSED,
 * NO_CUSTOMER_DESTINATION) so it does not stay pending forever; the Customer Mini App shows the order state and the quote
 * deadline (approved fallback FR-NOTIF-015). Seller-facing events stay with the telegram module's OrderNoticeRelay.
 *
 * <p>The quote reminder ({@code ordering.quote.reminder_due}, RD-R01) is a scheduled outbox event due 30 minutes before the
 * quote expires. It is claimed only when due (application clock). Under the order row lock it takes effect only if that
 * version is still the latest OPEN quote, the order is still Awaiting acceptance and the quote has not expired; otherwise
 * it completes without effect. A reminder that takes effect is recorded once (audit {@code order.quote_reminder_due}) in the
 * same transaction that completes the event, so it is never recorded twice and never after expiry. Obsolete reminders
 * are normally cancelled by the transition that made them obsolete (OrderTransitions).
 */
@Component
public class CustomerOrderNotices {

    static final List<String> EVENT_TYPES = List.of(OrderTransitions.CONFIRMED_EVENT, OrderTransitions.REJECTED_EVENT,
            OrderTransitions.QUOTE_ISSUED_EVENT, OrderTransitions.QUOTE_REMINDER_EVENT);
    /** Ordinary events, due at the database time they were written. */
    private static final List<String> NOTICE_TYPES = List.of(OrderTransitions.CONFIRMED_EVENT, OrderTransitions.REJECTED_EVENT,
            OrderTransitions.QUOTE_ISSUED_EVENT);
    private static final Logger log = LoggerFactory.getLogger(CustomerOrderNotices.class);
    private static final int MAX_ATTEMPTS = 6;

    private final OutboxStore outbox;
    private final TenantTransactions tenants;
    private final OrderRecords records;
    private final AuditRecorder audit;
    private final JsonMapper json;
    private final java.time.Clock clock;
    private final TransactionTemplate transactions;
    private final String workerId = "order-customer-" + UUID.randomUUID();

    public CustomerOrderNotices(OutboxStore outbox, TenantTransactions tenants, OrderRecords records, AuditRecorder audit, JsonMapper json,
                                java.time.Clock clock, PlatformTransactionManager tm) {
        this.outbox = outbox;
        this.tenants = tenants;
        this.records = records;
        this.audit = audit;
        this.json = json;
        this.clock = clock;
        this.transactions = new TransactionTemplate(tm);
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
            default -> payload.path("revision").asBoolean(false) ? "QUOTE_REVISED" : "QUOTE_ISSUED";
        };
        tenants.inTenant(storeId, () -> {
            audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, storeId, "order.customer_notice", "customer_order", orderId.toString(),
                    AuditEntry.Outcome.REFUSED, "NO_CUSTOMER_DESTINATION", Map.of("notice", notice)));
            return null;
        });
    }

    /** RD-R01: acts only while the reminded version is still the open, unexpired quote of an awaiting order. */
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
            audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, storeId, "order.quote_reminder_due", "customer_order",
                    orderId.toString(), AuditEntry.Outcome.REFUSED, "NO_CUSTOMER_DESTINATION",
                    Map.of("reference", order.reference(), "version", version, "expiresAt", open.expiresAt().toString())));
            return null;
        });
    }
}
