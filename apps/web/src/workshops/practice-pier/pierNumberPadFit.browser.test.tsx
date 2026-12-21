// Refs #329. Play the actual templates, including above-grade items in kindergarten.
import type { GeneratedItem } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  checkAfterMiss,
  findings,
  fitState,
  frame,
  measureScreen,
  pressPadKey,
  renderCase,
  SEEDS,
  settle,
  setupFitHarness,
  show,
  stageEl,
} from './pierFitHarness';

setupFitHarness();

const cases = {
  'CNT.11.t3': [2, 3, 6, 8, 9],
  'CNT.06.t3': [6],
  'MUL.06.t3': [4, 8],
  'MUL.09.t1': [9],
  'MUL.17.t1': [3],
  'MUL.18.t2': [2, 4, 7],
  'MUL.21.t2': [5, 9],
  'MUL.16.t2': [2, 8, 9],
  'PV.04.t5': [2, 5],
};

function checkPicture(item: GeneratedItem, at: string, min = 80) {
  const stage = stageEl();
  if (!stage || item.widget.format !== 'number-pad') throw new Error(at);
  const spec = item.widget.stimulus;
  const card = stage.querySelector('.ni-npw__stimulus')?.getBoundingClientRect();
  if (!card) throw new Error(`${at} missing picture`);
  const bounds = stage.getBoundingClientRect();
  expect
    .soft(
      Math.min(
        card.left - bounds.left,
        bounds.right - card.right,
        card.top - bounds.top,
        bounds.bottom - card.bottom,
      ),
      `${at} picture inside stage`,
    )
    .toBeGreaterThanOrEqual(0);
  const controls = [...stage.querySelectorAll('.ni-npw button')].map((el) =>
    el.getBoundingClientRect(),
  );
  expect(controls, at).toHaveLength(item.widget.blanks.length + 12);
  // Chromium can report a translated 80 px box as 79.999969 px during feedback.
  const side = Math.min(...controls.map((r) => Math.min(r.width, r.height)));
  expect.soft(Number(side.toFixed(3)), `${at} target`).toBeGreaterThanOrEqual(min);
  let smallestGap = Infinity;
  for (const [i, a] of controls.entries()) {
    for (const b of [...controls.slice(i + 1), card]) {
      const gap = Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
      smallestGap = Math.min(smallestGap, gap);
    }
  }
  expect.soft(Number(smallestGap.toFixed(3)), `${at} gap`).toBeGreaterThanOrEqual(12);
  if (spec.kind === 'base-ten') {
    expect(stage.querySelectorAll('.ni-baseten__block--flat'), at).toHaveLength(spec.hundreds);
    const rods = [...stage.querySelectorAll('.ni-baseten__block--rod')].map((el) =>
      el.getBoundingClientRect(),
    );
    expect(rods, at).toHaveLength(spec.tens);
    for (const [i, rod] of rods.entries()) {
      expect.soft(rod.width, at).toBeGreaterThanOrEqual(9);
      const prev = rods[i - 1];
      if (prev) expect.soft(rod.left - prev.right, at).toBeGreaterThanOrEqual(6);
    }
  } else {
    const count =
      spec.kind === 'objects'
        ? spec.set.count
        : spec.kind === 'array'
          ? spec.rows * spec.cols
          : spec.kind === 'groups'
            ? spec.groups * spec.perGroup
            : 0;
    const pieces = [...stage.querySelectorAll('.ni-npw__stimulus .ni-sprite')];
    expect(count, at).toBeGreaterThan(0);
    expect(pieces, at).toHaveLength(count);
    expect
      .soft(
        Math.min(
          ...pieces.map((el) => {
            const r = el.getBoundingClientRect();
            return Math.min(r.width, r.height);
          }),
        ),
        `${at} sprites`,
      )
      .toBeGreaterThanOrEqual(22);
  }
}
describe.each(['960x600', '1280x800', '800x1280'])(
  'number-pad counting pictures at %s',
  (viewport) => {
    it.each(['k', 'g1-up'] as const)('keeps the clue and full entries in %s', async (mode) => {
      for (const [template, failed] of Object.entries(cases)) {
        for (const seed of new Set([
          ...SEEDS,
          ...(mode === 'k' && viewport === '960x600' ? failed : []),
        ])) {
          const at = `${template} seed ${seed} ${mode} ${viewport}`;
          const { item, m } = await renderCase({ template, seed, mode, viewport });
          expect.soft(findings(m), at).toEqual([]);
          checkPicture(item, at, mode === 'k' ? 80 : 64);
          if (item.widget.format !== 'number-pad') throw new Error(at);
          const entries = item.widget.blanks.map((b) => '8'.repeat(b.maxDigits));
          for (const digit of entries.join('')) {
            stageEl()
              ?.querySelector<HTMLButtonElement>(`.ni-pad__key[data-key="${digit}"]`)
              ?.click();
            await frame();
          }
          const stage = await settle(template);
          expect(
            [...(stage?.querySelectorAll('.ni-npw__blank') ?? [])].map((el) => el.textContent),
            at,
          ).toEqual(entries);
          expect.soft(findings(measureScreen(stage, item, mode)), `${at} full`).toEqual([]);
          checkPicture(item, `${at} full`, mode === 'k' ? 80 : 64);
        }
      }
    });
  },
);
it('retains the shell plates through a wrong try, replay, backspace and retry', async () => {
  const c = { template: 'CNT.11.t3', seed: 2, mode: 'k', viewport: '960x600' } as const;
  const { item, m, response } = await checkAfterMiss(c, async () => {
    for (const digit of '208') await pressPadKey(digit);
  });
  expect(response).toEqual({ kind: 'number', value: 208 });
  expect(findings(m)).toEqual([]);
  checkPicture(item, 'after a miss');
  const replay = document.querySelector<HTMLElement>('[data-testid="pier"] header .ni-replay');
  if (!replay) throw new Error('missing replay');
  await userEvent.click(replay);
  // Restore the question as the play screen does when the prompt is replayed.
  show(item, c.mode, {}, undefined, true);
  await settle(c.template);
  expect(stageEl()?.querySelector('.ni-npw__blank')?.textContent).toBe('208');
  checkPicture(item, 'after replay');
  await pressPadKey('back');
  const stage = await settle(c.template);
  expect(stage?.querySelector('.ni-npw__blank')?.textContent).toBe('20');
  expect(findings(measureScreen(stage, item, c.mode))).toEqual([]);
  checkPicture(item, 'after backspace');
  const check = stage?.querySelector<HTMLElement>('.ni-check');
  if (!check) throw new Error('missing check');
  await userEvent.click(check);
  expect(fitState.responses.at(-1)).toEqual(item.answer);
});
