import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react';
import { FeltGrainDefs, Stitch } from '../core/felt';
import { FeltPalm } from '../core/feltPalm';
import { paint } from '../core/paint';
import { Sea } from './Sea';
import { cloudBankPath } from './Sky';

/*
 * The wind-down sunset (felt slice 8): the end of the day in the island's own felt pieces, at
 * dusk. A dim violet felt sky above a warm apricot band at the horizon (two flat felt bands with
 * a sewn seam, no gradient), three small plain felt stars high up, a big felt sun half set
 * behind a plum-navy felt sea (clearly darker than the day's: 3.66:1 against it), and the far
 * island with its palm in dusk tones. No outlines or silhouettes. The sun sinks once (its
 * entrance; reduced motion shows it at rest) and nothing else moves. The recap cards and the
 * controls carry their own fills, so their contrast does not change.
 */

const W = 1600;
const H = 1000;
const HORIZON = 600;
const SUN_R = 112;

/**
 * Where the sun sets: about a quarter of the way across the part of the scene on screen. The scene is a
 * centred slice, so a landscape screen shows all 1600 units (the sun sits left of the recap
 * cards) and a portrait one only its middle (at 800 × 1280, units 487 to 1113): the sun moves in
 * with it and is always whole on screen.
 */
export function sunsetSunX(visibleWidth: number): number {
  const shown = Math.min(W, visibleWidth);
  return (W - shown) / 2 + shown * 0.24;
}

function SettingSun({ cx }: { cx: number }) {
  const cy = HORIZON;
  const r = SUN_R;
  const ring = r * 0.74;
  return (
    <g data-part="setting-sun" className="motion-entrance ni-setting-sun">
      <circle cx={cx} cy={cy} r={r * 1.32} fill={paint('sunshine-light')} />
      <circle cx={cx} cy={cy} r={r} fill={paint('sun')} />
      <Stitch
        d={`M${cx - ring} ${cy}a${ring} ${ring} 0 1 0 ${ring * 2} 0a${ring} ${ring} 0 1 0 ${-ring * 2} 0`}
        color={paint('sunshine-light')}
      />
    </g>
  );
}

/** The dusk colours of the far island and its palm (the felt palm reads them from the palette). */
const DUSK_ISLAND = {
  '--color-sand': '#8b7a86',
  '--felt-grass': '#5b6a6a',
  '--color-leaf-deep': '#3f4c4f',
  '--color-leaf-light': '#6c7a74',
  '--color-wood': '#6f5e5e',
  '--color-wood-deep': '#554548',
} as Record<string, string>;

/** The far island on the horizon, right of the sun: a felt mound, its grass and one palm. */
function FarIsland() {
  return (
    <g data-part="far-island" style={DUSK_ISLAND}>
      <path
        d="M1060 606C1110 552 1230 530 1330 538C1390 544 1430 570 1446 606Z"
        fill={paint('sand')}
      />
      <path
        d="M1086 600C1130 560 1232 544 1322 550C1372 556 1404 576 1414 600Z"
        fill="var(--felt-grass)"
      />
      <Stitch d="M1120 590C1160 566 1236 556 1316 562" color="var(--felt-thread)" />
      <FeltPalm x={1236} y={556} h={96} />
    </g>
  );
}

/** Five-point star path centred on (x, y), outer radius r. */
function starPath(x: number, y: number, r: number): string {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const k = i % 2 === 0 ? r : r * 0.45;
    return `${(x + Math.cos(a) * k).toFixed(1)} ${(y + Math.sin(a) * k).toFixed(1)}`;
  });
  return `M${pts.join('L')}Z`;
}

const DUSK_SKY = '#7a729e';
const DUSK_GLOW = '#e7a98a';
const DUSK_BANK = '#d99a86';
const DUSK_THREAD = '#a7a6c8';
const STAR = '#f3e6cc';
const GLOW_TOP = 360;

/** The lowest a star may sit: well above the warm band. */
const STAR_FLOOR = GLOW_TOP - 60;

