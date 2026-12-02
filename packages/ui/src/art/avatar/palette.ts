import { contrastRatio } from '../../tokens/tokens';

/*
 * The avatar's felt colours (05 §9, Felt & Stitch) and the tone-aware rules that keep every feature
 * readable on every skin tone. Pure data, no React.
 *
 * The edge rule is the islanders' (felt slice 6): a felt piece that holds 2:1 on what it sits on
 * gets no edge; any other gets a thin edge of its own hue, mixed toward ink or toward cream,
 * whichever reaches 2:1 with less mixing. Never a dark outline for its own sake.
 */

/** A hex colour mixed toward another by t (0…1). */
export function mix(a: string, b: string, t: number): string {
  const ch = (h: string, i: number) => Number.parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16);
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

export const INK = '#3a2d29';
export const CREAM = '#fbf6ea';
/** The inner felt disc the doll stands on (the placeholder's cream inner). */
export const BACKDROP = '#f6eedb';
export const BEAD = '#2b2220';

/** The separation a piece keeps from what it sits on (the islanders' bar). */
export const SEPARATION = 2;

/**
 * The same-hue edge a felt colour needs on a backdrop, or null when the felt holds `ratio` there
 * by itself: the colour mixed toward ink or toward cream, whichever gets there with less mixing.
 */
export function edgeOn(color: string, backdrop: string, ratio = SEPARATION): string | null {
  if (contrastRatio(color, backdrop) >= ratio) return null;
  for (let t = 0.05; t <= 1.0001; t += 0.05) {
    for (const toward of [INK, CREAM, '#1c1210', '#ffffff']) {
      const e = mix(color, toward, t);
      if (contrastRatio(e, backdrop) >= ratio) return e;
    }
  }
  return contrastRatio(INK, backdrop) > contrastRatio(CREAM, backdrop) ? INK : CREAM;
}

/**
 * A hair-coloured part's same-hue edge (or its own felt) on skin where it does not hold 2:1: mixed
 * toward a warm light felt (dark on deep skin) or a warm deep one (light on light skin), never grey.
 */
export function warmEdgeOn(color: string, backdrop: string, ratio = SEPARATION): string | null {
  if (contrastRatio(color, backdrop) >= ratio) return null;
  const toward =
    contrastRatio(color, '#000000') < contrastRatio(backdrop, '#000000') ? '#f0c69a' : '#3a2214';
  for (let t = 0.1; t <= 1.0001; t += 0.05) {
    const e = mix(color, toward, t);
    if (contrastRatio(e, backdrop) >= ratio) return e;
  }
  return edgeOn(color, backdrop, ratio);
}

/** A skin tone's felt, its shade (nose, lids) and the cheek felt that sits on it. */
export interface SkinFelt {
  fill: string;
  shade: string;
  cheek: string;
}

const skin = (fill: string, shade: string, t: number): SkinFelt => ({
  fill,
  shade,
  // Cheeks: rose felt, deeper on deeper skin so they show on every tone.
  cheek: mix(fill, '#e0675a', t),
});

/** s01 (lightest) … s12 (deepest), the placeholder's tones. */
export const SKIN: Readonly<Record<string, SkinFelt>> = {
  s01: skin('#fde7d6', '#ecc6aa', 0.42),
  s02: skin('#f8d8bf', '#e3b797', 0.42),
  s03: skin('#f1c6a2', '#d9a77f', 0.42),
  s04: skin('#e8b48a', '#cc9368', 0.44),
  s05: skin('#dca274', '#be8256', 0.46),
  s06: skin('#cd8f60', '#ad7047', 0.48),
  s07: skin('#b97a4d', '#975d37', 0.5),
  s08: skin('#a2663f', '#7f4c2c', 0.52),
  s09: skin('#8a5334', '#6a3c24', 0.55),
  s10: skin('#73442b', '#58321e', 0.58),
  s11: skin('#5e3723', '#462817', 0.6),
  s12: skin('#4a2b1c', '#371f13', 0.62),
};

/** Hair felt by option id (10 natural, 6 fun). */
export const HAIR: Readonly<Record<string, string>> = {
  black: '#2b2220',
  'dark-brown': '#432c20',
  brown: '#634029',
  'light-brown': '#93633f',
  auburn: '#87391f',
  red: '#b9552c',
  blonde: '#d9a94e',
  'light-blonde': '#ead08e',
  gray: '#a19c96',
  white: '#ebe6dd',
  'sky-blue': '#6aa9dc',
  lilac: '#ad8ad9',
  pink: '#e98bb0',
  mint: '#86c9a6',
  teal: '#2e9a91',
  orange: '#e9873a',
};

/** Iris felt by option id. */
export const IRIS: Readonly<Record<string, string>> = {
  'dark-brown': '#4a2e1f',
  brown: '#7a4a2a',
  hazel: '#8e7a3a',
  amber: '#b9802a',
  green: '#4f8a4a',
  blue: '#3f74b0',
  gray: '#7d8a92',
  teal: '#2b8a86',
};

/** The 12 cloth felts (tops, bottoms, shoes, covered hair). */
export const CLOTH: Readonly<Record<string, string>> = {
  sea: '#3f74a8',
  sand: '#e2cfa6',
  coral: '#d9684a',
  sunshine: '#e8b23a',
  leaf: '#6f9c5f',
  sky: '#8fc0ea',
  flower: '#a98bd6',
  navy: '#2d4466',
  berry: '#b23a4e',
  cream: '#f4ead2',
  charcoal: '#4a4644',
  plum: '#6e3f6b',
};

/** A felt colour's shade (a fold, a lining) and light (an appliqué on it). */
export function shadeOf(color: string): string {
  return mix(color, '#2a1a12', 0.2);
}
export function lightOf(color: string): string {
  return mix(color, '#fffbf2', 0.28);
}

/** The thread sewn on a felt: cream on mid and dark felt, a deeper same hue on light felt. */
export function threadOn(color: string): string {
  return contrastRatio(CREAM, color) >= 1.9 ? mix(CREAM, color, 0.12) : mix(color, INK, 0.45);
}

/** Frame felts of the glasses: mid tones that hold 2:1 on the lightest and the deepest skin. */
export const FRAME: Readonly<Record<string, string>> = {
  round: '#b8573a',
  square: '#3f6aa0',
  oval: '#8a5aa8',
  'cat-eye': '#c2456a',
  chunky: '#2f8a6e',
  wire: '#a8781e',
};

/** The bead the mouth is cut from and its tongue. */
export const MOUTH = { fill: '#8f3628', tongue: '#e27d6c' } as const;
