import type { Plot } from '@number-island/shared';
import { useId, useMemo } from 'react';
import { feltPaint } from '../../tokens/tokens';
import { Grain, Stitch } from '../core/felt';
import { paint } from '../core/paint';
import {
  GRASS_INSET,
  GRASS_WOBBLE,
  landLoops,
  organicPath,
  plotKey,
  type TerrainKind,
} from './geometry';
import { type Blocked, PlotDetail } from './plotDetail';
import type { StoneExtent } from './RoadStone';

export interface IslandLandProps {
  /** The land plots (the union of the unlocked rings). */
  plots: readonly Plot[];
  /** Terrain per plot key (`x,y`); plots without an entry are sand. */
  terrain: ReadonlyMap<string, TerrainKind>;
  /** Plot keys (`x,y`) kept clear of detail, such as highlighted building plots. */
  clearPlots?: readonly string[];
  /** Ground that detail keeps off: the road's footprint (roadFootprint). */
  blocked?: Blocked;
  /** The scene's grain pattern id (core/felt), if the land is grained. */
  grain?: string;
  /**
   * The road's trail (smoothPath, empty for none), its drawn width and the boxes of its stones and
   * signposts, in island units: the grass's stitch keeps a clear margin from all of them (nothing
   * dashed beside the road's stones).
   */
  road?: { d: string; width: number; boxes: readonly StoneExtent[] };
}

/** The clear margin between the grass's stitch and the road's edge (island units). */
export const STITCH_ROAD_MARGIN = 22;
/**
 * The land's under-layer: a darker sand piece showing as a thin, even edge all round (half the
 * stroke) and a little deeper at the front (dropped by RIM_DROP), never a band.
 */
const RIM_STROKE = 8;
const RIM_DROP = 5;
/** How far the grass's stitch sits inside its edge (island units). */
const GRASS_STITCH_INSET = 9;

const ROUND = 44;

/**
 * The shallows halo around the land, in island units: the light water the land sits in. The sea
 * keeps its wave glyphs out of it, so no wave reads as drawn on the island's edge.
 */
export function shallowsPath(plots: readonly Plot[]): string {
  return organicPath(landLoops(plots, 46), { radius: 80, wobble: 16, step: 60, seed: 3 });
}

/**
 * The island's land in felt (05 §3, §11; slice 5): a cream running stitch in the sea where the
 * shallows are (the calm water the waves keep out of), a darker sand under-layer that shows as
 * the land's edge on the sea (3:1) and as its side face (the tilt), the sandy top as one grained
 * felt piece, the grass as an inset grained felt piece with a thin same-hue edge (3:1 on sand) and
 * a stitch that keeps clear of the road, and per-plot detail (tufts, flowers, ripples and shore
 * rocks) kept off the road. No ink outline. Each layer is one traced path around the whole union,
 * so neighbouring plots read as one landmass, not a grid of tiles.
 */
export function IslandLand({
  plots,
  terrain,
  clearPlots = [],
  blocked,
  grain,
  road,
}: IslandLandProps) {
  const clear = useMemo(() => new Set(clearPlots), [clearPlots]);
  const maskId = `grass-stitch-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const paths = useMemo(() => {
    const green = plots.filter((p) => {
      const t = terrain.get(plotKey(p));
      return t === 'grass' || t === 'meadow';
    });
    // Each layer is the same traced outline, pushed out (or in) and given its own soft wobble.
    return {
      halo: shallowsPath(plots),
      land: organicPath(landLoops(plots, 10), { radius: ROUND, wobble: 8, step: 52, seed: 7 }),
      grass:
        green.length > 0
          ? organicPath(landLoops(green, -GRASS_INSET), {
              radius: 34,
              wobble: GRASS_WOBBLE,
              step: 38,
              seed: 11,
            })
          : '',
      grassStitch:
        green.length > 0
          ? organicPath(landLoops(green, -GRASS_INSET - GRASS_STITCH_INSET), {
              radius: 30,
              wobble: GRASS_WOBBLE,
              step: 38,
              seed: 11,
            })
          : '',
    };
  }, [plots, terrain]);
  if (plots.length === 0) return null;
  return (
    <g data-layer="land">
      {/* The shallows: a cream running stitch on the sea, no fill (the land holds its edge). */}
      <Stitch data-part="halo" d={paths.halo} />
      {/* The lift: the land's shape in the sea's deep band, dropped a little and soft, so the
          felt land sits on the sea (no filter). */}
      <path
        data-part="land-lift"
        d={paths.land}
        transform={`translate(0 ${RIM_DROP + 6})`}
        fill={feltPaint('sea-band-deep')}
        opacity={0.35}
      />
      {/* The under-layer: a darker sand piece (a soft scenery edge, not an outline) a little larger
          than the land and dropped a little, so it shows as a thin even edge, a touch deeper at
          the front. */}
      <path
        data-part="land-rim"
        d={paths.land}
        transform={`translate(0 ${RIM_DROP})`}
        fill={feltPaint('land-rim')}
        stroke={feltPaint('land-rim')}
        strokeWidth={RIM_STROKE}
        strokeLinejoin="round"
      />
      <path
        d={paths.land}
        fill={feltPaint('land-rim')}
        stroke={feltPaint('land-rim')}
        strokeWidth={RIM_STROKE}
        strokeLinejoin="round"
      />
      <path data-part="land-top" d={paths.land} fill={paint('sand')} />
      {grain ? <Grain d={paths.land} id={grain} /> : null}
      {paths.grass ? (
        <>
          <path
            data-part="grass"
            d={paths.grass}
            fill={feltPaint('grass')}
            stroke={feltPaint('grass-edge')}
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          {grain ? <Grain d={paths.grass} id={grain} /> : null}
          {road ? (
            <mask
              id={maskId}
              maskUnits="userSpaceOnUse"
              x={-4000}
              y={-4000}
              width={8000}
              height={8000}
            >
              <rect x={-4000} y={-4000} width={8000} height={8000} fill="white" />
              {road.d ? (
                <path
                  d={road.d}
                  fill="none"
                  stroke="black"
                  strokeWidth={road.width + 2 * STITCH_ROAD_MARGIN}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null}
              {road.boxes.map((b) => (
                <rect
                  key={`${b.left.toFixed(1)},${b.top.toFixed(1)}`}
                  x={b.left - STITCH_ROAD_MARGIN}
                  y={b.top - STITCH_ROAD_MARGIN}
                  width={b.right - b.left + 2 * STITCH_ROAD_MARGIN}
                  height={b.bottom - b.top + 2 * STITCH_ROAD_MARGIN}
                  rx={STITCH_ROAD_MARGIN}
                  fill="black"
                />
              ))}
            </mask>
          ) : null}
          <Stitch
            data-part="grass-stitch"
            d={paths.grassStitch}
            color={feltPaint('thread')}
            mask={road ? `url(#${maskId})` : undefined}
          />
        </>
      ) : null}
      {plots
        .filter((p) => !clear.has(plotKey(p)))
        .map((p) => (
          <PlotDetail
            key={plotKey(p)}
            plot={p}
            kind={terrain.get(plotKey(p)) ?? 'sand'}
            blocked={blocked}
          />
        ))}
    </g>
  );
}

export { PlotDetail } from './plotDetail';
