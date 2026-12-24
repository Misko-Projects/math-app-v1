import { lineSteps } from '@number-island/engine';
import type { StimulusSpec } from '@number-island/shared';
import { type ReactNode, useContext, useId } from 'react';
import { pictureProps } from './a11y';
import { BARE_CARD_X, BARE_CARD_Y } from './areaModel';
import './kit.css';
import { formatNumeral, GroupThousandsContext } from '../numerals';
import {
  ARROW_LABEL_RISE,
  BARE_BELOW,
  belowBaseline,
  type LabelLevels,
  type LabelRow,
  labelBelow,
  labelWidthPx,
  MARK_LABEL_RISE,
  roomBelowLabels,
  spreadRow,
} from './labelledLine';

/**
 * A number line (03 §5.1 `number-line` stimulus): ticks, numerals (≥ 32 px, 05 §11), marks and
 * jump arcs. Drawn at a fixed pixel width so numerals never shrink below their size. Widgets that
 * place or hop on the line (number-line-place, number-line-jump) draw on top through `children`,
 * which receives the value → x mapping.
 */

export interface NumberLineScale {
  min: number;
  max: number;
  width: number;
  /** Left/right padding in px (room for the end numerals). */
  pad: number;
  /** x (px) of a value. */
  x: (value: number) => number;
  /** The value at an x (px), unclamped. */
  value: (x: number) => number;
  /** y (px) of the line itself inside the SVG (set by NumberLineView). */
  lineY: number;
}

export function numberLineScale(
  min: number,
  max: number,
  width: number,
  pad = 40,
): NumberLineScale {
  const span = max - min || 1;
  const inner = Math.max(1, width - 2 * pad);
  return {
    min,
    max,
    width,
    pad,
    x: (v) => pad + ((v - min) / span) * inner,
    value: (x) => min + ((x - pad) / inner) * span,
    lineY: 96,
  };
}

/**
 * Values from min to max in steps of `every` (multiples of `every`): the engine's `lineSteps`, the
 * same function the number-line format model snaps to, so drawn ticks and model ticks agree.
 */
export function stepsBetween(min: number, max: number, every: number | null): number[] {
  return lineSteps(min, max, every);
}

/** A value as the line prints it: a real minus sign (U+2212) below zero, as the readouts do. */
export function numeralText(v: number): string {
  return v < 0 ? `\u2212${String(Math.abs(v))}` : String(v);
}

export interface NumberLineMark {
  at: number;
  label?: string;
  arrow?: boolean;
}

