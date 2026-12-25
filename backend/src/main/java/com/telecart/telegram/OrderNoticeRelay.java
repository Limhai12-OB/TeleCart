package com.telecart.telegram;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.ordering.OrderNotices;
import com.telecart.platform.outbox.ClaimedOutboxEvent;
import com.telecart.platform.outbox.OutboxStore;
import com.telecart.store.StoreViews;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Seller order notices (FR-NOTIF-020, FR-NOTIF-021, RD-P03, D5.3-A1; PROMPT-016A). Consumes the ordering outbox events
 * written in the order transaction, so a notice exists only for a committed order; each event is handled once (queueing
 * the bot message and completing the event share one transaction) and the bot message goes through the durable Telegram
 * queue, whose dispatcher records the delivery outcome. Nothing here claims delivery.
 *
 * <ul>
 *   <li>Destination: the seller's active bot notification link only, which exists only for their verified Telegram
 *       identity (FR-NOTIF-002). Without one, nothing is sent and the Seller Mini App order list is the fallback.</li>
 *   <li>Content: reference, store, items with variants and quantities, product subtotal, fulfillment method, preferred
 *       delivery app, delivery fee status, status, the customer's first name. No phone, address or note.</li>
 *   <li>Buttons: at most one, "View order", opening the configured Seller Mini App; the app authenticates the seller and
 *       checks store ownership. The bot offers no order-changing action (OI-086): confirming, quoting and rejecting happen
 *       in the Seller Mini App.</li>
 *   <li>PROMPT-016B: the seller is also told when the customer accepts or declines a delivery quote and when a quote
 *       expires (reference, store, and the confirmed total or the stock release).</li>
 *   <li>PROMPT-016C: the customer reported a payment, the payment deadline passed (reconciliation), the reconciliation
 *       window ended undecided (escalation), and a payment expired by the system. Text only, no amounts or references.</li>
 * </ul>
 */
@Component
public class OrderNoticeRelay {

    static final List<String> EVENT_TYPES = List.of("ordering.order.requested", "ordering.order.cancelled", "ordering.order.expired",
            "ordering.quote.accepted", "ordering.quote.declined", "ordering.quote.expired", "ordering.payment.reported",
            "ordering.payment.reconciliation_started", "ordering.payment.expired", "ordering.payment.reconciliation_escalated",
            // PROMPT-017 after-sales reminders for the seller.
            "ordering.cancellation.requested", "ordering.return.requested", "ordering.refund.disputed", "ordering.stock_hold.released",
            // PROMPT-017.1 exchange decisions.
            "ordering.exchange.accepted", "ordering.exchange.declined");
    private static final Logger log = LoggerFactory.getLogger(OrderNoticeRelay.class);
    private static final int MAX_ATTEMPTS = 6;
    private static final int MAX_ITEMS = 10;
    private static final ZoneId CAMBODIA = ZoneId.of("Asia/Phnom_Penh");

    private final OutboxStore outbox;
    private final OrderNotices notices;
    private final BotLinks links;
    private final TelegramMessages messages;
    private final TelegramProperties properties;
    private final AuditRecorder audit;
    private final JsonMapper json;
    private final TransactionTemplate transactions;
    private final String workerId = "order-notice-" + UUID.randomUUID();

    public OrderNoticeRelay(OutboxStore outbox, OrderNotices notices, BotLinks links, TelegramMessages messages, TelegramProperties properties,
                            AuditRecorder audit, JsonMapper json, PlatformTransactionManager tm) {
        this.outbox = outbox;
        this.notices = notices;
        this.links = links;
        this.messages = messages;
        this.properties = properties;
        this.audit = audit;
        this.json = json;
        this.transactions = new TransactionTemplate(tm);
    }

    @Scheduled(fixedDelayString = "${telecart.telegram.poll-interval:3s}")
    public void relay() {
        for (ClaimedOutboxEvent event : outbox.claimDue(workerId, 20, java.time.Duration.ofMinutes(2), EVENT_TYPES)) {
            try {
                transactions.executeWithoutResult(status -> {
                    handle(event);
                    outbox.markDone(event.id(), workerId);
                });
            } catch (RuntimeException e) {
                log.warn("Order notice relay failed for outbox event {} (attempt {}): {}", event.id(), event.attempts(),
                        e.getClass().getSimpleName());
                outbox.markAttemptFailed(event.id(), workerId, e.getClass().getSimpleName(),
                        java.time.Duration.ofSeconds(15L * (1L << Math.min(event.attempts(), 6))), MAX_ATTEMPTS);
            }
        }
    }

