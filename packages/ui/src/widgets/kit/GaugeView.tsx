import type { StimulusSpec } from '@number-island/shared';
import { pictureProps } from './a11y';
import { GRAIN_LAYER, GrainDefs, useGrainId } from './feltSvg';
import './gauge.css';

/**
 * Measuring instruments (03 §5.1 `gauge` stimulus; mea.massvolume reads, MEA.17–18): a kitchen
 * scale with a dial, a measuring jug, or a thermometer. Every one reads exactly its `value`: ticks
 * every `ticksEvery` from `min` to `max`, a numeral every `labelsEvery` (every second, fifth … one
 * when they would crowd, so the pattern stays even), and the needle, water surface or column at
 * `value`.
 *
 * Felt & Stitch (K02 slice 6c): the scale's body and pan, the dial face and the jug are felt pieces
 * (their own same-hue edges, the grain on the large pieces, a soft lift on the case); the ticks,
 * numerals, needle and water surface are maths marks, plain and sharp, never lifted. Numerals are
 * drawn at 32 px (the project's numeral bar, as the charts draw theirs) and the picture never
 * shrinks below that: the scale is 232 px tall and the jug 226, the height number-pad gives its picture above
 * the answer box at 960 × 600 (fit check).
 */

export type GaugeSpec = Extract<StimulusSpec, { kind: 'gauge' }>;

/** Unit symbols written on the instrument. */
export const GAUGE_UNIT: Record<GaugeSpec['unit'], string> = {
  g: 'g',
  kg: 'kg',
  L: 'L',
  degF: '°F',
  degC: '°C',
};

export const GAUGE_NUMERAL_PX = 32;
const NUMERAL_PX = GAUGE_NUMERAL_PX;
/** The drawing's least scale: numerals at 32 px on screen. It may grow a little, never shrink. */
export const GAUGE_DRAW_K = 1;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** The fraction of the way from min to max a value sits. */
export const gaugeFraction = (g: GaugeSpec, v: number): number =>
  clamp01((v - g.min) / (g.max - g.min || 1));

/** Values from `from` to `to` in steps of `step`, counted from `from` (integer steps, no drift). */
function stepsFrom(from: number, to: number, step: number): number[] {
  if (!(step > 0)) return [];
  const n = Math.floor((to - from) / step + 1e-9);
  return Array.from({ length: Math.min(n, 2000) + 1 }, (_, i) =>
    Number((from + i * step).toFixed(6)),
  );
}

/** Tick values: min, min + ticksEvery, … up to max (a gauge starts its scale at its min). */
export const gaugeTicks = (g: GaugeSpec): number[] => stepsFrom(g.min, g.max, g.ticksEvery);

const onStep = (v: number, from: number, step: number) =>
  Math.abs((v - from) / step - Math.round((v - from) / step)) < 1e-6;

/**
 * The labelled values: every labelsEvery from min, thinned by an even stride (1, 2, 5, 10 …) so
 * neighbouring numerals are at least `room` px apart when one label step spans `stepPx`.
 */
export function gaugeLabels(g: GaugeSpec, stepPx: number, room: number): number[] {
  if (!(g.labelsEvery > 0)) return [];
  const all = gaugeTicks({ ...g, ticksEvery: g.labelsEvery });
  const stride = [1, 2, 5, 10, 20, 50, 100].find((k) => stepPx * k >= room) ?? 100;
  return all.filter((v) => onStep(v, g.min, g.labelsEvery * stride));
}

/**
 * Where the reading is, in marks (for a screen reader, K02 s6c): the labelled value at or below
 * it and how many marks past that one. Saying where the pointer is, never the number it shows,
 * leaves the reading to the child, as the clock says its hands' places (TIM.03).
 */
export function gaugePosition(
  g: GaugeSpec,
  labels: readonly number[],
): { label: number; marks: number } {
  // strictly below: a reading on a numbered mark is told from the number before it, so the
  // number it is on is never said (K02 s6c review)
  const below = labels.filter((v) => v < g.value - 1e-9);
  const label = below.length > 0 ? (below.at(-1) as number) : g.min;
  return { label, marks: Math.round((g.value - label) / g.ticksEvery) };
}

