import type { ExpressionSpec, ExpressionToken, StimulusSpec } from '@number-island/shared';
import type { CSSProperties, ReactNode } from 'react';
import { useNarrationText } from '../../preferences/UiProvider';
import { AreaModelView } from './AreaModelView';
import { pictureProps } from './a11y';
import { describeAreaModel } from './areaModel';
import { BarModelView } from './BarModelView';
import { describeBarModel } from './barModel';
import { ChartView } from './ChartView';
import { ClockView } from './ClockView';
import { CoinsView, describeCoins } from './CoinsView';
import { FractionView, fractionWords } from './FractionView';
import { shapeFrame } from './fractionShapes';
import { describeGauge, GaugeView } from './GaugeView';
import { describeGridParts, GridPartsView } from './GridPartsView';
import { dotsLayout, groupIndexes, objectSetLayout } from './layout';
import { NumberLineView, pictureLineNumeralPx } from './NumberLineView';
import { ObjectSetView } from './ObjectSetView';
import { PlacePartsView } from './PlacePartsView';
import { PvChartView } from './PvChartView';
import { describeNumberBond, describeNumberLine } from './pictureNames';
import { describePvChart, PV_CHART_FRAME } from './pvChart';
import {
  BalancePictureView,
  DigitCardsView,
  InOutView,
  RectanglesView,
  SkipRuleView,
} from './SaidPictures';
import { type ShapeFelt, ShapeSetView } from './ShapeView';
import { ObjectSprite } from './sprites';
import { STIMULUS_KINDS } from './stimulusKinds';
import './kit.css';
import { useNumeral } from '../numerals';

/** For a picture drawn outside WidgetHost (a hint card): the item's thousands commas (02 K21). */
export { GroupThousandsContext } from '../numerals';

/** Between the two strips of a two-strip picture (FRA.05): close, so their cuts read as one column. */
const TWO_STRIPS_GAP = 10;

/**
 * Static pictures for `StimulusSpec` (03 §5.1): what many formats show above their answer control
 * (numeral-pick, number-pad, dot-flash, compare, order, …). Each kind has one renderer below, and
 * the switch is exhaustive: a kind added to `StimulusSpec` does not compile here, or in
 * `STIMULUS_KINDS` (stimulusKinds.ts), until someone decides how it is drawn. A kind a later
 * widget issue still owes (`placeholder` in that table; none since bar models, #17 slice 4d)
 * would draw a neutral card (and a dev tag), so an item never breaks.
 *
 * A stimulus is a picture, not an answer: its accessible name says what it is ("Look at the
 * picture"), never the quantity the child is asked for.
 */

/**
 * A written number with the digit at `place` (0 the ones, counted from the right past any comma or
 * point) in a mark: the digit a prompt names ("What is the 5 worth?"). No such place: as written.
 * A screen reader hears the number, then `said` ("the 9 is marked"), never what the digit is worth.
 */
function markDigit(text: string, place: number, said: (d: string) => string): ReactNode {
  let seen = -1;
  for (let i = text.length - 1; i >= 0; i -= 1) {
    if (!/\p{Nd}/u.test(text[i] as string)) continue;
    seen += 1;
    if (seen === place) {
      return (
        <>
          {text.slice(0, i)}
          <span className="ni-expr__mark">{text[i]}</span>
          {text.slice(i + 1)}
          <span className="ni-visually-hidden"> {said(text[i] as string)}</span>
        </>
      );
    }
  }
  return text;
}

export interface StimulusViewProps {
  spec: StimulusSpec;
  /** Box the picture fits in, in CSS px. */
  maxWidth?: number;
  maxHeight?: number;
  /** Smallest object cell in px (default 28); small pictures (choice cards) may go lower. */
  minCell?: number;
  /** Renders a blank token of an expression stimulus (number-pad draws its entry slots here). */
  renderBlank?: (id: string) => ReactNode;
  /** Shapes: px per shape unit, so several pictures share one scale (default: fit the box). */
  shapeUnitPx?: number;
  /** Shapes: the felt treatment shared by every shape on screen (`shapeSetFelt`). */
  shapeFelt?: ShapeFelt;
  /** Accessible name; defaults to the generic "picture" label. */
  label?: string;
  className?: string;
  /** Base-ten blocks in rows (`BaseTenView` `rows`): flats in rows of four, the rods under them. */
  baseTenRows?: boolean;
  /** A `pv-chart` with `op`: the digits typed so far, drawn in its answer row (number-pad). */
  pvAnswer?: string;
  /** A two-step bar model's step numbers "1" and "2" (default on; the number pad drops them). */
  barSteps?: boolean;
}

