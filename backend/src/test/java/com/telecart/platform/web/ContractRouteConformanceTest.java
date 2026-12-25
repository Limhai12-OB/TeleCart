package com.telecart.platform.web;

import com.telecart.support.Im3TestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import org.yaml.snakeyaml.LoaderOptions;
import org.yaml.snakeyaml.Yaml;

import java.io.Reader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * API contract conformance (PROMPT-009.1 Batch F): every implemented /api/v1 route and method exists
 * in the OpenAPI contract (path variable names are ignored). Response-body conformance is covered
 * by the generated client types and the per-feature tests.
 */
class ContractRouteConformanceTest extends Im3TestSupport {

    @Autowired
    RequestMappingHandlerMapping mapping;

    private static String normalize(String path) {
        return path.replaceAll("\\{[^}]+}", "{}");
    }

    @Test
    @SuppressWarnings("unchecked")
    void everyImplementedRouteIsInTheContract() throws Exception {
        LoaderOptions options = new LoaderOptions();
        options.setCodePointLimit(20 * 1024 * 1024);
        // The PROMPT-017.1 contract reuses more than SnakeYAML's default 50 anchors; parsing limit only, assertions unchanged.
        options.setMaxAliasesForCollections(1000);
        Map<String, Object> contract;
        try (Reader reader = Files.newBufferedReader(Path.of("../docs/04-technical-design/contracts/telecart-api-v1.openapi.yaml"))) {
            contract = new Yaml(options).load(reader);
        }
        Set<String> documented = new TreeSet<>();
        ((Map<String, Map<String, Object>>) contract.get("paths")).forEach((path, ops) -> ops.keySet().stream()
                .filter(m -> Set.of("get", "post", "put", "patch", "delete").contains(m))
                .forEach(m -> documented.add(m.toUpperCase() + " /api/v1" + normalize(path))));
        Set<String> implemented = new TreeSet<>();
        mapping.getHandlerMethods().forEach((info, handler) -> {
            Set<String> paths = info.getPatternValues();
            Set<RequestMethod> methods = info.getMethodsCondition().getMethods();
            for (String path : paths) {
                if (!path.startsWith("/api/v1/")) {
                    continue;
                }
                for (RequestMethod method : methods) {
                    implemented.add(method.name() + " " + normalize(path));
                }
            }
        });
        Set<String> undocumented = new TreeSet<>(implemented);
        undocumented.removeAll(documented);
        assertThat(implemented).hasSizeGreaterThan(70);
        assertThat(undocumented).as("routes missing from the OpenAPI contract").isEmpty();
    }
}
