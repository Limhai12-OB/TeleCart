package com.telecart.platform.storage;

import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.util.regex.Pattern;

/**
 * Local filesystem storage (development only; not an S3 presigned-URL implementation). Keys are
 * validated against the server-generated format and resolved strictly inside the root, so
 * traversal is impossible even if a key were tampered with.
 */
@Component
public class LocalObjectStorage implements ObjectStorage {

    static final Pattern KEY = Pattern.compile("^[a-z_]+/[0-9a-f]{2}/[0-9a-f]{64}$");

    private final Path root;

    public LocalObjectStorage(StorageProperties properties) {
        this.root = Path.of(properties.localRoot()).toAbsolutePath().normalize();
        try {
            Files.createDirectories(root);
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot create storage root", e);
        }
    }

    @Override
    public void put(String objectKey, byte[] content) {
        Path target = resolve(objectKey);
        try {
            Files.createDirectories(target.getParent());
            Path temp = Files.createTempFile(target.getParent(), ".upload-", ".tmp");
            Files.write(temp, content, StandardOpenOption.TRUNCATE_EXISTING);
            Files.move(temp, target, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException e) {
            throw new UncheckedIOException("Storage write failed", e);
        }
    }

    @Override
    public InputStream open(String objectKey) {
        try {
            return Files.newInputStream(resolve(objectKey));
        } catch (IOException e) {
            throw new UncheckedIOException("Stored object missing", e);
        }
    }

    @Override
    public void delete(String objectKey) {
        try {
            Files.deleteIfExists(resolve(objectKey));
        } catch (IOException e) {
            throw new UncheckedIOException("Storage delete failed", e);
        }
    }

    Path resolve(String objectKey) {
        if (objectKey == null || !KEY.matcher(objectKey).matches()) {
            throw new IllegalArgumentException("Invalid object key");
        }
        Path path = root.resolve(objectKey).normalize();
        if (!path.startsWith(root)) {
            throw new IllegalArgumentException("Object key escapes the storage root");
        }
        return path;
    }
}
