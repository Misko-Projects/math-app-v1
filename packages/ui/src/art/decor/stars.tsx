import type { PaletteColor } from '../../tokens/tokens';
import { paint } from '../core/paint';
import { FeltPiece, filled } from './felt';
import { bumpyBlob, type DecorDef, decor, Glow, LightPool, Line, MIN_LINE, Twinkle } from './kit';

/*
 * Puzzle Tower star decor (05 §4 W13: star shards buy rare decor): the island's rarest pieces, in
 * felt (slice 7). Flat felt pieces (no facets or gloss: the grain and lift carry the light), the
 * biggest with grain and a seam in the tray; lamps glow at sunset; glints only standalone.
 */

const f = (n: number) => Number(n.toFixed(2));

function starPath(cx: number, cy: number, r: number, inner: number, rot = -8) {
  return `M${Array.from({ length: 10 }, (_, i) => {
    const a = ((-90 + rot + i * 36) * Math.PI) / 180;
    const rr = i % 2 === 0 ? r : inner;
    return `${f(cx + Math.cos(a) * rr)} ${f(cy + Math.sin(a) * rr)}`;
  }).join('L')}Z`;
}

const MOSAIC: PaletteColor[] = ['shallows', 'sea', 'leaf-light', 'sunshine-light', 'sky', 'sea'];

function wedge(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) {
  const p = (r: number, a: number) => `${f(cx + Math.cos(a) * r)} ${f(cy + Math.sin(a) * r)}`;
  return `M${p(r0, a0)}L${p(r1, a0)}A${r1} ${r1} 0 0 1 ${p(r1, a1)}L${p(r0, a1)}A${r0} ${r0} 0 0 0 ${p(r0, a0)}Z`;
}

const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

const seaGlassMosaic = decor(
  [1, 1],
  -112,
  -16,
  'stars',
  () => {
    const cx = 0;
    const cy = -72;
    const rings = [
      { r0: 11, r1: 19, n: 6, off: 0 },
      { r0: 20.5, r1: 28, n: 9, off: 0.13 },
    ];
    const gap = 0.09;
    return (
      <g>
        <path d="M-22 -24v-10c0-3 2-5 5-5h34c3 0 5 2 5 5v10z" {...filled('pebble-deep')} />
        <FeltPiece
          d={circle(cx, cy, 34)}
          fill="pebble"
          seam={circle(cx, cy, 31)}
          thread="pebble-deep"
        />
        <circle cx={cx} cy={cy} r={29} fill={paint('sea-deep')} />
        {rings.flatMap((ring, ri) =>
          Array.from({ length: ring.n }, (_, i) => {
            const a0 = ((i + ring.off) / ring.n) * Math.PI * 2 + gap;
            const a1 = ((i + 1 + ring.off) / ring.n) * Math.PI * 2 - gap;
            const color = MOSAIC[(i * 2 + ri * 3) % MOSAIC.length] ?? 'sky';
            return (
              <path
                key={`${ring.r0}-${a0.toFixed(3)}`}
                d={wedge(cx, cy, ring.r0, ring.r1, a0, a1)}
                fill={paint(color)}
              />
            );
          }),
        )}
        <path d={starPath(cx, cy, 10, 4.6, 0)} fill={paint('sunshine')} />
        <g className="ni-decor-fine">
          <Twinkle x={20} y={-98} r={5} className="motion-loop art-loop art-glint" />
        </g>
      </g>
    );
  },
  true,
);

const starStatue = decor(
  [1, 1],
  -142,
  -16,
  'stars',
  ({ lit }) => (
    <g>
      <path d="M-28 -24v-8c0-2 2-4 4-4h48c2 0 4 2 4 4v8z" {...filled('pebble-deep')} />
      <path d="M-15 -36v-32h30v32z" {...filled('pebble')} />
      <path d="M-20 -68v-7h40v7z" {...filled('pebble-deep')} />
      {lit ? <Glow x={0} y={-104} r={42} /> : null}
      <FeltPiece
        d={starPath(0, -104, 31, 14.5)}
        fill="sunshine"
        seam={starPath(0, -104, 21, 10)}
        thread="sunshine-light"
      />
      <g className="ni-decor-fine">
        <Twinkle x={-30} y={-126} r={5.5} className="motion-loop art-loop art-glint" />
      </g>
    </g>
  ),
  true,
);

