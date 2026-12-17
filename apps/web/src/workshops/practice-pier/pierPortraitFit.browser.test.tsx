// The portrait fit sweep (#260): at 800 × 1280 (06 §1), every template in its own age mode and
// every grade 1 to 3 template in kindergarten mode (a kindergartner can meet any of them:
// pierKFitAllowlist.ts), on the seeds it is given (`VITE_FIT_SEEDS`; CI plays 1 to 9 across its
// `stories (portrait …)` jobs). Each screen is measured on five conditions separately (scroll width,
// scroll height, nested scrolling, controls outside the room, pieces under their floor) plus the
// legibility bars, with Check's painted edge compared with its bounds in the same frame
// (`pierFitHarness.tsx`). A screen that breaks must be listed with exactly the kinds it breaks on
// that seed (`pierPortraitFitTracking.ts`); a listed seed that fits fails too.
//
// The scenario checks the harness exports (a full mat, the longest hint after a miss, rotation with
// a partial answer) run here on one widget each; a widget's own fix adds its cases in its own file.
import * as engine from '@number-island/engine';
import type { GeneratedItem, ItemTemplate, ResponseValue } from '@number-island/shared';
import type { AgeMode } from '@number-island/ui';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { fitAllowance } from './pierFitAllowlist';
import {
  CASES,
  checkAfterMiss,
  checkFullMat,
  checkRotation,
  content,
  emitMeasurement,
  type FitCase,
  type FitMeasurement,
  findings,
  itemOf,
  kindsOf,
  ONLY,
  PORTRAIT_VIEWPORT,
  pressPadKey,
  renderCase,
  SEEDS,
  SLACK_PX,
  seedsFor,
  settle,
  setupFitHarness,
  setViewport,
  show,
  takeStyleConflictWarnings,
  tapUntilDisabled,
  widgetState,
} from './pierFitHarness';
import { type FitKind, trackedKinds } from './pierPortraitFitTracking';

setupFitHarness();

const K_GRADES = new Set(['1', '2', '3']);

/** The templates a pass plays, in id order; a format without a widget has nothing to fit. */
function templatesOf(pass: 'own' | 'k'): ItemTemplate[] {
  const { graph } = content.store;
  return Object.values(graph.templates)
    .filter((t) => fitAllowance(t, '960x600')?.kind !== 'no-widget')
    .filter((t) => pass === 'own' || K_GRADES.has(graph.skills[t.skillId]?.grade ?? ''))
    .filter((t) => !ONLY || ONLY.includes(t.format) || ONLY.includes(t.id))
    .filter((t) => !CASES || CASES.has(t.id))
    .sort((a, b) => a.id.localeCompare(b.id));
}

const modeOf = (template: ItemTemplate, pass: 'own' | 'k'): AgeMode =>
  pass === 'k' || content.store.graph.skills[template.skillId]?.grade === 'K' ? 'k' : 'g1-up';

const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

