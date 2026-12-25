package com.telecart.ordering;

import com.telecart.audit.AuditEntry;
import com.telecart.audit.AuditRecorder;
import com.telecart.catalog.StorefrontCatalog;
import com.telecart.inventory.OrderReservations;
import com.telecart.platform.web.FieldValidationException;
import com.telecart.store.StoreCheckoutTerms;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Exchanges with linked replacement orders (PROMPT-017.1 §2; RD-V02, RD-V04, RD-V05). A seller proposes replacement items for
 * an inspected EXCHANGE (or FAULT_CLAIM) request; nothing is reserved until the customer explicitly accepts within 2 hours.
 * Acceptance, in one transaction under the original order lock and then the proposal row lock, creates the replacement order
 * (Confirmed, reserved, payable or payment not required), marks the proposal ACCEPTED and, when the replacement is worth less,
 * records an EXCHANGE_DIFFERENCE refund obligation on the original order. The original order's lines and totals never change.
 *
 * <p>All amounts come from the server: the credit is the received units' merchandise value (the same cumulative allocation a
 * refund uses) minus any EXCHANGE_DIFFERENCE already created for the request; replacement prices are the current catalog prices.
 */
@Component
class ExchangeProposals {

    static final Duration WINDOW = Duration.ofHours(2);
    static final Duration REMINDER_BEFORE = Duration.ofMinutes(30);
    static final int MAX_LINES = 10;
    static final String ACCEPTED_EVENT = "ordering.exchange.accepted";
    static final String DECLINED_EVENT = "ordering.exchange.declined";
    private static final String REFERENCE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

    private final JdbcClient jdbc;
    private final OrderJournal journal;
    private final OrderRecords records;
    private final AftersalesRecords aftersales;
    private final OrderReturns returns;
    private final OrderRefunds refunds;
    private final OrderReservations reservations;
    private final OrderPaymentStart paymentStart;
    private final StorefrontCatalog catalog;
    private final StoreCheckoutTerms terms;
    private final AuditRecorder audit;
    private final JsonMapper json;
    private final SecureRandom random = new SecureRandom();

    ExchangeProposals(JdbcClient jdbc, OrderJournal journal, OrderRecords records, AftersalesRecords aftersales, OrderReturns returns,
                      OrderRefunds refunds, OrderReservations reservations, OrderPaymentStart paymentStart, StorefrontCatalog catalog,
                      StoreCheckoutTerms terms, AuditRecorder audit, JsonMapper json) {
        this.jdbc = jdbc;
        this.journal = journal;
        this.records = records;
        this.aftersales = aftersales;
        this.returns = returns;
        this.refunds = refunds;
        this.reservations = reservations;
        this.paymentStart = paymentStart;
        this.catalog = catalog;
        this.terms = terms;
        this.audit = audit;
        this.json = json;
    }

    // ================================================================ seller: proposal

