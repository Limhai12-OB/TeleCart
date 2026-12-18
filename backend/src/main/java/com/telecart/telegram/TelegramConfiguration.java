package com.telecart.telegram;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Enables scheduled bot message delivery only when delivery is enabled. */
@Configuration(proxyBeanMethods = false)
@EnableScheduling
@ConditionalOnProperty(prefix = "telecart.telegram", name = "delivery-enabled", havingValue = "true")
class TelegramConfiguration {
}