// ---------- dial (kitchen scale) ----------

/** The dial sweeps 270°: min at the lower left, max at the lower right (clockwise). */
export const DIAL_START = 135;
export const DIAL_SWEEP = 270;
/** The needle's angle in degrees (0 = pointing right, clockwise, y down). */
export const dialAngle = (g: GaugeSpec, v: number): number =>
  DIAL_START + DIAL_SWEEP * gaugeFraction(g, v);

const polar = (cx: number, cy: number, r: number, deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
};

/** The dial drawing (px): the face, the tick ring and the numerals' ring. */
export const DIAL = {
  w: 220,
  h: 232,
  cx: 110,
  cy: 124,
  rim: 106,
  face: 100,
  r: 94,
  labelR: 50,
} as const;
export const DIAL_SIZE = { w: DIAL.w, h: DIAL.h } as const;
const MAJOR_LEN = 12;
const MINOR_LEN = 8;
/** A numeral's ink box at 32 px (Baloo 2 bold: about 19 px a digit, 24 px tall), and its air. */
const NUMERAL_BOX = { digit: 19, h: 24, air: 4 } as const;

/** The box a numeral at angle `deg` on the numerals' ring takes (centre-relative px). */
function numeralBox(v: number, deg: number) {
  const [x, y] = polar(0, 0, DIAL.labelR, deg);
  const w = String(v).length * NUMERAL_BOX.digit;
  return { l: x - w / 2, r: x + w / 2, t: y - NUMERAL_BOX.h / 2, b: y + NUMERAL_BOX.h / 2 };
}

/**
 * The labels a dial draws: every labelsEvery, thinned by an even stride until no two neighbouring
 * numerals' boxes come within NUMERAL_BOX.air of each other and none reaches into the tick ring
 * (a wide numeral at the side of the dial reaches out by half its width).
 */
export function dialLabels(g: GaugeSpec): number[] {
  const ring = DIAL.r - MAJOR_LEN - NUMERAL_BOX.air;
  for (const stride of [1, 2, 5, 10, 20, 50, 100]) {
    const labels = gaugeTicks({ ...g, ticksEvery: g.labelsEvery * stride });
    const boxes = labels.map((v) => numeralBox(v, dialAngle(g, v)));
    const clear = boxes.every((b, i) => {
      const corners = [
        Math.hypot(b.l, b.t),
        Math.hypot(b.r, b.t),
        Math.hypot(b.l, b.b),
        Math.hypot(b.r, b.b),
      ];
      if (Math.max(...corners) > ring) return false;
      const n = boxes[i + 1];
      if (!n) return true;
      const a = NUMERAL_BOX.air;
      return b.r + a <= n.l || n.r + a <= b.l || b.b + a <= n.t || n.b + a <= b.t;
    });
    if (clear) return labels;
  }
  return [g.min, g.max];
}

