import type { Plot } from '@number-island/shared';
import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { drawFelt, type FeltKind } from '../../widgets/kit/felt-sprites';
import { PlacedBuilding } from '../buildings/BuildingArt';
import { BuildingGrain } from '../buildings/parts';
import { FeltGrainDefs, Stitch } from '../core/felt';
import { FeltPalm } from '../core/feltPalm';
import { paint } from '../core/paint';
import { HALO_REACH, insideLoops, landLoops, plotBox, type TerrainKind } from './geometry';
import { IslandLand, shallowsPath } from './IslandLand';
import { CALM_MARGIN, Sea } from './Sea';
import { Sky } from './Sky';

/*
 * The island behind Welcome, "Who is playing?" and the guide chooser (05 §11, slice 7): the first
 * picture a child sees, in the same felt world as the home. It is built from the home's own pieces
 * and tokens (Sky with its cloud bank and clouds, the Sea with its bands and thread waves, the land
 * with its sand rim, stitched shallows, grain and grass), a slice-5 felt hut, the felt palm, and
 * slice-3 felt shore sprites; the sun's rays, the far island, the pier and the rowboat are new felt
 * pieces. Its viewBox and framing are the old scene's (1600 × 1000, xMidYMax slice), so the cards
 * in front of it sit where they always did. The island is a long low strip along the bottom: the
 * hut stands at its left end and the palm at its right, where they show beside the cards of all
 * three screens at 960 × 600 and 1280 × 800, and the shore sprites sit on the sand below the cards.
 * The sea and clouds stand still here (no drift or glints: the picker's raster, slice 7); the palm's
 * sway and the boat's bob are `motion-loop`, so reduced motion stops them.
 */

const W = 1600;
const H = 1000;
const HORIZON = 540;

/** The island's plots (grid coordinates): a long low island along the bottom, grass inland. */
const ROWS: readonly [number, number, number][] = [
  [0, 0, 14],
  [1, 0, 12],
  [2, 0, 11],
];
const PLOTS: Plot[] = ROWS.flatMap(([y, a, b]) =>
  Array.from({ length: b - a + 1 }, (_, i) => [a + i, y] as Plot),
);
const GRASS = new Set(
  [3, 4, 5, 6, 7, 8, 9, 10]
    .map((x) => `${x},0`)
    .concat([2, 3, 4, 5, 6, 7, 8, 9, 10].map((x) => `${x},1`)),
);
const TERRAIN = new Map<string, TerrainKind>(
  PLOTS.map((p) => [`${p[0]},${p[1]}`, GRASS.has(`${p[0]},${p[1]}`) ? 'grass' : 'sand']),
);
/** Where the island sits in the scene (the grid's own origin is the home's). */
const ISLE = { x: -70, y: 540 };

const HUT_SCALE = 1.6;

/** A point in island units at a plot's bottom-centre plus an offset. */
function at(plot: Plot, dx = 0, dy = 0) {
  const b = plotBox(plot);
  return { x: b.x + b.w / 2 + dx, y: b.y + b.h + dy };
}

/** The island's one felt palm, swaying (core/feltPalm). */
function Palm({ x, y, h }: { x: number; y: number; h: number }) {
  return (
    <g
      data-part="palm"
      className="motion-loop art-loop"
      style={{
        animation: 'var(--animate-sway)',
        transformOrigin: '50% 100%',
        transformBox: 'fill-box',
      }}
    >
      <FeltPalm x={x} y={y} h={h} />
    </g>
  );
}

/** A slice-3 felt shore sprite (64 units a side), its bottom-centre at x, y. */
function ShoreSprite({
  kind,
  x,
  y,
  s,
  grain,
  rot = 0,
}: {
  kind: FeltKind;
  x: number;
  y: number;
  s: number;
  grain: string;
  rot?: number;
}) {
  return (
    <g
      className="ni-welcome-sprite"
      transform={`translate(${x - 32 * s} ${y - 58 * s}) scale(${s}) rotate(${rot} 32 32)`}
      data-sprite={kind}
    >
      {drawFelt(kind, 'a', grain, 0)}
    </g>
  );
}

