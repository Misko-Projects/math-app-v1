// @vitest-environment node
// The touch-target exceptions (06 §4, #268): the spec's table and TOUCH_TARGET_EXCEPTIONS say the
// same thing, row for row, and each exception matches only the case it names. The browser checks
// (pierFit.browser.test.tsx, touchExceptionsFit.browser.test.tsx) measure the screens; this file
// holds the matching itself.
import { readFileSync } from 'node:fs';
import type { ItemFormat } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import {
  excusedTarget,
  isKnownTouchDefect,
  KNOWN_DEFECT_SLACK_PX,
  KNOWN_TOUCH_DEFECTS,
  knownTouchDefect,
  TOUCH_SLACK_PX,
  TOUCH_TARGET_EXCEPTIONS,
  TOUCH_TARGET_PX,
  type TouchScreen,
  type TouchTargetException,
  touchExceptionFor,
  touchFloorFor,
} from './pierKFitAllowlist';

const graph = fixtureContent().graph;
const spec = readFileSync(
  new URL('../../../../../docs/spec/06-ux-and-accessibility.md', import.meta.url),
  'utf8',
);

/** One exception as a line, the same for the spec's row and the list's entry. */
const line = (e: {
  viewport: string;
  upTo?: string;
  mode: string;
  format: string;
  templates: readonly string[] | 'every';
  control: string;
  floorPx: number;
  state: string;
}) =>
  `${e.viewport}${e.upTo ? ` to ${e.upTo}` : ''} ${e.mode} ${e.format} ${e.templates === 'every' ? 'every' : [...e.templates].sort().join(',')} ${e.control} ${e.state} ${e.floorPx}`;

