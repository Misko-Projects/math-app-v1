import type { PaletteColor } from '../../tokens/tokens';
import { paint } from '../core/paint';
import { FeltPiece, filled, Seam } from './felt';
import { type DecorDef, decor, G1, Glow, LightPool, Loop, MIN_LINE } from './kit';

/*
 * Decorations redrawn by hand in felt (slice 7): a few big felt pieces each, the biggest one with
 * grain and a stitched seam (standalone only), no outlines, no gloss, no ground shadow. On the map
 * each reads as a silhouette of two or three colour pieces; `ni-decor-fine` parts (veins, small
 * parts, the umbrella's bucket) show only in the tray and stories.
 */

const f = (n: number) => Number(n.toFixed(2));

/** A frond: a pointed leaf from (cx, cy) at `angle` degrees, `len` long, drooping at the tip. */
function frondPath(cx: number, cy: number, angle: number, len: number, w: number) {
  const a = (angle * Math.PI) / 180;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const tip = { x: cx + ux * len, y: cy + uy * len + len * 0.22 };
  const mid = { x: cx + ux * len * 0.5, y: cy + uy * len * 0.5 - len * 0.04 };
  const nx = -uy;
  const ny = ux;
  const d = `M${f(cx)} ${f(cy)}Q${f(mid.x + nx * w)} ${f(mid.y + ny * w)} ${f(tip.x)} ${f(tip.y)}Q${f(mid.x - nx * w * 0.55)} ${f(mid.y - ny * w * 0.55)} ${f(cx)} ${f(cy)}Z`;
  const vein = `M${f(cx + ux * 6)} ${f(cy + uy * 6)}Q${f(mid.x + nx * w * 0.2)} ${f(mid.y + ny * w * 0.2)} ${f(cx + (tip.x - cx) * 0.86)} ${f(cy + (tip.y - cy) * 0.86)}`;
  return { d, vein };
}

const CROWN = { x: 4, y: -112 };
const BACK_FRONDS = [-150, -112, -70, -30].map((a) => frondPath(CROWN.x, CROWN.y, a, 40, 9));
const FRONT_FRONDS = [-176, -136, 8, 40, 150].map((a, i) =>
  frondPath(CROWN.x, CROWN.y, a, i === 2 || i === 3 ? 46 : 44, 10),
);

const palmTree = decor(
  [1, 1],
  -150,
  -16,
  'island',
  () => (
    <g>
      <Loop kind="sway" origin="50% 100%">
        {BACK_FRONDS.map((p) => (
          <path key={p.d} d={p.d} {...filled('leaf-deep')} />
        ))}
        <FeltPiece
          d={`M-8 ${G1}Q-18 -70 0 -110L9 -108Q-4 -70 8 ${G1}Z`}
          fill="wood"
          seam={`M0 ${G1 - 4}Q-10 -70 4 -104`}
          thread="wood-deep"
        />
        {FRONT_FRONDS.map((p, i) => (
          <g key={p.d}>
            <path d={p.d} {...filled('leaf')} />
            {i === 2 || i === 0 ? <Seam d={p.vein} thread="leaf-light" /> : null}
          </g>
        ))}
        <circle cx={-1} cy={-106} r={6} {...filled('wood-deep')} />
        <circle cx={9} cy={-105} r={6} {...filled('wood-deep')} />
      </Loop>
    </g>
  ),
  true,
);

function Tulip({ x, y, h, color }: { x: number; y: number; h: number; color: PaletteColor }) {
  const top = y - h;
  return (
    <g>
      <path
        d={`M${x} ${y}V${top + 6}`}
        stroke={paint('leaf-deep')}
        strokeWidth={MIN_LINE}
        strokeLinecap="round"
      />
      <g className="ni-decor-fine">
        <path d={`M${x} ${y - 1}q-11 -6 -10 -18q9 5 10 16z`} {...filled('leaf')} />
      </g>
      <path
        d={`M${x - 8} ${top - 5}q0 13 8 13q8 0 8 -13l-4 4l-4 -6.5l-4 6.5z`}
        {...filled(color)}
      />
    </g>
  );
}

const BED = 'M-42 -30c0-9 19-14 42-14s42 5 42 14s-19 13-42 13s-42-4-42-13z';

