package com.telecart.platform.storage;

import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.FieldValidationException;
import org.springframework.http.HttpStatus;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Iterator;

/**
 * Product image processing (FR-CAT-012): the type is sniffed from the bytes, dimensions are read
 * from the header before decoding (decompression-bomb guard), and every stored rendition is
 * re-encoded, which drops metadata. Renditions: sanitized original (private), display ≤ 1600 px
 * and thumbnail ≤ 400 px (public only while the product is visible).
 */
public final class ImageProcessor {

    public static final int DISPLAY_MAX = 1600;
    public static final int THUMBNAIL_MAX = 400;
    static final long MAX_PIXELS = 40_000_000L;

    public record Rendition(byte[] bytes, String contentType, int width, int height) {
    }

    public record Renditions(Rendition original, Rendition display, Rendition thumbnail) {
    }

    private ImageProcessor() {
    }

    public static Renditions process(byte[] data, UploadPolicy policy, String field) {
        if (data == null || data.length == 0) {
            throw new FieldValidationException(field, "VALIDATION_FAILED", "Choose an image to upload.");
        }
        if (data.length > policy.maxBytes()) {
            throw new BusinessRuleViolation(HttpStatus.PAYLOAD_TOO_LARGE, "PAYLOAD_TOO_LARGE",
                    "The image is larger than " + (policy.maxBytes() / (1024 * 1024)) + " MB.");
        }
        String type = ContentInspector.sniff(data);
        if (type == null || !policy.allowedTypes().contains(type) || UploadPolicy.PDF.equals(type)) {
            throw new BusinessRuleViolation(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "UNSUPPORTED_MEDIA_TYPE",
                    "This file type is not accepted. Use JPEG or PNG.");
        }
        BufferedImage image = decode(data, policy, field);
        boolean png = UploadPolicy.PNG.equals(type);
        return new Renditions(encode(image, png, Integer.MAX_VALUE, field), encode(image, png, DISPLAY_MAX, field),
                encode(image, png, THUMBNAIL_MAX, field));
    }

    private static BufferedImage decode(byte[] data, UploadPolicy policy, String field) {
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
                if (width <= 0 || height <= 0 || width > policy.maxDimension() || height > policy.maxDimension()
                        || (long) width * height > MAX_PIXELS) {
                    throw new FieldValidationException(field, "VALIDATION_FAILED",
                            "The image must be at most " + policy.maxDimension() + " pixels on each side.");
                }
                return reader.read(0);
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

    private static Rendition encode(BufferedImage source, boolean png, int maxSide, String field) {
        int w = source.getWidth();
        int h = source.getHeight();
        double scale = Math.min(1.0, (double) maxSide / Math.max(w, h));
        int tw = Math.max(1, (int) Math.round(w * scale));
        int th = Math.max(1, (int) Math.round(h * scale));
        boolean alpha = png && source.getColorModel().hasAlpha();
        BufferedImage target = new BufferedImage(tw, th, alpha ? BufferedImage.TYPE_INT_ARGB : BufferedImage.TYPE_INT_RGB);
        var g = target.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            if (!alpha) {
                g.setColor(java.awt.Color.WHITE);
                g.fillRect(0, 0, tw, th);
            }
            g.drawImage(source, 0, 0, tw, th, null);
        } finally {
            g.dispose();
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try {
            if (!ImageIO.write(target, png ? "png" : "jpg", out)) {
                throw corrupt(field);
            }
        } catch (IOException e) {
            throw corrupt(field);
        }
        return new Rendition(out.toByteArray(), png ? UploadPolicy.PNG : UploadPolicy.JPEG, tw, th);
    }

    private static FieldValidationException corrupt(String field) {
        return new FieldValidationException(field, "VALIDATION_FAILED", "The image could not be read.");
    }
}
