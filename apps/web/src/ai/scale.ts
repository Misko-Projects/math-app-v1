import type { WidgetConfig } from '@number-island/shared';

/**
 * What a stored number is divided by to read as the child saw it. A hundredths line
 * (`valueScale: 100`, DEC.03.t1) and the decimal mat (`wholeIs: 'flat'`, DEC.01.t1 and DEC.02.t1)
 * store hundredths: 47 is 0.47. Everything else is 1, including the grid count (DEC.02.t2).
 * Used by the AI request (`request.ts`) and the parent evidence lines (`parent/overview/examples.ts`).
 */
export function shownScale(widget: WidgetConfig | undefined): number {
  if (widget?.format === 'number-line-place') return widget.valueScale;
  if (widget?.format === 'base-ten-build' && widget.wholeIs === 'flat') return 100;
  return 1;
}
