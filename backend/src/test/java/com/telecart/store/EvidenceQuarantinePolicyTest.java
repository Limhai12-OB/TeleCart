package com.telecart.store;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** C5: unscanned evidence is served only where data is synthetic; staging and production fail closed. */
class EvidenceQuarantinePolicyTest {

    @Test
    void onlySyntheticEnvironmentsServeUnscannedEvidence() {
        assertThat(PaymentReviewService.unscannedEvidenceAllowed("local")).isTrue();
        assertThat(PaymentReviewService.unscannedEvidenceAllowed("test")).isTrue();
        assertThat(PaymentReviewService.unscannedEvidenceAllowed("ci")).isTrue();
        assertThat(PaymentReviewService.unscannedEvidenceAllowed("staging")).isFalse();
        assertThat(PaymentReviewService.unscannedEvidenceAllowed("production")).isFalse();
    }
}
