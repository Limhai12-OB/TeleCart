import { combinations, missingCombinations, parseValues, skuFor, VARIANT_LIMIT } from './variants';
import { compact, moneyText, validAmount } from './format';

describe('variant generation (IM3)', () => {
  const size = { name: { en: 'Size' }, values: [{ en: 'S' }, { en: 'M' }] };
  const color = { name: { en: 'Color' }, values: [{ en: 'Black' }, { en: 'White' }] };

  it('builds every combination in attribute order', () => {
    expect(combinations([size, color]).map((c) => c.map((v) => v.en).join('/'))).toEqual([
      'S/Black',
      'S/White',
      'M/Black',
      'M/White',
    ]);
    expect(combinations([])).toEqual([]);
    expect(combinations([{ name: { en: 'Empty' }, values: [] }])).toEqual([]);
  });

  it('never proposes an existing combination (case-insensitive), so existing SKUs and stock are kept', () => {
    const missing = missingCombinations([size, color], [[{ en: 's' }, { en: 'BLACK' }]]);
    expect(missing).toHaveLength(3);
    expect(missing.map((c) => c.map((v) => v.en).join('/'))).not.toContain('S/Black');
  });

  it('builds readable SKU codes in the server alphabet or leaves them automatic', () => {
    expect(skuFor('tee', [{ en: 'M' }, { en: 'Dark blue' }])).toBe('TEE-M-DARK-BLUE');
    expect(skuFor('', [{ en: 'M' }])).toBeUndefined();
    expect(skuFor('x'.repeat(80), [{ en: 'M' }])?.length).toBeLessThanOrEqual(64);
    expect(VARIANT_LIMIT).toBe(100);
  });

  it('parses comma-separated values without duplicates or blanks', () => {
    expect(parseValues(' S, M ,, s ,L')).toEqual([{ en: 'S' }, { en: 'M' }, { en: 'L' }]);
  });

  it('keeps both languages of a known value and stores a new one in its own (FR-CAT-004)', () => {
    const known = [{ km: 'ក្រហម', en: 'Red' }, { km: 'ខៀវ' }];
    expect(parseValues('red, ខៀវ, ស, Green', known)).toEqual([
      { km: 'ក្រហម', en: 'red' },
      { km: 'ខៀវ' },
      { km: 'ស' },
      { en: 'Green' },
    ]);
  });

  it('leaves codes automatic when a value has no letters for one', () => {
    expect(skuFor('TEE', [{ km: 'ក្រហម' }])).toBeUndefined();
  });
});

describe('prices (FR-PRICE-001, -003)', () => {
  it('accepts exactly the server precision and never rounds', () => {
    expect(validAmount('12.50', 'USD')).toBe(true);
    expect(validAmount('12.505', 'USD')).toBe(false);
    expect(validAmount('-1', 'USD')).toBe(false);
    expect(validAmount('4000', 'KHR')).toBe(true);
    expect(validAmount('4000.5', 'KHR')).toBe(false);
    expect(validAmount('1', 'EUR')).toBe(false);
  });

  it('formats exact amount strings for display', () => {
    expect(moneyText({ amount: '1234567.50', currency: 'USD' })).toBe('$1,234,567.50');
    expect(moneyText({ amount: '4000', currency: 'KHR' })).toBe('៛4,000');
    expect(moneyText(undefined)).toBe('—');
  });

  it('sends only languages with content', () => {
    expect(compact({ km: ' ', en: 'Tea ' })).toEqual({ en: 'Tea' });
    expect(compact({})).toBeUndefined();
  });
});
