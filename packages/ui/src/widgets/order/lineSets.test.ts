// Every kind of number-line card an order question accepts, beside every other kind (#333, review
// round 5). The widget itself is drawn, in the rooms the pier gives it, and its lines are read off
// the markup: one length for every line of a set, each mark at its own place, every given number
// there and big enough, and ticks a child can tell apart.

import { formatModel } from '@number-island/engine';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { UiProvider, type UiProviderProps } from '../../preferences/UiProvider';
import { TARGET_PX } from '../../tokens/tokens';
import { createDemoController } from '../demo';
import { type FitPictureProps, labelWidthPx } from '../kit';
import { stepsBetween } from '../kit/NumberLineView';
import type { ConfigFor } from '../types';
import { OrderWidget } from './OrderWidget';

type Items = ConfigFor<'order'>['items'];
type Card = Items[number];

/** The room the widget measures in a browser, and the boxes its pictures are given in it. */
const seen = vi.hoisted(() => ({
  room: { width: 0, height: 0 },
  boxes: [] as { w: number; h: number }[],
}));
vi.mock('../kit/room', async (original) => ({
  ...(await original<typeof import('../kit/room')>()),
  useWidgetRoom: () => seen.room,
}));
vi.mock('../kit/FitPicture', async (original) => {
  const kit = await original<typeof import('../kit/FitPicture')>();
  return {
    ...kit,
    FitPicture: (props: FitPictureProps) => {
      if (props.spec.kind === 'number-line') {
        seen.boxes.push({ w: props.maxWidth, h: props.maxHeight });
      }
      return createElement(kit.FitPicture, props);
    },
  };
});

/** The pier's rooms for these cards, and the least px a number reads at on each screen. */
const ROOMS = [
  { at: '960 × 600, feedback', width: 858, height: 346, floor: 32 },
  // From grade 1 on the mat is 8 px shorter there, and 32 px at 800 × 1280.
  { at: '960 × 600, grade 1 feedback', width: 858, height: 338, floor: 32 },
  { at: '960 × 600', width: 858, height: 366, floor: 32 },
  { at: '960 × 600, a taller room', width: 858, height: 400, floor: 32 },
  { at: '800 × 1280', width: 698, height: 1046, floor: 32 },
  { at: '800 × 1280, grade 1 feedback', width: 698, height: 994, floor: 32 },
  { at: '1180 × 820', width: 1078, height: 566, floor: 40 },
  { at: '1280 × 800, feedback', width: 1178, height: 546, floor: 40 },
] as const;

type Room = (typeof ROOMS)[number];
/** The shortest room of each floor, and the narrow one: a set that is well here is well in all. */
const TIGHTEST = ROOMS.filter(({ height }) => [338, 346, 546, 994].includes(height));

/** Kindergarten's rooms, a little taller than grade 1's. */
const KINDERGARTEN = ROOMS.filter(({ at }) => !at.includes('grade 1'));

const OWN = ['', 'number', 'fraction'] as const;
const MARK = ['no mark', '', 'number', 'fraction', '?'] as const;
const TICKS = ['coarse', 'fine', 'none'] as const;
interface Kind {
  own: (typeof OWN)[number];
  mark: (typeof MARK)[number];
  ticks: (typeof TICKS)[number];
}
const PRINTS = OWN.flatMap((own) => MARK.map((mark) => ({ own, mark })));
const nameOf = ({ own, mark, ticks }: Kind) =>
  `${own || 'no label'} over ${mark || 'a bare mark'}, ${ticks} ticks`;

const PLACES = [
  [0.25, '1/4'],
  [0.5, '1/2'],
  [0.75, '3/4'],
  [0.1, '1/10'],
  [0.9, '9/10'],
] as const;

/** A set's `i`th card on a line from 0 to `max`, in steps of a tenth of it or a thousandth. */
function cardOf(i: number, { own, mark, ticks }: Kind, max: number): Card {
  const [part, fraction] = PLACES[i] as (typeof PLACES)[number];
  const value = part * max;
  const text = { '': undefined, number: String(value), fraction, '?': '?', 'no mark': undefined };
  const label = text[mark];
  return {
    id: `c${i}`,
    value,
    ...(own ? { label: text[own] } : {}),
    stimulus: {
      kind: 'number-line',
      min: 0,
      max,
      ticksEvery: { coarse: max / 10, fine: max / 1000, none: null }[ticks],
      labelsEvery: null,
      ...(mark === 'no mark'
        ? {}
        : { marks: [{ at: value, arrow: true, ...(label ? { label } : {}) }] }),
    },
  };
}

