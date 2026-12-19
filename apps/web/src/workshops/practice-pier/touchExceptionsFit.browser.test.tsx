// The touch-target exceptions, measured (06 §4, #268). Every row of TOUCH_TARGET_EXCEPTIONS (and so
// of 06 §4's table, `pierKFitAllowlist.test.ts`) is played on each template it names, in the state
// it names, on the first seed of 1 to 9 that draws its control under the age mode's floor:
// - it is still needed (a row no screen needs fails: remove it here and from the spec);
// - the control holds the row's floor, and keeps 12 px from every other control (an exception
//   lowers a size, never a gap);
// - a band (the clock's rows) is played at both its corners, and must be needed at each;
// - the same case is not excused anywhere else: one pixel past a band in width and in height, at
//   1024 × 768, 1280 × 800 and 800 × 1280 in the same mode, and at 960 × 600 in the other mode,
//   the control holds its mode's own floor, unless KNOWN_TOUCH_DEFECTS records that seed's miss
//   (a defect with an owner, not an exception).
// The clock's keys hold 80 px, on the empty screen and with a full answer typed, at the sizes
// around its two bands (1039 × 600, 960 × 606, 1024 × 640, 1100 × 600 and the others), and 78 px
// only inside a band, for the typed time with and without the minute lens.
// The trading check below holds the trading entries of KNOWN_TOUCH_DEFECTS exactly: every trading
// template in kindergarten mode, on seeds 1 to 9 at the supported sizes and the short or narrow
// landscape rooms where its fit turns on the numbers, and on two seeds where measured all nine
// agree, so a known defect that is fixed fails (remove it) and one that spreads fails too. Where
// nothing is recorded (1024 × 768, 1280 × 800, 1440 × 900, 1366 × 650 and portrait) it holds 80 px.
// The sweeps (`pierFit.browser.test.tsx`) match every control of every screen against the lists;
// this file proves the lists are no longer than they must be. Seedless: it plays its own seeds.
import type { ItemTemplate, TemplateId } from '@number-island/shared';
import type { AgeMode } from '@number-island/ui';
import { describe, expect, it } from 'vitest';
import {
  CONTROLS,
  content,
  findings,
  itemOf,
  measureScreen,
  pressPadKey,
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

/**
 * Shows a case in a row's state; the stage, settled, and the state it reached: a layout drawn in one
 * step has no answer step, and shows its pad on the first screen.
 */
async function renderIn(
  template: ItemTemplate,
  seed: number,
  mode: AgeMode,
  viewport: string,
  state: TouchTargetException['state'],
): Promise<{ stage: HTMLElement; state: TouchTargetException['state'] }> {
  const first = await render(template, seed, mode, viewport);
  const step = state === 'first' ? null : await answerStep(template);
  return step ? { stage: step, state } : { stage: first, state: 'first' };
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
 * pair. One inside the other in the document (a key inside its pad) is not a gap; two controls
 * drawn over each other, the same box or one inside the other's, overlap: a gap under 0.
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
  for (const [i, a] of controls.entries()) {
    for (const b of controls.slice(i + 1)) {
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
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
  it.each(
    TOUCH_TARGET_EXCEPTIONS.map(
      (e) =>
        [
          `${e.format} ${e.control} at ${e.viewport}${e.upTo ? ` to ${e.upTo}` : ''} (${e.mode}, ${e.state})`,
          e,
        ] as const,
    ),
  )(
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
      // A band is played at both corners: it must be needed at each.
      const corners = e.upTo ? [e.viewport, e.upTo] : [e.viewport];
      for (const template of templates) {
        // The first seed that draws the control under its mode's floor, at each corner.
        let witness: number | null = null;
        let missing = false;
        for (const corner of corners) {
          let found: number | null = null;
          for (const seed of SEEDS) {
            const { stage, state } = await renderIn(template, seed, e.mode, corner, e.state);
            // Only on the row's own screen.
            if (state !== e.state) continue;
            const px = smallest(stage, e.control);
            if (px === null || px >= floor - TOUCH_SLACK_PX) continue;
            found = seed;
            const at = `${template.id} seed ${seed} at ${corner}`;
            if (px < e.floorPx - TOUCH_SLACK_PX) under.push(`${at}: ${px} px, under ${e.floorPx}`);
            const crowd = crowding(stage, e.control);
            if (crowd) crowded.push(`${at}: ${crowd}`);
            break;
          }
          if (found === null) missing = true;
          witness ??= found;
        }
        if (witness === null || missing) {
          // An `every` row needs one template that needs it; a named template must need it,
          // at each corner of its band.
          if (e.templates !== 'every') notNeeded.push(template.id);
          if (witness === null) continue;
        }
        needed += 1;
        // The same case anywhere else: its mode's own floor, unless a known defect records it.
        // Beside a band, the sizes one pixel past its larger corner in width and in height.
        const past: [string, AgeMode][] = [];
        if (e.upTo) {
          const [w, h] = e.upTo.split('x').map(Number) as [number, number];
          const [w0, h0] = e.viewport.split('x').map(Number) as [number, number];
          past.push([`${w + 1}x${h0}`, e.mode], [`${w0}x${h + 1}`, e.mode]);
        }
        const others: [string, AgeMode][] = [
          ...past,
          ['1024x768', e.mode],
          ['1280x800', e.mode],
          ['800x1280', e.mode],
          [e.viewport, e.mode === 'k' ? 'g1-up' : 'k'],
        ];
        for (const [viewport, mode] of others) {
          const { stage, state } = await renderIn(template, witness, mode, viewport, e.state);
          const px = smallest(stage, e.control);
          if (px === null || px >= TOUCH_TARGET_PX[mode] - TOUCH_SLACK_PX) continue;
          // The screen it was drawn on: a layout in one step shows its pad on the first.
          const screen = { viewport, mode, template: template.id, state };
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

  // The clock's rows are bands; the widget's rule is geometric (kClockPadFit). Inside a band and
  // around it, on the empty screen and with the widest answer typed (the boxes grow with the
  // digits), the keys are 80 px wherever a pad fits, nothing overflows and every control keeps
  // 12 px: 78 px only inside a row's band.
  it('clock-read: 80 px keys around the written bands, with a full answer typed; 78 px only inside a band', {
    timeout: 600_000,
  }, async () => {
    const wrong: string[] = [];
    for (const [id, viewports] of CLOCK_CASES) {
      const template = content.store.graph.templates[id];
      if (!template) throw new Error(`no template ${id}`);
      for (const viewport of viewports) {
        const screen: TouchScreen = {
          viewport,
          mode: 'k',
          format: template.format,
          template: template.id,
        };
        const written = excusedTarget(screen, 'ni-pad__key', 78);
        const check = (state: string, stage: HTMLElement) => {
          const at = `${id} ${viewport} ${state}`;
          const m = measureScreen(stage, itemOf({ template: id, seed: 1 }), 'k');
          const layout = findings({ ...m, floor: [], small: [] });
          if (layout.length > 0) wrong.push(`${at}: ${layout.join('; ')}`);
          const keys = smallest(stage, 'ni-pad__key');
          if (keys === null) wrong.push(`${at}: no pad`);
          else if (written ? keys >= 80 - TOUCH_SLACK_PX : keys < 80 - TOUCH_SLACK_PX)
            wrong.push(`${at}: keys ${keys} px${written ? ', the row is not needed' : ''}`);
          for (const t of targetSizes(stage)) {
            if (t.px >= 80 - TOUCH_SLACK_PX || excusedTarget(screen, t.what, t.px)) continue;
            wrong.push(`${at}: ${t.what} ${Math.round(t.px * 10) / 10} px`);
          }
          for (const [pair, px] of closePairs(stage)) wrong.push(`${at}: gap ${px} px (${pair})`);
        };
        // The empty screen, measured before any key is pressed.
        check('first', await render(template, 1, 'k', viewport));
        for (const key of ['1', '0', '5', '8']) await pressPadKey(key);
        const full = await settle(template.id);
        if (!full) throw new Error(`${id} ${viewport}: no stage after typing`);
        check('10:58 typed', full);
      }
      // Resized mid-answer: the same item, its hours typed and the minutes box waiting, is
      // measured at each size without being shown again, begun in landscape and in portrait. The
      // pad is chosen from the answer as first drawn, so a size gets the same keys whatever the
      // child has typed and wherever the answer was begun.
      for (const [begun, sizes] of [
        ['1100x600', [...viewports].reverse()],
        ['800x1280', viewports.filter((v) => v !== '800x1280')],
      ] as const) {
        await render(template, 1, 'k', begun);
        for (const key of ['1', '0']) await pressPadKey(key);
        for (const viewport of sizes) {
          await setViewport(viewport);
          const stage = await settle(id);
          if (!stage) throw new Error(`${id} ${viewport}: no stage after resizing`);
          const at = `${id} ${viewport} resized with 10 typed, begun at ${begun}`;
          const minutes = stage.querySelector<HTMLElement>('.ni-padbox[data-box="minutes"]');
          const hours = stage.querySelector<HTMLElement>('.ni-padbox[data-box="hours"]');
          if (minutes?.dataset.state !== 'active' || !hours?.textContent?.includes('10'))
            wrong.push(`${at}: the answer in progress was lost`);
          const screen: TouchScreen = { viewport, mode: 'k', format: 'clock-read', template: id };
          const written = excusedTarget(screen, 'ni-pad__key', 78);
          const keys = smallest(stage, 'ni-pad__key');
          if (keys === null) wrong.push(`${at}: no pad`);
          else if (written ? keys >= 80 - TOUCH_SLACK_PX : keys < 80 - TOUCH_SLACK_PX)
            wrong.push(`${at}: keys ${keys} px${written ? ', the row is not needed' : ''}`);
          const m = measureScreen(stage, itemOf({ template: id, seed: 1 }), 'k');
          const layout = findings({ ...m, floor: [], small: [] });
          if (layout.length > 0) wrong.push(`${at}: ${layout.join('; ')}`);
        }
      }
    }
    expect(wrong, 'clock-read in kindergarten mode around its written bands').toEqual([]);
  });
});

/**
 * The typed-time templates the clock check plays, one per row, and the sizes: each band's corners
 * and a size inside it, one pixel past it both ways, the neighbours and the rest.
 */
const CLOCK_CASES: readonly (readonly [TemplateId, readonly string[]])[] = [
  [
    'TIM.09.t2',
    [
      '960x600',
      '1000x600',
      '1024x600',
      '1038x605',
      '1039x600',
      '960x606',
      '1038x606',
      '960x640',
      '1000x640',
      '1024x640',
      '1024x768',
      '1040x600',
      '1100x600',
      '1280x600',
      '1366x600',
      '1280x800',
      '1440x900',
      '800x1280',
    ],
  ],
  [
    'TIM.03.t2',
    ['960x600', '1000x600', '1022x605', '1023x600', '1024x600', '960x606', '1024x768', '800x1280'],
  ],
];

/**
 * Every size the trading check plays, with its seeds: the supported sizes and 1024 × 768 and
 * 1440 × 900 on seeds 1 to 9 or two, and the short or narrow landscape rooms around the edges of
 * kindergarten trading's 80 px (#263): all nine seeds where they disagree (1024 × 640 and
 * 960 × 768, where the rods' fit turns on the numbers, and 1024 × 700, where the disks' floor
 * does), two where measured all nine agree.
 */
const SEEDS_TWO = [1, 2];
const TRADING_VIEWPORTS: readonly { viewport: string; seeds: readonly number[] }[] = [
  { viewport: '960x600', seeds: SEEDS },
  { viewport: '1024x768', seeds: SEEDS },
  { viewport: '1280x800', seeds: SEEDS },
  { viewport: '800x1280', seeds: SEEDS },
  { viewport: '1440x900', seeds: SEEDS_TWO },
  { viewport: '1024x640', seeds: SEEDS },
  { viewport: '1024x700', seeds: SEEDS },
  { viewport: '960x768', seeds: SEEDS },
  { viewport: '1280x600', seeds: SEEDS_TWO },
  { viewport: '1110x600', seeds: SEEDS_TWO },
  { viewport: '1366x650', seeds: SEEDS_TWO },
];

describe('trading known defects layout fit at 960x600, 1024x768, 1280x800, 800x1280, 1440x900 and the short or narrow rooms 1024x640, 1024x700, 960x768, 1280x600, 1110x600 and 1366x650 in kindergarten mode, no more and no fewer (#268, #263)', () => {
  it('every trading template on its seeds, first screen and answer step: only the known defects, none smaller', {
    timeout: 900_000,
  }, async () => {
    const { graph } = content.store;
    const templates = Object.values(graph.templates)
      .filter((t) => t.format === 'base-ten-trade')
      .sort((a, b) => a.id.localeCompare(b.id));
    const ids = new Set<TemplateId>(templates.map((t) => t.id));
    expect(templates.length).toBeGreaterThan(10);
    // What the screens break, by `<viewport> <template> seed <n> <state>: <what>`, at its least.
    const seen = new Map<string, number>();
    const note = (key: string, px: number) =>
      seen.set(key, Math.min(px, seen.get(key) ?? Number.POSITIVE_INFINITY));
    for (const { viewport, seeds } of TRADING_VIEWPORTS) {
      for (const template of templates) {
        for (const seed of seeds) {
          const measure = (stage: HTMLElement, state: TouchTargetException['state']) => {
            // Each state its own: an answer-step row excuses nothing on the first screen.
            const screen: TouchScreen = {
              viewport,
              mode: 'k',
              format: template.format,
              template: template.id,
              state,
            };
            const at = `${viewport} ${template.id} seed ${seed} ${state}: `;
            for (const t of targetSizes(stage)) {
              if (t.px >= TOUCH_TARGET_PX.k - TOUCH_SLACK_PX) continue;
              if (excusedTarget(screen, t.what, t.px)) continue;
              note(`${at}target ${t.what}`, Math.round(t.px * 10) / 10);
            }
            for (const [pair, px] of closePairs(stage)) note(`${at}gap ${pair}`, px);
          };
          measure(await render(template, seed, 'k', viewport), 'first');
          const step = await answerStep(template);
          if (step) measure(step, 'answer-step');
        }
      }
    }
    const known = new Map<string, number>();
    for (const d of KNOWN_TOUCH_DEFECTS) {
      if (d.mode !== 'k' || !ids.has(d.template)) continue;
      for (const [seed, px] of Object.entries(d.seeds))
        known.set(`${d.viewport} ${d.template} seed ${seed} ${d.state ?? 'first'}: ${d.what}`, px);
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
