import css from './tokens.css?raw';

/**
 * Contrast of the implemented tokens (checkpoint B-1, DD-10, PDV2-011 §2.4): text at least 4.5:1,
 * control boundaries and focus indicators at least 3:1, in both themes. Values come from tokens.css.
 */
type Tokens = Record<string, string>;

function block(selector: string): Tokens {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`No ${selector} block in tokens.css`);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  const tokens: Tokens = {};
  for (const [, name, value] of body.matchAll(/(--tc-[\w-]+|color-scheme):\s*([^;]+);/g)) {
    if (name && value) tokens[name] = value.trim();
  }
  return tokens;
}

const light = block(':root');
const darkSystem = block(":root:not([data-theme='light'])");
const darkChosen = block(":root[data-theme='dark']");
const themes: Record<string, Tokens> = { light, dark: { ...light, ...darkChosen } };

function hex(theme: Tokens, name: string): string {
  const value = theme[`--tc-${name}`];
  const alias = value?.match(/^var\(--tc-([\w-]+)\)$/)?.[1];
  if (alias) return hex(theme, alias);
  if (!value || !/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`--tc-${name} is not a hex colour: ${value}`);
  return value;
}

function luminance(color: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5]
    .map((i) => parseInt(color.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: string, b: string): number {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const TEXT: ReadonlyArray<readonly [string, string]> = [
  ['color-text', 'color-bg'],
  ['color-text', 'color-surface'],
  ['color-text', 'color-raised'],
  ['color-text', 'color-surface-muted'],
  ['color-text-muted', 'color-bg'],
  ['color-text-muted', 'color-surface'],
  ['color-text-muted', 'color-raised'],
  ['color-text-muted', 'color-surface-muted'],
  ['color-text-subtle', 'color-bg'],
  ['color-text-subtle', 'color-surface'],
  ['color-link', 'color-bg'],
  ['color-link', 'color-surface'],
  ['color-link', 'color-raised'],
  ['color-link', 'color-primary-subtle'],
  ['color-on-primary', 'color-primary'],
  ['color-on-primary', 'color-primary-hover'],
  ['color-on-primary', 'color-primary-active'],
  ['color-on-danger', 'color-danger'],
  ['color-on-selected', 'color-selected'],
  ['color-success', 'color-success-bg'],
  ['color-warning', 'color-warning-bg'],
  ['color-danger', 'color-danger-bg'],
  ['color-info', 'color-info-bg'],
  ['color-danger', 'color-bg'],
  ['color-danger', 'color-surface'],
  ['color-success', 'color-surface'],
  // Stricter than the specification's #6E6E77 (4.08:1); disabled text is exempt from WCAG.
  ['color-disabled-text', 'color-disabled-bg'],
];

const NON_TEXT: ReadonlyArray<readonly [string, string]> = [
  ['color-control-border', 'color-bg'],
  ['color-control-border', 'color-surface'],
  ['color-control-border', 'color-surface-muted'],
  ['color-border-strong', 'color-surface'],
  ['color-focus', 'color-bg'],
  ['color-focus', 'color-surface'],
  ['color-focus', 'color-raised'],
  ['color-focus', 'color-surface-muted'],
  ['color-danger', 'color-surface'],
];

describe.each(['light', 'dark'])('token contrast, %s theme', (name) => {
  const theme = themes[name] ?? {};

  it.each(TEXT)('text %s on %s is at least 4.5:1', (foreground, background) => {
    expect(ratio(hex(theme, foreground), hex(theme, background))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(NON_TEXT)('control or focus %s on %s is at least 3:1', (foreground, background) => {
    expect(ratio(hex(theme, foreground), hex(theme, background))).toBeGreaterThanOrEqual(3);
  });
});

describe('token palette', () => {
  it('reproduces the approved reference ratios', () => {
    expect(ratio('#ffffff', '#1e5aa8')).toBeCloseTo(6.81, 1);
    expect(ratio(hex(light, 'color-control-border'), hex(light, 'color-bg'))).toBeCloseTo(3.33, 1);
    expect(ratio(hex(light, 'color-focus'), hex(light, 'color-bg'))).toBeCloseTo(6.29, 1);
  });

  it('has identical dark values for the system setting and the chosen theme', () => {
    expect(Object.keys(darkChosen).length).toBeGreaterThan(25);
    expect(darkSystem).toEqual(darkChosen);
  });

  it('overrides every light colour in dark, except documented aliases and shared values', () => {
    const missing = Object.keys(light).filter((k) => k.startsWith('--tc-color-') && !(k in darkChosen));
    expect(missing).toEqual(['--tc-color-border-strong', '--tc-color-on-primary']);
  });

  it('keeps white text readable across the sign-in panel gradient', () => {
    const stops = light['--tc-brand-gradient-deep']?.match(/#[0-9a-f]{6}/gi) ?? [];
    expect(stops).toHaveLength(2);
    for (const stop of stops) expect(ratio('#ffffff', stop)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('riel sign (PROMPT-013.2 B1)', () => {
  const faces = [...css.matchAll(/@font-face \{([^}]*)\}/g)].map((m) => m[1] ?? '');
  const riel = faces.filter((f) => f.includes("font-family: 'TeleCart Riel'"));

  it('is enlarged in every bundled weight, and nothing else is', () => {
    expect(riel.map((f) => f.match(/font-weight: (\d+)/)?.[1])).toEqual(['400', '600', '700']);
    for (const face of riel) {
      expect(face).toContain('unicode-range: U+17DB;');
      expect(face).toContain('size-adjust: 150%;');
    }
    expect(faces).toHaveLength(riel.length);
  });

  it('uses lighter files, because the enlarged strokes would look bold and close up', () => {
    const files = riel.map((f) => f.match(/noto-sans-khmer-khmer-(\d+)-normal\.woff2/)?.[1]);
    expect(files).toEqual(['300', '300', '400']);
  });

  it('is used before Noto Sans Khmer, which also has the small sign', () => {
    const order = light['--tc-font-sans']?.split(',').map((f) => f.trim());
    expect(order?.slice(0, 3)).toEqual(["'Inter Variable'", "'TeleCart Riel'", "'Noto Sans Khmer'"]);
  });
});
