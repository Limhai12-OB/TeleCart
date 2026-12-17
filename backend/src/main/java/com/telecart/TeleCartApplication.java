package com.telecart;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.boot.security.autoconfigure.UserDetailsServiceAutoConfiguration;

import java.util.TimeZone;

/**
 * TeleCart modular monolith (ADR-001). Module boundaries are declared in each top-level
 * package's {@code package-info.java} and verified by Spring Modulith tests.
 *
 * <p>The default in-memory user auto-configuration is excluded: there is no authentication
 * mechanism before IM1, so every protected endpoint is rejected (deny by default).
 */
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
@ConfigurationPropertiesScan
public class TeleCartApplication {

    public static void main(String[] args) {
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
        SpringApplication.run(TeleCartApplication.class, args);
    }
}
