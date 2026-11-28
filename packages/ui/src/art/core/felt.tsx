import type { ReactElement, SVGProps } from 'react';
import grainUrl from '../../tokens/felt-grain.webp';

/**
 * Felt & Stitch in the island scene (05 §11, slice 5). The scene and its buildings are felt: big
 * pieces carry the baked grain tile as one SVG pattern blended soft-light (the tile is neutral
 * grey, so the colour stays the token's), stitches are dashed thread lines, and nothing has an
 * ink outline. Grain goes only on the few big pieces (sky, sea, land, grass), never per building
 * or stone, and no piece has an SVG filter (raster cost on a small tablet; felt4b, felt5 task 0).
 *
 * Stitches are sized in screen pixels, not scene units: the scene sets `--felt-u` (scene units per
 * CSS px) on its root, so a stitch is the same thread at every zoom. Below 40 px per plot the
 * scene is tier `s` (`data-felt-tier`) and fine detail (`.ni-felt-fine`) is not drawn.
 */

/** px per scene unit below which the scene draws its small tier (a plot is 100 units wide). */
export const FELT_SMALL_TIER = 0.4;

/** The scene's felt tier for its measured scale (px per scene unit; 0 before it is measured). */
export function feltTier(pxPerUnit: number): 's' | 'm' {
  return pxPerUnit > 0 && pxPerUnit < FELT_SMALL_TIER ? 's' : 'm';
}

/** The grain tile as a pattern in the scene's units (it scales with the scene). */
export function FeltGrainDefs({ id, size = 192 }: { id: string; size?: number }): ReactElement {
  return (
    <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse">
      <image href={grainUrl} width={size} height={size} />
    </pattern>
  );
}

/** The grain id every felt scene uses (one pattern per scene root). */
export function grainFill(id: string): string {
  return `url(#${id})`;
}

/** A grain layer over a piece: the same outline, the grain pattern, soft-light, never hit. */
export function Grain({ d, id }: { d: string; id: string }): ReactElement {
  return (
    <path
      d={d}
      fill={grainFill(id)}
      className="ni-felt-grain"
      style={{ mixBlendMode: 'soft-light', pointerEvents: 'none' }}
    />
  );
}

/**
 * A running stitch along a path: a dashed thread with round ends, its width and dashes in screen
 * px (`--felt-u`). `fine` stitches are left out at the small tier.
 */
export function Stitch({
  d,
  color = 'var(--felt-thread)',
  fine = false,
  ...rest
}: { d: string; color?: string; fine?: boolean } & Omit<SVGProps<SVGPathElement>, 'd' | 'color'>) {
  return (
    <path
      d={d}
      fill="none"
      className={fine ? 'ni-felt-stitch ni-felt-fine' : 'ni-felt-stitch'}
      style={{ stroke: color }}
      {...rest}
    />
  );
}
