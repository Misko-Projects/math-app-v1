// base-ten-trade in the Practice Pier's play screen (#263). At 800 × 1280 a compute item with a
// typed answer is one column: the mat (with its tray or the take-away nest) on top, the answer
// group (the problem with its answer box, or the algorithm, and the pad) under it, and Check on its
// own row centred under the group; when the pieces would be drawn too small for that, the pieces
// and then the answer in the same column (layout.ts portraitLayout, planPortraitSteps). These
// cases play the states the issue names, in both age modes: MDA.08.t1 on seeds 1 to 9 at every
// stage, a carry into a thousand, a trade left half done across a step change, backspace, a wrong
// try with the longest hint, and rotation both ways with a partial answer and a trade in progress.
// In landscape, a trade button keeps 12 px from the drop pad beside it at every size and in both
// modes, and kindergarten at 1024 × 768 keeps its 80 px parts (the answer step's pad in two rows).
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
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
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
  measureScreen,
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
function portraitRules(item: GeneratedItem, mode: AgeMode, at: string): string[] {
  const stage = stageEl();
  const m = measureScreen(stage, item, mode);
  emitMeasurement(
    { template: item.templateId, seed: item.seed, mode, viewport: PORTRAIT_VIEWPORT },
    m,
    at,
  );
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
 * The first seed of 1 to 40 whose item `want`s and is played in `arrange` in portrait, on screen.
 */
async function shownIn(
  template: string,
  mode: AgeMode,
  arrange: string,
  want: (item: GeneratedItem) => boolean,
): Promise<GeneratedItem> {
  for (let seed = 1; seed <= 40; seed += 1) {
    if (!want(itemOfCase(template, seed))) continue;
    const { item } = await renderCase({ template, seed, mode, viewport: PORTRAIT_VIEWPORT });
    if (root()?.dataset.arrange === arrange) return item;
  }
  throw new Error(`${template} (${mode}) is played in ${arrange} on no seed of 1 to 40`);
}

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
      // A sum with a carry in two places, played in steps: the ones traded, ten tens left.
      const bad: string[] = [];
      for (const mode of MODES) {
        const template = 'MDA.07.t1';
        // A carry in the ones and in the tens.
        const carries = (i: GeneratedItem) => {
          const a = hto(Number(i.params.a));
          const b = hto(Number(i.params.b));
          return a.ones + b.ones >= 10 && a.tens + b.tens + 1 >= 10;
        };
        const item = await shownIn(template, mode, 'steps', carries);
        const at = `${template} seed ${item.seed} (${mode})`;
        await joinTray(template);
        expect(await tradeUp(template, 'ones'), `${at}: a trade of ten ones`).toBe(true);
        const half = matCounts();
        expect(half.tens, `${at}: ten tens or more, not traded yet`).toBeGreaterThanOrEqual(10);
        const pieces = arrangement();
        bad.push(...portraitRules(item, mode, `${at} half traded`));
        await toAnswer(template);
        expect(root()?.dataset.step).toBe('answer');
        expect(matCounts(), `${at}: the answer step's mat`).toEqual(half);
        const answer = arrangement();
        await pressPadKey('2');
        bad.push(...portraitRules(item, mode, `${at} answer step`));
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
        bad.push(...portraitRules(item, mode, `${at} traded`));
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
      // MDA.07.t1 seed 4 in kindergarten: two steps in portrait, at 1280 × 800 and at 960 × 600
      // (there with grade 1's sizes, which the turn to portrait gives back). A digit typed, then
      // Back to the pieces: the turn keeps the child on the pieces (review rounds 2 and 3). And
      // Next before the turn keeps the answer step.
      const template = 'MDA.07.t1';
      const bad: string[] = [];
      for (const [from, to] of [
        [PORTRAIT_VIEWPORT, '1280x800'],
        ['960x600', PORTRAIT_VIEWPORT],
        [PORTRAIT_VIEWPORT, '960x600'],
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
      // MDA.07.t1 seed 4 in kindergarten: two steps in portrait, the mat live in the answer step
      // too. The ones joined (more than ten), Next, a digit, then the mat's trade (review round 4).
      const template = 'MDA.07.t1';
      const { item } = await renderCase({
        template,
        seed: 4,
        mode: 'k',
        viewport: PORTRAIT_VIEWPORT,
      });
      expect(root()?.dataset.arrange, 'two steps in portrait').toBe('steps');
      await joinTray(template);
      await toAnswer(template);
      expect(root()?.dataset.step).toBe('answer');
      await pressPadKey(String(resultOf(item)).at(-1) ?? '0');
      await settle(template);
      const want = typed();
      const ones = matCounts().ones;
      expect(await tradeUp(template, 'ones'), 'a trade on the answer step').toBe(true);
      expect(matCounts().ones, 'ten ones traded').toBe(ones - 10);
      expect(root()?.dataset.step, 'still the answer step').toBe('answer');
      expect(all('.ni-pad').length, 'the pad in view').toBeGreaterThan(0);
      expect(typed(), 'the digit kept').toBe(want);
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
        ['MDA.07.t1', 4, PORTRAIT_VIEWPORT, '1280x800'], // two steps → two steps
        ['MDA.07.t1', 4, '960x600', PORTRAIT_VIEWPORT], // grade 1's two steps → K's two steps
        ['MDA.08.t1', 1, '1280x800', '960x600'], // one screen → two steps (a re-plan)
        ['MDA.08.t1', 1, '960x600', '1280x800'], // two steps → one screen
        ['MDA.08.t1', 1, PORTRAIT_VIEWPORT, '1280x800'], // the column → one screen
        ['MDA.08.t1', 1, '1280x800', PORTRAIT_VIEWPORT], // one screen → the column
      ] as const;
      type Last = 'pieces' | 'answer' | 'back' | 'next' | 'none';
      type Focus = 'piece' | 'answer' | 'step' | 'nowhere';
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
          for (const focus of ['piece', 'answer', 'step', 'nowhere'] as Focus[]) {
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
            if (focus === 'piece' && on !== 'answer') want = 'pieces';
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

  it('kindergarten at 1024 × 768: the answer step’s pad in two rows of six, every part 80 px', {
    timeout: 300_000,
  }, async () => {
    const bad: string[] = [];
    for (const template of ['MDA.03.t1', 'MDA.07.t1', 'MDA.18.t2', 'MDA.21.t1']) {
      for (const seed of SEEDS) {
        const { m } = await renderCase({ template, seed, mode: 'k', viewport: '1024x768' });
        const at = `${template} seed ${seed}`;
        if (root()?.dataset.age) bad.push(`${at}: grade 1's sizes`);
        bad.push(...findings(m).map((f) => `${at} first: ${f}`));
        if (all('[data-cue="next"] button').length === 0) continue;
        await toAnswer(template);
        const stage = stageEl();
        const item = itemOfCase(template, seed);
        bad.push(...findings(measureScreen(stage, item, 'k')).map((f) => `${at} answer: ${f}`));
        if (all('.ni-pad')[0]?.dataset.shape !== 'rows') bad.push(`${at}: the pad is not 6 × 2`);
      }
    }
    expect(bad).toEqual([]);
  });
});
