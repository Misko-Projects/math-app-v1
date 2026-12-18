// fraction-line in the Practice Pier's play screen (#264): at 800 × 1280 the line takes the whole
// width, the answer group (the fraction boxes and their keys, or the fraction to place and its dot)
// sits under it and Check has its own row centred under the answer group, in both age modes; the
// landscape layout (960 × 600, 1280 × 800) is unchanged. The audit cases, then the states the
// issue names: a marker at each endpoint, the densest lines, changing the bottom number with
// "Go back one", a retry after the longest hint, touch and keyboard giving the same answer, and
// rotation with a partial answer. The sweep (`pierPortraitFit.browser.test.tsx`) plays every seed;
// these cases measure the layout's own rules on the seeds named.
import * as engine from '@number-island/engine';
import type { GeneratedItem, ResponseValue } from '@number-island/shared';
import type { AgeMode } from '@number-island/ui';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  CONTROLS,
  checkAfterMiss,
  checkRotation,
  content,
  type FitCase,
  findings,
  fitState,
  measureScreen,
  PORTRAIT_VIEWPORT,
  renderCase,
  SEEDS,
  settle,
  setupFitHarness,
  stageEl,
} from './pierFitHarness';

setupFitHarness();

/** The audit's cases: the templates that type a fraction (or a decimal) on the line's pad. */
const TYPED = ['FRA.04.t2', 'FRA.11.t3', 'FRA.12.t2', 'DEC.01.t2'] as const;
const MODES: readonly AgeMode[] = ['k', 'g1-up'];
const MIN_TARGET: Record<AgeMode, number> = { k: 80, 'g1-up': 64 };
/** Independent actions keep this far apart (06 §4), px; within half a pixel of rounding. */
const GAP = 12;
/** Centring tolerance (the rubric's R7), px. */
const CENTRE = 8;
/** The line's numerals in landscape, px (FractionLineWidget NUM_PX). */
const LANDSCAPE_NUM_PX = 52;

/** A template's age modes as the sweeps play it: kindergarten too for grades 1 to 3. */
function modesOf(templateId: string): AgeMode[] {
  const { graph } = content.store;
  const grade = graph.skills[graph.templates[templateId]?.skillId ?? '']?.grade ?? '';
  return grade === 'K' ? ['k'] : ['1', '2', '3'].includes(grade) ? ['g1-up', 'k'] : ['g1-up'];
}
/** Every fraction-line template, in id order. */
const fractionLineTemplates = () =>
  Object.values(content.store.graph.templates)
    .filter((t) => t.format === 'fraction-line')
    .map((t) => t.id)
    .sort();

const rectOf = (el: Element) => el.getBoundingClientRect();
const q = <T extends Element = HTMLElement>(sel: string) => {
  const el = stageEl()?.querySelector<T>(sel);
  if (!el) throw new Error(`no ${sel} on the stage`);
  return el;
};
const centreX = (r: DOMRect) => (r.left + r.right) / 2;
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
/**
 * A finger on the screen: touch pointer events through the points, as a tablet sends them, each to
 * the element under it. Returns the pointer type of each `pointerdown` the widget's stage saw.
 */
async function touchThrough(points: { x: number; y: number }[]): Promise<string[]> {
  const seen: string[] = [];
  const stage = q('.ni-fline');
  const spy = (e: PointerEvent) => seen.push(e.pointerType);
  stage.addEventListener('pointerdown', spy, { capture: true });
  const send = (type: string, p: { x: number; y: number }, buttons: number) =>
    (document.elementFromPoint(p.x, p.y) ?? document.body).dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 7,
        pointerType: 'touch',
        isPrimary: true,
        clientX: p.x,
        clientY: p.y,
        button: 0,
        buttons,
      }),
    );
  const [first, ...rest] = points;
  if (!first) throw new Error('no points');
  send('pointerdown', first, 1);
  await nextFrame();
  for (const p of rest) {
    send('pointermove', p, 1);
    await nextFrame();
  }
  send('pointerup', rest.at(-1) ?? first, 0);
  await nextFrame();
  stage.removeEventListener('pointerdown', spy, { capture: true });
  return seen;
}
/** The gap between two boxes (negative when they overlap): the larger of the two axes' gaps. */
const gapOf = (a: DOMRect, b: DOMRect) =>
  Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom);
