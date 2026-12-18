package com.telecart.platform.storage;

import com.telecart.platform.web.BusinessRuleViolation;
import com.telecart.platform.web.FieldValidationException;
import org.junit.jupiter.api.Test;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageTypeSpecifier;
import javax.imageio.ImageWriter;
import javax.imageio.metadata.IIOMetadata;
import javax.imageio.metadata.IIOMetadataNode;
import javax.imageio.stream.ImageOutputStream;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.zip.CRC32;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** FR-CAT-012: renditions are re-encoded (metadata removed), bounded and refused when unsafe. */
class ImageProcessorTest {

    private static byte[] pngWithText(int w, int h, String keyword, String value) throws Exception {
        BufferedImage image = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        ImageWriter writer = ImageIO.getImageWritersByFormatName("png").next();
        IIOMetadata metadata = writer.getDefaultImageMetadata(ImageTypeSpecifier.createFromRenderedImage(image), null);
        IIOMetadataNode text = new IIOMetadataNode("tEXt");
        IIOMetadataNode entry = new IIOMetadataNode("tEXtEntry");
        entry.setAttribute("keyword", keyword);
        entry.setAttribute("value", value);
        text.appendChild(entry);
        IIOMetadataNode root = new IIOMetadataNode("javax_imageio_png_1.0");
        root.appendChild(text);
        metadata.mergeTree("javax_imageio_png_1.0", root);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (ImageOutputStream stream = ImageIO.createImageOutputStream(out)) {
            writer.setOutput(stream);
            writer.write(new IIOImage(image, null, metadata));
        }
        return out.toByteArray();
    }

    @Test
    void renditionsDropMetadataAndAreBoundedTo1600And400Pixels() throws Exception {
        byte[] source = pngWithText(3200, 1600, "GPS", "11.5564N 104.9282E synthetic");
        assertThat(new String(source, StandardCharsets.ISO_8859_1)).contains("synthetic");
        ImageProcessor.Renditions r = ImageProcessor.process(source, UploadPolicy.PRODUCT_IMAGE, "file");
        for (ImageProcessor.Rendition rendition : new ImageProcessor.Rendition[]{r.original(), r.display(), r.thumbnail()}) {
            assertThat(new String(rendition.bytes(), StandardCharsets.ISO_8859_1)).doesNotContain("synthetic").doesNotContain("tEXt");
            assertThat(ImageIO.read(new ByteArrayInputStream(rendition.bytes()))).isNotNull();
        }
        assertThat(r.original().width()).isEqualTo(3200);
        assertThat(r.display().width()).isEqualTo(1600);
        assertThat(r.display().height()).isEqualTo(800);
        assertThat(r.thumbnail().width()).isEqualTo(400);
        assertThat(r.display().contentType()).isEqualTo("image/png");
    }

    @Test
    void smallImagesAreNotUpscaled() throws Exception {
        ImageProcessor.Renditions r = ImageProcessor.process(pngWithText(300, 200, "a", "b"), UploadPolicy.PRODUCT_IMAGE, "file");
        assertThat(r.display().width()).isEqualTo(300);
        assertThat(r.thumbnail().width()).isEqualTo(300);
    }

    @Test
    void unsafeOrUnsupportedInputIsRefused() throws Exception {
        assertThatThrownBy(() -> ImageProcessor.process(new byte[0], UploadPolicy.PRODUCT_IMAGE, "file"))
                .isInstanceOf(FieldValidationException.class);
        assertThatThrownBy(() -> ImageProcessor.process("%PDF-1.4 synthetic".getBytes(StandardCharsets.US_ASCII), UploadPolicy.PRODUCT_IMAGE,
                "file")).isInstanceOf(BusinessRuleViolation.class).hasMessageContaining("JPEG or PNG");
        byte[] truncated = java.util.Arrays.copyOf(pngWithText(50, 50, "a", "b"), 40);
        assertThatThrownBy(() -> ImageProcessor.process(truncated, UploadPolicy.PRODUCT_IMAGE, "file"))
                .isInstanceOf(FieldValidationException.class);
        assertThatThrownBy(() -> ImageProcessor.process(new byte[(int) UploadPolicy.PRODUCT_IMAGE.maxBytes() + 1], UploadPolicy.PRODUCT_IMAGE,
                "file")).isInstanceOf(BusinessRuleViolation.class).hasMessageContaining("10 MB");
    }

    @Test
    void declaredDimensionsBeyondTheLimitAreRefusedBeforeDecoding() {
        // A tiny PNG whose header claims 60000 x 60000 pixels (decompression bomb shape).
        byte[] png = forgedPngHeader(60_000, 60_000);
        assertThatThrownBy(() -> ImageProcessor.process(png, UploadPolicy.PRODUCT_IMAGE, "file"))
                .isInstanceOf(FieldValidationException.class).hasMessageContaining("8000 pixels");
    }

    private static byte[] forgedPngHeader(int width, int height) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.writeBytes(new byte[]{(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A});
        byte[] ihdr = java.nio.ByteBuffer.allocate(17).put("IHDR".getBytes(StandardCharsets.US_ASCII)).putInt(width).putInt(height)
                .put((byte) 8).put((byte) 2).put((byte) 0).put((byte) 0).put((byte) 0).array();
        out.writeBytes(java.nio.ByteBuffer.allocate(4).putInt(13).array());
        out.writeBytes(ihdr);
        CRC32 crc = new CRC32();
        crc.update(ihdr);
        out.writeBytes(java.nio.ByteBuffer.allocate(4).putInt((int) crc.getValue()).array());
        return out.toByteArray();
    }
}
