/**
 * Audit module (TD-006). Implemented in IM0.
 *
 * <p>Allowed dependencies are the modules below it in the dependency order of TD-006 §1.
 */
@ApplicationModule(displayName = "Audit", allowedDependencies = {"platform :: *"})
package com.telecart.audit;

import org.springframework.modulith.ApplicationModule;