function Crystal({
  x,
  y,
  w,
  h,
  lean,
  light,
  dark,
  main = false,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  lean: number;
  light: PaletteColor;
  dark: PaletteColor;
  main?: boolean;
}) {
  const tip = y - h - w * 0.75;
  const whole = `M${x - w / 2} ${y}V${y - h}L${x} ${tip}L${x + w / 2} ${y - h}V${y}Z`;
  return (
    <g transform={`rotate(${lean} ${x} ${y})`}>
      {main ? (
        <FeltPiece
          d={whole}
          fill={light}
          seam={`M${x - w * 0.2} ${y - 4}V${y - h + 2}`}
          thread="sea-deep"
        />
      ) : (
        <path d={whole} {...filled(light)} />
      )}
      <path d={`M${x} ${tip}L${x + w / 2} ${y - h}V${y}H${x}Z`} fill={paint(dark)} />
    </g>
  );
}

const crystalTower = decor(
  [1, 1],
  -146,
  -16,
  'stars',
  ({ lit }) => (
    <g>
      {lit ? <Glow x={0} y={-86} r={40} /> : null}
      <Crystal x={-17} y={-34} w={15} h={40} lean={-14} light="sky" dark="sea" />
      <Crystal x={18} y={-34} w={16} h={50} lean={13} light="shallows" dark="sea" />
      <Crystal x={0} y={-34} w={22} h={84} lean={0} light="shallows" dark="sea" main />
      <path d={bumpyBlob(0, -30, 32, 8, 9, 1.05)} {...filled('pebble-deep')} />
      <g className="ni-decor-fine">
        <Twinkle x={-4} y={-130} r={6} className="motion-loop art-loop art-glint" />
      </g>
    </g>
  ),
  true,
);

const telescope = decor(
  [1, 1],
  -118,
  -16,
  'stars',
  () => (
    <g>
      <path
        d="M0 -62L-24 -25M0 -62L24 -25M0 -62L4 -21"
        stroke={paint('wood')}
        strokeWidth={6}
        strokeLinecap="round"
      />
      <g transform="rotate(-32 0 -66)">
        <path d="M-37 -70h9v8h-9z" fill={paint('sea-dark')} />
        <FeltPiece
          d="M-28 -72L30 -77V-55L-28 -60Z"
          fill="sunshine"
          seam="M-24 -66L26 -66.5"
          thread="wood"
        />
        <path d="M-10 -73.6v15.2M12 -75.5v19" stroke={paint('sunshine-deep')} strokeWidth={5} />
        <ellipse cx={31} cy={-66} rx={4.5} ry={11.5} fill={paint('sea-deep')} />
      </g>
      <circle cx={0} cy={-64} r={6} fill={paint('sea-dark')} />
      <g className="ni-decor-fine">
        <Twinkle x={40} y={-108} r={6.5} className="motion-loop art-loop art-glint" />
      </g>
    </g>
  ),
  true,
);

const MOON = 'M21.5 -100.99A15 15 0 1 0 21.5 -75.01A13.5 13.5 0 0 1 21.5 -100.99Z';

const moonLamp = decor([1, 1], -130, -16, 'stars', ({ lit }) => (
  <g>
    {lit ? <LightPool x={2} rx={34} /> : null}
    <path d="M-19 -24v-6c0-3 3-6 7-6h8c4 0 7 3 7 6v6z" fill={paint('sea-dark')} />
    <rect x={-11.5} y={-106} width={7} height={72} rx={3.5} fill={paint('sea-dark')} />
    <path
      d="M-8 -106q0-14 14-14q12 0 12 12"
      fill="none"
      stroke={paint('sea-dark')}
      strokeWidth={6}
      strokeLinecap="round"
    />
    {lit ? <Glow x={14} y={-88} r={32} /> : null}
    <Line d="M18 -108v6" color="wood-deep" />
    <FeltPiece
      d={MOON}
      fill={lit ? 'sunshine-light' : 'paper'}
      seam="M16 -96A10 10 0 0 0 16 -80"
      thread="sunshine-deep"
    />
    <path d="M30 -110v10" stroke={paint('wood-deep')} strokeWidth={MIN_LINE} />
    <path
      d="M30 -99l2.2 4.4l4.8.6l-3.5 3.2l1 4.8l-4.5-2.4l-4.5 2.4l1-4.8l-3.5-3.2l4.8-.6z"
      {...filled(lit ? 'sunshine-light' : 'sunshine')}
    />
  </g>
));

export const STAR_DECOR = {
  'sea-glass-mosaic': seaGlassMosaic,
  'star-statue': starStatue,
  'crystal-tower': crystalTower,
  telescope,
  'moon-lamp': moonLamp,
} satisfies Record<string, DecorDef>;
