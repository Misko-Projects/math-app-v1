import type { Plot } from '@number-island/shared';
import { useId } from 'react';
import type { Lighting } from '../../tokens/tokens';
import { type ArtProps, ArtSvg } from '../core/ArtSvg';
import { FeltGrainDefs } from '../core/felt';
import { paint } from '../core/paint';
import type { ItemArt } from '../core/types';
import { type Box, plotBox } from '../island/geometry';
import { DECOR, type DecorId } from './catalog';
import { DecorGrainProvider, type DecorGround, decorEdgeVars } from './felt';

export interface DecorPieceProps {
  id: DecorId;
  /** Sunset lights the lamps and lanterns. Inside a scene, pass the scene's lighting. */
  lighting?: Lighting;
  /** The ground it stands on (its edge rule, decor/felt.tsx). Default sand. */
  ground?: DecorGround;
  /** Anchor in scene units: the bottom-centre of the item's footprint box. Default 0, 0. */
  x?: number;
  y?: number;
}

/**
 * A decor item drawn in scene units around its anchor, for use inside an island scene's SVG:
 * `<DecorPiece id="fountain" {...decorAnchor('fountain', plot)} lighting={lighting} />`.
 */
export function DecorPiece({ id, lighting, ground = 'sand', x = 0, y = 0 }: DecorPieceProps) {
  const def = DECOR[id];
  return (
    <g
      transform={x || y ? `translate(${x} ${y})` : undefined}
      data-decor={id}
      data-footprint={`${def.footprint[0]}x${def.footprint[1]}`}
      data-lit={lighting === 'sunset' ? 'true' : undefined}
      data-ground={ground}
      style={EDGE_VARS[ground]}
    >
      {def.draw({ lit: lighting === 'sunset' })}
    </g>
  );
}

const EDGE_VARS = {
  sand: decorEdgeVars('sand'),
  grass: decorEdgeVars('grass'),
  tray: decorEdgeVars('tray'),
};

/** The anchor point (bottom-centre of the footprint box) of a decor item whose top-left plot is `plot`. */
export function decorAnchor(id: DecorId, plot: Plot): { x: number; y: number } {
  const b = plotBox(plot, DECOR[id].footprint);
  return { x: b.x + b.w / 2, y: b.y + b.h };
}

/** The scene box the item's art covers when placed on `plot` (its viewBox moved to the anchor). */
export function decorBox(id: DecorId, plot: Plot): Box {
  const a = decorAnchor(id, plot);
  const v = DECOR[id].viewBox;
  return { x: a.x + v.x, y: a.y + v.y, w: v.w, h: v.h };
}

export interface DecorSvgProps extends ArtProps {
  id: DecorId;
}

/** A decor item as a standalone picture (reward cards, the decor tray, the gallery). */
export function DecorSvg({ id, lighting, className, style, ...art }: DecorSvgProps) {
  const v = DECOR[id].viewBox;
  const grain = `decor-grain-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <ArtSvg
      width={v.w}
      height={v.h}
      originX={v.x}
      originY={v.y}
      lighting={lighting}
      {...art}
      className={className ? `ni-felt-art ni-decor-art ${className}` : 'ni-felt-art ni-decor-art'}
      style={{ ...feltUnit(v.w, art.size), ...style }}
      rootProps={{ 'data-decor-art': id }}
    >
      <defs>
        <FeltGrainDefs id={grain} size={96} />
      </defs>
      <DecorGrainProvider id={grain}>
        <g className="ni-decor-lift">
          <DecorPiece id={id} lighting={lighting} ground="tray" />
        </g>
      </DecorGrainProvider>
    </ArtSvg>
  );
}

/** Scene units per CSS px for a picture `size` px wide: stitches and edges are screen px. */
export function feltUnit(w: number, size: number | string | undefined) {
  return typeof size === 'number' && size > 0
    ? { ['--felt-u' as string]: (w / size).toFixed(3) }
    : undefined;
}

export function decorArtComponent(id: DecorId): ItemArt {
  // biome-ignore lint/correctness/noComponentHookFactories: one stable component per registry id, made once at module load.
  const Art = (props: ArtProps) => <DecorSvg id={id} {...props} />;
  Art.displayName = `DecorArt(${id})`;
  return Art;
}

export interface DecorTileProps extends ArtProps {
  id: DecorId;
  /** The plot it stands on. Default sand. */
  ground?: 'sand' | 'grass';
}

const TILE_PAD = 8;
const LIP = 9;

/** The top of a DecorTile's viewBox: the art's top or the plot's back edge, less the padding. */
function tileTop(id: DecorId): number {
  const def = DECOR[id];
  return Math.min(def.viewBox.y, -def.footprint[1] * 70) - TILE_PAD;
}

/**
 * The size of a DecorTile's viewBox in scene units (the plot, the art above it, padding and lip),
 * for laying out cards: at `size` px wide a tile is `size * h / w` px tall.
 */
export function decorTileBox(id: DecorId): { w: number; h: number } {
  return { w: DECOR[id].footprint[0] * 100 + 2 * TILE_PAD, h: -tileTop(id) + LIP + TILE_PAD };
}

/**
 * A decor item standing on its own plot (its footprint drawn as a little island tile), for shop
 * and reward cards and the gallery: shows how big the item is and how it sits on the ground.
 */
export function DecorTile({ id, ground = 'sand', lighting, className, ...art }: DecorTileProps) {
  const def = DECOR[id];
  const w = def.footprint[0] * 100;
  const h = def.footprint[1] * 70;
  const top = tileTop(id);
  const x0 = -w / 2 - TILE_PAD;
  const grain = `decor-tile-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const tile = `M${-w / 2 + 14} ${-h + 3}H${w / 2 - 14}Q${w / 2 - 3} ${-h + 3} ${w / 2 - 3} ${-h + 14}V-14Q${w / 2 - 3} -3 ${w / 2 - 14} -3H${-w / 2 + 14}Q${-w / 2 + 3} -3 ${-w / 2 + 3} -14V${-h + 14}Q${-w / 2 + 3} ${-h + 3} ${-w / 2 + 14} ${-h + 3}Z`;
  return (
    <ArtSvg
      width={w + 2 * TILE_PAD}
      height={-top + LIP + TILE_PAD}
      originX={x0}
      originY={top}
      lighting={lighting}
      {...art}
      className={className ? `ni-felt-art ni-decor-art ${className}` : 'ni-felt-art ni-decor-art'}
      style={{ ...feltUnit(w + 2 * TILE_PAD, art.size), ...art.style }}
      rootProps={{ 'data-decor-tile': id }}
    >
      <defs>
        <FeltGrainDefs id={grain} size={96} />
      </defs>
      {/* The plot as a little felt tile: the land rim under its sand or grass, no outline. */}
      <path d={tile} transform={`translate(0 ${LIP})`} fill="var(--felt-land-rim)" />
      <path d={tile} fill={ground === 'grass' ? 'var(--felt-grass)' : paint('sand')} />
      <DecorGrainProvider id={grain}>
        <g className="ni-decor-lift">
          <DecorPiece id={id} lighting={lighting} ground={ground} />
        </g>
      </DecorGrainProvider>
    </ArtSvg>
  );
}
