// base-ten-trade in the Practice Pier's play screen (#263). At 800 × 1280 a compute item with a
// typed answer is one column: the mat (with its tray or the take-away nest) on top, the answer
// group (the problem with its answer box, or the algorithm, and the pad) under it, and Check on its
// own row centred under the group; when the pieces would be drawn too small for that, the pieces
// and then the answer in the same column (layout.ts portraitLayout, planPortraitSteps). The trade
// buttons stand in a row over the columns, each pair on the seam between the columns it trades,
// when that draws the pieces larger than trade strips between the columns would. These
// cases play the states the issue names, in both age modes: MDA.08.t1 on seeds 1 to 9 at every
// stage, a carry into a thousand, a trade left half done across a step change, backspace, a wrong
// try with the longest hint, and rotation both ways with a partial answer and a trade in progress.
// In landscape, a trade button keeps 12 px from the drop pad beside it at every size and in both
// modes, and kindergarten at 1024 × 768 keeps its 80 px parts (the answer step's pad six keys over
// five, centred, Back on its left and "check" on its right).
// The sweeps (`pierPortraitFit`, `pierFit`) play every template; these measure the layout's rules.
import * as engine from '@number-island/engine';
import type { GeneratedItem, ItemTemplate } from '@number-island/shared';
import {
  type AgeMode,
  createDemoController,
  planLine,
  UiProvider,
  type WidgetDemo,
} from '@number-island/ui';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { PlayItemScreen } from '../play/PlayScreen';
import {
  CONTROLS,
  checkAfterMiss,
  checkRotation,
  content,
  emitMeasurement,
  type FitCase,
  findings,
  fitState,
  frame,
  root as harnessRoot,
  itemOf,
  measureScreen,
  misfits,
  PORTRAIT_VIEWPORT,
  pressPadKey,
  renderCase,
  SEEDS,
  settle,
  setupFitHarness,
  setViewport,
  show,
  stageEl,
} from './pierFitHarness';

setupFitHarness();

/**
 * How often the widget has built an item's states (layout.ts itemStates). The largest items list a
 * few thousand (998 − 899: 3,330), so only a portrait plan builds them, once per item (review
 * round 11): a landscape mount must leave this unchanged.
 */
const BUILT = vi.hoisted(() => ({ states: 0 }));
// The widget's own layout module (packages/ui is not built for apps/web's typecheck, so the
// module is typed by the one function counted here).
vi.mock('../../../../../packages/ui/src/widgets/base-ten-trade/layout', async (original) => {
  const real = await original<{ itemStates: (...args: unknown[]) => unknown }>();
  return {
    ...real,
    itemStates: (...args: unknown[]) => {
      BUILT.states += 1;
      return real.itemStates(...args);
    },
  };
});

const MODES: readonly AgeMode[] = ['k', 'g1-up'];
/** Independent actions keep this far apart (06 §4), px; within half a pixel of rounding. */
const GAP = 12;
/** Centring tolerance (the rubric's R7), px. */
const CENTRE = 8;
/** DISK_FLOOR (layout.ts): a disk a child can count, and its value's label floor. */
const DISK_FLOOR = 26;
const LABEL_FLOOR = 12;

const root = () => stageEl()?.querySelector<HTMLElement>('.ni-btt') ?? null;
const live = (el: Element) => el.closest('.ni-btt__measure, [inert]') === null;
const all = (sel: string) => [...(root()?.querySelectorAll<HTMLElement>(sel) ?? [])].filter(live);
const one = (sel: string) => {
  const el = all(sel)[0];
  if (!el) throw new Error(`no ${sel} in the widget`);
  return el;
};
const tap = async (sel: string) => {
  await userEvent.click(one(sel));
};
const centreX = (r: DOMRect) => (r.left + r.right) / 2;
const union = (els: Element[]) => {
  const rs = els.map((e) => e.getBoundingClientRect());
  const left = Math.min(...rs.map((r) => r.left));
  const top = Math.min(...rs.map((r) => r.top));
  return new DOMRect(
    left,
    top,
    Math.max(...rs.map((r) => r.right)) - left,
    Math.max(...rs.map((r) => r.bottom)) - top,
  );
};
/** The arrangement, to compare before and after something that must not re-plan it. */
const arrangement = () => {
  const r = root();
  const disk = all('.ni-btt__mat [data-piece]')[0]?.getBoundingClientRect();
  return JSON.stringify({
    arrange: r?.dataset.arrange,
    portrait: r?.dataset.portrait,
    age: r?.dataset.age,
    // The pad's shape is the answer step's; it must not change within a step either.
    pad: r?.dataset.step === 'pieces' ? null : (all('.ni-pad')[0]?.dataset.shape ?? null),
    piece: disk ? Math.round(disk.width) : null,
  });
};
/** The pieces on the mat, by kind (the answer step's read-only copy counts as the mat). */
const matCounts = () => {
  const out = { hundreds: 0, tens: 0, ones: 0 };
  for (const el of all('[data-piece]')) {
    const m = /^(?:read-)?(hundreds|tens|ones)-\d+$/.exec(el.dataset.piece ?? '');
    if (m) out[m[1] as keyof typeof out] += 1;
  }
  return out;
};

/** Every waiting group onto its column (a tap on the group, a tap on the column's pad). */
async function joinTray(template: string) {
  for (const c of ['hundreds', 'tens', 'ones'] as const) {
    if (all(`[data-place-item="pending-${c}"]`).length === 0) continue;
    await tap(`[data-place-item="pending-${c}"]`);
    await tap(`[data-place-target="col-${c}"]`);
    await settle(template);
  }
}

/** One trade of ten `from` for one of the next kind, if the mat has ten to trade. */
async function tradeUp(template: string, from: 'ones' | 'tens'): Promise<boolean> {
  const id = from === 'ones' ? 'trade-ones-tens' : 'trade-tens-hundreds';
  const b = all(`[data-trade="${id}"]`)[0] as HTMLButtonElement | undefined;
  if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true') return false;
  await userEvent.click(b);
  await settle(template);
  return true;
}

/** Next to the answer step, when the item is played in steps. */
async function toAnswer(template: string) {
  if (all('[data-cue="next"] button').length === 0) return;
  await tap('[data-cue="next"] button');
  await settle(template);
}

/** The answer as typed: the `=` box, or the algorithm's result boxes. */
const typed = () =>
  all('.ni-btt__answer, .ni-btt__box')
    .map((el) => el.textContent?.replace(/\s+/g, '') ?? '')
    .join('');

/** Types `value` on the pad: left to right in the `=` box, ones first in the algorithm's row. */
async function typeAnswer(value: string) {
  const digits = all('.ni-btt__box').length > 0 ? [...value].reverse() : [...value];
  for (const d of digits) await pressPadKey(d);
}

const resultOf = (item: GeneratedItem) => {
  const a = Number(item.params.a);
  const b = Number(item.params.b);
  return item.params.op === '+' ? a + b : a - b;
};

/**
 * Portrait's own rules on the screen now (an empty list when they hold): the screen fits (no
 * scroll, nothing outside, every target and numeral at its bar, the pieces at their floor), every
 * control 12 px from every other, the disks at least 26 px with 12 px labels, and, wherever the
 * answer group is on screen, it is under the mat and Check is 12 px under it, centred within 8 px.
 */
function portraitRules(
  item: GeneratedItem,
  mode: AgeMode,
  at: string,
  viewport: string = PORTRAIT_VIEWPORT,
): string[] {
  const stage = stageEl();
  const m = measureScreen(stage, item, mode);
  emitMeasurement({ template: item.templateId, seed: item.seed, mode, viewport }, m, at);
  const out = findings(m).map((f) => `${at}: ${f}`);
  const r = root();
  if (r?.dataset.portrait !== 'true') out.push(`${at}: not the portrait column`);
  // Gaps between controls (one inside the other is not a gap).
  const controls = all(CONTROLS).filter((el) => {
    const b = el.getBoundingClientRect();
    return b.width > 1 && b.height > 1 && getComputedStyle(el).visibility !== 'hidden';
  });
  for (const [i, a] of controls.entries()) {
    for (const b of controls.slice(i + 1)) {
      if (a.contains(b) || b.contains(a)) continue;
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      const gap = Math.max(
        rb.left - ra.right,
        ra.left - rb.right,
        rb.top - ra.bottom,
        ra.top - rb.bottom,
      );
      if (gap < GAP - 0.5)
        out.push(`${at}: ${a.className} ${b.className} ${gap.toFixed(1)} px apart`);
    }
  }
  for (const d of all('.ni-btt [data-piece]')) {
    if (r?.dataset.pieces !== 'disks' || d.dataset.arriving === 'true') continue;
    const w = d.getBoundingClientRect().width;
    if (w < DISK_FLOOR - 0.5) out.push(`${at}: disk ${d.dataset.piece} ${w.toFixed(1)} px`);
    const font = Number.parseFloat(getComputedStyle(d).fontSize);
    if (font < LABEL_FLOOR) out.push(`${at}: disk label ${font} px`);
  }
  const group = all('.ni-btt__side, .ni-btt__stepside[data-step="answer"]')[0];
  const check = all('.ni-btt__checkwrap button')[0];
  if (group && check && all('.ni-pad').length > 0) {
    const answer = union([...group.children].filter((e) => !e.matches('.ni-btt__checkwrap')));
    const c = check.getBoundingClientRect();
    const mat = all('.ni-btt__mat, .ni-btt__readmat')[0]?.getBoundingClientRect();
    if (mat && answer.top - mat.bottom < GAP - 0.5)
      out.push(`${at}: the answer group ${Math.round(answer.top - mat.bottom)} px under the mat`);
    if (c.top - answer.bottom < GAP - 0.5)
      out.push(`${at}: Check ${Math.round(c.top - answer.bottom)} px under the answer group`);
    const off = Math.abs(centreX(c) - centreX(answer));
    if (off > CENTRE) out.push(`${at}: Check ${off.toFixed(1)} px off the answer group's centre`);
  }
  return out;
}

const hto = (v: number) => ({
  hundreds: Math.floor(v / 100),
  tens: Math.floor(v / 10) % 10,
  ones: v % 10,
});

/**
 * `template`'s item on `seed` with the sum `a + b` instead (its widget, the same in every other
 * way): the templates keep results under 1000, the widget also draws a sum that reaches it.
 */
function withSum(template: string, seed: number, a: number, b: number): GeneratedItem {
  const item = itemOfCase(template, seed);
  const widget = item.widget as Extract<GeneratedItem['widget'], { format: 'base-ten-trade' }>;
  return {
    ...item,
    params: { ...item.params, a, b, op: '+' },
    widget: { ...widget, start: hto(a), operation: { op: '+', operand: hto(b) } },
  };
}

/**
 * The first seed of 1 to 40 whose item `want`s and is played in `arrange` at `viewport`, on screen.
 */
async function shownIn(
  template: string,
  mode: AgeMode,
  arrange: string,
  want: (item: GeneratedItem) => boolean,
  viewport: string = PORTRAIT_VIEWPORT,
): Promise<GeneratedItem> {
  for (let seed = 1; seed <= 40; seed += 1) {
    if (!want(itemOfCase(template, seed))) continue;
    const { item } = await renderCase({ template, seed, mode, viewport });
    if (root()?.dataset.arrange === arrange) return item;
  }
  throw new Error(
    `${template} (${mode}) is played in ${arrange} at ${viewport} on no seed of 1 to 40`,
  );
}

/**
 * Portrait rooms where the largest sums still take two steps. At 800 × 1280 the trade row over the
 * columns gives them the width, and every sum fits one screen at 33 px or more; kindergarten's two
 * steps are at 810 × 1080 (the trades in strips between the columns there), grade 1's at 768 × 1024
 * (the trade row over the columns).
 */
const STEPS_ROOM: Record<AgeMode, string> = { k: '810x1080', 'g1-up': '768x1024' };

