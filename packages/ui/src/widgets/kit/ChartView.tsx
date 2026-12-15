import type { ChartSpec } from '@number-island/shared';
import { type CSSProperties, type ReactNode, useLayoutEffect, useState } from 'react';
import { paint } from '../../art/core/paint';
import { useNarrationText, useUiPreferences } from '../../preferences/UiProvider';
import { CATEGORY_MARKS, type PaletteColor } from '../../tokens/tokens';
import { pictureProps } from './a11y';
import {
  type Box,
  type ChartGeometry,
  chartGeometry,
  FINE_WHOLE_FONT,
  FRAC_LABEL_FONT,
  FRAC_LABEL_GAP,
  FRAC_LABEL_H,
  FRAC_LABEL_W,
  LABEL_FONT_PX,
  lineLabelWidth,
  NUMERAL_PX,
  nameWidth,
  type SlotGeometry,
} from './chartLayout';
import { RULER_TICK } from './LengthViews';
import { lengthParts, lengthWords } from './lengthText';
import { ObjectSprite } from './sprites';
import './chart.css';

/**
 * A chart (03 §5.1 `ChartSpec`): picture graph, bar graph, line plot, tally chart or table,
 * vertical or horizontal, at any `scale` (2, 5, 10: a key says what one picture stands for, and a
 * picture graph draws the part of a symbol for the remainder). Used by StimulusView (`chart`
 * stimuli in number-pad and compare) and by both bar-graph widgets, which pass `values` (what the
 * child has built), `renderLabel` (category buttons) and `renderOverlay` (drop targets).
 *
 * Geometry comes from `chartGeometry` (pure, unit-tested): bars end exactly on their value, picture
 * graphs show exactly value / scale symbols, tally marks group in fives. Every category shows its
 * sprite and its `label` narration key (`noun.<id>.many`), so a category never depends on colour
 * (06 §7). Numerals are 32 px or more.
 */

export interface ChartViewProps {
  chart: ChartSpec;
  /** The box the chart fills, in CSS px. */
  maxWidth?: number;
  maxHeight?: number;
  /** Smallest label cell (the age-mode target when labels are buttons). */
  target?: number;
  /** Counts to draw instead of the chart's own (bar-graph-build). */
  values?: readonly number[];
  /** Accessible name of a static chart; defaults to "Look at the picture". */
  label?: string;
  /** Wraps a slot's label content (a category button). Makes the chart a group, not an image. */
  renderLabel?: (slot: SlotGeometry, content: ReactNode) => ReactNode;
  /** Draws over the chart in its own px coordinates (drop targets, handles). */
  renderOverlay?: (g: ChartGeometry) => ReactNode;
  /** A slot the guide points at (demo `point-bar`). */
  pointed?: string | null;
  /** A bar whose top is followed across to the axis (demo `read-axis`). */
  readLine?: string | null;
  /** The first `n` marks of a slot are ringed (demo `count-pictures`). */
  counted?: { id: string; n: number } | null;
  /** Space above and below a horizontal chart's rows (default 12; a build board needs less). */
  padY?: number;
  /**
   * Print the category names beside their pictures (default). A data board that sits next to a
   * named chart shows the pictures alone, so its marks keep the room. With text labels off
   * (kindergarten mode, #36) no chart prints names: each category's picture names it, and the
   * accessible name keeps the words.
   */
  names?: boolean;
  /**
   * The graph widgets' label style: names at `LABEL_FONT_PX` on one line, in a label cell sized
   * for the longest name. Only for charts whose names are bounded (the bar-graph formats check
   * them, `graphLabelIssues`); a `chart` stimulus keeps the kit's default label, which wraps.
   */
  widgetLabels?: boolean;
  /**
   * A keyed picture graph shown as a question's picture (#239): sized to its rows of five, its key
   * tile showing the first row's picture (one picture stands for the scale), and in kindergarten
   * mode no names beside the row pictures (each row's picture names it; the accessible name keeps
   * the words).
   */
  stimulus?: boolean;
  className?: string;
}

/**
 * Bar fills by category: the CVD-safe category fills (tokens `CATEGORY_MARKS`, alternating light
 * and dark), outlined in their own shade. Categories are also named and pictured, never told
 * apart by colour alone.
 */
const BAR_FILLS: readonly PaletteColor[] = CATEGORY_MARKS.map((m) => m.fill);

