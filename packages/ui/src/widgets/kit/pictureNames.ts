import type { StimulusSpec } from '@number-island/shared';
import { numeralText, stepsBetween } from './NumberLineView';

/**
 * Accessible names of the number-bond and number-line pictures (#238), through the narration text
 * mechanism the other pictures use (`ui.widget.*` lines). Each says every number the picture
 * writes and says that a "?" is missing; it never names a number the picture does not write, so
 * it cannot give an answer away that the picture keeps.
 */

type T = (key: string, vars?: Record<string, string | number>) => string;
type BondSpec = Extract<StimulusSpec, { kind: 'number-bond' }>;
type LineSpec = Extract<StimulusSpec, { kind: 'number-line' }>;

/** "4", "4 and 7", "4, 7 and 10". */
export function listWords(words: readonly string[], t: T): string {
  if (words.length <= 1) return words.join('');
  return `${words.slice(0, -1).join(', ')} ${t('ui.widget.and')} ${words[words.length - 1]}`;
}

const missing = (v: number | '?') => v === '?';

/** "A number bond. The parts are 10 and 7. The whole is missing." */
export function describeNumberBond(spec: BondSpec, t: T): string {
  const word = (v: number | '?') =>
    missing(v) ? t('ui.widget.missing') : numeralText(v as number);
  return [
    t('ui.widget.bondpic.intro'),
    t('ui.widget.bondpic.parts', { parts: listWords(spec.parts.map(word), t) }),
    missing(spec.whole)
      ? t('ui.widget.bondpic.whole-missing')
      : t('ui.widget.bondpic.whole', { whole: numeralText(spec.whole as number) }),
  ].join(' ');
}

/** More printed numerals than this are said as a span ("0 to 100, every 10") when they have no gap. */
const LIST_MAX = 6;

/**
 * "A number line. It shows 0, 5 and 10. The marks show 7. One mark is a missing number." The
 * numerals said are the ones NumberLineView prints (every `labelsEvery`, less a position a mark
 * labels itself) and the marks' own labels; a mark with "?", or with no label where no numeral is
 * printed, is a missing number. A line with jumps starts with its jumps line.
 */
export function describeNumberLine(spec: LineSpec, t: T, drawn?: readonly number[]): string {
  const at6 = (v: number) => Number(v.toFixed(6));
  const marks = spec.marks ?? [];
  const relabelled = new Set(marks.filter((m) => m.label !== undefined).map((m) => at6(m.at)));
  // `drawn`: the numerals the view prints (NumberLineView's `describe`); a narrow line leaves some
  // out, and a number it does not print is not said either (it may be the answer).
  const printed = (drawn ?? stepsBetween(spec.min, spec.max, spec.labelsEvery)).filter(
    (v) => !relabelled.has(at6(v)),
  );
  const printedAt = new Set(printed.map(at6));
  const out: string[] = [];
  const jumps = jumpsDescription(spec);
  out.push(jumps ? t(jumps.key, jumps.vars) : t('ui.widget.line.intro'));
  if (printed.length > 0) {
    const all = stepsBetween(spec.min, spec.max, spec.labelsEvery);
    const span = printed.length > LIST_MAX && printed.length === all.length && spec.labelsEvery;
    out.push(
      span
        ? t('ui.widget.line.span', {
            first: numeralText(printed[0] as number),
            last: numeralText(printed[printed.length - 1] as number),
            step: numeralText(spec.labelsEvery as number),
          })
        : t('ui.widget.line.numbers', { list: listWords(printed.map(numeralText), t) }),
    );
  }
  const given: string[] = [];
  let unknown = 0;
  for (const m of [...marks].sort((a, b) => a.at - b.at)) {
    if (m.label === '?') unknown += 1;
    else if (m.label !== undefined) given.push(m.label);
    else if (printedAt.has(at6(m.at))) given.push(numeralText(m.at));
    else unknown += 1;
  }
  if (given.length > 0) out.push(t('ui.widget.line.marks', { list: listWords(given, t) }));
  if (unknown === 1) out.push(t('ui.widget.line.missing.one'));
  else if (unknown > 1) out.push(t('ui.widget.line.missing.many', { count: unknown }));
  return out.join(' ');
}

/**
 * The words for a number line's jumps (Refs #35): where they start, how big they are and how
 * many, never where they land (the landing is what such a picture usually asks). Null when the
 * line has no jumps.
 */
export function jumpsDescription(
  spec: LineSpec,
): { key: string; vars: Record<string, string | number> } | null {
  const jumps = spec.jumps ?? [];
  const first = jumps[0];
  if (!first) return null;
  const sizes = jumps.map((j) => j.to - j.from);
  const start = first.from;
  if (sizes.every((d) => d === sizes[0]))
    return {
      key: 'ui.widget.jumps',
      vars: { start, count: sizes.length, size: sizes[0] as number },
    };
  return { key: 'ui.widget.jumps-mixed', vars: { start, sizes: sizes.join(', ') } };
}
