package com.telecart.ordering;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/**
 * Preconditions of the PROMPT-016C payment (SM-05) and fulfillment (SM-06) actions, as pure predicates over the locked
 * order row and its payment evidence trail. The commands check exactly these (under the order row lock) and the seller
 * view's {@code allowedActions} lists the actions for which they hold, so the two never disagree.
 *
 * <p>Every action needs the order Confirmed, except late payment (order Expired by payment expiry).
 */
final class OrderGuards {

    static final Set<String> ONLINE = Set.of("KHQR", "BANK_TRANSFER");
    /** Contract SellerOrderRequest.allowedActions maxItems. */
    static final int MAX_ACTIONS = 12;
    /** Payment states in which money may still arrive before the payment deadline. */
    static final Set<String> DUE = Set.of("AWAITING_PAYMENT", "PENDING_VERIFICATION", "VERIFICATION_FAILED");
    static final Set<String> RECONCILIATION = Set.of("RECONCILIATION_REQUIRED", "RECONCILIATION_ESCALATED");

    private OrderGuards() {
    }

    static boolean confirmed(OrderRecords.Row r) {
        return "CONFIRMED".equals(r.status());
    }

    private static String pay(OrderRecords.Row r) {
        return r.paymentStatus();
    }

    private static String ful(OrderRecords.Row r) {
        return r.fulfillmentStatus();
    }

    static boolean beforePaymentDeadline(OrderRecords.Row r, Instant now) {
        return r.s().paymentDeadline() != null && now.isBefore(r.s().paymentDeadline());
    }

    // ---------------------------------------------------------------- payment

    /** RD-T02: the customer may report a payment (Awaiting payment, Verification failed, and as evidence during reconciliation). */
    static boolean mayReport(OrderRecords.Row r) {
        return confirmed(r) && r.online() && (Set.of("AWAITING_PAYMENT", "VERIFICATION_FAILED").contains(pay(r)) || RECONCILIATION.contains(pay(r)));
    }

    /** Whether the payment is still due from the customer (instructions with the full account number, KHQR image). */
    static boolean paymentDue(OrderRecords.Row r, Instant now) {
        return confirmed(r) && r.online() && DUE.contains(pay(r)) && beforePaymentDeadline(r, now);
    }

    /**
     * FR-PAY-011, RD-T02: before the payment deadline from Awaiting payment, Pending verification or Verification failed (after
     * it the deadline job moves the payment to reconciliation); from either reconciliation state; and from Mismatch
     * reconciliation only as the balance of an AMOUNT mismatch that was short.
     */
    static boolean mayVerify(OrderRecords.Row r, OrderRecords.PaymentFacts f, Instant now) {
        if (!confirmed(r) || !r.online()) {
            return false;
        }
        if (DUE.contains(pay(r))) {
            return beforePaymentDeadline(r, now);
        }
        if (RECONCILIATION.contains(pay(r))) {
            return true;
        }
        return "MISMATCH_RECONCILIATION".equals(pay(r)) && balanceOutstanding(r, f) != null;
    }

    /** For a short AMOUNT mismatch in the order currency: the balance still due; otherwise null. */
    static BigDecimal balanceOutstanding(OrderRecords.Row r, OrderRecords.PaymentFacts f) {
        OrderRecords.Event m = f.lastMismatch();
        if (m == null || !"AMOUNT".equals(m.reasonCode()) || !r.currency().equals(m.currency()) || m.amount().compareTo(r.orderTotal()) >= 0) {
            return null;
        }
        return r.orderTotal().subtract(m.amount());
    }

    /**
     * Evidence rejection (SM-05): only after a customer report (Pending verification, before the deadline), or NOT_RECEIVED
     * during reconciliation.
     */
    static boolean mayRejectEvidence(OrderRecords.Row r, Instant now) {
        if (!confirmed(r) || !r.online()) {
            return false;
        }
        return "PENDING_VERIFICATION".equals(pay(r)) && beforePaymentDeadline(r, now) || RECONCILIATION.contains(pay(r));
    }

    /** RD-F01, RD-G09: money arrived with a different amount or currency (also after a rejected report). */
    static boolean mayRecordMismatch(OrderRecords.Row r) {
        return confirmed(r) && r.online() && (DUE.contains(pay(r)) || RECONCILIATION.contains(pay(r)));
    }

    static boolean mayCancelForMismatch(OrderRecords.Row r) {
        return confirmed(r) && "MISMATCH_RECONCILIATION".equals(pay(r));
    }

    /** FR-PAY-028: money arrived for an order that expired unpaid; the order is never reactivated. */
    static boolean mayRecordLatePayment(OrderRecords.Row r) {
        return "EXPIRED".equals(r.status()) && "EXPIRED".equals(pay(r));
    }

    /** FR-PAY-018: cash on delivery, recorded at or after the delivery. */
    static boolean mayRecordCash(OrderRecords.Row r) {
        return confirmed(r) && "CASH_ON_DELIVERY".equals(r.paymentMethod()) && "CASH_DUE".equals(pay(r)) && "DELIVERED".equals(ful(r));
    }

    // ---------------------------------------------------------------- fulfillment

