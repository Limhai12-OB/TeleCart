/**
 * Variant generation (IM3, FR-CAT-003, FR-CAT-006): the combinations of attribute values that do not
 * exist yet, in attribute order. Existing variants (and their stock) are never touched; the server
 * rechecks uniqueness and the variant limit.
 */
export type Text = { km?: string; en?: string };
export interface Attribute {
  name: Text;
  values: Text[];
}

export const VARIANT_LIMIT = 100;

/** Comparison key of a value: English when present, otherwise Khmer, trimmed and lower-cased. */
export function valueKey(value: Text): string {
  return (value.en?.trim() || value.km?.trim() || '').toLowerCase();
}

export function combinationKey(values: Text[]): string {
  return values.map(valueKey).join('|');
}

export function combinations(attributes: Attribute[]): Text[][] {
  if (attributes.length === 0 || attributes.some((a) => a.values.length === 0)) return [];
  return attributes.reduce<Text[][]>(
    (acc, attribute) => acc.flatMap((combo) => attribute.values.map((v) => [...combo, v])),
    [[]],
  );
}

export function missingCombinations(attributes: Attribute[], existing: Text[][]): Text[][] {
  const taken = new Set(existing.map(combinationKey));
  return combinations(attributes).filter((c) => !taken.has(combinationKey(c)));
}

/** PREFIX-VALUE-VALUE in the server's SKU alphabet, or undefined for an automatic code. */
export function skuFor(prefix: string, values: Text[]): string | undefined {
  const clean = (s: string) =>
    s
      .normalize('NFKD')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  const head = clean(prefix);
  if (!head) return undefined;
  const parts = values.map((v) => clean(v.en ?? v.km ?? '')).filter(Boolean);
  return [head, ...parts].join('-').slice(0, 64).replace(/-+$/, '');
}

/** "S, M , L" → three values (duplicates ignored, empty parts dropped). */
export function parseValues(input: string): Text[] {
  const seen = new Set<string>();
  const out: Text[] = [];
  for (const part of input.split(',')) {
    const en = part.trim();
    if (!en || seen.has(en.toLowerCase())) continue;
    seen.add(en.toLowerCase());
    out.push({ en });
  }
  return out;
}
