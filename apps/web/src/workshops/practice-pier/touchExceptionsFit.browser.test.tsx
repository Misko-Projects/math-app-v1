// The touch-target exceptions, measured (06 §4, #268). Every row of TOUCH_TARGET_EXCEPTIONS (and so
// of 06 §4's table, `pierKFitAllowlist.test.ts`) is played on each template it names, in the state
// it names, on the first seed of 1 to 9 that draws its control under the age mode's floor:
// - it is still needed (a row no screen needs fails: remove it here and from the spec);
// - the control holds the row's floor, and keeps 12 px from every other control (an exception
//   lowers a size, never a gap);
// - the same case is not excused anywhere else: at 1024 × 768, 1280 × 800 and 800 × 1280 in the
//   same mode, and at 960 × 600 in the other mode, the control holds its mode's own floor, unless
//   KNOWN_TOUCH_DEFECTS records that seed's miss (a defect with an owner, not an exception).
// The trading check below holds the trading entries of KNOWN_TOUCH_DEFECTS exactly: every trading
// template, seed and supported size in kindergarten mode, so a known defect that is fixed fails
// (remove it) and one that spreads fails too.
// The sweeps (`pierFit.browser.test.tsx`) match every control of every screen against the lists;
// this file proves the lists are no longer than they must be. Seedless: it plays its own seeds.
import type { ItemTemplate, TemplateId } from '@number-island/shared';
import type { AgeMode } from '@number-island/ui';
import { describe, expect, it } from 'vitest';
import {
  CONTROLS,
  content,
  itemOf,
  settle,
  setupFitHarness,
  setViewport,
  show,
  stageEl,
  targetSizes,
} from './pierFitHarness';
import {
  excusedTarget,
  isKnownTouchDefect,
  KNOWN_DEFECT_SLACK_PX,
  KNOWN_TOUCH_DEFECTS,
  TOUCH_SLACK_PX,
  TOUCH_TARGET_EXCEPTIONS,
  TOUCH_TARGET_PX,
  type TouchScreen,
  type TouchTargetException,
} from './pierKFitAllowlist';

setupFitHarness();

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
/** 06 §4's spacing between independent actions. */
const GAP_PX = 12;

