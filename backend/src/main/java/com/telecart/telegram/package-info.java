/**
 * Telegram integration module (TD-006, TD-020). Implemented in IM2: seller Telegram identity
 * verification and bot linking through bot deep links, the secret-protected webhook with update
 * de-duplication, and the bot message dispatcher. Order notifications and bot actions are later
 * milestones.
 *
 * <p>Allowed dependencies are the modules below it in the dependency order of TD-006 §1.
 */
@ApplicationModule(displayName = "Telegram integration",
        allowedDependencies = {"audit", "identity", "identity :: *", "ordering", "platform :: *", "seller", "store"})
package com.telecart.telegram;

import org.springframework.modulith.ApplicationModule;