const union = (rs: DOMRect[]) =>
  new DOMRect(
    Math.min(...rs.map((r) => r.left)),
    Math.min(...rs.map((r) => r.top)),
    Math.max(...rs.map((r) => r.right)) - Math.min(...rs.map((r) => r.left)),
    Math.max(...rs.map((r) => r.bottom)) - Math.min(...rs.map((r) => r.top)),
  );
const inside = (r: DOMRect, room: DOMRect) =>
  r.left >= room.left - 0.5 &&
  r.right <= room.right + 0.5 &&
  r.top >= room.top - 0.5 &&
  r.bottom <= room.bottom + 0.5;

const widget = () => q('.ni-fline');
const checkButton = () => q<HTMLButtonElement>('.ni-check button, button.ni-check');
const key = (k: string) => q<HTMLButtonElement>(`.ni-fentry__key[data-key="${k}"]`);
const box = (slot: 0 | 1) => q<HTMLButtonElement>(`.ni-fentry__box[data-slot="${slot}"]`);
/** What a box shows ('' for a box the entry has not: a decimal has only the first). */
const boxText = (slot: 0 | 1) =>
  stageEl()?.querySelector(`.ni-fentry__box[data-slot="${slot}"]`)?.textContent ?? '';
const line = () => q('.ni-fline__svg');
const range = () => q<HTMLInputElement>('.ni-fline__range');
/** The line's labels as drawn: whole numbers and stacked fractions. */
const labels = () => [
  ...(stageEl()?.querySelectorAll<SVGGraphicsElement>(
    '.ni-fline__labels > text, .ni-fline__labels > .ni-fline__frac',
  ) ?? []),
];
/**
 * The answer group: the fraction boxes and their keys, or the fraction to place and its dot. A
 * strip to cut (partition) has none: the marks go on the strip, and Check sits under it.
 */
const answerGroup = (): DOMRect | null =>
  stageEl()?.querySelector('.ni-fentry')
    ? union([rectOf(q('.ni-fentry__fraction')), rectOf(q('.ni-fentry__pad'))])
    : stageEl()?.querySelector('.ni-fline__goalrow')
      ? rectOf(q('.ni-fline__goalrow'))
      : null;

/** The controls a child touches: the boxes, the keys, the dot, the marks' pins, and Check. */
function controls(): { name: string; el: HTMLElement }[] {
  return [...widget().querySelectorAll<HTMLElement>(CONTROLS)]
    .filter((el) => !el.classList.contains('ni-fline__range'))
    .filter((el) => {
      const r = rectOf(el);
      return r.width > 1 && r.height > 1;
    })
    .map((el) => ({
      name: el.getAttribute('aria-label') ?? el.dataset.key ?? el.className.split(' ')[0] ?? '',
      el,
    }));
}

/**
 * The touch rules on both axes: every control at least the age mode's target and 12 px from every
 * other control (a control inside another is skipped).
 */
function expectTargetsAndGaps(mode: AgeMode, at: string) {
  const list = controls();
  expect(list.length, `${at}: controls found`).toBeGreaterThan(0);
  for (const { name, el } of list) {
    const r = rectOf(el);
    expect(r.width, `${at}: ${name} width`).toBeGreaterThanOrEqual(MIN_TARGET[mode] - 0.5);
    expect(r.height, `${at}: ${name} height`).toBeGreaterThanOrEqual(MIN_TARGET[mode] - 0.5);
  }
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const a = list[i] as { name: string; el: HTMLElement };
      const b = list[j] as { name: string; el: HTMLElement };
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      expect(
        gapOf(rectOf(a.el), rectOf(b.el)),
        `${at}: ${a.name} to ${b.name}`,
      ).toBeGreaterThanOrEqual(GAP - 0.5);
    }
  }
}

/**
 * Portrait: the line over the whole width, the answer group under it, Check on its own row 12 px
 * under the answer group and centred on it, what is drawn centred in the room, the numerals at
 * least the landscape size, and the line and both endpoint labels inside the room.
 */