/** The templates a row is played on: its own, or each grade 1 to 3 template of its format. */
function templatesOf(e: TouchTargetException): ItemTemplate[] {
  const { graph } = content.store;
  const all = Object.values(graph.templates).filter((t) => t.format === e.format);
  const ids: readonly TemplateId[] | null = e.templates === 'every' ? null : e.templates;
  return all
    .filter((t) => (ids ? ids.includes(t.id) : graph.skills[t.skillId]?.grade !== 'K'))
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** Shows a case on its first screen; the stage, settled. */
async function render(
  template: ItemTemplate,
  seed: number,
  mode: AgeMode,
  viewport: string,
): Promise<HTMLElement> {
  await setViewport(viewport);
  show(itemOf({ template: template.id, seed }), mode);
  await settle(template.id);
  const stage = stageEl();
  if (!stage) throw new Error(`${template.id} seed ${seed}: no stage`);
  return stage;
}

/**
 * A two-step trading layout's answer step (the pad), reached by its Next; the stage, settled, or
 * null when the screen has no second step.
 */
async function answerStep(template: ItemTemplate): Promise<HTMLElement | null> {
  const next = document.querySelector<HTMLButtonElement>(
    '.ni-btt__stepbtn[data-cue="next"] button',
  );
  if (!next) return null;
  next.click();
  await settle(template.id);
  return stageEl();
}

/** Shows a case in a row's state; the stage, settled. */
async function renderIn(
  template: ItemTemplate,
  seed: number,
  mode: AgeMode,
  viewport: string,
  state: TouchTargetException['state'],
): Promise<HTMLElement> {
  const first = await render(template, seed, mode, viewport);
  if (state === 'first') return first;
  return (await answerStep(template)) ?? first;
}

/** The smallest hit side of `control` on the stage, or null when it is not drawn. */
const smallest = (stage: HTMLElement, control: string): number | null => {
  const sizes = targetSizes(stage)
    .filter((t) => t.what === control)
    .map((t) => t.px);
  return sizes.length ? Math.min(...sizes) : null;
};

/**
 * Each pair of controls a pointer can hit that are closer than 12 px, both axes, by the pair's
 * first classes in name order (`ni-btn ni-btt__pad`), with the least clear space between such a
 * pair. One inside the other (a key inside its pad, a piece resting in its drop zone) is not a gap.
 */
function closePairs(stage: HTMLElement): Map<string, number> {
  const out = new Map<string, number>();
  const widget = stage.querySelector<HTMLElement>('.ni-widget');
  if (!widget) return out;
  const controls = [...widget.querySelectorAll<HTMLElement>(CONTROLS)]
    .map((el) => ({
      el,
      r: el.getBoundingClientRect(),
      name: el.getAttribute('class')?.split(' ')[0] || el.tagName.toLowerCase(),
    }))
    .filter(
      ({ el, r }) => r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden',
    );
  const inside = (a: DOMRect, b: DOMRect) =>
    a.left >= b.left - 0.5 &&
    a.right <= b.right + 0.5 &&
    a.top >= b.top - 0.5 &&
    a.bottom <= b.bottom + 0.5;
  for (const [i, a] of controls.entries()) {
    for (const b of controls.slice(i + 1)) {
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (inside(a.r, b.r) || inside(b.r, a.r)) continue;
      const gap = Math.max(
        a.r.left - b.r.right,
        b.r.left - a.r.right,
        a.r.top - b.r.bottom,
        b.r.top - a.r.bottom,
      );
      if (gap >= GAP_PX - TOUCH_SLACK_PX) continue;
      const pair = [a.name, b.name].sort().join(' ');
      out.set(pair, Math.min(Math.round(gap * 10) / 10, out.get(pair) ?? Number.POSITIVE_INFINITY));
    }
  }
  return out;
}

/** The least clear space between a `control` and any other control near it, if under 12 px. */
function crowding(stage: HTMLElement, control: string): string | null {
  const near = [...closePairs(stage)].filter(([pair]) => pair.split(' ').includes(control));
  if (near.length === 0) return null;
  const [pair, px] = near.reduce((a, b) => (b[1] < a[1] ? b : a));
  return `${px} px (${pair})`;
}

describe('touch exceptions layout fit at 960x600, each written exception exactly where it is needed (#268)', () => {
  it.each(TOUCH_TARGET_EXCEPTIONS.map((e) => [`${e.format} ${e.control} (${e.mode})`, e] as const))(
    '%s: needed, at its floor, 12 px from its neighbours, and nowhere else',
    { timeout: 600_000 },
    async (_name, e) => {
      const floor = TOUCH_TARGET_PX[e.mode];
      const templates = templatesOf(e);
      expect(templates.length, 'templates the row names').toBeGreaterThan(0);
      const notNeeded: string[] = [];
      const under: string[] = [];
      const crowded: string[] = [];
      const elsewhere = new Map<string, number>();
      let needed = 0;
      for (const template of templates) {
        // The first seed that draws the control under its mode's floor.
        let witness: number | null = null;
        for (const seed of SEEDS) {
          const stage = await renderIn(template, seed, e.mode, e.viewport, e.state);
          const px = smallest(stage, e.control);
          if (px === null || px >= floor - TOUCH_SLACK_PX) continue;
          witness = seed;
          if (px < e.floorPx - TOUCH_SLACK_PX)
            under.push(`${template.id} seed ${seed}: ${px} px, under ${e.floorPx}`);
          const crowd = crowding(stage, e.control);
          if (crowd) crowded.push(`${template.id} seed ${seed}: ${crowd}`);
          break;
        }
        if (witness === null) {
          // An `every` row needs one template that needs it; a named template must need it.
          if (e.templates !== 'every') notNeeded.push(template.id);
          continue;
        }
        needed += 1;
        // The same case anywhere else: its mode's own floor, unless a known defect records it.
        const others: [string, AgeMode][] = [
          ['1024x768', e.mode],
          ['1280x800', e.mode],
          ['800x1280', e.mode],
          [e.viewport, e.mode === 'k' ? 'g1-up' : 'k'],
        ];
        for (const [viewport, mode] of others) {
          const stage = await renderIn(template, witness, mode, viewport, e.state);
          const px = smallest(stage, e.control);
          if (px === null || px >= TOUCH_TARGET_PX[mode] - TOUCH_SLACK_PX) continue;
          const screen = { viewport, mode, template: template.id };
          if (isKnownTouchDefect(screen, witness, `target ${e.control}`, px)) continue;
          const key = `${template.id} seed ${witness} at ${viewport} (${mode})`;
          elsewhere.set(key, Math.round(px * 10) / 10);
        }
      }
      expect(needed, `${e.format} ${e.control}: no template needs it any more`).toBeGreaterThan(0);
      expect(notNeeded, 'named templates that hold the mode’s floor: remove them').toEqual([]);
      expect(under, 'controls under the exception’s floor').toEqual([]);
      expect(crowded, 'excused controls closer than 12 px to another control').toEqual([]);
      expect(
        Object.fromEntries(elsewhere),
        `${e.control} under its mode’s floor at another viewport or in the other mode`,
      ).toEqual({});
    },
  );
});

/** Every size the trading check plays: the supported sizes and the adjacent 1024 × 768. */
const TRADING_VIEWPORTS = ['960x600', '1024x768', '1280x800', '800x1280'] as const;

describe('trading known defects layout fit at 960x600, 1024x768, 1280x800 and 800x1280 in kindergarten mode, no more and no fewer (#268)', () => {
  it('every trading template on seeds 1 to 9, first screen and answer step: only the known defects, none smaller', {
    timeout: 900_000,
  }, async () => {
    const { graph } = content.store;
    const templates = Object.values(graph.templates)
      .filter((t) => t.format === 'base-ten-trade')
      .sort((a, b) => a.id.localeCompare(b.id));
    const ids = new Set<TemplateId>(templates.map((t) => t.id));
    expect(templates.length).toBeGreaterThan(10);
    // What the screens break, by `<viewport> <template> seed <n>: <what>`, at its least.
    const seen = new Map<string, number>();
    const note = (key: string, px: number) =>
      seen.set(key, Math.min(px, seen.get(key) ?? Number.POSITIVE_INFINITY));
    for (const viewport of TRADING_VIEWPORTS) {
      for (const template of templates) {
        for (const seed of SEEDS) {
          const screen: TouchScreen = {
            viewport,
            mode: 'k',
            format: template.format,
            template: template.id,
          };
          const first = await render(template, seed, 'k', viewport);
          const stages: (HTMLElement | null)[] = [first];
          const measure = (stage: HTMLElement) => {
            const at = `${viewport} ${template.id} seed ${seed}: `;
            for (const t of targetSizes(stage)) {
              if (t.px >= TOUCH_TARGET_PX.k - TOUCH_SLACK_PX) continue;
              if (excusedTarget(screen, t.what, t.px)) continue;
              note(`${at}target ${t.what}`, Math.round(t.px * 10) / 10);
            }
            for (const [pair, px] of closePairs(stage)) note(`${at}gap ${pair}`, px);
          };
          measure(first);
          stages.push(await answerStep(template));
          if (stages[1]) measure(stages[1]);
        }
      }
    }
    const known = new Map<string, number>();
    for (const d of KNOWN_TOUCH_DEFECTS) {
      if (d.mode !== 'k' || !ids.has(d.template)) continue;
      for (const [seed, px] of Object.entries(d.seeds))
        known.set(`${d.viewport} ${d.template} seed ${seed}: ${d.what}`, px);
    }
    if (import.meta.env.VITE_FIT_KLIST === '1')
      console.info(`TRADINGLIST ${JSON.stringify(Object.fromEntries(seen))}`);
    expect(
      [...seen].filter(([k]) => !known.has(k)).map(([k, px]) => `${k} ${px} px`),
      'trading screens under 06 §4 that KNOWN_TOUCH_DEFECTS does not record',
    ).toEqual([]);
    expect(
      [...known.keys()].filter((k) => !seen.has(k)),
      'known trading defects that hold 06 §4 now: remove them from KNOWN_TOUCH_DEFECTS',
    ).toEqual([]);
    expect(
      [...seen]
        .filter(([k, px]) => known.has(k) && px < (known.get(k) ?? 0) - KNOWN_DEFECT_SLACK_PX)
        .map(([k, px]) => `${k} ${px} px, recorded ${known.get(k)} px`),
      'known trading defects drawn smaller than recorded',
    ).toEqual([]);
  });
});