/** The rows of 06 §4's exceptions table, read as the list reads them. */
function specRows(): string[] {
  const section = spec.slice(
    spec.indexOf('## 4. Touch and interaction rules'),
    spec.indexOf('## 5. '),
  );
  const lines = section.split('\n').map((l) => l.trim());
  const head = lines.findIndex((l) =>
    /^\| Viewport \| Age mode \| Format \| Templates \| Control \| Floor \| Why \|$/.test(l),
  );
  expect(head, '06 §4 has its exceptions table').toBeGreaterThan(-1);
  const rows: string[] = [];
  for (const l of lines.slice(head + 2)) {
    if (!l.startsWith('|')) break;
    const [viewport, mode, format, templates, control, floor] = l
      .split('|')
      .slice(1, -1)
      .map((c) => c.trim());
    const code = (c = '') => [...c.matchAll(/`([^`]+)`/g)].map((m) => m[1] as string);
    rows.push(
      line({
        // One viewport, or a band: `960 × 600 to 1038 × 605`.
        viewport: (viewport ?? '').replace(/\s*×\s*/g, 'x'),
        mode: mode === 'K' ? 'k' : mode === 'G1+' ? 'g1-up' : `? ${mode}`,
        format: code(format)[0] ?? `? ${format}`,
        templates: /^every\b/i.test(templates ?? '') ? 'every' : code(templates),
        control: code(control)[0] ?? `? ${control}`,
        // The answer step when the control's cell says so, else the item's first screen.
        state: /answer step/i.test(control ?? '') ? 'answer-step' : 'first',
        floorPx: Number.parseFloat(floor ?? ''),
      }),
    );
  }
  return rows;
}

const clock = TOUCH_TARGET_EXCEPTIONS.find(
  (e) => e.format === 'clock-read',
) as TouchTargetException;
const tradeButtons = TOUCH_TARGET_EXCEPTIONS.find(
  (e) => e.format === 'base-ten-trade' && e.control === 'ni-btn',
) as TouchTargetException;
const listed = (e: TouchTargetException) => (e.templates === 'every' ? [] : e.templates);
const screen = (over: Partial<TouchScreen> = {}): TouchScreen => ({
  viewport: '960x600',
  mode: 'k',
  format: 'clock-read',
  template: 'TIM.09.t2',
  ...over,
});

describe('the touch-target exceptions (06 §4, #268)', () => {
  it('06 §4 writes exactly these exceptions, row for row', () => {
    expect(specRows().sort()).toEqual(TOUCH_TARGET_EXCEPTIONS.map(line).sort());
  });

  it('names real templates of its format, a real control, one viewport and a floor under the mode’s', () => {
    const seen = new Set<string>();
    for (const e of TOUCH_TARGET_EXCEPTIONS) {
      const key = line(e);
      expect(seen.has(key), `${key} listed twice`).toBe(false);
      seen.add(key);
      expect(e.viewport, key).toBe('960x600');
      if (e.upTo !== undefined) {
        // A band only for the clock's geometric rule: landscape, larger than its smaller corner.
        expect(e.format, key).toBe('clock-read');
        const [w, h] = e.upTo.split('x').map(Number) as [number, number];
        expect(e.upTo, key).toMatch(/^\d+x\d+$/);
        expect(w, key).toBeGreaterThan(960);
        expect(h, key).toBeGreaterThanOrEqual(600);
        expect(w, key).toBeGreaterThan(h);
      }
      expect(e.control, key).toMatch(/^ni-[a-z-]+(__[a-z-]+)?$/);
      expect(e.floorPx, key).toBeLessThan(TOUCH_TARGET_PX[e.mode]);
      expect(e.floorPx, key).toBeGreaterThanOrEqual(TOUCH_TARGET_PX['g1-up']);
      expect(e.reason.length, key).toBeGreaterThan(40);
      for (const id of listed(e))
        expect(graph.templates[id]?.format, `${key}: ${id}`).toBe(e.format);
      if (e.templates !== 'every') expect(e.templates.length, key).toBeGreaterThan(0);
    }
  });

  it('excuses its named case at its floor', () => {
    expect(clock.floorPx).toBe(78);
    expect(excusedTarget(screen(), 'ni-pad__key', 78)).toBe(true);
    expect(excusedTarget(screen(), 'ni-pad__key', 80)).toBe(true);
    const id = listed(tradeButtons)[0] as string;
    expect(excusedTarget(screen({ format: 'base-ten-trade', template: id }), 'ni-btn', 64)).toBe(
      true,
    );
  });

  it('a size under the excused floor still fails (half a pixel of measuring slack, no more)', () => {
    expect(TOUCH_SLACK_PX).toBe(0.5);
    expect(excusedTarget(screen(), 'ni-pad__key', 77.5)).toBe(true);
    expect(excusedTarget(screen(), 'ni-pad__key', 77.4)).toBe(false);
    expect(excusedTarget(screen(), 'ni-pad__key', 64)).toBe(false);
    const id = listed(tradeButtons)[0] as string;
    expect(excusedTarget(screen({ format: 'base-ten-trade', template: id }), 'ni-btn', 63.4)).toBe(
      false,
    );
  });

  it('the same control at an adjacent viewport, or in portrait, is not excused', () => {
    for (const viewport of [
      '1039x600',
      '1040x600',
      '960x606',
      '1038x606',
      '1039x605',
      '959x600',
      '960x599',
      '960x640',
      '1024x768',
      '1024x640',
      '1100x600',
      '1280x600',
      '1280x800',
      '1440x900',
      '800x1280',
      '600x960',
      '600x1024',
    ]) {
      expect(touchExceptionFor(screen({ viewport }), 'ni-pad__key'), viewport).toBeUndefined();
      expect(excusedTarget(screen({ viewport }), 'ni-pad__key', 78), viewport).toBe(false);
      expect(touchFloorFor(screen({ viewport }), 'ni-pad__key'), viewport).toBe(80);
    }
  });

  it('a clock band covers its corners and the sizes between, for its own templates only', () => {
    for (const viewport of ['960x600', '1000x600', '1024x600', '1038x600', '960x605', '1038x605']) {
      const at = screen({ viewport });
      expect(touchExceptionFor(at, 'ni-pad__key')?.floorPx, viewport).toBe(78);
      expect(excusedTarget(at, 'ni-pad__key', 77.4), viewport).toBe(false);
      expect(excusedTarget(screen({ viewport, mode: 'g1-up' }), 'ni-pad__key', 78), viewport).toBe(
        false,
      );
      // The trading rows name 960 × 600 alone.
      const id = listed(tradeButtons)[0] as string;
      const trade = screen({ viewport, format: 'base-ten-trade', template: id });
      if (viewport !== '960x600') {
        expect(touchExceptionFor(trade, 'ni-btn'), viewport).toBeUndefined();
        expect(touchFloorFor(trade, 'ni-btn'), viewport).toBe(80);
      }
    }
    // Beside the minute lens the band ends at 1022: its 80 px keys fit at 1023 × 600 and wider.
    const lens = (viewport: string) => screen({ viewport, template: 'TIM.03.t2' });
    for (const viewport of ['960x600', '1000x600', '1022x600', '1022x605'])
      expect(excusedTarget(lens(viewport), 'ni-pad__key', 78), viewport).toBe(true);
    for (const viewport of ['1023x600', '1024x600', '1038x605', '960x606'])
      expect(excusedTarget(lens(viewport), 'ni-pad__key', 78), viewport).toBe(false);
    // A clock template the rows do not name (a pick, no pad) is not excused anywhere.
    expect(excusedTarget(screen({ template: 'TIM.09.t3' }), 'ni-pad__key', 78)).toBe(false);
    // A malformed viewport is in no band.
    expect(touchExceptionFor(screen({ viewport: '1000 x 600' }), 'ni-pad__key')).toBeUndefined();
  });

  it('the other age mode is not excused', () => {
    // Grade 1's floor is 64, under every exception's floor: an exception never lowers grade 1's.
    expect(touchExceptionFor(screen({ mode: 'g1-up' }), 'ni-pad__key')).toBeUndefined();
    expect(touchFloorFor(screen({ mode: 'g1-up' }), 'ni-pad__key')).toBe(64);
    expect(excusedTarget(screen({ mode: 'g1-up' }), 'ni-pad__key', 63)).toBe(false);
  });

  it('another control of the same widget is not excused', () => {
    for (const control of ['ni-padbox', 'ni-btn', 'ni-pick', 'ni-pad__key--wide', 'ni-pad', '*']) {
      expect(excusedTarget(screen(), control, 79), control).toBe(false);
    }
    const id = listed(tradeButtons)[0] as string;
    expect(
      excusedTarget(screen({ format: 'base-ten-trade', template: id }), 'ni-btt__pad', 64),
    ).toBe(false);
  });

  it('a row excuses its own screen state only: answer-step rows nothing on the first screen', () => {
    const answerRows = TOUCH_TARGET_EXCEPTIONS.filter((e) => e.state === 'answer-step');
    expect(answerRows.map((e) => e.control).sort()).toEqual([
      'ni-btn',
      'ni-btt__box',
      'ni-pad__key',
    ]);
    for (const e of answerRows) {
      // `ni-btn` has a row for each screen: the first screen's is its own row.
      const firstRow = TOUCH_TARGET_EXCEPTIONS.find(
        (o) => o.state === 'first' && o.format === e.format && o.control === e.control,
      );
      for (const id of listed(e)) {
        const at = screen({ format: e.format, template: id });
        expect(excusedTarget({ ...at, state: 'answer-step' }, e.control, 64), id).toBe(true);
        expect(touchExceptionFor({ ...at, state: 'answer-step' }, e.control), id).toBe(e);
        if (firstRow) {
          expect(touchExceptionFor(at, e.control), id).toBe(firstRow);
          continue;
        }
        expect(excusedTarget(at, e.control, 64), `${id} first screen`).toBe(false);
        expect(excusedTarget({ ...at, state: 'first' }, e.control, 64), id).toBe(false);
        expect(touchFloorFor(at, e.control), id).toBe(80);
      }
    }
    const id = listed(tradeButtons)[0] as string;
    const trade = screen({ format: 'base-ten-trade', template: id });
    expect(excusedTarget(trade, 'ni-draggable', 64)).toBe(true);
    expect(excusedTarget({ ...trade, state: 'answer-step' }, 'ni-draggable', 64)).toBe(false);
    expect(excusedTarget({ ...screen(), state: 'answer-step' }, 'ni-pad__key', 78)).toBe(false);
  });

  it('another format, or another template of a listed format, at the same viewport is not excused', () => {
    const others: ItemFormat[] = ['number-pad', 'coin-count', 'puzzle-grid', 'base-ten-build'];
    for (const format of others) {
      expect(excusedTarget(screen({ format }), 'ni-pad__key', 78), format).toBe(false);
      expect(excusedTarget(screen({ format }), 'ni-btn', 64), format).toBe(false);
    }
    // PUZ.03.t2's boxes hold 80 px since #268: no puzzle-grid exception.
    expect(
      excusedTarget(screen({ format: 'puzzle-grid', template: 'PUZ.03.t2' }), 'ni-pz__cell', 78),
    ).toBe(false);
    // A trading template the list does not name.
    const trading = Object.values(graph.templates).filter((t) => t.format === 'base-ten-trade');
    const unnamed = trading.find((t) => !listed(tradeButtons).includes(t.id));
    expect(unnamed, 'a trading template that keeps 80 px').toBeDefined();
    expect(
      excusedTarget(
        screen({ format: 'base-ten-trade', template: unnamed?.id ?? '' }),
        'ni-btn',
        64,
      ),
    ).toBe(false);
  });

  it('everywhere else the floor is 80 px in kindergarten mode and 64 px from grade 1', () => {
    expect(TOUCH_TARGET_PX).toEqual({ k: 80, 'g1-up': 64 });
    const formats = [...new Set(Object.values(graph.templates).map((t) => t.format))];
    for (const format of formats) {
      for (const viewport of ['960x600', '1024x768', '1280x800', '800x1280']) {
        for (const mode of ['k', 'g1-up'] as const) {
          for (const control of ['ni-btn', 'ni-pad__key', 'ni-number', 'ni-pick', 'ni-draggable']) {
            const s = screen({ viewport, mode, format, template: 'X.00.t0' });
            const e = touchExceptionFor(s, control);
            // Only an `every` exception can match a template the list does not name.
            expect(e === undefined || e.templates === 'every', `${format} ${control}`).toBe(true);
            if (!e) expect(touchFloorFor(s, control)).toBe(TOUCH_TARGET_PX[mode]);
          }
        }
      }
    }
  });
});

describe('the known touch defects are not exceptions (#268)', () => {
  it('each is exact: a real template, a named bar or gap, seeds with sizes, an owner', () => {
    const seen = new Set<string>();
    for (const d of KNOWN_TOUCH_DEFECTS) {
      const key = `${d.viewport} ${d.mode} ${d.template} ${d.state ?? 'first'} ${d.what}`;
      expect(seen.has(key), `${key} listed twice`).toBe(false);
      expect([undefined, 'answer-step'], key).toContain(d.state);
      seen.add(key);
      expect(graph.templates[d.template], key).toBeDefined();
      expect(d.viewport, key).toMatch(/^\d+x\d+$/);
      expect(d.what, key).toMatch(
        /^((target|box|numeral) ni-[a-z-]+(__[a-z-]+)?|gap ni-[a-z-]+(__[a-z-]+)? ni-[a-z-]+(__[a-z-]+)?)$/,
      );
      if (d.what.startsWith('gap ')) {
        const pair = d.what.split(' ').slice(1);
        expect([...pair].sort(), `${key}: the pair in name order`).toEqual(pair);
      }
      const seeds = Object.entries(d.seeds);
      expect(seeds.length, key).toBeGreaterThan(0);
      for (const [seed, px] of seeds) {
        expect(Number(seed), key).toBeGreaterThanOrEqual(1);
        expect(Number(seed), key).toBeLessThanOrEqual(9);
        // A recorded size is under its bar (a defect), and a gap under 12 px.
        const bar = d.what.startsWith('gap ') ? 12 : TOUCH_TARGET_PX[d.mode];
        expect(px, `${key} seed ${seed}`).toBeLessThan(bar);
      }
      expect(d.owner.length, key).toBeGreaterThan(10);
    }
  });

  it('no known defect is a written exception, and number-pad is no exception at all', () => {
    for (const d of KNOWN_TOUCH_DEFECTS) {
      if (d.what.startsWith('gap ')) continue;
      const control = d.what.split(' ')[1] as string;
      const format = graph.templates[d.template]?.format as ItemFormat;
      const s: TouchScreen = {
        viewport: d.viewport,
        mode: d.mode,
        format,
        template: d.template,
        ...(d.state ? { state: d.state } : {}),
      };
      expect(touchExceptionFor(s, control), `${d.template} ${d.what} at ${d.viewport}`).toBe(
        undefined,
      );
    }
    expect(TOUCH_TARGET_EXCEPTIONS.some((e) => e.format === 'number-pad')).toBe(false);
    expect(specRows().some((r) => r.includes(' number-pad '))).toBe(false);
  });

  it('matches only its viewport, mode, template, bar and seed, at no more than 1 px smaller', () => {
    const trading = { viewport: '1024x640', mode: 'k', template: 'MDA.07.t1' } as const;
    expect(KNOWN_DEFECT_SLACK_PX).toBe(1);
    const recorded = knownTouchDefect(trading, 2, 'target ni-draggable')?.seeds[2] as number;
    expect(recorded).toBeLessThan(80);
    expect(isKnownTouchDefect(trading, 2, 'target ni-draggable', recorded)).toBe(true);
    expect(isKnownTouchDefect(trading, 2, 'target ni-draggable', recorded - 1)).toBe(true);
    expect(isKnownTouchDefect(trading, 2, 'target ni-draggable', recorded - 1.1)).toBe(false);
    // Another screen state, seed, template, bar, control, mode or viewport is not known.
    expect(
      isKnownTouchDefect({ ...trading, state: 'answer-step' }, 2, 'target ni-draggable', recorded),
    ).toBe(false);
    expect(
      isKnownTouchDefect({ ...trading, state: 'first' }, 2, 'target ni-draggable', recorded),
    ).toBe(true);
    expect(isKnownTouchDefect(trading, 1, 'target ni-draggable', recorded)).toBe(false);
    expect(
      isKnownTouchDefect({ ...trading, template: 'MUL.18.t2' }, 2, 'target ni-draggable', recorded),
    ).toBe(false);
    expect(isKnownTouchDefect(trading, 2, 'numeral ni-draggable', recorded)).toBe(false);
    expect(isKnownTouchDefect(trading, 2, 'target ni-btt__box', recorded)).toBe(false);
    expect(isKnownTouchDefect(trading, 2, 'target', recorded)).toBe(false);
    expect(isKnownTouchDefect({ ...trading, mode: 'g1-up' }, 2, 'target ni-draggable', 60)).toBe(
      false,
    );
    for (const viewport of ['1024x768', '1280x800', '800x1280'])
      expect(
        isKnownTouchDefect({ ...trading, viewport }, 2, 'target ni-draggable', recorded),
        viewport,
      ).toBe(false);
  });

  it('kindergarten trading holds 80 px at 1024 × 768; its fallback in a short room is known, not excused (#263)', () => {
    const s: TouchScreen = {
      viewport: '1024x768',
      mode: 'k',
      format: 'base-ten-trade',
      template: 'MDA.05.t1',
    };
    expect(excusedTarget(s, 'ni-btn', 64)).toBe(false);
    expect(touchFloorFor(s, 'ni-btn')).toBe(80);
    expect(knownTouchDefect(s, 1, 'target ni-btn')).toBeUndefined();
    const short = { ...s, viewport: '1024x640' } as const;
    expect(excusedTarget(short, 'ni-btn', 64)).toBe(false);
    expect(touchFloorFor(short, 'ni-btn')).toBe(80);
    expect(isKnownTouchDefect(short, 1, 'target ni-btn', 64)).toBe(true);
    expect(isKnownTouchDefect(short, 1, 'target ni-btn', 62.9)).toBe(false);
    expect(knownTouchDefect(short, 1, 'target ni-btn')?.owner).toMatch(/short or narrow/);
    // Each on its own screen: MDA.07.t1's answer boxes are on its answer step, not the first.
    const two = { ...short, template: 'MDA.07.t1' } as const;
    expect(isKnownTouchDefect({ ...two, state: 'answer-step' }, 1, 'target ni-btt__box', 64)).toBe(
      true,
    );
    expect(isKnownTouchDefect(two, 1, 'target ni-btt__box', 64)).toBe(false);
    expect(isKnownTouchDefect({ ...two, state: 'answer-step' }, 2, 'target ni-draggable', 64)).toBe(
      false,
    );
    // The 8 px gap beside the drop pads is fixed: no trading gap is known.
    const pv = { viewport: '960x600', mode: 'k', template: 'PV.04.t2' } as const;
    expect(isKnownTouchDefect(pv, 1, 'gap ni-btn ni-btt__pad', 8)).toBe(false);
  });
});