export function StimulusView({
  spec,
  maxWidth = 720,
  maxHeight = 300,
  minCell,
  renderBlank,
  shapeUnitPx,
  shapeFelt,
  label,
  className,
  baseTenRows = false,
  pvAnswer,
  barSteps = true,
}: StimulusViewProps) {
  const t = useNarrationText();
  const num = useNumeral();
  const name = label ?? t('ui.widget.picture');
  const cls = ['ni-stimulus', className].filter(Boolean).join(' ');
  switch (spec.kind) {
    case 'none':
      return null;
    case 'objects':
      return (
        <div className={cls} data-kind="objects">
          <ObjectSetView
            layout={objectSetLayout(spec.set)}
            maxWidth={maxWidth}
            maxHeight={maxHeight}
            minCell={minCell}
            label={name}
          />
        </div>
      );
    case 'dots':
      return (
        <div className={cls} data-kind="dots">
          {spec.arrangement === 'fingers' ? (
            <FingersView groups={spec.groups} label={name} maxHeight={maxHeight} />
          ) : (
            <ObjectSetView
              layout={dotsLayout(spec)}
              maxWidth={maxWidth}
              maxHeight={maxHeight}
              minCell={minCell}
              label={name}
            />
          )}
        </div>
      );
    case 'ten-frame':
      return (
        <div className={cls} data-kind="ten-frame">
          <TenFrameView
            frames={spec.frames}
            filled={spec.filled}
            colors={spec.colors}
            label={name}
            maxWidth={maxWidth}
            maxHeight={maxHeight}
          />
        </div>
      );
    case 'rekenrek':
      return (
        <div className={cls} data-kind="rekenrek">
          <RekenrekView rows={spec.rows} label={name} />
        </div>
      );
    case 'number-line': {
      // Named by the numbers it writes and its jumps, a "?" as missing (#238); a caller's label
      // (a hint card's title) comes first.
      // Only the numerals the line prints at this width are said.
      const said = (drawn: readonly number[]) => describeNumberLine(spec, t, drawn);
      return (
        <div className={cls} data-kind="number-line">
          <NumberLineView
            min={spec.min}
            max={spec.max}
            ticksEvery={spec.ticksEvery}
            labelsEvery={spec.labelsEvery}
            marks={spec.marks}
            jumps={spec.jumps}
            width={Math.min(maxWidth, 880)}
            numeralPx={pictureLineNumeralPx(
              spec.min,
              spec.max,
              spec.marks ?? [],
              Math.min(maxWidth, 880),
            )}
            describe={(drawn) => (label ? `${label}: ${said(drawn)}` : said(drawn))}
          />
        </div>
      );
    }
    case 'number-bond': {
      const said = describeNumberBond(spec, t);
      return (
        <div className={cls} data-kind="number-bond">
          <NumberBondView
            whole={spec.whole}
            parts={spec.parts}
            label={label ? `${label}: ${said}` : said}
          />
        </div>
      );
    }
    case 'place-parts':
      return (
        <div className={cls} data-kind="place-parts">
          {/* The parts are the picture: a caller's label (a hint card's title) comes first. */}
          <PlacePartsView parts={spec.parts} label={label} />
        </div>
      );
    case 'expression':
      return (
        <div className={cls} data-kind="expression">
          <ExpressionView expr={spec.expr} renderBlank={renderBlank} />
        </div>
      );
    case 'groups':
      return (
        <div className={cls} data-kind="groups">
          <ObjectSetView
            layout={objectSetLayout({
              count: spec.groups * spec.perGroup,
              sprite: spec.sprite,
              layout: 'groups',
              groups: Array.from({ length: spec.groups }, () => spec.perGroup),
              layoutSeed: 1,
            })}
            maxWidth={maxWidth}
            maxHeight={maxHeight}
            minCell={minCell}
            label={name}
          />
        </div>
      );
    case 'array':
      return (
        <div className={cls} data-kind="array">
          <ObjectSetView
            layout={objectSetLayout({
              count: spec.rows * spec.cols,
              sprite: spec.sprite ?? 'counter',
              layout: 'array',
              rows: spec.rows,
              layoutSeed: 1,
            })}
            maxWidth={maxWidth}
            maxHeight={maxHeight}
            minCell={minCell}
            label={name}
          />
        </div>
      );
    case 'base-ten':
      return (
        <div className={cls} data-kind="base-ten">
          <BaseTenView
            hundreds={spec.hundreds}
            tens={spec.tens}
            ones={spec.ones}
            thousands={spec.thousands ?? 0}
            // Tenths and hundredths (#239, DEC.02.t4): named by their counts, never the decimal.
            label={
              spec.wholeIs === 'flat'
                ? `${label ? `${label}: ` : ''}${t('ui.widget.bt.decimal', {
                    tenths: spec.tens,
                    hundredths: spec.ones,
                  })}`
                : name
            }
            rows={baseTenRows}
            wholeFlat={spec.wholeIs === 'flat'}
          />
        </div>
      );
    case 'scene':
      return (
        <div className={cls} data-kind="scene" role="img" aria-label={name}>
          {spec.sprites.map((s) => (
            <ObjectSetView
              key={s.sprite}
              layout={objectSetLayout({
                count: s.count,
                sprite: s.sprite,
                layout: 'line',
                layoutSeed: 1,
              })}
              maxWidth={maxWidth}
              maxHeight={maxHeight / Math.max(1, spec.sprites.length)}
            />
          ))}
        </div>
      );
    case 'fraction': {
      // Drawn at the whole's own size, never above it: two wholes of one shape are one size, so
      // only the cuts and the filled parts differ (FitPicture scales the pictures alike).
      const frame = shapeFrame(spec.shape);
      if (spec.below) {
        // Two strips of one whole (FRA.05): one size, one left edge, so equal shaded lengths line
        // up. Named by both strips' parts and shading, never by whether they match.
        const below = spec.below;
        const each = {
          maxWidth: Math.min(maxWidth, frame.width),
          maxHeight: Math.min((maxHeight - TWO_STRIPS_GAP) / 2, frame.height),
        };
        const described = [
          t('ui.frac.two-strips'),
          t('ui.frac.two-strips-top', { n: spec.parts, s: spec.shaded }),
          t('ui.frac.two-strips-bottom', { n: below.parts, s: below.shaded }),
        ].join(' ');
        return (
          <div
            className={`${cls} ni-stimulus--two-strips`}
            data-kind="fraction"
            data-two-strips="true"
            role="img"
            aria-label={label ? `${label}: ${described}` : described}
          >
            <FractionView
              shape="bar"
              parts={spec.parts}
              shaded={spec.shaded}
              equalParts
              {...each}
            />
            <FractionView
              shape="bar"
              parts={below.parts}
              shaded={below.shaded}
              equalParts
              {...each}
            />
          </div>
        );
      }
      // A bar in tenths (DEC.01.t3, #17 slice 7c; no fraction row cuts in tenths) is named part by
      // part, so a screen-reader user counts the shaded parts as a sighted child does.
      const tenthsBar =
        label === undefined && spec.shape === 'bar' && spec.parts === 10
          ? [
              t('ui.widget.frac.tenths-bar'),
              ...Array.from({ length: 10 }, (_, i) =>
                t(i < spec.shaded ? 'ui.widget.frac.part.shaded' : 'ui.widget.frac.part.empty'),
              ),
            ].join('. ')
          : null;
      return (
        <div className={cls} data-kind="fraction">
          <FractionView
            shape={spec.shape}
            parts={spec.parts}
            shaded={spec.shaded}
            equalParts={spec.equalParts}
            maxWidth={Math.min(maxWidth, frame.width)}
            maxHeight={Math.min(maxHeight, frame.height)}
            label={tenthsBar ?? name}
          />
        </div>
      );
    }
    case 'chart':
      return (
        <div className={cls} data-kind="chart">
          <ChartView
            chart={spec.chart}
            maxWidth={maxWidth}
            maxHeight={maxHeight}
            // A picture graph (#239) is named by its key and each row's pictures, never a total.
            label={
              spec.chart.kind === 'picture'
                ? `${label ? `${label}: ` : ''}${describePictureGraph(spec.chart, t)}`
                : name
            }
            // Its rows get the chart's top and bottom padding (4 px, not 12): two lines of five
            // pictures a row keep the counted bar in the number pad's box at 960 × 600.
            padY={spec.chart.kind === 'picture' ? 4 : undefined}
            stimulus
          />
        </div>
      );
    case 'shape':
      return (
        <div className={cls} data-kind="shape">
          <ShapeSetView
            shapes={spec.shapes}
            maxWidth={maxWidth}
            maxHeight={maxHeight}
            unitPx={shapeUnitPx}
            setFelt={shapeFelt}
            label={name}
          />
        </div>
      );
    case 'gauge':
      return (
        <div className={cls} data-kind="gauge">
          <GaugeView
            spec={spec}
            maxWidth={maxWidth}
            maxHeight={maxHeight}
            label={label ? `${label}: ${describeGauge(spec, t)}` : describeGauge(spec, t)}
          />
        </div>
      );
    case 'clock':
      return (
        <div className={cls} data-kind="clock">
          <ClockView
            h={spec.h}
            m={spec.m}
            numerals={spec.numerals}
            digital={spec.digital}
            label={name}
            maxWidth={maxWidth}
            maxHeight={maxHeight}
          />
        </div>
      );
    case 'coins':
      return (
        <div className={cls} data-kind="coins">
          <CoinsView
            coins={spec.coins}
            bills={spec.bills}
            label={label ?? describeCoins(spec.coins, spec.bills ?? [], t)}
            maxWidth={maxWidth}
            maxHeight={maxHeight}
          />
        </div>
      );
    case 'grid-parts':
      return (
        <div className={cls} data-kind="grid-parts">
          <GridPartsView
            spec={spec}
            maxWidth={maxWidth}
            maxHeight={maxHeight}
            // The parts are the picture: a caller's label (a hint card's title) comes first.
            label={label ? `${label}: ${describeGridParts(spec, t)}` : describeGridParts(spec, t)}
          />
        </div>
      );
    case 'area-model':
      return (
        <div className={cls} data-kind="area-model">
          <AreaModelView
            spec={spec}
            maxWidth={maxWidth}
            maxHeight={maxHeight}
            label={label ? `${label}: ${describeAreaModel(spec, t)}` : describeAreaModel(spec, t)}
          />
        </div>
      );
    case 'pv-chart':
      return (
        <div className={cls} data-kind="pv-chart">
          <PvChartView
            spec={spec}
            // Laid out inside its frame, so the frame never makes it scale down.
            maxWidth={maxWidth - PV_CHART_FRAME.w}
            maxHeight={maxHeight - PV_CHART_FRAME.h}
            answer={pvAnswer}
            label={
              label ? `${label}: ${describePvChart(spec, t, num)}` : describePvChart(spec, t, num)
            }
          />
        </div>
      );
    case 'bar-model':
      return (
        <div className={cls} data-kind="bar-model">
          <BarModelView
            spec={spec}
            maxWidth={maxWidth}
            steps={barSteps}
            // The structure is the picture: a caller's label (a hint card's title) comes first, never instead.
            label={
              label
                ? `${label}: ${describeBarModel(spec, t, barSteps)}`
                : describeBarModel(spec, t, barSteps)
            }
          />
        </div>
      );
    // #234: numbers a prompt says, each named by its own numbers (a caller's label first).
    case 'in-out':
      return (
        <div className={cls} data-kind="in-out">
          <InOutView rows={spec.rows} label={label} />
        </div>
      );
    case 'digit-cards':
      return (
        <div className={cls} data-kind="digit-cards">
          <DigitCardsView digits={spec.digits} label={label} />
        </div>
      );
    case 'skip-rule':
      return (
        <div className={cls} data-kind="skip-rule">
          {/* A box narrower than about its height (beside the kindergarten keys): the hop on top. */}
          <SkipRuleView by={spec.by} label={label} stacked={maxWidth < 1.4 * maxHeight} />
        </div>
      );
    // #239: rectangles said by their sides, and a balance riddle (a caller's label first).
    case 'rectangles':
      return (
        <div className={cls} data-kind="rectangles">
          <RectanglesView spec={spec} label={label} />
        </div>
      );
    case 'balance':
      return (
        <div className={cls} data-kind="balance">
          <BalancePictureView spec={spec} label={label} />
        </div>
      );
    default: {
      // Unreachable while the switch is exhaustive: a new kind fails to compile on the next line.
      // Data that skipped the schema still gets the card at run time, never a crash.
      const unknown: never = spec;
      return (
        <PlaceholderCard kind={(unknown as { kind: string }).kind} className={cls} label={name} />
      );
    }
  }
}

