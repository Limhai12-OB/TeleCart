package com.telecart.identity.password;

import com.telecart.identity.IdentityTestProperties;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class PasswordHasherTest {

    private final PasswordHasher hasher = new PasswordHasher(IdentityTestProperties.defaults());

    @Test
    void producesSaltedArgon2idHashesWithTheConfiguredParameters() {
        String a = hasher.hash("correct horse battery staple");
        String b = hasher.hash("correct horse battery staple");
        assertThat(a).startsWith("$argon2id$v=19$m=19456,t=2,p=1$").doesNotContain("correct horse");
        assertThat(a).isNotEqualTo(b);
        assertThat(hasher.matches("correct horse battery staple", a)).isTrue();
        assertThat(hasher.matches("correct horse battery stapler", a)).isFalse();
        assertThat(hasher.matchesNothing("anything at all here")).isFalse();
        assertThat(hasher.needsRehash(a)).isFalse();
    }
}
