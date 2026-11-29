import { minuteAngle, onFace, timeOf } from '@number-island/engine';
import { paint } from '../../art/core/paint';
import { CLOCK, polarPoint } from './ClockView';

/**
 * The minute lens (K02 slice 6b, TIM.03): a true magnification of the five-minute stretch of the
 * rim the long hand lies in. Same orientation and curvature as on the face (it is the face's own
 * drawing, scaled about the stretch's middle and clipped to a circle), so clockwise in the lens is
 * clockwise on the face. It draws exactly the two five-minute ticks that bound the stretch (long,
 * as on the face) and the four minute ticks between them, and the long hand's tip through it.
 * Nothing in it is numbered. On a five, the stretch is the one that five begins (the hand on its
 * left long tick, as a child counts on from it).
 *
 * The face shows where the lens looks with a small ring on the rim (`LensRing`, drawn in the
 * face's units), and a leader joins the ring to the lens outside the face (`lensLeader`).
 */

/**
 * The window's half-width in face units: the stretch's two long ticks reach 22.4 from its middle,
 * so they, and a hand lying on one of them, sit well inside the frame (at 28.4).
 */
export const LENS_WINDOW = 30;
/** Where the window and the ring are centred, in face units from the middle (on the ticks). */
export const LENS_CENTRE_R = 81;
/** The ring on the face: small, on the ticks, clear of the numbers (r 62). */
export const LENS_RING_R = 12;

/**
 * Where each hand points, as a child looking at the face sees it (K02 slice 6b; never the time
 * itself): "The long hand points 2 little marks past the 4. The short hand is between the 3 and
 * the 4." `t` is the face time; `say` renders a narration key.
 */
export function handPositions(
  t: number,
  say: (key: string, vars?: Record<string, string | number>) => string,
): string {
  const { h, m } = timeOf(onFace(t));
  const five = m - (m % 5);
  const n = five === 0 ? 12 : five / 5;
  const long =
    m % 5 === 0
      ? say('ui.clock.long-at', { n })
      : m % 5 === 1
        ? say('ui.clock.long-past-one', { n })
        : say('ui.clock.long-past', { k: m % 5, n });
  const short =
    m === 0
      ? say('ui.clock.short-at', { n: h })
      : say('ui.clock.short-between', { n: h, next: (h % 12) + 1 });
  return `${long} ${short}`;
}

/** The five-minute stretch a time's long hand lies in: its first minute (0, 5, … 55). */
export function lensStretch(t: number): number {
  const m = timeOf(onFace(t)).m;
  return m - (m % 5);
}

/** The middle of the stretch in face units (x right, y down). */
export function lensCentre(t: number): { x: number; y: number } {
  return polarPoint(LENS_CENTRE_R, (lensStretch(t) + 2.5) * 6);
}

/** The px between two minute ticks in a lens `size` px across (at the ticks' middle, r 83). */
export function lensTickSpacing(size: number): number {
  return ((2 * Math.PI * 83) / 60) * (size / (2 * LENS_WINDOW));
}

/** The ring on the face's rim where the lens looks (a child of `ClockFace`, face units). */
export function LensRing({ t }: { t: number }) {
  const c = lensCentre(t);
  return (
    <circle
      className="ni-clock__lensring"
      cx={c.x}
      cy={c.y}
      r={LENS_RING_R}
      fill="none"
      stroke={paint('wood-deep')}
      strokeWidth={2.4}
      data-lens-ring="true"
    />
  );
}

/**
 * The leader from the ring to the lens, in px of a box where the face's middle is at (`fx`, `fy`)
 * with `scale` px a face unit and the lens's middle at (`lx`, `ly`) with radius `lr`. It runs out
 * from the ring along its radius to just past the rim, round the outside of the rim (the shorter
 * way) to the side that faces the lens, then straight out to the lens's edge, so it never crosses
 * the face.
 */
