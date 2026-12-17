/**
 * Platform (shared kernel: ids, money, time, tenant context, web conventions, outbox, idempotency) module (TD-006). Implemented in IM0.
 *
 * <p>Allowed dependencies are the modules below it in the dependency order of TD-006 §1.
 */
@ApplicationModule(displayName = "Platform (shared kernel: ids, money, time, tenant context, web conventions, outbox, idempotency)", allowedDependencies = {})
package com.telecart.platform;

import org.springframework.modulith.ApplicationModule;