    /** proposeExchange (§2.1). The order row is locked, then the return row (SellerOrderService.actOn). */
    void propose(OrderRecords.Row o, AftersalesRecords.ReturnRow r, UUID sellerId, AftersalesViews.ExchangeProposalCreate body) {
        if (body.items() == null || body.items().isEmpty() || body.items().size() > MAX_LINES) {
            throw new FieldValidationException("items", "VALIDATION_FAILED", "Choose 1 to " + MAX_LINES + " replacement items.");
        }
        Map<UUID, Integer> wanted = new LinkedHashMap<>();
        for (AftersalesViews.ExchangeItemInput item : body.items()) {
            if (item == null || item.skuId() == null || item.quantity() == null || item.quantity() < 1 || item.quantity() > 999
                    || wanted.put(item.skuId(), item.quantity()) != null) {
                throw new FieldValidationException("items", "VALIDATION_FAILED", "Choose each replacement item once, with a quantity.");
            }
        }
        String method = body.fulfillmentMethod();
        if (method == null || !Set.of(StoreCheckoutTerms.PICKUP, StoreCheckoutTerms.DELIVERY_BY_APP, StoreCheckoutTerms.DELIVERY_BY_STORE)
                .contains(method)) {
            throw new FieldValidationException("fulfillmentMethod", "VALIDATION_FAILED", "Choose how the customer receives the replacement.");
        }
        String note = OrderSettlement.note(body.note(), "note", false);
        if (!Set.of("EXCHANGE", "FAULT_CLAIM").contains(r.kind()) || !"INSPECTED".equals(r.status()) || !"COMPLETED".equals(o.status())) {
            throw OrderErrors.invalidTransition(r.status());
        }
        List<AftersalesRecords.ProposalRow> earlier = aftersales.proposals(o.storeId(), r.id());
        if (earlier.stream().anyMatch(AftersalesRecords.ProposalRow::live)) {
            throw OrderErrors.exchangeInProgress();
        }
        if (earlier.stream().anyMatch(p -> "COMPLETED".equals(p.status()))) {
            throw OrderErrors.invalidTransition("EXCHANGED");
        }
        int received = r.lines().stream().mapToInt(l -> l.received() == null ? 0 : l.received()).sum();
        if (received <= 0) {
            throw OrderErrors.invalidTransition("NOTHING_RECEIVED");
        }
        int units = wanted.values().stream().mapToInt(Integer::intValue).sum();
        if (units > received) {
            throw OrderErrors.exchangeQuantityExceeded(received);
        }
        // RD-V05: the replacement delivery is free for faults and standard-rule exchanges, and always for pickup.
        StoreCheckoutTerms.Terms t = terms.terms(o.storeId()).orElseThrow(OrderErrors::notFound);
        if (StoreCheckoutTerms.PICKUP.equals(method)) {
            if (!t.fulfillmentMethods().contains(StoreCheckoutTerms.PICKUP)) {
                throw new FieldValidationException("fulfillmentMethod", "VALIDATION_FAILED", "Store pickup is not offered now.");
            }
        } else if (o.pickup() || !method.equals(o.fulfillmentMethod())) {
            throw new FieldValidationException("fulfillmentMethod", "VALIDATION_FAILED", "Use pickup or the original order's delivery method.");
        }
        boolean feeAllowed = "EXCHANGE".equals(r.kind()) && "VOLUNTARY".equals(r.basis()) && !StoreCheckoutTerms.PICKUP.equals(method);
        BigDecimal fee = BigDecimal.ZERO.setScale(2);
        if (body.deliveryFee() != null && !body.deliveryFee().isBlank()) {
            if (!OrderSettlement.amountFormat(body.deliveryFee())) {
                throw new FieldValidationException("deliveryFee", "VALIDATION_FAILED", "Enter the delivery fee, for example 1.50.");
            }
            fee = OrderSettlement.amount(body.deliveryFee(), o.currency(), "deliveryFee");
            if (fee.signum() != 0 && !feeAllowed) {
                throw new FieldValidationException("deliveryFee", "VALIDATION_FAILED",
                        "The replacement delivery is free for this request (faulty items, standard rules or pickup).");
            }
        }
        Map<UUID, StorefrontCatalog.Sku> skus = catalog.skus(o.storeId(), wanted.keySet());
        List<String> unavailable = new ArrayList<>();
        for (Map.Entry<UUID, Integer> w : wanted.entrySet()) {
            StorefrontCatalog.Sku sku = skus.get(w.getKey());
            if (sku == null) {
                throw new FieldValidationException("items", "VALIDATION_FAILED", "Choose items of this store.");
            }
            if (!o.currency().equals(sku.currency())) {
                throw OrderErrors.currencyMismatch();
            }
            if (!sku.purchasable() || sku.available() < w.getValue()) {
                unavailable.add(w.getKey().toString());
            }
        }
        if (!unavailable.isEmpty()) {
            throw OrderErrors.replacementUnavailable(unavailable);
        }
        BigDecimal credit = credit(o, r);
        BigDecimal replacement = BigDecimal.ZERO;
        for (Map.Entry<UUID, Integer> w : wanted.entrySet()) {
            replacement = replacement.add(skus.get(w.getKey()).unitPrice().multiply(BigDecimal.valueOf(w.getValue())));
        }
        replacement = replacement.setScale(2, RoundingMode.UNNECESSARY);
        BigDecimal additional = replacement.subtract(credit).max(BigDecimal.ZERO).add(fee);
        BigDecimal difference = credit.subtract(replacement).max(BigDecimal.ZERO);
        Instant now = journal.now();
        Instant expires = now.plus(WINDOW);
        Instant remind = expires.minus(REMINDER_BEFORE);
        int number = earlier.stream().mapToInt(AftersalesRecords.ProposalRow::number).max().orElse(0) + 1;
        UUID id = journal.newId();
        jdbc.sql("""
                INSERT INTO exchange_proposal (id, store_id, return_request_id, order_id, number, status, currency, credit_value, replacement_value,
                    delivery_fee, additional_payment, refund_difference, fulfillment_method, note, issued_by, issued_at, expires_at, remind_at)
                VALUES (:id, :s, :r, :o, :n, 'OPEN', :c, :credit, :repl, :fee, :add, :diff, :fm, :note, :by, :now, :exp, :remind)
                """).param("id", id).param("s", o.storeId()).param("r", r.id()).param("o", o.id()).param("n", number).param("c", o.currency())
                .param("credit", credit).param("repl", replacement).param("fee", fee).param("add", additional).param("diff", difference)
                .param("fm", method).param("note", note).param("by", sellerId).param("now", Timestamp.from(now)).param("exp", Timestamp.from(expires))
                .param("remind", remind.isBefore(now) ? null : Timestamp.from(remind)).update();
        int position = 0;
        for (Map.Entry<UUID, Integer> w : wanted.entrySet()) {
            StorefrontCatalog.Sku sku = skus.get(w.getKey());
            jdbc.sql("""
                    INSERT INTO exchange_proposal_line (id, store_id, proposal_id, variant_id, product_id, product_name, variant_label, quantity,
                        unit_price, line_total, position)
                    VALUES (:id, :s, :p, :v, :prod, CAST(:name AS jsonb), CAST(:label AS jsonb), :q, :price, :total, :pos)
                    """).param("id", journal.newId()).param("s", o.storeId()).param("p", id).param("v", sku.skuId()).param("prod", sku.productId())
                    .param("name", json.writeValueAsString(sku.productName()))
                    .param("label", sku.variantLabel() == null ? null : json.writeValueAsString(sku.variantLabel())).param("q", w.getValue())
                    .param("price", sku.unitPrice()).param("total", sku.unitPrice().multiply(BigDecimal.valueOf(w.getValue()))).param("pos", position++)
                    .update();
        }
        journal.bumpVersion(o.storeId(), o.id());
        journal.history(o.storeId(), o.id(), "RETURN", "INSPECTED", "INSPECTED", "SELLER", sellerId, "EXCHANGE_PROPOSED", note, now);
        audit.record(new AuditEntry(AuditEntry.ActorType.SELLER, sellerId, o.storeId(), "order.exchange_proposed", "exchange_proposal",
                id.toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("reference", o.reference(), "number", number, "credit",
                credit.toPlainString(), "replacement", replacement.toPlainString(), "deliveryFee", fee.toPlainString(), "currency", o.currency())));
        journal.customerNotice(o.storeId(), o.id(), "EXCHANGE_PROPOSED", Map.of());
    }

