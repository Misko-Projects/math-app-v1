import type { RectanglesSpec, StimulusSpec } from '@number-island/shared';
import type { ReactNode } from 'react';
import { useNarrationText, useUiPreferences } from '../../preferences/UiProvider';
import { StandArt } from '../balance/art';
import '../balance/balance.css';
import { pictureProps } from './a11y';
import { describeRectangles, layoutRectangles, RECT_TAG_ICON } from './rectangles';
import { ObjectSprite } from './sprites';
import './said-pictures.css';

/**
 * Pictures of numbers a prompt says and no other picture could draw (#234): a machine's pairs
 * (`in-out`), digit cards (`digit-cards`) and a count's rule (`skip-rule`). Each draws exactly the
 * numbers said, at the answer pad's digit size or larger, and never the answer; its accessible
 * name says the same numbers. #239 adds rectangles said by their sides and a balance riddle. Nothing in them depends on reading: words (the table's "In" and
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

/**
 * Rectangles said by their sides (#239, `rectangles`), laid out by `layoutRectangles`: flat leaf
 * felt rectangles with the warm felt edge, each top and outer side labelled at the answer pad's
 * 48 px, two of them side by side and apart, shaped like their numbers but not to scale, no grid:
 * nothing to measure or count. A "?" side is crossed by a break mark. An "around" tag is a sunshine
 * felt tag with a stitched loop round a small rectangle, then the told number or "?"; the squares
 * inside are a number or "?" in the middle of the rectangle, or, where it does not fit, on an
 * "inside" tag (a small filled rectangle). Of two rectangles, each one's tags stand under it.
 */
export function RectanglesView({ spec, label }: { spec: RectanglesSpec; label?: string }) {
  const t = useNarrationText();
  const l = layoutRectangles(spec);
  const described = describeRectangles(spec, t);
  return (
    <div
      className="ni-rects"
      {...pictureProps(label ? `${label}: ${described}` : described)}
      style={{ width: l.w, height: l.h }}
    >
      {l.rects.map((r, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: rectangles are positional
          key={`r${i}`}
          className="ni-rects__rect"
          style={{ left: r.x, top: r.y, width: r.w, height: r.h }}
        />
      ))}
      {l.rects.map((r, i) =>
        r.asked ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: rectangles are positional
          <BreakMark key={`b${i}`} rect={r} along={r.asked} />
        ) : null,
      )}
      {l.labels.map((s, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: labels are positional
          key={`l${i}`}
          className="ni-rects__side"
          data-edge={s.edge}
          data-asked={s.asked ? 'true' : undefined}
          style={{ left: s.x, top: s.y, width: s.w, height: s.h }}
        >
          {s.text}
        </span>
      ))}
      {l.areas.map((a, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: one a rectangle, positional
          key={`a${i}`}
          className="ni-rects__area"
          data-asked={a.asked ? 'true' : undefined}
          style={{ left: a.x, top: a.y, width: a.w, height: a.h }}
        >
          {a.text}
        </span>
      ))}
      {l.tags.map((tag, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: one a rectangle, positional
          key={`t${i}`}
          className="ni-rects__tag"
          data-measure={tag.measure}
          data-asked={tag.asked ? 'true' : undefined}
          style={{ left: tag.x, top: tag.y, width: tag.w, height: tag.h }}
        >
          {tag.measure === 'around' ? <AroundIcon /> : <InsideIcon />}
          <span className="ni-rects__tagnum">{tag.text}</span>
        </span>
      ))}
    </div>
  );
}

/** Half the break band's height, and how far it reaches past the rectangle's edges (none). */
const BREAK_H = 9;
const BREAK_OVER = 0;

/**
 * A break mark across a rectangle whose side `along` is asked: a band of card edged by two zigzags
 * in the felt edge's brown and weight, a cut through the felt across the middle of that side and
 * through both its edges ("not drawn to size").
 */
function BreakMark({
  rect,
  along,
}: {
  rect: { x: number; y: number; w: number; h: number };
  along: 'w' | 'h';
}) {
  // Drawn for a "?" height (a band across); a "?" width turns it a quarter.
  const span = (along === 'h' ? rect.w : rect.h) + 2 * BREAK_OVER;
  const zig = (y: number) => {
    const pts: string[] = [];
    for (let x = 0, k = 0; x <= span; x += 8, k += 1) pts.push(`${x} ${y + (k % 2 === 0 ? 0 : 6)}`);
    return pts;
  };
  const top = zig(0);
  const bottom = zig(2 * BREAK_H - 6);
  const band = `M${top.join(' L')} L${[...bottom].reverse().join(' L')} Z`;
  const box =
    along === 'h'
      ? {
          left: rect.x - BREAK_OVER,
          top: rect.y + rect.h / 2 - BREAK_H,
          width: span,
          height: 2 * BREAK_H,
        }
      : {
          left: rect.x + rect.w / 2 - BREAK_H,
          top: rect.y - BREAK_OVER,
          width: 2 * BREAK_H,
          height: span,
        };
  return (
    <svg className="ni-rects__break" style={box} aria-hidden="true">
      <g transform={along === 'h' ? undefined : `translate(${2 * BREAK_H} 0) rotate(90)`}>
        <path d={band} className="ni-rects__break-gap" />
        <path d={`M${top.join(' L')}`} className="ni-rects__break-line" />
        <path d={`M${bottom.join(' L')}`} className="ni-rects__break-line" />
      </g>
    </svg>
  );
}