/** The neutral card of a kind that has no drawing yet (`placeholder` in `STIMULUS_KINDS`). */
function PlaceholderCard({
  kind,
  className,
  label,
}: {
  kind: string;
  className: string;
  label: string;
}) {
  return (
    <div
      className={className}
      data-kind={kind}
      data-unsupported="true"
      data-status={(STIMULUS_KINDS as Record<string, string>)[kind] ?? 'unknown'}
      role="img"
      aria-label={label}
    >
      <ObjectSprite sprite="pebble" />
      {import.meta.env?.DEV ? (
        <code className="ni-stimulus__dev" aria-hidden="true">
          {kind}
        </code>
      ) : null}
    </div>
  );
}

// ---------- fingers ----------

/** Raised fingers, one hand per group of up to 5 (03 §3.2 `fingers`). */
export function FingersView({
  groups,
  label,
  maxHeight = 260,
}: {
  groups: readonly number[];
  label?: string;
  maxHeight?: number;
}) {
  // Split groups into hands of at most five raised fingers.
  const hands: { id: string; up: number; group: number }[] = [];
  groups.forEach((g, gi) => {
    let left = Math.max(0, g);
    do {
      hands.push({ id: `h${hands.length}`, up: Math.min(5, left), group: gi });
      left -= 5;
    } while (left > 0);
  });
  const h = Math.min(220, maxHeight);
  return (
    <div className="ni-fingers" {...pictureProps(label)}>
      {hands.map((hand, i) => (
        <HandArt
          key={hand.id}
          up={hand.up}
          tone={hand.group % 2 === 1 ? 'b' : 'a'}
          height={h}
          mirror={i % 2 === 1}
          group={hand.group}
        />
      ))}
    </div>
  );
}

