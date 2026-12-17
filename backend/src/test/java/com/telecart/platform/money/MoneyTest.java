package com.telecart.platform.money;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class MoneyTest {

    @Test
    void usdIsNormalizedToTwoDecimals() {
        assertThat(Money.of("12.5", Currency.USD).toApiString()).isEqualTo("12.50");
        assertThat(Money.of("12", Currency.USD).amount().scale()).isEqualTo(2);
    }

    @Test
    void khrUsesWholeRiel() {
        assertThat(Money.of("12000", Currency.KHR).toApiString()).isEqualTo("12000");
        assertThat(Money.of("12000.00", Currency.KHR).toApiString()).isEqualTo("12000");
        assertThatThrownBy(() -> Money.of("12000.5", Currency.KHR)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void excessPrecisionIsRejectedNotRounded() {
        assertThatThrownBy(() -> Money.of("0.005", Currency.USD)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void arithmeticIsExact() {
        Money tenCents = Money.of("0.10", Currency.USD);
        Money sum = Money.zero(Currency.USD);
        for (int i = 0; i < 10; i++) {
            sum = sum.add(tenCents);
        }
        assertThat(sum).isEqualTo(Money.of("1.00", Currency.USD));
        assertThat(Money.of("19.99", Currency.USD).multiply(3)).isEqualTo(Money.of("59.97", Currency.USD));
        assertThat(Money.of("1.00", Currency.USD).subtract(Money.of("1.01", Currency.USD)).isNegative()).isTrue();
        assertThat(new Money(new BigDecimal("1.10"), Currency.USD)).isEqualTo(Money.of("1.1", Currency.USD));
    }

    @Test
    void currenciesAreNeverMixedOrConverted() {
        assertThatThrownBy(() -> Money.of("1", Currency.USD).add(Money.of("4000", Currency.KHR)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Money.of("1", Currency.USD).compareTo(Money.of("1", Currency.KHR)))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
