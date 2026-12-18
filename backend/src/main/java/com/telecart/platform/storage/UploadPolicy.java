package com.telecart.platform.storage;

import java.util.Set;

/** Per-purpose upload rules (RD-J03, FR-STORE-005, FR-PAY-002). */
public record UploadPolicy(String purpose, long maxBytes, Set<String> allowedTypes, int maxDimension) {

    public static final String JPEG = "image/jpeg";
    public static final String PNG = "image/png";
    public static final String PDF = "application/pdf";

    /** Store logo and banner: JPEG/PNG up to 5 MB (FR-STORE-005; WebP not decodable yet). */
    public static final UploadPolicy BRANDING = new UploadPolicy("branding", 5L * 1024 * 1024, Set.of(JPEG, PNG), 4096);
    /** KHQR code image shown to customers after verification. */
    public static final UploadPolicy KHQR = new UploadPolicy("khqr", 5L * 1024 * 1024, Set.of(JPEG, PNG), 4096);
    /** Evidence: 10 MB (RD-J03); images are re-encoded, PDFs are stored as received (not scanned). */
    public static final UploadPolicy EVIDENCE = new UploadPolicy("evidence", 10L * 1024 * 1024, Set.of(JPEG, PNG, PDF), 8192);
}