    /**
     * Payment states in which preparation may start or a pickup order may be made ready (FR-FUL-008: before verification
     * is fine, handover only after). SM-05 blocks fulfillment during mismatch and reconciliation, and after expiry, refund
     * or void.
     */
    static final Set<String> FULFILLMENT_OPEN = Set.of("AWAITING_PAYMENT", "PENDING_VERIFICATION", "VERIFICATION_FAILED", "VERIFIED", "CASH_DUE");

    static boolean mayStartPreparing(OrderRecords.Row r) {
        return confirmed(r) && "NOT_STARTED".equals(ful(r)) && FULFILLMENT_OPEN.contains(pay(r));
    }

    /** Pickup orders before verification too (collection itself needs the payment), never while payment is unresolved. */
    static boolean mayMarkReady(OrderRecords.Row r) {
        return confirmed(r) && r.pickup() && Set.of("NOT_STARTED", "PREPARING").contains(ful(r)) && FULFILLMENT_OPEN.contains(pay(r));
    }

    /** Collection needs a verified online payment, or cash on pickup recorded at the same time. */
    static boolean collectionPaymentReady(OrderRecords.Row r) {
        return "VERIFIED".equals(pay(r)) || "CASH_ON_PICKUP".equals(r.paymentMethod()) && "CASH_DUE".equals(pay(r));
    }

    static boolean mayRecordCollection(OrderRecords.Row r) {
        return confirmed(r) && r.pickup() && "READY_FOR_PICKUP".equals(ful(r)) && collectionPaymentReady(r);
    }

    /**
     * RD-G01: after the recorded collection deadline, for a paid (Verified) or cash-on-pickup order. Unpaid online orders
     * end through the payment deadline and reconciliation; a mismatch through its own cancellation.
     */
    static boolean uncollectedCancellable(OrderRecords.Row r) {
        return confirmed(r) && r.pickup() && "READY_FOR_PICKUP".equals(ful(r)) && r.s().collectionDeadline() != null
                && ("VERIFIED".equals(pay(r)) || "CASH_DUE".equals(pay(r)));
    }

    static boolean mayCancelUncollected(OrderRecords.Row r, Instant now) {
        return uncollectedCancellable(r) && !now.isBefore(r.s().collectionDeadline());
    }

    /** Dispatch needs a verified online payment or cash on delivery still due (FR-FUL-006, SM-06). */
    static boolean dispatchPaymentReady(OrderRecords.Row r) {
        return "VERIFIED".equals(pay(r)) || "CASH_ON_DELIVERY".equals(r.paymentMethod()) && "CASH_DUE".equals(pay(r));
    }

    static boolean mayDispatch(OrderRecords.Row r) {
        return confirmed(r) && !r.pickup() && Set.of("NOT_STARTED", "PREPARING").contains(ful(r)) && dispatchPaymentReady(r);
    }

    static boolean mayMarkOutForDelivery(OrderRecords.Row r) {
        return confirmed(r) && !r.pickup() && "DISPATCHED".equals(ful(r));
    }

    static boolean mayMarkDelivered(OrderRecords.Row r) {
        return confirmed(r) && !r.pickup() && Set.of("DISPATCHED", "OUT_FOR_DELIVERY").contains(ful(r));
    }

    static boolean mayRecordDeliveryFailure(OrderRecords.Row r) {
        return mayMarkDelivered(r);
    }

    static boolean mayRedeliver(OrderRecords.Row r) {
        return confirmed(r) && !r.pickup() && "DELIVERY_FAILED".equals(ful(r));
    }

    static boolean mayReturnToSeller(OrderRecords.Row r) {
        return mayRedeliver(r);
    }

    /**
     * The actions for a Confirmed (or payment-expired) order, deterministic: payment (settlement) actions first, then
     * fulfillment actions in SM-06 order.
     */
    static List<String> settlementActions(OrderRecords.Row r, OrderRecords.PaymentFacts f, Instant now) {
        List<String> a = new ArrayList<>();
        // payment
        add(a, mayVerify(r, f, now), "VERIFY_PAYMENT");
        add(a, mayRejectEvidence(r, now), "REJECT_PAYMENT");
        add(a, mayRecordMismatch(r), "RECORD_MISMATCH");
        add(a, mayCancelForMismatch(r), "CANCEL_FOR_MISMATCH");
        add(a, mayRecordLatePayment(r), "RECORD_LATE_PAYMENT");
        add(a, mayRecordCash(r), "RECORD_CASH");
        // fulfillment
        add(a, mayStartPreparing(r), "START_PREPARING");
        add(a, mayMarkReady(r), "MARK_READY_FOR_PICKUP");
        add(a, mayRecordCollection(r), "RECORD_COLLECTION");
        add(a, mayCancelUncollected(r, now), "CANCEL_UNCOLLECTED");
        add(a, mayDispatch(r), "DISPATCH");
        add(a, mayMarkOutForDelivery(r), "MARK_OUT_FOR_DELIVERY");
        add(a, mayMarkDelivered(r), "MARK_DELIVERED");
        add(a, mayRecordDeliveryFailure(r), "RECORD_DELIVERY_FAILURE");
        add(a, mayRedeliver(r), "RECORD_REDELIVERY");
        add(a, mayReturnToSeller(r), "RECORD_RETURN_TO_SELLER");
        return a;
    }

    private static void add(List<String> actions, boolean allowed, String action) {
        if (allowed) {
            actions.add(action);
        }
    }
}
