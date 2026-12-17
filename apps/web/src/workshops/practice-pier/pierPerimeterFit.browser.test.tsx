// perimeter-walk in the Practice Pier's play screen (#262): the fence, its signs, the answer group
// and Check fit together at 800 × 1280 in both age modes, with Check on its own row centred under
// the answer group, and the landscape layout (960 × 600, 1280 × 800) is unchanged. The audit
// cases, then the states the issue names: both dimensions changed, a turned (rotated) equivalent of
// the rectangle to compare with, a missing side, a wrong try with the longest hint, and rotation
// with a partial answer. The sweep (`pierPortraitFit.browser.test.tsx`) plays every seed; these
// cases measure the layout's own rules on seed 1 (or the first seed with the state they need).
import * as engine from '@number-island/engine';
import type { GeneratedItem, ItemTemplate, ResponseValue } from '@number-island/shared';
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
  itemOf,
  measureScreen,
  PORTRAIT_VIEWPORT,
  pressPadKey,
  renderCase,
  SEEDS,
  settle,
  setupFitHarness,
  stageEl,
} from './pierFitHarness';

setupFitHarness();

/** The audit's cases (seed 1): totals on a grid and on an L or a shape, a missing side, design. */
const AUDIT = ['MEA.06.t1', 'MEA.06.t2', 'MEA.11.t1', 'MEA.14.t1', 'MEA.14.t2'] as const;
const MODES: readonly AgeMode[] = ['k', 'g1-up'];
const MIN_TARGET: Record<AgeMode, number> = { k: 80, 'g1-up': 64 };
/** Independent actions keep this far apart (06 §4), px; within half a pixel of rounding. */
const GAP = 12;
/** Centring tolerance (the rubric's R7), px. */
const CENTRE = 8;

const rectOf = (el: Element) => el.getBoundingClientRect();
const q = <T extends Element = HTMLElement>(sel: string) => {
  const el = stageEl()?.querySelector<T>(sel);
  if (!el) throw new Error(`no ${sel} on the stage`);
  return el;
};
const centreX = (r: DOMRect) => (r.left + r.right) / 2;
/** The gap between two boxes (negative when they overlap): the larger of the two axes' gaps. */
const gapOf = (a: DOMRect, b: DOMRect) =>
  Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom);

/**
 * The controls a child touches in the widget, each with its name: the side numbers, the pad's keys
 * and the answer box, or the board, its grip and the steppers; and Check.
 */
function controls(): { name: string; el: HTMLElement }[] {
  const widget = q('.ni-pwalk');
  const out = [...widget.querySelectorAll<HTMLElement>(`${CONTROLS}, .ni-pwalk__corner`)]
    .filter((el) => {
      const r = rectOf(el);
      return r.width > 1 && r.height > 1;
    })
    .map((el) => ({
      name: el.getAttribute('aria-label') ?? el.dataset.key ?? el.className.split(' ')[0] ?? '',
      el,
    }));
  return out;
}

/**
 * The layout rules at any viewport: every control at least the age mode's target in both axes and
 * 12 px from every other control (a control inside another is skipped: the grip is drawn by the
 * board, outside its box, and the design cases measure that gap themselves), the content group
 * centred in the room within 8 px. In portrait the group is what is drawn (the fence or the
 * target, the reference, the grid, its side numbers and the grip; the signs, the answer group and
 * Check); in landscape, the boxes main lays out (the picture's box), which this change keeps.
 */
