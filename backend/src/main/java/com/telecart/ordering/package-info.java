/**
 * Ordering module (TD-006): checkout, order requests and their state machine (SM-04). Implemented from PROMPT-016A:
 * checkout options, atomic order request submission with stock reservation, customer order reads, cancellation
 * before confirmation, confirmation-deadline expiry and a read-only seller view. PROMPT-016B: seller confirmation
 * and rejection, delivery quotes with revisions, reminders and expiry, the customer's quote decision and the
 * per-customer pending request limit (OI-093). Payments and fulfillment come with PROMPT-016C.
 *
 * <p>Allowed dependencies are the modules below it in the dependency order of TD-006 §1 (base module names, so
 * the modules' public types are reachable, as for {@code cart}).
 */
@ApplicationModule(displayName = "Ordering (checkout, orders, test orders)",
        allowedDependencies = {"audit", "cart", "catalog", "identity", "identity :: *", "inventory", "platform :: *", "seller", "store"})
package com.telecart.ordering;

import org.springframework.modulith.ApplicationModule;
