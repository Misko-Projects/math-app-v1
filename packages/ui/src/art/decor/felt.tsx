import { createContext, type ReactNode, useContext } from 'react';
import {
  contrastRatio,
  FELT_SCENE,
  feltColor,
  PALETTE,
  type PaletteColor,
} from '../../tokens/tokens';
import { Grain, Stitch } from '../core/felt';
import { paint } from '../core/paint';

/*
 * Decor in felt (05 §11, slice 7). A decoration is a few big felt pieces: no ink outline, no gloss,
 * no grey ground ellipse (the lift is one CSS drop-shadow on the whole decor layer on the map, and
 * on the picture in the tray). A decoration is scenery the child chose (the islander rule, slice
 * 6): a piece whose felt holds 2:1 on the ground it stands on (sand or grass, day and sunset) has
 * no edge; a lighter one gets a thin edge of its own hue, only as dark as 2:1 needs (DECOR_EDGE),
 * drawn in screen px (`--felt-u`), so it is the same thread at every size.
 *
 * Two tiers. On the map a decoration is 9 to 104 px: a clean silhouette of two or three colour
 * pieces, and `.ni-decor-fine` (seams, small parts, deep detail lines) is not drawn. Standalone
 * (the tray, the drag ghost, stories: `.ni-decor-art`) it is appliqué: its biggest piece carries
 * the baked grain and a stitched seam, and the fine parts show.
 */

/**
 * What a decoration is drawn on: the island's sand (and rock) or its grass (and meadow), or `tray`:
 * the paper of a standalone picture (the decor tray's buttons, the drag ghost, cards).
 */
export type DecorGround = 'sand' | 'grass' | 'tray';

/**
 * The decor tray's buttons are paper at this opacity over the island (apps/web DecorTray:
 * `bg-paper/95`; decor.test.ts pins the two together).
 */
export const TRAY_PAPER_ALPHA = 0.95;

/** `fg` at opacity `a` over `bg` (hex colours), as the browser composites it. */
export function over(fg: string, bg: string, a: number): string {
  return mix(bg, fg, a);
}

/** What shows through a tray button: the island's sea, its bands, grass and sand, day and sunset. */
const TRAY_BACKDROPS: readonly string[] = (['day', 'sunset'] as const).flatMap((l) => [
  FELT_SCENE[l].sea,
  FELT_SCENE[l]['sea-band'],
  FELT_SCENE[l]['sea-band-deep'],
  FELT_SCENE[l].grass,
  feltColor('sand', l),
]);

/** Each ground's colours, by day and at sunset. */
export const DECOR_GROUNDS: Readonly<Record<DecorGround, readonly string[]>> = {
  sand: [feltColor('sand', 'day'), feltColor('sand', 'sunset')],
  grass: [FELT_SCENE.day.grass, FELT_SCENE.sunset.grass],
  // The button as it renders: its paper composited over every backdrop it can sit on.
  tray: [
    feltColor('paper', 'day'),
    ...TRAY_BACKDROPS.map((b) => over(feltColor('paper', 'day'), b, TRAY_PAPER_ALPHA)),
  ],
};

/**
 * The contrast a piece's silhouette holds on each ground. On the island a decoration is scenery
 * the child chose: 2:1 (slice 6's islander rule). In the tray the picture is the button's only
 * visible label, so its silhouette holds an icon's 3:1 (06 §7) on the paper button.
 */
export const DECOR_GROUND_CONTRAST: Readonly<Record<DecorGround, number>> = {
  sand: 2,
  grass: 2,
  tray: 3,
};

/** The island grounds' contrast (scenery). */
export const DECOR_MIN_CONTRAST = 2;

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

/** Whether a hex colour holds its ground's contrast there, by day and at sunset. */
export function holdsOnGround(hex: string, ground: DecorGround): boolean {
  return DECOR_GROUNDS[ground].every((g) => contrastRatio(hex, g) >= DECOR_GROUND_CONTRAST[ground]);
}

function edgeOn(c: PaletteColor, ground: DecorGround): string | null {
  if (holdsOnGround(feltColor(c, 'day'), ground) && holdsOnGround(feltColor(c, 'sunset'), ground))
    return null;
  for (let t = 0.05; t <= 1; t += 0.025) {
    const edge = mix(PALETTE[c], PALETTE.ink, t);
    if (holdsOnGround(edge, ground)) return edge;
  }
  return PALETTE.ink;
}

