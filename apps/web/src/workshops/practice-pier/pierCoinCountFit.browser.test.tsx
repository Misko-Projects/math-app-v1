// coin-count in the Practice Pier's play screen (#265): at 800 × 1280 the purse takes the whole
// width and the height the answer row leaves, its coins drawn as large as they fit (every coin at
// one scale), the answer boxes sit beside the pad under it and Check has its own row centred under
// them, in both age modes. In landscape (960 × 600, 1280 × 800, 1440 × 900) the pad stands beside
// the purse, which takes the rest of the room, and a full purse's rows are even: no coin is left on
// a last row of its own (#342). Every seed the job plays: the layout's rules, the longest hint
// after a wrong answer, and rotation with a coin marked and a digit typed. Then the states the
// issues name: look-alike coins side by side, an answer typed, changed and gone back one, a coin
// marked and unmarked, a tap between the coins and the pad and on the pad's edge, the fullest and
// the sparsest purses, and the keyboard order. The sweep (`pierPortraitFit.browser.test.tsx`) plays
// every template on every seed; these cases measure the layout's own rules.
import * as engine from '@number-island/engine';
import type { CoinKind, GeneratedItem } from '@number-island/shared';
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
  root,
  SEEDS,
  settle,
  setupFitHarness,
  setViewport,
  stageEl,
} from './pierFitHarness';

setupFitHarness();

const MODES: readonly AgeMode[] = ['g1-up', 'k'];
const MIN_TARGET: Record<AgeMode, number> = { k: 80, 'g1-up': 64 };
/** Independent actions keep this far apart (06 §4), px; within half a pixel of rounding. */
const GAP = 12;
/** Centring tolerance (the rubric's R7), px. */
const CENTRE = 8;
/** A chosen coin's dashed ring: 3 px wide, 3 px outside the coin (coin-count.css). */
const RING_PX = 6;
const ringed = (r: DOMRect) =>
  new DOMRect(r.left - RING_PX, r.top - RING_PX, r.width + 2 * RING_PX, r.height + 2 * RING_PX);
/** Each coin's radius in the kit's art units (COIN_LOOK: true to the real coins' sizes). */
const RADIUS: Record<CoinKind, number> = { penny: 35, nickel: 39, dime: 32, quarter: 44 };
/** A coin's drawn diameter when the quarter is `quarterPx` across (kit `coinPx`). */
const coinPx = (kind: CoinKind, quarterPx: number) => (quarterPx * RADIUS[kind]) / RADIUS.quarter;

/** Every coin-count template, in id order. */
const coinTemplates = () =>
  Object.values(content.store.graph.templates)
    .filter((t) => t.format === 'coin-count')
    .map((t) => t.id)
    .sort();
type CoinConfig = {
  coins: CoinKind[];
  bills: number[];
  answerUnit?: 'cents' | 'dollars-cents';
  compareWith?: unknown;
};
const configOf = (item: GeneratedItem) => item.widget as unknown as CoinConfig;
/** The templates answered on the pad (a comparison has two purses and no pad). */
const padTemplates = () =>
  coinTemplates().filter(
    (id) => configOf(itemOf({ template: id, seed: 1 })).compareWith === undefined,
  );
const compareTemplates = () => coinTemplates().filter((id) => !padTemplates().includes(id));

const slotsOf = (c: CoinConfig) => c.coins.length + 3 * c.bills.length;
/** main's quarter for one purse (CoinCountWidget `quarterFor`) and at 1280 × 800 (its roomy rule). */
const baseQuarter = (slots: number) => (slots <= 5 ? 84 : slots <= 8 ? 72 : 60);
const tabletQuarter = (slots: number) =>
  Math.round(
    slots > 8
      ? baseQuarter(slots) * 1.3
      : Math.max(baseQuarter(slots), Math.min(150, 740 / slots - 28)),
  );
const centsOf = (c: CoinConfig) =>
  c.coins.reduce((s, k) => s + { penny: 1, nickel: 5, dime: 10, quarter: 25 }[k], 0) +
  100 * c.bills.reduce((s, d) => s + d, 0);

const rectOf = (el: Element) => el.getBoundingClientRect();
const centreX = (r: { left: number; right: number }) => (r.left + r.right) / 2;
/** How far apart two boxes are: the larger of the two axes' gaps (negative when they overlap). */
const gapOf = (a: DOMRect, b: DOMRect) =>
  Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
const q = <T extends Element = HTMLElement>(sel: string) => {
  const el = stageEl()?.querySelector<T>(sel);
  if (!el) throw new Error(`no ${sel} on the stage`);
  return el;
};
const all = (sel: string) => [...(stageEl()?.querySelectorAll<HTMLElement>(sel) ?? [])];
const pieces = () => all('.ni-ccount__piece');
const keys = () => all('.ni-pad__key');
const boxes = () => all('.ni-padbox');
const quarterOf = () => Number(q('.ni-ccount__purse').dataset.quarter);
/** What the answer boxes show, each box's text ("" when empty). */
const typed = () =>
  boxes().map((b) => b.querySelector(':scope > span:not([class])')?.textContent ?? '');
const marked = () => pieces().filter((p) => p.getAttribute('aria-pressed') === 'true').length;
const union = (rs: DOMRect[]) => ({
  left: Math.min(...rs.map((r) => r.left)),
  right: Math.max(...rs.map((r) => r.right)),
  top: Math.min(...rs.map((r) => r.top)),
  bottom: Math.max(...rs.map((r) => r.bottom)),
});
/** The widget's area: the stage's content box (inside its padding), as the widget measures it. */
const roomOf = () => {
  const stage = stageEl() as HTMLElement;
  const r = rectOf(stage);
  const cs = getComputedStyle(stage);
  const px = (v: string) => Number.parseFloat(v) || 0;
  return {
    left: r.left + stage.clientLeft + px(cs.paddingLeft),
    top: r.top + stage.clientTop + px(cs.paddingTop),
    right: r.left + stage.clientLeft + stage.clientWidth - px(cs.paddingRight),
    bottom: r.top + stage.clientTop + stage.clientHeight - px(cs.paddingBottom),
  };
};

