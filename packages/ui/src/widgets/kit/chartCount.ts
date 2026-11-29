import type { ChartSpec } from '@number-island/shared';

/**
 * What a scaled graph says about a row or a bar (K02 slice 6c, DAT.06–07): the count of pictures
 * or of gridline steps it shows, never the value it stands for (reading the value through the key
 * is the child's work). A half picture is "and a half". Scale 1 charts say what they always said,
 * so this returns null for them; line plots and tally charts and tables are never scaled.
 */
export interface ChartPhrase {
  key: string;
  vars: Record<string, number>;
}

export function scaledCount(chart: ChartSpec, value: number): ChartPhrase | null {
  if (chart.scale === 1 || (chart.kind !== 'picture' && chart.kind !== 'bar')) return null;
  const steps = value / chart.scale;
  const whole = Math.floor(steps + 1e-9);
  const half = steps - whole > 0.25;
  if (chart.kind === 'bar') {
    return {
      key: whole === 1 ? 'ui.widget.chart.lines-one' : 'ui.widget.chart.lines',
      vars: { n: whole },
    };
  }
  if (half) {
    return whole === 0
      ? { key: 'ui.widget.chart.half-picture', vars: {} }
      : { key: 'ui.widget.chart.pictures-half', vars: { n: whole } };
  }
  return {
    key: whole === 1 ? 'ui.widget.chart.pictures-one' : 'ui.widget.chart.pictures',
    vars: { n: whole },
  };
}

/** The key of a scaled graph, as a sentence ("Each picture is 5", "The lines go up by 10"). */
export function scaleKey(chart: ChartSpec): ChartPhrase | null {
  if (chart.scale === 1 || (chart.kind !== 'picture' && chart.kind !== 'bar')) return null;
  return {
    key: chart.kind === 'picture' ? 'ui.widget.chart.key' : 'ui.widget.chart.key-bar',
    vars: { n: chart.scale },
  };
}