/**
 * Each felt colour's edge on each ground: null where the felt holds its ground's contrast by
 * itself, else the felt mixed toward ink just far enough to reach it (same hue, never darker than
 * needed).
 */
export const DECOR_EDGE: Readonly<
  Record<DecorGround, Readonly<Record<PaletteColor, string | null>>>
> = {
  sand: Object.fromEntries(
    (Object.keys(PALETTE) as PaletteColor[]).map((c) => [c, edgeOn(c, 'sand')]),
  ) as Record<PaletteColor, string | null>,
  grass: Object.fromEntries(
    (Object.keys(PALETTE) as PaletteColor[]).map((c) => [c, edgeOn(c, 'grass')]),
  ) as Record<PaletteColor, string | null>,
  tray: Object.fromEntries(
    (Object.keys(PALETTE) as PaletteColor[]).map((c) => [c, edgeOn(c, 'tray')]),
  ) as Record<PaletteColor, string | null>,
};

/**
 * The edge colours as CSS variables (`--de-<colour>`, `none` where none is needed), set on a
 * placed piece for the ground under it, and on a standalone picture for the tray's paper.
 */
export function decorEdgeVars(ground: DecorGround): Record<string, string> {
  return Object.fromEntries(
    Object.entries(DECOR_EDGE[ground]).map(([c, e]) => [`--de-${c}`, e ?? 'none']),
  );
}

/** A felt piece's paint: its colour and, where its ground needs one, its thin same-hue edge. */
export function filled(fill: PaletteColor, _width?: number) {
  return {
    fill: paint(fill),
    stroke: `var(--de-${fill}, none)`,
    className: 'ni-decor-edge',
    strokeLinejoin: 'round' as const,
    strokeLinecap: 'round' as const,
  };
}

/** Where a decoration is drawn: the grain id of its picture (null on the map: no grain there). */
const DecorGrain = createContext<string | null>(null);

/** The grain id of the standalone picture a piece is drawn in (null on the map). */
export function useDecorGrain(): string | null {
  return useContext(DecorGrain);
}

export function DecorGrainProvider({ id, children }: { id: string; children: ReactNode }) {
  return <DecorGrain.Provider value={id}>{children}</DecorGrain.Provider>;
}

/**
 * A decoration's biggest felt piece: the felt shape, the grain over it (standalone only) and a
 * stitched seam (standalone only). `seam` is the stitch's own path, inside the piece; its thread is
 * cream on a darker felt and the piece's deep shade on a light one.
 */
export function FeltPiece({
  d,
  fill,
  seam,
  thread,
}: {
  d: string;
  fill: PaletteColor;
  seam?: string;
  thread?: PaletteColor;
}) {
  const grain = useContext(DecorGrain);
  return (
    <>
      <path d={d} {...filled(fill)} />
      {grain ? (
        <g className="ni-decor-fine">
          <Grain d={d} id={grain} />
        </g>
      ) : null}
      {seam ? <Seam d={seam} thread={thread ?? seamThread(fill)} /> : null}
    </>
  );
}

/** Light felt takes a darker thread; everything else the cream thread. */
const LIGHT_FELT = new Set<PaletteColor>([
  'cloud',
  'paper',
  'pebble',
  'sand',
  'horizon',
  'sky-light',
  'foam',
  'sunshine-light',
  'leaf-light',
  'shallows',
  'sky',
  'sand-shadow',
]);

/** The thread a seam on a felt colour is sewn in. */
export function seamThread(fill: PaletteColor): PaletteColor {
  if (LIGHT_FELT.has(fill)) return fill === 'leaf-light' ? 'leaf-deep' : 'wood';
  return 'cloud';
}

/** A stitched seam, drawn only at the standalone tier (in screen px, `--felt-u`). */
export function Seam({ d, thread = 'cloud' }: { d: string; thread?: PaletteColor }) {
  return (
    <g className="ni-decor-fine">
      <Stitch d={d} color={paint(thread)} />
    </g>
  );
}