/** A coin's diameter as the page draws it, CSS px: its disc's, through every scale put on it. */
function drawnDiameter(art: Element): number {
  const disc = art.querySelector<SVGCircleElement>('.ni-coin-art__disc circle');
  const m = disc?.getScreenCTM();
  if (!disc || !m) throw new Error('no coin drawn');
  return 2 * disc.r.baseVal.value * Math.hypot(m.a, m.b);
}

/** The purse's rows as drawn, top to bottom: its pieces by the height their middles stand at. */
function drawnRows(): DOMRect[][] {
  const rows: DOMRect[][] = [];
  let middle = Number.NEGATIVE_INFINITY;
  for (const r of pieces().map(rectOf)) {
    const y = (r.top + r.bottom) / 2;
    if (Math.abs(y - middle) > 2) rows.push([]);
    rows.at(-1)?.push(r);
    middle = y;
  }
  return rows;
}

/**
 * The rows as even as they can be (#342): no piece alone on the last of several, and no row longer
 * than the next by more than the piece that would move. Each row, and all of them together, stand
 * in the middle of the purse. Returns the rows' lengths, as "5+5".
 */
function expectEvenRows(at: string): string {
  const purse = rectOf(q('.ni-ccount__purse'));
  const rows = drawnRows();
  const lengths = rows.map((r) => r.length).join('+');
  expect(lengths, `${at}: the rows drawn are the rows planned`).toBe(
    q('.ni-ccount__purse').dataset.rows,
  );
  if (rows.length > 1) {
    expect(rows.at(-1)?.length, `${at}: rows ${lengths}, the last coin alone`).toBeGreaterThan(1);
  }
  const widest = Math.max(...rows.flat().map((r) => r.width));
  const spans = rows.map((r) => union(r));
  for (const [i, span] of spans.entries()) {
    expect(Math.abs(centreX(span) - centreX(purse)), `${at}: row ${i} centred`).toBeLessThanOrEqual(
      CENTRE,
    );
    const next = spans[i + 1];
    if (!next) continue;
    expect(
      Math.abs(span.right - span.left - (next.right - next.left)),
      `${at}: rows ${lengths}, row ${i} against the next`,
    ).toBeLessThanOrEqual(widest + 20.5);
  }
  const block = union(rows.flat());
  expect(
    Math.abs(block.top - purse.top - (purse.bottom - block.bottom)) / 2,
    `${at}: the rows in the middle of the purse`,
  ).toBeLessThanOrEqual(CENTRE);
  return lengths;
}

/**
 * Every coin drawn whole inside the purse's paper, none over another, at main's ratios and with
 * its rim detail, a bill at main's height for the quarter, in even rows.
 */
function expectCountable(at: string) {
  expectEvenRows(at);
  const purse = q('.ni-ccount__purse');
  const p = rectOf(purse);
  const quarter = quarterOf();
  const list = pieces();
  for (const [i, el] of list.entries()) {
    const r = rectOf(el);
    expect(
      r.left >= p.left + 3 &&
        r.right <= p.right - 3 &&
        r.top >= p.top + 3 &&
        r.bottom <= p.bottom - 3,
      `${at}: piece ${i} (${el.dataset.kind}) inside the purse`,
    ).toBe(true);
    for (const other of list.slice(i + 1)) {
      expect(gapOf(r, rectOf(other)), `${at}: piece ${i} clear of the next`).toBeGreaterThanOrEqual(
        GAP - 0.5,
      );
    }
  }
  for (const art of all('.ni-coin-art')) {
    const kind = art.dataset.coin as CoinKind;
    // Every coin at the one scale: its diameter is the quarter's times its radius ratio.
    expect(Number(art.dataset.diameter), `${at}: ${kind} to scale`).toBeCloseTo(
      coinPx(kind, quarter),
      1,
    );
    expect(drawnDiameter(art), `${at}: ${kind} drawn to scale`).toBeCloseTo(
      coinPx(kind, quarter),
      0,
    );
    // The rim's reeding or ring and the face picture both show (kit COIN_DETAIL_MIN_PX).
    expect(art.dataset.detail, `${at}: ${kind} drawn with its rim`).toBe('rim');
  }
  for (const bill of all('.ni-bill-art')) {
    expect(rectOf(bill).height, `${at}: the bill at main's 1.23 × the quarter`).toBeCloseTo(
      Math.round((quarter * 74) / 60),
      0,
    );
  }
}

/** Targets at their bar and every pair of independent controls 12 px apart (06 §4). */
function expectTargetsAndGaps(mode: AgeMode, at: string) {
  const controls = [
    ...pieces().map((el) => ({ name: `coin ${el.dataset.kind}`, el })),
    ...boxes().map((el) => ({ name: `box ${el.dataset.box}`, el })),
    ...keys().map((el) => ({ name: `key ${el.dataset.key}`, el })),
    { name: 'Check', el: q('.ni-check') },
  ];
  for (const { name, el } of controls) {
    const r = rectOf(el);
    expect(Math.min(r.width, r.height), `${at}: ${name} size`).toBeGreaterThanOrEqual(
      MIN_TARGET[mode] - 0.5,
    );
  }
  for (let i = 0; i < controls.length; i += 1) {
    for (let j = i + 1; j < controls.length; j += 1) {
      const a = controls[i] as (typeof controls)[number];
      const b = controls[j] as (typeof controls)[number];
      expect(
        gapOf(rectOf(a.el), rectOf(b.el)),
        `${at}: ${a.name} to ${b.name}`,
      ).toBeGreaterThanOrEqual(GAP - 0.5);
    }
  }
}