/**
 * The same-hue edge of a bar whose felt cannot hold 3:1 on its lane (sand) alone, only as dark as
 * 3:1 needs (sunshine 3.20, sky → sea 3.27, leaf-light 3.3+); none for sea-deep (4.91), coral-deep
 * (4.53) and ink (9.83), whose own colour is their edge. feltPictures.test.ts holds the numbers.
 */
export const BAR_EDGE: Partial<Record<PaletteColor, string>> = {
  sunshine: 'color-mix(in srgb, var(--color-sunshine-deep) 45%, var(--color-wood-deep))',
  sky: 'var(--color-sea)',
  'leaf-light': 'color-mix(in srgb, var(--color-leaf-deep) 60%, var(--color-leaf))',
};

/** A natural box for a chart inside `maxWidth` × `maxHeight` (small charts stay small). */
export function chartBox(
  chart: ChartSpec,
  maxWidth: number,
  maxHeight: number,
  target = 56,
): { width: number; height: number } {
  const n = Math.max(1, chart.kind === 'line-plot' ? 6 : chart.categories.length);
  if (chart.kind === 'line-plot') return { width: maxWidth, height: Math.min(maxHeight, 300) };
  if (chart.orientation === 'vertical') {
    const axis = chart.kind === 'bar' ? 70 : 0;
    const col = Math.max(target, 150);
    return {
      width: Math.min(maxWidth, 24 + axis + n * col + (n - 1) * 12),
      height: chart.kind === 'table' ? Math.min(maxHeight, 200) : maxHeight,
    };
  }
  const row = Math.max(target, 76);
  const key = chart.kind === 'picture' && chart.scale !== 1 ? 52 : 0;
  const axis = chart.kind === 'bar' ? NUMERAL_PX + 22 : 0;
  return {
    width: chart.kind === 'table' ? Math.min(maxWidth, 420) : maxWidth,
    height: Math.min(maxHeight, 24 + key + axis + n * row + (n - 1) * 12),
  };
}