    /** The received units' merchandise value, less the EXCHANGE_DIFFERENCE already owed for the request (never refunded twice). */
    BigDecimal credit(OrderRecords.Row o, AftersalesRecords.ReturnRow r) {
        BigDecimal value = returns.value(o, r).merchandise();
        return value.subtract(returns.exchangeDifferences(o, r.id())).max(BigDecimal.ZERO).setScale(2, RoundingMode.UNNECESSARY);
    }

    // ================================================================ customer: acceptance and decline

    /** acceptExchangeProposal (§2.2). The original order row is locked by the caller (the customer's own order). */
    void accept(OrderRecords.Row o, UUID returnId, UUID proposalId, AftersalesViews.ExchangeAcceptance body) {
        AftersalesRecords.ProposalRow p = decidable(o, returnId, proposalId);
        AftersalesRecords.ReturnRow r = aftersales.returnRequest(o.storeId(), returnId, true).orElseThrow(OrderErrors::notFound);
        if (!"INSPECTED".equals(r.status())) {
            throw OrderErrors.invalidTransition(r.status());
        }
        StoreCheckoutTerms.Terms t = terms.terms(o.storeId()).orElseThrow(OrderErrors::notFound);
        boolean pay = p.additional().signum() > 0;
        String paymentMethod;
        if (pay) {
            String chosen = body == null ? null : body.paymentMethod();
            if (chosen == null || !List.of("KHQR", "BANK_TRANSFER", "CASH_ON_DELIVERY", "CASH_ON_PICKUP").contains(chosen)) {
                throw new FieldValidationException("paymentMethod", "VALIDATION_FAILED", "Choose how you want to pay the difference.");
            }
            if (!t.paymentMethodsFor(p.fulfillmentMethod()).contains(chosen)) {
                throw OrderErrors.paymentMethodUnavailable();
            }
            paymentMethod = chosen;
        } else {
            // Stored only to satisfy the order row; nothing is to be paid (payment NOT_REQUIRED).
            paymentMethod = StoreCheckoutTerms.PICKUP.equals(p.fulfillmentMethod()) ? "CASH_ON_PICKUP" : "CASH_ON_DELIVERY";
        }
        boolean pickup = StoreCheckoutTerms.PICKUP.equals(p.fulfillmentMethod());
        if (pickup && t.pickup() == null) {
            throw new FieldValidationException("fulfillmentMethod", "VALIDATION_FAILED", "Store pickup is not offered now.");
        }
        Instant now = journal.now();
        UUID orderId = journal.newId();
        String reference = newReference(o.storeId());
        BigDecimal credit = p.credit().min(p.replacement());
        UUID storeCustomerId = jdbc.sql("SELECT store_customer_id FROM customer_order WHERE store_id = :s AND id = :id").param("s", o.storeId())
                .param("id", o.id()).query(UUID.class).single();
        jdbc.sql("""
                INSERT INTO customer_order (id, store_id, reference, customer_id, store_customer_id, submission_key, status, fulfillment_method,
                    payment_method, currency, merchandise_total, discount_total, delivery_fee, order_total, contact_name, contact_phone,
                    delivery_address, delivery_instructions, preferred_delivery_service, customer_note, pickup_snapshot, policy_version_id,
                    confirmation_deadline, confirmed_at, created_at, order_kind, origin_order_id, exchange_proposal_id, exchange_credit)
                VALUES (:id, :s, :ref, :c, :sc, :key, 'CONFIRMED', :fm, :pm, :cur, :mt, 0, :fee, :total, :name, :phone,
                    :addr, :instr, :svc, NULL, CAST(:pickup AS jsonb), :policy, :deadline, :now, :now, 'REPLACEMENT', :origin, :proposal, :credit)
                """).param("id", orderId).param("s", o.storeId()).param("ref", reference).param("c", o.customerId()).param("sc", storeCustomerId)
                .param("key", p.id()).param("fm", p.fulfillmentMethod()).param("pm", paymentMethod).param("cur", o.currency())
                .param("mt", p.replacement()).param("fee", p.fee()).param("total", p.additional()).param("name", o.contactName())
                .param("phone", o.contactPhone()).param("addr", pickup ? null : o.deliveryAddress())
                .param("instr", pickup ? null : o.deliveryInstructions())
                .param("svc", StoreCheckoutTerms.DELIVERY_BY_APP.equals(p.fulfillmentMethod()) ? o.preferredDeliveryService() : null)
                .param("pickup", pickup ? json.writeValueAsString(t.pickup()) : null).param("policy", policyVersion(o))
                .param("deadline", Timestamp.from(now.plus(Duration.ofMinutes(1)))).param("now", Timestamp.from(now)).param("origin", o.id())
                .param("proposal", p.id()).param("credit", credit).update();
        Map<UUID, StorefrontCatalog.SkuSnapshot> snapshots = catalog.snapshots(o.storeId(), p.lines().stream()
                .map(AftersalesRecords.ProposalLineRow::variantId).toList());
        List<OrderReservations.Line> reserve = new ArrayList<>();
        for (AftersalesRecords.ProposalLineRow l : p.lines()) {
            UUID lineId = journal.newId();
            StorefrontCatalog.SkuSnapshot snap = snapshots.get(l.variantId());
            jdbc.sql("""
                    INSERT INTO order_line (id, store_id, order_id, variant_id, product_id, product_name, variant_label, sku_code, quantity,
                        unit_price, discount_amount, line_total, unit_cost_snapshot, position)
                    VALUES (:id, :s, :o, :v, :p, CAST(:name AS jsonb), CAST(:label AS jsonb), :sku, :q, :price, 0, :total, :cost, :pos)
                    """).param("id", lineId).param("s", o.storeId()).param("o", orderId).param("v", l.variantId()).param("p", l.productId())
                    .param("name", l.productName()).param("label", l.variantLabel()).param("sku", snap == null ? null : snap.skuCode())
                    .param("q", l.quantity()).param("price", l.unitPrice()).param("total", l.lineTotal())
                    .param("cost", snap == null ? null : snap.unitCost()).param("pos", l.position()).update();
            reserve.add(new OrderReservations.Line(lineId, l.variantId(), l.quantity()));
        }
        try {
            reservations.reserve(o.storeId(), orderId, reserve);
        } catch (OrderReservations.InsufficientStock e) {
            // The whole transaction rolls back; the proposal stays OPEN.
            throw OrderErrors.replacementUnavailable(e.shortSkus().keySet().stream().map(UUID::toString).toList());
        }
        journal.history(o.storeId(), orderId, "ORDER", null, "CONFIRMED", "CUSTOMER", o.customerId(), "EXCHANGE_ACCEPTED", null, now);
        journal.history(o.storeId(), orderId, "RESERVATION", null, "ACTIVE", "CUSTOMER", o.customerId(), null, null, now);
        OrderRecords.Row replacement = records.byId(o.storeId(), orderId, false).orElseThrow();
        if (pay) {
            var destination = paymentStart.requireAvailable(replacement);
            paymentStart.start(replacement, p.additional(), destination, "CUSTOMER", o.customerId(), now);
        } else {
            int updated = jdbc.sql("""
                    UPDATE customer_order SET payment_status = 'NOT_REQUIRED', payable_at = :now
                     WHERE store_id = :s AND id = :id AND payment_status = 'UNPAID'
                    """).param("now", Timestamp.from(now)).param("s", o.storeId()).param("id", orderId).update();
            if (updated != 1) {
                throw new IllegalStateException("Replacement order " + orderId + " changed concurrently");
            }
            journal.history(o.storeId(), orderId, "PAYMENT", "UNPAID", "NOT_REQUIRED", "CUSTOMER", o.customerId(), "EXCHANGE_CREDIT", null, now);
        }
        int accepted = jdbc.sql("""
                UPDATE exchange_proposal SET status = 'ACCEPTED', decided_at = :now, payment_method = :pm, replacement_order_id = :o
                 WHERE store_id = :s AND id = :id AND status = 'OPEN'
                """).param("now", Timestamp.from(now)).param("pm", paymentMethod).param("o", orderId).param("s", o.storeId()).param("id", p.id())
                .update();
        if (accepted != 1) {
            throw OrderErrors.proposalNotOpen();
        }
        UUID refundId = null;
        if (p.refundDifference().signum() > 0) {
            refundId = refunds.create(o, "EXCHANGE_DIFFERENCE", p.id(), o.currency(), p.refundDifference(),
                    new OrderRefunds.Breakdown(p.refundDifference(), BigDecimal.ZERO.setScale(2)), "NOT_APPLICABLE", "CUSTOMER", o.customerId(), now);
            String from = o.paymentStatus();
            if (Set.of("VERIFIED", "CASH_COLLECTED", "PARTIALLY_REFUNDED", "REFUNDED").contains(from)) {
                int updated = jdbc.sql("""
                        UPDATE customer_order SET payment_status = 'REFUND_PENDING' WHERE store_id = :s AND id = :id AND payment_status = :from
                        """).param("s", o.storeId()).param("id", o.id()).param("from", from).update();
                if (updated != 1) {
                    throw new IllegalStateException("Order " + o.id() + " changed concurrently");
                }
                journal.history(o.storeId(), o.id(), "PAYMENT", from, "REFUND_PENDING", "CUSTOMER", o.customerId(), "EXCHANGE_DIFFERENCE", null, now);
            }
        }
        journal.bumpVersion(o.storeId(), o.id());
        journal.history(o.storeId(), o.id(), "RETURN", "INSPECTED", "INSPECTED", "CUSTOMER", o.customerId(), "EXCHANGE_ACCEPTED", null, now);
        Map<String, Object> details = new HashMap<>();
        details.put("reference", o.reference());
        details.put("replacement", reference);
        details.put("additionalPayment", p.additional().toPlainString());
        details.put("refundDifference", p.refundDifference().toPlainString());
        details.put("currency", o.currency());
        details.put("refundObligation", refundId != null);
        audit.record(new AuditEntry(AuditEntry.ActorType.CUSTOMER, o.customerId(), o.storeId(), "order.exchange_accepted", "exchange_proposal",
                p.id().toString(), AuditEntry.Outcome.SUCCESS, null, details));
        journal.event(ACCEPTED_EVENT, o.storeId(), o.id(), Map.of());
    }

