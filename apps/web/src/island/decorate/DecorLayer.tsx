// The decor that stands on the island, drawn inside the island scene (the kit's `DecorPiece`).
// Loaded when the island has decor to show, so the decor art is not in the island's first chunk.

import { DECOR, type DecorId, DecorPiece, decorAnchor, type TerrainKind } from '@number-island/ui';
import type { DecorItem } from './rules';

const drawn = (id: string): id is DecorId => Object.hasOwn(DECOR, id);

export default function DecorLayer({
  items,
  selected,
  terrain,
  lighting,
}: {
  items: readonly DecorItem[];
  /** The piece in hand, drawn a little see-through while it waits for its new plot. */
  selected: string | null;
  /** The island's terrain per plot (`x,y`): a piece's edge follows the ground under its front. */
  terrain: ReadonlyMap<string, TerrainKind>;
  /** Sunset lights the pieces' lamps and lanterns (a festival's pieces at its end). */
  lighting?: 'day' | 'sunset';
}) {
  return (
    // Felt decor (slice 7): the scene's felt palette, a silhouette per piece and one lift for the
    // whole layer (`ni-decor-map`, art.css). The road, markers and tags are drawn above this layer.
    <g data-layer="decor" className="ni-decor-map">
      {items
        .filter((item) => item.pos !== null)
        .sort(
          (a, b) =>
            (a.pos as [number, number])[1] - (b.pos as [number, number])[1] ||
            (a.pos as [number, number])[0] - (b.pos as [number, number])[0],
        )
        .map((item) => {
          const id = item.def.art.replace(/^decor\//, '');
          if (!drawn(id) || item.pos === null) return null;
          return (
            <g
              key={item.instanceId}
              data-decor-instance={item.instanceId}
              data-plot={`${item.pos[0]},${item.pos[1]}`}
              opacity={selected === item.instanceId ? 0.55 : undefined}
            >
              <DecorPiece
                id={id}
                lighting={lighting}
                ground={groundUnder(terrain, item.pos, DECOR[id].footprint)}
                {...decorAnchor(id, item.pos)}
              />
            </g>
          );
        })}
    </g>
  );
}

/** The ground under a piece's front-left plot: grass (and meadow) or sand (and rock). */
function groundUnder(
  terrain: ReadonlyMap<string, TerrainKind>,
  pos: readonly [number, number],
  footprint: readonly [number, number],
): 'sand' | 'grass' {
  const t = terrain.get(`${pos[0]},${pos[1] + footprint[1] - 1}`);
  return t === 'grass' || t === 'meadow' ? 'grass' : 'sand';
}