/** The nearest any coin (or the purse's paper) comes to any key, box or Check, px. */
function coinToEntryGap(): number {
  const entry = [...keys(), ...boxes(), q('.ni-check')].map(rectOf);
  const coins = [...pieces(), q('.ni-ccount__purse')].map(rectOf);
  return Math.min(...coins.flatMap((c) => entry.map((e) => gapOf(c, e))));
}

/** Portrait: purse over the boxes-and-pad row, Check on its own row centred under it; no wide band. */
function expectPortraitColumn(item: GeneratedItem, at: string) {
  expect(q('.ni-ccount').dataset.portrait, `${at}: the portrait layout`).toBe('true');
  const room = roomOf();
  const purse = rectOf(q('.ni-ccount__purse'));
  const answer = rectOf(q('.ni-ccount__answer'));
  const pad = rectOf(q('.ni-ccount__pad'));
  const check = rectOf(q('.ni-check'));
  const group = union([answer, pad]);
  // The purse spans the room (the widget's 12 px padding a side) and is centred on it.
  expect(purse.width, `${at}: the purse takes the width`).toBeGreaterThanOrEqual(
    room.right - room.left - 24 - 1,
  );
  expect(Math.abs(centreX(purse) - centreX(room)), `${at}: purse centred`).toBeLessThanOrEqual(
    CENTRE,
  );
  // The boxes beside the pad, the pair centred, under the purse.
  expect(answer.right <= pad.left, `${at}: the boxes left of the pad`).toBe(true);
  const answerMid = (answer.top + answer.bottom) / 2;
  expect(answerMid > pad.top && answerMid < pad.bottom, `${at}: boxes on the pad's row`).toBe(true);
  expect(
    Math.abs(centreX(group) - centreX(room)),
    `${at}: answer group centred`,
  ).toBeLessThanOrEqual(CENTRE);
  expect(
    group.top - purse.bottom,
    `${at}: the answer group under the purse`,
  ).toBeGreaterThanOrEqual(GAP - 0.5);
  // Check under the group, centred.
  expect(check.top - group.bottom, `${at}: Check under the answer group`).toBeGreaterThanOrEqual(
    GAP - 0.5,
  );
  expect(
    Math.abs(centreX(check) - centreX(group)),
    `${at}: Check centred under it`,
  ).toBeLessThanOrEqual(CENTRE);
  // No empty band over a quarter of the mat's height.
  const height = room.bottom - room.top;
  const bands = [
    purse.top - room.top,
    group.top - purse.bottom,
    check.top - group.bottom,
    room.bottom - check.bottom,
  ];
  expect(Math.max(...bands), `${at}: empty bands ${bands.map(Math.round)}`).toBeLessThan(
    height / 4,
  );
  // Coins at least as large as the 1280 × 800 tablet draws them at 800 × 1280; never smaller than
  // main draws them anywhere.
  const slots = slotsOf(configOf(item));
  expect(quarterOf(), `${at}: quarter vs the tablet's`).toBeGreaterThanOrEqual(
    window.innerWidth === 800 && window.innerHeight === 1280
      ? tabletQuarter(slots)
      : baseQuarter(slots),
  );
}

/**
 * Landscape (#342): the pad beside the purse, the boxes and Check centred under it, all of it
 * centred in the room, and the purse taking what they leave. No coin smaller than main draws it.
 */
function expectLandscapeRoom(item: GeneratedItem, at: string) {
  const root = q('.ni-ccount');
  expect(root.dataset.portrait, `${at}: no portrait layout`).toBeUndefined();
  expect(
    stageEl()?.querySelector('.ni-ccount__answer .ni-check'),
    `${at}: Check in the answer row`,
  ).not.toBeNull();
  const room = roomOf();
  const purse = rectOf(q('.ni-ccount__purse'));
  const pad = rectOf(q('.ni-ccount__pad'));
  const answer = rectOf(q('.ni-ccount__answer'));
  expect(pad.left - purse.right, `${at}: the pad beside the purse`).toBeGreaterThanOrEqual(GAP);
  // The widget's own width (its 12 px padding a side inside it), which stops at 1180 px.
  expect(pad.right - purse.left, `${at}: the purse and the pad take the width`).toBeGreaterThan(
    rectOf(root).width - 24 - 1.5,
  );
  expect(
    Math.abs((purse.left + pad.right) / 2 - centreX(room)),
    `${at}: the purse and the pad centred`,
  ).toBeLessThanOrEqual(CENTRE);
  expect(
    Math.abs(centreX(answer) - centreX(purse)),
    `${at}: the boxes and Check centred under the purse`,
  ).toBeLessThanOrEqual(CENTRE);
  // The purse, the gap, the answer row and the widget's 4 px padding a side: the room's height.
  expect(
    room.bottom - room.top - (answer.bottom - purse.top),
    `${at}: height left over`,
  ).toBeLessThanOrEqual(8 + 1);
  const slots = slotsOf(configOf(item));
  expect(quarterOf(), `${at}: no smaller than main's quarter`).toBeGreaterThanOrEqual(
    root.dataset.roomy === 'true' ? tabletQuarter(slots) : baseQuarter(slots),
  );
}

/**
 * Every box, key and Check drawn whole and pressable: inside what the stage and the screen show (the
 * stage clips at its padding's outer edge; at 960 × 600 kindergarten's pad stands 10 px into that
 * padding, as on main), and what a finger lands on at its middle and 2 px inside its bottom edge.
 */
function expectReachable(at: string) {
  const stage = stageEl() as HTMLElement;
  const s = rectOf(stage);
  const left = s.left + stage.clientLeft;
  const top = s.top + stage.clientTop;
  const right = Math.min(left + stage.clientWidth, window.innerWidth);
  const bottom = Math.min(top + stage.clientHeight, window.innerHeight);
  for (const el of [...boxes(), ...keys(), q('.ni-check')]) {
    const r = rectOf(el);
    const name = `${at}: ${el.dataset.box ?? el.dataset.key ?? 'Check'}`;
    expect(
      Math.max(left - r.left, top - r.top, r.right - right, r.bottom - bottom),
      `${name} cut off`,
    ).toBeLessThanOrEqual(0);
    for (const y of [(r.top + r.bottom) / 2, r.bottom - 2]) {
      const hit = document.elementFromPoint(centreX(r), y);
      expect(el.contains(hit), `${name} under the finger`).toBe(true);
    }
  }
}