    /** declineExchangeProposal: Open → Declined; nothing is reserved or owed. */
    void decline(OrderRecords.Row o, UUID returnId, UUID proposalId) {
        AftersalesRecords.ProposalRow p = decidable(o, returnId, proposalId);
        Instant now = journal.now();
        int updated = jdbc.sql("""
                UPDATE exchange_proposal SET status = 'DECLINED', decided_at = :now WHERE store_id = :s AND id = :id AND status = 'OPEN'
                """).param("now", Timestamp.from(now)).param("s", o.storeId()).param("id", p.id()).update();
        if (updated != 1) {
            throw OrderErrors.proposalNotOpen();
        }
        journal.bumpVersion(o.storeId(), o.id());
        journal.history(o.storeId(), o.id(), "RETURN", "INSPECTED", "INSPECTED", "CUSTOMER", o.customerId(), "EXCHANGE_DECLINED", null, now);
        audit.record(new AuditEntry(AuditEntry.ActorType.CUSTOMER, o.customerId(), o.storeId(), "order.exchange_declined", "exchange_proposal",
                p.id().toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("reference", o.reference(), "number", p.number())));
        journal.event(DECLINED_EVENT, o.storeId(), o.id(), Map.of());
    }

    /** The proposal must belong to this request of this order, be the latest, OPEN and not expired (locked here). */
    private AftersalesRecords.ProposalRow decidable(OrderRecords.Row o, UUID returnId, UUID proposalId) {
        AftersalesRecords.ProposalRow p = aftersales.proposal(o.storeId(), proposalId, true)
                .filter(x -> x.orderId().equals(o.id()) && x.returnRequestId().equals(returnId)).orElseThrow(OrderErrors::notFound);
        if ("EXPIRED".equals(p.status())) {
            throw OrderErrors.proposalExpired();
        }
        if (!"OPEN".equals(p.status())) {
            throw OrderErrors.proposalNotOpen();
        }
        if (!journal.now().isBefore(p.expiresAt())) {
            throw OrderErrors.proposalExpired();
        }
        int latest = aftersales.proposals(o.storeId(), returnId).stream().mapToInt(AftersalesRecords.ProposalRow::number).max().orElse(0);
        if (p.number() != latest) {
            throw OrderErrors.proposalNotOpen();
        }
        return p;
    }

