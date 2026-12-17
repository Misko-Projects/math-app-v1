import { useNarrationText, useUiPreferences } from '../../preferences/UiProvider';
import { pictureProps } from './a11y';
import { type PiecePlace, PlacePieceIcon } from './PlacePieceIcon';
import {
  answerDigitAt,
  digitAt,
  layoutPvChart,
  PV_CHART_BAND_H,
  PV_CHART_BAND_STEP,
  PV_CHART_NAME_H,
  PV_CHART_NAME_H_K,
  PV_CHART_PIECE_K,
  PV_CHART_RULE_H,
  type PvChartSpec,
  placeKey,
  startsOnesPeriod,
} from './pvChart';
import './pv-chart.css';

const OP_GLYPH = { '+': '+', '-': '−' } as const;

/**
 * A `pv-chart` stimulus (#17 slice 7a), laid out by `layoutPvChart`: felt columns from the ones up,
 * the digits of each row in their places; with `op` the column algorithm (+ or − beside the second
 * number, a rule, the answer row). Up to four places each column is headed by its place name; from
 * five, by period, as in a textbook: a "Thousands" band and a "Ones" band, each over its hundreds,
 * tens and ones. A heavier stitch parts the thousands from the hundreds (where the comma goes).
 * `answer` is what the child has typed so far: its digits fill the answer row by place. One
 * picture named by `label` (`describePvChart`, which keeps the full place names).
 */
const PIECES: readonly PiecePlace[] = ['ones', 'tens', 'hundreds', 'thousands'];

export function PvChartView({
  spec,
  label,
  maxWidth = 520,
  maxHeight = 300,
  answer = '',
}: {
  spec: PvChartSpec;
  label?: string;
  maxWidth?: number;
  maxHeight?: number;
  answer?: string;
}) {
  const t = useNarrationText();
  const { textLabels } = useUiPreferences();
  const named = layoutPvChart(spec, maxWidth, maxHeight);
  // Kindergarten: a taller row of pieces, the digit rows a little shorter; where the digits are
  // already at their least, the named chart's row with smaller pieces (never a taller chart).
  const pieces = textLabels
    ? null
    : layoutPvChart(spec, maxWidth, Math.min(maxHeight, named.h), PV_CHART_NAME_H_K);
  const roomy = pieces !== null && pieces.h <= named.h;
  const l = roomy ? pieces : named;
  const nameH = roomy ? PV_CHART_NAME_H_K : PV_CHART_NAME_H;
  const piecePx = roomy ? PV_CHART_PIECE_K : PV_CHART_NAME_H - 4;
  const places = Array.from({ length: spec.places }, (_, k) => spec.places - 1 - k);
  const opCell = (content: string, fontSize?: number) =>
    l.opW > 0 ? (
      <span className="ni-pvc__op" style={{ width: l.opW, fontSize }}>
        {content}
      </span>
    ) : null;
  const cellProps = (p: number) => ({
    'data-place': p,
    'data-mark': spec.mark === p ? 'true' : undefined,
    'data-period': startsOnesPeriod(p, spec.places) ? 'start' : undefined,
  });
  /** A digit's width per px of font (the display face's numerals, with a little to spare). */
  const DIGIT_EM = 0.64;
  const row = (cell: (p: number) => string, key: string, op?: '+' | '-') => (
    <div className="ni-pvc__row" key={key} style={{ height: l.row }} data-row={key}>
      {opCell(op ? OP_GLYPH[op] : '', l.digit)}
      {places.map((p) => {
        const text = cell(p);
        // Digits typed past the columns share the highest one, drawn smaller to fit it.
        const over = text.length > 1;
        const fontSize = over
          ? Math.min(l.digit, Math.floor((l.col - 8) / (DIGIT_EM * text.length)))
          : l.digit;
        return (
          <span
            key={p}
            className="ni-pvc__cell"
            {...cellProps(p)}
            data-overflow={over ? 'true' : undefined}
            style={{ width: l.col, fontSize }}
          >
            {text}
          </span>
        );
      })}
    </div>
  );
  const numberRow = (n: number) => (p: number) => {
    const d = digitAt(n, p);
    return d === null ? '' : String(d);
  };
  // Under a period band a column is named for its place in the period: hundreds, tens or ones.
  const nameOf = (p: number) => t(placeKey(l.periods ? p % 3 : p));
  const thousandsCols = places.filter((p) => p >= 3).length;
  // Kindergarten reads no words (#36): a period's band shows its piece (the thousands cube over
  // the thousands, the unit over the ones) in place of its name, which a screen reader still reads.
  const band = (name: string, period: PiecePlace) =>
    textLabels ? (
      name
    ) : (
      <>
        <span
          className="ni-pvc__band-pic ni-kplace"
          data-period={period}
          style={{ width: PV_CHART_BAND_H - 4, height: PV_CHART_BAND_H - 4 }}
        >
          <PlacePieceIcon kind={period} />
        </span>
        <span className="ni-visually-hidden">{name}</span>
      </>
    );
  return (
    <div className="ni-pvc" {...pictureProps(label)} style={{ width: l.w, height: l.h }}>
      <div className="ni-pvc__head" style={{ height: l.head }}>
        {l.periods ? (
          <div className="ni-pvc__bands" style={{ height: PV_CHART_BAND_H }}>
            {opCell('')}
            <span
              className="ni-pvc__band"
              style={{ width: thousandsCols * l.col, fontSize: l.headPx + PV_CHART_BAND_STEP }}
            >
              {band(t('ui.widget.pvc.period.thousands'), 'thousands')}
            </span>
            <span
              className="ni-pvc__band"
              data-period="start"
              style={{ width: 3 * l.col, fontSize: l.headPx + PV_CHART_BAND_STEP }}
            >
              {band(t('ui.widget.pvc.period.ones'), 'ones')}
            </span>
          </div>
        ) : null}
        <div className="ni-pvc__names" style={{ height: nameH }}>
          {opCell('')}
          {places.map((p) => (
            <span
              key={p}
              className="ni-pvc__name"
              {...cellProps(p)}
              style={{ width: l.col, fontSize: l.headPx }}
            >
              {textLabels ? (
                <span className="ni-pvc__name-text">{nameOf(p)}</span>
              ) : (
                // Kindergarten: the place's base-ten piece, as base-ten-trade's heads (#36).
                <span
                  className="ni-pvc__name-pic ni-kplace"
                  style={{ width: piecePx, height: piecePx }}
                >
                  <PlacePieceIcon kind={PIECES[l.periods ? p % 3 : p] ?? 'ones'} />
                </span>
              )}
            </span>
          ))}
        </div>
      </div>
      {spec.rows.map((n, i) =>
        row(numberRow(n), `n${i}`, spec.op && i === spec.rows.length - 1 ? spec.op : undefined),
      )}
      {spec.op ? (
        <>
          <div className="ni-pvc__rule" style={{ height: PV_CHART_RULE_H, marginLeft: l.opW }} />
          {row((p) => answerDigitAt(answer, p, spec.places), 'answer')}
        </>
      ) : null}
    </div>
  );
}