function expectPortraitColumn(at: string) {
  expect(widget().dataset.portrait, `${at}: the portrait layout`).toBe('true');
  const room = rectOf(stageEl() as HTMLElement);
  const stage = rectOf(q('.ni-fline__stage'));
  const check = rectOf(checkButton());
  // No answer group (a strip to cut): Check is centred under the line itself.
  const group = answerGroup() ?? stage;
  expect(stage.width, `${at}: the line spans the room`).toBeGreaterThanOrEqual(room.width * 0.85);
  expect(group.top - stage.top, `${at}: the answer group under the line`).toBeGreaterThanOrEqual(0);
  if (group !== stage) {
    expect(
      group.top - stage.bottom,
      `${at}: the answer group under the line`,
    ).toBeGreaterThanOrEqual(GAP - 0.5);
  }
  expect(check.top - group.bottom, `${at}: Check under the answer group`).toBeGreaterThanOrEqual(
    GAP - 0.5,
  );
  expect(
    Math.abs(centreX(check) - centreX(group)),
    `${at}: Check centred under the answer group`,
  ).toBeLessThanOrEqual(CENTRE);
  const drawn = union([stage, group, check]);
  expect(
    Math.abs(centreX(drawn) - centreX(room)),
    `${at}: what is drawn centred in the room`,
  ).toBeLessThanOrEqual(CENTRE);
  const ls = labels();
  expect(ls.length, `${at}: the line's labels`).toBeGreaterThanOrEqual(2);
  for (const l of ls) {
    expect(inside(rectOf(l), room), `${at}: label "${l.textContent}" in the room`).toBe(true);
    const px = Number.parseFloat(getComputedStyle(l.querySelector('text') ?? l).fontSize);
    expect(px, `${at}: label "${l.textContent}" type`).toBeGreaterThanOrEqual(LANDSCAPE_NUM_PX);
  }
  expect(inside(stage, room), `${at}: the line in the room`).toBe(true);
}

/** Landscape, as on main: the line and its side in one row, the numerals at 52 px. */
function expectLandscapeAsBefore(at: string) {
  expect(widget().dataset.portrait, `${at}: no portrait layout`).toBeUndefined();
  const stage = rectOf(q('.ni-fline__stage'));
  const side = rectOf(q('.ni-fline__side'));
  expect(side.left - stage.right, `${at}: the side right of the line`).toBeGreaterThanOrEqual(
    GAP - 0.5,
  );
  expect(side.top < stage.bottom && side.bottom > stage.top, `${at}: in one row`).toBe(true);
  for (const l of labels()) {
    const px = Number.parseFloat(getComputedStyle(l.querySelector('text') ?? l).fontSize);
    expect(px, `${at}: label type`).toBe(LANDSCAPE_NUM_PX);
  }
}

/** Every drawn tick's x on screen, in tick order. */
const tickXs = () =>
  [...(stageEl()?.querySelectorAll<SVGLineElement>('line[data-tick]') ?? [])]
    .sort((a, b) => Number(a.dataset.tick) - Number(b.dataset.tick))
    .map((l) => centreX(rectOf(l)));

/** The drawn ticks' indices, in order. */
const tickKs = () =>
  [...(stageEl()?.querySelectorAll<SVGLineElement>('line[data-tick]') ?? [])]
    .map((l) => Number(l.dataset.tick))
    .sort((a, b) => a - b);

/**
 * Every tick 0 … `parts` drawn (none dropped), neighbouring ticks equally spaced (0.5 px), and no
 * label over another or over `marker`.
 */
function expectEvenAndClear(at: string, marker: Element | null, parts: number) {
  expect(tickKs(), `${at}: every tick`).toEqual(Array.from({ length: parts + 1 }, (_, k) => k));
  const xs = tickXs();
  const steps = xs.slice(1).map((x, i) => x - (xs[i] as number));
  const mean = steps.reduce((a, b) => a + b, 0) / steps.length;
  for (const [i, s] of steps.entries()) {
    expect(Math.abs(s - mean), `${at}: tick ${i} to ${i + 1}`).toBeLessThanOrEqual(0.5);
  }
  const ls = labels().map(rectOf);
  for (let i = 0; i < ls.length; i += 1) {
    for (let j = i + 1; j < ls.length; j += 1) {
      expect(gapOf(ls[i] as DOMRect, ls[j] as DOMRect), `${at}: labels ${i}, ${j}`).toBeGreaterThan(
        0,
      );
    }
    if (marker) {
      expect(
        gapOf(ls[i] as DOMRect, rectOf(marker)),
        `${at}: label ${i} and the marker`,
      ).toBeGreaterThan(0);
    }
  }
  return mean;
}

