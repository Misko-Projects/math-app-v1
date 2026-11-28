import { contrastRatio, feltColor, PALETTE, type PaletteColor } from '../../tokens/tokens';
import { paint } from '../core/paint';

/**
 * Buildings as felt appliqué (05 §11, slice 5). A building is a few big felt pieces: no ink
 * outlines, no highlights, no ground shadow (the lift is one CSS drop-shadow on the building's
 * group). A piece whose felt holds 3:1 on the island's sand needs no edge; a lighter piece gets a
 * thin edge of its own hue, only as dark as 3:1 on sand needs (FELT_EDGE). Fine detail (siding,
 * tile rows, window bars, stitches) is `.ni-bldg-fine`: drawn only where a building is shown on
 * its own (`.ni-felt-building`: the build sheet, a preview), never on the island, where a building
 * is 31 to 64 px and reads by its silhouette and two or three colour pieces.
 */

/** The ground a building stands on, for its edge rule. */
export const FELT_GROUND: PaletteColor = 'sand';

/** A hex colour mixed toward another by t (0…1). */
function mix(a: string, b: string, t: number): string {
  const ch = (h: string, i: number) => Number.parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16);
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/**
 * Each felt colour's edge on the island: null where the felt holds 3:1 on sand by itself, by day
 * and at sunset, else the felt mixed toward ink just far enough to reach 3:1 on both sands (same
 * hue, never darker than needed).
 */
export const FELT_EDGE: Readonly<Record<PaletteColor, string | null>> = Object.fromEntries(
  (Object.keys(PALETTE) as PaletteColor[]).map((c) => {
    const grounds = [feltColor(FELT_GROUND, 'day'), feltColor(FELT_GROUND, 'sunset')];
    const holds = (hex: string) => grounds.every((g) => contrastRatio(hex, g) >= 3);
    if (holds(feltColor(c, 'day')) && holds(feltColor(c, 'sunset'))) return [c, null];
    for (let t = 0.05; t <= 1; t += 0.025) {
      const edge = mix(PALETTE[c], PALETTE.ink, t);
      if (holds(edge)) return [c, edge];
    }
    return [c, PALETTE.ink];
  }),
) as Record<PaletteColor, string | null>;

/** The thin felt edge's width, in scene units. */
export const FELT_EDGE_WIDTH = 2;

/** A felt piece's paint: its colour, and its thin same-hue edge where it needs one. */
export function filled(fill: PaletteColor, _width?: number) {
  const edge = FELT_EDGE[fill];
  return {
    fill: paint(fill),
    stroke: edge ?? 'none',
    strokeWidth: edge ? FELT_EDGE_WIDTH : 0,
    strokeLinejoin: 'round' as const,
    strokeLinecap: 'round' as const,
  };
}

/** The stroke a part draws where it used to outline in a darker shade: the felt edge, or none. */
export function outline(fill: PaletteColor): string {
  return FELT_EDGE[fill] ?? 'none';
}

/** Felt has no painted highlights: the grain and the lift carry the light. */
export function Highlight(_props: { d: string; opacity?: number }) {
  return null;
}
