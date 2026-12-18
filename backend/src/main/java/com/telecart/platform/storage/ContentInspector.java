package com.telecart.platform.storage;

import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.FieldValidationException;
import org.springframework.http.HttpStatus;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;

/**
 * Detects the real content type from bytes (client MIME types are ignored) and sanitizes images
 * by decoding and re-encoding them, which drops metadata and any embedded active content.
 * Dimensions are checked from the header before the full decode (decompression-bomb guard).
 */
public final class ContentInspector {

    public record Inspected(String contentType, byte[] bytes, Integer width, Integer height) {
    }

    private ContentInspector() {
    }

    public static Inspected inspect(byte[] data, UploadPolicy policy, String field) {
        if (data == null || data.length == 0) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "Choose a file to upload.");
        }
        if (data.length > policy.maxBytes()) {
            throw new BusinessRuleViolation(HttpStatus.PAYLOAD_TOO_LARGE, "PAYLOAD_TOO_LARGE",
                    "The file is larger than " + (policy.maxBytes() / (1024 * 1024)) + " MB.");
        }
        String type = sniff(data);
        if (type == null || !policy.allowedTypes().contains(type)) {
            throw new BusinessRuleViolation(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "UNSUPPORTED_MEDIA_TYPE",
                    "This file type is not accepted. Use " + String.join(", ", policy.allowedTypes().stream()
                            .map(t -> t.substring(t.indexOf('/') + 1).toUpperCase(java.util.Locale.ROOT)).sorted().toList()) + ".");
        }
        if (UploadPolicy.PDF.equals(type)) {
            String tail = new String(data, Math.max(0, data.length - 1024), Math.min(1024, data.length), StandardCharsets.ISO_8859_1);
            if (!tail.contains("%%EOF")) {
                throw new FieldValidationException(field, "VALIDATION_FAILED", "The PDF file is damaged or incomplete.");
            }
            return new Inspected(type, data, null, null);
        }
        return reencode(data, type, policy, field);
    }

    static String sniff(byte[] d) {
        if (d.length >= 3 && (d[0] & 0xFF) == 0xFF && (d[1] & 0xFF) == 0xD8 && (d[2] & 0xFF) == 0xFF) {
            return UploadPolicy.JPEG;
        }
        if (d.length >= 8 && (d[0] & 0xFF) == 0x89 && d[1] == 'P' && d[2] == 'N' && d[3] == 'G' && d[4] == 0x0D && d[5] == 0x0A
                && d[6] == 0x1A && d[7] == 0x0A) {
            return UploadPolicy.PNG;
        }
        if (d.length >= 5 && d[0] == '%' && d[1] == 'P' && d[2] == 'D' && d[3] == 'F' && d[4] == '-') {
            return UploadPolicy.PDF;
        }
        return null;
    }

    private static Inspected reencode(byte[] data, String type, UploadPolicy policy, String field) {
        try (ImageInputStream in = ImageIO.createImageInputStream(new ByteArrayInputStream(data))) {
            Iterator<ImageReader> readers = ImageIO.getImageReaders(in);
            if (!readers.hasNext()) {
                throw corrupt(field);
            }
            ImageReader reader = readers.next();
            try {
                reader.setInput(in, true, true);
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                if (width <= 0 || height <= 0 || width > policy.maxDimension() || height > policy.maxDimension()) {
                    throw new FieldValidationException(field, "VALIDATION_FAILED",
                            "The image must be at most " + policy.maxDimension() + " pixels on each side.");
                }
                BufferedImage image = reader.read(0);
                boolean png = UploadPolicy.PNG.equals(type);
                BufferedImage target = image;
                if (!png && image.getColorModel().hasAlpha()) {
                    target = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
                    target.getGraphics().drawImage(image, 0, 0, null);
                }
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                if (!ImageIO.write(target, png ? "png" : "jpg", out)) {
                    throw corrupt(field);
                }
                return new Inspected(type, out.toByteArray(), width, height);
            } finally {
                reader.dispose();
            }
        } catch (IOException | RuntimeException e) {
            if (e instanceof FieldValidationException f) {
                throw f;
            }
            throw corrupt(field);
        }
    }

    private static FieldValidationException corrupt(String field) {
        return new FieldValidationException(field, "VALIDATION_FAILED", "The image could not be read.");
    }
}