/** Where every piece stands and how large it is, to compare before and after a tap or a key. */
const purseLayout = () =>
  JSON.stringify([
    quarterOf(),
    ...pieces().map((el) => {
      const r = rectOf(el);
      return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10);
    }),
  ]);

/** Types `text` into the box `box` (a press on the box first, then the keys). */
async function typeInto(template: string, box: 'cents' | 'dollars', text: string) {
  await userEvent.click(q(`.ni-padbox[data-box="${box}"]`));
  for (const ch of text) await pressPadKey(ch);
  await settle(template);
}
/** The item's answer typed in its boxes (`wrong`: one cent more). */
async function typeAnswer(template: string, item: GeneratedItem, wrong = false) {
  const c = configOf(item);
  const cents = centsOf(c) + (wrong ? 1 : 0);
  if (c.answerUnit === 'dollars-cents') {
    await typeInto(template, 'dollars', String(Math.floor(cents / 100)));
    await typeInto(template, 'cents', String(cents % 100).padStart(2, '0'));
  } else {
    await typeInto(template, 'cents', String(cents));
  }
}

/** A real tap at a point: on whatever is drawn there, as a finger would land. */
async function tapAt(x: number, y: number) {
  const el = document.elementFromPoint(x, y);
  if (!(el instanceof HTMLElement || el instanceof SVGElement)) throw new Error('nothing there');
  const r = rectOf(el);
  await userEvent.click(el, { position: { x: x - r.left, y: y - r.top } });
}

/** The tap-near-the-pad cases: the gap between the coins and the pad, and the pad's near edge. */
async function expectTapsNearPadSelectNoCoin(template: string, at: string) {
  expect(coinToEntryGap(), `${at}: coins to the answer controls`).toBeGreaterThanOrEqual(GAP - 0.5);
  const purse = rectOf(q('.ni-ccount__purse'));
  const one = q('.ni-pad__key[data-key="1"]');
  const k = rectOf(one);
  const portrait = q('.ni-ccount').dataset.portrait === 'true';
  // In the gap between the purse and the pad (under it in portrait, beside it in landscape).
  const gapPoint = portrait
    ? { x: centreX(k), y: (purse.bottom + k.top) / 2 }
    : { x: (purse.right + k.left) / 2, y: (k.top + k.bottom) / 2 };
  const before = typed().join('|');
  await tapAt(gapPoint.x, gapPoint.y);
  await settle(template);
  expect(marked(), `${at}: a tap in the gap marks no coin`).toBe(0);
  expect(typed().join('|'), `${at}: and types nothing`).toBe(before);
  // On the key's edge nearest the coins, 2 px in: only that key types.
  const edgePoint = portrait
    ? { x: centreX(k), y: k.top + 2 }
    : { x: k.left + 2, y: (k.top + k.bottom) / 2 };
  await tapAt(edgePoint.x, edgePoint.y);
  await settle(template);
  expect(marked(), `${at}: a tap on the key's edge marks no coin`).toBe(0);
  expect(typed().join(''), `${at}: the key under the finger typed`).toContain('1');
}

describe(`coin-count portrait fit at ${PORTRAIT_VIEWPORT}, every seed played (#265)`, () => {
  it.for(SEEDS)(
    'seed %i: every coin-count template fits, the purse over the boxes and pad, Check centred under them',
    async (seed) => {
      for (const template of padTemplates()) {
        for (const mode of MODES) {
          const c: FitCase = { template, seed, mode, viewport: PORTRAIT_VIEWPORT };
          const at = `${template} seed ${seed} ${mode}`;
          const { item, m } = await renderCase(c);
          expect(findings(m), at).toEqual([]);
          expectPortraitColumn(item, at);
          expectCountable(at);
          expectTargetsAndGaps(mode, at);
        }
      }
      // A comparison (two purses, no pad) keeps its layout and fits.
      for (const template of compareTemplates()) {
        for (const mode of MODES) {
          const { m } = await renderCase({ template, seed, mode, viewport: PORTRAIT_VIEWPORT });
          const at = `${template} seed ${seed} ${mode}`;
          expect(findings(m), at).toEqual([]);
          expect(q('.ni-ccount').dataset.portrait, `${at}: no portrait layout`).toBeUndefined();
        }
      }
    },
  );

  it.for(SEEDS)(
    'seed %i: the longest hint after a wrong answer fits, and the coins keep their size',
    async (seed) => {
      for (const template of padTemplates()) {
        for (const mode of MODES) {
          const at = `${template} seed ${seed} ${mode}`;
          let before = 0;
          const { item, line, response, bubble, m } = await checkAfterMiss(
            { template, seed, mode, viewport: PORTRAIT_VIEWPORT },
            async () => {
              before = quarterOf();
              await typeAnswer(template, itemOf({ template, seed }), true);
            },
          );
          expect(response, `${at}: Check sent the wrong try`).toBeDefined();
          expect(line, `${at}: a hint line`).toBeDefined();
          expect(findings(m), `${at}: after the hint`).toEqual([]);
          expect(quarterOf(), `${at}: the coins keep their size`).toBe(before);
          expectPortraitColumn(item, `${at}, after the hint`);
          if (mode === 'g1-up') {
            expect(bubble?.text, `${at}: the hint's words`).toBe(bubble?.expected);
            expect(bubble?.wordsClippedPx, `${at}: none of them cut off`).toBe(0);
          }
        }
      }
    },
  );

  it.for(SEEDS)(
    'seed %i: rotation with a coin marked and a digit typed keeps both, and focus, in each orientation',
    async (seed) => {
      for (const template of padTemplates()) {
        for (const mode of MODES) {
          const at = `${template} seed ${seed} ${mode}`;
          const seen: string[] = [];
          const r = await checkRotation(
            { template, seed, mode },
            async () => {
              await userEvent.click(pieces()[0] as HTMLElement);
              await pressPadKey('4');
            },
            {
              each: (viewport, stage) => {
                expect(stage, `${at} at ${viewport}`).not.toBeNull();
                seen.push(`${viewport} ${typed().join('|')} marked ${marked()}`);
              },
            },
          );
          expect(r.lost, at).toEqual([]);
          for (const { viewport, m } of r.m)
            expect(findings(m), `${at} at ${viewport}`).toEqual([]);
          expect(
            seen.map((s) => s.split(' ').slice(1).join(' ')),
            `${at}: what is typed and marked`,
          ).toEqual(Array(3).fill(seen[0]?.split(' ').slice(1).join(' ')));
          expect(seen[0], at).toMatch(/4/);
          expect(seen[0], at).toMatch(/marked 1$/);
        }
      }
    },
  );
});