export interface NumberLineViewProps {
  min: number;
  max: number;
  ticksEvery: number | null;
  labelsEvery: number | null;
  marks?: NumberLineMark[];
  jumps?: { from: number; to: number }[];
  /** Width in CSS px (default 880). */
  width?: number;
  /** Format a value for its numeral (default: the number itself). */
  format?: (value: number) => string;
  /** Accessible name. Defaults to none (decorative inside a labelled widget). */
  label?: string;
  /**
   * Accessible name from the numerals the line actually prints (#238): a narrow line prints every
   * 2nd, 5th… label, and its name must not say the ones it leaves out. Takes precedence over
   * `label`.
   */
  describe?: (printed: readonly number[]) => string;
  /**
   * Room at each end in px (default: half the widest end numeral, at least 40). A line with no
   * numerals may go down to 30, the end caps' reach.
   */
  pad?: number;
  /**
   * How far the axis runs past its first and last tick, to the arrow tips (default
   * `LINE_END_INSET` each). A widget that frames the line passes `lineEndReach(…).arrow` here.
   */
  endReach?: readonly [number, number];
  /**
   * Every tick stays, but every 5th is longer and every 10th longest (by value: 5, 10, 15, 20…),
   * so a small line keeps one tick per step and still reads at a glance. Default: all alike.
   */
  tickRhythm?: boolean;
  /**
   * The step the tick rhythm counts in (default `ticksEvery`): a line thinned to ticks every 5
   * still ranks them by value (5, 15 are fives; 10, 20 are tens).
   */
  rhythmUnit?: number;
  /**
   * Ticks at multiples of this value are long (as a tenth), the rest short (K02 slice 6b: a clock
   * timeline's hours among its five-minute ticks, told apart by length, not colour).
   */
  majorEvery?: number;
  /**
   * Marks are a pointer standing clear above the tallest tick (no dot on the line), so a small
   * line's mark never sits on a tick or touches the end arrow (picture cards).
   */
  pointerMarks?: boolean;
  /**
   * Numeral size of its tick and mark numerals (default `NUMERAL_PX`, a widget's line; a picture
   * passes `PICTURE_NUMERAL_PX`). The room below the line and above labelled marks grows with it.
   */
  numeralPx?: number;
  /** Space above the line, in px (default: room for whatever marks and jumps it shows). */
  headroom?: number;
  /**
   * 2: the given numbers' labels stand under their marks and each "?" over its own, for a line too
   * short to hold them side by side (`fitLabelledLine`, #333). Default 1: every label over its mark.
   */
  labelLevels?: LabelLevels;
  /**
   * With `pointerMarks`: a short card's row of labels (#333). Those too wide to stand over their
   * marks move apart, each joined to its own pointer by a leader.
   */
  labelRow?: LabelRow;
  /** Overlay drawn in the line's SVG coordinate space. */
  children?: (scale: NumberLineScale) => ReactNode;
  className?: string;
}

const LINE_Y = 104;
/** Numeral size on the line: well above the 32 px floor (05 §11), so it reads as big as the cards. */
export const NUMERAL_PX = 40;
/**
 * A number-line picture's numerals (a stimulus, not a widget's line): the answer pad's digit size,
 * so the numbers a child reads are as big as the ones they type (#238).
 */
export const PICTURE_NUMERAL_PX = 48;
/**
 * `pointerMarks`: the pointer's tip stands this far above the line, clear of the tallest tick (a
 * tenth tick reaches 18 px up, its round cap 2 more) by ≈ 5 px with both outlines. The pointer is
 * 22 px tall, so the line needs `POINTER_HEADROOM` above it.
 */
const POINTER_TIP_Y = 27;
export const POINTER_HEADROOM = POINTER_TIP_Y + 22 + 3;
/** The baseline of a label over its pointer. */
export const POINTER_LABEL_RISE = POINTER_TIP_Y + 28;

/** Room above a line whose marks carry labels, for numerals of `px` (88 at 40 px). */
export const marksHeadroom = (px: number = NUMERAL_PX): number => 88 + (px - NUMERAL_PX);
/** Room below a line that prints numerals, for numerals of `px` (64 at 40 px). */
export const numeralsBelow = (px: number = NUMERAL_PX): number => 64 + (px - NUMERAL_PX);

/** Rough width of a numeral string (for thinning crowded labels): 24 px a digit at 40 px, + 8. */
const numeralWidth = (s: string, px: number = NUMERAL_PX) => (s.length * 24 * px) / NUMERAL_PX + 8;

/** From an end tick to the arrow tip, and to the edge of a widget's frame around the line. */
export const LINE_END_INSET = 24;
/**
 * An end numeral, centred on its tick, may pass the frame by this much before the line makes room
 * for it. 24, not 0: the worst overhang on a shipped line is 20 px ("1000" on 0 … 1000), and
 * shipped screens must not move in #17's last pull request; only a wider numeral (PV.22.t2's
 * "1,000,000", about 66 px over) takes the rule. The smaller overhangs are a follow-up.
 */
export const END_NUMERAL_OVERHANG_LIMIT = 24;
/** Air between such a numeral and the frame edge, and between the arrow tip and the frame. */
export const END_NUMERAL_AIR = 12;
/** The end cap's tip stands this far past the axis end. */
const CAP_TIP = 6;

