import type { PaletteColor } from '../../tokens/tokens';
import { paint } from '../core/paint';
import { FeltPiece, filled, Seam, seamThread } from './felt';
import {
  bumpyBlob,
  type DecorDef,
  decor,
  G1,
  Glow,
  Line,
  Loop,
  MIN_LINE,
  quadAt,
  scallopFan,
  Twinkle,
} from './kit';

/*
 * Festival decor (05 §7): earned at festivals, and the rainbow arch revealed by the Storm Watch
 * co-op event, in felt (slice 7). Lanterns are lit at sunset (a glow halo, so lit reads by shape
 * too). Big felt pieces, the biggest with grain and a seam in the tray; strings and ribs are never
 * hairlines (MIN_LINE); no outlines, gloss or ground shadows.
 */

const f = (n: number) => Number(n.toFixed(2));

type LanternShape = 'round' | 'tall' | 'drum';

/** A felt paper lantern hanging from (x, y), navy caps; lit, it glows warm. */
function PaperLantern({
  x,
  y,
  cord,
  color,
  lit,
  shape = 'round',
  delay = 0,
  main = false,
}: {
  x: number;
  y: number;
  cord: number;
  color: PaletteColor;
  lit: boolean;
  shape?: LanternShape;
  delay?: number;
  /** The piece's biggest lantern: grain and a seam down its middle in the tray. */
  main?: boolean;
}) {
  const ry = shape === 'tall' ? 15 : shape === 'drum' ? 10 : 12;
  const rx = shape === 'tall' ? 9.5 : shape === 'drum' ? 12 : 11;
  const cy = cord + 4 + ry;
  const fill: PaletteColor = lit ? 'sunshine-light' : color;
  const body = `M${-rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;
  return (
    <g transform={`translate(${x} ${y})`}>
      <Loop kind="sway" origin="50% 0%" delay={delay}>
        {lit ? <Glow x={0} y={cy} r={rx * 2.4} /> : null}
        <path d={`M0 0v${cord + 2}`} stroke={paint('wood-deep')} strokeWidth={MIN_LINE} />
        {main ? (
          <FeltPiece d={body} fill={fill} seam={`M0 ${cy - ry + 4}V${cy + ry - 4}`} />
        ) : (
          <path d={body} {...filled(fill)} />
        )}
        <rect x={-5} y={cord} width={10} height={5} rx={2} fill={paint('sea-dark')} />
        <rect x={-5} y={cy + ry - 2} width={10} height={5} rx={2} fill={paint('sea-dark')} />
      </Loop>
    </g>
  );
}

function WoodPole({ x, top, cap = 'sunshine' }: { x: number; top: number; cap?: PaletteColor }) {
  return (
    <g>
      <rect x={x - 4} y={top} width={8} height={G1 + 3 - top} rx={3.5} {...filled('wood')} />
      <circle cx={x} cy={top - 2} r={5} {...filled(cap)} />
    </g>
  );
}

const LANTERN_COLORS: PaletteColor[] = ['coral', 'sunshine', 'sea', 'sun', 'coral'];

const lanternString = decor(
  [2, 1],
  -116,
  -16,
  'festival',
  ({ lit }) => {
    const a = { x: -86, y: -96 };
    const c = { x: 0, y: -50 };
    const b = { x: 86, y: -96 };
    const ts = [0.17, 0.33, 0.5, 0.67, 0.83];
    return (
      <g>
        <WoodPole x={-86} top={-102} />
        <WoodPole x={86} top={-102} />
        <Line d={`M${a.x} ${a.y}Q${c.x} ${c.y} ${b.x} ${b.y}`} color="wood-deep" />
        {ts.map((t, i) => {
          const p = quadAt(a, c, b, t);
          return (
            <PaperLantern
              key={t}
              x={p.x}
              y={p.y}
              cord={4 + (i % 2) * 5}
              color={LANTERN_COLORS[i] ?? 'coral'}
              lit={lit}
              shape={i === 2 ? 'tall' : 'round'}
              delay={i * 0.7}
              main={i === 2}
            />
          );
        })}
      </g>
    );
  },
  true,
);

const PENNANTS: PaletteColor[] = ['coral', 'sunshine', 'sea', 'leaf', 'sun', 'sea-deep', 'coral'];

const bunting = decor(
  [2, 1],
  -112,
  -16,
  'festival',
  () => {
    const a = { x: -88, y: -98 };
    const c = { x: 0, y: -52 };
    const b = { x: 88, y: -98 };
    return (
      <g>
        <WoodPole x={-88} top={-104} cap="coral" />
        <WoodPole x={88} top={-104} cap="coral" />
        <Line d={`M${a.x} ${a.y}Q${c.x} ${c.y} ${b.x} ${b.y}`} color="wood-deep" />
        {PENNANTS.map((color, i) => {
          const t = (i + 1) / (PENNANTS.length + 1);
          const p = quadAt(a, c, b, t);
          const angle = f((Math.atan2(-p.nx, p.ny) * 180) / Math.PI);
          return (
            <g key={`${color}${t}`} transform={`translate(${p.x} ${p.y}) rotate(${angle})`}>
              <Loop kind="flutter" origin="50% 0%" delay={i * 0.35}>
                {i === 3 ? (
                  <FeltPiece d="M-10 0h20l-10 21z" fill={color} seam="M-6 3h12" />
                ) : (
                  <path d="M-10 0h20l-10 21z" {...filled(color)} />
                )}
              </Loop>
            </g>
          );
        })}
      </g>
    );
  },
  true,
);

const RAINBOW: PaletteColor[] = ['coral', 'sun', 'sunshine', 'leaf', 'sea'];

function annulus(cx: number, cy: number, r1: number, r2: number) {
  return `M${cx - r1} ${cy}A${r1} ${r1} 0 0 1 ${cx + r1} ${cy}H${cx + r2}A${r2} ${r2} 0 0 0 ${cx - r2} ${cy}Z`;
}

const rainbowArch = decor(
  [2, 1],
  -132,
  -14,
  'festival',
  () => {
    const cy = -36;
    const band = 9;
    const outer = 82;
    return (
      <g>
        {RAINBOW.map((color, i) =>
          i === 0 ? (
            <FeltPiece
              key={color}
              d={annulus(0, cy, outer, outer - band)}
              fill={color}
              seam={`M${-(outer - band / 2)} ${cy - 2}A${outer - band / 2} ${outer - band / 2} 0 0 1 ${outer - band / 2} ${cy - 2}`}
            />
          ) : (
            <path
              key={color}
              d={annulus(0, cy, outer - i * band, outer - (i + 1) * band)}
              {...filled(color)}
            />
          ),
        )}
        {[-62, 62].map((x) => (
          <path key={x} d={bumpyBlob(x, -38, 30, 13, 8, 1.1)} {...filled('cloud')} />
        ))}
        <g className="ni-decor-fine">
          <Twinkle x={-50} y={-110} r={6} className="motion-loop art-loop art-glint" />
          <Twinkle x={56} y={-100} r={5} className="motion-loop art-loop art-glint" delay={-1.8} />
        </g>
      </g>
    );
  },
  true,
);

const paperLanterns = decor(
  [1, 1],
  -120,
  -16,
  'festival',
  ({ lit }) => (
    <g>
      <WoodPole x={-38} top={-104} cap="coral" />
      <WoodPole x={38} top={-104} cap="coral" />
      <rect x={-44} y={-105} width={88} height={8} rx={4} {...filled('wood')} />
      <PaperLantern x={-20} y={-97} cord={6} color="coral" lit={lit} shape="round" delay={0} />
      <PaperLantern
        x={2}
        y={-97}
        cord={18}
        color="sunshine"
        lit={lit}
        shape="tall"
        delay={1.1}
        main
      />
      <PaperLantern x={23} y={-97} cord={8} color="sea" lit={lit} shape="drum" delay={2.2} />
    </g>
  ),
  true,
);

const DRUM = 'M-24 -82C-31 -71 -31 -58 -24 -47H24C31 -58 31 -71 24 -82Z';

const festivalDrum = decor([1, 1], -104, -16, 'festival', () => (
  <g>
    <path
      d="M-24 -24L14 -60M24 -24L-14 -60"
      stroke={paint('wood')}
      strokeWidth={6}
      strokeLinecap="round"
    />
    <FeltPiece d={DRUM} fill="coral" seam="M-26 -64.5h52" />
    <path d="M-28.5 -76h57M-28.5 -53h57" stroke={paint('sunshine')} strokeWidth={5} />
    <path
      d="M0 -71.5l2.6 5.2l5.8.8l-4.2 4.1l1 5.7l-5.2-2.7l-5.2 2.7l1-5.7l-4.2-4.1l5.8-.8z"
      fill={paint('sunshine-light')}
    />
    <ellipse cx={0} cy={-82} rx={24} ry={7} {...filled('paper')} />
    <path
      d="M-22 -96L8 -83M22 -98L-4 -84"
      stroke={paint('wood')}
      strokeWidth={5}
      strokeLinecap="round"
    />
    <circle cx={-22} cy={-96} r={4.5} {...filled('sunshine')} />
    <circle cx={22} cy={-98} r={4.5} {...filled('sunshine')} />
  </g>
));

function HangingShell({
  x,
  len,
  kind,
  delay,
}: {
  x: number;
  len: number;
  kind: 'scallop' | 'glass' | 'spiral' | 'star';
  delay: number;
}) {
  return (
    <g transform={`translate(${x} -98)`}>
      <Loop kind="sway" origin="50% 0%" delay={delay}>
        <path d={`M0 0v${len}`} stroke={paint('wood-deep')} strokeWidth={MIN_LINE} />
        {kind === 'scallop' ? (
          <path
            transform={`translate(0 ${len + 10}) rotate(180)`}
            d={scallopFan(0, 0, 10, 5).d}
            {...filled('coral')}
          />
        ) : null}
        {kind === 'glass' ? (
          <path d={`M0 ${len}l8 8l-3 11h-10l-3-11z`} {...filled('shallows')} />
        ) : null}
        {kind === 'spiral' ? (
          <path d={`M-7 ${len + 4}q7-7 14 0l-4 18h-6z`} {...filled('paper')} />
        ) : null}
        {kind === 'star' ? (
          <path
            d={`M0 ${len}l2.6 5.8l6.3.7l-4.7 4.2l1.3 6.3l-5.5-3.3l-5.5 3.3l1.3-6.3l-4.7-4.2l6.3-.7z`}
            {...filled('sunshine')}
          />
        ) : null}
      </Loop>
    </g>
  );
}

const shellChime = decor(
  [1, 1],
  -116,
  -16,
  'festival',
  () => (
    <g>
      <path d="M-30 -24c-1-24 2-52 0-80h9c-1 26 2 54 1 80z" {...filled('wood-deep')} />
      <FeltPiece
        d="M-34 -101c14-6 40-6 66-2c3 1 3 8 0 9c-24-3-48-3-66 2c-3-1-3-8 0-9z"
        fill="wood"
        seam="M-30 -98c14-4 36-4 58-1"
        thread="wood-deep"
      />
      <HangingShell x={-12} len={20} kind="scallop" delay={0} />
      <HangingShell x={2} len={32} kind="glass" delay={0.8} />
      <HangingShell x={15} len={22} kind="spiral" delay={1.6} />
      <HangingShell x={27} len={14} kind="star" delay={2.4} />
      <circle cx={-25.5} cy={-110} r={4.5} {...filled('shallows')} />
    </g>
  ),
  true,
);

/** A point inside a quad by bilinear interpolation (u across, v down). */
function bilerp(q: readonly [number, number][], u: number, v: number): [number, number] {
  const [a, b, c, d] = q as [
    [number, number],
    [number, number],
    [number, number],
    [number, number],
  ];
  const top: [number, number] = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  const bot: [number, number] = [d[0] + (c[0] - d[0]) * u, d[1] + (c[1] - d[1]) * u];
  return [f(top[0] + (bot[0] - top[0]) * v), f(top[1] + (bot[1] - top[1]) * v)];
}

function quadPath(q: readonly [number, number][], u0: number, u1: number, v0: number, v1: number) {
  const p = [bilerp(q, u0, v0), bilerp(q, u1, v0), bilerp(q, u1, v1), bilerp(q, u0, v1)];
  return `M${p.map((x) => x.join(' ')).join('L')}Z`;
}

function quadLoop(q: readonly [number, number][], inset: number) {
  const p = [
    bilerp(q, inset, inset * 2.5),
    bilerp(q, 1 - inset, inset * 2.5),
    bilerp(q, 1 - inset, 1 - inset * 2.5),
    bilerp(q, inset, 1 - inset * 2.5),
  ];
  return `M${p.map((x) => x.join(' ')).join('L')}Z`;
}

const picnicBlanket = decor([2, 1], -76, -6, 'festival', () => {
  const q: [number, number][] = [
    [-70, -60],
    [74, -62],
    [86, -14],
    [-84, -12],
  ];
  const n = 8;
  const stripes = Array.from({ length: n }, (_, i) => i).filter((i) => i % 2 === 1);
  return (
    <g>
      <FeltPiece d={quadPath(q, 0, 1, 0, 1)} fill="coral" />
      {stripes.map((i) => (
        <path key={`u${i}`} d={quadPath(q, i / n, (i + 1) / n, 0, 1)} fill={paint('paper')} />
      ))}
      <Seam d={quadLoop(q, 0.03)} thread="coral-deep" />
      <path d="M-62 -38q20-26 40 0" fill="none" stroke={paint('wood')} strokeWidth={5} />
      <path d="M-64 -48h44l-4 16h-36z" {...filled('wood')} />
      <path d="M-66 -53h48v6h-48z" {...filled('sun')} />
      <ellipse cx={10} cy={-34} rx={18} ry={7} {...filled('paper')} />
      <path d="M2 -35l16-5l-2 7z" {...filled('sunshine')} />
      {[44, 58].map((x) => (
        <path key={x} d={`M${x - 6} -50h12l-2 12h-8z`} {...filled('sea')} />
      ))}
      <path
        d="M38 -26c0-6 8-9 12-4c4-5 12-2 12 4c0 6-8 9-12 9s-12-3-12-9z"
        {...filled('coral-deep')}
      />
      <path d="M53 -36q4-3 8-1q-4 3-8 1z" {...filled('leaf')} />
    </g>
  );
});

/** A five-point star with its outer points rounded (a quadratic through each tip). */
function plumpStar(cx: number, cy: number, r: number, ri: number, round: number): string {
  type P = readonly [number, number];
  const pts: P[] = Array.from({ length: 10 }, (_, i) => {
    const a = ((-90 + i * 36) * Math.PI) / 180;
    const rr = i % 2 === 0 ? r : ri;
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
  });
  const at = (i: number) => pts[i % 10] as P;
  const lerp = (p: P, q: P, t: number): P => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  let d = '';
  for (let i = 0; i < 10; i += 2) {
    const tip = at(i);
    const next = at(i + 1);
    const a = lerp(tip, at(i + 9), round);
    const b = lerp(tip, next, round);
    d += `${i === 0 ? 'M' : 'L'}${f(a[0])} ${f(a[1])}Q${f(tip[0])} ${f(tip[1])} ${f(b[0])} ${f(b[1])}L${f(next[0])} ${f(next[1])}`;
  }
  return `${d}Z`;
}

/**
 * The star balloon (#36): it reads "balloon" at every size it is shown (the weekly card's 300 and
 * 190 px, the Decorate tray, the map): a plump star with rounded points and one small highlight, a
 * knot under it, a string with one gentle curve and a little bow as its weight, centred in its box.
 */
const starBalloon = decor(
  [1, 1],
  -148,
  -16,
  'festival',
  () => (
    <g transform="translate(0 2.9)">
      <Loop kind="bob">
        <Line d="M0 -80C-9 -67 9 -51 0 -38" color="sunshine-deep" width={4.5} />
        <path d="M0 -90l6 9.5q-6 2.5 -12 0Z" {...filled('sunshine-deep')} />
        <FeltPiece
          d={plumpStar(0, -108, 38, 21, 0.3)}
          fill="sunshine"
          seam={plumpStar(0, -108, 27, 14.5, 0.3)}
          thread={seamThread('sunshine')}
        />
        <path d="M-15 -112c1-6 5-10 10-11c-1 5-5 9-10 11Z" {...filled('cloud')} />
      </Loop>
      {/* The bow is the weight: it stays put while the balloon bobs, so only the top moves (as
          before the redraw) and the string's end stays behind it. */}
      <path d="M0 -34l-11 -6v13Z M0 -34l11 -6v13Z" {...filled('coral')} />
      <circle cx={0} cy={-34} r={4} {...filled('coral')} />
    </g>
  ),
  true,
);

export const FESTIVAL_DECOR = {
  'lantern-string': lanternString,
  bunting,
  'rainbow-arch': rainbowArch,
  'paper-lanterns': paperLanterns,
  'festival-drum': festivalDrum,
  'shell-chime': shellChime,
  'picnic-blanket': picnicBlanket,
  'star-balloon': starBalloon,
} satisfies Record<string, DecorDef>;
