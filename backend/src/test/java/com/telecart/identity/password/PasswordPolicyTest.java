package com.telecart.identity.password;

import com.telecart.identity.IdentityTestProperties;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** NIST SP 800-63B rev. 4 / OWASP password rules (AC: length 15, max >= 64, no composition rules, blocklist). */
class PasswordPolicyTest {

    private final PasswordPolicy policy = new PasswordPolicy(IdentityTestProperties.defaults());

    @Test
    void requiresFifteenCharactersCountedAsCodePoints() {
        assertThat(policy.check("abcdefghijklmn", "seller")).contains(PasswordPolicy.Violation.TOO_SHORT);
        assertThat(policy.check("plain lowercase words", "seller")).isEmpty();
        // 15 Khmer code points (some are combining marks) are accepted: no composition rules, Unicode allowed
        assertThat(policy.check("ខ្ញុំស្រលាញ់កម្ពុជា", "seller")).isEmpty();
        // emoji are one code point each even though they are two UTF-16 units
        assertThat(policy.check("😀😁😂🤣😃😄😅😆😉😊😋😎😍😘🥰", "seller")).isEmpty();
    }

    @Test
    void allowsAtLeastSixtyFourCharactersAndRejectsOverTheMaximumWithoutTruncation() {
        assertThat(policy.maxLength()).isGreaterThanOrEqualTo(64);
        assertThat(policy.check("x7".repeat(32) + " passphrase", "seller")).isEmpty();
        assertThat(policy.check("long passphrase ".repeat(9), "seller")).contains(PasswordPolicy.Violation.TOO_LONG);
        assertThat(policy.withinInputBound("a".repeat(100_000))).isFalse();
    }

    @Test
    void rejectsCommonPasswordsContextWordsAndRepetition() {
        assertThat(policy.blocklistSize()).isGreaterThan(10_000);
        assertThat(policy.check("1q2w3e4r5t6y7u8i", "seller")).contains(PasswordPolicy.Violation.COMMON_PASSWORD);
        assertThat(policy.check("my-seller.shop-name-2026", "seller.shop")).contains(PasswordPolicy.Violation.CONTAINS_USERNAME);
        assertThat(policy.check("my telecart password!", "someone")).contains(PasswordPolicy.Violation.CONTAINS_SERVICE_NAME);
        assertThat(policy.check("zqzqzqzqzqzqzqzqzq", "someone")).contains(PasswordPolicy.Violation.REPETITIVE);
    }

    @Test
    void imposesNoCompositionRules() {
        assertThat(policy.check("correct horse battery staple", "seller")).isEmpty();
        assertThat(policy.check("ALLUPPERCASEWORDSONLY", "seller")).isEmpty();
    }
}
