import type { StimulusSpec } from '@number-island/shared';
import { useNarrationText, useUiPreferences } from '../../preferences/UiProvider';
import { pictureProps } from './a11y';
import './said-pictures.css';

/**
 * Pictures of numbers a prompt says and no other picture could draw (#234): a machine's pairs
 * (`in-out`), digit cards (`digit-cards`) and a count's rule (`skip-rule`). Each draws exactly the
 * numbers said, at the answer pad's digit size or larger, and never the answer; its accessible
 * name says the same numbers. Nothing in them depends on reading: words (the table's "In" and
 * "Out") are added in text mode only.
 */

type Text = (key: string, vars?: Record<string, string | number>) => string;
type InOutSpec = Extract<StimulusSpec, { kind: 'in-out' }>;

/** "a, b and c" with the narration's own "and". */
function list(t: Text, items: readonly (string | number)[]): string {
  const words = items.map(String);
  const last = words.pop();
  if (last === undefined) return '';
  return words.length === 0 ? last : `${words.join(', ')} ${t('ui.widget.and')} ${last}`;
}

/** "A machine table: 34 gives 39 and 23 gives 28." ('?' for an asked cell). Never the rule. */
export function describeInOut(t: Text, rows: InOutSpec['rows']): string {
  const pairs = rows.map((r) => t('ui.widget.inout.pair', { a: r.in, b: r.out }));
  return t('ui.widget.inout.label', { pairs: list(t, pairs) });
}

/** "Cards 2, 3 and 8." in the order said. */
export const describeDigitCards = (t: Text, digits: readonly number[]): string =>
  t('ui.widget.cards.label', { cards: list(t, digits) });

/** "Count on by 10 each time." (or back), the prompt's own words. */
export const describeSkipRule = (t: Text, by: number): string =>
  t(by < 0 ? 'ui.widget.skip.back' : 'ui.widget.skip.on', { by: Math.abs(by) });

/** The rule as it is drawn: "+10", "−10" (a true minus sign). */
export const skipRuleText = (by: number): string => `${by < 0 ? '−' : '+'}${Math.abs(by)}`;

/** A stitched arrow from what goes in to what comes out (the "gives" of the prompt). */
function GivesArrow() {
  return (
    <svg className="ni-io__arrow" viewBox="0 0 56 24" width={44} height={19} aria-hidden="true">
      <path d="M4 12 H46" className="ni-io__shaft" />
      <path d="M38 4 L50 12 L38 20" className="ni-io__head" />
    </svg>
  );
}

/**
 * The in/out table (ALG.09.t3/t4): one row per pair said, what goes in on a cream felt cell, a
 * stitched arrow, what comes out on a sunshine cell, so the two columns read apart without words.
 * An asked cell ('?') is an empty dashed cell. The rule is never drawn.
 */
export function InOutView({ rows, label }: { rows: InOutSpec['rows']; label?: string }) {
  const t = useNarrationText();
  const { textLabels } = useUiPreferences();
  const described = describeInOut(t, rows);
  const cell = (v: number | '?', side: 'in' | 'out') => (
    <span className="ni-io__cell" data-side={side} data-empty={v === '?' ? 'true' : undefined}>
      {v === '?' ? null : v}
    </span>
  );
  return (
    <div className="ni-io" {...pictureProps(label ? `${label}: ${described}` : described)}>
      {textLabels ? (
        <>
          <span className="ni-io__head-word" data-side="in">
            {t('ui.widget.inout.in')}
          </span>
          <span />
          <span className="ni-io__head-word" data-side="out">
            {t('ui.widget.inout.out')}
          </span>
        </>
      ) : null}
      {rows.map((r, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: rows are positional
        <span key={i} className="ni-io__row">
          {cell(r.in, 'in')}
          <GivesArrow />
          {cell(r.out, 'out')}
        </span>
      ))}
    </div>
  );
}

/**
 * Digit cards (PUZ.06.t3): one loose felt card a digit, in the order said, set apart and tipped a
 * little each, so they read as cards to move, never as one number already made.
 */
export function DigitCardsView({ digits, label }: { digits: readonly number[]; label?: string }) {
  const t = useNarrationText();
  const described = describeDigitCards(t, digits);
  return (
    <div className="ni-dcards" {...pictureProps(label ? `${label}: ${described}` : described)}>
      {digits.map((d, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: cards are positional
        <span key={i} className="ni-dcard" data-tilt={i % 3}>
          {d}
        </span>
      ))}
    </div>
  );
}

/**
 * A count's rule (CNT.12.t3 "count on by 10"): a sunshine felt tag with a stitched hop over its
 * signed numeral, "+10", drawn beside the boxes. The numeral is the rule a non-reader uses; the
 * sentence is only its accessible name. `stacked`: the hop over the numeral, for a narrow box (the
 * kindergarten keys leave about 176 px beside them); otherwise the hop leads into the numeral on
 * one low row, so a short box above the sentence keeps the numeral at 48 px.
 */
export function SkipRuleView({
  by,
  label,
  stacked = false,
}: {
  by: number;
  label?: string;
  stacked?: boolean;
}) {
  const t = useNarrationText();
  const described = describeSkipRule(t, by);
  return (
    <div
      className="ni-skip"
      data-stacked={stacked ? 'true' : undefined}
      {...pictureProps(label ? `${label}: ${described}` : described)}
    >
      <svg
        className="ni-skip__hop"
        viewBox="0 0 96 32"
        width={66}
        height={22}
        aria-hidden="true"
        // Counting back hops the other way (left).
        data-dir={by < 0 ? 'back' : 'on'}
      >
        <g transform={by < 0 ? 'translate(96 0) scale(-1 1)' : undefined}>
          <path d="M8 28 Q48 -6 84 24" className="ni-skip__arc" />
          <path d="M74 20 L86 27 L88 13" className="ni-skip__tip" />
        </g>
      </svg>
      <span className="ni-skip__rule">{skipRuleText(by)}</span>
    </div>
  );
}
