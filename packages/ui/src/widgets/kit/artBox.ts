import { ITEM_DRAW_SCALE } from './fives';

/** Left, top, right, bottom. */
export type Box4 = readonly [number, number, number, number];
/**
 * Where each grouped drawing paints in its 64-unit square (left, top, right, bottom): the
 * kit's felt drawings, measured in the browser on their painted shapes and strokes (each stroke
 * in its own shape's units: the crab is drawn in a group scaled to 0.61), in the kit's detail
 * tiers (kit.css): `edged` for a sprite box under EDGE_UNTIL px (a 3-unit edge round the
 * silhouette), `full` from there up. The drawings are shared (kit sprites) and are not changed
 * here; some sit off their square's centre (the crab 7.5 units low, the shell 3 low, the fish 3
 * high, the leaf 2 left), and at the counters' pitch the crab's legs met the board's border under
 * the bottom row (#266 evidence).
 */
export const ART_BOX: Readonly<Record<string, { edged: Box4; full: Box4 }>> = {
  crab: { edged: [4.98, 14.79, 59.02, 64.36], full: [6.01, 15.71, 57.99, 63.33] },
  shell: { edged: [4.45, 7.89, 59.55, 61.5], full: [5.15, 8.59, 58.85, 60.8] },
  fish: { edged: [3.5, 5.12, 58.5, 52.5], full: [4.2, 5.82, 57.8, 51.8] },
  pebble: { edged: [8.5, 6.5, 55.5, 57.5], full: [10, 8, 54, 56] },
  leaf: { edged: [5.8, 6.5, 55.68, 58.2], full: [5.8, 8, 54.18, 58.2] },
};
/** The kit's felt drawings lose their edge from this sprite width up (kit.css, `min-width: 48px`). */
export const EDGE_UNTIL = 48;
/** What `sprite` paints in its 64-unit square in a box `size` px wide; null if not measured. */
export function artBox(sprite: string, size: number): Box4 | null {
  const tiers = ART_BOX[sprite];
  if (!tiers) return null;
  return size < EDGE_UNTIL ? tiers.edged : tiers.full;
}

/**
 * How far to move a drawing, as a share of its box, so that what it paints is centred there (its
 * svg's `translate`, not scaled by ITEM_DRAW_SCALE). A drawing not measured here stays put.
 */
export function artCentre(sprite: string, size: number): { x: number; y: number } {
  const box = artBox(sprite, size);
  if (!box) return { x: 0, y: 0 };
  const share = (lo: number, hi: number) => ((32 - (lo + hi) / 2) / 64) * ITEM_DRAW_SCALE;
  return { x: share(box[0], box[2]), y: share(box[1], box[3]) };
}
