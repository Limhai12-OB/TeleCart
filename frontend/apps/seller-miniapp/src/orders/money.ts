/**
 * PROMPT-016B: exact decimal arithmetic for the delivery quote preview. Amounts are decimal strings
 * (USD up to 2 decimals, KHR whole riel; RD-C05); no binary floating point is used, so
 * "0.10 + 0.20" is "0.30". The server computes the real total and is authoritative.
 */
export type Currency = 'USD' | 'KHR';

const SCALE: Record<Currency, number> = { USD: 2, KHR: 0 };

/** Accepted delivery fee input: USD "1", "1.5", "1.50"; KHR "5000" (no separators, no sign). */
const FEE_PATTERN: Record<Currency, RegExp> = {
  USD: /^\d{1,7}(\.\d{1,2})?$/,
  KHR: /^\d{1,10}$/,
};

/** null when the text is not a valid fee in this currency; otherwise the normalized amount ("1.50"). */
export function parseFee(text: string, currency: Currency): string | null {
  const value = text.trim();
  if (!FEE_PATTERN[currency].test(value)) return null;
  return fromUnits(toUnits(value, currency), currency);
}

function toUnits(amount: string, currency: Currency): bigint {
  const scale = SCALE[currency];
  const [whole = '0', raw = ''] = amount.split('.');
  // "5000.00" riel is 5000; a non-zero digit beyond the currency's decimals is not a valid amount.
  const fraction = raw.length > scale && /^0*$/.test(raw.slice(scale)) ? raw.slice(0, scale) : raw;
  if (fraction.length > scale) throw new Error('too many decimals');
  return BigInt((whole || '0') + fraction.padEnd(scale, '0'));
}

function fromUnits(units: bigint, currency: Currency): string {
  const scale = SCALE[currency];
  if (scale === 0) return units.toString();
  const text = units.toString().padStart(scale + 1, '0');
  return `${text.slice(0, -scale)}.${text.slice(-scale)}`;
}

/** a + b for two amounts of the same currency, exactly. */
export function addAmounts(a: string, b: string, currency: Currency): string {
  return fromUnits(toUnits(a, currency) + toUnits(b, currency), currency);
}

/** The highest quote version: 1 is the first quote, 2 and 3 are revisions (RD-Q01). */
export const MAX_QUOTE_VERSION = 3;

/**
 * PROMPT-016C: an amount the seller received (verification, mismatch, late payment, cash). Same
 * rules as a fee but up to 10 whole digits (the contract's amount pattern). null when invalid.
 */
const AMOUNT_PATTERN: Record<Currency, RegExp> = {
  USD: /^\d{1,10}(\.\d{1,2})?$/,
  KHR: /^\d{1,10}$/,
};

export function parseAmount(text: string, currency: Currency): string | null {
  const value = text.trim();
  if (!AMOUNT_PATTERN[currency].test(value)) return null;
  return fromUnits(toUnits(value, currency), currency);
}

/** True when two amounts of one currency are exactly equal ("5.1" and "5.10" are). */
export function sameAmount(a: string, b: string, currency: Currency): boolean {
  try {
    return toUnits(a, currency) === toUnits(b, currency);
  } catch {
    return false;
  }
}

/** -1, 0 or 1 as a is below, equal to or above b (same currency, exact). PROMPT-017.1 corrections. */
export function compareAmounts(a: string, b: string, currency: Currency): -1 | 0 | 1 {
  const x = toUnits(a, currency);
  const y = toUnits(b, currency);
  return x < y ? -1 : x > y ? 1 : 0;
}

/** True when the amount is exactly zero ("0", "0.00"); false for anything else or an invalid amount. */
export function isZeroAmount(amount: string, currency: Currency): boolean {
  try {
    return toUnits(amount, currency) === 0n;
  } catch {
    return false;
  }
}

/** |a − b| for two amounts of one currency, exactly. */
export function amountDistance(a: string, b: string, currency: Currency): string {
  const d = toUnits(a, currency) - toUnits(b, currency);
  return fromUnits(d < 0n ? -d : d, currency);
}