/** Drawn width of a numeral at `NUMERAL_PX` (Baloo 2 800): a digit or sign about 22 px, a comma 13. */
export function numeralDrawnWidth(text: string): number {
  let w = 0;
  for (const ch of text) w += ch === ',' ? 13 : 22;
  return w;
}

/** Air between two mark labels side by side. */
const MARK_LABEL_AIR = 10;

/**
 * The numeral size a picture's line draws with at `width` (#238): `PICTURE_NUMERAL_PX`, or less
 * (never below `NUMERAL_PX`) where two labelled marks stand too close for their labels at that
 * size, so labels never touch (CNT.18.t2's 110 ? ? ? 114 on a short line).
 */
export function pictureLineNumeralPx(
  min: number,
  max: number,
  marks: readonly NumberLineMark[],
  width: number,
): number {
  const labelled = marks
    .filter((m): m is NumberLineMark & { label: string } => m.label !== undefined)
    .sort((a, b) => a.at - b.at);
  if (labelled.length < 2) return PICTURE_NUMERAL_PX;
  const s = numberLineViewScale({ min, max, width, headroom: 0, numeralPx: PICTURE_NUMERAL_PX });
  let px = PICTURE_NUMERAL_PX;
  for (let i = 1; i < labelled.length; i += 1) {
    const a = labelled[i - 1] as (typeof labelled)[number];
    const b = labelled[i] as (typeof labelled)[number];
    const dx = Math.abs(s.x(b.at) - s.x(a.at));
    // Half of each label at NUMERAL_PX, scaled to the size that fits with air between.
    const half = (numeralDrawnWidth(a.label) + numeralDrawnWidth(b.label)) / 2;
    px = Math.min(px, (NUMERAL_PX * (dx - MARK_LABEL_AIR)) / half);
  }
  return Math.max(NUMERAL_PX, Math.floor(px));
}

/** Labels of the standard card closer than this on screen count as touching (`plainLineNumeralPx`). */
const LABEL_CLEAR = 4;

/**
 * The px a line's mark labels are drawn at when the standard picture card (`StimulusView`, a line
 * with no tick numerals or jumps) is scaled into `box`; 0 where two of them would touch (#333).
 */
export function plainLineNumeralPx(
  spec: Extract<StimulusSpec, { kind: 'number-line' }>,
  box: { w: number; h: number },
): number {
  const { min, max } = spec;
  const width = Math.min(box.w, 880);
  const marks = spec.marks ?? [];
  const px = pictureLineNumeralPx(min, max, marks, width);
  const height = marksHeadroom(px) + BARE_BELOW;
  const scale = Math.min(1, box.w / (width + BARE_CARD_X), box.h / (height + BARE_CARD_Y));
  const s = numberLineViewScale({ min, max, width, headroom: 0, numeralPx: px });
  const labels = marks
    .flatMap((m) => (m.label === undefined ? [] : [{ x: s.x(m.at), w: labelWidthPx(m.label, px) }]))
    .sort((a, b) => a.x - b.x);
  const touch = labels.some((b, i) => {
    const a = labels[i - 1];
    return a !== undefined && (b.x - a.x - (a.w + b.w) / 2) * scale < LABEL_CLEAR;
  });
  return touch ? 0 : px * scale;
}

/**
 * How far the axis (`arrow`, the end cap's tip `CAP_TIP` beyond) and a frame around the line
 * (`frame`) reach past an end tick whose numeral is `numeral` (null: no numeral there). A numeral
 * passing the frame by up to `END_NUMERAL_OVERHANG_LIMIT` keeps today's `LINE_END_INSET` for both.
 * A wider one gets the cap's tip level with the numeral's edge and the frame `END_NUMERAL_AIR`
 * beyond both, inside the line's end room (`pad`, which already holds half the widest end
 * numeral): the box does not grow and the ticks do not move.
 */
