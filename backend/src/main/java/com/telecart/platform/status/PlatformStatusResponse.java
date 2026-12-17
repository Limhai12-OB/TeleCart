package com.telecart.platform.status;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.util.Map;

/** Contract schema {@code PlatformStatus}. Contains no internal or health details. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record PlatformStatusResponse(
        boolean maintenanceScheduled,
        Instant maintenanceStartsAt,
        Instant maintenanceEndsAt,
        Map<String, String> message) {
}
