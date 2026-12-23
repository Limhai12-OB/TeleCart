/**
 * Variant generation (IM3, FR-CAT-003, FR-CAT-006; shared by the seller website and the Seller Mini App since PROMPT-014C): the combinations of attribute values that do not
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
  const parts = values.map((v) => clean(v.en ?? v.km ?? ''));
  // Khmer-only values have no letters for a code: without them, two options would share one.
  if (parts.some((p) => !p)) return undefined;
  return [head, ...parts].join('-').slice(0, 64).replace(/-+$/, '');
}

const KHMER = /[\u1780-\u17FF]/;

/**
 * "S, M , L" → three values (duplicates ignored, empty parts dropped). A value that is already
 * `known` keeps its text in the other language; a new one is stored in the language it is written in.
 */
export function parseValues(input: string, known: Text[] = []): Text[] {
  const seen = new Set<string>();
  const out: Text[] = [];
  for (const part of input.split(',')) {
    const text = part.trim();
    if (!text) continue;
    const same = (other?: string) => other?.trim().toLowerCase() === text.toLowerCase();
    const match = known.find((k) => same(k.en) || same(k.km));
    const language = match ? (same(match.en) ? 'en' : 'km') : KHMER.test(text) ? 'km' : 'en';
    const value: Text = { ...match, [language]: text };
    if (seen.has(valueKey(value))) continue;
    seen.add(valueKey(value));
    out.push(value);
  }
  return out;
}