export function lineEndReach(numeral: string | null): { arrow: number; frame: number } {
  return lineEndReachForWidth(numeral === null ? 0 : numeralDrawnWidth(numeral));
}

/** `lineEndReach` for an end numeral `width` px wide (0: none). */
export function lineEndReachForWidth(width: number): { arrow: number; frame: number } {
  const half = width / 2;
  if (half - LINE_END_INSET <= END_NUMERAL_OVERHANG_LIMIT) {
    return { arrow: LINE_END_INSET, frame: LINE_END_INSET };
  }
  return { arrow: half - CAP_TIP, frame: half + END_NUMERAL_AIR };
}

/**
 * The values a line prints numerals at: every `labelsEvery`, thinned to an even stride (every
 * 2nd, 5th, 10th…) when they would touch, minus a mark's position that carries its own label.
 */
export function lineLabelValues({
  min,
  max,
  labelsEvery,
  marks,
  format,
  scale,
  numeralPx = NUMERAL_PX,
}: {
  min: number;
  max: number;
  labelsEvery: number | null;
  marks: readonly NumberLineMark[];
  format: (value: number) => string;
  scale: Pick<NumberLineScale, 'x'>;
  /** The view's `numeralPx`. */
  numeralPx?: number;
}): number[] {
  const candidates = stepsBetween(min, max, labelsEvery);
  const widest = Math.max(0, ...candidates.map((v) => numeralWidth(format(v), numeralPx)));
  const spacing = labelsEvery ? Math.abs(scale.x(min + labelsEvery) - scale.x(min)) : 0;
  const stride = [1, 2, 5, 10, 20, 50, 100].find((k) => spacing * k >= widest + 10) ?? 100;
  const unit = (labelsEvery ?? 1) * stride;
  // Positions compare at the label steps' 6-decimal precision, so a computed 0.1 + 0.2 still matches 0.3.
  const at6 = (v: number) => Number(v.toFixed(6));
  const relabelled = new Set(marks.filter((m) => m.label !== undefined).map((m) => at6(m.at)));
  return candidates.filter(
    (v) => Math.abs(v / unit - Math.round(v / unit)) < 1e-6 && !relabelled.has(at6(v)),
  );
}

/**
 * The exact scale a `NumberLineView` with these props draws with (same end padding), with
 * `lineY` = `headroom`. Widgets that lay HTML controls over the line (a draggable marker, a
 * hopping critter) position them with it, in the SVG's own pixel coordinates.
 */
export function numberLineViewScale({
  min,
  max,
  width = 880,
  format = numeralText,
  headroom,
  pad: padProp,
  numeralPx = NUMERAL_PX,
}: {
  min: number;
  max: number;
  width?: number;
  format?: (value: number) => string;
  headroom: number;
  /** The view's `pad` prop, when it is given one. */
  pad?: number;
  /** The view's `numeralPx`. */
  numeralPx?: number;
}): NumberLineScale {
  const pad = Math.max(30, padProp ?? Math.max(40, numeralWidth(format(max), numeralPx) / 2 + 8));
  return { ...numberLineScale(min, max, width, pad), lineY: headroom };
}

