package com.telecart.platform.config;

import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.validation.autoconfigure.ValidationAutoConfiguration;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;

import static org.assertj.core.api.Assertions.assertThat;

/** Startup configuration validation (IMP-004 §4): unsafe configuration must stop the application. */
class TeleCartPropertiesTest {

    @Configuration(proxyBeanMethods = false)
    @EnableConfigurationProperties(TeleCartProperties.class)
    static class Config {
    }

    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withConfiguration(AutoConfigurations.of(ValidationAutoConfiguration.class))
            .withUserConfiguration(Config.class);

    @Test
    void acceptsLocalHttpOrigins() {
        runner.withPropertyValues("telecart.environment=local", "telecart.cors.allowed-origins=http://localhost:3000")
                .run(ctx -> assertThat(ctx).hasNotFailed());
    }

    @Test
    void rejectsWildcardOrigin() {
        runner.withPropertyValues("telecart.environment=local", "telecart.cors.allowed-origins=*")
                .run(ctx -> assertThat(ctx).hasFailed());
    }

    @Test
    void rejectsPlainHttpOriginsOutsideLocalEnvironments() {
        runner.withPropertyValues("telecart.environment=production",
                        "telecart.cors.allowed-origins=http://shop.example.test")
                .run(ctx -> assertThat(ctx).hasFailed());
        runner.withPropertyValues("telecart.environment=production",
                        "telecart.cors.allowed-origins=https://shop.example.test")
                .run(ctx -> assertThat(ctx).hasNotFailed());
    }

    @Test
    void rejectsUnknownEnvironmentAndMissingOrigins() {
        runner.withPropertyValues("telecart.environment=prod-ish", "telecart.cors.allowed-origins=http://localhost:3000")
                .run(ctx -> assertThat(ctx).hasFailed());
        runner.withPropertyValues("telecart.environment=local").run(ctx -> assertThat(ctx).hasFailed());
    }
}