function Dial({ g }: { g: GaugeSpec }) {
  const { w: W, h: H, cx, cy, rim, face, r: R, labelR } = DIAL;
  const grain = useGrainId('gauge-dial');
  const labels = dialLabels(g);
  const [nx, ny] = polar(cx, cy, R - 2, dialAngle(g, g.value));
  return (
    <svg
      className="ni-gauge__svg"
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      aria-hidden="true"
    >
      <GrainDefs id={grain} />
      {/* The felt case, lifted a little: a coral rim, the cream face, and on top a wide felt
          tray (the pan) resting on the rim, so the dial reads as a scale, not a clock. */}
      <g className="ni-gauge__case">
        <circle className="ni-gauge__body" cx={cx} cy={cy} r={rim} />
        <circle cx={cx} cy={cy} r={rim} fill={`url(#${grain})`} style={GRAIN_LAYER} />
        <circle className="ni-gauge__face" cx={cx} cy={cy} r={face} />
        <path
          className="ni-gauge__pan"
          d={`M${cx - 102} 3 H${cx + 102} Q${cx + 97} 22 ${cx + 76} 24 H${cx - 76} Q${cx - 97} 22 ${cx - 102} 3 Z`}
        />
        <path
          d={`M${cx - 102} 3 H${cx + 102} Q${cx + 97} 22 ${cx + 76} 24 H${cx - 76} Q${cx - 97} 22 ${cx - 102} 3 Z`}
          fill={`url(#${grain})`}
          style={GRAIN_LAYER}
        />
      </g>
      {gaugeTicks(g).map((v) => {
        const a = dialAngle(g, v);
        const long = onStep(v, g.min, g.labelsEvery);
        const [x1, y1] = polar(cx, cy, R, a);
        const [x2, y2] = polar(cx, cy, R - (long ? MAJOR_LEN : MINOR_LEN), a);
        return (
          <line
            key={`t${v}`}
            className={long ? 'ni-gauge__tick ni-gauge__tick--major' : 'ni-gauge__tick'}
            data-tick={v}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
          />
        );
      })}
      <text className="ni-gauge__unit" x={cx} y={cy + 76} fontSize={NUMERAL_PX} textAnchor="middle">
        {GAUGE_UNIT[g.unit]}
      </text>
      {/* The needle: from the hub to the tick ring, exactly along its mark. */}
      <line
        className="ni-gauge__needle"
        data-value={g.value}
        data-angle={dialAngle(g, g.value)}
        x1={cx}
        y1={cy}
        x2={nx}
        y2={ny}
      />
      <circle className="ni-gauge__hub" cx={cx} cy={cy} r={8} />
      {/* The numerals over the needle, each on a cream halo: a numbered reading never hides its
          number (the needle shows on either side of it). */}
      {labels.map((v) => {
        const [x, y] = polar(cx, cy, labelR, dialAngle(g, v));
        return (
          <text
            key={`l${v}`}
            className="ni-gauge__numeral ni-gauge__numeral--halo"
            data-label={v}
            x={x}
            y={y + NUMERAL_PX * 0.34}
            fontSize={NUMERAL_PX}
            textAnchor="middle"
          >
            {v}
          </text>
        );
      })}
    </svg>
  );
}

// ---------- jug and thermometer (vertical scales) ----------

/** y (px) of a value on a vertical scale from `bottom` (min) up to `top` (max). */
export const levelY = (g: GaugeSpec, v: number, top: number, bottom: number): number =>
  bottom - gaugeFraction(g, v) * (bottom - top);

function VerticalScale({
  g,
  top,
  bottom,
  x,
  halo = false,
}: {
  g: GaugeSpec;
  top: number;
  bottom: number;
  /** x of the edge the ticks start from; ticks and numerals go right. */
  x: number;
  /** Numerals on a cream halo, over a line drawn under them (the jug's surface). */
  halo?: boolean;
}) {
  const stepPx = (g.labelsEvery / (g.max - g.min || 1)) * (bottom - top);
  const labels = gaugeLabels(g, stepPx, NUMERAL_PX + 4);
  return (
    <g>
      {gaugeTicks(g).map((v) => {
        const y = levelY(g, v, top, bottom);
        const long = onStep(v, g.min, g.labelsEvery);
        return (
          <line
            key={`t${v}`}
            className={long ? 'ni-gauge__tick ni-gauge__tick--major' : 'ni-gauge__tick'}
            data-tick={v}
            x1={x}
            x2={x + (long ? 28 : 16)}
            y1={y}
            y2={y}
          />
        );
      })}
      {labels.map((v) => (
        <text
          key={`l${v}`}
          className={halo ? 'ni-gauge__numeral ni-gauge__numeral--halo' : 'ni-gauge__numeral'}
          data-label={v}
          x={x + 38}
          y={levelY(g, v, top, bottom) + NUMERAL_PX * 0.34}
          fontSize={NUMERAL_PX}
          textAnchor="start"
        >
          {v}
        </text>
      ))}
    </g>
  );
}

