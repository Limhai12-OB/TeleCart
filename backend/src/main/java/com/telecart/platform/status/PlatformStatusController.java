package com.telecart.platform.status;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Operation {@code getPlatformStatus} (TD-015; contract path {@code /public/platform-status}). */
@RestController
@RequestMapping("/api/v1/public")
class PlatformStatusController {

    private final PlatformStatusService service;

    PlatformStatusController(PlatformStatusService service) {
        this.service = service;
    }

    @GetMapping("/platform-status")
    PlatformStatusResponse platformStatus() {
        return service.current();
    }
}