/** Lines for long numbers: where they start, how long they are, and where their marks stand. */
const LONG_LINES = {
  'from zero': { min: 0, span: 10_000, parts: [0.88, 0.12, 0.45, 0.67, 0.28] },
  'with a mark at each end': { min: 4000, span: 400, parts: [0, 1, 0.1, 0.5, 0.9] },
};
/** The ways a card gives its number: its own label, one at the mark, both, or one over a "?". */
const LONG_NUMBERS: Record<string, (value: number) => { own?: string; mark?: string }> = {
  'its own number': (v) => ({ own: String(v) }),
  'a number at the mark': (v) => ({ mark: String(v) }),
  'two numbers': (v) => ({ own: String(v), mark: String(v + 4) }),
  'a number over ?': (v) => ({ own: String(v), mark: '?' }),
};

const attr = (tag: string, name: string) =>
  Number(tag.match(new RegExp(` ${name}="([\\de.+-]+)"`))?.[1] ?? Number.NaN);

/** One card as drawn: its line's ends, mark and ticks in px, and the numbers it prints. */
interface Drawn {
  length: number;
  tip: number | undefined;
  ticks: { at: number; x: number }[];
  own: { text: string; px: number } | undefined;
  number: { text: string; px: number; over: number; out: number } | undefined;
  /** How far its number and line, side by side or one over the other, pass the card's inside. */
  wide: number;
  tall: number;
}

/** The type a card's own label is drawn in, by where it stands, and its row (order.css). */
const OWN_PX: Record<string, number> = { side: 32, tight: 32, frac: 46 };
const TAG_ROW: Record<string, number> = { side: 0, frac: 0, tight: 26 };
/** A card's 3 px border and 5 px padding, both sides. */
const CARD_EDGES = 16;
/** Check as wide as its tick and, from grade 1 on, its word make it (primitives.css `.ni-btn`). */
const CHECK_W = { k: 114, 'g1-up': 180 };
/** Between two rows of tray cards: the guide's 32 px hand stands there (order.css). */
const TRAY_ROW_GAP = 36;

/** A set as drawn: its cards, and how wide and tall the whole widget is. */
interface DrawnSet {
  cards: Drawn[];
  row: number;
  height: number;
  /** Rows of boxes, and of cards in the tray. */
  rows: number;
}

