import { createContext, type ReactNode, useContext, useId } from 'react';
import { contrastRatio, feltColor, PALETTE, type PaletteColor } from '../../tokens/tokens';
import { type ArtProps, ArtSvg } from '../core/ArtSvg';
import { FeltGrainDefs } from '../core/felt';
import { paint } from '../core/paint';

/** Material icons are drawn on a 64 × 64 design square (crisp at 48 px and at 96 px). */
export const MATERIAL_DESIGN_SIZE = 64;

/*
 * Materials in felt (05 §11, Felt & Stitch slice 6). Each material is a few cut felt pieces in the
 * felt palette, lifted a little by a CSS drop-shadow (no ground oval, no gloss). Its silhouette
 * keeps 3:1 on every surface it is shown on (MATERIAL_SURFACES) through a thin edge of its own hue,
 * only as dark as 3:1 needs (`Contour`). Detail comes in tiers by the drawn size:
 *   - `sm` (under 24 px: the build sheet's ten-frame cells and bundles): the silhouette, its edge
 *     a little wider, and the one shape detail that tells the material apart;
 *   - `md` (24 to 47 px: request bubbles, the made row, Storehouse cells): plus a stitched inset;
 *   - `lg` (48 px and up: the Storehouse pile, the product tray): plus the felt grain.
 */

/** What material icons are shown on (felt palette): bubbles and cards, the Storehouse, the tray. */
export const MATERIAL_SURFACES: readonly PaletteColor[] = ['paper', 'cloud', 'sand', 'sand-shadow'];

export type MaterialTier = 'sm' | 'md' | 'lg';

export function materialTier(px: number): MaterialTier {
  return px < 24 ? 'sm' : px < 48 ? 'md' : 'lg';
}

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

const holdsOnSurfaces = (hex: string) =>
  MATERIAL_SURFACES.every(
    (s) =>
      contrastRatio(hex, feltColor(s, 'day')) >= 3 &&
      contrastRatio(hex, feltColor(s, 'sunset')) >= 3,
  );

/**
 * The silhouette edge drawn for a contour colour: that colour lightened toward cloud as far as it
 * still keeps 3:1 on every surface, or darkened toward ink just far enough to reach it (same hue,
 * never darker than 3:1 needs).
 */
export const MATERIAL_EDGE_OF: Readonly<Record<PaletteColor, string>> = Object.fromEntries(
  (Object.keys(PALETTE) as PaletteColor[]).map((c) => {
    let best: string = PALETTE[c];
    if (!holdsOnSurfaces(best)) {
      for (let t = 0.025; t <= 1; t += 0.025) {
        const darker = mix(PALETTE[c], PALETTE.ink, t);
        if (holdsOnSurfaces(darker)) return [c, darker];
      }
      return [c, PALETTE.ink];
    }
    for (let t = 0.025; t <= 1; t += 0.025) {
      const lighter = mix(PALETTE[c], PALETTE.cloud, t);
      if (!holdsOnSurfaces(lighter)) break;
      best = lighter;
    }
    return [c, best];
  }),
) as Record<PaletteColor, string>;

interface MaterialFelt {
  tier: MaterialTier;
  grain: string;
  /** Design units per CSS px (for edges that must stay about a pixel wide). */
  unitPerPx: number;
}

const Felt = createContext<MaterialFelt>({ tier: 'md', grain: '', unitPerPx: 1.4 });

export function useMaterialFelt(): MaterialFelt {
  return useContext(Felt);
}

export interface MaterialSvgProps extends ArtProps {
  id: string;
  /** Unused since felt (the old contact shadow's half-width). */
  shadow?: number;
  /** Unused since felt (the old ground line). */
  ground?: number;
  children: ReactNode;
}

/**
 * The root of every material icon: the design square in the felt palette, a test hook, the grain
 * pattern, and one CSS lift over the drawing (art.css `.ni-mat-lift`).
 */
export function MaterialSvg({ id, shadow: _s, ground: _g, children, ...art }: MaterialSvgProps) {
  const px = typeof art.size === 'number' ? art.size : 48;
  const tier = materialTier(px);
  const grain = `ni-mat-grain${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <ArtSvg
      width={MATERIAL_DESIGN_SIZE}
      height={MATERIAL_DESIGN_SIZE}
      {...art}
      className={art.className ? `ni-felt-art ${art.className}` : 'ni-felt-art'}
      rootProps={{ 'data-material': id, 'data-tier': tier }}
    >
      {tier === 'lg' ? (
        <defs>
          <FeltGrainDefs id={grain} size={64} />
        </defs>
      ) : null}
      <Felt.Provider value={{ tier, grain, unitPerPx: MATERIAL_DESIGN_SIZE / px }}>
        <g className="ni-mat-lift" data-tier={tier}>
          {children}
        </g>
      </Felt.Provider>
    </ArtSvg>
  );
}

/** A felt piece's paint: its colour only (felt pieces have no ink outline). */
export function filled(fill: PaletteColor, _width?: number) {
  return { fill: paint(fill), strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
}

/**
 * The icon's silhouette edge: a thin line in `color`'s hue, lightened as far as 3:1 on every surface
 * allows (MATERIAL_EDGE_OF). About 1.4 px at 44 px, and at least 1.1 px under 24 px.
 */
export function Contour({ d, color }: { d: string; color: PaletteColor }) {
  const { tier, unitPerPx } = useMaterialFelt();
  const w = tier === 'sm' ? Math.max(2, 1.1 * unitPerPx) : 2;
  return (
    <path
      d={d}
      data-part="edge"
      fill="none"
      stroke={MATERIAL_EDGE_OF[color]}
      strokeWidth={w}
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  );
}

/** Felt has no painted highlights. Kept for call sites. */
export function Shine(_props: { d: string; width?: number; opacity?: number }) {
  return null;
}

/** Felt has no glints. Kept for call sites. */
export function Glint(_props: { x: number; y: number; r?: number }) {
  return null;
}

/** The felt grain over a piece (`lg` only). */
export function MatGrain({ d, transform }: { d: string; transform?: string }) {
  const { tier, grain } = useMaterialFelt();
  if (tier !== 'lg') return null;
  return (
    <path
      d={d}
      transform={transform}
      fill={`url(#${grain})`}
      opacity={0.7}
      style={{ mixBlendMode: 'overlay', pointerEvents: 'none' }}
    />
  );
}

/** A running stitch in thread (`md` and `lg`). */
export function MatStitch({
  d,
  color = 'cloud',
  width = 1.6,
  dash = '3.4 2.6',
}: {
  d: string;
  color?: PaletteColor;
  width?: number;
  dash?: string;
}) {
  const { tier } = useMaterialFelt();
  if (tier === 'sm') return null;
  return (
    <path
      d={d}
      data-part="stitch"
      fill="none"
      stroke={paint(color)}
      strokeWidth={width}
      strokeDasharray={dash}
      strokeLinecap="round"
    />
  );
}

/** Detail drawn from `md` up only (fine marks that are noise under 24 px). */
export function Fine({ children }: { children: ReactNode }) {
  const { tier } = useMaterialFelt();
  return tier === 'sm' ? null : children;
}
