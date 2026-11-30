import { describe, expect, it } from 'vitest';
import { DARK_INK, UNIT_COLOR_NAMES, unitPalette } from './unitColors';
import { UNITS } from './units';


// Read the real tokens, so the test checks exactly what the app paints.
// (node:fs through a variable: the app's tsconfig has no Node types, and Vite turns `?raw` CSS into an empty module in tests)
const fsName = 'node:fs';
const fs: { readFileSync: (p: URL, enc: 'utf8') => string } = await import(/* @vite-ignore */ fsName);
const css = fs.readFileSync(new URL('../styles/tokens.css', import.meta.url), 'utf8');
const token = (name: string): string => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`));
  if (!m) throw new Error(`missing token --${name}`);
  return m[1].toLowerCase();
};

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** WCAG 2.x relative luminance and contrast ratio */
const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
/** CIE Lab (D65) and the CIE76 colour difference */
const lab = (hex: string) => {
  const [r, g, b] = rgb(hex).map(lin);
  const X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const Y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
};
const deltaE = (a: string, b: string) => {
  const [p, q] = [lab(a), lab(b)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};
const chroma = (hex: string) => Math.hypot(lab(hex)[1], lab(hex)[2]);

const pal = (c: string) => ({ base: token(`unit-${c}`), shadow: token(`unit-${c}-shadow`), light: token(`unit-${c}-light`), ink: token(`unit-${c}-ink`) });

describe('unit colours', () => {
  it('has 8 colours, each fully defined in tokens.css', () => {
    expect(UNIT_COLOR_NAMES.length).toBe(8);
    for (const c of UNIT_COLOR_NAMES) expect(() => pal(c)).not.toThrow();
  });

  it('text on every unit colour passes WCAG AA (4.5:1)', () => {
    for (const c of UNIT_COLOR_NAMES) {
      const p = pal(c);
      expect(contrast(p.ink, p.base), `${c} ink on base`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('dark-ink colours are exactly the ones white text would fail on', () => {
    for (const c of UNIT_COLOR_NAMES) {
      const p = pal(c);
      const dark = DARK_INK.has(c);
      expect(p.ink === '#ffffff', c).toBe(!dark);
      if (dark) expect(contrast('#ffffff', p.base), c).toBeLessThan(4.5);
    }
  });

  it('the coloured label on white (popover buttons) is readable', () => {
    for (const c of UNIT_COLOR_NAMES) {
      const p = pal(c);
      const label = DARK_INK.has(c) ? p.ink : p.base;
      expect(contrast(label, '#ffffff'), c).toBeGreaterThanOrEqual(4.5);
      expect(unitPalette(c).label).toBe(DARK_INK.has(c) ? `var(--unit-${c}-ink)` : `var(--unit-${c})`);
    }
  });

  it('node glyphs stay visible (3:1 for graphics)', () => {
    for (const c of UNIT_COLOR_NAMES) {
      const p = pal(c);
      // white glyphs on the deep colours' nodes
      if (!DARK_INK.has(c)) expect(contrast('#ffffff', p.base), c).toBeGreaterThanOrEqual(3);
      // bonus stops (stories, calls...) draw a shadow-coloured glyph on the light face
      expect(contrast(p.shadow, p.light), `${c} glyph on light`).toBeGreaterThanOrEqual(2.2);
    }
  });

  it('bases are bright and saturated, never muddy', () => {
    for (const c of UNIT_COLOR_NAMES) expect(chroma(pal(c).base), c).toBeGreaterThan(35);
  });

  it('all colours are clearly distinct from each other', () => {
    for (const [i, a] of UNIT_COLOR_NAMES.entries())
      for (const b of UNIT_COLOR_NAMES.slice(i + 1)) expect(deltaE(pal(a).base, pal(b).base), `${a} vs ${b}`).toBeGreaterThanOrEqual(25);
  });

  it('no unit colour looks like the error/heart red (a completed node must never read as a wrong answer)', () => {
    for (const c of UNIT_COLOR_NAMES)
      for (const red of ['poppy', 'poppy-shadow']) expect(deltaE(pal(c).base, token(red)), `${c} vs ${red}`).toBeGreaterThanOrEqual(30);
  });

  it('every unit has a known colour and neighbours never share one', () => {
    for (const u of UNITS) expect(UNIT_COLOR_NAMES).toContain(u.color);
    for (let i = 1; i < UNITS.length; i++) expect(UNITS[i].color, `${UNITS[i - 1].id} → ${UNITS[i].id}`).not.toBe(UNITS[i - 1].color);
    // the first eight units use eight different colours
    expect(new Set(UNITS.slice(0, 8).map((u) => u.color)).size).toBe(Math.min(8, UNITS.length));
  });

  it('shadow is darker than base, light is lighter', () => {
    for (const c of UNIT_COLOR_NAMES) {
      const p = pal(c);
      expect(luminance(p.shadow), c).toBeLessThan(luminance(p.base));
      expect(luminance(p.light), c).toBeGreaterThan(luminance(p.base));
    }
  });

  it('falls back to soca for an unknown colour (old data)', () => {
    expect(unitPalette(undefined).base).toBe('var(--unit-soca)');
  });
});
