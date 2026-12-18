package com.telecart.architecture;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.Test;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.GeneralCodingRules.NO_CLASSES_SHOULD_ACCESS_STANDARD_STREAMS;
import static com.tngtech.archunit.library.GeneralCodingRules.NO_CLASSES_SHOULD_USE_JAVA_UTIL_LOGGING;

/** Coding rules from IMP-002 that Spring Modulith does not cover. */
class ArchitectureRulesTest {

    private static final JavaClasses CLASSES = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("com.telecart");

    @Test
    void noStandardStreamsOrJavaUtilLogging() {
        NO_CLASSES_SHOULD_ACCESS_STANDARD_STREAMS.check(CLASSES);
        NO_CLASSES_SHOULD_USE_JAVA_UTIL_LOGGING.check(CLASSES);
    }

    @Test
    void moneyNeverUsesBinaryFloatingPoint() {
        noClasses().that().resideInAPackage("com.telecart.platform.money..")
                .should().dependOnClassesThat().haveFullyQualifiedName("java.lang.Double")
                .orShould().dependOnClassesThat().haveFullyQualifiedName("java.lang.Float")
                .check(CLASSES);
    }

    @Test
    void platformKernelDoesNotDependOnBusinessModules() {
        noClasses().that().resideInAPackage("com.telecart.platform..")
                .should().dependOnClassesThat().resideOutsideOfPackages("com.telecart.platform..", "java..", "javax.crypto..", "javax.imageio..",
                        "jakarta..", "org.springframework..", "org.slf4j..", "tools.jackson..", "com.fasterxml.jackson..")
                .check(CLASSES);
    }
}
