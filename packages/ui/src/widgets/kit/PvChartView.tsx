import { useNarrationText } from '../../preferences/UiProvider';
import { pictureProps } from './a11y';
import {
  digitAt,
  layoutPvChart,
  PV_CHART_HEAD_H,
  PV_CHART_HEAD_PX,
  PV_CHART_RULE_H,
  type PvChartSpec,
  placeKey,
} from './pvChart';
import './pv-chart.css';

const OP_GLYPH = { '+': '+', '-': '−' } as const;

/**
 * A `pv-chart` stimulus (#17 slice 7a), laid out by `layoutPvChart`: felt columns from the ones up,
 * each headed by its place name, the digits of each row in their places; with `op` the column
 * algorithm (+ or − beside the second number, a rule, an empty answer row). Static: one picture
 * named by `label` (`describePvChart`).
 */
export function PvChartView({
  spec,
  label,
  maxWidth = 520,
  maxHeight = 300,
}: {
  spec: PvChartSpec;
  label?: string;
  maxWidth?: number;
  maxHeight?: number;
}) {
  const t = useNarrationText();
  const l = layoutPvChart(spec, maxWidth, maxHeight);
  const places = Array.from({ length: spec.places }, (_, k) => spec.places - 1 - k);
  const row = (n: number | null, key: string, op?: '+' | '-') => (
    <div className="ni-pvc__row" key={key} style={{ height: l.row }} data-row={key}>
      {l.opW > 0 ? (
        <span className="ni-pvc__op" style={{ width: l.opW, fontSize: l.digit }}>
          {op ? OP_GLYPH[op] : ''}
        </span>
      ) : null}
      {places.map((p) => {
        const d = n === null ? null : digitAt(n, p);
        return (
          <span
            key={p}
            className="ni-pvc__cell"
            data-place={p}
            data-mark={spec.mark === p ? 'true' : undefined}
            style={{ width: l.col, fontSize: l.digit }}
          >
            {d === null ? '' : d}
          </span>
        );
      })}
    </div>
  );
  return (
    <div className="ni-pvc" {...pictureProps(label)} style={{ width: l.w, height: l.h }}>
      <div className="ni-pvc__head" style={{ height: PV_CHART_HEAD_H }}>
        {l.opW > 0 ? <span className="ni-pvc__op" style={{ width: l.opW }} /> : null}
        {places.map((p) => (
          <span
            key={p}
            className="ni-pvc__name"
            data-place={p}
            data-mark={spec.mark === p ? 'true' : undefined}
            style={{ width: l.col, fontSize: PV_CHART_HEAD_PX }}
          >
            {t(placeKey(p))}
          </span>
        ))}
      </div>
      {spec.rows.map((n, i) =>
        row(n, `n${i}`, spec.op && i === spec.rows.length - 1 ? spec.op : undefined),
      )}
      {spec.op ? (
        <>
          <div className="ni-pvc__rule" style={{ height: PV_CHART_RULE_H, marginLeft: l.opW }} />
          {row(null, 'answer')}
        </>
      ) : null}
    </div>
  );
}