const RAY_DEGREES = [0, 36, 72, 108, 144, 180, 216, 252, 288, 324];

/** The sun's felt rays: short rounded pieces around the sky's sun (stitched like the mockup's). */
function SunRays({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g data-part="sun-rays">
      {RAY_DEGREES.map((deg) => {
        const a = (deg * Math.PI) / 180;
        const r0 = r * 1.5;
        const r1 = r * 1.9;
        return (
          <path
            key={deg}
            d={`M${cx + Math.cos(a) * r0} ${cy + Math.sin(a) * r0}L${cx + Math.cos(a) * r1} ${cy + Math.sin(a) * r1}`}
            stroke={paint('sunshine')}
            strokeWidth={9}
            strokeLinecap="round"
          />
        );
      })}
    </g>
  );
}

/** A far island on the horizon, right of the cards: a low felt mound with two small palms. */
function FarIsland() {
  const rim = 'M1290 552C1322 516 1394 500 1466 506C1506 510 1538 528 1552 552Z';
  const top = 'M1308 548C1338 520 1398 508 1462 512C1496 516 1520 530 1532 548Z';
  return (
    <g data-part="far-island">
      <path d={rim} fill={paint('sand')} />
      <path d={top} fill="var(--felt-grass)" />
      <Stitch d="M1332 541C1360 526 1404 518 1458 522" color="var(--felt-thread)" />
      <FeltPalm x={1392} y={526} h={42} />
      <FeltPalm x={1440} y={530} h={32} />
    </g>
  );
}

/**
 * The pier: one felt deck from the island's lower right shore out to sea, sewn into planks (a
 * stitch along each edge and a short stitch between planks, as on the mockup), on felt posts.
 */
function Pier() {
  const y0 = 866;
  const y1 = 902;
  const planks = Array.from({ length: 10 }, (_, i) => 1300 + i * 28);
  return (
    <g data-part="pier">
      {[1330, 1420, 1510, 1590].map((x) => (
        <rect
          key={x}
          x={x - 8}
          y={y1 - 8}
          width={16}
          height={56}
          rx={7}
          fill={paint('wood-deep')}
        />
      ))}
      <path d={`M1270 ${y0}H1640V${y1}H1270Z`} fill={paint('wood')} />
      <Stitch d={`M1276 ${y0 + 6}H1640M1276 ${y1 - 6}H1640`} color={paint('wood-deep')} />
      {planks.map((x) => (
        <Stitch key={x} d={`M${x} ${y0 + 12}V${y1 - 12}`} color={paint('wood-deep')} />
      ))}
    </g>
  );
}

/** The rowboat's own drawing, centred on 0,0 (it bobs; reduced motion stops it). */
function RowboatShape() {
  return (
    <g className="motion-loop animate-bob">
      <path d="M-70 -24H70Q60 18 0 18Q-60 18 -70 -24Z" fill={paint('coral')} />
      <path d="M-66 -12H66Q63 -4 59 2H-59Q-63 -4 -66 -12Z" fill={paint('paper')} />
      <Stitch d="M-62 -19H62" color="var(--felt-thread)" />
      <Stitch d="M-50 9Q0 14 50 9" color="var(--felt-thread)" />
    </g>
  );
}

/**
 * The welcome island's felt rowboat on its own (the placement adventure's beach: the boat that
 * left the boxes). Decorative.
 */
export function FeltRowboat({ width, className }: { width: number; className?: string }) {
  return (
    <svg
      viewBox="-74 -28 148 50"
      width={width}
      height={(width * 50) / 148}
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <RowboatShape />
    </svg>
  );
}

/** A striped felt rowboat moored by the pier; it bobs. */
function Rowboat() {
  return (
    <g data-part="rowboat" transform="translate(1392 966)">
      <RowboatShape />
    </g>
  );
}

