import {
  contrastRatio,
  FELT_SCENE,
  feltColor,
  PALETTE,
  type PaletteColor,
} from '../../tokens/tokens';

/**
 * The islanders in felt (05 §11, Felt & Stitch slice 6): pure data, no React.
 *
 * An islander is a few big felt pieces. Its outer silhouette keeps 3:1 on what it stands on (the
 * home's lower sea band, the only place the game shows islanders): a piece whose felt holds 3:1 on
 * the band by itself gets no edge; any other gets a thin edge of its own hue, mixed toward ink only
 * as far as 3:1 on the band needs, by day and at sunset (CRITTER_EDGE). Only the outer silhouette
 * shows that edge: the critter is drawn twice, an edge pass (every piece in its edge colour, a
 * little fatter) under the fill pass, so where pieces overlap the edge is hidden and no dark line
 * runs inside the islander.
 */

/** What islanders stand on: the home's lower sea band, by day and at sunset. */
export const CRITTER_GROUNDS: readonly string[] = [
  FELT_SCENE.day['sea-band-deep'],
  FELT_SCENE.sunset['sea-band-deep'],
];

/** A hex colour mixed toward another by t (0…1). */
export function mixHex(a: string, b: string, t: number): string {
  const ch = (h: string, i: number) => Number.parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16);
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

const holds = (hex: string) => CRITTER_GROUNDS.every((g) => contrastRatio(hex, g) >= 3);

/**
 * Each felt colour's silhouette edge on the sea band: null where the felt holds 3:1 by itself (day
 * and sunset), else the felt mixed toward ink just far enough to reach 3:1.
 */
export const CRITTER_EDGE: Readonly<Record<PaletteColor, string | null>> = Object.fromEntries(
  (Object.keys(PALETTE) as PaletteColor[]).map((c) => {
    if (holds(feltColor(c, 'day')) && holds(feltColor(c, 'sunset'))) return [c, null];
    for (let t = 0.05; t <= 1; t += 0.025) {
      const edge = mixHex(PALETTE[c], PALETTE.ink, t);
      if (holds(edge)) return [c, edge];
    }
    return [c, PALETTE.ink];
  }),
) as Record<PaletteColor, string | null>;

/**
 * Detail tiers by a critter's drawn width (CSS px, 220 design units): `lg` from 64 px (grain, one
 * stitched seam set in from the body's edge, the stitched smile); `sm` below (the Ten Turtles in a
 * family row, about 22 to 40 px): silhouette pieces and bead eyes only.
 */
export const CRITTER_LG_PX = 64;
export type CritterTier = 'lg' | 'sm';

export function critterTier(critterPx: number): CritterTier {
  return critterPx >= CRITTER_LG_PX ? 'lg' : 'sm';
}

/** The silhouette edge's width on screen, in CSS px, per tier. */
export const CRITTER_EDGE_PX: Readonly<Record<CritterTier, number>> = { lg: 1, sm: 1.25 };
