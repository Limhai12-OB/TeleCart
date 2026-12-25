/**
 * Cambodian business-day calendar (RD-V06, OI-101): weekends and the official public holidays administrators maintain.
 * Read-only here; holiday administration lives with its audited administrator controller. Exposed to other modules as
 * named interface "calendar".
 */
@NamedInterface("calendar")
package com.telecart.platform.calendar;

import org.springframework.modulith.NamedInterface;