export interface WelcomeIslandProps {
  /** Accessible name (the scene is a picture: role img). */
  title: string;
  className?: string;
}

/** The felt island behind the first-run and picker screens (1600 × 1000, xMidYMax slice). */
export function WelcomeIsland({ title, className }: WelcomeIslandProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const grain = `welcome-grain-${uid}`;
  const titleId = `island-scene-title-${uid}`;
  const shallows = useMemo(() => {
    const reach = landLoops(PLOTS, HALO_REACH + CALM_MARGIN);
    return {
      path: shallowsPath(PLOTS),
      near: (x: number, y: number) => insideLoops(reach, x, y),
    };
  }, []);
  // Scene units per CSS px, so stitches are the same thread at every viewport (core/felt).
  const svgRef = useRef<SVGSVGElement>(null);
  const [u, setU] = useState(0);
  const measure = useCallback(() => {
    const m = svgRef.current?.getScreenCTM();
    if (!m) return;
    const px = Math.hypot(m.a, m.b);
    if (px > 0) setU((prev) => (Math.abs(prev - 1 / px) > 1e-3 ? 1 / px : prev));
  }, []);
  useLayoutEffect(() => {
    measure();
    const svg = svgRef.current;
    if (!svg || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [measure]);
  const hut = at([0, 0]);
  return (
    <svg
      ref={svgRef}
      className={className ? `ni-felt-scene ${className}` : 'ni-felt-scene'}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMax slice"
      role="img"
      aria-labelledby={titleId}
      xmlns="http://www.w3.org/2000/svg"
      style={{ ['--felt-u' as string]: u > 0 ? u.toFixed(3) : 1 }}
      data-scene="welcome"
    >
      <title id={titleId}>{title}</title>
      <defs>
        <FeltGrainDefs id={grain} />
      </defs>
      <Sky width={W} horizon={HORIZON} lighting="day" still sun={{ cx: 1380, cy: 150, r: 52 }} />
      <SunRays cx={1380} cy={150} r={52} />
      <Sea
        width={W}
        top={HORIZON}
        height={H - HORIZON}
        calm={{ ...shallows, ...ISLE }}
        maskCalm={false}
        still
        grain={grain}
      />
      <FarIsland />
      <Pier />
      <Rowboat />
      <g data-layer="island" transform={`translate(${ISLE.x} ${ISLE.y})`}>
        <IslandLand plots={PLOTS} terrain={TERRAIN} grain={grain} />
        <Palm x={at([14, 0]).x - 2} y={at([14, 0]).y - 6} h={150} />
        {/* The hut at its appliqué tier (as on the build sheet), larger than on the map: its
            stitches keep the scene's thread width (`--felt-u` divided by the scale). */}
        <g
          className="ni-felt-building"
          transform={`translate(${hut.x} ${hut.y}) scale(${HUT_SCALE}) translate(${-hut.x} ${-hut.y})`}
          style={{ ['--felt-u' as string]: u > 0 ? (u / HUT_SCALE).toFixed(3) : 1 / HUT_SCALE }}
        >
          <BuildingGrain.Provider value={grain}>
            <PlacedBuilding id="driftwood-hut" plot={[0, 0]} stage={3} />
          </BuildingGrain.Provider>
        </g>
        {/* On the sand below the cards (their lower edge is y 875 at 960 × 600, 819 at 1280 × 800). */}
        <ShoreSprite kind="crab" x={at([3, 2]).x} y={at([3, 2]).y - 6} s={1.2} grain={grain} />
        <ShoreSprite
          kind="starfish"
          x={at([7, 2]).x}
          y={at([7, 2]).y - 8}
          s={1.05}
          grain={grain}
          rot={-12}
        />
        <ShoreSprite kind="shell" x={at([10, 2]).x} y={at([10, 2]).y - 6} s={1} grain={grain} />
      </g>
    </svg>
  );
}