describe.runIf(SEEDS.includes(1))(
  'base-ten-trade portrait fit at 800x1280, the states the issue names, in both age modes (#263)',
  () => {
    it('MDA.08.t1 on seeds 1 to 9: the first screen, after its trades, and the answer typed', {
      timeout: 300_000,
    }, async () => {
      const bad: string[] = [];
      for (const mode of MODES) {
        for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
          const c: FitCase = { template: 'MDA.08.t1', seed, mode, viewport: PORTRAIT_VIEWPORT };
          const { item } = await renderCase(c);
          const at = `${mode} seed ${seed}`;
          const planned = arrangement();
          bad.push(...portraitRules(item, mode, `${at} first`));
          await joinTray(c.template);
          await tradeUp(c.template, 'ones');
          bad.push(...portraitRules(item, mode, `${at} traded`));
          if (arrangement() !== planned) bad.push(`${at}: re-planned by the trade`);
          await toAnswer(c.template);
          await typeAnswer(String(resultOf(item)));
          await settle(c.template);
          bad.push(...portraitRules(item, mode, `${at} answer`));
          if (typed() !== String(resultOf(item))) bad.push(`${at}: typed ${typed()}`);
        }
      }
      expect(bad).toEqual([]);
    });

    it('a carry into a thousand: four answer places and the hundreds traded', {
      timeout: 120_000,
    }, async () => {
      // 578 + 494 = 1072: a carry in every place, the last into the thousands. With the algorithm
      // (MDA.07.t1's widget) and with the pad (MDA.05.t1's).
      const bad: string[] = [];
      for (const template of ['MDA.07.t1', 'MDA.05.t1']) {
        const item = withSum(template, 4, 578, 494);
        for (const mode of MODES) {
          await setViewport(PORTRAIT_VIEWPORT);
          show(item, mode);
          await settle(template);
          const at = `${template} 578 + 494 (${mode})`;
          bad.push(...portraitRules(item, mode, `${at} first`));
          await joinTray(template);
          await tradeUp(template, 'ones');
          await tradeUp(template, 'tens');
          bad.push(...portraitRules(item, mode, `${at} traded`));
          expect(matCounts(), `${at}: ten hundreds on the mat`).toEqual({
            hundreds: 10,
            tens: 7,
            ones: 2,
          });
          await toAnswer(template);
          await typeAnswer('1072');
          await settle(template);
          bad.push(...portraitRules(item, mode, `${at} answer`));
          expect(typed(), at).toBe('1072');
        }
      }
      expect(bad).toEqual([]);
    });

    it('a trade left half done keeps the mat, the answer and the focus across the steps', {
      timeout: 120_000,
    }, async () => {
      // A sum with a carry in two places, played in portrait's two steps (STEPS_ROOM): the ones
      // traded, ten tens left.
      const bad: string[] = [];
      for (const mode of MODES) {
        const template = 'MDA.07.t1';
        const room = STEPS_ROOM[mode];
        // A carry in the ones and in the tens.
        const carries = (i: GeneratedItem) => {
          const a = hto(Number(i.params.a));
          const b = hto(Number(i.params.b));
          return a.ones + b.ones >= 10 && a.tens + b.tens + 1 >= 10;
        };
        const item = await shownIn(template, mode, 'steps', carries, room);
        const at = `${template} seed ${item.seed} (${mode}) at ${room}`;
        await joinTray(template);
        expect(await tradeUp(template, 'ones'), `${at}: a trade of ten ones`).toBe(true);
        const half = matCounts();
        expect(half.tens, `${at}: ten tens or more, not traded yet`).toBeGreaterThanOrEqual(10);
        const pieces = arrangement();
        bad.push(...portraitRules(item, mode, `${at} half traded`, room));
        await toAnswer(template);
        expect(root()?.dataset.step).toBe('answer');
        expect(matCounts(), `${at}: the answer step's mat`).toEqual(half);
        const answer = arrangement();
        await pressPadKey('2');
        bad.push(...portraitRules(item, mode, `${at} answer step`, room));
        await tap('[data-cue="back"] button');
        await settle(template);
        expect(root()?.dataset.step).toBe('pieces');
        expect(matCounts(), `${at}: back on the mat`).toEqual(half);
        expect(document.activeElement?.classList.contains('ni-btt__mat'), at).toBe(true);
        if (arrangement() !== pieces) bad.push(`${at}: the pieces step re-planned`);
        await toAnswer(template);
        expect(typed(), `${at}: the digit kept`).toContain('2');
        if (arrangement() !== answer) bad.push(`${at}: the answer step re-planned`);
        // The trade finished on the mat after all: the same column.
        await tap('[data-cue="back"] button');
        await settle(template);
        expect(await tradeUp(template, 'tens'), `${at}: a trade of ten tens`).toBe(true);
        expect(matCounts()).toEqual({
          hundreds: half.hundreds + 1,
          tens: half.tens - 10,
          ones: half.ones,
        });
        bad.push(...portraitRules(item, mode, `${at} traded`, room));
        if (arrangement() !== pieces) bad.push(`${at}: re-planned by the second trade`);
      }
      expect(bad).toEqual([]);
    });

    it('backspace on the pad, in the column and in steps', { timeout: 120_000 }, async () => {
      const bad: string[] = [];
      for (const [template, seed] of [
        ['MDA.08.t1', 1],
        ['MDA.07.t1', 4],
      ] as const) {
        for (const mode of MODES) {
          const { item } = await renderCase({ template, seed, mode, viewport: PORTRAIT_VIEWPORT });
          await toAnswer(template);
          for (const d of ['1', '2', '3']) await pressPadKey(d);
          await pressPadKey('back');
          await settle(template);
          const at = `${template} (${mode})`;
          expect(typed(), `${at}: the last digit gone`).not.toContain('3');
          expect(typed(), at).toContain('2');
          bad.push(...portraitRules(item, mode, `${at} after backspace`));
        }
      }
      expect(bad).toEqual([]);
    });

    it('a wrong try with the longest hint: the same arrangement, nothing scrolls', {
      timeout: 120_000,
    }, async () => {
      const bad: string[] = [];
      for (const [template, seed] of [
        ['MDA.08.t1', 1],
        ['MDA.07.t1', 4],
      ] as const) {
        for (const mode of MODES) {
          let planned = '';
          const { item, m } = await checkAfterMiss(
            { template, seed, mode, viewport: PORTRAIT_VIEWPORT },
            async () => {
              await joinTray(template);
              await tradeUp(template, 'ones');
              await toAnswer(template);
              planned = arrangement();
              await pressPadKey(String((resultOf(itemOfCase(template, seed)) + 1) % 10));
            },
          );
          const at = `${template} (${mode}) after a miss`;
          bad.push(...findings(m).map((f) => `${at}: ${f}`));
          bad.push(...portraitRules(item, mode, at));
          if (arrangement() !== planned) bad.push(`${at}: re-planned by the hint`);
        }
      }
      expect(bad).toEqual([]);
    });

    it('rotation both ways with a partial answer and a trade in progress', {
      timeout: 120_000,
    }, async () => {
      const lost: string[] = [];
      for (const mode of MODES) {
        for (const [from, to] of [
          ['1280x800', PORTRAIT_VIEWPORT],
          [PORTRAIT_VIEWPORT, '1280x800'],
        ] as const) {
          const template = 'MDA.08.t1';
          const result = await checkRotation(
            { template, seed: 1, mode },
            async () => {
              // The ones joined (more than ten on the mat, not traded yet), a digit typed.
              await joinTray(template);
              await pressPadKey('7');
            },
            {
              from,
              to,
              each: (viewport, stage) => {
                const at = `${mode} ${from} → ${to}, at ${viewport}`;
                if (!stage) lost.push(`${at}: no stage`);
                if (viewport === PORTRAIT_VIEWPORT) {
                  const item = itemOfCase(template, 1);
                  lost.push(...portraitRules(item, mode, at));
                }
              },
            },
          );
          lost.push(...result.lost.map((l) => `${mode} ${from} → ${to}: ${l}`));
          for (const { viewport, m } of result.m)
            lost.push(...findings(m).map((f) => `${mode} ${from} → ${to} at ${viewport}: ${f}`));
        }
      }
      expect(lost).toEqual([]);
    });

    it('a turn from portrait plans the landscape room as a fresh mount there does', {
      timeout: 180_000,
    }, async () => {
      // The portrait column's widths (the mat's area and the answer group one over the other, each
      // the column's width) are not a landscape row's: read as one, kindergarten kept its 80 px
      // one-row pad at 960 × 600, two keys off the screen (review round 1).
      const bad: string[] = [];
      for (const [template, seed, mode, viewport] of [
        ['MDA.17.t1', 1, 'k', '960x600'],
        ['MDA.21.t1', 1, 'k', '960x600'],
        ['MDA.05.t1', 4, 'g1-up', '960x600'],
        ['MDA.03.t1', 1, 'k', '1024x768'],
        ['MDA.08.t1', 1, 'k', '1024x768'],
      ] as const) {
        const screen = async (item: GeneratedItem) => {
          await toAnswer(template);
          return {
            arrangement: arrangement(),
            findings: findings(measureScreen(stageEl(), item, mode)),
            outside: all('.ni-pad__key')
              .map((k) => k.getBoundingClientRect())
              .filter((r) => r.right > window.innerWidth + 0.5 || r.left < -0.5).length,
          };
        };
        const at = `${template} seed ${seed} (${mode}) at ${viewport}`;
        const { item } = await renderCase({ template, seed, mode, viewport });
        const fresh = await screen(item);
        if (fresh.outside > 0) bad.push(`${at}: ${fresh.outside} keys off a fresh mount`);
        await renderCase({ template, seed, mode, viewport: PORTRAIT_VIEWPORT });
        if (root()?.dataset.portrait !== 'true') bad.push(`${at}: not the portrait column first`);
        await setViewport(viewport);
        await settle(template);
        const turned = await screen(item);
        if (JSON.stringify(turned) !== JSON.stringify(fresh))
          bad.push(`${at}: turned ${JSON.stringify(turned)}, fresh ${JSON.stringify(fresh)}`);
      }
      expect(bad).toEqual([]);
    });

    it('a turn into two steps opens the answer step the child was on, focus kept', {
      timeout: 120_000,
    }, async () => {
      // MDA.21.t1 in kindergarten: one column in portrait, two steps at 1280 × 800. A digit typed
      // with its key focused, a key only focused (from the keyboard, nothing typed: review round 4),
      // then the whole answer with Check focused.
      const template = 'MDA.21.t1';
      const bad: string[] = [];
      for (const control of ['key', 'focused key', 'check'] as const) {
        const { item } = await renderCase({
          template,
          seed: 1,
          mode: 'k',
          viewport: PORTRAIT_VIEWPORT,
        });
        expect(root()?.dataset.portrait, 'the portrait column first').toBe('true');
        expect(root()?.dataset.arrange, 'the portrait column first').toBe('portrait');
        const answer = String(resultOf(item));
        let sel = '.ni-btt__checkwrap button';
        if (control === 'key') {
          const d = answer.at(-1) ?? '0';
          await pressPadKey(d);
          sel = `.ni-pad__key[data-key="${d}"]`;
        } else if (control === 'focused key') {
          sel = '.ni-pad__key[data-key="3"]';
          one(sel).focus();
        } else {
          await typeAnswer(answer);
          await settle(template);
          one(sel).focus();
        }
        await settle(template);
        const want = typed();
        expect(document.activeElement?.matches(sel), `${control} focused in portrait`).toBe(true);
        await setViewport('1280x800');
        await settle(template);
        const at = `${control}, at 1280x800`;
        if (root()?.dataset.arrange !== 'steps') bad.push(`${at}: not in two steps`);
        if (root()?.dataset.step !== 'answer') bad.push(`${at}: the ${root()?.dataset.step} step`);
        if (typed() !== want) bad.push(`${at}: the answer shows ${typed()}, not ${want}`);
        if (!document.activeElement?.matches(sel))
          bad.push(`${at}: focus on ${document.activeElement?.className}`);
      }
      expect(bad).toEqual([]);
    });

    it('a turn keeps the pieces step a child went Back to, the answer kept for Next', {
      timeout: 120_000,
    }, async () => {
      // MDA.07.t1 seed 4 in kindergarten: two steps in portrait at 810 × 1080 (STEPS_ROOM; at
      // 800 × 1280 it is one screen now), at 1280 × 800 and at 960 × 600 (there with grade 1's
      // sizes, which the turn to portrait gives back). A digit typed, then Back to the pieces: the
      // turn keeps the child on the pieces (review rounds 2 and 3). And Next before the turn keeps
      // the answer step.
      const template = 'MDA.07.t1';
      const portrait = STEPS_ROOM.k;
      const bad: string[] = [];
      for (const [from, to] of [
        [portrait, '1280x800'],
        ['960x600', portrait],
        [portrait, '960x600'],
      ] as const) {
        for (const last of ['back', 'next'] as const) {
          const at = `${from} → ${to}, ${last} last`;
          const { item } = await renderCase({ template, seed: 4, mode: 'k', viewport: from });
          if (root()?.dataset.arrange !== 'steps') bad.push(`${at}: not two steps at ${from}`);
          await toAnswer(template);
          const d = String(resultOf(item)).at(-1) ?? '0';
          await pressPadKey(d);
          await settle(template);
          const want = typed();
          if (last === 'back') {
            await tap('[data-cue="back"] button');
            await settle(template);
          }
          const step = last === 'back' ? 'pieces' : 'answer';
          if (root()?.dataset.step !== step) bad.push(`${at}: the ${root()?.dataset.step} step`);
          await setViewport(to);
          await settle(template);
          if (root()?.dataset.arrange !== 'steps') bad.push(`${at}: not two steps at ${to}`);
          if (root()?.dataset.step !== step)
            bad.push(`${at}: the ${root()?.dataset.step} step after the turn`);
          await toAnswer(template);
          if (typed() !== want) bad.push(`${at}: the answer shows ${typed()}, not ${want}`);
        }
      }
      expect(bad).toEqual([]);
    });

    it('a turn after the child went back to the pieces in the column opens on the pieces', {
      timeout: 120_000,
    }, async () => {
      // MDA.21.t1 seed 1 in kindergarten, in the one column: a digit typed, then the keyboard focus
      // on a control of the pieces; and (review round 5) a piece taken, a pad key only focused, then
      // the focus on the nest's put-back button. The turn into two steps shows the pieces, the
      // put-back button in view; Next shows the digit.
      const template = 'MDA.21.t1';
      const bad: string[] = [];
      for (const path of ['typed', 'nest'] as const) {
        const { item } = await renderCase({
          template,
          seed: 1,
          mode: 'k',
          viewport: PORTRAIT_VIEWPORT,
        });
        expect(root()?.dataset.arrange, 'the portrait column first').toBe('portrait');
        let target: HTMLElement | undefined;
        if (path === 'typed') {
          await pressPadKey(String(resultOf(item)).at(-1) ?? '0');
          await settle(template);
          // A control of the pieces, focused from the keyboard.
          target = all(
            '.ni-btt__mat button, .ni-btt__mat [tabindex], .ni-btt__tray button, .ni-btt__tray [tabindex]',
          ).find(
            (el) =>
              el.tabIndex >= 0 &&
              !(el as HTMLButtonElement).disabled &&
              el.getAttribute('aria-disabled') !== 'true',
          );
        } else {
          // One piece taken into the nest: its grab item, then the nest.
          const grab = all('[data-col] [data-place-item]').find(
            (el) => el.getAttribute('aria-disabled') !== 'true',
          );
          if (!grab) throw new Error('nothing to take');
          await userEvent.click(grab);
          await tap('.ni-btt__nestpad');
          await settle(template);
          one('.ni-pad__key[data-key="3"]').focus();
          target = all('.ni-btt__nest [data-back]').find(
            (el) => !(el as HTMLButtonElement).disabled,
          );
        }
        const want = typed();
        if (!target) throw new Error(`${path}: no focusable control of the pieces`);
        target.focus();
        expect(document.activeElement, `${path}: a control of the pieces focused`).toBe(target);
        const back = target.getAttribute('data-back');
        await setViewport('1280x800');
        await settle(template);
        const at = `${path}, at 1280x800`;
        if (root()?.dataset.arrange !== 'steps') bad.push(`${at}: not in two steps`);
        if (root()?.dataset.step !== 'pieces') bad.push(`${at}: the ${root()?.dataset.step} step`);
        if (path === 'nest') {
          // The same put-back button, and the keyboard focus on it (review round 6).
          const again = all(`.ni-btt__nest [data-back="${back}"]`)[0];
          if (!again) bad.push(`${at}: no put-back button ${back}`);
          else if (document.activeElement !== again)
            bad.push(`${at}: focus not on the put-back button ${back}`);
        }
        await toAnswer(template);
        if (typed() !== want) bad.push(`${at}: the answer shows ${typed()}, not ${want}`);
      }
      expect(bad).toEqual([]);
    });

    it('a trade on portrait’s answer step stays on the answer step, the digit kept', {
      timeout: 120_000,
    }, async () => {
      // MDA.07.t1 seed 4 in portrait's two steps (STEPS_ROOM: kindergarten with the trades in
      // strips, grade 1 with the trade row), the mat live in the answer step too. The ones joined
      // (more than ten), Next, a digit, then the mat's trade (review round 4).
      const template = 'MDA.07.t1';
      for (const mode of MODES) {
        const room = STEPS_ROOM[mode];
        const at = `${mode} at ${room}`;
        const { item } = await renderCase({ template, seed: 4, mode, viewport: room });
        expect(root()?.dataset.arrange, `${at}: two steps in portrait`).toBe('steps');
        expect(root()?.dataset.portrait, `${at}: two steps in portrait`).toBe('true');
        await joinTray(template);
        await toAnswer(template);
        expect(root()?.dataset.step, at).toBe('answer');
        await pressPadKey(String(resultOf(item)).at(-1) ?? '0');
        await settle(template);
        const want = typed();
        const ones = matCounts().ones;
        expect(await tradeUp(template, 'ones'), `${at}: a trade on the answer step`).toBe(true);
        expect(matCounts().ones, `${at}: ten ones traded`).toBe(ones - 10);
        expect(root()?.dataset.step, `${at}: still the answer step`).toBe('answer');
        expect(all('.ni-pad').length, `${at}: the pad in view`).toBeGreaterThan(0);
        expect(typed(), `${at}: the digit kept`).toBe(want);
      }
    });

    it('the guide’s answer in the portrait column stays in view across a turn', {
      timeout: 120_000,
    }, async () => {
      // MDA.21.t1 seed 1 in kindergarten, as a worked example plays it: the guide types the answer
      // in the one column, then the screen turns to 1280 × 800, two steps (review round 4).
      const template = 'MDA.21.t1';
      const item = itemOfCase(template, 1);
      const demo = createDemoController({ strict: true });
      await setViewport(PORTRAIT_VIEWPORT);
      showWithDemo(item, 'k', demo);
      await settle(template);
      expect(root()?.dataset.arrange, 'the portrait column first').toBe('portrait');
      const answer = resultOf(item);
      await demo.play({ op: 'answer', args: { value: answer } });
      await settle(template);
      expect(typed(), 'the guide’s answer').toBe(String(answer));
      await setViewport('1280x800');
      await settle(template);
      expect(root()?.dataset.arrange, 'two steps at 1280x800').toBe('steps');
      expect(root()?.dataset.step, 'the answer step').toBe('answer');
      expect(typed(), 'the answer in view').toBe(String(answer));
    });

    it('a turn or a re-plan keeps the step, the focus and the work: the whole matrix', {
      timeout: 600_000,
    }, async () => {
      // Every case of a turn (or a re-plan in another room): the arrangement before and after (one
      // screen, two steps, the portrait column), the step the child is on, where the focus is (a
      // control of the pieces, of the answer, the step's Next or Back, nowhere) and the child's last
      // move (on the pieces, on the answer, Back, Next, none). After each turn: the step shown is
      // the one the last move (or focus) belongs to, the focus is on the same control wherever it
      // is still drawn, and the pieces and the typed answer are kept (review rounds 1 to 5).
      const ROOMS = [
        // [template, seed, from, to]: kindergarten.
        ['MDA.21.t1', 1, PORTRAIT_VIEWPORT, '1280x800'], // the column → two steps
        ['MDA.21.t1', 1, '1280x800', PORTRAIT_VIEWPORT], // two steps → the column
        // The column with its trade row over the columns ↔ two steps (the trades in strips).
        ['MDA.07.t1', 4, PORTRAIT_VIEWPORT, '1280x800'],
        ['MDA.07.t1', 4, '1280x800', PORTRAIT_VIEWPORT],
        ['MDA.07.t1', 4, '960x600', PORTRAIT_VIEWPORT], // grade 1's two steps → K's column
        ['MDA.07.t1', 4, STEPS_ROOM.k, '1280x800'], // portrait's two steps → two steps
        ['MDA.07.t1', 4, '960x600', STEPS_ROOM.k], // grade 1's two steps → K's two steps
        ['MDA.08.t1', 1, '1280x800', '960x600'], // one screen → two steps (a re-plan)
        ['MDA.08.t1', 1, '960x600', '1280x800'], // two steps → one screen
        ['MDA.08.t1', 1, PORTRAIT_VIEWPORT, '1280x800'], // the column → one screen
        ['MDA.08.t1', 1, '1280x800', PORTRAIT_VIEWPORT], // one screen → the column
        // Evidence round 3: K's landscape steps with the trade row and the stacked answer step.
        ['MDA.07.t1', 1, PORTRAIT_VIEWPORT, '1024x768'], // the column → the row, stacked
        ['MDA.07.t1', 1, '1024x768', PORTRAIT_VIEWPORT], // the row, stacked → the column
        ['MDA.07.t1', 1, '1024x768', '1280x800'], // the row, stacked → the strips (a re-plan)
        // #330: the pad beside the mat, where the room had taken grade 1's sizes.
        ['MDA.07.t1', 1, '1024x700', '1024x768'], // a re-plan
        ['MDA.07.t1', 4, '1024x640', PORTRAIT_VIEWPORT], // disks → the column
        ['MDA.07.t1', 4, PORTRAIT_VIEWPORT, '1024x640'], // the column → disks
        ['MDA.03.t1', 1, '1024x640', PORTRAIT_VIEWPORT], // blocks → the column
        ['MDA.03.t1', 1, PORTRAIT_VIEWPORT, '1024x640'], // the column → blocks
      ] as const;
      type Last = 'pieces' | 'answer' | 'back' | 'next' | 'none';
      // `trade`: a trade button the child can press (in the column's trade row, or a strip).
      type Focus = 'piece' | 'trade' | 'answer' | 'step' | 'nowhere';
      const isSteps = () => root()?.dataset.arrange === 'steps';
      const stepNow = () => (isSteps() ? (root()?.dataset.step ?? '') : 'both');
      /** A control's selector, to find its replacement after a turn. */
      const selectorOf = (el: Element) => {
        for (const a of ['key', 'trade', 'back', 'place-item', 'place-target', 'cue']) {
          const host = el.closest(`[data-${a}]`);
          const v = host?.getAttribute(`data-${a}`);
          if (v !== null && v !== undefined)
            return a === 'cue' ? `[data-cue="${v}"] button` : `[data-${a}="${v}"]`;
        }
        if (el.closest('.ni-btt__checkwrap')) return '.ni-btt__checkwrap button';
        return null;
      };
      const enabled = (el: HTMLElement) =>
        el.tabIndex >= 0 &&
        !(el as HTMLButtonElement).disabled &&
        el.getAttribute('aria-disabled') !== 'true';
      const pieceControl = () =>
        all(
          '.ni-btt__mat button, .ni-btt__mat [tabindex], .ni-btt__tray button, .ni-btt__tray [tabindex], .ni-btt__nest button',
        ).find(enabled);
      /** One move on the pieces: a waiting group onto its column, a take, or a trade. */
      const pieceMove = async (template: string) => {
        const pending = all('.ni-btt__tray [data-place-item]').find(enabled);
        const col = pending?.dataset.placeItem?.replace('pending-', '');
        if (pending && col) {
          await userEvent.click(pending);
          await tap(`[data-place-target="col-${col}"]`);
          await settle(template);
          return true;
        }
        const grab = all('[data-col] [data-place-item]').find(
          (el) => el.getAttribute('aria-disabled') !== 'true',
        );
        if (grab && all('.ni-btt__nestpad').length > 0) {
          await userEvent.click(grab);
          await tap('.ni-btt__nestpad');
          await settle(template);
          return true;
        }
        return (await tradeUp(template, 'ones')) || (await tradeUp(template, 'tens'));
      };
      const cue = (c: 'next' | 'back') => one(`[data-cue="${c}"] button`);
      const bad: string[] = [];
      const played: string[] = [];
      for (const [template, seed, from, to] of ROOMS) {
        for (const last of ['pieces', 'answer', 'back', 'next', 'none'] as Last[]) {
          for (const focus of ['piece', 'trade', 'answer', 'step', 'nowhere'] as Focus[]) {
            const { item } = await renderCase({ template, seed, mode: 'k', viewport: from });
            const before = isSteps() ? 'two steps' : root()?.dataset.portrait ? 'column' : 'one';
            const d = String(resultOf(item)).at(-1) ?? '0';
            // The child's moves, the last one `last`; a digit typed first wherever it can be.
            let ok = true;
            if (isSteps()) {
              if (last !== 'none') {
                await toAnswer(template);
                await pressPadKey(d);
                await settle(template);
                if (last === 'back' || last === 'pieces' || last === 'next') {
                  await userEvent.click(cue('back'));
                  await settle(template);
                }
                if (last === 'pieces') ok = await pieceMove(template);
                if (last === 'next') {
                  await userEvent.click(cue('next'));
                  await settle(template);
                }
              }
            } else {
              if (last === 'back' || last === 'next') continue; // no steps to go between
              if (last === 'answer') ok = await pieceMove(template);
              if (last !== 'none') {
                await pressPadKey(d);
                await settle(template);
              }
              if (last === 'pieces') ok = await pieceMove(template);
            }
            if (!ok) {
              bad.push(`${template} ${from}: no move on the pieces to make`);
              continue;
            }
            const on = stepNow();
            const typedBefore = on === 'pieces' ? null : typed();
            const counts = JSON.stringify(matCounts());
            // Where the focus is.
            let target: HTMLElement | undefined;
            if (focus === 'piece') target = pieceControl();
            else if (focus === 'trade') target = all('[data-trade]').find(enabled);
            else if (focus === 'answer') target = all('.ni-pad__key[data-key="3"]')[0];
            else if (focus === 'step') target = all('[data-cue] button')[0];
            if (focus !== 'nowhere' && !target) continue; // not drawn in this state
            if (target) target.focus();
            else (document.activeElement as HTMLElement | null)?.blur();
            const sel = target ? selectorOf(target) : null;
            // The step the child is on, by their last move and then their focus.
            let want: string =
              last === 'answer' || last === 'next'
                ? 'answer'
                : last === 'none'
                  ? on === 'answer'
                    ? 'answer'
                    : 'pieces'
                  : 'pieces';
            if (focus === 'answer') want = 'answer';
            if ((focus === 'piece' || focus === 'trade') && on !== 'answer') want = 'pieces';
            await setViewport(to);
            await settle(template);
            const after = isSteps() ? 'two steps' : root()?.dataset.portrait ? 'column' : 'one';
            const at = `${template} ${from} (${before}, ${on}) → ${to} (${after}); last ${last}, focus ${focus}`;
            played.push(at);
            if (isSteps() && root()?.dataset.step !== want)
              bad.push(`${at}: the ${root()?.dataset.step} step, not the ${want}`);
            // The focus: on the same control wherever it is drawn; else nowhere in the widget.
            const active = document.activeElement;
            const again = sel ? all(sel)[0] : undefined;
            if (focus === 'nowhere') {
              if (active && root()?.contains(active))
                bad.push(`${at}: focus moved to ${selectorOf(active) ?? active.className}`);
            } else if (again && active !== again) {
              bad.push(
                `${at}: focus on ${active && root()?.contains(active) ? (selectorOf(active) ?? active.className) : 'nothing'}, not ${sel}`,
              );
            } else if (!again && active && root()?.contains(active) && active !== document.body) {
              bad.push(`${at}: ${sel} gone, focus on ${selectorOf(active) ?? active.className}`);
            }
            // The work kept.
            if (JSON.stringify(matCounts()) !== counts)
              bad.push(`${at}: the mat ${JSON.stringify(matCounts())}, was ${counts}`);
            if (typedBefore !== null) {
              if (isSteps() && root()?.dataset.step === 'pieces') await toAnswer(template);
              if (typed() !== typedBefore)
                bad.push(`${at}: the answer ${typed()}, was ${typedBefore}`);
            }
          }
        }
      }
      expect(played.length, 'cases played').toBeGreaterThan(60);
      expect(bad).toEqual([]);
    });

    it('the column’s disks: 33 px or more on seeds 1 to 9 and the largest sums, one size in every stage, five a row', {
      timeout: 300_000,
    }, async () => {
      // Evidence round 1 (G02, G09, G10): the sums with the most pieces drew their disks at the
      // floor, the columns narrowed by the trade strips between them. With the trade buttons in a
      // row over the columns, MDA.07.t1 (the algorithm) and MDA.05.t1 (the pad) fit one screen at
      // 33 px or more, kindergarten's disks never smaller than grade 1's, and the same size from
      // the first screen to the answer typed.
      const bad: string[] = [];
      const disks = () =>
        all('.ni-btt__mat [data-piece]').filter((d) => d.dataset.arriving !== 'true');
      const sizes = () => [
        ...new Set(disks().map((d) => Math.round(d.getBoundingClientRect().width))),
      ];
      /** The most disks side by side in one row of a column. */
      const widest = () => {
        let most = 0;
        for (const col of all('.ni-btt__mat [data-col]')) {
          const rows = new Map<number, number>();
          for (const d of col.querySelectorAll<HTMLElement>('[data-piece]')) {
            const top = Math.round(d.getBoundingClientRect().top);
            rows.set(top, (rows.get(top) ?? 0) + 1);
          }
          for (const n of rows.values()) most = Math.max(most, n);
        }
        return most;
      };
      const cases: [string, GeneratedItem][] = [];
      for (const template of ['MDA.07.t1', 'MDA.05.t1'])
        for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9])
          cases.push([`${template} seed ${seed}`, itemOfCase(template, seed)]);
      cases.push(['MDA.07.t1 791 + 199', withSum('MDA.07.t1', 4, 791, 199)]);
      cases.push(['MDA.05.t1 897 + 89', withSum('MDA.05.t1', 4, 897, 89)]);
      cases.push(['MDA.07.t1 897 + 89', withSum('MDA.07.t1', 4, 897, 89)]);
      cases.push(['MDA.05.t1 791 + 199', withSum('MDA.05.t1', 4, 791, 199)]);
      for (const [name, item] of cases) {
        const first: Partial<Record<AgeMode, number>> = {};
        for (const mode of MODES) {
          const at = `${name} (${mode})`;
          await setViewport(PORTRAIT_VIEWPORT);
          show(item, mode);
          await settle(item.templateId);
          if (root()?.dataset.arrange !== 'portrait') {
            bad.push(`${at}: ${root()?.dataset.arrange}, not one screen`);
            continue;
          }
          const seen: number[] = [];
          const stage = async (what: string) => {
            bad.push(...portraitRules(item, mode, `${at} ${what}`));
            const s = sizes();
            if (s.length > 1) bad.push(`${at} ${what}: disks of ${s.join(', ')} px`);
            seen.push(...s);
            if (widest() > 5) bad.push(`${at} ${what}: ${widest()} disks a row`);
          };
          await stage('first');
          await joinTray(item.templateId);
          await stage('joined');
          if (widest() < 5) bad.push(`${at}: ${widest()} disks a row, not five, after the join`);
          await tradeUp(item.templateId, 'ones');
          await tradeUp(item.templateId, 'tens');
          await stage('traded');
          await typeAnswer(String(resultOf(item)).slice(0, 1));
          await settle(item.templateId);
          await stage('answer typed');
          const distinct = [...new Set(seen)];
          if (distinct.length > 1)
            bad.push(`${at}: the disks ${distinct.join(', ')} px across the stages`);
          const d = distinct[0] ?? 0;
          if (d < 33 - 0.5) bad.push(`${at}: disks ${d} px`);
          first[mode] = d;
        }
        if ((first.k ?? 0) < (first['g1-up'] ?? 0))
          bad.push(`${name}: kindergarten's disks ${first.k} px, grade 1's ${first['g1-up']} px`);
      }
      expect(bad).toEqual([]);
    });

    it('the trade row: each pair centred on the seam between the columns it trades', {
      timeout: 120_000,
    }, async () => {
      // Every trade button in the column, over the columns, its pair (split and group) centred
      // within a pixel on the seam between the two columns it trades, 12 px clear of the columns'
      // headers under it; a trade the child cannot make yet is drawn disabled.
      const bad: string[] = [];
      for (const template of ['MDA.07.t1', 'MDA.05.t1', 'MDA.08.t1']) {
        for (const mode of MODES) {
          const { item } = await renderCase({
            template,
            seed: 4,
            mode,
            viewport: PORTRAIT_VIEWPORT,
          });
          for (const what of ['first', 'joined'] as const) {
            if (what === 'joined') await joinTray(template);
            const at = `${template} (${mode}) ${what}`;
            if (root()?.dataset.arrange !== 'portrait') {
              bad.push(`${at}: ${root()?.dataset.arrange}, not one screen`);
              continue;
            }
            if (all('.ni-btt__mat[data-traderow="true"]').length !== 1) bad.push(`${at}: no row`);
            if (all('.ni-btt__strip').length > 0) bad.push(`${at}: trade strips in the column`);
            const pairs = all('.ni-btt__pair[data-between]');
            const cols = all('.ni-btt__mat [data-col]');
            if (pairs.length !== cols.length - 1)
              bad.push(`${at}: ${pairs.length} pairs for ${cols.length} columns`);
            const headTop = Math.min(...cols.map((c) => c.getBoundingClientRect().top));
            for (const p of pairs) {
              const [larger, smaller] = (p.dataset.between ?? '').split('-');
              const l = all(`.ni-btt__mat [data-col="${larger}"]`)[0]?.getBoundingClientRect();
              const s = all(`.ni-btt__mat [data-col="${smaller}"]`)[0]?.getBoundingClientRect();
              if (!l || !s) {
                bad.push(`${at}: no columns for ${p.dataset.between}`);
                continue;
              }
              const seam = (l.right + s.left) / 2;
              const r = p.getBoundingClientRect();
              const off = centreX(r) - seam;
              if (Math.abs(off) > 1)
                bad.push(`${at} ${p.dataset.between}: ${off.toFixed(1)} px off`);
              for (const b of p.querySelectorAll<HTMLElement>('.ni-btt__trade')) {
                const br = b.getBoundingClientRect();
                if (headTop - br.bottom < GAP - 0.5)
                  bad.push(
                    `${at}: ${b.dataset.trade} ${(headTop - br.bottom).toFixed(1)} px over a column`,
                  );
                // Off: flat and dashed (primitives.css), on: solid with its shadow.
                const cs = getComputedStyle(b);
                const drawnOff = cs.borderTopStyle === 'dashed' && cs.boxShadow === 'none';
                if ((b as HTMLButtonElement).disabled !== drawnOff)
                  bad.push(
                    `${at}: ${b.dataset.trade} disabled ${(b as HTMLButtonElement).disabled}, drawn ${drawnOff ? 'off' : 'on'}`,
                  );
              }
            }
            bad.push(...portraitRules(item, mode, at));
          }
        }
      }
      expect(bad).toEqual([]);
    });

    it('a trade focused in the column’s row, a pad key with a digit, the pieces step: both turns', {
      timeout: 180_000,
    }, async () => {
      // MDA.07.t1 seed 4 in kindergarten: one screen at 800 × 1280 (the trade row), two steps at
      // 1280 × 800 (the trades in strips). Each way and back again: a trade focused (the restore
      // names the same trade, on the pieces step); a digit typed with its pad key focused (the
      // answer step, the digit kept); the pieces step with nothing focused (the pieces step). The
      // mat, the digits and what the child sent are the same after every turn, and a turn is no
      // move of the child's: nothing is sent and no trade is made.
      const template = 'MDA.07.t1';
      const bad: string[] = [];
      for (const [from, to] of [
        [PORTRAIT_VIEWPORT, '1280x800'],
        ['1280x800', PORTRAIT_VIEWPORT],
      ] as const) {
        for (const state of ['trade', 'key', 'pieces'] as const) {
          const { item } = await renderCase({ template, seed: 4, mode: 'k', viewport: from });
          const d = String(resultOf(item)).at(-1) ?? '0';
          await joinTray(template);
          let sel: string | null = null;
          if (state === 'key') {
            await toAnswer(template);
            await pressPadKey(d);
            await settle(template);
            sel = `.ni-pad__key[data-key="${d}"]`;
            one(sel).focus();
          } else if (state === 'trade') {
            sel = '[data-trade="trade-ones-tens"]';
            const b = one(sel) as HTMLButtonElement;
            if (b.disabled) {
              bad.push(`${from} ${state}: the ones' trade is off after the join`);
              continue;
            }
            b.focus();
          } else {
            (document.activeElement as HTMLElement | null)?.blur();
          }
          const want = state === 'key' ? 'answer' : 'pieces';
          const counts = JSON.stringify(matCounts());
          const answer = state === 'key' ? typed() : null;
          const sent = fitState.responses.length;
          for (const viewport of [to, from]) {
            await setViewport(viewport);
            await settle(template);
            const at = `${from} → ${to}, ${state}, at ${viewport}`;
            const steps = root()?.dataset.arrange === 'steps';
            if (viewport === PORTRAIT_VIEWPORT && root()?.dataset.arrange !== 'portrait')
              bad.push(`${at}: ${root()?.dataset.arrange}, not the column`);
            if (viewport === PORTRAIT_VIEWPORT && all('.ni-btt__pair').length === 0)
              bad.push(`${at}: no trade row`);
            if (viewport === '1280x800' && !steps) bad.push(`${at}: not two steps`);
            if (steps && root()?.dataset.step !== want)
              bad.push(`${at}: the ${root()?.dataset.step} step, not the ${want}`);
            const active = document.activeElement;
            if (sel && active !== all(sel)[0])
              bad.push(`${at}: focus on ${active?.className ?? 'nothing'}, not ${sel}`);
            if (!sel && active && root()?.contains(active))
              bad.push(`${at}: focus moved to ${active.className}`);
            if (JSON.stringify(matCounts()) !== counts)
              bad.push(`${at}: the mat ${JSON.stringify(matCounts())}, was ${counts}`);
            if (fitState.responses.length !== sent) bad.push(`${at}: an answer sent`);
            if (answer !== null && typed() !== answer)
              bad.push(`${at}: the answer ${typed()}, was ${answer}`);
          }
        }
      }
      expect(bad).toEqual([]);
    });

    it('a press of Check the focus never followed, and the guide’s invite, count across a turn', {
      timeout: 120_000,
    }, async () => {
      // MDA.08.t1 seed 1 in kindergarten, one screen at 1280 × 800, two steps at 960 × 600 (review
      // round 7's adversarial read). WebKit focuses no button a tap presses: a digit typed, a trade,
      // then Check pressed with the focus left on the page; the re-plan opens on the answer, the
      // child's last move. And the guide's invite of the answer, before any move of the child's,
      // on one screen: the re-plan shows the step it invited, as two steps then would have. And
      // (review round 7) Enter on a blank answer, the focus on the page: Check is off, nothing is
      // sent, and that is no move: the re-plan opens on the pieces.
      const template = 'MDA.08.t1';
      const bad: string[] = [];
      await renderCase({ template, seed: 1, mode: 'k', viewport: '1280x800' });
      expect(root()?.dataset.arrange, 'one screen at 1280x800').not.toBe('steps');
      (document.activeElement as HTMLElement | null)?.blur();
      const off = one('.ni-btt__checkwrap .ni-btn') as HTMLButtonElement;
      expect(
        off.disabled || off.getAttribute('aria-disabled') === 'true',
        'Check off on a blank answer',
      ).toBe(true);
      const sentBefore = fitState.responses.length;
      await userEvent.keyboard('{Enter}');
      await settle(template);
      expect(fitState.responses.length, 'Enter on a blank answer sends nothing').toBe(sentBefore);
      await setViewport('960x600');
      await settle(template);
      if (root()?.dataset.arrange !== 'steps') bad.push('blank Enter: not two steps at 960x600');
      else if (root()?.dataset.step !== 'pieces')
        bad.push(`blank Enter: the ${root()?.dataset.step} step, not the pieces`);

      await setViewport('1280x800');
      const { item } = await renderCase({ template, seed: 1, mode: 'k', viewport: '1280x800' });
      expect(root()?.dataset.arrange, 'one screen at 1280x800').not.toBe('steps');
      await pressPadKey(String(resultOf(item)).at(-1) ?? '0');
      await settle(template);
      // A move on the pieces: a waiting group onto its column, else a trade.
      const pending = all('.ni-btt__tray [data-place-item]').find(
        (el) => el.getAttribute('aria-disabled') !== 'true',
      );
      const col = pending?.dataset.placeItem?.replace('pending-', '');
      if (pending && col) {
        await userEvent.click(pending);
        await tap(`[data-place-target="col-${col}"]`);
        await settle(template);
      } else {
        const traded = (await tradeUp(template, 'ones')) || (await tradeUp(template, 'tens'));
        expect(traded, 'a move on the pieces').toBe(true);
      }
      (document.activeElement as HTMLElement | null)?.blur();
      const check = one('.ni-btt__checkwrap .ni-btn');
      const sent = fitState.responses.length;
      check.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      await settle(template);
      expect(fitState.responses.length, 'Check sent the answer').toBe(sent + 1);
      expect(document.activeElement, 'the focus left on the page').toBe(document.body);
      await setViewport('960x600');
      await settle(template);
      if (root()?.dataset.arrange !== 'steps') bad.push('check: not two steps at 960x600');
      else if (root()?.dataset.step !== 'answer')
        bad.push(`check: the ${root()?.dataset.step} step after Check, not the answer`);

      const demo = createDemoController({ strict: true });
      await setViewport('1280x800');
      showWithDemo(itemOfCase(template, 1), 'k', demo);
      await settle(template);
      expect(root()?.dataset.arrange, 'one screen at 1280x800').not.toBe('steps');
      demo.invite({ op: 'answer' });
      await settle(template);
      await setViewport('960x600');
      await settle(template);
      if (root()?.dataset.arrange !== 'steps') bad.push('invite: not two steps at 960x600');
      else if (root()?.dataset.step !== 'answer')
        bad.push(`invite: the ${root()?.dataset.step} step after the invite, not the answer`);
      expect(bad).toEqual([]);
    });

    it('a control a turn took away is not focused again on a later turn', {
      timeout: 120_000,
    }, async () => {
      // MDA.21.t1 seed 1 in kindergarten: Next focused in two steps at 1280 × 800; the turn into the
      // one column has no Next, so the focus is lost and its record dropped (focusRestore.ts). Then,
      // on the same mount, one of the child's moves and a turn back (review rounds 6 and 7): the focus
      // put outside the widget and then nowhere; no move at all; the focus on a pad key in the column.
      // Only the turn that took a control away may give it the focus back: Next never gets it here,
      // and the step shown is the one the child's moves name (a restore is no move). The document
      // listener the record adds is gone once it resolves, and after the widget unmounts.
      const template = 'MDA.21.t1';
      const bad: string[] = [];
      let listeners = 0;
      let added = 0;
      const add = document.addEventListener.bind(document);
      const remove = document.removeEventListener.bind(document);
      const counted = (type: string, options: unknown) => type === 'focusin' && options === true;
      document.addEventListener = ((type: string, fn: EventListener, options?: unknown) => {
        if (counted(type, options)) {
          listeners += 1;
          added += 1;
        }
        add(type, fn, options as boolean);
      }) as typeof document.addEventListener;
      document.removeEventListener = ((type: string, fn: EventListener, options?: unknown) => {
        if (counted(type, options)) listeners -= 1;
        remove(type, fn, options as boolean);
      }) as typeof document.removeEventListener;
      try {
        for (const path of ['moved away', 'still', 'inside'] as const) {
          await renderCase({ template, seed: 1, mode: 'k', viewport: '1280x800' });
          const start = listeners;
          const addedBefore = added;
          expect(root()?.dataset.arrange, 'two steps at 1280x800').toBe('steps');
          const next = one('[data-cue="next"] button');
          next.focus();
          expect(document.activeElement, 'Next focused').toBe(next);
          await setViewport(PORTRAIT_VIEWPORT);
          await settle(template);
          expect(root()?.dataset.arrange, 'the portrait column').toBe('portrait');
          expect(all('[data-cue="next"] button').length, 'no Next in the column').toBe(0);
          if (added === addedBefore) bad.push(`${path}: the turn opened no record`);
          if (listeners !== start)
            bad.push(`${path}: ${listeners - start} listener(s) after the turn`);
          if (path === 'moved away') {
            const outside = document.createElement('button');
            outside.textContent = 'outside';
            document.body.append(outside);
            outside.focus();
            expect(document.activeElement, 'a control outside focused').toBe(outside);
            outside.blur();
            outside.remove();
          } else if (path === 'inside') {
            one('.ni-pad__key[data-key="3"]').focus();
          }
          await setViewport('1280x800');
          await settle(template);
          const active = document.activeElement;
          const cue = active?.closest('[data-cue]')?.getAttribute('data-cue');
          if (cue) bad.push(`${path}: focus given to ${cue}`);
          else if (path !== 'inside' && active && root()?.contains(active))
            bad.push(`${path}: focus given to ${active.className}`);
          else if (
            path === 'inside' &&
            active?.closest('.ni-pad__key')?.getAttribute('data-key') !== '3'
          )
            bad.push(`${path}: focus on ${active?.className ?? 'nothing'}, not the key it was on`);
          const want = path === 'inside' ? 'answer' : 'pieces';
          if (root()?.dataset.step !== want)
            bad.push(`${path}: the ${root()?.dataset.step} step, not the ${want}`);
          if (listeners !== start)
            bad.push(`${path}: ${listeners - start} listener(s) after the turns`);
          harnessRoot.render(<></>);
          await frame();
          if (listeners !== start)
            bad.push(`${path}: ${listeners - start} listener(s) after unmount`);
        }
      } finally {
        document.addEventListener = add;
        document.removeEventListener = remove;
      }
      expect(bad).toEqual([]);
    });

    it('a regroup’s disks in portrait: 26 px at least, each value 12 px at least', {
      timeout: 120_000,
    }, async () => {
      const bad: string[] = [];
      for (const template of PAD_TRADES) {
        for (const mode of MODES) {
          await renderCase({ template, seed: 1, mode, viewport: PORTRAIT_VIEWPORT });
          const disks = all('.ni-btt__mat [data-piece]');
          if (disks.length === 0) bad.push(`${template} (${mode}): no disks`);
          for (const d of disks) {
            const w = d.getBoundingClientRect().width;
            const font = Number.parseFloat(getComputedStyle(d).fontSize);
            if (w < DISK_FLOOR - 0.5 || font < LABEL_FLOOR)
              bad.push(`${template} (${mode}) ${d.dataset.piece}: ${w.toFixed(1)} px, ${font} px`);
          }
        }
      }
      expect(bad).toEqual([]);
    });

    it('report only: 600 × 960 and 768 × 1024, below the supported portrait width', {
      timeout: 120_000,
    }, async () => {
      // Measured, not asserted: what a smaller portrait screen draws (the issue's evidence).
      for (const viewport of ['600x960', '768x1024']) {
        for (const [template, seed] of [
          ['MDA.08.t1', 1],
          ['MDA.07.t1', 4],
          ['PV.04.t2', 1],
        ] as const) {
          for (const mode of MODES) {
            const { item, m } = await renderCase({ template, seed, mode, viewport });
            emitMeasurement({ template, seed, mode, viewport }, m, 'report only');
            expect(item.templateId).toBe(template);
          }
        }
      }
    });
  },
);