function draw(items: Items, room: Room, ageMode: 'k' | 'g1-up'): DrawnSet {
  seen.room = { width: room.width, height: room.height };
  seen.boxes = [];
  const html = renderToStaticMarkup(
    createElement(
      UiProvider,
      // `children` is required by the props type; it is passed as the third argument instead.
      { narrationText: (k: string) => k, ageMode } as UiProviderProps,
      createElement(OrderWidget, {
        config: { format: 'order', items, direction: 'asc' },
        tier: 'pictorial',
        disabled: false,
        onResponse: () => {},
        onInteract: () => {},
        demo: createDemoController(),
      }),
    ),
  );
  const px = (name: string) => Number(html.match(new RegExp(`${name}:([\\d.]+)px`))?.[1]);
  const cardW = px('--ord-w');
  const cardH = px('--ord-h');
  const pads = (name: string) =>
    [...(html.match(new RegExp(`${name}:([^;"]+)`))?.[1] ?? '').matchAll(/([\d.]+)px/g)].map(
      ([, n]) => Number(n),
    ) as [number, number, number];
  const [boardTop, boardPad, boardBottom] = pads('--ord-board-pad');
  const [trayTop, , trayBottom] = pads('--ord-tray-pad');
  const beside = html.includes('data-check="beside"');
  const checkW = html.includes('ni-check--compact') ? TARGET_PX[ageMode].big : CHECK_W[ageMode];
  const check = beside ? px('--ord-check-gap') + checkW : 0;
  // A row of slots in its board (a 3 px border), and Check where it stands beside.
  const columns = Number(html.match(/--n:(\d+)/)?.[1]);
  const row =
    columns * cardW +
    (columns - 1) * px('--ord-gap') +
    2 * (boardPad + 3 + px('--ord-pad-x')) +
    check;
  // Rows of slots, each under its cue, then the tray's rows and Check beside or below (order.css).
  const rows = Math.ceil(items.length / columns);
  const roomy = /data-chrome="(normal|tall)"/.test(html);
  const cue = px('--ord-cue-cell') + (roomy ? 20 : 8);
  const checkH = TARGET_PX[ageMode].big + 6;
  const boardH =
    6 + boardTop + boardBottom + rows * (cue + cardH) + (2 * rows - 1) * px('--ord-cue-gap');
  const trayH = 6 + trayTop + trayBottom + rows * cardH + (rows - 1) * TRAY_ROW_GAP;
  const height =
    px('--ord-pad-y') +
    px('--ord-pad-bottom') +
    boardH +
    px('--ord-gap-main') +
    (beside ? Math.max(trayH, checkH) : trayH + px('--ord-gap-main') + checkH);
  const faces = html.split('class="ni-ord__face"').slice(1);
  const inside = { w: cardW - CARD_EDGES, h: cardH - CARD_EDGES };
  let box = 0;
  const cards = faces.map((face): Drawn => {
    const kind = face.match(/^ data-face="(\w+)"/)?.[1] ?? '';
    const [svg = '', open = ''] = face.match(/(<svg class="ni-numberline[^>]*>).*?<\/svg>/s) ?? [];
    const short = open.includes('ni-ord__path');
    const room = short ? undefined : seen.boxes[box++];
    // As `Scaled` draws it: no bigger than its box, never enlarged.
    const s = room ? Math.min(1, room.w / attr(open, 'width'), room.h / attr(open, 'height')) : 1;
    const [axis = ''] = svg.match(/<line class="ni-numberline__axis"[^>]*>/) ?? [];
    // Past the first and last value the axis runs on to the arrows: 24 px, or 6 on a short path.
    const reach = short ? 6 : 24;
    const from = attr(axis, 'x1') + reach;
    const to = attr(axis, 'x2') - reach;
    const [tag = '', text = '', drawnText = ''] =
      face.match(/class="ni-ord__tag[^>]*>(?:<span[^>]*data-n="([^"]*)"[^>]*>|([^<]*))/) ?? [];
    const beforeLine = face.split('<svg')[0] ?? '';
    const stacked = [...beforeLine.matchAll(/data-n="(\d+)"/g)].map(([, n]) => n);
    const own = kind === 'frac' ? stacked.join('/') : text || drawnText;
    const [label = '', labelText = ''] =
      svg.match(/<text class="ni-numberline__marklabel"[^>]*>([^<]*)/) ?? [];
    const half = labelWidthPx(labelText, attr(label, 'font-size')) / 2;
    const tip = Number(svg.match(/ni-numberline__pointer" d="M([\d.]+) /)?.[1] ?? Number.NaN);
    const lineW = attr(open, 'width') * s;
    const ownPx = OWN_PX[kind] ?? 40;
    const ownW = {
      side: tag ? Number(face.match(/style="width:(\d+)px/)?.[1]) + 6 : 0,
      frac: Math.max(...stacked.map((n = '') => n.length)) * 0.62 * ownPx + 10,
    }[kind];
    return {
      length: (to - from) * s,
      tip: Number.isNaN(tip) ? undefined : (tip - from) / (to - from),
      ticks: [...svg.matchAll(/<line class="ni-numberline__tick"[^>]*>/g)].map(([t]) => ({
        at: attr(t, 'data-at'),
        x: (attr(t, 'x1') - from) * s,
      })),
      own: own ? { text: own, px: ownPx } : undefined,
      number: label
        ? {
            text: labelText,
            px: attr(label, 'font-size') * s,
            over: (attr(label, 'x') - tip) * s,
            out: Math.max(half - attr(label, 'x'), attr(label, 'x') + half - attr(open, 'width')),
          }
        : undefined,
      wide:
        (ownW === undefined ? Math.max(lineW, labelWidthPx(own, ownPx)) : ownW + lineW) - inside.w,
      tall: (tag ? (TAG_ROW[kind] ?? 40) : 0) + attr(open, 'height') * s - inside.h,
    };
  });
  return { cards, row, height, rows };
}

/** Whether one of a line's own ticks has 8 px to both its ends, at the length it is drawn. */
function thirdTickFits(
  { length }: Drawn,
  { min, max, ticksEvery }: { min: number; max: number; ticksEvery: number | null },
): boolean {
  const own = stepsBetween(min, max, ticksEvery);
  const px = (a = 0, b = 0) => ((b - a) / (max - min)) * length;
  return own.some((v) => Math.min(px(own[0], v), px(v, own.at(-1))) > 8.0001);
}

/** What is wrong with a set as drawn, in words; nothing when all is well. */
function faults(items: Items, room: Room, ageMode: 'k' | 'g1-up'): string[] {
  const { cards: drawn, row, height } = draw(items, room, ageMode);
  const found = new Set<string>();
  if (drawn.length !== items.length) found.add('a card without a picture');
  if (row > room.width + 0.5) found.add('a row of cards wider than its room');
  if (height > room.height + 0.5) found.add('rows of cards taller than their room');
  const lengths = drawn.map((d) => d.length);
  if (Math.max(...lengths) - Math.min(...lengths) > 1) found.add('lines of different lengths');
  // Its two ends and its middle, 8 px apart.
  if (Math.min(...lengths) < 16) found.add('a line too short to read');
  drawn.forEach((d, i) => {
    const { label, stimulus } = items[i] as Card;
    if (stimulus?.kind !== 'number-line') return;
    const mark = stimulus.marks?.[0];
    // Given numbers, each once.
    const given = [...new Set([label, mark?.label].filter((n) => n !== undefined))].sort();
    const printed = [d.own?.text, d.number?.text].filter((n) => n !== undefined).sort();
    if (given.join() !== printed.join()) found.add(`prints "${printed}" for "${given}"`);
    for (const n of [d.own, d.number]) {
      if (n && n.px < room.floor - 0.05) found.add(`a number under ${room.floor} px`);
    }
    const { min, max } = stimulus;
    if (mark && !(Math.abs((d.tip ?? Number.NaN) - (mark.at - min) / (max - min)) < 0.005)) {
      found.add('a mark off its place');
    }
    if (mark && d.tip === undefined) found.add('no pointer at the mark');
    if (d.number && Math.abs(d.number.over) > 0.5) found.add('a number off its mark');
    if (d.number && d.number.out > 0.5) found.add('a number past its picture');
    if (d.wide > 0.5) found.add('a number and its line wider than their card');
    if (d.tall > 0.5) found.add('a number and its line taller than their card');
    const gaps = d.ticks.slice(1).map((t, k) => t.x - (d.ticks[k] as { x: number }).x);
    if (gaps.some((g) => g < 7.5)) found.add('ticks that run together');
    const every = stimulus.ticksEvery;
    if (every !== null && (d.length * every) / (max - min) > 8.5) {
      if (d.ticks.length !== Math.round((max - min) / every) + 1) found.add('a tick left out');
    }
    if (stimulus.ticksEvery === null ? d.ticks.length > 0 : d.ticks.length === 0) {
      found.add(stimulus.ticksEvery === null ? 'ticks nobody asked for' : 'no tick left');
    }
    const own = stepsBetween(min, max, every);
    if (d.ticks.some(({ at }) => !own.includes(at))) found.add('a tick that is none of its own');
    if (d.ticks[0]?.at !== own[0] || d.ticks.at(-1)?.at !== own.at(-1)) {
      found.add('an end without its tick');
    }
    if (d.ticks.length < 3 && thirdTickFits(d, stimulus)) found.add('a third tick left out');
  });
  return [...found];
}

/** Every fault of every set, as "fault: how many, the first of them". */
function sweep(
  sets: { name: string; items: Items; ageMode?: 'k' | 'g1-up' }[],
  rooms: readonly Room[] = ROOMS,
): string[] {
  const all = new Map<string, string[]>();
  for (const { name, items, ageMode = 'g1-up' } of sets) {
    const accepted = formatModel('order')?.configSchema.safeParse({
      format: 'order',
      items,
      direction: 'asc',
    });
    if (!accepted?.success) throw new Error(`not an order question: ${name}`);
    for (const room of rooms) {
      for (const fault of faults(items, room, ageMode)) {
        all.set(fault, [...(all.get(fault) ?? []), `${name}, at ${room.at}`]);
      }
    }
  }
  return [...all].map(([fault, where]) => `${fault}: ${where.length}, first ${where[0]}`);
}

describe('the lines of an order question, whatever its cards print (#333)', () => {
  it('one length for equal ranges, with a number at one mark only (review round 5)', () => {
    const items: Items = [
      cardOf(2, { own: 'fraction', mark: 'fraction', ticks: 'coarse' }, 1),
      cardOf(1, { own: 'fraction', mark: 'number', ticks: 'coarse' }, 1),
    ];
    expect(sweep([{ name: '3/4 given twice, 1/2 over 0.5', items }])).toEqual([]);
  });

  it('a fraction given twice on a line in thousandths reads at 40 px (review round 5)', () => {
    const items = [0, 1, 2].map((i) =>
      cardOf(i, { own: 'fraction', mark: 'fraction', ticks: 'fine' }, 1),
    );
    expect(sweep([{ name: '1/4, 1/2 and 3/4 given twice', items }])).toEqual([]);
  });

  /** `n` cards on a line of `steps` steps of `every` from `min`, their marks spread along it. */
  const inSteps = (steps: number, n: number, min: number, every: number, own: boolean): Items =>
    Array.from({ length: n }, (_, i): Card => {
      const value = min + Math.floor((i * steps) / n) * every;
      return {
        id: `c${i}`,
        value,
        ...(own ? { label: String(value) } : {}),
        stimulus: {
          kind: 'number-line',
          min,
          max: min + steps * every,
          ticksEvery: every,
          labelsEvery: null,
          marks: [{ at: value, arrow: true, ...(own ? {} : { label: String(value) }) }],
        },
      };
    });

  it('three ticks, both ends among them, on a line of five steps 21 px long (review round 6)', () => {
    const items = inSteps(5, 5, 81_000, 2, false);
    expect(items.map(({ value }) => value)).toEqual([81_000, 81_002, 81_004, 81_006, 81_008]);
    for (const room of [ROOMS[2], ROOMS[0]]) {
      for (const { length, ticks } of draw(items, room, 'k').cards) {
        expect(length).toBeCloseTo(21.4, 1);
        expect(ticks.map(({ at }) => at)).toEqual([81_000, 81_004, 81_010]);
        // Each at its own place, 8 px or more from the next.
        expect(ticks.map(({ x }) => Math.round((x / length) * 100))).toEqual([0, 40, 100]);
        expect(length * 0.4).toBeGreaterThanOrEqual(8);
      }
    }
    expect(sweep([{ name: 'five steps', items, ageMode: 'k' }], KINDERGARTEN)).toEqual([]);
    expect(sweep([{ name: 'five steps', items }])).toEqual([]);
  });

  it('lines near the greatest number there is as it draws any others (review round 7)', () => {
    /** Five cards from 600 to 610, in numbers `u` times as big. */
    const items = (u: number): Items =>
      [0, 1, 2, 3, 4].map((i) => ({
        id: `c${i}`,
        value: (600 + i) * u,
        label: String(i + 1),
        stimulus: {
          kind: 'number-line',
          min: 600 * u,
          max: 610 * u,
          ticksEvery: u,
          labelsEvery: null,
          marks: [{ at: (600 + i) * u, arrow: true }],
        },
      }));
    const big = items(2 ** 1014);
    const drawn = (set: Items, room: Room, ageMode: 'k' | 'g1-up') =>
      draw(set, room, ageMode).cards.map(({ length, tip, ticks }) => ({
        length,
        tip,
        ticks: ticks.map(({ x }) => x),
      }));
    for (const ageMode of ['k', 'g1-up'] as const) {
      expect(sweep([{ name: 'near the greatest number', items: big, ageMode }])).toEqual([]);
      for (const room of ROOMS) {
        expect(drawn(big, room, ageMode), room.at).toEqual(drawn(items(1), room, ageMode));
      }
    }
  });

  // No step of 2, 5 or 10 lands on both ends of most of these. A line keeps its two ends, and a
  // tick between them wherever one of its own has 8 px on both sides; the shortest have none.
  it('lines of 2 to 101 steps keep both ends, and a third tick where one fits', () => {
    const sets = [2, 3, 5, 7, 9, 11, 25, 50, 101].flatMap((steps) =>
      [3, 4, 5].flatMap((n) =>
        [80, 80_000].flatMap((min) =>
          [true, false].flatMap((own) =>
            (['k', 'g1-up'] as const).map((ageMode) => ({
              name: `${n} on ${steps} steps from ${min}, ${own ? 'own number' : 'at the mark'}, ${ageMode}`,
              // Two cards may stand at one place on a line of two steps, never at one value.
              items: inSteps(steps, Math.min(n, steps), min, 1, own),
              ageMode,
            })),
          ),
        ),
      ),
    );
    expect(sets).toHaveLength(216);
    expect(sweep(sets)).toEqual([]);
    // The lines with two ticks are the ones too short for a third, and there are some.
    const two = sets.flatMap(({ items, ageMode }) =>
      ROOMS.flatMap((room) =>
        draw(items, room, ageMode).cards.flatMap((d, i) => {
          const line = items[i]?.stimulus;
          return line?.kind === 'number-line' && d.ticks.length < 3 ? [{ d, line }] : [];
        }),
      ),
    );
    expect(two.length).toBeGreaterThan(0);
    expect(two.filter(({ d, line }) => thirdTickFits(d, line))).toEqual([]);
    expect(Math.max(...two.map(({ d }) => d.length))).toBeLessThan(24);
  }, 60_000);

  // A bounded share of all the sets there are, about 1,000 drawings: every pair of things a card can
  // print on lines of unlike ticks, and every kind of card among its own.
  it('any two kinds of card side by side, one line in tenths and one in thousandths', () => {
    const sets = PRINTS.flatMap((a) =>
      PRINTS.map((b) => {
        const [coarse, fine] = [
          { ...a, ticks: 'coarse' } as const,
          { ...b, ticks: 'fine' } as const,
        ];
        return {
          name: `[${nameOf(coarse)}] beside [${nameOf(fine)}]`,
          items: [cardOf(0, coarse, 1), cardOf(1, fine, 1), cardOf(2, coarse, 1)],
        };
      }),
    );
    expect(sets).toHaveLength(225);
    expect(sweep(sets, [ROOMS[0], ROOMS[7]])).toEqual([]);
  }, 60_000);

  it('six cards, whatever they print, in one row beside Check or in two', () => {
    const sets = PRINTS.map((prints) => ({
      name: `6 of [${nameOf({ ...prints, ticks: 'coarse' })}], k`,
      items: [0, 1, 2, 3, 4, 0].map((place, i) => ({
        ...cardOf(place, { ...prints, ticks: 'coarse' }, 10),
        id: `c${i}`,
      })),
      ageMode: 'k' as const,
    }));
    expect(sweep(sets, KINDERGARTEN)).toEqual([]);
  });

  it('every kind of card among its own, three and five of them, on a longer line too', () => {
    const sets = PRINTS.flatMap((prints) =>
      TICKS.flatMap((ticks) =>
        (
          [
            [3, 1000, 'g1-up'],
            [5, 1, 'k'],
          ] as const
        ).map(([n, max, ageMode]) => ({
          name: `${n} of [${nameOf({ ...prints, ticks })}], 0 to ${max}, ${ageMode}`,
          items: PLACES.slice(0, n).map((_, i) => cardOf(i, { ...prints, ticks }, max)),
          ageMode,
        })),
      ),
    );
    expect(sets).toHaveLength(90);
    expect(sweep(sets, TIGHTEST)).toEqual([]);
  }, 60_000);

  // Long numbers, to five digits: on a line from zero, and on one with a mark at each end in the
  // widest digits there are. The format bounds neither a number's length nor the cards: a screen
  // runs out of room some way past these.
  it('numbers of four and five digits, two to five cards, given every way a card can', () => {
    const sets = Object.entries(LONG_LINES).flatMap(([line, { min, span, parts }]) =>
      Object.entries(LONG_NUMBERS).flatMap(([way, printed]) =>
        [4, 5].flatMap((digits) =>
          [2, 3, 4, 5].flatMap((n) =>
            (['k', 'g1-up'] as const).map((ageMode) => {
              const unit = 10 ** (digits - 4);
              const items = parts.slice(0, n).map((part, i): Card => {
                const value = Math.round((min + part * span) * unit);
                const { own, mark } = printed(value);
                return {
                  id: `c${i}`,
                  value,
                  ...(own ? { label: own } : {}),
                  stimulus: {
                    kind: 'number-line',
                    min: min * unit,
                    max: (min + span) * unit,
                    ticksEvery: (span * unit) / 10,
                    labelsEvery: null,
                    marks: [{ at: value, arrow: true, ...(mark ? { label: mark } : {}) }],
                  },
                };
              });
              return {
                name: `${n} cards, ${way}, ${digits} digits ${line}, ${ageMode}`,
                items,
                ageMode,
              };
            }),
          ),
        ),
      ),
    );
    expect(sets).toHaveLength(128);
    expect(sweep(sets)).toEqual([]);
  }, 60_000);
});
