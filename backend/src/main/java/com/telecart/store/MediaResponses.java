package com.telecart.store;

import com.telecart.platform.storage.StoredObjects;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

import java.time.Duration;

/**
 * Response headers for stored files: sniffing disabled, scripts sandboxed, private files never
 * cached by shared caches. PDFs and evidence are always downloads, never rendered inline.
 */
final class MediaResponses {

    private MediaResponses() {
    }

    static ResponseEntity<byte[]> privateFile(StoredObjects.StoredObject o, byte[] bytes) {
        boolean image = o.contentType().startsWith("image/") && o.bucket() != com.telecart.platform.storage.BucketClass.EVIDENCE;
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(o.contentType()))
                .cacheControl(CacheControl.noStore().cachePrivate())
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", "default-src 'none'; sandbox")
                .header("Content-Disposition", (image ? ContentDisposition.inline() : ContentDisposition.attachment())
                        .filename(o.id() + extension(o.contentType())).build().toString())
                .body(bytes);
    }

    static ResponseEntity<byte[]> publicImage(StoredObjects.StoredObject o, byte[] bytes) {
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(o.contentType()))
                .cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePublic())
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", "default-src 'none'; sandbox")
                .header("Content-Disposition", ContentDisposition.inline().filename(o.id() + extension(o.contentType())).build().toString())
                .body(bytes);
    }

    static String extension(String type) {
        return switch (type) {
            case "image/jpeg" -> ".jpg";
            case "image/png" -> ".png";
            case "application/pdf" -> ".pdf";
            default -> ".bin";
        };
    }
}