    void handle(ClaimedOutboxEvent event) {
        JsonNode payload = json.readTree(event.payloadJson());
        UUID storeId = UUID.fromString(payload.get("storeId").asString());
        UUID orderId = UUID.fromString(payload.get("orderId").asString());
        Optional<OrderNotices.SellerNotice> found = notices.sellerNotice(storeId, orderId);
        if (found.isEmpty()) {
            return;
        }
        OrderNotices.SellerNotice n = found.get();
        String kind = switch (event.eventType()) {
            case "ordering.order.cancelled" -> "CANCELLED";
            case "ordering.order.expired" -> "EXPIRED";
            case "ordering.quote.accepted" -> "QUOTE_ACCEPTED";
            case "ordering.quote.declined" -> "QUOTE_DECLINED";
            case "ordering.quote.expired" -> "QUOTE_EXPIRED";
            case "ordering.payment.reported" -> "PAYMENT_REPORTED";
            case "ordering.payment.reconciliation_started" -> "PAYMENT_RECONCILIATION";
            case "ordering.payment.expired" -> "PAYMENT_EXPIRED";
            case "ordering.payment.reconciliation_escalated" -> "PAYMENT_ESCALATED";
            case "ordering.cancellation.requested" -> "CANCELLATION_REQUESTED";
            case "ordering.return.requested" -> "RETURN_REQUESTED";
            case "ordering.refund.disputed" -> "REFUND_DISPUTED";
            case "ordering.stock_hold.released" -> "STOCK_HOLD_RELEASED";
            case "ordering.exchange.accepted" -> "EXCHANGE_ACCEPTED";
            case "ordering.exchange.declined" -> "EXCHANGE_DECLINED";
            default -> "REQUESTED";
        };
        var destination = links.active(n.sellerId());
        if (destination.isEmpty()) {
            audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, storeId, "telegram.order_notice", "customer_order", orderId.toString(),
                    AuditEntry.Outcome.REFUSED, "NO_NOTIFICATION_DESTINATION", Map.of("notice", kind)));
            return;
        }
        boolean km = "km".equals(links.sellerLanguage(n.sellerId()));
        String url = properties.sellerApp().map(base -> base + (base.contains("?") ? "&" : "?") + "store=" + storeId + "&order=" + orderId)
                .orElse(null);
        long chatId = destination.get().chatId();
        messages.queueText(chatId, render(n, kind, km, url != null), km ? "km" : "en", new UUID(0L, chatId), url == null ? null : km ? "មើលការបញ្ជាទិញ" : "View order",
                url);
        audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, storeId, "telegram.order_notice", "customer_order", orderId.toString(),
                AuditEntry.Outcome.SUCCESS, null, Map.of("notice", kind, "queued", true, "button", url != null)));
    }

    static String render(OrderNotices.SellerNotice n, String kind, boolean km, boolean button) {
        StringBuilder b = new StringBuilder();
        switch (kind) {
            case "CANCELLED" -> b.append(km ? "អតិថិជនបានបោះបង់សំណើបញ្ជាទិញ " : "The customer cancelled order request ");
            case "EXPIRED" -> b.append(km ? "សំណើបញ្ជាទិញផុតកំណត់ ព្រោះមិនបានបញ្ជាក់ទាន់ពេល៖ " : "Order request expired without confirmation: ");
            case "QUOTE_ACCEPTED" -> b.append(km ? "អតិថិជនបានយល់ព្រមលើថ្លៃដឹកជញ្ជូនសម្រាប់ការបញ្ជាទិញ " : "The customer accepted the delivery quote for order ");
            case "QUOTE_DECLINED" -> b.append(km ? "អតិថិជនបានបដិសេធថ្លៃដឹកជញ្ជូនសម្រាប់ការបញ្ជាទិញ " : "The customer declined the delivery quote for order ");
            case "QUOTE_EXPIRED" -> b.append(km ? "ថ្លៃដឹកជញ្ជូនផុតកំណត់ ព្រោះអតិថិជនមិនបានយល់ព្រមទាន់ពេល៖ " : "Delivery quote expired without the customer's acceptance: ");
            default -> b.append(km ? "សំណើបញ្ជាទិញថ្មី " : "New order request ");
        }
        b.append(n.reference()).append(" · ").append(n.storeName()).append('\n');
        if ("QUOTE_ACCEPTED".equals(kind)) {
            b.append(km ? "ការបញ្ជាទិញត្រូវបានបញ្ជាក់។" : "The order is confirmed.");
            if (n.total() != null) {
                b.append(km ? " សរុប៖ " : " Total: ").append(money(n.total()));
            }
            return b.toString();
        }
        if (kind.startsWith("PAYMENT_")) {
            // PROMPT-016C: payment reminders for the seller. No amounts received, references or bank details.
            b.append(switch (kind) {
                case "PAYMENT_REPORTED" -> km ? "អតិថិជនបានរាយការណ៍ថាបានបង់ប្រាក់។ សូមពិនិត្យគណនីរបស់អ្នក មុននឹងផ្ទៀងផ្ទាត់។"
                        : "The customer reports having paid. Check your own account before you verify.";
                case "PAYMENT_RECONCILIATION" -> km ? "ផុតពេលបង់ប្រាក់ហើយ។ ស្តុកនៅតែកក់ ខណៈអ្នកពិនិត្យការទូទាត់។"
                        : "The payment deadline passed. The stock stays held while you check for the payment.";
                case "PAYMENT_ESCALATED" -> km ? "រយៈពេលពិនិត្យការទូទាត់បានបញ្ចប់ ប៉ុន្តែការទូទាត់នៅតែមិនទាន់សម្រេច។ សូមសម្រេចឥឡូវនេះ។"
                        : "The payment check period ended with the payment still undecided. Please decide now.";
                default -> km ? "ការទូទាត់មិនបានទទួល ហើយការបញ្ជាទិញបានផុតកំណត់។ ស្តុកដែលបានកក់ត្រូវបានដោះលែងវិញ។"
                        : "No payment was confirmed and the order expired. The reserved stock was released.";
            });
            return b.toString();
        }
        String aftersales = switch (kind) {
            // PROMPT-017: no amounts, account details, addresses or codes.
            case "CANCELLATION_REQUESTED" -> km ? "អតិថិជនស្នើសុំបោះបង់ការបញ្ជាទិញនេះ។ សូមយល់ព្រម ឬបដិសេធ មុននឹងបញ្ជូន ឬប្រគល់។"
                    : "The customer asked to cancel this order. Approve or decline before you dispatch or hand it over.";
            case "RETURN_REQUESTED" -> km ? "អតិថិជនស្នើសុំប្តូរ ឬប្រគល់ទំនិញវិញ។ សូមពិនិត្យសំណើ។"
                    : "The customer requested a return or exchange. Please review the request.";
            case "REFUND_DISPUTED" -> km ? "អតិថិជនមិនយល់ព្រមលើការសងប្រាក់ដែលបានកត់ត្រា។ TeleCart នឹងពិនិត្យករណីនេះ។"
                    : "The customer disputes the recorded refund. TeleCart will review the case.";
            case "STOCK_HOLD_RELEASED" -> km ? "ការទូទាត់មិនត្រូវបានបញ្ជាក់ក្នុងរយៈពេលកក់ទុកអតិបរមា។ ស្តុកដែលបានកក់ត្រូវបានដោះលែងវិញ ហើយករណីត្រូវបានបញ្ជូនទៅ TeleCart។"
                    : "The payment was not confirmed within the maximum hold time. The reserved stock was released and the case was sent to TeleCart.";
            case "EXCHANGE_ACCEPTED" -> km ? "អតិថិជនបានយល់ព្រមលើការប្តូរទំនិញ។ ការបញ្ជាទិញជំនួសត្រូវបានបង្កើត។"
                    : "The customer accepted the exchange. A replacement order was created.";
            case "EXCHANGE_DECLINED" -> km ? "អតិថិជនបានបដិសេធសំណើប្តូរទំនិញ។ សូមស្នើម្តងទៀត ឬដោះស្រាយសំណើ។"
                    : "The customer declined the exchange proposal. Propose again or resolve the request.";
            default -> null;
        };
        if (aftersales != null) {
            b.append(aftersales);
            return b.toString();
        }
        if (!"REQUESTED".equals(kind)) {
            b.append(km ? "ស្តុកដែលបានកក់ត្រូវបានដោះលែងវិញ។" : "The reserved stock was released.");
            return b.toString();
        }
        int shown = 0;
        for (OrderNotices.Item item : n.items()) {
            if (shown++ == MAX_ITEMS) {
                b.append(km ? "• និងទំនិញ " : "• and ").append(n.items().size() - MAX_ITEMS).append(km ? " មុខទៀត\n" : " more\n");
                break;
            }
            b.append("• ").append(pick(item.productName(), km));
            String variant = pick(item.variantLabel(), km);
            if (variant != null && !variant.isBlank()) {
                b.append(" (").append(variant).append(')');
            }
            b.append(" × ").append(item.quantity()).append('\n');
        }
        b.append(km ? "តម្លៃទំនិញសរុប៖ " : "Product subtotal: ").append(money(n.merchandiseTotal())).append('\n');
        b.append(km ? "ការទទួល៖ " : "Receive by: ").append(method(n.fulfillmentMethod(), km));
        if (n.preferredDeliveryService() != null) {
            b.append(km ? " (កម្មវិធីដែលចូលចិត្ត៖ " : " (preferred app: ").append(n.preferredDeliveryService()).append(')');
        }
        b.append('\n');
        b.append("NOT_APPLICABLE".equals(n.deliveryFeeStatus())
                ? (km ? "មិនមានថ្លៃដឹកជញ្ជូន (មកយកផ្ទាល់)" : "No delivery fee (pickup)")
                : (km ? "ថ្លៃដឹកជញ្ជូន៖ អ្នកនឹងកំណត់ពេលបញ្ជាក់" : "Delivery fee: you will quote it when confirming")).append('\n');
        b.append(km ? "អតិថិជន៖ " : "Customer: ").append(n.customerFirstName()).append('\n');
        String deadline = DateTimeFormatter.ofPattern("d MMM yyyy, HH:mm", Locale.ENGLISH).format(n.confirmationDeadline().atZone(CAMBODIA));
        b.append(km ? "ផុតកំណត់ប្រសិនបើមិនបញ្ជាក់មុន៖ " : "Expires if not confirmed by: ").append(deadline).append(km ? " (ម៉ោងកម្ពុជា)" : " (Cambodia time)")
                .append('\n');
        b.append(button ? (km ? "ប៉ះ «មើលការបញ្ជាទិញ» ដើម្បីមើលព័ត៌មានទំនាក់ទំនង និងឆ្លើយតបសំណើ។" : "Tap View order to see the contact details and answer the request.")
                : (km ? "បើកកម្មវិធីអ្នកលក់ TeleCart ពីប៊ូតុងម៉ឺនុយ ដើម្បីមើលព័ត៌មានទំនាក់ទំនង និងឆ្លើយតបសំណើ។"
                : "Open TeleCart Seller from the menu button to see the contact details and answer the request."));
        return b.toString();
    }

    private static String method(String m, boolean km) {
        return switch (m) {
            case "PICKUP" -> km ? "មកយកនៅហាង" : "Store pickup";
            case "DELIVERY_BY_APP" -> km ? "ដឹកតាមកម្មវិធី" : "Delivery by app";
            default -> km ? "ហាងដឹកជូន" : "Delivery by store";
        };
    }

    private static String pick(StoreViews.LocalizedText text, boolean km) {
        if (text == null) {
            return null;
        }
        String preferred = km ? text.km() : text.en();
        return preferred == null || preferred.isBlank() ? (km ? text.en() : text.km()) : preferred;
    }

    static String money(StoreViews.Money m) {
        BigDecimal amount = new BigDecimal(m.amount());
        if ("KHR".equals(m.currency())) {
            return new DecimalFormat("#,##0", DecimalFormatSymbols.getInstance(Locale.ENGLISH)).format(amount) + "៛";
        }
        return "$" + new DecimalFormat("#,##0.00", DecimalFormatSymbols.getInstance(Locale.ENGLISH)).format(amount);
    }
}