/** Sends what is on the widget with Check; the response it sent. */
async function check(template: string): Promise<ResponseValue | undefined> {
  fitState.responses.length = 0;
  await userEvent.click(checkButton());
  await settle(template);
  return fitState.responses.at(-1);
}

/** Types a fraction on the pad by touch: the top box, its digits, the bottom box, its digits. */
async function tapFraction(template: string, top: string, bottom: string) {
  await userEvent.click(box(0));
  for (const d of top) await userEvent.click(key(d));
  await userEvent.click(box(1));
  for (const d of bottom) await userEvent.click(key(d));
  await settle(template);
}

/** The first seed whose item `pick` accepts. */
function seedWhere(templateId: string, pick: (item: GeneratedItem) => boolean): number {
  const template = content.store.graph.templates[templateId];
  if (!template) throw new Error(`no template ${templateId}`);
  for (let seed = 1; seed < 2000; seed += 1) {
    if (pick(engine.generateItem(template, seed))) return seed;
  }
  throw new Error(`${templateId}: no such item in 2000 seeds`);
}

type LineConfig = { denominator: number; max: number; mode: string; target?: { a: number } };
const configOf = (item: GeneratedItem) => item.widget as unknown as LineConfig;

describe.runIf(SEEDS.includes(1))(
  `portrait fit at ${PORTRAIT_VIEWPORT}, fraction-line (#264)`,
  () => {
    it.each(TYPED.flatMap((t) => (t === 'DEC.01.t2' ? ['g1-up'] : MODES).map((m) => [t, m])))(
      'the typed case %s in %s: everything fits, keys and Check at full size and 12 px apart, Check centred under the answer group',
      async (template, mode) => {
        const c: FitCase = {
          template,
          seed: 1,
          mode: mode as AgeMode,
          viewport: PORTRAIT_VIEWPORT,
        };
        const { m } = await renderCase(c);
        expect(findings(m)).toEqual([]);
        expectPortraitColumn(`${template} ${mode}`);
        expectTargetsAndGaps(mode as AgeMode, `${template} ${mode}`);
      },
    );

    it('every fraction-line template (seed 1, each mode it is played in) takes the same column', async () => {
      for (const template of fractionLineTemplates()) {
        for (const mode of modesOf(template)) {
          const at = `${template} ${mode}`;
          const { m } = await renderCase({ template, seed: 1, mode, viewport: PORTRAIT_VIEWPORT });
          expect(findings(m), at).toEqual([]);
          expectPortraitColumn(at);
          expectTargetsAndGaps(mode, at);
        }
      }
    });

    it.each([
      ['FRA.17.t2', 'line'],
      ['FRA.12.t1', 'strip'],
      ['MEA.21.t4', 'ruler'],
    ])(
      'a marker at each endpoint (%s, a %s): the dot, its stem and both end labels in the room, nothing clipped',
      async (template) => {
        for (const mode of MODES) {
          const c: FitCase = { template, seed: 1, mode, viewport: PORTRAIT_VIEWPORT };
          const { item } = await renderCase(c);
          const { max } = configOf(item);
          for (const [keyName, at] of [
            ['{Home}', 0],
            ['{End}', max],
          ] as const) {
            range().focus();
            await userEvent.keyboard(keyName);
            const stage = await settle(template);
            const where = `${template} ${mode}, the dot at ${at}`;
            expect(range().value, where).toBe(String(at));
            expect(findings(measureScreen(stage, item, mode)), where).toEqual([]);
            const room = rectOf(stageEl() as HTMLElement);
            const dot = q('.ni-fline__dot--on');
            expect(inside(rectOf(dot), room), `${where}: the dot`).toBe(true);
            const stem = q('.ni-fline__stem');
            expect(inside(rectOf(stem), room), `${where}: its stem`).toBe(true);
            // The dot stands over its tick (its stem on the tick's x), clear of every label.
            const tick = q(`line[data-tick="${Math.round(at * configOf(item).denominator)}"]`);
            expect(Math.abs(centreX(rectOf(stem)) - centreX(rectOf(tick))), where).toBeLessThan(1);
            expect(Math.abs(centreX(rectOf(dot)) - centreX(rectOf(tick))), where).toBeLessThan(1);
            for (const l of labels()) {
              expect(inside(rectOf(l), room), `${where}: label ${l.textContent}`).toBe(true);
              expect(
                gapOf(rectOf(l), rectOf(dot)),
                `${where}: label ${l.textContent}`,
              ).toBeGreaterThan(0);
            }
            // Both ends are labelled, at the first and the last tick.
            const xs = tickXs();
            const ends = labels().map((l) => centreX(rectOf(l)));
            expect(
              Math.min(...ends.map((x) => Math.abs(x - (xs[0] as number)))),
              where,
            ).toBeLessThan(1);
            expect(
              Math.min(...ends.map((x) => Math.abs(x - (xs.at(-1) as number)))),
              where,
            ).toBeLessThan(1);
            expectPortraitColumn(where);
          }
          expect(await check(template), `${template} ${mode}`).toEqual({
            kind: 'placement',
            value: max,
          });
        }
      },
    );

    it('the densest lines (DEC.01.t2: tenths on every seed; FRA.04.t2 and FRA.11.t3 seed 1: eighths): equal intervals, labels apart and clear of the flag', async () => {
      for (const [template, parts] of [
        ['DEC.01.t2', 10],
        ['FRA.04.t2', 8],
        ['FRA.11.t3', 8],
      ] as const) {
        for (const mode of template === 'DEC.01.t2' ? (['g1-up'] as const) : MODES) {
          const at = `${template} ${mode}`;
          const { item, m } = await renderCase({
            template,
            seed: 1,
            mode,
            viewport: PORTRAIT_VIEWPORT,
          });
          expect(findings(m), at).toEqual([]);
          const { denominator, max } = configOf(item);
          expect(denominator * max, `${at}: parts`).toBe(parts);
          const step = expectEvenAndClear(at, q('.ni-fline__flag'), parts);
          // The portrait line is wider than the landscape one's: no tick closer than at 1280 × 800.
          await renderCase({ template, seed: 1, mode, viewport: '1280x800' });
          const landscape = tickXs();
          const landscapeStep = ((landscape.at(-1) as number) - (landscape[0] as number)) / parts;
          expect(step, `${at}: tick spacing against 1280 × 800`).toBeGreaterThanOrEqual(
            landscapeStep,
          );
        }
      }
    });

    it('a placed dot on a dense line (FRA.17.t2, eighths of 2): equal intervals and the labels clear of the dot', async () => {
      for (const mode of MODES) {
        const { item } = await renderCase({
          template: 'FRA.17.t2',
          seed: 1,
          mode,
          viewport: PORTRAIT_VIEWPORT,
        });
        expect(configOf(item).denominator * configOf(item).max).toBe(8);
        range().focus();
        await userEvent.keyboard('{Home}');
        for (let i = 0; i < 4; i += 1) await userEvent.keyboard('{ArrowRight}');
        await settle('FRA.17.t2');
        expect(range().value).toBe('1');
        expectEvenAndClear(`FRA.17.t2 ${mode}, the dot on 1`, q('.ni-fline__dot--on'), 8);
      }
    });

    it('changing the bottom number with "Go back one": the entry changes, the line stays where it is, everything fits after each press', async () => {
      for (const mode of MODES) {
        const template = 'FRA.11.t3';
        const { item } = await renderCase({ template, seed: 1, mode, viewport: PORTRAIT_VIEWPORT });
        const before = rectOf(line());
        const steps: [string, () => Promise<void>, string, string][] = [
          ['the top box', () => userEvent.click(box(0)), '', ''],
          ['7', () => userEvent.click(key('7')), '7', ''],
          ['the bottom box', () => userEvent.click(box(1)), '7', ''],
          ['3', () => userEvent.click(key('3')), '7', '3'],
          ['Go back one', () => userEvent.click(key('back')), '7', ''],
          ['4', () => userEvent.click(key('4')), '7', '4'],
        ];
        for (const [name, press, top, bottom] of steps) {
          await press();
          const stage = await settle(template);
          const at = `${mode}, after ${name}`;
          expect([boxText(0), boxText(1)], at).toEqual([top, bottom]);
          const now = rectOf(line());
          expect(
            [now.left, now.top, now.width, now.height].map(Math.round),
            `${at}: the line did not move`,
          ).toEqual([before.left, before.top, before.width, before.height].map(Math.round));
          expect(findings(measureScreen(stage, item, mode)), at).toEqual([]);
        }
        expect(await check(template)).toEqual({ kind: 'numbers', values: [7, 4] });
      }
    });

    it.each([
      ['FRA.11.t3', 'k', ['1'], ['4'], '1', '3'],
      ['FRA.11.t3', 'g1-up', ['1'], ['4'], '1', '3'],
      ['FRA.04.t2', 'k', ['3'], ['8'], '3', '3'],
      ['DEC.01.t2', 'g1-up', ['.', '5'], [], '0.5', '0.3'],
    ] as const)(
      'a retry (%s, %s): a wrong answer, the longest hint showing, everything fits, and the answer can be changed and sent again',
      async (template, mode, top, bottom, typed, changed) => {
        const c: FitCase = { template, seed: 1, mode, viewport: PORTRAIT_VIEWPORT };
        const { item, response, bubble, m } = await checkAfterMiss(c, async () => {
          await userEvent.click(box(0));
          for (const k of top) await userEvent.click(key(k));
          if (bottom.length > 0) {
            await userEvent.click(box(1));
            for (const k of bottom) await userEvent.click(key(k));
          }
        });
        expect(response).toBeDefined();
        expect(engine.checkResponse(item, response as ResponseValue).correct).toBe(false);
        expect(bubble?.clippedPx, 'px of the bubble clipped').toBe(0);
        expect(bubble?.wordsClippedPx, "px of the bubble's words cut off").toBe(0);
        expect(findings(m)).toEqual([]);
        expectPortraitColumn(`${template} ${mode} after a miss`);
        expectTargetsAndGaps(mode, `${template} ${mode} after a miss`);
        // The wrong try stays typed; the child changes it ("Go back one", then 3) and sends it.
        const slot = bottom.length > 0 ? 1 : 0;
        expect([boxText(0), boxText(1)].join('/')).toBe(
          slot ? `${typed}/${bottom.join('')}` : `${typed}/`,
        );
        await userEvent.click(key('back'));
        await userEvent.click(key('3'));
        const stage = await settle(template);
        expect([boxText(0), boxText(1)].join('/')).toBe(slot ? `${typed}/3` : `${changed}/`);
        expect(findings(measureScreen(stage, item, mode))).toEqual([]);
        expect(checkButton().disabled, 'Check takes the changed answer').toBe(false);
        const again = await check(template);
        expect(again).toBeDefined();
        expect(again).not.toEqual(response);
        if (slot) expect(again).toEqual({ kind: 'numbers', values: [Number(typed), 3] });
      },
    );

    it('touch and keyboard give the same answer for the same tick: a finger tap on the line, a finger drag of the dot (tap-only off), the mouse, and the arrow keys', async () => {
      const template = 'FRA.17.t2';
      for (const mode of MODES) {
        const c: FitCase = { template, seed: 1, mode, viewport: PORTRAIT_VIEWPORT };
        // The tick for 5/4 (not the answer, 3/2): where it is on the screen and on the stage.
        const tickOnScreen = () => {
          const axis = rectOf(q('.ni-fline__axis'));
          return { x: centreX(rectOf(q('line[data-tick="5"]'))), y: (axis.top + axis.bottom) / 2 };
        };
        const tickAt = () => {
          const stage = rectOf(q('.ni-fline__stage'));
          const p = tickOnScreen();
          return { x: p.x - stage.left, y: p.y - stage.top };
        };
        const answers: Record<string, ResponseValue | undefined> = {};
        const pointers: Record<string, string[]> = {};
        // A finger tap on the line at the tick.
        await renderCase(c);
        pointers.touchTap = await touchThrough([tickOnScreen()]);
        await settle(template);
        answers.touchTap = await check(template);
        // A finger drag of the dot from its home to the tick.
        await renderCase(c);
        const dot = rectOf(q('.ni-fline__dot'));
        const from = { x: centreX(dot), y: (dot.top + dot.bottom) / 2 };
        const to = tickOnScreen();
        pointers.touchDrag = await touchThrough(
          [0, 0.25, 0.5, 0.75, 1].map((f) => ({
            x: from.x + (to.x - from.x) * f,
            y: from.y + (to.y - from.y) * f,
          })),
        );
        await settle(template);
        answers.touchDrag = await check(template);
        expect(pointers, `${mode}: the widget saw the finger`).toEqual({
          touchTap: ['touch'],
          touchDrag: ['touch'],
        });
        // The mouse: a click on the line at the tick, and a drag of the dot to it.
        await renderCase(c);
        await userEvent.click(q('.ni-fline__stage'), { position: tickAt() });
        await settle(template);
        answers.tap = await check(template);
        await renderCase(c);
        await userEvent.dragAndDrop(q('.ni-fline__dot'), q('.ni-fline__stage'), {
          targetPosition: tickAt(),
        });
        await settle(template);
        answers.drag = await check(template);
        // The keyboard: the line's slider, Home, then five steps right.
        await renderCase(c);
        range().focus();
        await userEvent.keyboard('{Home}');
        for (let i = 0; i < 5; i += 1) await userEvent.keyboard('{ArrowRight}');
        await settle(template);
        answers.keyboard = await check(template);
        expect(answers, mode).toEqual({
          touchTap: { kind: 'placement', value: 1.25 },
          touchDrag: { kind: 'placement', value: 1.25 },
          tap: { kind: 'placement', value: 1.25 },
          drag: { kind: 'placement', value: 1.25 },
          keyboard: { kind: 'placement', value: 1.25 },
        });
      }
    });

    it('touch and keyboard give the same entry on the keys: tapping, typing on the keyboard, and Enter on a focused key', async () => {
      const template = 'FRA.11.t3';
      for (const mode of MODES) {
        const c: FitCase = { template, seed: 1, mode, viewport: PORTRAIT_VIEWPORT };
        const answers: Record<string, ResponseValue | undefined> = {};
        await renderCase(c);
        await tapFraction(template, '7', '4');
        answers.tap = await check(template);
        // The keyboard's digits: the top box focused, 7, ArrowDown to the bottom box, 4, Enter.
        await renderCase(c);
        box(0).focus();
        await userEvent.keyboard('7{ArrowDown}4');
        await settle(template);
        expect([boxText(0), boxText(1)]).toEqual(['7', '4']);
        checkButton().focus();
        fitState.responses.length = 0;
        await userEvent.keyboard('{Enter}');
        await settle(template);
        answers.keys = fitState.responses.at(-1);
        // The on-screen keys by keyboard: each box and key focused and pressed with Enter.
        await renderCase(c);
        for (const el of [box(0), key('7'), box(1), key('4')]) {
          el.focus();
          await userEvent.keyboard('{Enter}');
        }
        await settle(template);
        answers.focusedKeys = await check(template);
        expect(answers, mode).toEqual({
          tap: { kind: 'numbers', values: [7, 4] },
          keys: { kind: 'numbers', values: [7, 4] },
          focusedKeys: { kind: 'numbers', values: [7, 4] },
        });
      }
    });

    it.each(MODES)(
      'rotation with a partial answer keeps the typed top number and the focused key (FRA.11.t3, %s)',
      async (mode) => {
        const typed: string[] = [];
        const layouts: string[] = [];
        const { lost, m } = await checkRotation(
          { template: 'FRA.11.t3', seed: 1, mode },
          async () => {
            await userEvent.click(box(0));
            await userEvent.click(key('7'));
          },
          {
            // Reads only: the boxes and the layout in each orientation.
            each: (viewport) => {
              typed.push(`${viewport} ${boxText(0)}/${boxText(1)}`);
              layouts.push(`${viewport} ${widget().dataset.portrait ?? 'landscape'}`);
            },
          },
        );
        expect(lost).toEqual([]);
        expect(typed).toEqual(['1280x800 7/', '800x1280 7/', '1280x800 7/']);
        expect(layouts).toEqual(['1280x800 landscape', '800x1280 true', '1280x800 landscape']);
        expect((document.activeElement as HTMLElement | null)?.dataset.key).toBe('7');
        for (const { viewport, m: at } of m) expect(findings(at), viewport).toEqual([]);
      },
    );

    it.each(MODES)(
      'rotation with the dot placed keeps it on its tick and the slider focused (FRA.17.t2, %s)',
      async (mode) => {
        const placed: string[] = [];
        const { lost, m } = await checkRotation(
          { template: 'FRA.17.t2', seed: 1, mode },
          async () => {
            range().focus();
            await userEvent.keyboard('{Home}{ArrowRight}{ArrowRight}{ArrowRight}');
          },
          {
            each: (viewport) => {
              const dot = rectOf(q('.ni-fline__dot--on'));
              const tick = rectOf(q('line[data-tick="3"]'));
              placed.push(
                `${viewport} ${range().value} ${Math.abs(centreX(dot) - centreX(tick)) < 1}`,
              );
            },
          },
        );
        expect(lost).toEqual([]);
        expect(placed).toEqual(['1280x800 0.75 true', '800x1280 0.75 true', '1280x800 0.75 true']);
        expect(document.activeElement?.classList.contains('ni-fline__range')).toBe(true);
        for (const { viewport, m: at } of m) expect(findings(at), viewport).toEqual([]);
      },
    );

    it.each(MODES)(
      'rotation with the answer typed and Check focused: the same Check element keeps the focus and the answer stays (FRA.11.t3, %s)',
      async (mode) => {
        const template = 'FRA.11.t3';
        let original: HTMLButtonElement | null = null;
        const seen: string[] = [];
        // `checkRotation` reports focus lost unless the very element focused before the turn is
        // still connected and focused in each orientation.
        const { lost, m } = await checkRotation(
          { template, seed: 1, mode },
          async () => {
            await tapFraction(template, '7', '4');
            original = checkButton();
            original.focus();
          },
          {
            each: (viewport) => {
              seen.push(
                `${viewport} ${widget().dataset.portrait ?? 'landscape'} ${boxText(0)}/${boxText(1)} ${checkButton() === original && document.activeElement === original}`,
              );
            },
          },
        );
        expect(lost).toEqual([]);
        for (const { viewport, m: at } of m) expect(findings(at), viewport).toEqual([]);
        expect(seen).toEqual([
          '1280x800 landscape 7/4 true',
          '800x1280 true 7/4 true',
          '1280x800 landscape 7/4 true',
        ]);
        fitState.responses.length = 0;
        await userEvent.keyboard('{Enter}');
        await settle(template);
        expect(fitState.responses.at(-1)).toEqual({ kind: 'numbers', values: [7, 4] });
      },
    );

    it.each(MODES)(
      'keyboard order follows the layout: portrait boxes, keys, then Check under them; landscape boxes, Check, keys (FRA.11.t3, %s)',
      async (mode) => {
        const template = 'FRA.11.t3';
        const order = async (viewport: string) => {
          await renderCase({ template, seed: 1, mode, viewport });
          await tapFraction(template, '7', '4');
          expect(checkButton()).toBeEnabled();
          const from = (el: HTMLElement) => {
            el.focus();
            return userEvent.tab();
          };
          const name = () => {
            const a = document.activeElement as HTMLElement | null;
            if (a === checkButton()) return 'Check';
            return a?.dataset.key ?? a?.getAttribute('aria-label') ?? a?.tagName ?? 'nothing';
          };
          await from(box(1));
          const afterBottom = name();
          await from(key('back'));
          const afterBack = name();
          return `${afterBottom} | ${afterBack}`;
        };
        expect(await order(PORTRAIT_VIEWPORT), 'portrait').toBe(`1 | Check`);
        expect((await order('1280x800')).split(' | ')[0], 'landscape').toBe('Check');
      },
    );

    it('the template a seed draws past one whole (FRA.12.t2, a line to 3 in halves) fits the same way', async () => {
      const seed = seedWhere('FRA.12.t2', (it) => configOf(it).max === 3);
      for (const mode of MODES) {
        const at = `FRA.12.t2 seed ${seed} ${mode}`;
        const { item, m } = await renderCase({
          template: 'FRA.12.t2',
          seed,
          mode,
          viewport: PORTRAIT_VIEWPORT,
        });
        expect(findings(m), at).toEqual([]);
        expect(labels().map((l) => l.textContent)).toEqual(['0', '3']);
        expectPortraitColumn(at);
        expectTargetsAndGaps(mode, at);
        const { denominator, max } = configOf(item);
        expectEvenAndClear(at, q('.ni-fline__flag'), denominator * max);
      }
    });
  },
);

describe('fraction-line layout fit at 960x600 and 1280x800, every template unchanged (#264)', () => {
  it.each(['960x600', '1280x800'])(
    '%s: every fraction-line template (seed 1, each mode it is played in) fits and keeps the landscape row',
    async (viewport) => {
      for (const template of fractionLineTemplates()) {
        for (const mode of modesOf(template)) {
          const at = `${template} ${mode} ${viewport}`;
          const { m } = await renderCase({ template, seed: 1, mode, viewport });
          expect(findings(m), at).toEqual([]);
          expectLandscapeAsBefore(at);
          expectTargetsAndGaps(mode, at);
        }
      }
    },
  );
});