describe(`portrait fit at ${PORTRAIT_VIEWPORT}, the sweep (#260)`, () => {
  it.for([
    ['every template in its own mode', 'own'],
    ['every grade 1 to 3 template in kindergarten mode', 'k'],
  ] as const)(
    '%s: each screen breaks exactly what the tracking list says, on every seed played',
    { timeout: 450_000 * SEEDS.length },
    async ([, pass], ctx) => {
      const templates = templatesOf(pass);
      // A local filter may pick templates for one pass only (a kindergarten template has no
      // kindergarten-mode companion): the other is skipped, so it plays nothing and says so. A
      // filter that picks nothing for either pass fails.
      if ((ONLY || CASES) && templates.length === 0) {
        expect(
          templatesOf('own').length + templatesOf('k').length,
          'templates the local filter picks',
        ).toBeGreaterThan(0);
        ctx.skip();
      }
      takeStyleConflictWarnings();
      if (!ONLY && !CASES) expect(templates.length).toBeGreaterThan(pass === 'own' ? 800 : 600);
      const unlisted: string[] = [];
      const stale: string[] = [];
      let tracked = 0;
      let fit = 0;
      for (const template of templates) {
        const mode = modeOf(template, pass);
        for (const seed of seedsFor(template.id)) {
          const c: FitCase = { template: template.id, seed, mode, viewport: PORTRAIT_VIEWPORT };
          const { m } = await renderCase(c);
          emitMeasurement(c, m);
          const kinds = kindsOf(m);
          const listed = trackedKinds(template.id, mode, seed);
          const at = `${template.id} (${template.format}) ${mode} seed ${seed}`;
          if (m.fallback) {
            unlisted.push(`${at}: ${findings(m).join('; ')}`);
          } else if (kinds.length === 0) {
            if (listed) stale.push(`${at} fits: remove it (listed ${listed.join(', ')})`);
            else fit += 1;
          } else if (!listed) {
            unlisted.push(`${at}: ${findings(m).join('; ')}`);
          } else if (!same(kinds, listed)) {
            const added = kinds.filter((k) => !listed.includes(k));
            const gone = listed.filter((k) => !kinds.includes(k));
            if (added.length > 0)
              unlisted.push(`${at}: also ${added.join(', ')}: ${findings(m).join('; ')}`);
            if (gone.length > 0) stale.push(`${at} no longer breaks ${gone.join(', ')}`);
          } else {
            tracked += 1;
          }
        }
      }
      console.info(
        `portrait sweep (${pass}) at ${PORTRAIT_VIEWPORT}, seeds ${CASES ? 'VITE_FIT_CASES' : SEEDS.join(',')}: ${templates.length} templates, ${fit} screens fit, ${tracked} tracked, ${unlisted.length} new, ${stale.length} stale`,
      );
      if (import.meta.env.VITE_FIT_KLIST === '1') {
        console.info(`PORTRAITLIST ${pass} ${JSON.stringify(unlisted)}`);
      }
      expect(
        unlisted,
        'portrait screens that break what pierPortraitFitTracking.ts does not list',
      ).toEqual([]);
      expect(stale, 'listed portrait screens that fit now: retire them').toEqual([]);
      // A sweep that plays nothing is no sweep.
      expect(fit + tracked, 'portrait screens played').toBeGreaterThan(0);
      expect(
        takeStyleConflictWarnings(),
        'React style-conflict warnings during the sweep (a shorthand with its longhand)',
      ).toEqual([]);
    },
  );
});

// ---------- the scenario checks, one widget each (#260) ----------

/** The first seed whose item `pick` accepts. */
function seedWhere(templateId: string, pick: (item: GeneratedItem) => boolean): number {
  const template = content.store.graph.templates[templateId] as ItemTemplate;
  for (let seed = 1; seed < 5000; seed += 1) {
    if (pick(engine.generateItem(template, seed))) return seed;
  }
  throw new Error(`${templateId}: no such item in 5000 seeds`);
}

/** A digit that is not the answer's first digit (a wrong try, or a partial answer that is not it). */
function wrongDigit(item: GeneratedItem): string {
  const first = item.answer.kind === 'number' ? String(item.answer.value)[0] : undefined;
  return first === '7' ? '8' : '7';
}

const tradeCount = (column: string) =>
  document.querySelectorAll(`.ni-btt__mat [data-piece^="${column}-"]`).length;

