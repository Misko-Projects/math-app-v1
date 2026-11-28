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
 * An islander is a few big felt pieces. Its body is not a mark a child reads or counts (the card is
 * the tap target and the name is spoken; the ten-frame on it keeps its own full contrast), so the
 * bar for its outer silhouette is "clearly separate from what it stands on" (the home's lower sea
 * band, the only place the game shows islanders): 2:1 (owner, felt slice 6 look check). A piece
 * whose felt holds 2:1 on the band by day and at sunset gets no edge, only its lift; any other gets
 * a thin edge of its own hue, mixed toward ink or toward cloud, whichever reaches 2:1 closer to the
 * felt colour (CRITTER_EDGE). Only the outer silhouette shows that edge: the critter is drawn twice, an edge pass (every piece in its edge colour, a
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

/** The separation an islander's silhouette keeps from the band. */
export const CRITTER_SEPARATION = 2;

const holds = (hex: string) =>
  CRITTER_GROUNDS.every((g) => contrastRatio(hex, g) >= CRITTER_SEPARATION);

/**
 * Each felt colour's silhouette edge on the sea band: null where the felt holds 2:1 by itself (day
 * and sunset), else the felt mixed toward ink or toward cloud, whichever reaches 2:1 with less
 * mixing (the edge closest to the felt's own colour).
 */
export const CRITTER_EDGE: Readonly<Record<PaletteColor, string | null>> = Object.fromEntries(
  (Object.keys(PALETTE) as PaletteColor[]).map((c) => {
    if (holds(feltColor(c, 'day')) && holds(feltColor(c, 'sunset'))) return [c, null];
    for (let t = 0.025; t <= 1; t += 0.025) {
      for (const toward of [PALETTE.ink, PALETTE.cloud]) {
        const edge = mixHex(PALETTE[c], toward, t);
        if (holds(edge)) return [c, edge];
      }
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
