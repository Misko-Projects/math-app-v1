import type { PaletteColor } from '../../tokens/tokens';

/**
 * Paint helpers for the art kit (05 §11). Art never hard-codes a hex value: it paints with the
 * design tokens through `var(--color-*)`, so the one palette in theme.css drives every component,
 * and a `data-lighting="sunset"` scene re-tints them all at once.
 */

/** A palette colour as a CSS value for SVG `fill` / `stroke`. */
export function paint(color: PaletteColor): string {
  return `var(--color-${color})`;
}

/**
 * The deeper shade of each felt colour (Felt & Stitch, 05 §11): the colour a felt piece's own
 * thin same-hue edge, seam or second tone takes where it needs one (the islanders' edges, a
 * building's trim, confetti's rim). Never an outline round a picture: felt has none.
 */
export const SHADE_OF = {
  sea: 'sea-dark',
  'sea-deep': 'sea-dark',
  'sea-dark': 'ink',
  shallows: 'sea-deep',
  foam: 'shallows',
  sky: 'sea-deep',
  'sky-light': 'sky',
  horizon: 'sand-deep',
  sand: 'sand-deep',
  'sand-deep': 'wood-deep',
  'sand-shadow': 'sand-deep',
  paper: 'sand-deep',
  coral: 'coral-deep',
  'coral-deep': 'ink',
  sun: 'sun-deep',
  'sun-deep': 'wood-deep',
  sunshine: 'sunshine-deep',
  'sunshine-light': 'sunshine-deep',
  'sunshine-deep': 'wood-deep',
  leaf: 'leaf-deep',
  'leaf-deep': 'leaf-dark',
  'leaf-dark': 'ink',
  'leaf-light': 'leaf-deep',
  wood: 'wood-deep',
  'wood-deep': 'ink',
  cloud: 'pebble-deep',
  pebble: 'pebble-deep',
  'pebble-deep': 'ink-soft',
  ink: 'ink',
  'ink-soft': 'ink',
} as const satisfies Record<PaletteColor, PaletteColor>;

/** Stroke widths in art units, at an art component's design size. */
export const STROKE = { outline: 3, detail: 2.5, fine: 2 } as const;

/**
 * A small deterministic PRNG (mulberry32) for scattering detail (grass tufts, wave glyphs). Art must
 * render identically on every load (visual snapshots), so it never uses Math.random.
 */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable seed from integers (e.g. a plot's coordinates). */
export function hashSeed(...parts: number[]): number {
  let h = 2166136261;
  for (const p of parts) {
    h ^= p | 0;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