    // ================================================================ system: expiry and reminder (ExchangeProposalJob)

    /** Open → Expired once the 2-hour window passed; the original order row is locked by the caller. Returns true when changed. */
    boolean expire(OrderRecords.Row o, UUID proposalId) {
        Instant now = journal.now();
        int updated = jdbc.sql("""
                UPDATE exchange_proposal SET status = 'EXPIRED', decided_at = :now
                 WHERE store_id = :s AND id = :id AND status = 'OPEN' AND expires_at <= :now
                """).param("now", Timestamp.from(now)).param("s", o.storeId()).param("id", proposalId).update();
        if (updated != 1) {
            return false;
        }
        journal.bumpVersion(o.storeId(), o.id());
        journal.history(o.storeId(), o.id(), "RETURN", "INSPECTED", "INSPECTED", "SYSTEM", null, "EXCHANGE_EXPIRED", null, now);
        audit.record(new AuditEntry(AuditEntry.ActorType.SYSTEM, null, o.storeId(), "order.exchange_expired", "exchange_proposal",
                proposalId.toString(), AuditEntry.Outcome.SUCCESS, null, Map.of("reference", o.reference())));
        return true;
    }

    /** RD-V04: one reminder 30 minutes before expiry (conditional on reminded_at, so a restart or second run sends none). */
    boolean remind(OrderRecords.Row o, UUID proposalId) {
        Instant now = journal.now();
        int updated = jdbc.sql("""
                UPDATE exchange_proposal SET reminded_at = :now
                 WHERE store_id = :s AND id = :id AND status = 'OPEN' AND reminded_at IS NULL AND remind_at <= :now AND expires_at > :now
                """).param("now", Timestamp.from(now)).param("s", o.storeId()).param("id", proposalId).update();
        if (updated != 1) {
            return false;
        }
        journal.customerNotice(o.storeId(), o.id(), "EXCHANGE_EXPIRING", Map.of());
        return true;
    }

    // ================================================================ helpers

    private UUID policyVersion(OrderRecords.Row o) {
        return jdbc.sql("SELECT policy_version_id FROM customer_order WHERE store_id = :s AND id = :id").param("s", o.storeId()).param("id", o.id())
                .query(UUID.class).single();
    }

    private String newReference(UUID storeId) {
        for (int attempt = 0; attempt < 8; attempt++) {
            StringBuilder b = new StringBuilder("TC-");
            for (int i = 0; i < 8; i++) {
                b.append(REFERENCE_ALPHABET.charAt(random.nextInt(REFERENCE_ALPHABET.length())));
            }
            String candidate = b.toString();
            boolean used = jdbc.sql("SELECT EXISTS (SELECT 1 FROM customer_order WHERE store_id = :s AND reference = :r)").param("s", storeId)
                    .param("r", candidate).query(Boolean.class).single();
            if (!used) {
                return candidate;
            }
        }
        throw new IllegalStateException("Could not allocate a replacement order reference");
    }
}
