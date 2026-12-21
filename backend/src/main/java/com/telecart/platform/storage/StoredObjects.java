package com.telecart.platform.storage;

import com.telecart.platform.crypto.Digests;
import com.telecart.platform.crypto.SecureTokens;
import com.telecart.platform.id.IdGenerator;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.HexFormat;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

/**
 * stored_object metadata plus bytes. Must run inside a tenant transaction (RLS on stored_object):
 * a caller can only see and attach objects of the store in its tenant context.
 */
@Component
public class StoredObjects {

    public record StoredObject(UUID id, UUID storeId, BucketClass bucket, String objectKey, String contentType, long bytes,
                               Integer width, Integer height, String ownerType, UUID ownerId, String status, String scanStatus) {
    }

    private final JdbcClient jdbc;
    private final ObjectStorage storage;
    private final IdGenerator ids;

    public StoredObjects(JdbcClient jdbc, ObjectStorage storage, IdGenerator ids) {
        this.jdbc = jdbc;
        this.storage = storage;
        this.ids = ids;
    }

    /** Validates, sanitizes and stores an upload as a PENDING object of the store. */
    @Transactional(propagation = Propagation.MANDATORY)
    public StoredObject store(UUID storeId, BucketClass bucket, byte[] data, UploadPolicy policy, String field,
                              String ownerType, UUID ownerId) {
        ContentInspector.Inspected inspected = ContentInspector.inspect(data, policy, field);
        UUID id = ids.newId();
        String random = HexFormat.of().formatHex(SecureTokens.randomBytes(32));
        String key = bucket.name().toLowerCase(Locale.ROOT) + "/" + random.substring(0, 2) + "/" + random;
        put(key, inspected.bytes());
        jdbc.sql("""
                INSERT INTO stored_object (id, store_id, bucket_class, object_key, content_type, bytes, sha256, width, height,
                    owner_type, owner_id, status, scan_status)
                VALUES (:id, :store, :bucket, :key, :type, :bytes, :sha, :w, :h, :ot, :oid, 'PENDING', 'NOT_SCANNED')
                """).param("id", id).param("store", storeId).param("bucket", bucket.name()).param("key", key)
                .param("type", inspected.contentType()).param("bytes", (long) inspected.bytes().length)
                .param("sha", Digests.sha256(inspected.bytes())).param("w", inspected.width()).param("h", inspected.height())
                .param("ot", ownerType).param("oid", ownerId).update();
        return new StoredObject(id, storeId, bucket, key, inspected.contentType(), inspected.bytes().length,
                inspected.width(), inspected.height(), ownerType, ownerId, "PENDING", "NOT_SCANNED");
    }

    /** Stores bytes that were already validated and re-encoded (e.g. image renditions) as PENDING. */
    @Transactional(propagation = Propagation.MANDATORY)
    public StoredObject storeSanitized(UUID storeId, BucketClass bucket, byte[] bytes, String contentType, Integer width, Integer height,
                                       String ownerType, UUID ownerId) {
        UUID id = ids.newId();
        String random = HexFormat.of().formatHex(SecureTokens.randomBytes(32));
        String key = bucket.name().toLowerCase(Locale.ROOT) + "/" + random.substring(0, 2) + "/" + random;
        put(key, bytes);
        jdbc.sql("""
                INSERT INTO stored_object (id, store_id, bucket_class, object_key, content_type, bytes, sha256, width, height,
                    owner_type, owner_id, status, scan_status)
                VALUES (:id, :store, :bucket, :key, :type, :bytes, :sha, :w, :h, :ot, :oid, 'PENDING', 'NOT_SCANNED')
                """).param("id", id).param("store", storeId).param("bucket", bucket.name()).param("key", key)
                .param("type", contentType).param("bytes", (long) bytes.length).param("sha", Digests.sha256(bytes))
                .param("w", width).param("h", height).param("ot", ownerType).param("oid", ownerId).update();
        return new StoredObject(id, storeId, bucket, key, contentType, bytes.length, width, height, ownerType, ownerId, "PENDING",
                "NOT_SCANNED");
    }

    /**
     * Writes the bytes and, if the surrounding transaction rolls back, removes them again (D-14 compensation). A database
     * transaction cannot make file storage atomic: if the process stops between the write and the rollback callback, the file
     * stays without any stored_object row. It is never served (every read goes through a row), but it uses space until removed.
     */
    private void put(String key, byte[] bytes) {
        storage.put(key, bytes);
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCompletion(int status) {
                    if (status != STATUS_COMMITTED) {
                        try {
                            storage.delete(key);
                        } catch (RuntimeException ignored) {
                            // Best effort; the key is never referenced by a committed row.
                        }
                    }
                }
            });
        }
    }

    public Optional<StoredObject> find(UUID id) {
        return jdbc.sql("""
                SELECT id, store_id, bucket_class, object_key, content_type, bytes, width, height, owner_type, owner_id, status, scan_status
                  FROM stored_object WHERE id = :id AND status <> 'DELETED'
                """).param("id", id)
                .query((rs, n) -> new StoredObject(rs.getObject("id", UUID.class), rs.getObject("store_id", UUID.class),
                        BucketClass.valueOf(rs.getString("bucket_class")), rs.getString("object_key"), rs.getString("content_type"),
                        rs.getLong("bytes"), (Integer) rs.getObject("width"), (Integer) rs.getObject("height"),
                        rs.getString("owner_type"), rs.getObject("owner_id", UUID.class), rs.getString("status"),
                        rs.getString("scan_status")))
                .optional();
    }

    public void attach(UUID id) {
        jdbc.sql("UPDATE stored_object SET status = 'ATTACHED' WHERE id = :id AND status = 'PENDING'").param("id", id).update();
    }

    /** Marks an object deleted and removes only its own bytes (never other keys). */
    public void delete(UUID id) {
        find(id).ifPresent(o -> {
            jdbc.sql("UPDATE stored_object SET status = 'DELETED' WHERE id = :id").param("id", id).update();
            storage.delete(o.objectKey());
        });
    }

    public byte[] read(StoredObject object) {
        try (var in = storage.open(object.objectKey())) {
            return in.readAllBytes();
        } catch (java.io.IOException e) {
            throw new java.io.UncheckedIOException(e);
        }
    }
}