describe.runIf(SEEDS.includes(1))(
  `coin-count portrait fit at ${PORTRAIT_VIEWPORT}, the issue's states (#265)`,
  () => {
    it('look-alike coins (penny and dime, nickel and quarter) side by side: to scale, each with its rim, a chosen ring clear of its neighbours', async () => {
      // MON.02.t3 seed 1 holds all four coins: pennies, nickels, dimes and quarters mixed.
      for (const mode of MODES) {
        await renderCase({ template: 'MON.02.t3', seed: 1, mode, viewport: PORTRAIT_VIEWPORT });
        const at = `MON.02.t3 seed 1 ${mode}`;
        const kinds = new Set(all('.ni-coin-art').map((a) => a.dataset.coin));
        expect([...kinds].sort(), at).toEqual(['dime', 'nickel', 'penny', 'quarter']);
        const d = (k: CoinKind) => Number(q(`.ni-coin-art[data-coin="${k}"]`).dataset.diameter);
        // The pairs a child confuses differ by their true size: penny 35 to dime 32, quarter 44 to nickel 39.
        expect(d('penny') / d('dime'), at).toBeCloseTo(35 / 32, 3);
        expect(d('quarter') / d('nickel'), at).toBeCloseTo(44 / 39, 3);
        expect(d('dime'), `${at}: the smallest coin`).toBeGreaterThanOrEqual(80);
        // Each coin marked in turn: its ring stays clear of every other coin.
        for (const [i, piece] of pieces().entries()) {
          await userEvent.click(piece);
          await settle('MON.02.t3');
          const ring = ringed(rectOf(piece));
          for (const [j, other] of pieces().entries()) {
            if (j === i) continue;
            expect(gapOf(ring, rectOf(other)), `${at}: ring of ${i} to coin ${j}`).toBeGreaterThan(
              0,
            );
          }
          await userEvent.click(piece);
          await settle('MON.02.t3');
        }
      }
    });

    it('an answer complete and Check focused: each turn, either way, keeps the answer and the focus on the Check shown', async () => {
      // Check is the one control re-created on a turn (it leaves the answer row in portrait).
      for (const template of ['MON.02.t3', 'MON.06.t2']) {
        for (const mode of MODES) {
          const at = `${template} ${mode}`;
          const { item } = await renderCase({ template, seed: 1, mode, viewport: '1280x800' });
          await typeAnswer(template, item);
          const answer = typed();
          q('.ni-check').focus();
          expect(document.activeElement, `${at}: Check focused`).toBe(q('.ni-check'));
          for (const viewport of [PORTRAIT_VIEWPORT, '1280x800', PORTRAIT_VIEWPORT]) {
            await setViewport(viewport);
            await settle(template);
            const portrait = viewport === PORTRAIT_VIEWPORT;
            expect(q('.ni-ccount').dataset.portrait, `${at} at ${viewport}`).toBe(
              portrait ? 'true' : undefined,
            );
            const check = q('.ni-check');
            expect(check.isConnected, `${at} at ${viewport}`).toBe(true);
            expect(document.activeElement, `${at} at ${viewport}: focus on the Check shown`).toBe(
              check,
            );
            expect(typed(), `${at} at ${viewport}: the answer kept`).toEqual(answer);
          }
        }
      }
    });

    it('an answer typed, changed and gone back one, in cents and in dollars and cents', async () => {
      for (const mode of MODES) {
        // Each edited state is measured as it stands, the digits still in their boxes.
        const fitsNow = (item: GeneratedItem, at: string) => {
          expect(findings(measureScreen(stageEl(), item, mode)), at).toEqual([]);
          expectPortraitColumn(item, at);
        };
        const cents = await renderCase({
          template: 'MON.02.t3',
          seed: 1,
          mode,
          viewport: PORTRAIT_VIEWPORT,
        });
        for (const ch of '47') await pressPadKey(ch);
        await settle('MON.02.t3');
        expect(typed(), mode).toEqual(['47']);
        fitsNow(cents.item, `${mode}: 47 typed`);
        await pressPadKey('back');
        await settle('MON.02.t3');
        expect(typed(), `${mode}: gone back one`).toEqual(['4']);
        fitsNow(cents.item, `${mode}: gone back one`);
        await pressPadKey('2');
        await settle('MON.02.t3');
        expect(typed(), `${mode}: changed`).toEqual(['42']);
        fitsNow(cents.item, `${mode}: changed to 42`);

        const dollars = await renderCase({
          template: 'MON.06.t2',
          seed: 3,
          mode,
          viewport: PORTRAIT_VIEWPORT,
        });
        await typeInto('MON.06.t2', 'dollars', '1');
        await typeInto('MON.06.t2', 'cents', '35');
        expect(typed(), mode).toEqual(['1', '35']);
        fitsNow(dollars.item, `${mode}: $1.35 typed`);
        await pressPadKey('back');
        await settle('MON.06.t2');
        expect(typed(), `${mode}: gone back one`).toEqual(['1', '3']);
        fitsNow(dollars.item, `${mode}: gone back one`);
        await pressPadKey('0');
        await settle('MON.06.t2');
        expect(typed(), `${mode}: changed`).toEqual(['1', '30']);
        fitsNow(dollars.item, `${mode}: changed to $1.30`);
      }
    });

    it('a coin marked and unmarked: the count and the layout stay as they were', async () => {
      for (const mode of MODES) {
        await renderCase({ template: 'MON.06.t2', seed: 3, mode, viewport: PORTRAIT_VIEWPORT });
        const layout = () =>
          JSON.stringify([quarterOf(), ...pieces().map((p) => [rectOf(p).x, rectOf(p).y])]);
        const before = layout();
        const count = pieces().length;
        const coin = pieces()[2] as HTMLElement;
        await userEvent.click(coin);
        await settle('MON.06.t2');
        expect(coin.getAttribute('aria-pressed'), mode).toBe('true');
        expect(layout(), `${mode}: marked, nothing moves`).toBe(before);
        await userEvent.click(coin);
        await settle('MON.06.t2');
        expect(coin.getAttribute('aria-pressed'), mode).toBe('false');
        expect(pieces().length, `${mode}: every piece still there`).toBe(count);
        expect(layout(), `${mode}: unmarked, nothing moves`).toBe(before);
      }
    });

    it('a tap between the coins and the pad, or on the pad’s edge, marks no coin and types only the key', async () => {
      for (const template of ['MON.02.t3', 'MON.06.t2']) {
        for (const mode of MODES) {
          await renderCase({ template, seed: 1, mode, viewport: PORTRAIT_VIEWPORT });
          await expectTapsNearPadSelectNoCoin(template, `${template} ${mode}`);
        }
      }
    });

    it('the fullest purses (ten coins; a bill and eight coins): every coin whole, apart and to scale', async () => {
      // COUNT_COINS_MAX is 10 coins (MON.02.t3 seed 1, MON.04.t3 seed 3, MON.05.t3 seed 3); the
      // fullest dollars purse in 20 000 seeds is a bill and eight coins (MON.06.t2 seed 17).
      for (const [template, seed, slots] of [
        ['MON.02.t3', 1, 10],
        ['MON.04.t3', 3, 10],
        ['MON.05.t3', 3, 10],
        ['MON.06.t2', 17, 11],
      ] as const) {
        expect(slotsOf(configOf(itemOf({ template, seed }))), template).toBe(slots);
        for (const mode of MODES) {
          const at = `${template} seed ${seed} ${mode}`;
          const { item, m } = await renderCase({
            template,
            seed,
            mode,
            viewport: PORTRAIT_VIEWPORT,
          });
          expect(findings(m), at).toEqual([]);
          expectPortraitColumn(item, at);
          expectCountable(at);
          expectTargetsAndGaps(mode, at);
        }
      }
    });

    it('keyboard order follows the column: coins, boxes, keys, Check; focus shows on each', async () => {
      for (const mode of MODES) {
        await renderCase({ template: 'MON.06.t2', seed: 3, mode, viewport: PORTRAIT_VIEWPORT });
        await typeAnswer('MON.06.t2', itemOf({ template: 'MON.06.t2', seed: 3 }));
        const expected = [...pieces(), ...boxes(), ...keys(), q('.ni-check')];
        (expected[0] as HTMLElement).focus();
        const order: Element[] = [document.activeElement as Element];
        for (let i = 1; i < expected.length; i += 1) {
          await userEvent.tab();
          order.push(document.activeElement as Element);
        }
        expect(
          order.map((el) => el.className.split(' ')[0]),
          mode,
        ).toEqual(expected.map((el) => el.className.split(' ')[0]));
        expect(order.at(-1), `${mode}: Check last`).toBe(expected.at(-1));
        const outline = getComputedStyle(document.activeElement as Element).outlineStyle;
        expect(outline, `${mode}: focus is drawn on Check`).not.toBe('none');
      }
    });

    it('the right answer typed in portrait is what Check sends', async () => {
      for (const template of ['MON.02.t3', 'MON.06.t2']) {
        for (const mode of MODES) {
          const { item } = await renderCase({
            template,
            seed: 1,
            mode,
            viewport: PORTRAIT_VIEWPORT,
          });
          await typeAnswer(template, item);
          fitState.responses.length = 0;
          await userEvent.click(q('.ni-check'));
          await settle(template);
          const sent = fitState.responses.at(-1);
          expect(sent, `${template} ${mode}`).toBeDefined();
          const judged = engine.checkResponse(item, sent as NonNullable<typeof sent>);
          expect(judged.correct, `${template} ${mode}: judged right`).toBe(true);
        }
      }
    });

    it('a 768 × 1024 tablet in portrait takes the same layout and fits', async () => {
      for (const template of padTemplates()) {
        for (const mode of MODES) {
          const at = `${template} 768x1024 ${mode}`;
          const { item, m } = await renderCase({ template, seed: 1, mode, viewport: '768x1024' });
          expect(findings(m), at).toEqual([]);
          expectPortraitColumn(item, at);
          expectCountable(at);
          expectTargetsAndGaps(mode, at);
        }
      }
    });
  },
);