/**
 * Where the three stars sit in the part of the sky on screen (`shown` units wide, `shownH` tall,
 * the scene anchored at its bottom): a set distance below the visible top, so a wide screen that
 * crops the sky's top (16:9) does not clip them, and never lower than STAR_FLOOR.
 */
export function duskStars(shown: number, shownH: number) {
  const w = Math.min(W, shown);
  const x0 = (W - w) / 2;
  const top = Math.max(0, H - shownH);
  const y = (dy: number) => Math.min(STAR_FLOOR, top + dy);
  return [
    { x: x0 + w * 0.07, y: y(70), r: 11 },
    { x: x0 + w * 0.22, y: y(128), r: 8 },
    { x: x0 + w * 0.9, y: y(92), r: 10 },
  ];
}

/**
 * The dusk sky: the dim band above, the warm band at the horizon (its straight top edge sewn with
 * one continuous seam, at one height from edge to edge), a low felt cloud bank on the horizon, and
 * three stars high in the part of the sky on screen, clear of the recap cards (in the middle).
 */
function DuskSky({ shown, shownH }: { shown: number; shownH: number }) {
  const stars = duskStars(shown, shownH);
  const glow = `M${-W} ${GLOW_TOP}H${W * 2}V${HORIZON + 10}H${-W}Z`;
  const seam = `M${-W} ${GLOW_TOP + 10}H${W * 2}`;
  return (
    <g data-layer="sky">
      <rect x={-W} y={-H} width={W * 3} height={H + GLOW_TOP + 20} fill={DUSK_SKY} />
      <path data-part="glow" d={glow} fill={DUSK_GLOW} />
      <Stitch d={seam} color={DUSK_SKY} data-part="seam" />
      {stars.map((st) => (
        <path key={st.x} data-part="star" d={starPath(st.x, st.y, st.r)} fill={STAR} />
      ))}
      <path data-part="cloud-bank" d={cloudBankPath(W, HORIZON)} fill={DUSK_BANK} />
    </g>
  );
}

export function SunsetShore({ className, title }: { className?: string; title: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const grain = `sunset-grain-${uid}`;
  // Scene units per CSS px, so stitches are the same thread at every viewport (core/felt).
  const svgRef = useRef<SVGSVGElement>(null);
  const [u, setU] = useState(0);
  const [shown, setShown] = useState(W);
  const [shownH, setShownH] = useState(H);
  const measure = useCallback(() => {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM();
    if (!svg || !m) return;
    const px = Math.hypot(m.a, m.b);
    if (px <= 0) return;
    setU((prev) => (Math.abs(prev - 1 / px) > 1e-3 ? 1 / px : prev));
    const rect = svg.getBoundingClientRect();
    const width = rect.width / px;
    const height = rect.height / px;
    setShown((prev) => (Math.abs(prev - width) > 1 ? width : prev));
    setShownH((prev) => (Math.abs(prev - height) > 1 ? height : prev));
  }, []);
  useLayoutEffect(() => {
    measure();
    const svg = svgRef.current;
    if (!svg || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [measure]);
  return (
    <svg
      ref={svgRef}
      className={className ? `ni-art ni-felt-scene ${className}` : 'ni-art ni-felt-scene'}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMax slice"
      role="img"
      aria-label={title}
      data-lighting="sunset"
      data-scene="sunset"
      style={{
        ['--felt-u' as string]: u > 0 ? u.toFixed(3) : 1,
        ['--felt-sea' as string]: '#4e5683',
        ['--felt-thread' as string]: DUSK_THREAD,
      }}
    >
      <defs>
        <FeltGrainDefs id={grain} />
      </defs>
      <DuskSky shown={shown} shownH={shownH} />
      <SettingSun cx={sunsetSunX(shown)} />
      <Sea width={W} top={HORIZON} height={H - HORIZON} maskCalm={false} still grain={grain} />
      <FarIsland />
    </svg>
  );
}