const tulipPatch = decor([1, 1], -78, -14, 'island', () => (
  <g>
    <FeltPiece
      d={BED}
      fill="wood-deep"
      seam="M-34 -30c0-6 15-10 34-10s34 4 34 10s-15 9-34 9s-34-3-34-9z"
      thread="wood"
    />
    <Tulip x={-24} y={-36} h={28} color="coral" />
    <Tulip x={0} y={-39} h={34} color="sunshine" />
    <Tulip x={24} y={-36} h={29} color="sun" />
    <Tulip x={-12} y={-25} h={23} color="sunshine" />
    <Tulip x={13} y={-25} h={24} color="coral" />
  </g>
));

/** A lantern on a post: navy felt housing with a pane of glass sewn in; lit at sunset. */
function Lantern({ x, y, lit }: { x: number; y: number; lit: boolean }) {
  return (
    <g>
      {lit ? <Glow x={x} y={y + 12} r={32} /> : null}
      <path d={`M${x - 13} ${y + 4}l4-10h18l4 10z`} {...filled('sea-dark')} />
      <circle cx={x} cy={y - 10} r={3.5} {...filled('sunshine')} />
      <FeltPiece
        d={`M${x - 11} ${y + 3}h22l-2 24h-18z`}
        fill="sea-dark"
        seam={`M${x - 8.5} ${y + 5.5}h17l-1.8 19.5h-13.4z`}
        thread="cloud"
      />
      <path
        d={`M${x - 4.5} ${y + 9.5}h9l-0.9 11.5h-7.2z`}
        fill={paint(lit ? 'sunshine-light' : 'sky-light')}
      />
    </g>
  );
}

const lampPost = decor([1, 1], -136, -16, 'island', ({ lit }) => (
  <g>
    {lit ? <LightPool rx={30} /> : null}
    <path d={`M-12 ${G1 + 2}v-6c0-4 4-7 8-7h8c4 0 8 3 8 7v6z`} {...filled('sea-dark')} />
    <rect x={-3.5} y={-96} width={7} height={70} rx={3.5} fill={paint('sea-dark')} />
    <Lantern x={0} y={-120} lit={lit} />
  </g>
));

/** One sail: a wood spar with a cream cloth sewn to it. */
function Sail({ angle }: { angle: number }) {
  return (
    <g transform={`rotate(${angle})`}>
      <path d="M3 -46h14v34H3z" {...filled('paper')} />
      <Seam d="M10 -43v28" thread="wood" />
      <rect x={-3} y={-48} width={6} height={44} rx={3} {...filled('wood')} />
    </g>
  );
}

const windmill = decor(
  [1, 1],
  -158,
  -16,
  'island',
  () => (
    <g>
      <FeltPiece
        d={`M-23 ${G1 + 3}l8-74h30l8 74z`}
        fill="paper"
        seam={`M-15 ${G1 - 2}l6-62M15 ${G1 - 2}l-6-62`}
        thread="wood"
      />
      <path d={`M-8 ${G1 + 3}v-15a8 8 0 0 1 16 0v15z`} {...filled('wood-deep')} />
      <path d="M-21 -96c2-15 10-23 21-23s19 8 21 23z" {...filled('coral')} />
      <rect x={-24} y={-100} width={48} height={7} rx={3.5} {...filled('coral-deep')} />
      <g transform="translate(0 -106)">
        <Loop kind="spin">
          <Sail angle={0} />
          <Sail angle={90} />
          <Sail angle={180} />
          <Sail angle={270} />
        </Loop>
      </g>
      <circle cx={0} cy={-106} r={6.5} {...filled('sunshine')} />
    </g>
  ),
  true,
);

const APEX = { x: -4, y: -112 };
const RIB_N = 6;
const RIBS = Array.from({ length: RIB_N + 1 }, (_, i) => {
  const x = -46 + (i * 86) / RIB_N;
  const u = (x - APEX.x) / 43;
  return { x: f(x), y: f(-80 + 7 * (1 - u * u)) };
});
const SCALLOP = f((86 / RIB_N / 2) * 1.08);
const CANOPY = `M${APEX.x} ${APEX.y}L${RIBS[0]?.x} ${RIBS[0]?.y}${RIBS.slice(1)
  .map((p) => `A${SCALLOP} ${SCALLOP} 0 0 0 ${p.x} ${p.y}`)
  .join('')}Z`;