/** `item` on the play screen as a worked example shows it: the guide plays it through `demo`. */
function showWithDemo(item: GeneratedItem, ageMode: AgeMode, demo: WidgetDemo) {
  fitState.shown += 1;
  harnessRoot.render(
    <UiProvider
      ageMode={ageMode}
      reducedMotion
      narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
    >
      <PlayItemScreen
        item={{ templateId: item.templateId, widget: item.widget, prompt: item.prompt }}
        lesson={{ onReplay: () => {}, onSkip: null }}
        tier={item.tier}
        itemKey={fitState.shown}
        phase="lesson"
        cue={null}
        line={{ say: item.prompt.narration, vars: item.prompt.vars }}
        demo={demo}
        progress={{ done: 0, total: 5 }}
        onLeave={() => {}}
        onNext={() => {}}
        onResponse={() => {}}
        onInteract={() => {}}
      />
    </UiProvider>,
  );
}

/** A case's item (the harness's own generator: seed and template, no difficulty target). */
/** The smallest disc drawn on the mat or the read-only mat, px (its unit). */
const discUnit = () =>
  Math.min(
    ...all('.ni-btt__mat [data-piece], .ni-btt__readmat [data-piece]').map(
      (p) => p.getBoundingClientRect().width,
    ),
  );