/**
 * The jug drawing (px). Its scale runs up from `bottom` in a whole number of px a mark (at most
 * `span` in all, at least 22 px a mark), so every mark and the water's surface sit on whole pixels.
 */
export const BEAKER = { w: 210, h: 226, left: 22, right: 156, bottom: 212, span: 192 } as const;
export const GAUGE_MARK_MIN_PX = 22;

/** The jug's scale for a spec: px a mark (whole), and the top of the scale. */
export function beakerScale(g: GaugeSpec): { pitch: number; top: number; bottom: number } {
  const marks = Math.max(1, gaugeTicks(g).length - 1);
  const pitch = Math.floor(BEAKER.span / marks);
  return { pitch, top: BEAKER.bottom - pitch * marks, bottom: BEAKER.bottom };
}

function Beaker({ g }: { g: GaugeSpec }) {
  const { w: W, h: H, left, right } = BEAKER;
  const { top, bottom } = beakerScale(g);
  const grain = useGrainId('gauge-jug');
  const water = levelY(g, g.value, top, bottom);
  const lip = Math.max(8, top - 2);
  const jug = `M${left - 16} ${lip - 10} Q${left - 2} ${lip - 8} ${left} ${lip + 6} L${left} ${bottom - 4} Q${left} ${bottom + 8} ${left + 12} ${bottom + 8} L${right - 12} ${bottom + 8} Q${right} ${bottom + 8} ${right} ${bottom - 4} L${right} ${lip} Z`;
  return (
    <svg
      className="ni-gauge__svg"
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      aria-hidden="true"
    >
      <GrainDefs id={grain} />
      <defs>
        <clipPath id={`${grain}-in`}>
          <path d={jug} />
        </clipPath>
      </defs>
      {/* The felt jug, lifted a little: a handle, a cream body, the water a blue felt piece. */}
      <g className="ni-gauge__case">
        <path
          className="ni-gauge__handle"
          d={`M${right - 2} ${lip + 26} Q${right + 52} ${lip + 30} ${right + 44} ${lip + 96} Q${right + 38} ${lip + 134} ${right - 2} ${lip + 142}`}
        />
        <path className="ni-gauge__jug" d={jug} />
        <path d={jug} fill={`url(#${grain})`} style={GRAIN_LAYER} />
      </g>
      <g clipPath={`url(#${grain}-in)`}>
        <rect
          className="ni-gauge__water"
          data-value={g.value}
          data-level={water}
          x={left - 20}
          y={water}
          width={right - left + 40}
          height={bottom + 20 - water}
        />
      </g>
      {/* The water's surface: a plain line exactly on its mark, across the jug, under the scale:
          the numerals sit over it on a cream halo, so a numbered reading never hides its number
          (K02 s6c review). */}
      <line
        className="ni-gauge__surface"
        data-value={g.value}
        x1={left + 2}
        x2={right - 2}
        y1={water}
        y2={water}
      />
      <VerticalScale g={g} top={top} bottom={bottom} x={left + 10} halo />
      <text
        className="ni-gauge__unit"
        x={right - 22}
        y={top + NUMERAL_PX * 0.34}
        fontSize={NUMERAL_PX}
        textAnchor="middle"
      >
        {GAUGE_UNIT[g.unit]}
      </text>
    </svg>
  );
}

/** The thermometer drawing and its scale (px). No template draws one yet (not redrawn). */
export const THERMOMETER = { w: 230, h: 340, cx: 70, top: 36, bottom: 258 } as const;

