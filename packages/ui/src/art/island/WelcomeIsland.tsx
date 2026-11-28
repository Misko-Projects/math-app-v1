import type { Plot } from '@number-island/shared';
import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { drawFelt, type FeltKind } from '../../widgets/kit/felt-sprites';
import { PlacedBuilding } from '../buildings/BuildingArt';
import { FeltGrainDefs, Stitch } from '../core/felt';
import { paint } from '../core/paint';
import { decorEdgeVars } from '../decor/felt';
import { HANDMADE_DECOR } from '../decor/handmade';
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
 * in front of it sit where they always did. Idle loops are `motion-loop`: reduced motion stops them.
 */

const W = 1600;
const H = 1000;
const HORIZON = 540;

/** The island's plots (grid coordinates): a small rounded island, grass inland. */
const ROWS: readonly [number, number, number][] = [
  [0, 3, 6],
  [1, 1, 8],
  [2, 0, 8],
  [3, 2, 7],
];
const PLOTS: Plot[] = ROWS.flatMap(([y, a, b]) =>
  Array.from({ length: b - a + 1 }, (_, i) => [a + i, y] as Plot),
);
const GRASS = new Set(['3,1', '4,1', '5,1', '6,1', '2,2', '3,2', '4,2', '5,2', '6,2']);
const TERRAIN = new Map<string, TerrainKind>(
  PLOTS.map((p) => [`${p[0]},${p[1]}`, GRASS.has(`${p[0]},${p[1]}`) ? 'grass' : 'sand']),
);
/** Where the island sits in the scene (the grid's own origin is the home's). */
const ISLE = { x: 250, y: 366 };

const HUT_SCALE = 1.6;
const PALM = HANDMADE_DECOR['palm-tree'];
const SAND_EDGES = decorEdgeVars('sand');
const GRASS_EDGES = decorEdgeVars('grass');

/** A point in island units at a plot's bottom-centre plus an offset. */
function at(plot: Plot, dx = 0, dy = 0) {
  const b = plotBox(plot);
  return { x: b.x + b.w / 2 + dx, y: b.y + b.h + dy };
}

function Palm({ plot, dx = 0, s = 1, ground }: { plot: Plot; dx?: number; s?: number; ground: 'sand' | 'grass' }) {
  const p = at(plot, dx);
  return (
    <g
      transform={`translate(${p.x} ${p.y}) scale(${s})`}
      style={ground === 'sand' ? SAND_EDGES : GRASS_EDGES}
      data-part="palm"
    >
      {PALM.draw({ lit: false })}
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

/** The sun's felt rays: short rounded pieces around the sky's sun (stitched like the mockup's). */
function SunRays({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g data-part="sun-rays">
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i * 36 * Math.PI) / 180;
        const r0 = r * 1.5;
        const r1 = r * 1.9;
        return (
          <path
            key={i}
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

/** A far island on the horizon: a low felt mound with a sand rim and two small palms. */
function FarIsland() {
  const rim = 'M70 552C110 512 200 492 290 500C340 506 380 526 396 552Z';
  const top = 'M92 548C130 516 206 502 286 508C330 512 360 528 374 548Z';
  return (
    <g data-part="far-island">
      <path d={rim} fill={paint('sand')} />
      <path d={top} fill="var(--felt-grass)" />
      <Stitch d="M122 540C156 522 212 512 278 516" color="var(--felt-thread)" />
      <g transform="translate(206 526) scale(0.5)" style={GRASS_EDGES}>
        {PALM.draw({ lit: false })}
      </g>
      <g transform="translate(262 530) scale(0.38)" style={GRASS_EDGES}>
        {PALM.draw({ lit: false })}
      </g>
    </g>
  );
}

/** The pier: a felt deck of planks on posts, from the island's right shore out to sea. */
function Pier() {
  const planks = Array.from({ length: 9 }, (_, i) => 1190 + i * 30);
  return (
    <g data-part="pier">
      {[1214, 1290, 1366, 1440].map((x) => (
        <rect key={x} x={x - 7} y={790} width={14} height={62} rx={6} fill={paint('wood-deep')} />
      ))}
      <path d="M1180 768H1462Q1470 768 1470 776V794Q1470 802 1462 802H1180Z" fill={paint('wood')} />
      {planks.slice(1).map((x) => (
        <Stitch key={x} d={`M${x} 772V798`} color="var(--felt-thread)" />
      ))}
    </g>
  );
}

/** A striped felt rowboat with its oars, tied at the end of the pier; it bobs. */
function Rowboat() {
  return (
    <g data-part="rowboat" transform="translate(1318 884)">
      <g className="motion-loop animate-bob">
        <path d="M-40 -46L-18 -6M40 -46L18 -6" stroke={paint('wood-deep')} strokeWidth={7} strokeLinecap="round" />
        <path d="M-70 -24H70Q60 18 0 18Q-60 18 -70 -24Z" fill={paint('coral')} />
        <path d="M-66 -12H66Q63 -4 59 2H-59Q-63 -4 -66 -12Z" fill={paint('paper')} />
        <Stitch d="M-62 -19H62" color="var(--felt-thread)" />
        <Stitch d="M-50 9Q0 14 50 9" color="var(--felt-thread)" />
      </g>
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
  const hut = at([4, 1]);
  return (
    <svg
      ref={svgRef}
      className={className ? `ni-art ni-felt-scene ${className}` : 'ni-art ni-felt-scene'}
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
      <Sky width={W} horizon={HORIZON} lighting="day" sun={{ cx: 1380, cy: 150, r: 52 }} />
      <SunRays cx={1380} cy={150} r={52} />
      <Sea
        width={W}
        top={HORIZON}
        height={H - HORIZON}
        calm={{ ...shallows, ...ISLE }}
        maskCalm={false}
        grain={grain}
      />
      <FarIsland />
      <Pier />
      <Rowboat />
      <g data-layer="island" transform={`translate(${ISLE.x} ${ISLE.y})`}>
        <IslandLand plots={PLOTS} terrain={TERRAIN} grain={grain} />
        <Palm plot={[1, 1]} dx={10} s={1.35} ground="sand" />
        <Palm plot={[7, 2]} dx={-6} s={1.1} ground="sand" />
        {/* The hut at its appliqué tier (as on the build sheet), larger than on the map: its
            stitches keep the scene's thread width (`--felt-u` divided by the scale). */}
        <g
          className="ni-felt-building"
          transform={`translate(${hut.x} ${hut.y}) scale(${HUT_SCALE}) translate(${-hut.x} ${-hut.y})`}
          style={{ ['--felt-u' as string]: u > 0 ? (u / HUT_SCALE).toFixed(3) : 1 / HUT_SCALE }}
        >
          <PlacedBuilding id="driftwood-hut" plot={[4, 1]} stage={3} />
        </g>
        <ShoreSprite kind="crab" x={at([2, 3]).x - 10} y={at([2, 3]).y - 8} s={1.45} grain={grain} />
        <ShoreSprite kind="starfish" x={at([6, 3]).x} y={at([6, 3]).y - 14} s={1.15} grain={grain} rot={-12} />
        <ShoreSprite kind="shell" x={at([1, 2]).x + 4} y={at([1, 2]).y - 4} s={1.05} grain={grain} />
      </g>
    </svg>
  );
}