/** The content box of an element, kept up to date (ResizeObserver). */
export function useMeasuredBox<T extends HTMLElement>(): [
  (el: T | null) => void,
  { width: number; height: number } | null,
] {
  const [el, setEl] = useState<T | null>(null);
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  useLayoutEffect(() => {
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const w = Math.floor(el.clientWidth || r.width);
      const h = Math.floor(el.clientHeight || r.height);
      setBox((b) => (b && b.width === w && b.height === h ? b : { width: w, height: h }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [setEl, box];
}

const at = (b: Box): CSSProperties => ({ left: b.x, top: b.y, width: b.w, height: b.h });

/** A category's picture and name, as its label cell shows it. */
export function CategoryLabel({
  slot,
  orientation,
  names = true,
  centred = false,
}: {
  slot: SlotGeometry;
  orientation: 'vertical' | 'horizontal';
  names?: boolean;
  /** The picture centred in its cell (a label button whose name is not drawn). */
  centred?: boolean;
}) {
  const t = useNarrationText();
  const box = slot.labelBox ?? { x: 0, y: 0, w: 64, h: 64 };
  // With no name beside it the picture has the whole cell.
  const sprite = Math.round(
    names
      ? Math.min(orientation === 'vertical' ? box.h * 0.5 : box.h * 0.6, box.w * 0.45, 52)
      : Math.min(box.h * 0.8, box.w * 0.8, 52),
  );
  return (
    <span
      className="ni-chart__labelface"
      data-orientation={orientation}
      data-centred={centred ? 'true' : undefined}
    >
      <span className="ni-chart__labelsprite" style={{ width: sprite, height: sprite }}>
        <ObjectSprite sprite={slot.id} />
      </span>
      {slot.label && names ? <span className="ni-chart__name">{t(slot.label)}</span> : null}
    </span>
  );
}

export function ChartView({
  chart,
  maxWidth = 720,
  maxHeight = 300,
  target = 56,
  values,
  label,
  renderLabel,
  renderOverlay,
  pointed = null,
  readLine = null,
  counted = null,
  padY,
  names = true,
  widgetLabels = false,
  stimulus = false,
  className,
}: ChartViewProps) {
  const t = useNarrationText();
  const { ageMode, textLabels } = useUiPreferences();
  const labelFont = LABEL_FONT_PX[ageMode === 'k' ? 'k' : 'g1-up'];
  const hug = stimulus && chart.kind === 'picture' && chart.orientation === 'horizontal';
  // Kindergarten mode (text labels off, #36): no names. A label that is a button keeps its size
  // (the target), its picture centred; any other label cell is the picture alone.
  const unnamed = names && !textLabels;
  const bare = (hug && ageMode === 'k') || (unnamed && !renderLabel);
  const shown = names && !bare && !unnamed;
  const longest =
    names && !bare ? Math.max(0, ...chart.categories.map((c) => [...t(c.label)].length)) : 0;
  const size = chartBox(chart, maxWidth, maxHeight, target);
  const g = chartGeometry(chart, {
    ...size,
    target,
    values,
    padY,
    ...(widgetLabels ? { labelFont, nameWidth: nameWidth(longest, labelFont) } : {}),
    // No names: the label cell is the row's picture alone.
    ...(bare ? { nameWidth: 0 } : {}),
    ...(hug ? { hug } : {}),
  });
  const interactive = Boolean(renderLabel || renderOverlay);
  const name = label ?? t('ui.widget.picture');
  const cls = ['ni-chart', className].filter(Boolean).join(' ');
  const axisEnd = g.axisLine;

  return (
    <div
      className={cls}
      data-labels={widgetLabels ? 'widget' : undefined}
      data-kind={chart.kind}
      data-orientation={g.orientation}
      data-scale={chart.scale}
      style={{ width: g.width, height: g.height }}
      {...(interactive ? { role: 'group', 'aria-label': name } : pictureProps(name))}
    >
      <svg
        className="ni-chart__svg"
        width={g.width}
        height={g.height}
        viewBox={`0 0 ${g.width} ${g.height}`}
        aria-hidden="true"
        focusable="false"
      >
        {/* Lanes: a soft stripe per category, so rows and columns read as one line each. */}
        {/* A line plot draws a lane only while the demo points at its mark (point-bar). */}
        {g.slots.map((s) =>
          chart.kind === 'line-plot' && pointed !== s.id ? null : (
            <rect
              key={`lane-${s.id}`}
              className="ni-chart__lane"
              data-pointed={pointed === s.id ? 'true' : undefined}
              x={s.lane.x}
              y={s.lane.y}
              width={s.lane.w}
              height={s.lane.h}
              rx={12}
            />
          ),
        )}
        {/* Gridlines at every tick (scale), numerals at the labelled ones. */}
        {g.ticks.map((tk) =>
          chart.kind === 'line-plot' || !tk.line ? null : g.orientation === 'vertical' ? (
            <line
              key={`grid-${tk.value}`}
              className="ni-chart__grid"
              data-value={tk.value}
              data-labelled={tk.labelled ? 'true' : undefined}
              x1={g.plot.x}
              x2={g.plot.x + g.plot.w}
              y1={tk.pos}
              y2={tk.pos}
            />
          ) : (
            <line
              key={`grid-${tk.value}`}
              className="ni-chart__grid"
              data-value={tk.value}
              data-labelled={tk.labelled ? 'true' : undefined}
              x1={tk.pos}
              x2={tk.pos}
              y1={g.plot.y - 6}
              y2={g.plot.y + g.plot.h + 6}
            />
          ),
        )}
        {g.slots.map((s) => {
          const fill = BAR_FILLS[s.index % BAR_FILLS.length] as PaletteColor;
          const edge = BAR_EDGE[fill];
          // Felt & Stitch (slice 4b): a flat felt bar whose end is exactly at its value (no
          // stroke outside it, no stitch, no lift). A light felt's same-hue edge is drawn INSIDE
          // the bar, so it never lengthens it.
          return s.bar && s.value > 0 ? (
            <g key={`bar-${s.id}`}>
              <rect
                className="ni-chart__bar"
                data-slot={s.id}
                data-value={s.value}
                x={s.bar.x}
                y={s.bar.y}
                width={s.bar.w}
                height={s.bar.h}
                rx={2}
                fill={paint(fill)}
              />
              {edge && s.bar.w > 2 && s.bar.h > 2 ? (
                <rect
                  className="ni-chart__baredge"
                  x={s.bar.x + 1}
                  y={s.bar.y + 1}
                  width={s.bar.w - 2}
                  height={s.bar.h - 2}
                  rx={1.5}
                  fill="none"
                  stroke={edge}
                  strokeWidth={2}
                />
              ) : null}
            </g>
          ) : null;
        })}
        {readLine
          ? g.slots
              .filter((s) => s.id === readLine && s.bar)
              .map((s) => {
                const b = s.bar as Box;
                return g.orientation === 'vertical' ? (
                  <line
                    key="read"
                    className="ni-chart__read"
                    x1={b.x + b.w}
                    y1={b.y}
                    x2={g.plot.x - 4}
                    y2={b.y}
                  />
                ) : (
                  <line
                    key="read"
                    className="ni-chart__read"
                    x1={b.x + b.w}
                    y1={b.y + b.h}
                    x2={b.x + b.w}
                    y2={g.plot.y + g.plot.h + 6}
                  />
                );
              })
          : null}
        {axisEnd ? (
          <line
            className="ni-chart__axis"
            x1={axisEnd[0]}
            y1={axisEnd[1]}
            x2={axisEnd[2]}
            y2={axisEnd[3]}
          />
        ) : null}
        {chart.kind === 'bar'
          ? g.ticks
              .filter((tk) => tk.labelled)
              .map((tk) =>
                g.orientation === 'vertical' ? (
                  <text
                    key={`num-${tk.value}`}
                    className="ni-chart__numeral"
                    x={g.plot.x - 14}
                    y={tk.pos + g.numeral * 0.34}
                    textAnchor="end"
                    fontSize={g.numeral}
                  >
                    {tk.value}
                  </text>
                ) : (
                  <text
                    key={`num-${tk.value}`}
                    className="ni-chart__numeral"
                    x={tk.pos}
                    y={g.plot.y + g.plot.h + 12 + g.numeral * 0.9}
                    textAnchor="middle"
                    fontSize={g.numeral}
                  >
                    {tk.value}
                  </text>
                ),
              )
          : null}
        {chart.kind === 'line-plot' ? <LinePlotAxis g={g} /> : null}
        {g.slots.map((s) =>
          s.tally ? (
            <g
              key={`tally-${s.id}`}
              className="ni-chart__tally"
              data-slot={s.id}
              data-marks={s.value}
              // A data board (pictures without names) draws short strokes thinner, so the gaps
              // between them stay open.
              style={
                widgetLabels && !names
                  ? ({ '--tally-stroke': Math.max(3, Math.min(5, g.mark * 0.12)) } as CSSProperties)
                  : undefined
              }
            >
              {s.tally.map((group, gi) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: a tally group's place is its identity
                <g key={gi} data-group-size={group.length}>
                  {group.map(([x1, y1, x2, y2], k) => (
                    <line
                      // biome-ignore lint/suspicious/noArrayIndexKey: stroke order within a group
                      key={k}
                      className="ni-chart__stroke"
                      data-gate={k === 4 ? 'true' : undefined}
                      data-counted={
                        counted?.id === s.id && gi * 5 + k < counted.n ? 'true' : undefined
                      }
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                    />
                  ))}
                </g>
              ))}
            </g>
          ) : null,
        )}
        {g.slots.map((s) =>
          s.xs ? (
            <g key={`xs-${s.id}`} className="ni-chart__xs" data-slot={s.id} data-marks={s.value}>
              {s.xs.map((b, k) => (
                <path
                  // biome-ignore lint/suspicious/noArrayIndexKey: Xs stack bottom up
                  key={k}
                  className="ni-chart__x"
                  data-counted={counted?.id === s.id && k < counted.n ? 'true' : undefined}
                  d={`M${b.x + b.w * 0.18} ${b.y + b.h * 0.18}L${b.x + b.w * 0.82} ${b.y + b.h * 0.82}M${b.x + b.w * 0.82} ${b.y + b.h * 0.18}L${b.x + b.w * 0.18} ${b.y + b.h * 0.82}`}
                />
              ))}
            </g>
          ) : null,
        )}
        {chart.kind === 'table' ? <TableGrid g={g} labelCells={!renderLabel} /> : null}
        {g.slots.map((s) =>
          s.cell ? (
            <text
              key={`cell-${s.id}`}
              className="ni-chart__numeral"
              data-slot={s.id}
              data-counted={counted?.id === s.id ? 'true' : undefined}
              x={s.cell.x + s.cell.w / 2}
              y={s.cell.y + s.cell.h / 2 + 40 * 0.34}
              textAnchor="middle"
              fontSize={40}
            >
              {s.value}
            </text>
          ) : null,
        )}
      </svg>
      {/* Picture-graph symbols: the category's sprite, the last one cut to its part. */}
      {g.slots.map((s) =>
        s.symbols ? (
          <span
            key={`sym-${s.id}`}
            className="ni-chart__symbols"
            data-slot={s.id}
            data-symbols={s.symbols.reduce((n, b) => n + b.part, 0)}
            aria-hidden="true"
          >
            {s.symbols.map((b, k) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: symbols read left to right
                key={k}
                className="ni-chart__symbol"
                data-part={b.part < 1 ? b.part : undefined}
                data-bare={b.bare ? 'true' : undefined}
                data-counted={counted?.id === s.id && k < counted.n ? 'true' : undefined}
                style={{ ...at(b), width: b.w * b.part }}
              >
                <span className="ni-chart__symbolart" style={{ width: b.w, height: b.h }}>
                  <ObjectSprite sprite={s.id} />
                </span>
              </span>
            ))}
          </span>
        ) : null,
      )}
      {g.key ? (
        <span className="ni-chart__key" style={at(g.key)} aria-hidden="true">
          {/* The key is about every picture, whatever its row: an empty picture tile (the frame
              every picture sits in), never one row's picture. A question's picture graph shows
              its first row's picture in it, so it reads "one picture is 5", not "a blank is 5". */}
          {hug && chart.categories[0] ? (
            <span className="ni-chart__keysprite">
              <ObjectSprite sprite={chart.categories[0].id} />
            </span>
          ) : (
            <span className="ni-chart__keysprite" data-any="true" />
          )}
          <span className="ni-chart__keytext">= {chart.scale}</span>
        </span>
      ) : null}
      {g.slots.map((s) => {
        if (!s.labelBox) return null;
        const content = (
          <CategoryLabel
            slot={s}
            orientation={g.orientation}
            names={shown}
            centred={unnamed && !bare}
          />
        );
        return (
          <span
            key={`label-${s.id}`}
            className="ni-chart__label"
            data-slot={s.id}
            data-pointed={pointed === s.id ? 'true' : undefined}
            style={at(s.labelBox)}
          >
            {renderLabel ? renderLabel(s, content) : content}
          </span>
        );
      })}
      {g.key && interactive ? (
        <span className="ni-visually-hidden">{t('ui.widget.chart.key', { n: chart.scale })}</span>
      ) : null}
      {renderOverlay ? renderOverlay(g) : null}
      {chart.kind === 'line-plot' && interactive && !renderOverlay ? (
        <LinePlotStacks g={g} />
      ) : null}
    </div>
  );
}

/**
 * A line plot the child reads (DAT.03): each mark is a group named by its position ("Above 18"),
 * holding one item per X ("Mark") at the X's own place, in reading order. A screen-reader child
 * counts a stack by stepping through it, as a sighted child counts it by eye; no name ever says
 * how many Xs a stack holds.
 */
function LinePlotStacks({ g }: { g: ChartGeometry }) {
  const t = useNarrationText();
  return (
    <>
      {g.slots.map((s) => {
        const lane = s.lane;
        return (
          // biome-ignore lint/a11y/useSemanticElements: an absolutely placed overlay, not a form group
          <div
            key={`stack-${s.id}`}
            className="ni-chart__stack"
            role="group"
            aria-label={t('ui.widget.chart.at', { n: lengthWords(t, s.at ?? 0) })}
            data-slot={s.id}
            style={at(lane)}
          >
            {(s.xs ?? []).map((x, k) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: an X is its place in the stack
                key={k}
                className="ni-chart__stackx"
                role="img"
                aria-label={t('ui.widget.chart.mark.x')}
                style={at({ x: x.x - lane.x, y: x.y - lane.y, w: x.w, h: x.h })}
              />
            ))}
          </div>
        );
      })}
    </>
  );
}

function LinePlotAxis({ g }: { g: ChartGeometry }) {
  const y = g.axisLine?.[1] ?? 0;
  // Halves and quarters (DAT.08): the ruler's three mark lengths, centred on the axis, and every
  // labelled mark written as a whole numeral and a stacked fraction (K02 slice 6d).
  const fine = g.ticks.some((tk) => !Number.isInteger(tk.value));
  // Every mark labelled (stacked fractions under the axis), or whole numbers only.
  const stacked = fine && g.ticks.every((tk) => tk.labelled);
  const tickLen = (v: number) => {
    if (!fine) return Number.isInteger(v) ? 28 : 18;
    const q = Math.round((v - Math.floor(v)) * 4);
    return q === 0 ? RULER_TICK.whole : q === 2 ? RULER_TICK.half : RULER_TICK.quarter;
  };
  return (
    <>
      {g.ticks.map((tk) => (
        <line
          key={`tick-${tk.value}`}
          className="ni-chart__tick"
          data-whole={Number.isInteger(tk.value) ? 'true' : undefined}
          data-len={tickLen(tk.value)}
          x1={tk.pos}
          x2={tk.pos}
          y1={y - tickLen(tk.value) / 2}
          y2={y + tickLen(tk.value) / 2}
        />
      ))}
      {g.ticks
        .filter((tk) => tk.labelled)
        .map((tk) =>
          stacked ? (
            <FineLabel key={`num-${tk.value}`} value={tk.value} x={tk.pos} y={y + 18} g={g} />
          ) : (
            <text
              key={`num-${tk.value}`}
              className="ni-chart__numeral"
              x={tk.pos}
              y={y + 18 + g.numeral * 0.8}
              textAnchor="middle"
              fontSize={g.numeral}
            >
              {tk.value}
            </text>
          ),
        )}
    </>
  );
}

/** A line-plot label in halves or quarters: "2", or "2" and a stacked "3 over 4", centred on x. */
function FineLabel({ value, x, y, g }: { value: number; x: number; y: number; g: ChartGeometry }) {
  const { whole, num, den } = lengthParts(value);
  const w = lineLabelWidth(value);
  const left = x - w / 2;
  const mid = y + FRAC_LABEL_H / 2;
  if (num === 0) {
    return (
      <text
        className="ni-chart__numeral"
        data-label={value}
        x={x}
        y={mid + FINE_WHOLE_FONT * 0.35}
        textAnchor="middle"
        fontSize={FINE_WHOLE_FONT}
      >
        {whole}
      </text>
    );
  }
  const wholeW = whole > 0 ? w - FRAC_LABEL_W - FRAC_LABEL_GAP : 0;
  const fx = left + (wholeW > 0 ? wholeW + FRAC_LABEL_GAP : 0) + FRAC_LABEL_W / 2;
  return (
    <g className="ni-chart__fraclabel" data-label={value}>
      {whole > 0 ? (
        <text
          className="ni-chart__numeral"
          x={left + wholeW / 2}
          y={mid + FINE_WHOLE_FONT * 0.35}
          textAnchor="middle"
          fontSize={FINE_WHOLE_FONT}
        >
          {whole}
        </text>
      ) : null}
      <text
        className="ni-chart__numeral ni-chart__fracdigit"
        x={fx}
        y={y + FRAC_LABEL_FONT * 0.78}
        textAnchor="middle"
        fontSize={FRAC_LABEL_FONT}
      >
        {num}
      </text>
      <line
        className="ni-chart__fracbar"
        x1={fx - FRAC_LABEL_W / 2 + 2}
        x2={fx + FRAC_LABEL_W / 2 - 2}
        y1={mid}
        y2={mid}
      />
      <text
        className="ni-chart__numeral ni-chart__fracdigit"
        x={fx}
        y={mid + 4 + FRAC_LABEL_FONT * 0.78}
        textAnchor="middle"
        fontSize={FRAC_LABEL_FONT}
      >
        {den}
      </text>
    </g>
  );
}

/** The table's cells (label cells only when the labels are not buttons with their own frame). */
function TableGrid({ g, labelCells }: { g: ChartGeometry; labelCells: boolean }) {
  const boxes = g.slots.flatMap((s) =>
    [labelCells ? s.labelBox : null, s.cell].filter((b): b is Box => Boolean(b)),
  );
  return (
    <>
      {boxes.map((b) => (
        <rect
          key={`${b.x}-${b.y}`}
          className="ni-chart__tablecell"
          x={b.x}
          y={b.y}
          width={b.w}
          height={b.h}
        />
      ))}
    </>
  );
}
