/**
 * Notifications module (TD-006). IM1 adds identity email delivery only; other notifications follow
 * their milestones (IMP-001).
 *
 * <p>Allowed dependencies are the modules below it in the dependency order of TD-006 §1.
 */
@ApplicationModule(displayName = "Notifications", allowedDependencies = {"audit :: *", "identity :: *", "platform :: *"})
package com.telecart.notification;

import org.springframework.modulith.ApplicationModule;
