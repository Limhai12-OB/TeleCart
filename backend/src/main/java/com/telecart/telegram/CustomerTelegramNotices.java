package com.telecart.telegram;

import com.telecart.identity.CustomerMessaging;
import com.telecart.ordering.CustomerNoticeSender;
import org.springframework.stereotype.Component;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.UUID;

/**
 * Customer order notices through the bot (PROMPT-016C, RD-T01, FR-NOTIF-015). Implements the {@code ordering} delivery port.
 *
 * <ul>
 *   <li>Destination: only the order customer's own validated Telegram user id, resolved from the customer identity by
 *       {@link CustomerMessaging#resolve}; never a value from a request. Queued only while the customer's messaging permission
 *       is ALLOWED; a TEST or anonymized customer has no destination. Otherwise the notice is refused (audited by the caller)
 *       and the Customer Mini App remains the record.</li>
 *   <li>Content: store name, order reference and one status line, in the customer's language (km or en). Never bank
 *       details, payment evidence, amounts received, addresses or pickup codes.</li>
 *   <li>Button: at most one {@code web_app} "View order" button to the configured Customer Mini App (HTTPS only), with the
 *       store slug and order reference as query parameters; none when the address is not configured.</li>
 *   <li>Sending: queued in the caller's transaction; the Telegram dispatcher sends later (only with delivery enabled),
 *       retries provider failures with backoff and marks the permission BLOCKED on a 403.</li>
 * </ul>
 */
@Component
public class CustomerTelegramNotices implements CustomerNoticeSender {

    private static final ZoneId CAMBODIA = ZoneId.of("Asia/Phnom_Penh");

    private final CustomerMessaging messaging;
    private final TelegramMessages messages;
    private final TelegramProperties properties;

    public CustomerTelegramNotices(CustomerMessaging messaging, TelegramMessages messages, TelegramProperties properties) {
        this.messaging = messaging;
        this.messages = messages;
        this.properties = properties;
    }

    @Override
    public Result send(CustomerNotice notice) {
        CustomerMessaging.Resolution resolution = messaging.resolve(notice.customerId());
        if (resolution.destination() == null) {
            return Result.refused(resolution.refusal().name());
        }
        CustomerMessaging.Destination d = resolution.destination();
        boolean km = "km".equals(d.language());
        String url = viewUrl(notice);
        messages.queueCustomerText(d.telegramUserId(), d.customerId(), render(notice, km), km ? "km" : "en",
                new UUID(0L, d.telegramUserId()), url == null ? null : km ? "មើលការបញ្ជាទិញ" : "View order", url);
        return Result.queuedResult();
    }

    String viewUrl(CustomerNotice notice) {
        if (notice.storeSlug() == null) {
            return null;
        }
        return properties.customerApp().map(base -> base + (base.contains("?") ? "&" : "?") + "store="
                + URLEncoder.encode(notice.storeSlug(), StandardCharsets.UTF_8) + "&order="
                + URLEncoder.encode(notice.reference(), StandardCharsets.UTF_8)).orElse(null);
    }

    static String render(CustomerNotice n, boolean km) {
        StringBuilder b = new StringBuilder();
        b.append(n.storeName() == null ? "TeleCart" : n.storeName()).append(" · ").append(n.reference()).append('\n');
        b.append(line(n, km));
        return b.toString();
    }