/**
 * Kindergarten's stacked answer step (#263, evidence round 3), read on the answer step:
 * - the read-only discs at the pieces step's unit (`pieceUnit`), above the 26 px floor;
 * - the 4 × 3 pad, every key, Back and "check" 80 px;
 * - the card (Back under it), the keys and "check" one group centred in the stage within 8 px, as
 *   is the read-only mat over it, the group 12 px or more under the mat;
 * - the card, the keys and "check" 12 px apart, "check" level with the pad's bottom row, Back
 *   level with the card group's bottom.
 */
function stackedFindings(at: string, pieceUnit: number): string[] {
  const bad: string[] = [];
  const stage = stageEl();
  const read = discUnit();
  if (Math.abs(read - pieceUnit) > 0.5)
    bad.push(
      `${at}: read-only discs ${read.toFixed(1)} px, the pieces step's ${pieceUnit.toFixed(1)}`,
    );
  if (read <= DISK_FLOOR + 0.5)
    bad.push(`${at}: read-only discs ${read.toFixed(1)} px, at the floor`);
  if (all('.ni-pad')[0]?.dataset.shape !== '4x3') bad.push(`${at}: the pad is not 4 × 3`);
  const middle = stage ? centreX(stage.getBoundingClientRect()) : 0;
  const card = one('.ni-btt__scard').getBoundingClientRect();
  const keys = union(all('.ni-pad__key'));
  const back = one('[data-cue="back"] button').getBoundingClientRect();
  const check = one('.ni-btt__checkwrap button').getBoundingClientRect();
  const mat = one('.ni-btt__readmat').getBoundingClientRect();
  const group = union([
    one('.ni-btt__scard'),
    ...all('.ni-pad__key'),
    one('.ni-btt__checkwrap button'),
  ]);
  for (const [name, r] of [
    ['the group', group],
    ['the read-only mat', mat],
  ] as const) {
    if (Math.abs(centreX(r) - middle) > CENTRE)
      bad.push(`${at}: ${name} ${(centreX(r) - middle).toFixed(1)} px off the stage's centre`);
  }
  for (const [name, r] of [
    ['Back', back],
    ['check', check],
    ...all('.ni-pad__key').map((k) => [`key ${k.dataset.key}`, k.getBoundingClientRect()] as const),
  ] as const) {
    if (Math.min(r.width, r.height) < 80 - 0.5)
      bad.push(`${at}: ${name} ${r.width.toFixed(1)} × ${r.height.toFixed(1)} px`);
  }
  if (keys.left - card.right < GAP - 0.5 || check.left - keys.right < GAP - 0.5)
    bad.push(`${at}: the card, the keys and check closer than 12 px`);
  if (group.top - mat.bottom < GAP - 0.5) bad.push(`${at}: the group closer than 12 px to the mat`);
  if (Math.abs(check.bottom - keys.bottom) > 6)
    bad.push(`${at}: check ${(check.bottom - keys.bottom).toFixed(1)} px off the pad's bottom row`);
  // A button's ledge (its drawn edge, `margin-bottom: var(--ledge)`) is part of what the eye sees.
  const ledge = Number.parseFloat(
    getComputedStyle(one('[data-cue="back"] button')).marginBottom || '0',
  );
  if (back.top < card.top || Math.abs(back.bottom + ledge - card.bottom) > 1)
    bad.push(
      `${at}: Back ${(back.bottom + ledge - card.bottom).toFixed(1)} px off the card group's bottom`,
    );
  return bad;
}