// The scenario and warning checks play no seeds of their own: CI's portrait shards run them
// once, in the shard whose seeds include 1 (as a local run on the default seed does).
describe.runIf(SEEDS.includes(1))(
  `portrait fit at ${PORTRAIT_VIEWPORT}, the scenario checks (#260)`,
  () => {
    it("the audit's case: Check's bounds and painted edge on MDA.07.t1 seed 4 in grade 1+, from one frame", async () => {
      const c: FitCase = {
        template: 'MDA.07.t1',
        seed: 4,
        mode: 'g1-up',
        viewport: PORTRAIT_VIEWPORT,
      };
      const { m } = await renderCase(c);
      const edge = m.check;
      expect(edge, "Check's edge, measured").toBeDefined();
      if (!edge?.painted) throw new Error('Check is not drawn at all');
      // The screen breaks on exactly what the tracking list says (nothing, once #263 retires it).
      const tracked = trackedKinds(c.template, c.mode, c.seed) ?? [];
      expect(kindsOf(m)).toEqual([...tracked]);
      // Bounds and painted edge from the same frame, the stage unscrolled. What of Check is not
      // drawn is what its box reaches past the room, the clip the stage paints to.
      expect(edge.scrollTop, 'the stage is not scrolled').toBe(0);
      const notDrawn = edge.bounds.bottom - edge.painted.bottom;
      expect(edge.clippedPx, 'px of Check not drawn').toBeCloseTo(Math.max(0, notDrawn), 1);
      expect(edge.clippedPx, "what of Check's box is past the room").toBeCloseTo(
        Math.max(0, edge.beyondRoomPx),
        0,
      );
      if (tracked.includes('outside')) {
        // As listed when #260 landed: Check laid out past the room and drawn cut off there.
        expect(notDrawn, 'px of Check not drawn').toBeGreaterThan(SLACK_PX);
        expect(m.outside.controls).toContain('Check');
        expect(m.outside.px).toBeGreaterThanOrEqual(edge.clippedPx);
      } else {
        expect(notDrawn, 'px of Check not drawn').toBeLessThanOrEqual(SLACK_PX);
        expect(edge.hit, 'a press on Check reaches it').toBe(true);
      }
    });

    // Each scenario's kinds as measured on main: a later fix that makes it fit changes its line
    // here in the same change, as for the sweep's tracking list.
    it('a full mat: base-ten-trade 999 split to its caps (PV.16.t2, grade 1+)', async () => {
      const seed = seedWhere('PV.16.t2', (item) => item.params.n === 999);
      const c: FitCase = { template: 'PV.16.t2', seed, mode: 'g1-up', viewport: PORTRAIT_VIEWPORT };
      const { m } = await checkFullMat(c, async () => {
        await tapUntilDisabled(c.template, '[data-trade="trade-hundreds-tens"]');
        await tapUntilDisabled(c.template, '[data-trade="trade-tens-ones"]');
      });
      // The mat is full: a hundred split to ten tens, a ten to ten ones, each column at its cap.
      expect([tradeCount('hundreds'), tradeCount('tens'), tradeCount('ones')]).toEqual([8, 18, 19]);
      expect(findings(m)).toEqual([]);
    });

    it('the longest hint after a miss: a wrong number typed, the cue and the line (ADD.06.t1, grade 1+)', async () => {
      const c: FitCase = {
        template: 'ADD.06.t1',
        seed: 1,
        mode: 'g1-up',
        viewport: PORTRAIT_VIEWPORT,
      };
      const { item, line, response, bubble, m } = await checkAfterMiss(c, async () => {
        await pressPadKey(wrongDigit(itemOf(c)));
      });
      // Check sent the wrong try, and it is wrong.
      expect(response, 'what Check sent').toEqual({
        kind: 'number',
        value: Number(wrongDigit(item)),
      });
      expect(engine.checkResponse(item, response as ResponseValue).correct).toBe(false);
      expect(line, 'the item has a hint or solution line').toBeDefined();
      expect(
        document.querySelector('[data-look-again="true"]'),
        'the look-again cue',
      ).not.toBeNull();
      // The bubble says the line, all of it painted, none of its words cut off.
      expect(bubble?.expected, 'the line has words').not.toBe('');
      expect(bubble?.text, "the bubble's words").toBe(bubble?.expected);
      expect(bubble?.clippedPx, 'px of the bubble clipped').toBe(0);
      expect(bubble?.wordsClippedPx, "px of the bubble's words cut off").toBe(0);
      expect(bubble?.hidden, "what hides the bubble's words").toBeNull();
      // The wrong try is still on the widget under the line.
      expect(widgetState()).toContain(wrongDigit(item));
      expect(findings(m)).toEqual([]);
    });

    /**
     * What each rotation case is known to break, as measured on main when #260 landed: what the
     * round trip loses (lines matched from their start), what the portrait screen breaks, and what
     * the landscape screen breaks once back from portrait. A case absent here must lose nothing,
     * fit landscape both times and break in portrait only as the sweep tracks its first screen. A
     * listed break that stops happening fails too, so the line goes with the fix.
     */
    const KNOWN: Readonly<
      Record<
        string,
        { lost: readonly string[]; portrait: readonly FitKind[]; back: readonly string[] }
      >
    > = {
      // The K trading widget keeps the layout it chose for the first mat until the room changes.
      // After the room changes it plans again for 18 ones, where K's 80 px parts fit no arrangement,
      // and takes grade 1's sizes (the owner's 64 px exception names 960 × 600 only): its buttons
      // are 64 px in portrait and back at 1280 × 800, where it lays the tray out beside the mat
      // instead of in two steps. The pad is a different element in each layout, so the key that
      // had focus is unmounted and focus falls to the page; the typed answer, the mat and the tray
      // are kept. The base-ten-trade layout work is #263.
      'MDA.07.t1': {
        lost: [
          'at 800x1280: focus moved from button "4" to body',
          'at 1280x800: focus moved from button "4" to body',
        ],
        portrait: ['scroll-height', 'outside', 'small'],
        back: ['small: target 64 px (ni-btn)'],
      },
    };

    /**
     * The trading tray's waiting pieces by place (`pending-<place>`), as drawn: what of the operand
     * is still to be added. The answer step leaves them undrawn, so the rotation check's state
     * leaves them out; the trading case compares them in each orientation that draws them.
     */
    const trayCounts = () => {
      const counts = new Map<string, number>();
      for (const el of document.querySelectorAll<HTMLElement>('[data-piece^="pending-"]')) {
        const place = (el.dataset.piece ?? '').replace(/-\d+$/, '');
        counts.set(place, (counts.get(place) ?? 0) + 1);
      }
      return JSON.stringify([...counts].sort());
    };
    let trayBefore = '';
    const trayAt: string[] = [];

    it.each([
      // A typed digit on the number pad: the entry, the focused key.
      ['ADD.06.t1', 1, 'g1-up', '7', async () => pressPadKey('7')],
      // The audit's trading case: the waiting hundred added to the mat (so the tray is no longer
      // the operand it started as), a ten split, then a digit typed.
      [
        'MDA.07.t1',
        4,
        'k',
        '4',
        async () => {
          const hundred = document.querySelector<HTMLElement>(
            '[data-place-item="pending-hundreds"]',
          );
          const column = document.querySelector<HTMLElement>('[data-place-target="col-hundreds"]');
          if (!hundred || !column) throw new Error('no waiting hundred, or no hundreds column');
          await userEvent.click(hundred);
          await userEvent.click(column);
          await settle('MDA.07.t1');
          if (document.querySelector('[data-place-item="pending-hundreds"]')) {
            throw new Error('the waiting hundred was not added');
          }
          const trade = document.querySelector<HTMLElement>('[data-trade="trade-tens-ones"]');
          if (!trade) throw new Error('no tens-to-ones trade');
          await userEvent.click(trade);
          await settle('MDA.07.t1');
          trayBefore = trayCounts();
          // A short room shows the mat and the pad in two steps: Next brings the pad.
          const next = document.querySelector<HTMLElement>(
            '.ni-btt__stepbtn[data-cue="next"] button',
          );
          if (next) {
            await userEvent.click(next);
            await settle('MDA.07.t1');
          }
          await pressPadKey('4');
        },
      ],
    ] as const)(
      'rotation with a partial answer keeps the typed input, focus and the mat (%s seed %s, %s)',
      async (template, seed, mode, digit, act) => {
        trayAt.length = 0;
        const { lost, m } = await checkRotation({ template, seed, mode }, act, {
          each: (viewport) => {
            // A two-step answer step draws no tray; it is checked on the pieces step at the end.
            const answerStep = document.querySelector('.ni-btt__stepbtn[data-cue="back"]');
            const tray = trayCounts();
            trayAt.push(`${viewport} ${tray === '[]' && answerStep ? 'on the answer step' : tray}`);
          },
        });
        const known = KNOWN[template] ?? {
          lost: [],
          portrait: trackedKinds(template, mode, seed) ?? [],
          back: [],
        };
        expect(
          lost.map((l) => known.lost.find((k) => l.startsWith(k)) ?? l),
          'what the rotation lost',
        ).toEqual(known.lost);
        // The typed digit is part of the state that was kept.
        const typed = (JSON.parse(widgetState()) as { typed: string[] }).typed.join(' ');
        expect(typed, 'the typed answer after the round trip').toContain(digit);
        const [from, to, back] = m;
        expect(findings(from?.m as FitMeasurement), 'landscape before').toEqual([]);
        expect(kindsOf(to?.m as FitMeasurement), 'portrait').toEqual([...known.portrait]);
        expect(findings(back?.m as FitMeasurement), 'landscape after').toEqual([...known.back]);
        if (template === 'MDA.07.t1') {
          // What still waits in the tray came through too, the hundred already added staying out of
          // it: each orientation after the first that draws the tray draws the same pieces as before
          // the rotation, and a two-step answer step shows them on its pieces step. (The first
          // landscape screen is the answer step the digit was typed on.)
          expect(trayBefore, 'pieces waiting before the rotation').not.toBe('[]');
          expect(trayBefore, 'the added hundred is out of the tray').not.toContain('hundreds');
          for (const at of trayAt.slice(1)) {
            if (!at.endsWith('on the answer step')) {
              expect(at, 'pieces waiting after the turn').toBe(`${at.split(' ')[0]} ${trayBefore}`);
            }
          }
          const back = document.querySelector<HTMLElement>(
            '.ni-btt__stepbtn[data-cue="back"] button',
          );
          if (back) {
            await userEvent.click(back);
            await settle(template);
          }
          expect(trayCounts(), 'pieces waiting at the end, on the step that shows them').toBe(
            trayBefore,
          );
        }
      },
    );
  },
);

describe.runIf(SEEDS.includes(1))(
  `portrait fit at ${PORTRAIT_VIEWPORT}, React's style-conflict warning on its own (#260)`,
  () => {
    it('make-set frames that change their grid on rerender warn of no shorthand beside its longhand', async () => {
      takeStyleConflictWarnings();
      const { graph } = content.store;
      const templates = Object.values(graph.templates).filter((t) => t.format === 'make-set');
      let grids = 0;
      for (const template of templates) {
        for (const seed of [1, 2, 3]) {
          await setViewport(PORTRAIT_VIEWPORT);
          show(itemOf({ template: template.id, seed }), 'k');
          // Then rotated and back: the frames rerender with other columns, the item unchanged.
          for (const viewport of [PORTRAIT_VIEWPORT, '1280x800', PORTRAIT_VIEWPORT]) {
            await setViewport(viewport);
            await settle(template.id);
            const frames = document.querySelector<HTMLElement>('.ni-mset__frames');
            if (frames && getComputedStyle(frames).display === 'grid') grids += 1;
          }
        }
      }
      expect(grids, 'some frames laid out as a grid (the columnGap path)').toBeGreaterThan(0);
      expect(takeStyleConflictWarnings()).toEqual([]);
    });
  },
);