/** The item on the play screen with the worked solution driving its widget (nothing to press). */
async function renderDemo(c: FitCase, demo: WidgetDemo): Promise<GeneratedItem> {
  await setViewport(c.viewport);
  const item = itemOf(c);
  const { answer: _answer, ...presented } = item;
  fitState.shown += 1;
  root.render(
    <UiProvider
      ageMode={c.mode}
      reducedMotion
      narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
    >
      <PlayItemScreen
        item={presented}
        tier={presented.tier}
        itemKey={`demo-${fitState.shown}`}
        phase="answer"
        cue={null}
        demo={demo}
        progress={{ done: 0, total: 5 }}
        onLeave={() => {}}
        onNext={() => {}}
        onHint={() => {}}
        onReplayPrompt={() => {}}
        onResponse={() => {}}
        onInteract={() => {}}
      />
    </UiProvider>,
  );
  await settle(c.template);
  return item;
}

/**
 * The worked solution's steps on one item, the coins sorted, then counted, the first and the last:
 * every coin stays in its row, the total covers none, no control moves and nothing scrolls.
 */
async function expectCountStays(c: FitCase) {
  const { template, seed, mode, viewport } = c;
  const at = `${template} seed ${seed} ${viewport} ${mode}`;
  const demo = createDemoController({ strict: true });
  const item = await renderDemo(c, demo);
  await demo.play({ op: 'sort-coins' });
  await settle(template);
  const rows = () =>
    drawnRows()
      .map((row) => row.length)
      .join('+');
  const controls = () =>
    [...keys(), ...boxes(), q('.ni-check')].map((el) => {
      const r = rectOf(el);
      return [r.left, r.top, r.width, r.height].map(Math.round).join();
    });
  const sorted = { rows: rows(), controls: controls(), quarter: quarterOf() };
  const last = pieces().length - 1;
  for (const index of [0, last]) {
    await demo.play({ op: 'count-up', args: { index } });
    await settle(template);
    const step = `${at}, counted ${index + 1}`;
    expect(rows(), `${step}: every coin in its row`).toBe(sorted.rows);
    expect(controls(), `${step}: no control moves`).toEqual(sorted.controls);
    expect(quarterOf(), `${step}: drawn no larger`).toBeLessThanOrEqual(sorted.quarter);
    const stage = stageEl() as HTMLElement;
    expect(stage.scrollHeight - stage.clientHeight, `${step}: no scroll down`).toBe(0);
    expect(stage.scrollWidth - stage.clientWidth, `${step}: no scroll across`).toBe(0);
    const tag = rectOf(q('.ni-ccount__running'));
    const purse = rectOf(q('.ni-ccount__purse'));
    for (const p of pieces()) {
      const r = rectOf(p);
      expect(gapOf(tag, r), `${step}: total clear of ${p.dataset.id}`).toBeGreaterThan(0);
      expect(Math.min(r.width, r.height), `${step}: target`).toBeGreaterThanOrEqual(
        MIN_TARGET[mode] - 0.1,
      );
      expect(purse.bottom - r.bottom, `${step}: in the purse`).toBeGreaterThan(RING_PX);
    }
    for (const box of boxes()) {
      expect(gapOf(purse, rectOf(box)), `${step}: purse and answer`).toBeGreaterThanOrEqual(GAP);
    }
  }
  expect(Number(q('.ni-ccount__running').dataset.cents), `${at}: the total`).toBe(
    centsOf(configOf(item)),
  );
}