/**
 * Fingers left to right: thumb, index, middle, ring, pinky. x is the finger's centre, `top`
 * the tip of a raised finger, in a 100 × 120 box; the palm spans x 20–80 from y 52 down.
 */
const FINGERS = [
  { x: 14, top: 44, w: 16, tilt: -34 }, // thumb, on the side
  { x: 31, top: 8, w: 15, tilt: -5 },
  { x: 46, top: 2, w: 15, tilt: 0 },
  { x: 61, top: 6, w: 15, tilt: 4 },
  { x: 75, top: 18, w: 14, tilt: 9 },
];

/**
 * The order fingers go up: index, middle, ring, pinky, then the thumb. 1–4 never use the thumb
 * (a sideways thumb reads as up or down), so every count is unambiguous; 5 is the open hand.
 */
const RAISE_ORDER: readonly number[] = [4, 0, 1, 2, 3];

/** Left edge of a hand's drawing box: room for the raised thumb's tip and outline. */
const HAND_X0 = -6;

/**
 * One hand with `up` fingers raised (index first, thumb last; RAISE_ORDER), decorative. `mirror`
 * draws the other hand; `group` tags the stimulus group it belongs to (`data-group`, for overlays
 * such as dot-flash's group rings). make-set's `hands` container draws its two hands with it.
 */