/**
 * Whether the focus ring's band (outline-offset 4 px, 4 px wide) is `color` on the left and on the
 * right of `r`, read from a screenshot of the page: at five heights down the middle half of each
 * side, some pixel of the band within 40 of the ring's colour in every channel.
 */
async function inkAt(base64: string, r: DOMRect, color: string) {
  const img = new Image();
  img.src = `data:image/png;base64,${base64}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  g.drawImage(img, 0, 0);
  const scale = img.naturalWidth / window.innerWidth;
  const want = (color.match(/\d+/g) ?? []).slice(0, 3).map(Number);
  const off: string[] = [];
  // The test page may be drawn scaled (the runner fits it in its window), so the band's pixels
  // are read across it, 3 to 9 px off the button, and the one nearest the ring's colour counts.
  const near = (p: Uint8ClampedArray) => Math.max(...want.map((w, k) => Math.abs((p[k] ?? 0) - w)));
  const side = (from: number, to: number, name: string) => {
    let ok = true;
    for (let i = 0; i < 5; i++) {
      const y = Math.round((r.top + r.height * (0.25 + i / 8)) * scale);
      const x0 = Math.floor(from * scale);
      const x1 = Math.ceil(to * scale);
      const row = g.getImageData(x0, y, x1 - x0 + 1, 1).data;
      let best = 255;
      for (let x = 0; x <= x1 - x0; x++)
        best = Math.min(best, near(row.subarray(4 * x, 4 * x + 3)));
      if (best > 40) {
        ok = false;
        off.push(`${name} ${Math.round(y / scale - r.top)}: nearest ${best} off`);
      }
    }
    return ok;
  };
  const left = side(r.left - 9, r.left - 3, 'left');
  const right = side(r.right + 3, r.right + 9, 'right');
  return { left, right, say: `want ${color}; ${off.slice(0, 3).join('; ')}` };
}

function itemOfCase(template: string, seed: number): GeneratedItem {
  return engine.generateItem(content.store.graph.templates[template] as ItemTemplate, seed);
}

/** The templates whose trade buttons stand beside a column's drop pad (disk regroups). */
const PAD_TRADES = [
  'PV.04.t2',
  'PV.14.t2',
  'PV.15.t3',
  'PV.16.t2',
  'PV.16.t3',
  'PV.21.t1',
  'PV.24.t2',
] as const;

describe('base-ten-trade layout fit at 960x600, 1024x768, 1280x800 and 800x1280, the trade buttons 12 px from the drop pads and kindergarten at 80 px (#263)', () => {
  it('every trade button and Check keep 12 px from the drop pads, in both age modes', {
    timeout: 300_000,
  }, async () => {
    const close: string[] = [];
    let least = Number.POSITIVE_INFINITY;
    for (const viewport of ['960x600', '1024x768', '1280x800', PORTRAIT_VIEWPORT]) {
      for (const template of PAD_TRADES) {
        for (const seed of SEEDS) {
          for (const mode of MODES) {
            await renderCase({ template, seed, mode, viewport });
            const pads = all('.ni-btt__pad').map((p) => p.getBoundingClientRect());
            for (const b of all('.ni-btt__trade, .ni-btt__checkwrap button')) {
              const r = b.getBoundingClientRect();
              for (const p of pads) {
                const gap = Math.max(
                  p.left - r.right,
                  r.left - p.right,
                  p.top - r.bottom,
                  r.top - p.bottom,
                );
                least = Math.min(least, gap);
                if (gap < GAP - 0.5)
                  close.push(`${template} seed ${seed} ${mode} ${viewport}: ${gap.toFixed(1)} px`);
              }
            }
          }
        }
      }
    }
    expect(close).toEqual([]);
    expect(least).toBeGreaterThanOrEqual(GAP - 0.5);
  });

  it('kindergarten at 1024 × 768: the answer step’s pad six keys over five, or the stacked step, every part 80 px, centred', {
    timeout: 300_000,
  }, async () => {
    // Evidence round 1 (S12): the pad stood from the left, "check" and Back over it. Now the keys
    // and the pair of Back (on the pad's left) and "check" (on its right) are centred in the stage
    // within 8 px, the buttons level with the pad's bottom row, 12 px from it.
    // Evidence round 3 (#263, round 2's S11 and S12): three columns of disks there take the stacked
    // answer step instead (layout.ts chooseStepsLayout), which draws their discs larger. Each item's
    // layout at seed 1 is fixed here; another seed (VITE_FIT_SEEDS) is checked by the layout it
    // draws.
    const STACKED: Record<string, boolean> = {
      'MDA.03.t1': false,
      'MDA.07.t1': true,
      'MDA.18.t2': true,
      'MDA.21.t1': true,
      'MDA.08.t1': false,
    };
    const bad: string[] = [];
    let answered = 0;
    for (const template of ['MDA.03.t1', 'MDA.07.t1', 'MDA.18.t2', 'MDA.21.t1', 'MDA.08.t1']) {
      for (const seed of SEEDS) {
        const { m } = await renderCase({ template, seed, mode: 'k', viewport: '1024x768' });
        const at = `${template} seed ${seed}`;
        if (root()?.dataset.age) bad.push(`${at}: grade 1's sizes`);
        bad.push(...findings(m).map((f) => `${at} first: ${f}`));
        if (all('[data-cue="next"] button').length === 0) continue;
        const stacks = seed === 1 ? STACKED[template] : root()?.dataset.stack === 'true';
        if ((root()?.dataset.stack === 'true') !== stacks)
          bad.push(`${at}: ${stacks ? 'not stacked' : 'stacked, not the 6 × 2 pad'}`);
        const pieceUnit = discUnit();
        await toAnswer(template);
        answered += 1;
        const stage = stageEl();
        const item = itemOfCase(template, seed);
        bad.push(...findings(measureScreen(stage, item, 'k')).map((f) => `${at} answer: ${f}`));
        if (stacks) {
          bad.push(...stackedFindings(at, pieceUnit));
          continue;
        }
        if (all('.ni-pad')[0]?.dataset.shape !== 'rows') bad.push(`${at}: the pad is not 6 × 2`);
        const middle = stage ? centreX(stage.getBoundingClientRect()) : 0;
        const keys = union(all('.ni-pad__key'));
        const back = one('[data-cue="back"] button').getBoundingClientRect();
        const check = one('.ni-btt__checkwrap button').getBoundingClientRect();
        const pair = union([one('[data-cue="back"] button'), one('.ni-btt__checkwrap button')]);
        if (Math.abs(centreX(keys) - middle) > CENTRE)
          bad.push(
            `${at}: the keys ${(centreX(keys) - middle).toFixed(1)} px off the stage's centre`,
          );
        if (Math.abs(centreX(pair) - middle) > CENTRE)
          bad.push(`${at}: Back and check ${(centreX(pair) - middle).toFixed(1)} px off centre`);
        if (keys.left - back.right < GAP - 0.5 || check.left - keys.right < GAP - 0.5)
          bad.push(`${at}: Back or check closer than 12 px to the keys`);
        const lastRow = Math.max(
          ...all('.ni-pad__key').map((k) => k.getBoundingClientRect().bottom),
        );
        for (const [name, b] of [
          ['Back', back],
          ['check', check],
        ] as const) {
          if (Math.abs(b.bottom - lastRow) > 6)
            bad.push(
              `${at}: ${name} ${(b.bottom - lastRow).toFixed(1)} px off the pad's bottom row`,
            );
        }
      }
    }
    expect(answered, 'answer steps played').toBeGreaterThanOrEqual(5);
    expect(bad).toEqual([]);
  });
  it('kindergarten’s stacked answer step: the read-only mat over one centred group, every part 80 px', {
    timeout: 300_000,
  }, async () => {
    // Evidence round 2 (S11, S12): at 1024 × 768 the algorithm beside the read-only mat held the
    // discs at 26 px. Three columns of disks now take the trade row and the stacked answer step
    // where that draws them larger (layout.ts chooseStepsLayout): the mat across the top, then the
    // algorithm with Back under it, the 4 × 3 pad and "check", one group centred in the stage within
    // 8 px, 12 px apart, "check" level with the pad's bottom row, nothing outside, nothing scrolled.
    const bad: string[] = [];
    let stacked = 0;
    for (const [template, viewport, least] of [
      ['MDA.07.t1', '1024x768', 34],
      ['MDA.21.t1', '1024x768', 34],
      ['MDA.07.t1', '1112x820', 44],
    ] as const) {
      const { m } = await renderCase({ template, seed: 1, mode: 'k', viewport });
      const at = `${template} ${viewport}`;
      bad.push(...findings(m).map((f) => `${at} first: ${f}`));
      if (root()?.dataset.age) bad.push(`${at}: grade 1's sizes`);
      if (root()?.dataset.stack !== 'true') {
        bad.push(`${at}: not stacked`);
        continue;
      }
      const pieceUnit = discUnit();
      if (pieceUnit < least - 0.5)
        bad.push(`${at}: discs ${pieceUnit.toFixed(1)} px, not ${least}`);
      await toAnswer(template);
      stacked += 1;
      bad.push(
        ...findings(measureScreen(stageEl(), itemOfCase(template, 1), 'k')).map(
          (f) => `${at} answer: ${f}`,
        ),
      );
      bad.push(...stackedFindings(at, pieceUnit));
    }
    expect(stacked, 'stacked answer steps played').toBe(3);
    expect(bad).toEqual([]);
  });

  it('the stacked answer step takes the focus from Next and gives it to the mat on Back, as the other answer steps do', {
    timeout: 300_000,
  }, async () => {
    // Review round 14: the focus Next hands to the answer looked for it in the step sides only, so
    // on the stacked step Enter on Next left the focus on the page. The algorithm's active result
    // box, or the problem card's `=` box, takes it on every answer step; Back gives it to the mat.
    // MDA.03.t1 (six keys over five) is the answer step the stacked one is held to.
    const bad: string[] = [];
    for (const [template, stacked, work] of [
      ['MDA.07.t1', true, true],
      ['MDA.05.t1', true, false],
      ['MDA.03.t1', false, false],
    ] as const) {
      await renderCase({ template, seed: 1, mode: 'k', viewport: '1024x768' });
      const at = `${template} 1024x768`;
      if ((root()?.dataset.stack === 'true') !== stacked)
        bad.push(`${at}: stacked ${root()?.dataset.stack ?? 'no'}, expected ${stacked}`);
      await userEvent.keyboard('{Tab}');
      one('[data-cue="next"] button').focus();
      await userEvent.keyboard('{Enter}');
      await settle(template);
      if (root()?.dataset.step !== 'answer')
        bad.push(`${at}: Enter on Next did not open the answer`);
      const want = work ? '.ni-btt__box[aria-current="true"]' : '.ni-btt__answer';
      const active = document.activeElement;
      if (!(active instanceof HTMLElement) || !active.matches(want))
        bad.push(
          `${at}: Next gave the focus to ${active?.className || active?.tagName}, not ${want}`,
        );
      one('[data-cue="back"] button').focus();
      await userEvent.keyboard('{Enter}');
      await settle(template);
      if (root()?.dataset.step !== 'pieces')
        bad.push(`${at}: Enter on Back did not open the pieces`);
      const back = document.activeElement;
      if (!(back instanceof HTMLElement) || !back.matches('.ni-btt__mat'))
        bad.push(`${at}: Back gave the focus to ${back?.className || back?.tagName}, not the mat`);
    }
    expect(bad).toEqual([]);
  });

  it('grade 1’s sizes, taken where kindergarten’s fit nothing, are planned again when the room grows and when it shrinks back, the child’s progress kept', {
    timeout: 300_000,
  }, async () => {
    // The kit's rule (useSmallestRoom): a room that shrinks gets the arrangement that fits it, a
    // room that grows keeps its arrangement and the sizes follow the room. Grade 1's sizes are the
    // exception on growth: 64 px to 80 px is no re-size (review round 14: they stayed when 1024 ×
    // 700, which took them before #330, grew to 1024 × 768, where kindergarten's 80 px fit).
    // 960 × 600 still takes them (06 §4's exception). Each room is played with progress (a
    // group joined; on the answer step a digit typed and a pad key focused), grown, then shrunk
    // back: in each room the age's sizes, the arrangement and the unit are those of a mount there,
    // the pieces, the step, the digits and the focused key are kept, and nothing is outside or
    // scrolled.
    const bad: string[] = [];
    const look = () =>
      `${root()?.dataset.age ?? 'k'} ${root()?.dataset.arrange}${root()?.dataset.stack ? ' stack' : ''} unit ${discOrUnit()}`;
    const discOrUnit = () =>
      root()?.querySelector<HTMLElement>('[style*="--u"]')?.style.getPropertyValue('--u') ?? '?';
    const pieces = () =>
      ['hundreds', 'tens', 'ones']
        .map((c) => `${c} ${all(`[data-piece^="${c}-"], [data-piece^="read-${c}-"]`).length}`)
        .join(', ');
    const fresh = async (template: string, viewport: string) => {
      await renderCase({ template, seed: 1, mode: 'k', viewport: viewport as never });
      return look();
    };
    for (const [template, small, large, answer] of [
      ['MDA.07.t1', '960x600', '1024x768', true],
      ['MDA.03.t1', '960x600', '1024x768', false],
      ['MDA.08.t1', '960x600', '1024x768', false],
    ] as const) {
      const atLarge = await fresh(template, large);
      const atSmall = await fresh(template, small);
      const at = `${template} ${small} → ${large} → ${small}`;
      if (!atSmall.startsWith('g1-up'))
        bad.push(`${at}: a mount at ${small} is ${atSmall}, not grade 1's sizes`);
      if (atLarge.startsWith('g1-up')) bad.push(`${at}: a mount at ${large} is ${atLarge}`);
      // Progress: a waiting group joined; with `answer`, Next, a digit typed and a key focused.
      const pending = all('.ni-btt__tray [data-place-item]').find(
        (el) => el.getAttribute('aria-disabled') !== 'true',
      );
      const col = pending?.dataset.placeItem?.replace('pending-', '');
      if (pending && col) {
        await userEvent.click(pending);
        await tap(`[data-place-target="col-${col}"]`);
        await settle(template);
      } else bad.push(`${at}: no waiting group to join`);
      let focusKey: string | null = null;
      if (answer) {
        await toAnswer(template);
        await pressPadKey('7');
        await settle(template);
        await userEvent.keyboard('{Tab}');
        one('.ni-pad__key[data-key="4"]').focus();
        focusKey = '4';
      }
      const kept = { step: root()?.dataset.step, typed: typed(), pieces: pieces() };
      for (const [to, want] of [
        [large, atLarge],
        [small, atSmall],
      ] as const) {
        await setViewport(to as never);
        await settle(template);
        for (let i = 0; i < 6; i += 1) await frame();
        await settle(template);
        const now = look();
        if (now !== want) bad.push(`${at}, at ${to}: ${now}, a fresh mount ${want}`);
        if (root()?.dataset.step !== kept.step)
          bad.push(`${at}, at ${to}: the ${root()?.dataset.step} step, was ${kept.step}`);
        if (typed() !== kept.typed)
          bad.push(`${at}, at ${to}: typed "${typed()}", was "${kept.typed}"`);
        if (pieces() !== kept.pieces)
          bad.push(`${at}, at ${to}: pieces ${pieces()}, were ${kept.pieces}`);
        bad.push(...misfits(stageEl() as HTMLElement).map((f) => `${at}, at ${to}: ${f}`));
        if (focusKey !== null) {
          const f = document.activeElement as HTMLElement | null;
          if (f?.closest<HTMLElement>('.ni-pad__key')?.dataset.key !== focusKey)
            bad.push(
              `${at}, at ${to}: the focus on ${f?.className || f?.tagName}, not key ${focusKey}`,
            );
        }
        if (to === large && !now.startsWith('g1-up')) {
          // Kindergarten's 80 px parts, and for the algorithm the stacked answer step.
          bad.push(
            ...findings(measureScreen(stageEl(), itemOfCase(template, 1), 'k')).map(
              (f) => `${at}, at ${to}: ${f}`,
            ),
          );
          if (answer && root()?.dataset.stack !== 'true') bad.push(`${at}, at ${to}: not stacked`);
        }
        if (to === small && root()?.dataset.age !== 'g1-up')
          bad.push(`${at}, back at ${to}: not grade 1's sizes`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('a kindergarten room that grows keeps its arrangement and re-sizes it, the child’s progress kept', {
    timeout: 300_000,
  }, async () => {
    // Review round 15: the kit's rule (useSmallestRoom) holds within kindergarten's sizes. A room
    // that grows moves nothing: the arrangement stays the one the child was playing in, even where
    // a mount in the larger room would choose another (MDA.08.t1 one screen, MDA.03.t1 the side
    // panel, MDA.07.t1 the steps without the stack, at 1280 × 800), and the sizes follow the room.
    // Played on the answer step with a digit typed and a pad key focused, grown 1024 × 768 to
    // 1280 × 800: the same arrangement, pieces no smaller, kindergarten's 80 px parts, nothing
    // outside, no scroll, the digit and the focus kept.
    const bad: string[] = [];
    const arrangement = () =>
      `${root()?.dataset.age ?? 'k'} ${root()?.dataset.arrange} ${root()?.dataset.step}${root()?.dataset.stack ? ' stack' : ''}`;
    const unit = () =>
      Number.parseFloat(
        root()?.querySelector<HTMLElement>('[style*="--u"]')?.style.getPropertyValue('--u') ??
          'NaN',
      );
    for (const template of ['MDA.08.t1', 'MDA.03.t1', 'MDA.07.t1']) {
      await renderCase({ template, seed: 1, mode: 'k', viewport: '1024x768' });
      const at = `${template} 1024x768 → 1280x800`;
      if (root()?.dataset.arrange !== 'steps') {
        bad.push(`${at}: ${arrangement()}, not two steps at 1024 × 768`);
        continue;
      }
      await toAnswer(template);
      await pressPadKey('7');
      await settle(template);
      await userEvent.keyboard('{Tab}');
      one('.ni-pad__key[data-key="4"]').focus();
      const before = { arrangement: arrangement(), unit: unit(), typed: typed() };
      await setViewport('1280x800');
      await settle(template);
      for (let i = 0; i < 6; i += 1) await frame();
      await settle(template);
      if (arrangement() !== before.arrangement)
        bad.push(`${at}: ${arrangement()}, was ${before.arrangement}`);
      if (!(unit() >= before.unit)) bad.push(`${at}: pieces ${unit()} px, were ${before.unit} px`);
      if (typed() !== before.typed) bad.push(`${at}: typed "${typed()}", was "${before.typed}"`);
      const f = document.activeElement as HTMLElement | null;
      if (f?.closest<HTMLElement>('.ni-pad__key')?.dataset.key !== '4')
        bad.push(`${at}: the focus on ${f?.className || f?.tagName}, not key 4`);
      bad.push(...misfits(stageEl() as HTMLElement).map((m) => `${at}: ${m}`));
      bad.push(
        ...findings(measureScreen(stageEl(), itemOfCase(template, 1), 'k')).map(
          (m) => `${at}: ${m}`,
        ),
      );
    }
    expect(bad).toEqual([]);
  });

  it('kindergarten at 1024 × 700, the algorithm: its own 80 px with the pad beside the mat, the discs over the floor', {
    timeout: 120_000,
  }, async () => {
    // Evidence round 3 (#263): neither the row nor the stacked step lifts 176 + 86's discs off the
    // 26 px floor there, so the room took grade 1's sizes: 31 px discs, 64 px controls. With the
    // pad beside the mat (#330) the algorithm stands under the read-only mat, and the discs keep
    // their size at kindergarten's 80 px.
    for (const target of [undefined, 99] as const) {
      const base = itemOf({ template: 'MDA.07.t1', seed: 1 });
      const item =
        target === undefined
          ? base
          : engine.generateItem(content.store.graph.templates['MDA.07.t1'] as ItemTemplate, 1, {
              difficulty: target,
            });
      await setViewport('1024x700');
      show(item, 'k');
      await settle('MDA.07.t1');
      const at = `target ${target ?? 'none'}`;
      expect(root()?.dataset.age, at).toBeUndefined();
      expect(root()?.dataset.short, at).toBe('pad-beside');
      expect(discUnit(), at).toBeGreaterThan(DISK_FLOOR + 0.5);
    }
  });

  it('landscape: a trade button’s focus ring is drawn whole on both sides, in both strips', {
    timeout: 120_000,
  }, async () => {
    // Evidence round 2 (T02, T04): the column after a strip in the DOM painted over the right side
    // of a focused trade button's ring. The screen is read back as pixels: on each side of every
    // trade button the keyboard focuses, the ring's band (4 px wide, 4 px off the button) is ink.
    // At 1280 × 800: 791 + 199 in kindergarten before the join (both splits offered) and after it
    // (T04's state), a regroup offering the tens' group (PV.14.t2) and one in grade 1 offering the
    // ones' (PV.15.t3): every trade button of both strips is focused at least once.
    const bad: string[] = [];
    let rings = 0;
    const read = new Set<string>();
    for (const [template, seed, mode, join] of [
      ['MDA.07.t1', 114, 'k', false],
      ['MDA.07.t1', 114, 'k', true],
      ['PV.14.t2', 1, 'k', false],
      ['PV.15.t3', 1, 'g1-up', false],
    ] as const) {
      const viewport = '1280x800';
      await renderCase({ template, seed, mode, viewport });
      if (join) await joinTray(template);
      const strips = all('.ni-btt__strip');
      for (const button of all('.ni-btt__strip [data-trade]')) {
        if ((button as HTMLButtonElement).disabled) continue;
        // A key first, so the ring shows (inputModality: modifier keys do not count), then the
        // focus on this button.
        await userEvent.keyboard('{Tab}');
        button.focus();
        await frame();
        await frame();
        const at = `${template} ${mode} ${button.dataset.trade}`;
        if (!button.matches(':focus-visible')) {
          bad.push(`${at}: no visible focus`);
          continue;
        }
        const shot = await page.screenshot({ save: false, base64: true });
        const ink = await inkAt(
          typeof shot === 'string' ? shot : (shot as { base64: string }).base64,
          button.getBoundingClientRect(),
          getComputedStyle(button).outlineColor,
        );
        rings += 1;
        read.add(button.dataset.trade ?? '');
        if (!ink.left || !ink.right)
          bad.push(`${at}: the ring is cut on the ${ink.left ? 'right' : 'left'} (${ink.say})`);
      }
      if (strips.length < 2) bad.push(`${template} ${mode}: ${strips.length} strips`);
    }
    expect([...read].sort(), 'every trade button of both strips').toEqual([
      'trade-hundreds-tens',
      'trade-ones-tens',
      'trade-tens-hundreds',
      'trade-tens-ones',
    ]);
    expect(rings, 'rings read').toBeGreaterThanOrEqual(6);
    expect(bad).toEqual([]);
  });

  it('the item’s states are built only for portrait, once per item: 998 − 899 in landscape and in portrait', {
    timeout: 120_000,
  }, async () => {
    // A subtraction template's item with the largest numbers its format allows.
    const template = 'MDA.12.t1';
    const base = itemOf({ template, seed: 1 });
    const hto = (v: number) => ({
      hundreds: Math.floor(v / 100),
      tens: Math.floor(v / 10) % 10,
      ones: v % 10,
    });
    const item = {
      ...base,
      widget: { ...base.widget, start: hto(998), operation: { op: '-', operand: hto(899) } },
    } as GeneratedItem;
    const built: string[] = [];
    for (const mode of MODES) {
      for (const viewport of ['1280x800', '960x600', PORTRAIT_VIEWPORT]) {
        await setViewport(viewport);
        const before = BUILT.states;
        show(item, mode);
        await settle(template);
        expect(root(), `${mode} ${viewport}: drawn`).not.toBeNull();
        built.push(`${mode} ${viewport}: ${BUILT.states - before}`);
      }
    }
    expect(built).toEqual([
      'k 1280x800: 0',
      'k 960x600: 0',
      `k ${PORTRAIT_VIEWPORT}: 1`,
      'g1-up 1280x800: 0',
      'g1-up 960x600: 0',
      `g1-up ${PORTRAIT_VIEWPORT}: 1`,
    ]);
  });
});

/**
 * Kindergarten's controls in the short and narrow landscape rooms (#330): the two steps with the
 * 4 × 3 pad beside the mat (`pad-beside`), or with blocks under lower headers (`low-header`).
 */
describe('base-ten-trade layout fit in the short and narrow rooms 1024x640, 1024x700, 960x768, 1110x600 and 1280x600: kindergarten at 80 px in both steps (#330)', () => {
  /** The floor of a block's unit (layout.ts U_FLOOR); a disk's is DISK_FLOOR. */
  const BLOCK_FLOOR = 18;
  const unit = () =>
    Number.parseFloat(
      root()?.querySelector<HTMLElement>('[style*="--u"]')?.style.getPropertyValue('--u') ?? 'NaN',
    );

  /** Every rule of the issue on the screen now: an empty list when they hold. */
  const rules = (at: string, item: GeneratedItem): string[] => {
    const bad = findings(measureScreen(stageEl(), item, 'k')).map((f) => `${at}: ${f}`);
    bad.push(...misfits(stageEl() as HTMLElement).map((f) => `${at}: ${f}`));
    if (root()?.dataset.age) bad.push(`${at}: grade 1's sizes`);
    if (root()?.dataset.arrange !== 'steps') bad.push(`${at}: ${root()?.dataset.arrange}`);
    const floor = root()?.dataset.pieces === 'disks' ? DISK_FLOOR : BLOCK_FLOOR;
    if (!(unit() >= floor)) bad.push(`${at}: pieces ${unit()} px, the floor ${floor}`);
    // Every control 80 px, and 12 px from every other; the columns' drop pads are controls too.
    const controls = all(CONTROLS).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    });
    const name = (el: HTMLElement) =>
      el.dataset.key ?? el.dataset.trade ?? el.getAttribute('aria-label') ?? el.className;
    for (const [i, el] of controls.entries()) {
      const a = el.getBoundingClientRect();
      const side = Math.min(a.width, a.height);
      if (side < 80 - 0.5) bad.push(`${at}: ${name(el)} ${side.toFixed(1)} px`);
      for (const other of controls.slice(i + 1)) {
        if (el.contains(other) || other.contains(el)) continue;
        const b = other.getBoundingClientRect();
        const gap = Math.max(
          a.left - b.right,
          b.left - a.right,
          a.top - b.bottom,
          b.top - a.bottom,
        );
        if (gap < GAP - 0.5)
          bad.push(`${at}: ${name(el)} ${gap.toFixed(1)} px from ${name(other)}`);
      }
    }
    return bad;
  };

  it('played through: the tray joined, the trades, Next, the answer, Back; the sums that carry into a thousand too', {
    timeout: 600_000,
  }, async () => {
    const bad: string[] = [];
    const cases: [viewport: string, short: string | null, of: () => GeneratedItem][] = [];
    for (const viewport of ['1024x640', '1024x700', '960x768'])
      cases.push(
        // The issue's two repros, then sums that carry into a thousand, bare and with the
        // algorithm; `null`: the arrangement is the planner's choice.
        [viewport, viewport === '960x768' ? null : 'pad-beside', () => itemOfCase('MDA.03.t1', 1)],
        [viewport, 'pad-beside', () => itemOfCase('MDA.07.t1', 2)],
        [viewport, null, () => withSum('MDA.05.t1', 1, 986, 47)],
        [viewport, null, () => withSum('MDA.07.t1', 1, 578, 494)],
      );
    // 578 + 194 with the algorithm: the room's whole height would draw the disks 28 px, and 26
    // once the answer is right (review round 1).
    cases.push(['1024x640', 'pad-beside', () => itemOfCase('MDA.07.t1', 4)]);
    // 176 + 86 in a taller room: the right answer's shorter one once looked, wrongly, as if one
    // screen fitted it (15 px disks).
    cases.push(['960x831', 'pad-beside', () => itemOfCase('MDA.07.t1', 1)]);
    for (const viewport of ['1110x600', '1280x600'])
      cases.push(
        [viewport, 'low-header', () => itemOfCase('MDA.03.t1', 1)],
        [viewport, 'low-header', () => itemOfCase('MDA.08.t1', 1)],
      );
    for (const [viewport, short, of] of cases) {
      const item = of();
      const template = item.templateId;
      const at = `${template} ${item.params.a} + ${item.params.b} at ${viewport}`;
      await setViewport(viewport);
      show(item, 'k');
      await settle(template);
      bad.push(...rules(`${at}, first`, item));
      if (short !== null && root()?.dataset.short !== short)
        bad.push(`${at}: ${root()?.dataset.short ?? 'no short answer'}, not ${short}`);
      const size = unit();
      await joinTray(template);
      bad.push(...rules(`${at}, joined`, item));
      const traded = [await tradeUp(template, 'ones'), await tradeUp(template, 'tens')];
      if (!traded.includes(true)) bad.push(`${at}: nothing to trade`);
      bad.push(...rules(`${at}, traded`, item));
      const pieces = JSON.stringify(matCounts());
      await toAnswer(template);
      bad.push(...rules(`${at}, answer`, item));
      const focused = document.activeElement;
      if (!focused?.matches('.ni-btt__answer, .ni-btt__box[aria-current="true"]'))
        bad.push(`${at}: Next gave the focus to ${focused?.className || focused?.tagName}`);
      if (JSON.stringify(matCounts()) !== pieces)
        bad.push(`${at}: the answer step's mat ${JSON.stringify(matCounts())}, was ${pieces}`);
      await typeAnswer(String(resultOf(item)));
      await settle(template);
      bad.push(...rules(`${at}, typed`, item));
      const answer = typed();
      await tap('[data-cue="back"] button');
      await settle(template);
      bad.push(...rules(`${at}, back`, item));
      if (!document.activeElement?.matches('.ni-btt__mat'))
        bad.push(`${at}: Back gave the focus to ${document.activeElement?.className}`);
      if (JSON.stringify(matCounts()) !== pieces)
        bad.push(`${at}: after Back the mat ${JSON.stringify(matCounts())}, was ${pieces}`);
      await toAnswer(template);
      if (typed() !== answer) bad.push(`${at}: after Back typed "${typed()}", was "${answer}"`);
      if (unit() !== size) bad.push(`${at}: pieces ${unit()} px, first ${size} px`);
      // The right-answer screen's header is 6 px taller: the two layouts of #330 stay in that room,
      // their mat and pieces the same size, also when the window was made 1 px lower before the
      // answer (review round 2; a frame of 600 px gets no lower). The stacked answer step of the
      // other items is not asked here.
      const was = root()?.dataset.short;
      if (was === undefined) continue;
      const [w, h] = viewport.split('x').map(Number) as [number, number];
      for (const height of h > 600 ? [h, h - 1] : [h]) {
        const on = `${at}, ${height} px high`;
        // The child answering, and only then the window lower.
        show(item, 'k', {}, undefined, true);
        await settle(template);
        await setViewport(`${w}x${height}`);
        await settle(template);
        const look = () => {
          const mat = one('.ni-btt__mat, .ni-btt__readmat').getBoundingClientRect();
          return `${root()?.dataset.short}, pieces ${unit()} px, the mat ${mat.width.toFixed(1)} × ${mat.height.toFixed(1)} px`;
        };
        const room = () => stageEl()?.clientHeight ?? Number.NaN;
        const before = { look: look(), room: room() };
        show(item, 'k', { right: true }, undefined, true);
        await settle(template);
        if (before.room - room() !== 6) bad.push(`${on}: the room lost ${before.room - room()} px`);
        bad.push(...rules(`${on}, right`, item));
        if (look() !== before.look) bad.push(`${on}, right: ${look()}, was ${before.look}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('a window made lower while the item is locked: the layout the child goes on with is the one a right answer keeps', {
    timeout: 120_000,
  }, async () => {
    // Review round 3. 1024 × 625 has the pad column's 374 px, but not the 6 px more that the
    // right-answer screen takes: the room gets grade 1's sizes as soon as the child can answer.
    // Review round 4: the focus stays where Next (the answer field) or Back (the mat) put it.
    const item = withSum('MDA.03.t1', 1, 59, 17);
    const look = () => [root()?.dataset.short, root()?.dataset.age, root()?.dataset.step];
    for (const [step, field] of [
      ['answer', '.ni-btt__answer'],
      ['pieces', '.ni-btt__mat'],
    ] as const) {
      const focused = () => document.activeElement === all(field)[0];
      await setViewport('1024x640');
      show(item, 'k');
      await settle(item.templateId);
      await toAnswer(item.templateId);
      if (step === 'pieces') {
        await tap('[data-cue="back"] button');
        await settle(item.templateId);
      }
      expect(root()?.dataset.short).toBe('pad-beside');
      show(item, 'k', { picture: { kind: 'none' } }, undefined, true);
      await settle(item.templateId);
      await setViewport('1024x625');
      await settle(item.templateId);
      expect.soft(focused(), `${step}: the focus before the unlock`).toBe(true);
      show(item, 'k', {}, undefined, true);
      await settle(item.templateId);
      expect(look()).toEqual([undefined, 'g1-up', step]);
      expect.soft(focused(), `${step}: the focus after the unlock`).toBe(true);
      show(item, 'k', { right: true }, undefined, true);
      await settle(item.templateId);
      expect(look()).toEqual([undefined, 'g1-up', step]);
    }
  });

  it('a turn keeps the focus on the box of the algorithm where Next put it', {
    timeout: 120_000,
  }, async () => {
    const { item } = await renderCase({
      template: 'MDA.07.t1',
      seed: 4,
      mode: 'k',
      viewport: '1024x640',
    });
    await toAnswer(item.templateId);
    expect(root()?.dataset.short).toBe('pad-beside');
    const box = () => document.activeElement?.closest<HTMLElement>('.ni-btt__box')?.dataset.digit;
    const first = box();
    expect(first).toBeDefined();
    for (const to of [PORTRAIT_VIEWPORT, '1024x640']) {
      await setViewport(to);
      await expect.poll(() => root()?.dataset.orient === 'portrait').toBe(to === PORTRAIT_VIEWPORT);
      await settle(item.templateId);
      expect.soft(box(), `the box with the focus at ${to}`).toBe(first);
    }
  });

  it('98 − 89 at 1024 × 700: the pad centred in its column, which the take-away box makes wider', {
    timeout: 120_000,
  }, async () => {
    const template = 'MDA.12.t1';
    const base = itemOfCase(template, 1);
    const item = {
      ...base,
      params: { ...base.params, a: 98, b: 89, op: '-' },
      widget: { ...base.widget, start: hto(98), operation: { op: '-', operand: hto(89) } },
    } as GeneratedItem;
    await setViewport('1024x700');
    show(item, 'k');
    await settle(template);
    expect(rules('98 − 89, pieces', item)).toEqual([]);
    expect(root()?.dataset.short).toBe('pad-beside');
    await toAnswer(template);
    expect(rules('98 − 89, answer', item)).toEqual([]);
    const pad = union(all('.ni-pad__key'));
    const column = one('.ni-btt__stepside--tall').getBoundingClientRect();
    expect(column.width, 'wider than the pad').toBeGreaterThan(pad.width + 8);
    expect(Math.abs(centreX(pad) - centreX(column)), 'off centre, px').toBeLessThanOrEqual(2);
  });

  it('a turn to portrait and back keeps the trade, the step, the digit and the focused key', {
    timeout: 300_000,
  }, async () => {
    const bad: string[] = [];
    for (const [template, seed, room] of [
      ['MDA.03.t1', 1, '1024x640'],
      ['MDA.07.t1', 2, '1024x640'],
      ['MDA.07.t1', 1, '1024x700'],
      ['MDA.07.t1', 1, '960x768'],
      ['MDA.03.t1', 1, '1110x600'],
    ] as const) {
      const { item } = await renderCase({ template, seed, mode: 'k', viewport: room });
      const at = `${template} seed ${seed} at ${room}`;
      await joinTray(template);
      const traded = [await tradeUp(template, 'ones'), await tradeUp(template, 'tens')];
      if (!traded.includes(true)) bad.push(`${at}: nothing to trade`);
      await toAnswer(template);
      await pressPadKey('7');
      await settle(template);
      await userEvent.keyboard('{Tab}');
      one('.ni-pad__key[data-key="4"]').focus();
      const before = { pieces: JSON.stringify(matCounts()), typed: typed(), look: arrangement() };
      for (const to of [PORTRAIT_VIEWPORT, room]) {
        await setViewport(to);
        await settle(template);
        if (JSON.stringify(matCounts()) !== before.pieces)
          bad.push(`${at}, at ${to}: the mat ${JSON.stringify(matCounts())}, was ${before.pieces}`);
        if (typed() !== before.typed)
          bad.push(`${at}, at ${to}: typed "${typed()}", was "${before.typed}"`);
        const key = document.activeElement?.closest<HTMLElement>('.ni-pad__key')?.dataset.key;
        if (key !== '4') bad.push(`${at}, at ${to}: the focus on ${key ?? 'no key'}, not key 4`);
      }
      if (root()?.dataset.step !== 'answer') bad.push(`${at}: back on ${root()?.dataset.step}`);
      if (arrangement() !== before.look)
        bad.push(`${at}: ${arrangement()} after the turns, was ${before.look}`);
      bad.push(...rules(`${at}, after the turns`, item));
    }
    expect(bad).toEqual([]);
  });
});