const LANDSCAPES = ['960x600', '1280x800', '1440x900'] as const;
/**
 * Full and sparse trays, by the pieces they hold: ten mixed coins, ten nickels and the fullest
 * dollars purse (a bill and eight coins); three coins, two dimes, and a bill with one coin.
 */
const FULL_TRAYS = [
  ['MON.02.t3', 1, 10],
  ['MON.04.t2', 10, 10],
  ['MON.06.t2', 17, 11],
] as const;
const SPARSE_TRAYS = [
  ['MON.02.t3', 6, 3],
  ['MON.04.t3', 2, 2],
  ['MON.06.t2', 8, 4],
] as const;

describe.runIf(SEEDS.includes(1))(
  'coin-count layout fit at 960x600, 1280x800 and 1440x900, the purse beside the pad (#265, #342)',
  () => {
    it('every coin-count template: the purse takes the room beside the pad, in even rows', async () => {
      for (const viewport of LANDSCAPES) {
        for (const template of coinTemplates()) {
          for (const mode of MODES) {
            const at = `${template} ${viewport} ${mode}`;
            const { item, m } = await renderCase({ template, seed: 1, mode, viewport });
            expect(findings(m), at).toEqual([]);
            if (configOf(item).compareWith !== undefined) {
              expect(q('.ni-ccount').dataset.portrait, `${at}: no portrait layout`).toBeUndefined();
              continue;
            }
            expectLandscapeRoom(item, at);
            expectCountable(at);
            expectTargetsAndGaps(mode, at);
          }
        }
      }
    });

    it.for(LANDSCAPES)(
      'a full and a sparse tray at %s: even rows, every ring clear, and nothing moves while a coin is marked and the answer typed',
      async (viewport) => {
        for (const [template, seed, slots] of [...FULL_TRAYS, ...SPARSE_TRAYS]) {
          expect(slotsOf(configOf(itemOf({ template, seed }))), template).toBe(slots);
          for (const mode of MODES) {
            const at = `${template} seed ${seed} ${viewport} ${mode}`;
            const { item, m } = await renderCase({ template, seed, mode, viewport });
            expect(findings(m), at).toEqual([]);
            expectLandscapeRoom(item, at);
            expectCountable(at);
            expectTargetsAndGaps(mode, at);
            const rows = drawnRows();
            const purse = rectOf(q('.ni-ccount__purse'));
            if (slots < 5) {
              expect(rows.length, `${at}: a few pieces in one line`).toBe(1);
            } else {
              // main drew these at 60 px (78 px at 1280 × 800) and left a quarter of the mat empty.
              expect(quarterOf(), `${at}: the coins fill the mat`).toBeGreaterThanOrEqual(
                viewport === '960x600' ? 70 : 140,
              );
              const block = union(rows.flat());
              expect(
                Math.max(block.top - purse.top, purse.bottom - block.bottom),
                `${at}: an empty band in the mat`,
              ).toBeLessThan((purse.bottom - purse.top) / 4);
            }

            // Every piece marked at once: each ring as the page draws it, clear of the others'.
            const before = purseLayout();
            for (const piece of pieces()) await userEvent.click(piece);
            await settle(template);
            expect(marked(), `${at}: all marked`).toBe(pieces().length);
            const rings = pieces().map((piece, i) => {
              const cs = getComputedStyle(piece);
              expect(cs.outlineStyle, `${at}: piece ${i} ringed`).toBe('dashed');
              expect(
                Number.parseFloat(cs.outlineOffset) + Number.parseFloat(cs.outlineWidth),
                `${at}: piece ${i}'s ring`,
              ).toBe(RING_PX);
              return ringed(rectOf(piece));
            });
            for (const [i, ring] of rings.entries()) {
              expect(
                ring.left > purse.left &&
                  ring.right < purse.right &&
                  ring.top > purse.top &&
                  ring.bottom < purse.bottom,
                `${at}: ring ${i} inside the purse`,
              ).toBe(true);
              for (const [j, other] of rings.entries()) {
                if (j > i) expect(gapOf(ring, other), `${at}: rings ${i}, ${j}`).toBeGreaterThan(0);
              }
            }
            expect(purseLayout(), `${at}: marked, nothing moves`).toBe(before);
            expectReachable(`${at}, marked`);

            await typeAnswer(template, item);
            expect(purseLayout(), `${at}: typed, nothing moves`).toBe(before);
            expect(findings(measureScreen(stageEl(), item, mode)), `${at}: typed`).toEqual([]);
            expectReachable(`${at}, typed`);
          }
        }
      },
    );

    it('the longest hint after a wrong answer: the coins keep their size, the pad and Check stay reachable', async () => {
      for (const viewport of LANDSCAPES) {
        for (const [template, seed] of [FULL_TRAYS[0], FULL_TRAYS[2], SPARSE_TRAYS[0]]) {
          for (const mode of MODES) {
            const at = `${template} seed ${seed} ${viewport} ${mode}`;
            let before = '';
            const { response, line, bubble, m } = await checkAfterMiss(
              { template, seed, mode, viewport },
              async () => {
                before = `${quarterOf()} in ${q('.ni-ccount__purse').dataset.rows}`;
                await typeAnswer(template, itemOf({ template, seed }), true);
              },
            );
            expect(response, `${at}: Check sent the wrong try`).toBeDefined();
            expect(line, `${at}: a hint line`).toBeDefined();
            expect(findings(m), `${at}: after the hint`).toEqual([]);
            expect(
              `${quarterOf()} in ${q('.ni-ccount__purse').dataset.rows}`,
              `${at}: the coins keep their size and rows`,
            ).toBe(before);
            expectCountable(`${at}, after the hint`);
            expectReachable(`${at}, after the hint`);
            if (mode === 'g1-up') {
              expect(bubble?.wordsClippedPx, `${at}: none of the words cut off`).toBe(0);
            }
          }
        }
      }
    });

    it('a 768 × 1024 tablet draws no coin of a full tray smaller than the 1280 × 800 one did', async () => {
      // The issue's case: a kindergarten quarter was 73 px there against 78 px on the tablet.
      for (const [template, seed, slots] of FULL_TRAYS) {
        for (const mode of MODES) {
          const at = `${template} seed ${seed} 768x1024 ${mode}`;
          const { item, m } = await renderCase({ template, seed, mode, viewport: '768x1024' });
          expect(findings(m), at).toEqual([]);
          expectPortraitColumn(item, at);
          expectCountable(at);
          expectTargetsAndGaps(mode, at);
          expect(quarterOf(), `${at}: quarter vs the tablet's`).toBeGreaterThanOrEqual(
            tabletQuarter(slots),
          );
        }
      }
    });

    it('at 960 × 600: look-alike coins apart, and a tap between the coins and the pad marks no coin', async () => {
      for (const mode of MODES) {
        const at = `MON.02.t3 960x600 ${mode}`;
        await renderCase({ template: 'MON.02.t3', seed: 1, mode, viewport: '960x600' });
        expectCountable(at);
        expectTargetsAndGaps(mode, at);
        await expectTapsNearPadSelectNoCoin('MON.02.t3', at);
      }
    });

    it('a demo counting a full or a sparse tray: every coin stays in its row, the total covers none, no control moves and nothing scrolls', async () => {
      for (const viewport of [...LANDSCAPES, '768x1024', PORTRAIT_VIEWPORT]) {
        for (const [template, seed] of [FULL_TRAYS[0], FULL_TRAYS[2], SPARSE_TRAYS[0]]) {
          for (const mode of MODES) {
            await expectCountStays({ template, seed, mode, viewport });
          }
        }
      }
    });

    it.for([
      // Five coins, three of them quarters: 3 px too tall for the smallest room at main's 84 px.
      ['MON.02.t2', 124, 'k', '960x600'],
      // At main's size two rows with a quarter in each, and a bill's row over a row of coins.
      ['MON.02.t2', 46, 'k', '960x600'],
      ['MON.06.t2', 5, 'k', '960x600'],
      ['MON.06.t2', 5, 'g1-up', '960x600'],
      ['MON.06.t2', 5, 'k', '768x1024'],
    ] as const)(
      'a tray that main’s size is too large for, %s seed %i %s at %s: it fits at rest and while a demo counts it',
      async ([template, seed, mode, viewport]) => {
        const at = `${template} seed ${seed} ${viewport} ${mode}`;
        const { m } = await renderCase({ template, seed, mode, viewport });
        expect(findings(m), at).toEqual([]);
        expectCountable(at);
        expectTargetsAndGaps(mode, at);
        expectReachable(at);
        await expectCountStays({ template, seed, mode, viewport });
        // Grade 1+ coins keep their rims while counted; beside an 80 px bill kindergarten's cannot.
        if (mode === 'g1-up') {
          const details = all('.ni-coin-art').map((art) => art.dataset.detail);
          expect(new Set(details), `${at}: counted, each coin with its rim`).toEqual(
            new Set(['rim']),
          );
        }
      },
    );
  },
);
