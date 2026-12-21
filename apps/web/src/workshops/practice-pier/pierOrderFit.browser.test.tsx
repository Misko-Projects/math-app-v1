import { expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  cardCountedBar,
  findings,
  fitState,
  longestLine,
  measureScreen,
  renderCase,
  settle,
  setupFitHarness,
  setViewport,
  show,
  stageEl,
} from './pierFitHarness';

setupFitHarness();

const templates = ['ALG.01.t3', 'ALG.04.t3', 'CMP.05.t4', 'CPS.06.t2', 'CMP.07.t3', 'FRA.08.t3'];
const all = (selector: string) => [...(stageEl()?.querySelectorAll<HTMLElement>(selector) ?? [])];
const q = (selector: string) => {
  const el = all(selector)[0];
  if (!el) throw new Error(selector);
  return el;
};

for (const viewport of ['960x600', '1280x800', '800x1280']) {
  it(`order layout fit at ${viewport}, including all nine boxes and every counted picture`, async () => {
    for (const template of templates)
      for (const mode of ['k', 'g1-up'] as const)
        for (let seed = 1; seed <= 9; seed++) {
          const label = `${template} ${mode} seed ${seed}`;
          const { item, m } = await renderCase({ template, seed, viewport, mode });
          const problems = findings(m);
          const pieces = all('.ni-ord .ni-sprite,.ni-ord [data-part]');
          if (!pieces.length) problems.push('missing picture');
          for (const piece of pieces) {
            const r = piece.getBoundingClientRect();
            const min = cardCountedBar(item, piece);
            if (Math.min(r.width, r.height) < min - 0.01) {
              problems.push(`under ${min}: ${Math.min(r.width, r.height)}`);
              break;
            }
          }
          const controls = all(
            '.ni-ord__card,.ni-ord__slot:has(.ni-drop-target),.ni-ord__check button',
          ).map((el) => el.getBoundingClientRect());
          for (const [i, a] of controls.entries()) {
            if (Math.min(a.width, a.height) < (mode === 'k' ? 80 : 64)) problems.push('target');
            for (const b of controls.slice(i + 1)) {
              if (
                Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom) <
                12
              )
                problems.push('gap');
            }
          }
          expect.soft(problems, label).toEqual([]);
        }
  });
}

it('order layout fit at Box 9 through placement, undo, rotation, a hint and retry', async () => {
  const template = 'ALG.01.t3';
  const { item } = await renderCase({ template, seed: 3, viewport: '800x1280', mode: 'k' });
  const checkFit = async () => {
    const stage = await settle(template);
    expect(findings(measureScreen(stage, item, 'k'))).toEqual([]);
  };
  const box = (n: number) => q(`[aria-label="Box ${n}"]`);
  const picture = (n: number) => q(`[aria-label="Picture ${n}"]`);
  const placed = () => q('.ni-ord__slot:last-child [data-placed]');
  expect(all('.ni-ord__arrow')).toHaveLength(3);
  await userEvent.click(picture(7));
  await userEvent.click(box(9));
  expect(placed().ariaLabel).toBe('Picture 7');
  await userEvent.click(placed());
  await userEvent.dragAndDrop(picture(7), box(9));
  expect(placed().ariaLabel).toBe('Picture 7');
  await userEvent.click(placed());
  picture(7).focus();
  await userEvent.keyboard('{Enter}{ArrowRight}{ArrowRight}');
  expect(document.activeElement).toBe(box(9));
  await userEvent.keyboard('{Enter}');
  expect(document.activeElement).toBe(placed());
  await setViewport('960x600');
  await checkFit();
  expect(document.activeElement).toBe(placed());
  await userEvent.keyboard('{Enter}');
  expect(document.activeElement).toBe(picture(7));
  await setViewport('800x1280');
  await checkFit();
  fitState.responses.length = 0;
  for (const n of [7, 8, 9]) {
    await userEvent.click(picture(n));
    await userEvent.click(box(n));
  }
  await userEvent.click(q('.ni-ord__check button'));
  expect(fitState.responses).toEqual([{ kind: 'numbers', values: [1, 2, 3, 4, 5, 6, 9, 7, 8] }]);
  show(item, 'k', { line: longestLine(item) }, undefined, true);
  await checkFit();
  for (const n of [7, 8, 9]) await userEvent.click(picture(n));
  for (const [n, k] of [
    [8, 7],
    [9, 8],
    [7, 9],
  ] as const) {
    await userEvent.click(picture(n));
    await userEvent.click(box(k));
  }
  await checkFit();
  await userEvent.click(q('.ni-ord__check button'));
  expect(fitState.responses.at(-1)).toEqual({
    kind: 'numbers',
    values: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  });
});
