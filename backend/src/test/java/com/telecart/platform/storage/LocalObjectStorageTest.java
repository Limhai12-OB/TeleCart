package com.telecart.platform.storage;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Files;
import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Path traversal is impossible and deleting one object never touches another (AC-T008-068, AC-T008-072). */
class LocalObjectStorageTest {

    private static final String A = "evidence/ab/" + "ab".repeat(32);
    private static final String B = "evidence/cd/" + "cd".repeat(32);

    @Test
    void refusesKeysOutsideTheServerFormat(@TempDir Path root) throws Exception {
        Files.writeString(root.resolveSibling("outside.txt"), "secret");
        LocalObjectStorage storage = new LocalObjectStorage(new StorageProperties(root.toString()));
        for (String key : new String[] {"../outside.txt", "evidence/../../outside.txt", "/etc/passwd", "evidence/ab/..",
                "EVIDENCE/ab/" + "ab".repeat(32), "evidence/ab/" + "ab".repeat(31), ""}) {
            assertThatThrownBy(() -> storage.resolve(key)).as(key).isInstanceOf(IllegalArgumentException.class);
        }
        assertThat(storage.resolve(A).toString()).startsWith(root.toAbsolutePath().normalize().toString());
    }

    @Test
    void deletingAnObjectKeepsOtherObjects(@TempDir Path root) throws Exception {
        LocalObjectStorage storage = new LocalObjectStorage(new StorageProperties(root.toString()));
        storage.put(A, new byte[] {1});
        storage.put(B, new byte[] {2});
        storage.delete(A);
        assertThat(Files.exists(root.resolve(A))).isFalse();
        assertThat(storage.open(B).readAllBytes()).containsExactly(2);
    }
}