/** "All the way around": a small felt rectangle with a stitched loop and its arrowhead round it. */
function AroundIcon() {
  return (
    <svg
      className="ni-rects__loop"
      viewBox="0 0 44 44"
      width={RECT_TAG_ICON}
      height={RECT_TAG_ICON}
      aria-hidden="true"
    >
      <rect x="13" y="15" width="18" height="14" rx="2" className="ni-rects__loop-box" />
      <path d="M8 22 V10 H36 V34 H14" className="ni-rects__loop-path" />
      <path d="M19 28 L13 34 L19 40" className="ni-rects__loop-tip" />
    </svg>
  );
}

/** "The squares inside": a small felt rectangle, filled to its edge (no loop round it). */
function InsideIcon() {
  return (
    <svg
      className="ni-rects__loop"
      viewBox="0 0 44 44"
      width={RECT_TAG_ICON}
      height={RECT_TAG_ICON}
      aria-hidden="true"
    >
      <rect x="6" y="10" width="32" height="24" rx="3" className="ni-rects__inside-box" />
      <rect x="12" y="16" width="20" height="12" rx="1" className="ni-rects__inside-fill" />
    </svg>
  );
}

type BalanceSpec = Extract<StimulusSpec, { kind: 'balance' }>;
/** A balance picture's things: 40 px sprites, 8 px apart, on 10 px of pan padding a side. */
const BAL_ITEM = 40;
const BAL_GAP = 8;
const BAL_PAD = 10;
/** The widest pan: four things (the clue's 1 heavy = 4 lights). */
const BAL_PAN_W = 4 * BAL_ITEM + 3 * BAL_GAP + 2 * BAL_PAD;
/** Between the pans: the stand's width. */
const BAL_STAND = 56;
/** One balance: things, tray, beam and stand. Two, with 16 px between them. */
const BAL_ONE_H = BAL_ITEM + 8 + 14 + 48;
export const BALANCE_PICTURE = { w: 2 * BAL_PAN_W + BAL_STAND, h: 2 * BAL_ONE_H + 16 };

/** "1 crab", "2 shells": the noun's own one or many. */
const things = (t: Text, n: number, sprite: string) =>
  `${n} ${t(`noun.${sprite}.${n === 1 ? 'one' : 'many'}`)}`;

/**
 * Its accessible name: the clue as it stands (level), then the question pan and what the other
 * pan asks, in the riddle's own words; never the number of lights that balances.
 */
export function describeBalance(t: Text, spec: BalanceSpec): string {
  const pan = [
    things(t, spec.pan.heavy, spec.heavy),
    ...(spec.pan.light > 0 ? [things(t, spec.pan.light, spec.light)] : []),
  ];
  return [
    t('ui.widget.balpic.clue', {
      left: things(t, 1, spec.heavy),
      right: things(t, spec.per, spec.light),
    }),
    t('ui.widget.balpic.ask', { pan: list(t, pan), many: t(`noun.${spec.light}.many`) }),
  ].join(' ');
}

/**
 * A balance riddle (#239, `balance`) in the balance widget's own art (its pans, sand trays, wood
 * beam and stand, balance.css): the clue balance, level, with 1 heavy against `per` lights, over
 * the question balance with the pan's things against the widget's empty dashed "?" box. Both beams
 * are drawn level and still: the question's tilt would tell the answer.
 */
export function BalancePictureView({ spec, label }: { spec: BalanceSpec; label?: string }) {
  const t = useNarrationText();
  const described = describeBalance(t, spec);
  const sprites = (n: number, sprite: string, key: string) =>
    Array.from({ length: n }, (_, i) => (
      <span
        // biome-ignore lint/suspicious/noArrayIndexKey: things on a pan are positional
        key={`${key}${i}`}
        className="ni-balpic__item"
        data-sprite={sprite}
        style={{ width: BAL_ITEM, height: BAL_ITEM }}
      >
        <ObjectSprite sprite={sprite} />
      </span>
    ));
  const scale = (left: ReactNode, right: ReactNode, which: 'clue' | 'ask') => (
    <div className="ni-bal__scale ni-balpic__scale" data-beam="level" data-which={which}>
      <div className="ni-bal__pans" style={{ gap: BAL_STAND }}>
        {[left, right].map((contents, i) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: two pans, left and right
            key={i}
            className="ni-bal__pan"
            style={{ width: BAL_PAN_W }}
          >
            <div className="ni-balpic__contents" style={{ height: BAL_ITEM + 8, gap: BAL_GAP }}>
              {contents}
            </div>
            <div className="ni-bal__tray" />
          </div>
        ))}
      </div>
      <div className="ni-bal__base" style={{ height: 48 }}>
        <span
          className="ni-bal__beam"
          style={{ width: BAL_PAN_W + BAL_STAND, transform: 'translateX(-50%)' }}
        />
        <span className="ni-bal__stand" style={{ width: BAL_STAND }}>
          <StandArt />
        </span>
      </div>
    </div>
  );
  return (
    <div
      className="ni-balpic"
      {...pictureProps(label ? `${label}: ${described}` : described)}
      style={{ width: BALANCE_PICTURE.w, height: BALANCE_PICTURE.h }}
    >
      {scale(sprites(1, spec.heavy, 'c'), sprites(spec.per, spec.light, 'k'), 'clue')}
      {scale(
        [...sprites(spec.pan.heavy, spec.heavy, 'm'), ...sprites(spec.pan.light, spec.light, 'n')],
        <span className="ni-bal__tile ni-bal__tile--box ni-balpic__box" data-empty="true" />,
        'ask',
      )}
    </div>
  );
}