const beachUmbrella = decor([1, 1], -120, -16, 'beach', () => (
  <g>
    <path
      d={`M9 ${G1}L-3 -106`}
      stroke={paint('wood-deep')}
      strokeWidth={6}
      strokeLinecap="round"
    />
    {/* The canopy: one coral piece, a cream panel sewn on every other gore, a hem stitch. */}
    <FeltPiece d={CANOPY} fill="coral" />
    {RIBS.slice(0, -1).map((p, i) => {
      if (i % 2 === 0) return null;
      const q = RIBS[i + 1] as { x: number; y: number };
      const inset = (v: { x: number; y: number }) => ({
        x: f(APEX.x + (v.x - APEX.x) * 0.9),
        y: f(APEX.y + (v.y - APEX.y) * 0.9),
      });
      const a = inset(p);
      const b = inset(q);
      return (
        <path
          key={`${p.x},${p.y}`}
          d={`M${APEX.x} ${APEX.y + 6}L${a.x} ${a.y}A${SCALLOP * 0.9} ${SCALLOP * 0.9} 0 0 0 ${b.x} ${b.y}Z`}
          fill={paint('paper')}
        />
      );
    })}
    <Seam d={`M-40 -84Q-4 -72 34 -84`} thread="cloud" />
    <circle cx={APEX.x} cy={APEX.y - 2} r={4.5} {...filled('sunshine')} />
    <g className="ni-decor-fine">
      <path d="M20 -42h20l-3.5 17h-13z" {...filled('sea')} />
      <path
        d="M22 -42q8-11 16 0"
        fill="none"
        stroke={paint('sea-dark')}
        strokeWidth={MIN_LINE}
        strokeLinecap="round"
      />
    </g>
  </g>
));

/** A felt starfish (the slice-3 sprite's soft star, flat). */
function starPath(x: number, y: number, r: number, rot: number) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = ((-90 + rot + i * 36) * Math.PI) / 180;
    const rr = i % 2 === 0 ? r : r * 0.5;
    return { x: f(x + Math.cos(a) * rr), y: f(y + Math.sin(a) * rr * 0.78) };
  });
  let d = `M${pts[0]?.x} ${pts[0]?.y}`;
  for (let i = 1; i <= 10; i++) {
    const p = pts[i % 10] as { x: number; y: number };
    d += i % 2 === 1 ? `Q${p.x} ${p.y}` : ` ${p.x} ${p.y}`;
  }
  return d;
}

const POOL_RIM = 'M-44 -33c0-14 20-23 44-23s44 9 44 23s-20 20-44 20s-44-6-44-20z';
const POOL_WATER = 'M-35 -34c0-9 16-15 35-15s35 6 35 15s-16 13-35 13s-35-4-35-13z';

const tidePool = decor(
  [1, 1],
  -66,
  -10,
  'beach',
  () => (
    <g>
      <path d="M-40 -46c0-10 8-17 18-17s16 7 16 17z" {...filled('pebble-deep')} />
      <path d="M18 -48c0-5 4-8 9-8s9 3 9 8z" {...filled('pebble-deep')} />
      <path d={POOL_RIM} {...filled('pebble-deep')} />
      <FeltPiece
        d={POOL_WATER}
        fill="shallows"
        seam="M-27 -34c0-6 12-10 27-10s27 4 27 10s-12 8-27 8s-27-3-27-8z"
        thread="sea-deep"
      />
      <g transform="translate(-20 -30)" className="ni-decor-fine">
        <Loop kind="sway" origin="50% 100%">
          <path
            d="M0 0q-4-8 0-14t0-12M6 0q4-7 1-14"
            fill="none"
            stroke={paint('leaf-deep')}
            strokeWidth={MIN_LINE + 0.5}
            strokeLinecap="round"
          />
        </Loop>
      </g>
      <path d={starPath(13, -35, 11, 12)} {...filled('sun')} />
    </g>
  ),
  true,
);

/** The hand-made decorations, by id (they replace the shimmed drawings in the catalog). */
export const HANDMADE_DECOR = {
  'palm-tree': palmTree,
  'tulip-patch': tulipPatch,
  'lamp-post': lampPost,
  windmill,
  'beach-umbrella': beachUmbrella,
  'tide-pool': tidePool,
} as const satisfies Record<string, DecorDef>;
