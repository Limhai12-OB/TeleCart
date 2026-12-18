package com.telecart.platform.id;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class UuidV7GeneratorTest {

    private static final Instant FIXED = Instant.parse("2026-12-17T03:15:00.123Z");

    @Test
    void producesVersion7Rfc9562VariantWithEmbeddedTimestamp() {
        UUID id = new UuidV7Generator(Clock.fixed(FIXED, ZoneOffset.UTC)).newId();
        assertThat(id.version()).isEqualTo(7);
        assertThat(id.variant()).isEqualTo(2);
        assertThat(UuidV7Generator.timestampOf(id)).isEqualTo(FIXED);
    }

    @Test
    void idsAreUniqueAndStrictlyIncreasingWithinTheSameMillisecond() {
        UuidV7Generator generator = new UuidV7Generator(Clock.fixed(FIXED, ZoneOffset.UTC));
        List<UUID> ids = new ArrayList<>();
        for (int i = 0; i < 10_000; i++) {
            ids.add(generator.newId());
        }
        assertThat(new HashSet<>(ids)).hasSize(ids.size());
        for (int i = 1; i < ids.size(); i++) {
            assertThat(ids.get(i).getMostSignificantBits())
                    .isGreaterThan(ids.get(i - 1).getMostSignificantBits());
        }
    }

    @Test
    void laterTimestampsSortAfterEarlierOnes() {
        UUID first = new UuidV7Generator(Clock.fixed(FIXED, ZoneOffset.UTC)).newId();
        UUID second = new UuidV7Generator(Clock.fixed(FIXED.plusMillis(1), ZoneOffset.UTC)).newId();
        assertThat(Long.compareUnsigned(second.getMostSignificantBits(), first.getMostSignificantBits())).isPositive();
    }

    @Test
    void rejectsNonVersion7Identifiers() {
        assertThatThrownBy(() -> UuidV7Generator.timestampOf(UUID.randomUUID()))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @org.junit.jupiter.api.Test
    void staysMonotonicWhenTheClockMovesBackwards() {
        com.telecart.support.MutableClock clock = new com.telecart.support.MutableClock();
        clock.set(FIXED);
        UuidV7Generator generator = new UuidV7Generator(clock);
        UUID before = generator.newId();
        clock.set(FIXED.minusSeconds(5));
        UUID after = generator.newId();
        org.assertj.core.api.Assertions.assertThat(after).isGreaterThan(before);
        org.assertj.core.api.Assertions.assertThat(after.toString().compareTo(before.toString())).isPositive();
    }

    @org.junit.jupiter.api.Test
    void isUniqueAndOrderedPerThreadUnderConcurrency() throws Exception {
        UuidV7Generator generator = new UuidV7Generator(Clock.systemUTC());
        int threads = 8;
        int perThread = 20_000;
        java.util.Set<UUID> all = java.util.concurrent.ConcurrentHashMap.newKeySet();
        java.util.concurrent.ExecutorService pool = java.util.concurrent.Executors.newFixedThreadPool(threads);
        try {
            java.util.List<java.util.concurrent.Future<Boolean>> results = new java.util.ArrayList<>();
            for (int t = 0; t < threads; t++) {
                results.add(pool.submit(() -> {
                    UUID previous = null;
                    for (int i = 0; i < perThread; i++) {
                        UUID id = generator.newId();
                        all.add(id);
                        if (previous != null && id.toString().compareTo(previous.toString()) <= 0) {
                            return false;
                        }
                        previous = id;
                    }
                    return true;
                }));
            }
            for (java.util.concurrent.Future<Boolean> r : results) {
                org.assertj.core.api.Assertions.assertThat(r.get()).isTrue();
            }
        } finally {
            pool.shutdownNow();
        }
        org.assertj.core.api.Assertions.assertThat(all).hasSize(threads * perThread);
    }
}
