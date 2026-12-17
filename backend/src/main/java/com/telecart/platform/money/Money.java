package com.telecart.platform.money;

import java.math.BigDecimal;
import java.util.Objects;

/**
 * Exact monetary amount (ADR-009). The amount is normalized to the currency scale; values with
 * more precision than the currency allows are rejected rather than rounded, so no rounding rule
 * is applied implicitly (the FR-PRICE-007 rounding rule is still pending approval). Arithmetic is
 * only allowed between equal currencies; there is no conversion.
 */
public record Money(BigDecimal amount, Currency currency) implements Comparable<Money> {

    public Money {
        Objects.requireNonNull(amount, "amount");
        Objects.requireNonNull(currency, "currency");
        BigDecimal stripped = amount.stripTrailingZeros();
        if (Math.max(stripped.scale(), 0) > currency.scale()) {
            throw new IllegalArgumentException(
                    "Amount " + amount.toPlainString() + " exceeds the precision of " + currency);
        }
        amount = amount.setScale(currency.scale());
    }

    public static Money of(String amount, Currency currency) {
        return new Money(new BigDecimal(amount), currency);
    }

    public static Money zero(Currency currency) {
        return new Money(BigDecimal.ZERO, currency);
    }

    public Money add(Money other) {
        requireSameCurrency(other);
        return new Money(amount.add(other.amount), currency);
    }

    public Money subtract(Money other) {
        requireSameCurrency(other);
        return new Money(amount.subtract(other.amount), currency);
    }

    public Money multiply(int quantity) {
        return new Money(amount.multiply(BigDecimal.valueOf(quantity)), currency);
    }

    public boolean isNegative() {
        return amount.signum() < 0;
    }

    /** Decimal string used by the API (TD-014 §4), e.g. "12.50" or "12000". */
    public String toApiString() {
        return amount.toPlainString();
    }

    @Override
    public int compareTo(Money other) {
        requireSameCurrency(other);
        return amount.compareTo(other.amount);
    }

    private void requireSameCurrency(Money other) {
        if (other.currency != currency) {
            throw new IllegalArgumentException("Currency mismatch: " + currency + " vs " + other.currency);
        }
    }
}
