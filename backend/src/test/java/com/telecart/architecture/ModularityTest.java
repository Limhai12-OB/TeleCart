package com.telecart.architecture;

import com.telecart.TeleCartApplication;
import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModule;
import org.springframework.modulith.core.ApplicationModules;

import java.util.Set;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

/** Verifies the 16 module boundaries of TD-006 and their allowed dependencies (ADR-001, ADR-002). */
class ModularityTest {

    private static final ApplicationModules MODULES = ApplicationModules.of(TeleCartApplication.class);

    @Test
    void declaresTheSixteenApprovedModules() {
        Set<String> names = MODULES.stream().map(ApplicationModule::getIdentifier)
                .map(Object::toString).collect(Collectors.toSet());
        assertThat(names).containsExactlyInAnyOrder("platform", "audit", "identity", "seller", "store", "catalog",
                "inventory", "cart", "ordering", "payment", "fulfillment", "aftersales", "notification", "telegram",
                "reporting", "administration");
    }

    @Test
    void moduleDependenciesRespectTheApprovedDirectionWithoutCycles() {
        MODULES.verify();
    }
}
