/**
 * Unit colours on the map. The hex values live in src/styles/tokens.css (`--unit-<name>`,
 * `-shadow`, `-light`, `-ink`); this file only names them and hands out CSS variables.
 * Contrast and distinctness are checked in unitColors.test.ts against the CSS itself.
 */
export const UNIT_COLOR_NAMES = ['soca', 'gold', 'sea', 'alpine', 'gentian', 'terracotta', 'teran', 'meadow'] as const;
export type UnitColor = (typeof UNIT_COLOR_NAMES)[number];

/** Units whose ink is dark (bright bases): white glyphs still sit on their nodes, but text uses the ink. */
export const DARK_INK: ReadonlySet<UnitColor> = new Set(['soca', 'gold', 'alpine', 'terracotta', 'meadow']);

export interface UnitPalette {
  base: string;
  shadow: string;
  light: string;
  /** text on `base` */
  ink: string;
  /** text in the unit's colour on white (popover buttons): the base when it's deep enough, else the ink */
  label: string;
}

export function unitPalette(c: UnitColor | undefined): UnitPalette {
  const n = c && (UNIT_COLOR_NAMES as readonly string[]).includes(c) ? c : 'soca';
  const v = (suffix = '') => `var(--unit-${n}${suffix})`;
  return { base: v(), shadow: v('-shadow'), light: v('-light'), ink: v('-ink'), label: DARK_INK.has(n) ? v('-ink') : v() };
}