function Thermometer({ g }: { g: GaugeSpec }) {
  const { w: W, h: H, cx, top, bottom } = THERMOMETER;
  const level = levelY(g, g.value, top, bottom);
  return (
    <svg
      className="ni-gauge__svg"
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      aria-hidden="true"
    >
      <rect
        className="ni-gauge__tube"
        x={cx - 17}
        y={top - 22}
        width={34}
        height={bottom - top + 50}
        rx={17}
      />
      <circle className="ni-gauge__tube" cx={cx} cy={bottom + 40} r={30} />
      <circle className="ni-gauge__column" cx={cx} cy={bottom + 40} r={21} />
      <rect
        className="ni-gauge__column"
        data-value={g.value}
        data-level={level}
        x={cx - 8}
        y={level}
        width={16}
        height={bottom + 26 - level}
      />
      <VerticalScale g={g} top={top} bottom={bottom} x={cx + 21} />
      <text
        className="ni-gauge__unit"
        x={cx + 100}
        y={H - 24}
        fontSize={NUMERAL_PX}
        textAnchor="middle"
      >
        {GAUGE_UNIT[g.unit]}
      </text>
    </svg>
  );
}

export const GAUGE_SIZE: Record<GaugeSpec['instrument'], { w: number; h: number }> = {
  scale: DIAL_SIZE,
  beaker: { w: BEAKER.w, h: BEAKER.h },
  thermometer: { w: THERMOMETER.w, h: THERMOMETER.h },
};

/** The labels an instrument draws (the dial thins by its ring, the jug and thermometer by height). */
export function gaugeDrawnLabels(g: GaugeSpec): number[] {
  if (g.instrument === 'scale') return dialLabels(g);
  const { top, bottom } =
    g.instrument === 'beaker'
      ? beakerScale(g)
      : { top: THERMOMETER.top, bottom: THERMOMETER.bottom };
  const stepPx = (g.labelsEvery / (g.max - g.min || 1)) * (bottom - top);
  return gaugeLabels(g, stepPx, NUMERAL_PX + 4);
}

/**
 * What a screen reader hears (K02 s6c): the instrument, its unit and its numbered range, and where
 * the pointer or the water is in marks past a numbered mark; never the reading itself.
 */
export function describeGauge(
  g: GaugeSpec,
  t: (key: string, vars?: Record<string, string | number>) => string,
): string {
  const labels = gaugeDrawnLabels(g);
  const { label, marks } = gaugePosition(g, labels);
  const what = t(`ui.gauge.${g.instrument}`, { unit: t(`ui.gauge.unit.${g.unit}`) });
  // the numbers as drawn and the marks between two of them: what a sighted child reads the
  // reading from (the picture itself is hidden from assistive technology)
  const numbers = t('ui.gauge.numbers', { list: labels.join(', ') });
  const step = labels.length > 1 ? (labels[1] as number) - (labels[0] as number) : g.ticksEvery;
  const between = Math.max(0, Math.round(step / g.ticksEvery) - 1);
  const gaps = between === 1 ? t('ui.gauge.between-one') : t('ui.gauge.between', { k: between });
  const where = t(
    `${g.instrument === 'beaker' ? 'ui.gauge.water' : 'ui.gauge.needle'}-past${marks === 1 ? '-one' : ''}`,
    { k: marks, n: label },
  );
  return `${what}. ${numbers}. ${gaps}. ${where}`;
}

export interface GaugeViewProps {
  spec: GaugeSpec;
  /** Box the picture grows into (CSS px), up to 1.25 ×; never below 32 px numerals. */
  maxWidth?: number;
  maxHeight?: number;
  label?: string;
}

export function GaugeView({ spec, maxWidth = 400, maxHeight = 400, label }: GaugeViewProps) {
  const natural = GAUGE_SIZE[spec.instrument];
  const k = Math.max(
    GAUGE_DRAW_K,
    Math.min(GAUGE_DRAW_K * 1.25, maxWidth / natural.w, maxHeight / natural.h),
  );
  return (
    <div
      className="ni-gauge"
      data-instrument={spec.instrument}
      style={{ width: natural.w * k, height: natural.h * k }}
      {...pictureProps(label)}
    >
      <div
        style={{
          transform: `scale(${k})`,
          transformOrigin: '0 0',
          width: natural.w,
          height: natural.h,
        }}
      >
        {spec.instrument === 'scale' ? (
          <Dial g={spec} />
        ) : spec.instrument === 'beaker' ? (
          <Beaker g={spec} />
        ) : (
          <Thermometer g={spec} />
        )}
      </div>
    </div>
  );
}