function expectTargetsGapsCentred(mode: AgeMode, at: string) {
  const list = controls();
  expect(list.length, `${at}: controls found`).toBeGreaterThan(3);
  for (const { name, el } of list) {
    // The grip's visible disc is its box (GripIcon fills it); the board is far larger than a target.
    const r = rectOf(el);
    expect(Math.min(r.width, r.height), `${at}: ${name} size`).toBeGreaterThanOrEqual(
      MIN_TARGET[mode] - 0.5,
    );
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
  const drawn =
    q('.ni-pwalk').dataset.portrait === 'true'
      ? '.ni-pwalk__fence, .ni-pwalk__target, .ni-pwalk__ref, .ni-pwalk__grid-board, .ni-pwalk__corner, .ni-pwalk__dim'
      : '.ni-pwalk__fence, .ni-pwalk__design';
  const els = [
    ...q('.ni-pwalk').querySelectorAll<HTMLElement>(
      `${drawn}, .ni-pwalk__signs, .ni-pwalk__answer-group, .ni-check`,
    ),
  ];
  const parts = els.map(rectOf);
  const left = Math.min(...parts.map((r) => r.left));
  const right = Math.max(...parts.map((r) => r.right));
  const room = rectOf(stageEl() as HTMLElement);
  const edge = (x: number, side: 'left' | 'right') =>
    els[parts.findIndex((r) => r[side] === x)]?.className.split(' ')[0];
  expect(
    Math.abs((left + right) / 2 - centreX(room)),
    `${at}: content centred (left edge ${edge(left, 'left')} ${Math.round(left - room.left)} px in, right edge ${edge(right, 'right')} ${Math.round(room.right - right)} px in)`,
  ).toBeLessThanOrEqual(CENTRE);
}

/** Portrait: the picture over the answer group, Check on its own row centred under the group. */
function expectPortraitColumn(at: string) {
  const widget = q('.ni-pwalk');
  expect(widget.dataset.portrait, `${at}: the portrait layout`).toBe('true');
  const group = rectOf(q('.ni-pwalk__answer-group'));
  const check = rectOf(q('.ni-check'));
  const picture = rectOf(q('.ni-pwalk__fence, .ni-pwalk__design'));
  expect(check.top - group.bottom, `${at}: Check under the answer group`).toBeGreaterThanOrEqual(
    GAP - 0.5,
  );
  expect(
    Math.abs(centreX(check) - centreX(group)),
    `${at}: Check centred under it`,
  ).toBeLessThanOrEqual(CENTRE);
  expect(group.top - picture.bottom, `${at}: the answer under the picture`).toBeGreaterThanOrEqual(
    0,
  );
  const signs = stageEl()?.querySelector('.ni-pwalk__signs');
  if (signs) {
    expect(
      picture.top - rectOf(signs).bottom,
      `${at}: the signs over the fence`,
    ).toBeGreaterThanOrEqual(GAP - 0.5);
  }
}

/** Landscape: as on main, Check beside the answer group (or, at 960 × 600, beside the box). */
function expectLandscapeAsBefore(at: string) {
  const widget = q('.ni-pwalk');
  expect(widget.dataset.portrait, `${at}: no portrait layout`).toBeUndefined();
  const corner = stageEl()?.querySelector<HTMLElement>('.ni-pwalk__corner');
  if (corner) expect(corner.dataset.place, `${at}: the grip right of the grid`).toBe('right');
  if (widget.dataset.beside === 'true') return;
  const group = rectOf(q('.ni-pwalk__answer-group'));
  const check = rectOf(q('.ni-check'));
  expect(check.left - group.right, `${at}: Check beside the answer group`).toBeGreaterThanOrEqual(
    GAP - 0.5,
  );
  expect(check.top < group.bottom && check.bottom > group.top, `${at}: on the same row`).toBe(true);
}

const cellOf = () => Number(q('.ni-pwalk__grid-board').dataset.cell);
/**
 * What the answer box shows: the harness's `widgetState` reads entries, not the kit BoxEntry's box
 * (a button), so the typed answer is read here, in each orientation.
 */
const typedAnswer = () => q('.ni-boxentry__box .ni-boxentry__text').textContent;
const stepper = (step: string) => q<HTMLButtonElement>(`.ni-pwalk__step[data-step="${step}"]`);
async function press(template: string, step: string, times: number) {
  for (let i = 0; i < times; i += 1) {
    await userEvent.click(stepper(step));
    await settle(template);
  }
}

/** The first seed whose item `pick` accepts. */
function seedWhere(templateId: string, pick: (item: GeneratedItem) => boolean): number {
  const template = content.store.graph.templates[templateId] as ItemTemplate;
  for (let seed = 1; seed < 2000; seed += 1) {
    if (pick(engine.generateItem(template, seed))) return seed;
  }
  throw new Error(`${templateId}: no such item in 2000 seeds`);
}

type PwConfig = {
  polygon: { sides: (number | null)[]; grid: boolean; shape: string };
  mode: string;
  area?: number;
  perimeter?: number;
};
const configOf = (item: GeneratedItem) => item.widget as unknown as PwConfig;

/** A digit that is not the answer's first digit (a wrong try). */
function wrongDigit(item: GeneratedItem): string {
  const first = item.answer.kind === 'number' ? String(item.answer.value)[0] : undefined;
  return first === '7' ? '8' : '7';
}

describe.runIf(SEEDS.includes(1))(
  `portrait fit at ${PORTRAIT_VIEWPORT}, perimeter-walk (#262)`,
  () => {
    it.each(AUDIT.flatMap((t) => MODES.map((m) => [t, m] as const)))(
      'the audit case %s in %s: everything fits, targets and gaps kept, Check centred under the answer group',
      async (template, mode) => {
        const c: FitCase = { template, seed: 1, mode, viewport: PORTRAIT_VIEWPORT };
        const { m } = await renderCase(c);
        expect(findings(m)).toEqual([]);
        expectPortraitColumn(`${template} ${mode}`);
        expectTargetsGapsCentred(mode, `${template} ${mode}`);
        if (template.startsWith('MEA.14')) {
          // The squares get the portrait room: no smaller than at 1280 × 800 for the same item
          // (one px of rounding), and the rectangle to compare with is drawn at their size.
          const portraitCell = cellOf();
          const ref = q('.ni-pwalk__ref svg');
          expect(Number(ref.dataset.cell)).toBe(portraitCell);
          await renderCase({ ...c, viewport: '1280x800' });
          expect(portraitCell, 'portrait squares against 1280 × 800').toBeGreaterThanOrEqual(
            cellOf() - 1,
          );
        }
      },
    );

    it('design: both dimensions changed with the steppers; the grip stays outside the grid and in the room', async () => {
      for (const mode of MODES) {
        const c: FitCase = { template: 'MEA.14.t1', seed: 3, mode, viewport: PORTRAIT_VIEWPORT };
        const { item } = await renderCase(c);
        const board = q('.ni-pwalk__grid-board');
        // A wide grid (12 columns): portrait hangs the grip under the frame for larger squares.
        expect(q('.ni-pwalk__corner').dataset.place).toBe('below');
        // Nothing built yet (no side numbers on the rectangle): still centred.
        expectTargetsGapsCentred(mode, `design ${mode}, nothing built`);
        await press(c.template, 'w-more', 3);
        await press(c.template, 'h-more', 1);
        expect(board.dataset.size).toBe('3x2');
        expect(q('.ni-pwalk__yours').dataset.area).toBe('6');
        expect(q('.ni-pwalk__yours').dataset.around).toBe('10');
        // Then smaller in one and larger in the other.
        await press(c.template, 'w-less', 1);
        await press(c.template, 'h-more', 1);
        expect(board.dataset.size).toBe('2x3');
        const stage = await settle(c.template);
        expect(findings(measureScreen(stage, item, mode))).toEqual([]);
        expectPortraitColumn(`design ${mode}`);
        expectTargetsGapsCentred(mode, `design ${mode}`);
        // The grip covers no square: it lies wholly outside the board's frame, 12 px or more away.
        expect(gapOf(rectOf(q('.ni-pwalk__corner')), rectOf(board))).toBeGreaterThanOrEqual(
          GAP - 0.5,
        );
        fitState.responses.length = 0;
        await userEvent.click(q('.ni-check button, button.ni-check'));
        await settle(c.template);
        expect(fitState.responses.at(-1)).toEqual({ kind: 'state', value: { w: 2, h: 3 } });
      }
    });

    it('design: centred whichever side the grip takes, before and after building (seeds 1–9 and a 5 × 5 reference)', async () => {
      // Review round 1: a grid the height limits keeps the grip right of the frame, and a 5 × 5
      // reference (MEA.14.t2, a 9 × 5 grid) was about 14 px off centre before anything was built.
      const square = seedWhere('MEA.14.t2', (it) => {
        const [w, h] = configOf(it).polygon.sides as [number, number];
        return w === 5 && h === 5;
      });
      const places = new Set<string>();
      for (const template of ['MEA.14.t1', 'MEA.14.t2']) {
        const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, ...(template === 'MEA.14.t2' ? [square] : [])];
        for (const seed of seeds) {
          for (const mode of MODES) {
            const c: FitCase = { template, seed, mode, viewport: PORTRAIT_VIEWPORT };
            const at = `${template} seed ${seed} ${mode}`;
            const { m } = await renderCase(c);
            expect(findings(m), at).toEqual([]);
            places.add(q('.ni-pwalk__corner').dataset.place as string);
            expectTargetsGapsCentred(mode, `${at}, nothing built`);
            // The first press builds one square (1 × 1), and the side numbers show.
            await press(template, 'w-more', 1);
            expect(q('.ni-pwalk__grid-board').dataset.size, at).toBe('1x1');
            expectTargetsGapsCentred(mode, `${at}, 1 × 1 built`);
            if (q('.ni-pwalk__corner').dataset.place === 'right') {
              // The rows' number in the grip's column: 12 px clear of the frame, off the grip, at
              // one row and at the grid's full height (the grip at its lowest).
              const rowsAt = async (label: string) => {
                const board = rectOf(q('.ni-pwalk__grid-board'));
                const rows = rectOf(q('.ni-pwalk__dim--h'));
                expect(
                  rows.left - board.right,
                  `${label}: rows' number clear of the frame`,
                ).toBeGreaterThanOrEqual(GAP - 0.5);
                expect(
                  gapOf(rows, rectOf(q('.ni-pwalk__corner'))),
                  `${label}: off the grip`,
                ).toBeGreaterThanOrEqual(GAP - 0.5);
              };
              await rowsAt(`${at} 1 × 1`);
              const gridRows = Math.round(
                (rectOf(q('.ni-pwalk__grid-board')).height - 6) / cellOf(),
              );
              await press(template, 'h-more', gridRows - 1);
              expect(q('.ni-pwalk__grid-board').dataset.size, at).toBe(`1x${gridRows}`);
              await rowsAt(`${at} 1 × ${gridRows}`);
              expectTargetsGapsCentred(mode, `${at}, 1 × ${gridRows} built`);
              const stage = await settle(template);
              expect(findings(measureScreen(stage, itemOf(c), mode)), at).toEqual([]);
            }
          }
        }
      }
      // Both placements are covered: under the grid (wide grids) and right of it (tall ones).
      expect([...places].sort()).toEqual(['below', 'right']);
    });

    it("design: the rectangle to compare with is drawn lying down at the squares' size, and building it turned is still wrong", async () => {
      // A reference given standing up (narrower than tall): drawn lying down (a turned rectangle is
      // the same one), every square the board's size, its caption naming it lying down.
      const seed = seedWhere('MEA.14.t1', (it) => {
        const [w, h] = configOf(it).polygon.sides as [number, number];
        return w < h;
      });
      for (const mode of MODES) {
        const c: FitCase = { template: 'MEA.14.t1', seed, mode, viewport: PORTRAIT_VIEWPORT };
        const { item, m } = await renderCase(c);
        expect(findings(m)).toEqual([]);
        const [w, h] = configOf(item).polygon.sides as [number, number];
        const long = Math.max(w, h);
        const short = Math.min(w, h);
        const cell = cellOf();
        const ref = q('.ni-pwalk__ref svg');
        expect(Number(ref.getAttribute('width'))).toBe(long * cell + 4);
        expect(Number(ref.getAttribute('height'))).toBe(short * cell + 4);
        expect(q('.ni-pwalk__ref .ni-pwalk__dims').textContent).toBe(`${long} × ${short}`);
        // Its squares: one line between each two, at the board's square size.
        expect(ref.querySelectorAll('.ni-pwalk__ref-squares line').length).toBe(
          long - 1 + short - 1,
        );
        // The target and the rectangle to compare with sit over the grid.
        expect(rectOf(q('.ni-pwalk__ref')).bottom).toBeLessThanOrEqual(
          rectOf(q('.ni-pwalk__grid-board')).top,
        );
        // Building the reference itself, turned to lie down, and checking it: wrong.
        await press(c.template, 'w-more', long);
        await press(c.template, 'h-more', short - 1);
        expect(q('.ni-pwalk__grid-board').dataset.size).toBe(`${long}x${short}`);
        fitState.responses.length = 0;
        await userEvent.click(q('.ni-check button, button.ni-check'));
        await settle(c.template);
        const response = fitState.responses.at(-1) as ResponseValue;
        expect(response).toEqual({ kind: 'state', value: { w: long, h: short } });
        expect(engine.checkResponse(item, response).correct).toBe(false);
      }
    });

    it('a missing side: the fence as the engine draws it, the "?" beside its side, nothing along it to count', async () => {
      for (const mode of MODES) {
        const c: FitCase = { template: 'MEA.11.t1', seed: 1, mode, viewport: PORTRAIT_VIEWPORT };
        const { item, m } = await renderCase(c);
        expect(findings(m)).toEqual([]);
        const config = configOf(item);
        const gap = config.polygon.sides.indexOf(null);
        expect(gap).toBeGreaterThanOrEqual(0);
        expect(q(`[data-label-side="${gap}"]`).textContent).toBe('?');
        // No grid, and no mark along any side: the only lines are the sides and the plaques' posts,
        // the only dots the corners' posts (and a leader's dot, where a notch needs one).
        const n = config.polygon.sides.length;
        const svg = q('.ni-pwalk__fence svg');
        expect(svg.querySelector('.ni-pwalk__grid')).toBeNull();
        expect(svg.querySelectorAll('line').length).toBe(
          n + svg.querySelectorAll('.ni-pwalk__post-link').length,
        );
        expect(svg.querySelectorAll('circle.ni-pwalk__post').length).toBe(n);
        // The drawing is the engine's polygon at one scale (unchanged from landscape): each drawn
        // side is its length in the same px per unit.
        const resolved = engine.resolvedSides(item.widget as never) as number[];
        const lens = [...svg.querySelectorAll<SVGLineElement>('line.ni-pwalk__side')].map((l) =>
          Math.hypot(
            l.x2.baseVal.value - l.x1.baseVal.value,
            l.y2.baseVal.value - l.y1.baseVal.value,
          ),
        );
        const unit = (lens[0] as number) / (resolved[0] as number);
        for (const [i, len] of lens.entries()) {
          expect(len, `side ${i}`).toBeCloseTo((resolved[i] as number) * unit, 3);
        }
        expectPortraitColumn(`missing side ${mode}`);
        expectTargetsGapsCentred(mode, `missing side ${mode}`);
      }
    });

    it.each([
      ['MEA.11.t1', 'k'],
      ['MEA.11.t1', 'g1-up'],
      ['MEA.06.t2', 'k'],
    ] as const)(
      'a wrong try with the longest hint (%s, %s): the line, the fence, the typed try and Check all fit',
      async (template, mode) => {
        const c: FitCase = { template, seed: 1, mode, viewport: PORTRAIT_VIEWPORT };
        const { item, response, bubble, m } = await checkAfterMiss(c, async () => {
          await pressPadKey(wrongDigit(itemOf(c)));
        });
        expect(response).toEqual({ kind: 'number', value: Number(wrongDigit(item)) });
        expect(engine.checkResponse(item, response as ResponseValue).correct).toBe(false);
        expect(bubble?.clippedPx, 'px of the bubble clipped').toBe(0);
        expect(bubble?.wordsClippedPx, "px of the bubble's words cut off").toBe(0);
        expect(typedAnswer(), 'the wrong try stays typed').toBe(wrongDigit(item));
        expect(findings(m)).toEqual([]);
        expectPortraitColumn(`${template} ${mode} after a miss`);
      },
    );

    it('a wrong rectangle with the longest hint (MEA.14.t2, k): everything fits, the rectangle stays', async () => {
      const c: FitCase = { template: 'MEA.14.t2', seed: 1, mode: 'k', viewport: PORTRAIT_VIEWPORT };
      const { item, response, m } = await checkAfterMiss(c, async () => {
        await press(c.template, 'w-more', 1);
      });
      expect(response).toEqual({ kind: 'state', value: { w: 1, h: 1 } });
      expect(engine.checkResponse(item, response as ResponseValue).correct).toBe(false);
      expect(q('.ni-pwalk__grid-board').dataset.size).toBe('1x1');
      expect(findings(m)).toEqual([]);
    });

    it.each([
      ['MEA.11.t1', 'g1-up'],
      ['MEA.11.t1', 'k'],
    ] as const)(
      'rotation with a partial answer keeps the typed digit and the focused key (%s, %s)',
      async (template, mode) => {
        const typed: string[] = [];
        const layouts: string[] = [];
        const { lost, m } = await checkRotation(
          { template, seed: 1, mode },
          async () => pressPadKey('7'),
          {
            // Reads only: the box's text and the layout in each orientation.
            each: (viewport) => {
              typed.push(`${viewport} ${typedAnswer()}`);
              layouts.push(`${viewport} ${q('.ni-pwalk').dataset.portrait ?? 'landscape'}`);
            },
          },
        );
        expect(lost).toEqual([]);
        expect(typed).toEqual(['1280x800 7', '800x1280 7', '1280x800 7']);
        expect(layouts).toEqual(['1280x800 landscape', '800x1280 true', '1280x800 landscape']);
        // The focused key is the one pressed (checkRotation compares the element itself).
        expect((document.activeElement as HTMLElement | null)?.dataset.key).toBe('7');
        for (const { viewport, m: at } of m) expect(findings(at), viewport).toEqual([]);
      },
    );

    it.each(MODES)(
      'rotation mid-design keeps the rectangle and the focused stepper (MEA.14.t1 seed 3, %s)',
      async (mode) => {
        const { lost, m } = await checkRotation(
          { template: 'MEA.14.t1', seed: 3, mode },
          async () => {
            await press('MEA.14.t1', 'w-more', 4);
            await press('MEA.14.t1', 'h-more', 1);
          },
        );
        // The rectangle (the board's aria-valuenow) and the focused stepper survive both turns.
        expect(lost).toEqual([]);
        for (const { viewport, m: at } of m) expect(findings(at), viewport).toEqual([]);
        expect(q('.ni-pwalk__grid-board').dataset.size).toBe('4x2');
        expect((document.activeElement as HTMLElement | null)?.dataset.step).toBe('h-more');
      },
    );
  },
);

describe('perimeter-walk layout fit at 960x600 and 1280x800, the audit cases unchanged (#262)', () => {
  it.each(
    ['960x600', '1280x800'].flatMap((viewport) =>
      AUDIT.flatMap((t) => MODES.map((mode) => [viewport, t, mode] as const)),
    ),
  )('%s %s in %s: fits, and keeps the landscape layout', async (viewport, template, mode) => {
    const { m } = await renderCase({ template, seed: 1, mode, viewport });
    expect(findings(m)).toEqual([]);
    expectLandscapeAsBefore(`${template} ${mode} ${viewport}`);
    expectTargetsGapsCentred(mode, `${template} ${mode} ${viewport}`);
  });
});