    private static String line(CustomerNotice n, boolean km) {
        String expiry = time(n.expiresAt(), km);
        String deadline = time(n.deadline(), km);
        return switch (n.kind()) {
            case "SUBMITTED" -> km ? "បានផ្ញើសំណើបញ្ជាទិញរបស់អ្នកហើយ។ ហាងនឹងពិនិត្យ និងបញ្ជាក់។"
                    : "Your order request was sent. The store will check and confirm it.";
            case "CONFIRMED" -> km ? "ហាងបានបញ្ជាក់ការបញ្ជាទិញរបស់អ្នក។" : "The store confirmed your order.";
            case "REJECTED" -> km ? "ហាងមិនអាចទទួលការបញ្ជាទិញនេះបានទេ។" : "The store could not accept this order.";
            case "QUOTE_ISSUED" -> (km ? "ហាងបានផ្ញើថ្លៃដឹកជញ្ជូន។ សូមពិនិត្យ និងយល់ព្រម" : "The store sent the delivery fee. Review and accept it")
                    + (expiry == null ? "." : (km ? " មុន " : " before ") + expiry + ".");
            case "QUOTE_REVISED" -> (km ? "ហាងបានកែថ្លៃដឹកជញ្ជូន។ សូមពិនិត្យ និងយល់ព្រម" : "The store revised the delivery fee. Review and accept it")
                    + (expiry == null ? "." : (km ? " មុន " : " before ") + expiry + ".");
            case "QUOTE_REMINDER" -> (km ? "ថ្លៃដឹកជញ្ជូនរង់ចាំការយល់ព្រមរបស់អ្នក" : "The delivery fee is waiting for your acceptance")
                    + (expiry == null ? "." : (km ? " វានឹងផុតកំណត់នៅ " : ". It expires at ") + expiry + ".");
            case "QUOTE_EXPIRED" -> km ? "ថ្លៃដឹកជញ្ជូនបានផុតកំណត់ ហើយការបញ្ជាទិញមិនបន្តទៀតទេ។"
                    : "The delivery fee expired and the order will not continue.";
            case "PAYMENT_INSTRUCTIONS" -> (km ? "ការណែនាំការទូទាត់អាចមើលបានក្នុងកម្មវិធី។ សូមបង់ប្រាក់" : "Payment instructions are ready in the app. Please pay")
                    + (deadline == null ? "." : (km ? " មុន " : " before ") + deadline + ".");
            case "PAYMENT_VERIFIED" -> km ? "ហាងបានផ្ទៀងផ្ទាត់ការទូទាត់របស់អ្នក។" : "The store verified your payment.";
            case "PAYMENT_REJECTED" -> km ? "ហាងមិនអាចផ្ទៀងផ្ទាត់ការទូទាត់របស់អ្នកបានទេ។ សូមបើកការបញ្ជាទិញ ដើម្បីមើលព័ត៌មានលម្អិត។"
                    : "The store could not verify your payment. Open the order for details.";
            case "PAYMENT_MISMATCH" -> km ? "ការទូទាត់ដែលបានទទួលមិនត្រូវនឹងការបញ្ជាទិញទេ។ ហាងនឹងទាក់ទងអ្នក។"
                    : "The payment received does not match the order. The store will contact you.";
            case "PAYMENT_RECONCILIATION" -> km ? "ផុតពេលបង់ប្រាក់ហើយ។ ហាងកំពុងពិនិត្យការទូទាត់។"
                    : "The payment time has passed. The store is checking for your payment.";
            case "PAYMENT_EXPIRED" -> km ? "មិនបានទទួលការទូទាត់ទាន់ពេល ហើយការបញ្ជាទិញបានផុតកំណត់។"
                    : "No payment was confirmed in time and the order expired.";
            case "READY_FOR_PICKUP" -> km ? "ការបញ្ជាទិញរបស់អ្នករួចរាល់សម្រាប់មកយក។ បើកការបញ្ជាទិញ ដើម្បីមើលលេខកូដមកយក។"
                    : "Your order is ready for pickup. Open the order to see your pickup code.";
            case "DISPATCHED" -> km ? "ការបញ្ជាទិញរបស់អ្នកត្រូវបានបញ្ជូនចេញហើយ។" : "Your order was dispatched.";
            case "DELIVERED" -> km ? "ការបញ្ជាទិញរបស់អ្នកត្រូវបានដឹកដល់ហើយ។" : "Your order was delivered.";
            case "COMPLETED" -> km ? "ការបញ្ជាទិញរបស់អ្នកបានបញ្ចប់។ អរគុណ!" : "Your order is complete. Thank you!";
            case "CANCELLED_MISMATCH" -> km ? "ហាងបានបោះបង់ការបញ្ជាទិញ ព្រោះការទូទាត់មិនត្រូវគ្នា។ ហាងនឹងសងប្រាក់ដែលបានទទួល។"
                    : "The store cancelled the order because the payment did not match. The store owes you a refund of the money received.";
            case "CANCELLED_RETURNED" -> km ? "ការដឹកជញ្ជូនមិនបានសម្រេច ហើយការបញ្ជាទិញត្រូវបានបោះបង់។"
                    : "The delivery could not be completed and the order was cancelled.";
            case "CANCELLED_UNCOLLECTED" -> km ? "ការបញ្ជាទិញមិនត្រូវបានមកយកទាន់ពេល ហើយត្រូវបានបោះបង់។"
                    : "The order was not collected in time and was cancelled.";
            // PROMPT-017: no amounts, account details, addresses or codes.
            case "CANCELLATION_DECLINED" -> km ? "ហាងមិនអាចបោះបង់ការបញ្ជាទិញនេះបានទេ។ សូមបើកការបញ្ជាទិញ ដើម្បីមើលមូលហេតុ។"
                    : "The store could not cancel this order. Open the order to see why.";
            case "CANCELLED_BY_REQUEST" -> km ? "ហាងបានបោះបង់ការបញ្ជាទិញតាមសំណើរបស់អ្នក។"
                    : "The store cancelled the order as you asked.";
            case "CANCELLED_MISSING_STOCK" -> km ? "ហាងបានបោះបង់ការបញ្ជាទិញ ព្រោះទំនិញអស់ពីស្តុក។"
                    : "The store cancelled the order because items were out of stock.";
            case "RETURN_APPROVED" -> km ? "ហាងបានយល់ព្រមលើសំណើប្រគល់ទំនិញវិញរបស់អ្នក។" : "The store approved your return request.";
            case "RETURN_DECLINED" -> km ? "ហាងមិនបានយល់ព្រមលើសំណើប្រគល់ទំនិញវិញរបស់អ្នកទេ។ សូមបើកការបញ្ជាទិញ ដើម្បីមើលមូលហេតុ។"
                    : "The store declined your return request. Open the order to see why.";
            case "RETURN_RESOLVED" -> km ? "សំណើប្រគល់ទំនិញវិញរបស់អ្នកត្រូវបានដោះស្រាយ។" : "Your return was resolved.";
            case "REFUND_RECORDED" -> km ? "ហាងបានកត់ត្រាថាបានសងប្រាក់ឱ្យអ្នក។ សូមបើកការបញ្ជាទិញ ដើម្បីបញ្ជាក់។"
                    : "The store recorded a refund to you. Open the order to confirm it.";
            case "STOCK_RELEASED" -> km ? "ការទូទាត់មិនត្រូវបានបញ្ជាក់ទាន់ពេល ហើយទំនិញលែងបានកក់ទុកទៀត។ ការរាយការណ៍ការទូទាត់របស់អ្នកនៅតែត្រូវបានរក្សាទុក។"
                    : "The payment was not confirmed in time and the items are no longer held. Your payment report is kept.";
            // PROMPT-017.1: no amounts, items or deadlines in the text; the order shows them.
            case "EXCHANGE_PROPOSED" -> km ? "ហាងបានស្នើការប្តូរទំនិញ។ សូមបើកការបញ្ជាទិញ ដើម្បីពិនិត្យ និងយល់ព្រម ឬបដិសេធ។"
                    : "The store proposed an exchange. Open the order to review it and accept or decline.";
            case "EXCHANGE_EXPIRING" -> km ? "សំណើប្តូរទំនិញនឹងផុតកំណត់ក្នុងពេលឆាប់ៗ។ សូមបើកការបញ្ជាទិញ ដើម្បីពិនិត្យ។"
                    : "The exchange proposal expires soon. Open the order to review it.";
            default -> km ? "ការបញ្ជាទិញរបស់អ្នកមានការផ្លាស់ប្ដូរ។" : "Your order was updated.";
        };
    }

    private static String time(Instant at, boolean km) {
        if (at == null) {
            return null;
        }
        return DateTimeFormatter.ofPattern("d MMM yyyy, HH:mm", Locale.ENGLISH).format(at.atZone(CAMBODIA))
                + (km ? " (ម៉ោងកម្ពុជា)" : " (Cambodia time)");
    }
}