export function lensLeader(
  t: number,
  face: { fx: number; fy: number; scale: number },
  lens: { lx: number; ly: number; lr: number },
): string {
  const ringDeg = (lensStretch(t) + 2.5) * 6;
  const outR = (CLOCK.r + 12) * face.scale;
  const at = (r: number, deg: number) => {
    const p = polarPoint(r, deg);
    return { x: face.fx + p.x, y: face.fy + p.y };
  };
  const a = at((LENS_CENTRE_R + LENS_RING_R) * face.scale, ringDeg);
  const b = at(outR, ringDeg);
  // The bearing of the lens from the face's middle, clockwise from 12.
  const lensDeg =
    ((Math.atan2(lens.lx - face.fx, -(lens.ly - face.fy)) * 180) / Math.PI + 360) % 360;
  let turn = ((((lensDeg - ringDeg) % 360) + 540) % 360) - 180;
  if (Math.abs(turn) < 0.5) turn = 0;
  const c = at(outR, ringDeg + turn);
  const dx = lens.lx - c.x;
  const dy = lens.ly - c.y;
  const d = Math.hypot(dx, dy) || 1;
  const e = { x: lens.lx - (dx / d) * lens.lr, y: lens.ly - (dy / d) * lens.lr };
  const f = (n: number) => n.toFixed(1);
  const arc =
    turn === 0 ? '' : `A${f(outR)} ${f(outR)} 0 0 ${turn > 0 ? 1 : 0} ${f(c.x)} ${f(c.y)}`;
  return `M${f(a.x)} ${f(a.y)}L${f(b.x)} ${f(b.y)}${arc}L${f(e.x)} ${f(e.y)}`;
}

export function ClockLens({ t, size, label }: { t: number; size: number; label: string }) {
  const c = lensCentre(t);
  const first = lensStretch(t);
  const w = LENS_WINDOW;
  const deg = minuteAngle(onFace(t));
  const clipId = `ni-lens-clip-${first}`;
  const ticks = Array.from({ length: 6 }, (_, k) => {
    const i = first + k;
    const major = i % 5 === 0;
    const p = polarPoint(CLOCK.tickOuter - (major ? 11 : 6), i * 6);
    const q = polarPoint(CLOCK.tickOuter, i * 6);
    return { i, major, d: `M${p.x} ${p.y}L${q.x} ${q.y}` };
  });
  // The long hand as on the face: 5.5 wide to r 41, a 1.6 needle beyond, to its tip.
  const len = CLOCK.minuteLen;
  const hand = `M-2.75 12L-2.75 -41L-0.8 -48L-0.8 ${-(len - 6)}L0 ${-len}L0.8 ${-(len - 6)}L0.8 -48L2.75 -41L2.75 12Z`;
  return (
    <svg
      className="ni-clock-lens"
      viewBox={`${c.x - w} ${c.y - w} ${2 * w} ${2 * w}`}
      width={size}
      height={size}
      role="img"
      aria-label={label}
      focusable="false"
      data-lens-from={first}
      data-tick-px={lensTickSpacing(size).toFixed(1)}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx={c.x} cy={c.y} r={w - 1.6} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {/* The face's own felt: the denim rim beyond r 90, the cream face inside it. */}
        <circle r={CLOCK.r + 4} fill={paint('sea')} />
        <circle r={90} fill={paint('cloud')} />
        <g className="ni-clock-lens__ticks">
          {ticks.map((k) => (
            <path
              key={k.i}
              d={k.d}
              data-tick={k.major ? 'five' : 'one'}
              stroke={paint(k.major ? 'ink' : 'ink-soft')}
              strokeWidth={k.major ? 3.2 : 1.6}
              strokeLinecap="round"
            />
          ))}
        </g>
        <path
          d={hand}
          transform={`rotate(${deg})`}
          fill={paint('sea-deep')}
          stroke={paint('sea-deep')}
          strokeWidth={0.6}
          strokeLinejoin="round"
          data-lens-hand="minute"
        />
      </g>
      {/* The lens's felt frame: a wood felt ring, its own darker shade as the edge. */}
      <circle
        className="ni-clock-lens__frame"
        cx={c.x}
        cy={c.y}
        r={w - 1.6}
        fill="none"
        stroke={paint('wood')}
        strokeWidth={3.2}
      />
      <circle
        cx={c.x}
        cy={c.y}
        r={w - 0.2}
        fill="none"
        stroke={paint('wood-deep')}
        strokeWidth={0.8}
      />
    </svg>
  );
}