export function HandArt({
  up,
  tone,
  height,
  mirror,
  group,
}: {
  up: number;
  tone: 'a' | 'b';
  height: number;
  mirror: boolean;
  group?: number;
}) {
  const skin = tone === 'b' ? 'var(--color-sunshine-light)' : 'var(--color-horizon)';
  const line = tone === 'b' ? 'var(--color-sun-deep)' : 'var(--color-wood-deep)';
  const PALM_TOP = 52;
  const finger = (i: number) => {
    const f = FINGERS[i] as (typeof FINGERS)[number];
    const raised = (RAISE_ORDER[i] ?? 9) < up;
    if (!raised && i === 0) {
      // A folded thumb lies across the palm: a short sideways stub, clearly not pointing up.
      return (
        <rect
          key={i}
          x={22}
          y={66}
          width={30}
          height={13}
          rx={6.5}
          fill={skin}
          stroke={line}
          strokeWidth="3"
        />
      );
    }
    // A raised finger reaches up from inside the palm; a folded one is a knuckle on top of it.
    const cx = f.x;
    const top = raised ? f.top : PALM_TOP - 6;
    const bottom = raised ? PALM_TOP + 18 : top + 16;
    return (
      <rect
        key={i}
        x={cx - f.w / 2}
        y={top}
        width={f.w}
        height={bottom - top}
        rx={f.w / 2}
        fill={skin}
        stroke={line}
        strokeWidth="3"
        transform={raised ? `rotate(${f.tilt} ${f.x} ${PALM_TOP + 10})` : undefined}
        data-raised={raised ? 'true' : undefined}
      />
    );
  };
  const raisedIdx = FINGERS.map((_, i) => i).filter((i) => (RAISE_ORDER[i] ?? 9) < up);
  const foldedIdx = FINGERS.map((_, i) => i).filter((i) => (RAISE_ORDER[i] ?? 9) >= up);
  return (
    <svg
      className="ni-hand-art"
      // The raised thumb, tilted out about its base, has a box reaching x ≈ -4.2 with its outline:
      // the drawing starts at HAND_X0 so the whole thumb shows (an SVG clips at its viewBox).
      viewBox={`${HAND_X0} 0 ${100 - HAND_X0} 124`}
      height={height}
      width={(height * (100 - HAND_X0)) / 124}
      aria-hidden="true"
      focusable="false"
      data-up={up}
      data-group={group}
      style={mirror ? { transform: 'scaleX(-1)' } : undefined}
    >
      {raisedIdx.map(finger)}
      <path
        d={`M20 ${PALM_TOP + 4}c0-3 2-5 5-5h50c3 0 5 2 5 5v32c0 16-13 28-29 28h-2c-16 0-29-12-29-28V${PALM_TOP + 4}Z`}
        fill={skin}
        stroke={line}
        strokeWidth="3"
      />
      {foldedIdx.map(finger)}
      <path
        d="M38 96c7 3 17 3 24 0"
        stroke={line}
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.5"
        fill="none"
      />
    </svg>
  );
}

// ---------- ten-frame ----------

export function TenFrameView({
  frames,
  filled,
  colors,
  label,
  maxWidth = 720,
  maxHeight = 300,
}: {
  frames: 1 | 2;
  filled: readonly number[];
  colors?: readonly ('a' | 'b')[][];
  label?: string;
  maxWidth?: number;
  maxHeight?: number;
}) {
  const objects = [];
  const outlines = [];
  for (let f = 0; f < frames; f++) {
    outlines.push({ x: f * 5.5, y: 0, cols: 5, rows: 2 });
    const n = Math.max(0, Math.min(10, filled[f] ?? 0));
    for (let k = 0; k < n; k++) {
      const c = colors?.[f]?.[k] ?? 'a';
      objects.push({
        index: f * 10 + k,
        kind: 'object' as const,
        sprite: 'counter',
        // A margin inside each cell, so counters never touch the frame lines.
        x: f * 5.5 + (k % 5) + 0.09,
        y: Math.floor(k / 5) + 0.09,
        scale: 0.82,
        group: c === 'b' ? 1 : 0,
        tone: c,
      });
    }
  }
  return (
    <ObjectSetView
      layout={{ objects, frames: outlines, width: frames * 5.5 - 0.5, height: 2 }}
      maxWidth={maxWidth}
      maxHeight={maxHeight}
      label={label}
    />
  );
}

// ---------- rekenrek ----------

