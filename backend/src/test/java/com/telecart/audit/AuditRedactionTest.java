package com.telecart.audit;

import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class AuditRedactionTest {

    @Test
    void sensitiveKeysAreRedactedAndOthersKept() {
        Map<String, Object> redacted = AuditRecorder.redact(Map.of(
                "password", "p", "resetToken", "t", "bank_account_number", "1", "initData", "x",
                "paymentEvidenceUrl", "u", "reasonCode", "OUT_OF_STOCK", "quantity", 3));
        assertThat(redacted).containsEntry("reasonCode", "OUT_OF_STOCK").containsEntry("quantity", 3);
        assertThat(redacted).containsEntry("password", AuditRecorder.REDACTED)
                .containsEntry("resetToken", AuditRecorder.REDACTED)
                .containsEntry("bank_account_number", AuditRecorder.REDACTED)
                .containsEntry("initData", AuditRecorder.REDACTED)
                .containsEntry("paymentEvidenceUrl", AuditRecorder.REDACTED);
    }
}