export function NumberLineView({
  min,
  max,
  ticksEvery,
  labelsEvery,
  marks = [],
  jumps = [],
  width = 880,
  format: formatProp,
  label: labelProp,
  describe,
  headroom,
  pad: padProp,
  endReach = [LINE_END_INSET, LINE_END_INSET],
  tickRhythm = false,
  rhythmUnit,
  majorEvery,
  pointerMarks = false,
  numeralPx = NUMERAL_PX,
  labelLevels = 1,
  labelRow,
  children,
  className,
}: NumberLineViewProps) {
  const group = useContext(GroupThousandsContext);
  const format =
    formatProp ??
    (group
      ? (v: number) => (v < 0 ? `−${formatNumeral(-v, true)}` : formatNumeral(v, true))
      : numeralText);
  const arrowId = `ni-arrow-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const s = numberLineViewScale({
    min,
    max,
    width,
    format,
    headroom: LINE_Y,
    pad: padProp,
    numeralPx,
  });
  const pad = s.pad;
  const ticks = stepsBetween(min, max, ticksEvery);
  // Numerals: every labelsEvery. When they would touch, keep an even stride (every 2nd, 5th, 10th…
  // label) so the pattern stays regular, never a greedy gap here and there. Numerals follow
  // labelsEvery (which numbers a question hides is the generator's choice, 03 §5.1), with one
  // rule: a mark that carries its own label ("?", or a given number) replaces the tick's numeral,
  // so a hidden term is never printed under its "?". A bare arrow mark keeps its numeral.
  const labels = lineLabelValues({ min, max, labelsEvery, marks, format, scale: s, numeralPx });
  const label = describe ? describe(labels) : labelProp;
  // Where a jump lands, its own arrowhead points at the mark; no second pointer on top of it.
  const jumpEnds = new Set(jumps.map((j) => j.to));
  const [reachLo, reachHi] = endReach;
  // Jump arcs and arrow pointers need room above the line; a bare line doesn't.
  const lineY =
    headroom ??
    (jumps.length > 0
      ? LINE_Y
      : marks.some((m) => m.arrow || m.label !== undefined)
        ? marksHeadroom(numeralPx)
        : 30);
  // A row with leaders: where each label stands, and pointers narrow enough to tell close marks apart.
  const inPlace = [...marks].sort((a, b) => a.at - b.at);
  const row = inPlace.flatMap((m) =>
    m.label ? [{ m, x: s.x(m.at), w: labelWidthPx(m.label, numeralPx) }] : [],
  );
  const rise = labelRow?.rise ?? 0;
  const moved = labelRow && rise > 0 ? spreadRow(row, labelRow.air, width) : [];
  const labelX = new Map(row.map(({ m, x }, i) => [m, moved[i] ?? x]));
  const closest = Math.min(
    ...inPlace.slice(1).map((m, i) => s.x(m.at) - s.x((inPlace[i] as NumberLineMark).at)),
  );
  const pointerHalf = labelRow ? Math.min(11, Math.max(3, (closest - 4) / 2)) : 11;
  // Room below the line only when numerals are drawn there.
  const below = (m: NumberLineMark) => m.label !== undefined && labelBelow(m.label, labelLevels);
  const height =
    lineY +
    (labels.length > 0
      ? numeralsBelow(numeralPx)
      : marks.some(below)
        ? roomBelowLabels(numeralPx)
        : pointerMarks
          ? 22
          : BARE_BELOW);
  const svg = (
    // biome-ignore lint/a11y/noSvgWithoutTitle: decorative (aria-hidden) when static; a named group when a widget draws controls in it
    <svg
      className={['ni-numberline', className].filter(Boolean).join(' ')}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      {...(children ? { role: 'group', 'aria-label': label } : { 'aria-hidden': true })}
      focusable="false"
    >
      {/* Jump arcs above the line. */}
      {jumps.map((j) => {
        const x1 = s.x(j.from);
        const x2 = s.x(j.to);
        const h = Math.min(70, 18 + Math.abs(x2 - x1) * 0.35);
        return (
          <path
            key={`${j.from}>${j.to}`}
            className="ni-numberline__jump"
            // Arcs start and end above the tick tops, so the arrowhead stays clear of any marker.
            d={`M${x1} ${lineY - 22} Q${(x1 + x2) / 2} ${lineY - 22 - 2 * h} ${x2} ${lineY - 22}`}
            markerEnd={`url(#${arrowId})`}
          />
        );
      })}
      <defs>
        <marker
          id={arrowId}
          viewBox="0 0 10 10"
          refX="6"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"
        >
          <path d="M0 0 10 5 0 10z" fill="var(--color-coral-deep)" />
        </marker>
      </defs>
      <line
        className="ni-numberline__axis"
        x1={pad - reachLo}
        x2={width - pad + reachHi}
        y1={lineY}
        y2={lineY}
      />
      <line
        className="ni-numberline__stitch"
        x1={pad - reachLo + 8}
        x2={width - pad + reachHi - 8}
        y1={lineY}
        y2={lineY}
      />
      <path
        className="ni-numberline__cap"
        d={`M${pad - reachLo - CAP_TIP} ${lineY}l12 -9v18z M${width - pad + reachHi + CAP_TIP} ${lineY}l-12 -9v18z`}
      />
      {ticks.map((v) => {
        const step = Math.round(v / (rhythmUnit ?? ticksEvery ?? 1));
        const major =
          majorEvery !== undefined && Math.abs(v / majorEvery - Math.round(v / majorEvery)) < 1e-6;
        const rank =
          majorEvery !== undefined
            ? major
              ? 'ten'
              : 'one'
            : !tickRhythm
              ? 'all'
              : step % 10 === 0
                ? 'ten'
                : step % 5 === 0
                  ? 'five'
                  : 'one';
        const half = rank === 'ten' ? 18 : rank === 'five' ? 14 : rank === 'one' ? 8 : 14;
        return (
          <line
            key={`t${v}`}
            className="ni-numberline__tick"
            data-rank={tickRhythm || majorEvery !== undefined ? rank : undefined}
            data-at={v}
            x1={s.x(v)}
            x2={s.x(v)}
            y1={lineY - half}
            y2={lineY + half}
          />
        );
      })}
      {labels.map((v) => (
        <text
          key={`l${v}`}
          className="ni-numberline__numeral"
          x={s.x(v)}
          y={lineY + belowBaseline(numeralPx)}
          fontSize={numeralPx}
          textAnchor="middle"
        >
          {format(v)}
        </text>
      ))}
      {marks.map((m) => (
        <g key={`m${m.at}`} className="ni-numberline__mark" data-at={m.at}>
          {pointerMarks ? null : <circle cx={s.x(m.at)} cy={lineY} r={9} />}
          {(m.arrow || pointerMarks) && !jumpEnds.has(m.at) ? (
            <path
              className="ni-numberline__pointer"
              d={
                pointerMarks
                  ? `M${s.x(m.at)} ${lineY - POINTER_TIP_Y}l-${pointerHalf} -22h${2 * pointerHalf}z`
                  : `M${s.x(m.at)} ${lineY - 16}l-14 -22h28z`
              }
            />
          ) : null}
          {rise > 0 && m.label ? (
            <path
              className="ni-numberline__leader"
              d={`M${labelX.get(m)} ${lineY - POINTER_LABEL_RISE - rise + 8}L${s.x(m.at)} ${lineY - POINTER_TIP_Y - 22}`}
            />
          ) : null}
          {m.label !== undefined ? (
            <text
              className="ni-numberline__marklabel"
              x={labelX.get(m) ?? s.x(m.at)}
              y={
                below(m)
                  ? lineY + belowBaseline(numeralPx)
                  : lineY -
                    (pointerMarks
                      ? POINTER_LABEL_RISE + rise
                      : m.arrow && !jumpEnds.has(m.at)
                        ? ARROW_LABEL_RISE
                        : MARK_LABEL_RISE)
              }
              fontSize={numeralPx}
              textAnchor="middle"
            >
              {m.label}
            </text>
          ) : null}
          {/* A card is named by its numbers: two of them read as two, not as one long one. */}
          {pointerMarks && m.label !== undefined ? ' ' : null}
        </g>
      ))}
      {children?.({ ...s, lineY })}
    </svg>
  );
  // A static line with a name is one picture; an interactive one exposes its own controls.
  return label && !children ? <div {...pictureProps(label)}>{svg}</div> : svg;
}