/** A rekenrek: rows of 10 beads (5 coral, 5 white), `rows[i]` pushed to the left. */
export function RekenrekView({ rows, label }: { rows: readonly number[]; label?: string }) {
  const bead = 44;
  const gap = 4;
  const width = 10 * (bead + gap) + 220;
  return (
    <div className="ni-rekenrek-wrap" {...pictureProps(label)}>
      <svg
        className="ni-rekenrek"
        width={width}
        height={rows.length * 70 + 30}
        viewBox={`0 0 ${width} ${rows.length * 70 + 30}`}
        aria-hidden="true"
        focusable="false"
      >
        <rect
          x="4"
          y="4"
          width="16"
          height={rows.length * 70 + 22}
          rx="6"
          className="ni-rekenrek__post"
        />
        <rect
          x={width - 20}
          y="4"
          width="16"
          height={rows.length * 70 + 22}
          rx="6"
          className="ni-rekenrek__post"
        />
        {rows.map((pushed, r) => {
          const y = 40 + r * 70;
          const n = Math.max(0, Math.min(10, pushed));
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: rows are positional
            <g key={r}>
              <line x1="20" x2={width - 20} y1={y} y2={y} className="ni-rekenrek__wire" />
              {Array.from({ length: 10 }, (_, i) => {
                const left = i < n;
                const x = left ? 28 + i * (bead + gap) : width - 28 - (10 - i) * (bead + gap) + gap;
                const coral = i < 5;
                return (
                  <ellipse
                    // biome-ignore lint/suspicious/noArrayIndexKey: beads are positional
                    key={i}
                    cx={x + bead / 2}
                    cy={y}
                    rx={bead / 2}
                    ry={bead / 2 + 2}
                    className={coral ? 'ni-bead ni-bead--a' : 'ni-bead ni-bead--b'}
                    data-pushed={left ? 'true' : undefined}
                  />
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ---------- number bond ----------

/** A number bond: the whole on top, its parts below, joined by lines; `?` or null is a blank. */
export function NumberBondView({
  whole,
  parts,
  label,
  renderSlot,
}: {
  whole: number | '?' | null;
  parts: readonly (number | '?' | null)[];
  label?: string;
  /** Render a slot yourself ('whole' or 'part-<i>'), e.g. an input or drop target. */
  renderSlot?: (slot: string, value: number | '?' | null) => ReactNode;
}) {
  const slot = (id: string, v: number | '?' | null) =>
    renderSlot ? (
      renderSlot(id, v)
    ) : (
      <span
        className="ni-bond__circle"
        data-slot={id}
        data-empty={v === null || v === '?' ? 'true' : undefined}
      >
        {v === null ? '' : String(v)}
      </span>
    );
  return (
    <div
      className="ni-bond"
      // A static bond is one picture; with renderSlot its slots are controls, so it stays a group.
      {...(renderSlot ? { role: 'group', 'aria-label': label } : pictureProps(label))}
      style={{ '--parts': parts.length } as CSSProperties}
    >
      <svg
        className="ni-bond__lines"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        {parts.map((_, i) => {
          const x = parts.length === 1 ? 50 : 20 + (60 * i) / (parts.length - 1);
          // biome-ignore lint/suspicious/noArrayIndexKey: bond legs are positional
          return <line key={i} x1="50" y1="25" x2={x} y2="75" />;
        })}
      </svg>
      <div className="ni-bond__whole">{slot('whole', whole)}</div>
      <div className="ni-bond__parts">
        {parts.map((p, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: parts are positional
          <div key={i}>{slot(`part-${i}`, p)}</div>
        ))}
      </div>
    </div>
  );
}

// ---------- expression ----------

const OP_GLYPH: Record<string, string> = { '+': '+', '-': '−', '×': '×', '÷': '÷' };

function money(cents: number, style: 'cents' | 'dollars'): string {
  if (style === 'cents') return `${cents}¢`;
  return `$${(cents / 100).toFixed(2)}`;
}

/** An expression, token by token (03 §5.1 `ExpressionToken`); blanks render through `renderBlank`. */
export function ExpressionView({
  expr,
  renderBlank,
  breakAt,
  breakAfterOps,
}: {
  expr: ExpressionSpec;
  renderBlank?: (id: string) => ReactNode;
  /** Two rows, the second starting at this token and indented (number-pad `planBreak`). */
  breakAt?: { at: number; indent: number };
  /** Wrap only after a sign: each term keeps the "+" or "=" that follows it on its line. */
  breakAfterOps?: boolean;
}) {
  const t = useNarrationText();
  const num = useNumeral();
  const token = (tok: ExpressionToken, i: number): ReactNode => {
    switch (tok.t) {
      case 'num': {
        const text = tok.places ? tok.v.toFixed(tok.places) : num(tok.v);
        return (
          <span className="ni-expr__num">
            {tok.mark === undefined
              ? text
              : markDigit(text, tok.mark, (d) => t('ui.widget.expr.marked', { d }))}
          </span>
        );
      }
      case 'op':
        return <span className="ni-expr__op">{OP_GLYPH[tok.v] ?? tok.v}</span>;
      case 'rel':
        return <span className="ni-expr__op">{tok.v === '?' ? '?' : tok.v}</span>;
      case 'blank':
        return renderBlank ? (
          renderBlank(tok.id)
        ) : (
          <span className="ni-expr__blank" data-blank={tok.id} />
        );
      case 'var':
        return <span className="ni-expr__var">{tok.name}</span>;
      case 'frac': {
        // A screen reader hears a stacked fraction in words ("two thirds"), never "2 3"; with a
        // box in it, the box's own name tells its place and the other number (K02 slice 5c).
        const a = tok.a;
        const b = tok.b;
        const both = typeof a === 'number' && typeof b === 'number';
        return (
          <>
            <span className="ni-expr__frac" aria-hidden={both ? true : undefined}>
              <span aria-hidden={a === 'blank' ? undefined : true}>
                {a === 'blank' ? (renderBlank?.(`frac-${i}-a`) ?? '□') : a}
              </span>
              <span aria-hidden={b === 'blank' ? undefined : true}>
                {b === 'blank' ? (renderBlank?.(`frac-${i}-b`) ?? '□') : b}
              </span>
            </span>
            {both ? <span className="ni-visually-hidden">{fractionWords(t, a, b)}</span> : null}
          </>
        );
      }
      case 'money':
        return <span className="ni-expr__num">{money(tok.cents, tok.style)}</span>;
      case 'time':
        return (
          <span className="ni-expr__num">
            {tok.h}:{String(tok.m).padStart(2, '0')}
          </span>
        );
      case 'paren':
        return <span className="ni-expr__op">{tok.v}</span>;
      case 'digits': {
        // A number with a boxed digit (PUZ.10): the shown digits are a picture; a screen reader
        // hears each by its place and the box by its own name ("a missing ones digit"), never
        // the digit that goes there.
        const words = digitWords(t, tok.d);
        return (
          <span className="ni-expr__num ni-expr__digits">
            {tok.d
              .map((x, k) => ({ x, place: digitPlaceKey(tok.d.length, k) }))
              .map(({ x, place }) =>
                x === 'blank' ? (
                  <span key={place} className="ni-expr__digit-box">
                    {words.before ? (
                      <span className="ni-visually-hidden">{`${words.before} `}</span>
                    ) : null}
                    {renderBlank ? renderBlank(tok.id) : <span className="ni-expr__blank" />}
                    {words.after ? (
                      <span className="ni-visually-hidden">{` ${words.after}`}</span>
                    ) : null}
                  </span>
                ) : (
                  <span key={place} aria-hidden="true">
                    {x}
                  </span>
                ),
              )}
          </span>
        );
      }
    }
  };
  const tokenEl = (tok: ExpressionToken, i: number) => (
    <span key={i} className="ni-expr__token" data-t={tok.t} data-eq={isEqToken(tok) || undefined}>
      {token(tok, i)}
    </span>
  );
  if (breakAt && breakAt.at > 0 && breakAt.at < expr.tokens.length) {
    // Two rows of one equation: token indices (and the blank ids built from them) stay the same.
    return (
      <div className="ni-expr" data-tokens={expr.tokens.length} data-rows="2">
        <div className="ni-expr__row">
          {expr.tokens.slice(0, breakAt.at).map((tok, i) => tokenEl(tok, i))}
        </div>
        <div className="ni-expr__row" style={{ paddingLeft: breakAt.indent }}>
          {expr.tokens.slice(breakAt.at).map((tok, i) => tokenEl(tok, i + breakAt.at))}
        </div>
      </div>
    );
  }
  if (breakAfterOps) {
    // Each term travels with the sign after it, so every wrapped line ends on "+" (or "=") and
    // the next starts on a number: 200,000 + 90,000 + / 6,000 + 100 + / 20 + 3 = (#17 slice 7a).
    const chunks: number[][] = [];
    expr.tokens.forEach((tok, i) => {
      const last = chunks[chunks.length - 1];
      const sign = tok.t === 'op' || tok.t === 'rel';
      if (last && sign) last.push(i);
      else chunks.push([i]);
    });
    return (
      <div className="ni-expr" data-tokens={expr.tokens.length} data-break="after-op">
        {chunks.map((c) => (
          <span key={c[0]} className="ni-expr__chunk">
            {c.map((i) => tokenEl(expr.tokens[i] as ExpressionToken, i))}
          </span>
        ))}
      </div>
    );
  }
  return (
    <div className="ni-expr" data-tokens={expr.tokens.length}>
      {expr.tokens.map(tokenEl)}
    </div>
  );
}

const PLACE_KEYS = [
  'ui.widget.pz.place-ones',
  'ui.widget.pz.place-tens',
  'ui.widget.pz.place-hundreds',
];

/** The place of each digit of a `digits` token, ones last (ones, tens, hundreds). */
export const digitPlaceKey = (len: number, k: number): string =>
  PLACE_KEYS[len - 1 - k] ?? 'ui.widget.pz.place-ones';

/**
 * A boxed-digit number in words around its box: "4 tens and" before a missing ones digit, "and
 * 6 ones" after a missing tens digit, "4 hundreds," and "and 8 ones" round a missing tens digit.
 */
export function digitWords(
  t: (key: string, vars?: Record<string, string | number>) => string,
  d: readonly (number | 'blank')[],
): { before: string; after: string } {
  const at = d.indexOf('blank');
  const named = (k: number) => `${d[k]} ${t(digitPlaceKey(d.length, k))}`;
  const before = d.slice(0, at).map((_, k) => named(k));
  const after = d.slice(at + 1).map((_, k) => named(at + 1 + k));
  const and = t('ui.widget.and');
  return {
    before:
      before.length === 0
        ? ''
        : after.length === 0
          ? `${before.join(', ')} ${and}`
          : `${before.join(', ')},`,
    after: after.length === 0 ? '' : `${and} ${after.join(', ')}`,
  };
}

/** An "=" in a sentence: where a sentence too wide for one row may break (number-pad). */
export const isEqToken = (tok: ExpressionToken): boolean => tok.t === 'rel' && tok.v === '=';

// ---------- base ten (simple picture; base-ten widgets live in U04) ----------

/** The ones column's width in px: two 14 px cubes across (4 px apart), one cube, or none. */
export const baseTenOnesWidth = (ones: number) => (ones >= 2 ? 32 : ones === 1 ? 14 : 0);

export function BaseTenView({
  thousands,
  hundreds,
  tens,
  ones,
  label,
  rows = false,
  wholeFlat = false,
}: {
  thousands: number;
  hundreds: number;
  tens: number;
  ones: number;
  label?: string;
  rows?: boolean;
  /**
   * Decimals (#239, `wholeIs: 'flat'`): a sunshine key first, one flat "= 1", so the rods read as
   * tenths and the cubes as hundredths, never as tens and ones.
   */
  wholeFlat?: boolean;
}) {
  const unit = 14;
  const items: ReactNode[] = [];
  const blocks = [
    ...Array.from({ length: thousands }, () => 'cube'),
    ...Array.from({ length: hundreds }, () => 'flat'),
    ...Array.from({ length: tens }, () => 'rod'),
  ];
  blocks.forEach((b, i) => {
    const size = b === 'rod' ? { w: unit, h: unit * 10 } : { w: unit * 10, h: unit * 10 };
    items.push(
      <span
        // biome-ignore lint/suspicious/noArrayIndexKey: blocks are positional
        key={`b${i}`}
        className={`ni-baseten__block ni-baseten__block--${b}`}
        style={{
          width: size.w,
          height: size.h,
          // The two unit-line layers repeat every unit; the felt grain keeps its own tile.
          backgroundSize: `${unit}px ${unit}px, ${unit}px ${unit}px, var(--felt-grain-size)`,
        }}
      />,
    );
  });
  // The ones column is as wide as its cubes (two across, one, or none), so the drawn picture is
  // exactly the box that gets centred: a lone one never leaves an empty half-column beside it.
  const onesColumn =
    ones > 0 ? (
      <span className="ni-baseten__ones" style={{ width: baseTenOnesWidth(ones) }}>
        {groupIndexes(ones).map((_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: unit cubes are positional
          <span key={i} className="ni-baseten__unit" style={{ width: unit, height: unit }} />
        ))}
      </span>
    ) : null;
  const big = thousands + hundreds;
  // In rows (a counted picture that one row would draw too small, number-pad): the cubes and
  // flats in rows of four, the rods and ones in a row under them, so the picture is about half
  // as wide and every piece is drawn larger in the same box.
  if (rows && big > 0 && tens + ones > 0) {
    const perRow = Math.min(BASE_TEN_ROW, big);
    return (
      <div className="ni-baseten" data-rows="true" {...pictureProps(label)}>
        <span
          className="ni-baseten__row"
          style={{ width: perRow * unit * 10 + (perRow - 1) * BASE_TEN_GAP + (thousands ? 18 : 0) }}
        >
          {items.slice(0, big)}
        </span>
        <span className="ni-baseten__row">
          {items.slice(big)}
          {onesColumn}
        </span>
      </div>
    );
  }
  const whole = wholeFlat ? (
    <span className="ni-baseten__whole" aria-hidden="true">
      <span
        className="ni-baseten__block ni-baseten__block--flat"
        style={{
          width: unit * 10,
          height: unit * 10,
          backgroundSize: `${unit}px ${unit}px, ${unit}px ${unit}px, var(--felt-grain-size)`,
        }}
      />
      <span className="ni-baseten__wholetext">= 1</span>
    </span>
  ) : null;
  if (whole) {
    // The whole's key above the rods and cubes: beside them, nine and nine are too wide for the
    // pad at 960 × 600.
    return (
      <div className="ni-baseten" data-whole="flat" {...pictureProps(label)}>
        {whole}
        <span className="ni-baseten__row">
          {items}
          {onesColumn}
        </span>
      </div>
    );
  }
  return (
    <div className="ni-baseten" {...pictureProps(label)}>
      {items}
      {onesColumn}
    </div>
  );
}

/** A picture graph's name (#239): its key, then each row's name and pictures; never a total. */
export function describePictureGraph(
  chart: Extract<StimulusSpec, { kind: 'chart' }>['chart'],
  t: (key: string, vars?: Record<string, string | number>) => string,
): string {
  const rows = chart.categories.map((c) => {
    const n = c.value / chart.scale;
    return t('ui.widget.chart.row', {
      name: t(c.label),
      pictures: n === 1 ? t('ui.widget.chart.pictures-one') : t('ui.widget.chart.pictures', { n }),
    });
  });
  return [
    t('ui.widget.chart.picture-graph'),
    `${t('ui.widget.chart.key', { n: chart.scale })}.`,
    ...rows,
  ].join(' ');
}

/** Flats (and cubes) a row in `BaseTenView`'s rows, and the 10 px between pieces (kit.css). */
const BASE_TEN_ROW = 4;
const BASE_TEN_GAP = 10;
