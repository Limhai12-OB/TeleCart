/**
 * Identity and access module (TD-006, TD-016). Implemented in IM1: seller, administrator and customer
 * authentication, sessions, MFA, password policy, throttling and recovery.
 *
 * <p>Allowed dependencies are the modules below it in the dependency order of TD-006 §1. The audit
 * module exposes its API from its base package, so it is referenced without a named interface.
 */
@ApplicationModule(displayName = "Identity and access", allowedDependencies = {"audit", "platform :: *"})
package com.telecart.identity;

import org.springframework.modulith.ApplicationModule;
